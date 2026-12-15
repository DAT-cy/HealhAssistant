import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { appStorage } from '@/utils/storage';
import { renderScreen } from '@/test-utils/render';
import FitnessHomePage from './FitnessHome';

jest.mock('@/routes', () => ({ navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() } }));

/**
 * Đối chiếu BA-02 UC-07 (Recovery Check-in) và BR-033..BR-036 trên Fitness Home.
 */

beforeEach(async () => {
  await appStorage.removeItem('workout_engine_state_v1');
});

describe('Fitness Home – check-in phục hồi', () => {
  it('hiện buổi tập hôm nay và lời mời check-in khi chưa có dữ liệu', async () => {
    await renderScreen(<FitnessHomePage />);
    expect(await screen.findByText('Tập luyện Gym')).toBeTruthy();
    expect(screen.getAllByText(/Check-in/).length).toBeGreaterThan(0);
    expect(screen.getByText('Lưu check-in')).toBeTruthy();
  });

  it('báo đau khi check-in → bật Safety Hold và cảnh báo tạm dừng tăng tải (BR-035)', async () => {
    await renderScreen(<FitnessHomePage />);
    await fireEvent.press(screen.getByText('Tôi đang đau hoặc thấy khó chịu'));
    await fireEvent.press(screen.getByText('Lưu check-in'));

    expect(await screen.findByText(/Đang tạm dừng tăng tải/)).toBeTruthy();
    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.checkins).toHaveLength(1);
    expect(saved.checkins[0].painFlag).toBe(true);
    expect(saved.safetyHold.active).toBe(true);
  });

  it('không báo đau → lưu check-in và không tạo Safety Hold (BR-033)', async () => {
    await renderScreen(<FitnessHomePage />);
    await fireEvent.press(screen.getByText('Lưu check-in'));

    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.checkins).toHaveLength(1);
    expect(saved.safetyHold).toBeNull();
    expect(screen.queryByText(/Đang tạm dừng tăng tải/)).toBeNull();
  });

  it('check-in tiếp theo không báo đau → gỡ Safety Hold đã bật trước đó', async () => {
    await appStorage.setItem('workout_engine_state_v1', JSON.stringify({
      sessions: [], checkins: [], decisions: [], appliedLoads: {},
      safetyHold: { active: true, reason: 'Đau vai', createdAt: '2026-12-08T00:00:00Z' },
    }));
    await renderScreen(<FitnessHomePage />);
    expect(await screen.findByText(/Đang tạm dừng tăng tải/)).toBeTruthy();

    await fireEvent.press(screen.getByText('Lưu check-in'));

    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.safetyHold.active).toBe(false);
    expect(saved.checkins).toHaveLength(1);
  });

  it('check-in có tín hiệu phục hồi kém → hiện gợi ý giữ/giảm tải, không kết luận y khoa (BR-031)', async () => {
    await renderScreen(<FitnessHomePage />);
    await fireEvent.press(screen.getByLabelText('Năng lượng: 1 trên 5'));
    await fireEvent.press(screen.getByText('Lưu check-in'));

    expect(await screen.findByText(/nên giữ hoặc giảm tải/)).toBeTruthy();
    expect(screen.getByText(/không phải kết luận y khoa/)).toBeTruthy();
  });
});
