import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { navigationService } from '@/routes';
import { renderScreen } from '@/test-utils/render';
import NutritionCreatePage from './NutritionCreate';

jest.mock('@/routes', () => ({
  navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() },
}));

jest.mock('@/api/services/nutrition-roadmap.service', () => ({
  MEAL_LABELS: { BREAKFAST: 'Buổi sáng', LUNCH: 'Buổi trưa', DINNER: 'Buổi tối' },
  nutritionRoadmapService: {
    profileCheck: jest.fn(),
    knowledgeDocuments: jest.fn(),
    preview: jest.fn(),
    create: jest.fn(),
    activate: jest.fn(),
  },
}));

jest.mock('@/api/services/profile.service', () => ({
  profileService: { getMine: jest.fn() },
}));

jest.mock('@/features/Health/components/nutrition-roadmap/MealRecipeCard', () => () => null);
jest.mock('expo-image-picker', () => ({}));

const profileService = jest.requireMock('@/api/services/profile.service').profileService as { getMine: jest.Mock };

const profileDetail = (overrides: Record<string, unknown> = {}) => ({
  id: 3, userId: 7, goal: 'WEIGHT_LOSS', activityLevel: 'Vừa phải', restrictions: '', painAreas: '', consent: true,
  avatarUrl: null, gender: 'MALE', age: 30, heightCm: 170, weightKg: 70,
  nutritionGoal: 'WEIGHT_LOSS', allergies: 'hải sản', foodPreferences: 'món luộc', dietaryRestrictions: 'ăn chay',
  ...overrides,
});

const service = jest.requireMock('@/api/services/nutrition-roadmap.service').nutritionRoadmapService as {
  profileCheck: jest.Mock;
  knowledgeDocuments: jest.Mock;
  preview: jest.Mock;
};

const profileReady = () => ({
  ready: true, profileId: 5, currentWeightKg: 62, diseaseCodes: [], missingFields: [], notes: [],
});

const previewResult = () => ({
  name: 'Lộ trình 7 ngày', startDate: '2026-12-10', endDate: '2026-12-16', durationDays: 7, type: 'MULTI_DAY',
  goal: null, overview: 'Cân bằng', focusPoints: [], limitationNote: null, days: [],
});

/** Đi qua bước 1 và 2 tới bước 3 (thời gian & nguồn tham khảo). */
async function goToStep3() {
  service.profileCheck.mockResolvedValue(profileReady());
  await renderScreen(<NutritionCreatePage />);
  fireEvent.changeText(await screen.findByPlaceholderText('Ví dụ: Giảm mỡ 7 ngày'), 'Lộ trình thử');
  fireEvent.press(await screen.findByText('Tiếp tục'));
  await screen.findByText('Bước 2 · Thiết lập mục tiêu dinh dưỡng');
  fireEvent.press(screen.getByText('Tiếp tục'));
  await screen.findByText('Bước 3 · Thời gian & nguồn tham khảo');
}

beforeEach(() => {
  (navigationService.navigate as jest.Mock).mockClear();
  profileService.getMine.mockResolvedValue(profileDetail());
});

