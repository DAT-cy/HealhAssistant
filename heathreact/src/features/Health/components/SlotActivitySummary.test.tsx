import React from 'react';
import { screen } from '@testing-library/react-native';
import SlotActivitySummary from './SlotActivitySummary';
import { coachService } from '@/api/services/coach.service';
import { renderScreen } from '@/test-utils/render';

jest.mock('@/api/services/coach.service', () => ({ coachService: { activityHistory: jest.fn() } }));

const mocked = coachService as jest.Mocked<typeof coachService>;
const session = (patch: Record<string, unknown>) => ({
  id: 1, roadmapId: 1, planSlotId: 10, activityType: 'RUNNING', status: 'COMPLETED',
  startedAt: '2026-12-17T06:00:00Z', endedAt: '2026-12-17T06:26:00Z', durationSeconds: 1560,
  distanceMeters: 3200, steps: 4100, paceSecondsPerKm: 487, averageSpeedKmh: 7.4,
  distanceSource: 'GPS', stepsSource: 'SENSOR', durationSource: 'TIMER', gpsSampleCount: 120, notes: null, ...patch,
});

describe('SlotActivitySummary', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('hiện tổng km, bước, thời gian của các phiên đã hoàn thành', async () => {
    mocked.activityHistory.mockResolvedValue([session({ id: 1 }), session({ id: 2, distanceMeters: 800, steps: 900, durationSeconds: 600 })] as never);
    await renderScreen(<SlotActivitySummary roadmapId={1} slotId={10} />);
    expect(await screen.findByText('4.00 km')).toBeTruthy();
    expect(screen.getByText('5000 bước')).toBeTruthy();
    expect(screen.getByText('36:00')).toBeTruthy();
    expect(screen.getByText(/2 phiên đã xong/)).toBeTruthy();
  });

  it('báo chưa ghi nhận khi chưa có phiên nào', async () => {
    mocked.activityHistory.mockResolvedValue([] as never);
    await renderScreen(<SlotActivitySummary roadmapId={1} slotId={10} />);
    expect(await screen.findByText(/Chưa ghi nhận quãng đường hay số bước/)).toBeTruthy();
  });

  it('bỏ qua phiên bị hủy, chỉ tính phiên hoàn thành', async () => {
    mocked.activityHistory.mockResolvedValue([session({ status: 'CANCELLED', distanceMeters: 9999 })] as never);
    await renderScreen(<SlotActivitySummary roadmapId={1} slotId={10} />);
    expect(await screen.findByText(/Chưa ghi nhận quãng đường hay số bước/)).toBeTruthy();
  });

  it('báo đạt mục tiêu khi km và số bước đều đủ', async () => {
    mocked.activityHistory.mockResolvedValue([session({ distanceMeters: 3200, steps: 4100 })] as never);
    await renderScreen(<SlotActivitySummary roadmapId={1} slotId={10} targetJson={JSON.stringify({ distanceKm: 3, steps: 4000 })} />);
    expect(await screen.findByText('Đạt mục tiêu')).toBeTruthy();
  });

  it('báo chưa đạt mục tiêu khi thiếu km hoặc bước', async () => {
    mocked.activityHistory.mockResolvedValue([session({ distanceMeters: 1500, steps: 4100 })] as never);
    await renderScreen(<SlotActivitySummary roadmapId={1} slotId={10} targetJson={JSON.stringify({ distanceKm: 3, steps: 4000 })} />);
    expect(await screen.findByText('Chưa đạt mục tiêu')).toBeTruthy();
  });
});
