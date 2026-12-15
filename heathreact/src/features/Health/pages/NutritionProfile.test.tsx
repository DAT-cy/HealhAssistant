import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { navigationService } from '@/routes';
import { renderScreen } from '@/test-utils/render';
import NutritionProfilePage, { splitItems } from './NutritionProfile';

jest.mock('@/routes', () => ({
  navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() },
}));

jest.mock('@/api/services/profile.service', () => ({
  profileService: { getMine: jest.fn(), updateNutritionProfile: jest.fn() },
}));
jest.mock('@/api/services/nutrition-roadmap.service', () => ({
  nutritionRoadmapService: { list: jest.fn() },
}));

const profileService = jest.requireMock('@/api/services/profile.service').profileService as { getMine: jest.Mock; updateNutritionProfile: jest.Mock };
const roadmapService = jest.requireMock('@/api/services/nutrition-roadmap.service').nutritionRoadmapService as { list: jest.Mock };

// Chỉ số cơ thể nằm ở Hồ sơ người dùng; Hồ sơ dinh dưỡng chỉ hiển thị chứ không sửa.
const profile = {
  id: 1, userId: 9, goal: 'Giảm cân', activityLevel: 'Trung bình', restrictions: 'Không có', painAreas: 'Không có',
  consent: true, avatarUrl: null, gender: 'MALE', age: 30, heightCm: 175, weightKg: 80, allergies: 'hải sản',
};

const activeRoadmap = {
  id: 3, name: 'Lộ trình 7 ngày', type: 'MULTI_DAY', status: 'ACTIVE', goal: 'Giảm cân', startDate: '2026-12-10',
  endDate: '2026-12-16', totalDays: 7, completedMeals: 2, totalMeals: 21, progressPercent: 10,
  baselineWeightKg: 80, endlineWeightKg: null, hasEvaluation: false, createdAt: '2026-12-10T08:00:00',
};

beforeEach(() => {
  (navigationService.navigate as jest.Mock).mockClear();
  profileService.updateNutritionProfile.mockReset();
  roadmapService.list.mockResolvedValue([]);
});

describe('Hồ sơ dinh dưỡng – giao diện', () => {
  it('các chỉ số cơ bản cũng nhập được ngay tại đây, không cần chuyển màn', async () => {
    profileService.getMine.mockResolvedValue(profile);
    await renderScreen(<NutritionProfilePage />);

    expect(await screen.findAllByText(/80 kg hiện tại/)).toBeTruthy();
    // Cả 5 mục cơ bản đều là nút nhập trực tiếp.
    for (const name of [/^Tuổi/, /^Giới tính/, /^Chiều cao/, /^Cân nặng hiện tại/, /^Mức độ vận động/]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
  });

  it('dị ứng thực phẩm: tách theo dấu phẩy và hiển thị từng món thành viên tròn', async () => {
    profileService.getMine.mockResolvedValue({ ...profile, allergies: 'hải sản, đậu phộng,, Hải sản', foodPreferences: 'món luộc, ăn chay', dietaryRestrictions: 'không gluten; kiêng sữa' });
    await renderScreen(<NutritionProfilePage />);

    await screen.findAllByText(/80 kg hiện tại/);
    // Trùng lặp (không phân biệt hoa thường) và mục rỗng bị bỏ.
    expect(splitItems('hải sản, đậu phộng,, Hải sản')).toEqual(['hải sản', 'đậu phộng']);
    // Mỗi món là một viên có vòng tròn chứa chữ cái đầu.
    expect(screen.getByLabelText('hải sản')).toBeTruthy();
    expect(screen.getByLabelText('đậu phộng')).toBeTruthy();
    expect(screen.getAllByText('H').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Đ').length).toBeGreaterThan(0);
    // Sở thích ăn uống và chế độ ăn đặc biệt cũng hiển thị thành viên.
    expect(screen.getByLabelText('món luộc')).toBeTruthy();
    expect(screen.getByLabelText('ăn chay')).toBeTruthy();
    expect(screen.getByLabelText('không gluten')).toBeTruthy();
    expect(screen.getByLabelText('kiêng sữa')).toBeTruthy();
  });

  it('chưa có mục tiêu dinh dưỡng → khoá tạo lộ trình (business rule)', async () => {
    profileService.getMine.mockResolvedValue(profile);
    await renderScreen(<NutritionProfilePage />);

    expect(await screen.findByText(/chưa tạo được lộ trình bữa ăn/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tạo lộ trình' })).toBeDisabled();
  });

  it('chọn mục tiêu trong bảng nhập rồi lưu → gửi đúng các trường của Hồ sơ dinh dưỡng', async () => {
    profileService.getMine.mockResolvedValue(profile);
    profileService.updateNutritionProfile.mockResolvedValue({ ...profile, nutritionGoal: 'WEIGHT_LOSS' });
    await renderScreen(<NutritionProfilePage />);

    // Mở mục "Mục tiêu dinh dưỡng" để nhập tại chỗ (không chuyển màn).
    await screen.findAllByText(/80 kg hiện tại/);
    fireEvent.press(screen.getByRole('button', { name: /Mục tiêu dinh dưỡng/ }));
    fireEvent.press(await screen.findByRole('radio', { name: /Giảm cân/ }));
    // State đổi sau khi chọn → đợi nhãn nút chuyển sang "Lưu" rồi mới bấm.
    fireEvent.press(await screen.findByRole('button', { name: 'Lưu Hồ sơ dinh dưỡng' }));

    await waitFor(() => expect(profileService.updateNutritionProfile).toHaveBeenCalledWith(expect.objectContaining({
      nutritionGoal: 'WEIGHT_LOSS',
    })));
    // Chỉ số cơ thể gửi qua đúng các trường cơ bản, không đụng mục tiêu sức khỏe.
    const body = profileService.updateNutritionProfile.mock.calls[0][0];
    expect(body).not.toHaveProperty('goal');
    expect(navigationService.navigate).not.toHaveBeenCalled();
  });

  it('không còn mục "Mục cần bổ sung" – các mục dinh dưỡng nằm trong danh sách nhập trực tiếp', async () => {
    profileService.getMine.mockResolvedValue(profile);
    await renderScreen(<NutritionProfilePage />);

    await screen.findAllByText(/80 kg hiện tại/);
    expect(screen.queryByText('Mục cần bổ sung')).toBeNull();
    expect(screen.getByRole('button', { name: /Mục tiêu dinh dưỡng/ })).toBeTruthy();
  });

  it('có lộ trình đang chạy → nhắc không tự đổi kế hoạch, cho phép AI tính lại', async () => {
    profileService.getMine.mockResolvedValue({ ...profile, nutritionGoal: 'WEIGHT_LOSS' });
    roadmapService.list.mockResolvedValue([activeRoadmap]);
    await renderScreen(<NutritionProfilePage />);

    // Có lộ trình ACTIVE → nút tính lại được mở; không có thì bị khoá.
    await waitFor(() => expect(screen.getByRole('button', { name: 'AI tính lại' })).toBeEnabled());
    fireEvent.press(screen.getByRole('button', { name: 'AI tính lại' }));
    expect(navigationService.navigate).toHaveBeenCalledWith('NutritionCreate');
  });
});
