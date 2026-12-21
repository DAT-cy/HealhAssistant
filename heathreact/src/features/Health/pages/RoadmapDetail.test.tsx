import React from 'react';
import { screen } from '@testing-library/react-native';
import RoadmapDetailPage, { nextStartDate } from './RoadmapDetail';
import { coachService } from '@/api/services/coach.service';
import { renderScreen } from '@/test-utils/render';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: '4' }), router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/api/services/coach.service', () => ({ coachService: { getRoadmap: jest.fn(), roadmapDays: jest.fn(), progress: jest.fn(), roadmapEvaluation: jest.fn() } }));
jest.mock('@/api/services/doctor-request.service', () => ({ doctorRequestService: { mine: jest.fn().mockResolvedValue([]), get: jest.fn() } }));
jest.mock('@/api/services/profile.service', () => ({ profileService: { getMine: jest.fn().mockResolvedValue({ goal: 'giảm cân' }) } }));
jest.mock('@/features/Health/components/RoadmapWizardModal', () => ({ __esModule: true, default: (props: Record<string, unknown>) => { const { View, Text } = require('react-native'); const { mergeIntoRoadmapId, initialStep } = props as { mergeIntoRoadmapId?: number; initialStep?: number }; return <View testID="roadmap-wizard"><Text>{`merge:${mergeIntoRoadmapId ?? ''};step:${initialStep ?? ''}`}</Text></View>; } }));
jest.mock('@/features/Health/components/RoadmapProgressTracker', () => () => null);
jest.mock('@/features/Health/components/RoadmapMonthCalendar', () => () => null);
jest.mock('@/features/Health/components/RoadmapDaySchedule', () => () => null);

const mocked = coachService as jest.Mocked<typeof coachService>;

const roadmap = (patch: Record<string, unknown>) => ({
  id: 4, title: 'Lộ trình 4 tuần', overview: 'Tập đều', weeklyPlan: '[]', safetyNotes: '[]', fullText: null,
  source: 'gemini', status: 'ACTIVE', startDate: '2026-11-01', durationWeeks: 4, versionNumber: 1,
  previousRoadmapId: null, nextRoadmapId: null, changeReason: null, promptVersion: null, schemaVersion: null,
  createdAt: '2026-11-01T08:00:00Z', ...patch,
});

/** Báo cáo đánh giá tối thiểu để màn hình render được thẻ kết quả. */
const evaluation = (patch: Record<string, unknown>) => ({
  roadmapId: 4, roadmapTitle: 'Lộ trình 4 tuần', status: 'COMPLETED', early: false, progressPercent: 67,
  totalSlots: 9, completedSlots: 6, skippedSlots: 0, cancelledSlots: 0, remainingSlots: 3, completedDays: 4, totalActiveDays: 6,
  plannedMinutes: 300, actualMinutes: 240, mealsPlanned: 3, mealsSelected: 2, totalDistanceKm: 0, totalSteps: 0,
  baselineWeightKg: 60, finalWeightKg: 58, weightChangeKg: -2, weightPhotoUrl: null, score: 47,
  summary: 'Tóm tắt', strengths: [], gaps: [], limitations: [], recommendations: [], aiAssessment: null,
  modelVersion: 'RULE_BASED_V1', createdAt: '2026-12-18T21:59:12Z', ...patch,
});

