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

jest.mock('@/features/Health/components/nutrition-roadmap/MealRecipeCard', () => () => null);
jest.mock('expo-image-picker', () => ({}));

const service = jest.requireMock('@/api/services/nutrition-roadmap.service').nutritionRoadmapService as {
  profileCheck: jest.Mock;
  knowledgeDocuments: jest.Mock;
  preview: jest.Mock;
};

beforeEach(() => {
  (navigationService.navigate as jest.Mock).mockClear();
  service.knowledgeDocuments.mockResolvedValue([]);
});

describe('Tạo lộ trình dinh dưỡng – kiểm tra hồ sơ', () => {
  it('chưa có Hồ sơ sức khỏe → quay về trang tạo hồ sơ', async () => {
    service.profileCheck.mockResolvedValue({
      ready: false,
      profileId: null,
      currentWeightKg: null,
      missingFields: [{ field: 'profile', label: 'Hồ sơ sức khỏe', hint: 'Tạo hồ sơ trước.' }],
      notes: [],
    });
    await renderScreen(<NutritionCreatePage />);

    await waitFor(() => expect(navigationService.navigate).toHaveBeenCalledWith('HealthRecord'));
    expect(await screen.findByText('Chưa có Hồ sơ sức khỏe')).toBeTruthy();
  });

  it('đã có hồ sơ → ở lại bước 1 và không tự chuyển trang', async () => {
    service.profileCheck.mockResolvedValue({
      ready: true,
      profileId: 5,
      currentWeightKg: 62,
      missingFields: [],
      notes: [],
    });

    await renderScreen(<NutritionCreatePage />);

    expect(await screen.findByText('Trạng thái hồ sơ')).toBeTruthy();
    expect(navigationService.navigate).not.toHaveBeenCalledWith('HealthRecord');
  });

  it('không có tài liệu → chặn tạo xem trước thay vì gửi request lỗi', async () => {
    service.profileCheck.mockResolvedValue({ ready: true, profileId: 5, currentWeightKg: 62, missingFields: [], notes: [] });
    service.knowledgeDocuments.mockResolvedValue([]);

    await renderScreen(<NutritionCreatePage />);
    fireEvent.press(await screen.findByText('Tiếp tục'));
    await screen.findByText('Bước 2 · Tài liệu kiến thức');
    fireEvent.press(screen.getByText('Tiếp tục'));
    await screen.findByText('Bước 3 · Thiết lập lộ trình');

    expect(await screen.findByText('Chọn ít nhất một tài liệu ở Bước 2 để AI tạo lộ trình.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'AI tạo xem trước' })).toBeDisabled();
    expect(service.preview).not.toHaveBeenCalled();
  });

  it('có tài liệu → tự chọn tài liệu đầu để tạo được xem trước', async () => {
    service.profileCheck.mockResolvedValue({ ready: true, profileId: 5, currentWeightKg: 62, missingFields: [], notes: [] });
    service.knowledgeDocuments.mockResolvedValue([
      { id: 11, title: 'Hướng dẫn dinh dưỡng', description: null, documentType: 'NUTRITION', sourceOrganization: null, sourceUrl: null, chunkCount: 3 },
    ]);
    service.preview.mockResolvedValue({
      name: 'Lộ trình 7 ngày', startDate: '2026-12-10', endDate: '2026-12-16', durationDays: 7, type: 'MULTI_DAY',
      goal: null, overview: 'Cân bằng', focusPoints: [], limitationNote: null, days: [],
    });

    await renderScreen(<NutritionCreatePage />);
    fireEvent.press(await screen.findByText('Tiếp tục'));
    await screen.findByText('Bước 2 · Tài liệu kiến thức');
    fireEvent.press(screen.getByText('Tiếp tục'));
    await screen.findByText('Bước 3 · Thiết lập lộ trình');
    fireEvent.press(screen.getByText('AI tạo xem trước'));

    await waitFor(() => expect(service.preview).toHaveBeenCalledWith(expect.objectContaining({ documentIds: [11] })));
  });
});