describe('Tạo lộ trình dinh dưỡng – kiểm tra hồ sơ', () => {
  it('chưa có Hồ sơ sức khỏe → quay về trang tạo hồ sơ', async () => {
    service.profileCheck.mockResolvedValue({
      ready: false,
      profileId: null,
      currentWeightKg: null,
      diseaseCodes: [],
      missingFields: [{ field: 'profile', label: 'Hồ sơ sức khỏe', hint: 'Tạo hồ sơ trước.' }],
      notes: [],
    });
    await renderScreen(<NutritionCreatePage />);

    await waitFor(() => expect(navigationService.navigate).toHaveBeenCalledWith('HealthRecord'));
    expect(await screen.findByText('Chưa có Hồ sơ sức khỏe')).toBeTruthy();
  });

  it('đã có hồ sơ → ở lại bước 1 và không tự chuyển trang', async () => {
    service.profileCheck.mockResolvedValue(profileReady());

    await renderScreen(<NutritionCreatePage />);

    expect(await screen.findByText('Trạng thái hồ sơ')).toBeTruthy();
    expect(navigationService.navigate).not.toHaveBeenCalledWith('HealthRecord');
  });

  it('chưa nhập tên lộ trình → chặn sang bước 2', async () => {
    service.profileCheck.mockResolvedValue(profileReady());

    await renderScreen(<NutritionCreatePage />);
    expect(await screen.findByText('Trạng thái hồ sơ')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();

    fireEvent.changeText(screen.getByPlaceholderText('Ví dụ: Giảm mỡ 7 ngày'), '   ');
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled();
    expect(screen.queryByText('Bước 2 · Thiết lập mục tiêu dinh dưỡng')).toBeNull();
  });

  it('bước 2 lấy sẵn mục tiêu, sở thích, dị ứng từ hồ sơ và giữ nguyên khi bấm Tiếp tục', async () => {
    service.preview.mockResolvedValue(previewResult());
    await goToStep3();

    fireEvent.press(screen.getByText('Quay lại'));
    expect(await screen.findByText('Bước 2 · Thiết lập mục tiêu dinh dưỡng')).toBeTruthy();
    expect(await screen.findByText('Giảm cân')).toBeTruthy();
    expect(screen.getByDisplayValue('món luộc')).toBeTruthy();
    expect(screen.getByDisplayValue('hải sản, ăn chay')).toBeTruthy();

    fireEvent.press(screen.getByText('Tiếp tục'));
    fireEvent.press(await screen.findByText('AI tạo xem trước'));
    await waitFor(() => expect(service.preview).toHaveBeenCalledWith(expect.objectContaining({
      goal: 'Giảm cân',
      preferences: 'món luộc',
      avoidNote: 'hải sản, ăn chay',
    })));
  });

  it('hồ sơ chưa có mục tiêu dinh dưỡng → chặn sang bước 3', async () => {
    profileService.getMine.mockResolvedValue(profileDetail({ nutritionGoal: null }));
    service.profileCheck.mockResolvedValue(profileReady());
    await renderScreen(<NutritionCreatePage />);
    fireEvent.changeText(await screen.findByPlaceholderText('Ví dụ: Giảm mỡ 7 ngày'), 'Lộ trình thử');
    fireEvent.press(await screen.findByText('Tiếp tục'));
    await screen.findByText('Bước 2 · Thiết lập mục tiêu dinh dưỡng');

    fireEvent.press(screen.getByText('Tiếp tục'));

    expect(await screen.findByText('Vui lòng chọn mục tiêu dinh dưỡng.')).toBeTruthy();
    expect(screen.queryByText('Bước 3 · Thời gian & nguồn tham khảo')).toBeNull();
  });

  it('không còn giao diện chọn nguồn tham khảo và vẫn tạo xem trước được', async () => {
    service.preview.mockResolvedValue(previewResult());
    await goToStep3();

    expect(screen.queryByText('Nguồn tham khảo')).toBeNull();
    expect(screen.queryByText('Chọn tất cả')).toBeNull();
    expect(screen.getByText('AI dùng toàn bộ tài liệu Dinh dưỡng đã duyệt, ưu tiên tài liệu theo bệnh lý trong hồ sơ của bạn.')).toBeTruthy();
    fireEvent.press(screen.getByText('AI tạo xem trước'));

    await waitFor(() => expect(service.preview).toHaveBeenCalled());
    expect((service.preview.mock.calls[0][0] as Record<string, unknown>).documentIds).toBeUndefined();
  });

  it('bước 3 chọn giờ 3 bữa và gửi kèm khi tạo xem trước', async () => {
    service.preview.mockResolvedValue(previewResult());
    await goToStep3();

    expect(screen.getByDisplayValue('07:00')).toBeTruthy();
    expect(screen.getByDisplayValue('12:00')).toBeTruthy();
    expect(screen.getByDisplayValue('18:30')).toBeTruthy();

    fireEvent.changeText(screen.getByDisplayValue('07:00'), '05:30');
    await waitFor(() => expect(screen.getByDisplayValue('05:30')).toBeTruthy());
    fireEvent.changeText(screen.getByDisplayValue('18:30'), '19:00');
    await waitFor(() => expect(screen.getByDisplayValue('19:00')).toBeTruthy());
    fireEvent.press(screen.getByText('AI tạo xem trước'));

    await waitFor(() => expect(service.preview).toHaveBeenCalledWith(expect.objectContaining({
      mealTimes: { breakfast: '05:30', lunch: '12:00', dinner: '19:00' },
    })));
  });

  it('giờ bữa sai thứ tự → báo lỗi và chặn tạo xem trước', async () => {
    await goToStep3();

    fireEvent.changeText(screen.getByDisplayValue('07:00'), '13:00');

    expect(await screen.findByText('Giờ bữa phải tăng dần: sáng < trưa < tối.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'AI tạo xem trước' })).toBeDisabled();
    expect(service.preview).not.toHaveBeenCalled();
  });
});
