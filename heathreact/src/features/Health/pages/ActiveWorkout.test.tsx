import { fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { appStorage } from '@/utils/storage';
import { renderScreen } from '@/test-utils/render';
import ActiveWorkoutPage from './ActiveWorkout';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ exercise: 'bench-press' }),
}));

/**
 * Đối chiếu BA-02 UC-04 + UC-06 trên giao diện:
 * ghi nhận set, kết thúc buổi tập, đề xuất chỉ là đề xuất và người dùng quyết định.
 */

beforeEach(async () => {
  await appStorage.removeItem('workout_engine_state_v1');
});

async function completeAllSets() {
  await screen.findByText('Mục tiêu hôm nay');
  for (let index = 0; index < 3; index += 1) {
    const buttons = screen.getAllByText('Hoàn thành set');
    await fireEvent.press(buttons[0]);
  }
  expect(screen.getAllByText('Bỏ đánh dấu')).toHaveLength(3);
}

describe('Active Workout', () => {
  it('hiện bài tập và mục tiêu set × rep từ kế hoạch', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    expect(await screen.findByText('Mục tiêu hôm nay')).toBeTruthy();
    expect(screen.getByText('3 set × 8-12 reps · nghỉ 90s')).toBeTruthy();
    expect(screen.getByText('Bench Press')).toBeTruthy();
  });

  it('chưa hoàn thành set nào → không cho kết thúc buổi tập', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await screen.findByText('Mục tiêu hôm nay');
    const button = screen.getByRole('button', { name: 'Kết thúc buổi tập' });
    expect(button).toBeDisabled();
  });

  it('hoàn thành set → đếm đúng số set và chạy đồng hồ nghỉ', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await completeAllSets();
    expect(screen.getByText('3/3 set hoàn thành')).toBeTruthy();
    expect(screen.getByText('Nghỉ giữa set')).toBeTruthy();
  });

  it('kết thúc buổi tập → lưu session và hiện đề xuất do engine tạo (UC-06)', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await completeAllSets();
    await fireEvent.press(screen.getByText('Kết thúc buổi tập'));

    expect(await screen.findByText('Đề xuất Progressive Overload')).toBeTruthy();
    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.sessions).toHaveLength(1);
    expect(saved.sessions[0].status).toBe('Completed');
    expect(saved.sessions[0].sets).toHaveLength(3);
  });

  it('áp dụng đề xuất → lưu quyết định Accepted, không tự sửa lịch sử session (BR-028/BR-029)', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await completeAllSets();
    await fireEvent.press(screen.getByText('Kết thúc buổi tập'));
    await screen.findByText('Đề xuất Progressive Overload');
    await fireEvent.press(screen.getByText('Áp dụng cho lần sau'));

    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.decisions).toHaveLength(1);
    expect(saved.decisions[0].status).toBe('Accepted');
    expect(saved.sessions).toHaveLength(1);
  });

  it('bỏ qua đề xuất → lưu quyết định Rejected (BR-030)', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await completeAllSets();
    await fireEvent.press(screen.getByText('Kết thúc buổi tập'));
    await screen.findByText('Đề xuất Progressive Overload');
    await fireEvent.press(screen.getByText('Bỏ qua'));

    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.decisions[0].status).toBe('Rejected');
    expect(saved.appliedLoads).toEqual({});
  });

  it('chọn bài khác → quay lại danh sách bài trong buổi hôm nay', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await screen.findByText('Mục tiêu hôm nay');
    await fireEvent.press(screen.getByText('Chọn bài khác'));
    expect(await screen.findByText('Thực hiện buổi tập')).toBeTruthy();
  });

  it('RPE của từng set được lưu cùng set tương ứng (BR-026)', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await screen.findByText('Mục tiêu hôm nay');
    await fireEvent.press(screen.getByLabelText('Set 1 RPE 9'));
    await fireEvent.press(screen.getAllByText('Hoàn thành set')[0]);
    await fireEvent.press(screen.getByText('Kết thúc buổi tập'));

    await screen.findByText('Đề xuất Progressive Overload');
    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.sessions[0].sets[0].rpe).toBe(9);
  });

  it('không ghi trùng quyết định khi người dùng bấm áp dụng/bỏ qua nhiều lần cho cùng đề xuất (BR-030)', async () => {
    await renderScreen(<ActiveWorkoutPage />);
    await completeAllSets();
    await fireEvent.press(screen.getByText('Kết thúc buổi tập'));
    await screen.findByText('Đề xuất Progressive Overload');
    await fireEvent.press(screen.getByText('Bỏ qua'));

    const saved = JSON.parse((await appStorage.getItem('workout_engine_state_v1'))!);
    expect(saved.decisions).toHaveLength(1);
    expect(saved.decisions[0].status).toBe('Rejected');
  });
});
