import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import RoadmapDaySchedule from './RoadmapDaySchedule';
import { renderScreen } from '@/test-utils/render';
import type { RoadmapDayDetail } from '@/api/services/coach.service';

const session = (patch: Partial<RoadmapDayDetail>): RoadmapDayDetail => ({
  dayOfWeek: 1, date: '2026-12-14', sessionName: 'Buổi sáng', focus: 'Sức mạnh', estimatedMinutes: 30,
  exercises: [{ name: 'Squat', sets: 3, reps: '12', restSeconds: '60s', note: '' }], guidance: '', safetyNote: '', startTime: '06:00', endTime: '06:30', ...patch,
});

describe('RoadmapDaySchedule', () => {
  it('chỉ render buổi của ngày đang chọn, đổi ngày thì mới hiện buổi ngày đó', async () => {
    const days = [session({ dayOfWeek: 1, sessionName: 'Buổi thứ hai' }), session({ dayOfWeek: 3, date: '2026-12-16', sessionName: 'Buổi thứ tư' })];
    await renderScreen(<RoadmapDaySchedule days={days} pendingDoctor={false} readOnly />);
    expect(await screen.findByText('Buổi thứ hai')).toBeTruthy();
    expect(screen.queryByText('Buổi thứ tư')).toBeNull();
    fireEvent.press(screen.getByLabelText(/Thứ 4, 1 buổi/));
    expect(await screen.findByText('Buổi thứ tư')).toBeTruthy();
    expect(screen.queryByText('Buổi thứ hai')).toBeNull();
  });

  it('mở một buổi để xem bài tập chi tiết', async () => {
    await renderScreen(<RoadmapDaySchedule days={[session({})]} pendingDoctor={false} readOnly />);
    fireEvent.press(await screen.findByLabelText(/Buổi Sáng 06:00-06:30/));
    expect(await screen.findByText('Squat')).toBeTruthy();
    expect(screen.getByText(/3 hiệp × 12/)).toBeTruthy();
  });

  it('ngày chỉ ăn: mỗi bữa một thẻ có giờ, không có nhãn null', async () => {
    const meals = [
      session({ dayOfWeek: 5, date: '2026-12-18', sessionName: 'Bữa sáng', focus: 'Bữa sáng · Giảm cân', estimatedMinutes: 0, exercises: [], startTime: '07:00', endTime: null, meals: ['Bữa sáng 07:00 · Giảm cân'] }),
      session({ dayOfWeek: 5, date: '2026-12-18', sessionName: 'Bữa trưa', focus: 'Bữa trưa · Giảm cân', estimatedMinutes: 0, exercises: [], startTime: '12:00', endTime: null, meals: ['Bữa trưa 12:00 · Giảm cân'] }),
      session({ dayOfWeek: 5, date: '2026-12-18', sessionName: 'Bữa tối', focus: 'Bữa tối · Giảm cân', estimatedMinutes: 0, exercises: [], startTime: '18:30', endTime: null, meals: ['Bữa tối 18:30 · Giảm cân'] }),
    ];
    await renderScreen(<RoadmapDaySchedule days={meals} pendingDoctor={false} readOnly />);
    expect(await screen.findByText('Bữa sáng')).toBeTruthy();
    expect(screen.getByText('Bữa trưa')).toBeTruthy();
    expect(screen.getByText('Bữa tối')).toBeTruthy();
    expect(screen.getByText('07:00')).toBeTruthy();
    expect(screen.queryByText(/null/)).toBeNull();
  });

  it('xen kẽ bữa ăn và buổi tập theo giờ trong ngày', async () => {
    const days = [
      session({ dayOfWeek: 1, startTime: '06:00', endTime: '06:30', sessionName: 'Tập sáng' }),
      session({ dayOfWeek: 1, startTime: '07:00', endTime: null, sessionName: 'Bữa sáng', exercises: [], estimatedMinutes: 0, meals: ['Bữa sáng 07:00 · Giảm cân'] }),
      session({ dayOfWeek: 1, startTime: '12:00', endTime: null, sessionName: 'Bữa trưa', exercises: [], estimatedMinutes: 0, meals: ['Bữa trưa 12:00 · Giảm cân'] }),
      session({ dayOfWeek: 1, startTime: '14:00', endTime: '14:30', sessionName: 'Tập chiều' }),
    ];
    await renderScreen(<RoadmapDaySchedule days={days} pendingDoctor={false} readOnly />);
    const names = await screen.findAllByText(/^(Tập sáng|Bữa sáng|Bữa trưa|Tập chiều)$/);
    expect(names.map((node) => node.props.children)).toEqual(['Tập sáng', 'Bữa sáng', 'Bữa trưa', 'Tập chiều']);
  });

  const meal = (patch: Partial<RoadmapDayDetail>): RoadmapDayDetail => session({
    dayOfWeek: 5, date: '2026-12-18', sessionName: 'Bữa sáng', focus: 'Bữa sáng', estimatedMinutes: 0,
    exercises: [], startTime: '07:00', endTime: null, meals: ['Bữa sáng 07:00 · Giảm cân'],
    mealOptions: [
      { name: 'Chuối + sữa', reason: 'Trước tập: carb nhanh', caloriesKcal: 210, proteinG: 8, carbG: 38, fatG: 4 },
      { name: 'Yến mạch + sữa', reason: 'Trước tập: năng lượng ổn định', caloriesKcal: 280, proteinG: 12, carbG: 40, fatG: 7 },
      { name: 'Bánh mì + trứng', reason: 'Trước tập: carb chậm + đạm', caloriesKcal: 320, proteinG: 16, carbG: 36, fatG: 11 },
    ], ...patch,
  });

  it('hiện 3 món gợi ý nhưng chưa cho chọn khi lộ trình chưa duyệt', async () => {
    const onSelectMeal = jest.fn();
    await renderScreen(<RoadmapDaySchedule days={[meal({})]} pendingDoctor readOnly onSelectMeal={onSelectMeal} />);
    fireEvent.press(await screen.findByLabelText('Hiện chi tiết Bữa sáng'));
    expect(await screen.findByText('Món đề xuất (3)')).toBeTruthy();
    expect(screen.getByText('Chuối + sữa')).toBeTruthy();
    expect(screen.getByText('Yến mạch + sữa')).toBeTruthy();
    expect(screen.getByText('Bánh mì + trứng')).toBeTruthy();
    expect(screen.getByText('Lộ trình được duyệt xong mới chọn được món.')).toBeTruthy();
    fireEvent.press(screen.getByText('Chuối + sữa'));
    expect(onSelectMeal).not.toHaveBeenCalled();
  });

  it('cho chọn 1 món sau khi lộ trình đã duyệt và đánh dấu món đang chọn', async () => {
    const onSelectMeal = jest.fn();
    await renderScreen(<RoadmapDaySchedule days={[meal({ selectedMeal: 'Yến mạch + sữa' })]} pendingDoctor={false} readOnly mealSelectable onSelectMeal={onSelectMeal} />);
    fireEvent.press(await screen.findByLabelText('Hiện chi tiết Bữa sáng'));
    expect(await screen.findByText('Yến mạch + sữa')).toBeTruthy();
    // Món đã chọn thì danh sách gợi ý thu lại, bấm "Đổi món khác" mới mở lại.
    expect(screen.queryByText('Chuối + sữa')).toBeNull();
    fireEvent.press(screen.getByLabelText('Đổi món khác cho Bữa sáng'));
    fireEvent.press(await screen.findByLabelText('Chọn món Chuối + sữa cho Bữa sáng'));
    expect(onSelectMeal).toHaveBeenCalledWith(expect.objectContaining({ sessionName: 'Bữa sáng' }), 'Chuối + sữa');
  });
});
