import React from 'react';
import { screen } from '@testing-library/react-native';
import RoadmapDayDetailPage from './RoadmapDayDetail';
import { coachService } from '@/api/services/coach.service';
import { renderScreen } from '@/test-utils/render';

jest.mock('expo-router', () => ({ useLocalSearchParams: () => ({ id: '4', date: '2026-12-17' }), router: { push: jest.fn(), back: jest.fn() } }));
jest.mock('@/api/services/coach.service', () => ({ coachService: { roadmapDays: jest.fn() } }));
jest.mock('@/api/services/doctor-request.service', () => ({ doctorRequestService: { mine: jest.fn().mockResolvedValue([]) } }));

const mocked = coachService as jest.Mocked<typeof coachService>;
const session = {
  dayOfWeek: 4, date: null, sessionName: 'Buổi tối thứ năm', focus: 'Sức mạnh chân', estimatedMinutes: 40,
  exercises: [
    { name: 'Squat', sets: 3, reps: '12', restSeconds: '60s', note: 'Giữ lưng thẳng' },
    { name: 'Plank', sets: 3, reps: '30 giây', restSeconds: '45s', note: '' },
  ],
  guidance: 'Khởi động 5 phút', safetyNote: 'Dừng nếu đau đầu gối', startTime: '19:00', endTime: '19:40',
};

describe('RoadmapDayDetailPage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('hiện các buổi và bài tập của đúng thứ trong ngày đã chọn', async () => {
    mocked.roadmapDays.mockResolvedValue([session, { ...session, dayOfWeek: 2, sessionName: 'Buổi tối thứ ba' }] as never);
    await renderScreen(<RoadmapDayDetailPage />);
    expect(await screen.findByText('Buổi tối thứ năm')).toBeTruthy();
    expect(screen.queryByText('Buổi tối thứ ba')).toBeNull();
    expect(screen.getByText('Squat')).toBeTruthy();
    expect(screen.getByText(/3 hiệp × 12/)).toBeTruthy();
    expect(screen.getByText('Khởi động 5 phút')).toBeTruthy();
    expect(screen.getByText('Dừng nếu đau đầu gối')).toBeTruthy();
  });

  it('báo ngày nghỉ khi ngày đó không có buổi nào', async () => {
    mocked.roadmapDays.mockResolvedValue([] as never);
    await renderScreen(<RoadmapDayDetailPage />);
    expect(await screen.findByText('Ngày này là ngày nghỉ, không có buổi tập nào.')).toBeTruthy();
  });
});