describe('RoadmapDetailPage: lộ trình tiếp theo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mocked.roadmapDays.mockResolvedValue([] as never);
    mocked.progress.mockResolvedValue({ progressPercent: 100 } as never);
    mocked.roadmapEvaluation.mockResolvedValue(null as never);
  });

  it('hiện nút tạo lộ trình tiếp theo khi lộ trình đã hoàn thành', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'COMPLETED' }) as never);
    await renderScreen(<RoadmapDetailPage />);
    expect(await screen.findByText('Tạo lộ trình tiếp theo')).toBeTruthy();
    expect(screen.queryByText('Mở lộ trình tiếp theo')).toBeNull();
  });

  it('không hiện tạo lộ trình tiếp theo khi lộ trình đã có lộ trình nối tiếp', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'COMPLETED', nextRoadmapId: 9 }) as never);
    await renderScreen(<RoadmapDetailPage />);
    await screen.findByText('Theo dõi tiến độ');
    expect(screen.queryByText('Tạo lộ trình tiếp theo')).toBeNull();
    expect(screen.queryByText('Mở lộ trình tiếp theo')).toBeNull();
  });

  it('không hiện đánh giá sớm ở lộ trình cha đã có con', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'ACTIVE', nextRoadmapId: 9 }) as never);
    mocked.progress.mockResolvedValue({ progressPercent: 40 } as never);
    await renderScreen(<RoadmapDetailPage />);
    await screen.findByText('Theo dõi tiến độ');
    expect(screen.queryByText('Đánh giá sớm')).toBeNull();
  });

  it('hiện đánh giá sớm ở con mới nhất đang hoạt động', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'ACTIVE' }) as never);
    mocked.progress.mockResolvedValue({ progressPercent: 40 } as never);
    await renderScreen(<RoadmapDetailPage />);
    expect(await screen.findByText('Đánh giá sớm')).toBeTruthy();
  });

  it('đang hoạt động thì chỉ có đánh giá sớm, chưa tạo lộ trình tiếp theo', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'ACTIVE' }) as never);
    mocked.progress.mockResolvedValue({ progressPercent: 40 } as never);
    await renderScreen(<RoadmapDetailPage />);
    expect(await screen.findByText('Đánh giá sớm')).toBeTruthy();
    expect(screen.queryByText('Tạo lộ trình tiếp theo')).toBeNull();
  });

  it('đã đánh giá sớm (lộ trình vẫn hoạt động để nối tiếp) thì không hiện đánh giá sớm lần nữa', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'ACTIVE' }) as never);
    mocked.progress.mockResolvedValue({ progressPercent: 40 } as never);
    mocked.roadmapEvaluation.mockResolvedValue(evaluation({ early: true, progressPercent: 40 }) as never);
    await renderScreen(<RoadmapDetailPage />);
    await screen.findByText('Kết quả đánh giá lộ trình');
    expect(screen.queryByText('Đánh giá sớm')).toBeNull();
  });

  it('đang hoạt động và đã 100% thì hiện đánh giá & kết thúc lộ trình', async () => {
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'ACTIVE' }) as never);
    mocked.progress.mockResolvedValue({ progressPercent: 100 } as never);
    await renderScreen(<RoadmapDetailPage />);
    expect(await screen.findByText('Đánh giá & kết thúc lộ trình')).toBeTruthy();
    expect(screen.queryByText('Tạo lộ trình tiếp theo')).toBeNull();
  });

  it('mở wizard chế độ ghép (2 bước) khi bấm tạo lộ trình tiếp theo', async () => {
    const { fireEvent } = require('@testing-library/react-native');
    mocked.getRoadmap.mockResolvedValue(roadmap({ status: 'COMPLETED' }) as never);
    await renderScreen(<RoadmapDetailPage />);
    fireEvent.press(await screen.findByText('Tạo lộ trình tiếp theo'));
    const { waitFor } = require('@testing-library/react-native');
    await waitFor(() => expect(screen.getByTestId('roadmap-wizard')).toHaveTextContent('merge:4;step:3'));
  });
});

describe('nextStartDate', () => {
  it('bắt đầu ngay sau ngày cuối cùng của lịch đã sinh', () => {
    expect(nextStartDate('2026-11-01', 4, [{ date: '2026-12-18' }, { date: '2026-12-20' }])).toBe('2026-12-21');
  });

  it('hoàn thành sớm: lấy ngày hoàn thành thực tế + 1 thay vì ngày dự kiến cuối', () => {
    // Lộ trình 20–26 nhưng tập xong từ 20 → phần tiếp theo bắt đầu ngay 21 (kẹp không sớm hơn hôm nay).
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
    const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    expect(nextStartDate('2026-12-20', 1, [{ date: '2026-12-26' }], null, [iso])).toBe(tomorrowIso);
  });

  it('ngày hoàn thành thực tế đã qua thì bắt đầu từ hôm nay', () => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const yesterdayIso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
    expect(nextStartDate('2026-12-20', 1, [{ date: '2026-12-26' }], null, [yesterdayIso])).toBe(iso);
  });

  it('không có lịch thì tính theo startDate + số tuần', () => {
    expect(nextStartDate('2099-01-04', 2, [])).toBe('2099-01-19');
  });

  it('không trả ngày trong quá khứ', () => {
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    expect(nextStartDate('2020-01-01', 1, [])).toBe(iso);
  });
});
