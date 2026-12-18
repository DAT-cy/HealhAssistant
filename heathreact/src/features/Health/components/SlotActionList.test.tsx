import React from 'react';
import { screen } from '@testing-library/react-native';
import SlotActionList from './SlotActionList';
import { renderScreen } from '@/test-utils/render';

jest.mock('@/api/services/coach.service', () => ({ coachService: { startSlot: jest.fn(), completeSlot: jest.fn(), confirmSlot: jest.fn(), skipSlot: jest.fn(), activityHistory: jest.fn().mockResolvedValue([]), uploadEvidence: jest.fn(), evidenceHistory: jest.fn().mockResolvedValue([]) } }));
jest.mock('./ActivityTrackerModal', () => () => null);
jest.mock('./SlotActivitySummary', () => () => null);
jest.mock('./RunEvidencePanel', () => () => null);

const slot = (patch: Record<string, unknown> = {}) => ({
  id: 10, dayIndex: 0, date: '2026-12-17', sessionPeriod: 'MORNING', startTime: '06:00', endTime: '06:30',
  activityType: 'GYM', activity: 'Squat', durationMinutes: 30, status: 'UPCOMING',
  startedAt: null, completedAt: null, actualDurationMinutes: null, notes: null, skipReason: null, ...patch,
});

describe('SlotActionList', () => {
  it('dùng nhãn hành động tuỳ biến và cho thao tác buổi hôm nay', async () => {
    await renderScreen(<SlotActionList roadmapId={1} active slots={[slot() as never]} onChanged={jest.fn()} actionLabel="Thực hiện" actFromDate="2026-12-17" />);
    expect(await screen.findByText('Thực hiện')).toBeTruthy();
  });

  it('khoá buổi đã qua ngày: không có nút thực hiện, báo đã qua ngày', async () => {
    await renderScreen(<SlotActionList roadmapId={1} active slots={[slot({ date: '2026-12-10' }) as never]} onChanged={jest.fn()} actionLabel="Thực hiện" actFromDate="2026-12-17" />);
    expect(await screen.findByText('Đã qua ngày – không thực hiện nữa.')).toBeTruthy();
    expect(screen.queryByText('Thực hiện')).toBeNull();
  });

  it('buổi chưa bắt đầu: không cho hoàn thành khi chưa tập', async () => {
    await renderScreen(<SlotActionList roadmapId={1} active slots={[slot() as never]} onChanged={jest.fn()} />);
    expect(await screen.findByText('Bắt đầu')).toBeTruthy();
    expect(screen.queryByText('Kết thúc')).toBeNull();
    expect(screen.queryByText('Xác nhận hoàn thành')).toBeNull();
  });

  it('buổi đang tập: hiện đồng hồ, nút kết thúc và màn xác nhận hoàn thành', async () => {
    await renderScreen(<SlotActionList roadmapId={1} active slots={[slot({ status: 'IN_PROGRESS', startedAt: new Date(Date.now() - 90_000).toISOString() }) as never]} onChanged={jest.fn()} />);
    expect(await screen.findByText('Kết thúc')).toBeTruthy();
    const { fireEvent } = jest.requireActual('@testing-library/react-native');
    fireEvent.press(screen.getByText('Kết thúc'));
    expect(await screen.findByText('Xác nhận hoàn thành')).toBeTruthy();
    expect(screen.getByText(/thời lượng thực tế 1 phút/)).toBeTruthy();
  });

  it('buổi đã xác nhận hoàn thành: chỉ hiển thị kết quả, không còn thao tác', async () => {
    await renderScreen(<SlotActionList roadmapId={1} active slots={[slot({ status: 'COMPLETED', completedAt: '2026-12-17T06:30:00Z', actualDurationMinutes: 28 }) as never]} onChanged={jest.fn()} />);
    expect(await screen.findByText(/Đã xác nhận hoàn thành/)).toBeTruthy();
    expect(screen.queryByText('Bắt đầu')).toBeNull();
    expect(screen.queryByText('Kết thúc')).toBeNull();
  });
});
