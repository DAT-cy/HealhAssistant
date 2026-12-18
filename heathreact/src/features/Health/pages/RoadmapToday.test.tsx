import React from 'react';
import { screen } from '@testing-library/react-native';
import RoadmapTodayPage from './RoadmapToday';
import { coachService } from '@/api/services/coach.service';
import { renderScreen } from '@/test-utils/render';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({}), router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() } }));
jest.mock('@/api/services/coach.service', () => ({
  coachService: { activeWithFallback: jest.fn(), scheduleDay: jest.fn(), roadmapDays: jest.fn(), scheduleHistory: jest.fn(), selectMeal: jest.fn() },
}));
jest.mock('@/components/ui/Screen', () => {
  const ReactActual = jest.requireActual('react');
  const { Text: TextActual } = jest.requireActual('react-native');
  return { __esModule: true, default: ({ children }: { children: React.ReactNode }) => ReactActual.createElement(TextActual, null, children) };
});

const mocked = coachService as jest.Mocked<typeof coachService>;
const now = new Date();
const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
const day = {
  roadmapId: 1, roadmapTitle: 'Lộ trình 4 tuần', dayIndex: 0, date: '2026-12-17', status: 'UPCOMING',
  totalSlots: 1, completedSlots: 0, expectedMinutes: 30, actualMinutes: 0, weeklyFocus: '', safetyNotes: [],
  slots: [{ id: 10, dayIndex: 0, date: '2026-12-17', sessionPeriod: 'MORNING', startTime: nowTime, endTime: '23:59', activityType: 'RUNNING', activity: 'Chạy bộ', durationMinutes: 30, status: 'UPCOMING', startedAt: null, completedAt: null, actualDurationMinutes: null, notes: null, skipReason: null }],
};
const meal = { dayOfWeek: 5, date: null, sessionName: 'Bữa trưa', focus: '', estimatedMinutes: 0, exercises: [], guidance: '', safetyNote: '', startTime: '23:58', endTime: null, meals: ['Cơm gà'] };
const activeRoadmap = { id: 1, title: 'Lộ trình 4 tuần', status: 'ACTIVE', startDate: '2026-12-01', durationWeeks: 4 };

describe('RoadmapTodayPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.activeWithFallback.mockResolvedValue(activeRoadmap as never);
    mocked.roadmapDays.mockResolvedValue([]);
    mocked.scheduleHistory.mockResolvedValue([]);
  });

  it('xen kẽ buổi tập và bữa ăn trong lịch ngày', async () => {
    mocked.scheduleDay.mockResolvedValue(day as never);
    mocked.roadmapDays.mockResolvedValue([{ ...meal, dayOfWeek: new Date().getDay() || 7 }] as never);
    await renderScreen(<RoadmapTodayPage />);
    expect(await screen.findByText('Lịch trong ngày')).toBeTruthy();
    expect(screen.getAllByText('Chạy bộ').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bữa trưa').length).toBeGreaterThan(0);
  });

  it('báo ngày nghỉ khi không có buổi tập', async () => {    mocked.scheduleDay.mockResolvedValue({ ...day, status: 'REST', totalSlots: 0, slots: [], expectedMinutes: 0 } as never);
    await renderScreen(<RoadmapTodayPage />);
    expect(await screen.findByText(/chưa có lịch tập luyện/)).toBeTruthy();
  });

  it('không gọi API ngày khi hôm nay nằm ngoài thời lượng lộ trình', async () => {
    mocked.activeWithFallback.mockResolvedValue({ ...activeRoadmap, startDate: '2020-01-01', durationWeeks: 1 } as never);
    await renderScreen(<RoadmapTodayPage />);
    expect(await screen.findByText(/ngoài thời gian của lộ trình/)).toBeTruthy();
    expect(mocked.scheduleDay).not.toHaveBeenCalled();
  });

  it('nhắc tạo lộ trình khi chưa có lộ trình đang hoạt động', async () => {
    mocked.activeWithFallback.mockResolvedValue(null);
    await renderScreen(<RoadmapTodayPage />);
    expect(await screen.findByText(/chưa có lộ trình đang hoạt động/)).toBeTruthy();
  });

  it('chọn món trong bữa ăn: gọi API và dùng món đó ngay', async () => {
    mocked.scheduleDay.mockResolvedValue({ ...day, slots: [] } as never);
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const mealSession = {
      ...meal,
      dayOfWeek: new Date().getDay() || 7,
      date: todayIso,
      mealOptions: [{ name: 'Cơm gà', caloriesKcal: 520, proteinG: 30 }, { name: 'Salad ức gà', caloriesKcal: 300, proteinG: 35 }],
      selectedMeal: null,
    };
    mocked.roadmapDays.mockResolvedValue([mealSession] as never);
    mocked.selectMeal.mockResolvedValue([{ ...mealSession, selectedMeal: 'Salad ức gà' }] as never);
    await renderScreen(<RoadmapTodayPage />);
    const { fireEvent, waitFor } = jest.requireActual('@testing-library/react-native');
    fireEvent.press(await screen.findByLabelText('Hiện chi tiết Bữa trưa'));
    const option = await screen.findByLabelText('Chọn món Salad ức gà cho Bữa trưa');
    fireEvent.press(option);
    await waitFor(() => expect(mocked.selectMeal).toHaveBeenCalledWith(1, expect.objectContaining({ option: 'Salad ức gà' })));
    expect(await screen.findByText('Món đã chọn')).toBeTruthy();
  });
});
