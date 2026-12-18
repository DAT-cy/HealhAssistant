import React from 'react';
import { screen } from '@testing-library/react-native';
import RunEvidencePanel from './RunEvidencePanel';
import { renderScreen } from '@/test-utils/render';

const mockUploadEvidence = jest.fn();
jest.mock('@/api/services/coach.service', () => ({
  coachService: {
    uploadEvidence: (...args: unknown[]) => mockUploadEvidence(...args),
  },
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

const slot = (patch: Record<string, unknown> = {}) => ({
  id: 10, dayIndex: 0, date: '2026-12-17', sessionPeriod: 'MORNING', startTime: '06:00', endTime: '06:30',
  activityType: 'RUNNING', activity: 'Chạy nhẹ', durationMinutes: 30, status: 'IN_PROGRESS',
  startedAt: null, completedAt: null, actualDurationMinutes: null, notes: null, skipReason: null,
  targetJson: JSON.stringify({ distanceKm: 3, steps: 4000, durationMinutes: 30, intensity: 'Trung bình', requiredMetrics: ['distanceKm'], completionCriteria: 'Chạy đủ 3 km.' }),
  completionMethod: 'AI_IMAGE_VERIFICATION', verificationStatus: null, verifiedAt: null, ...patch,
});

describe('RunEvidencePanel', () => {
  it('hiện mục tiêu gốc của buổi và nút chọn ảnh', async () => {
    await renderScreen(<RunEvidencePanel roadmapId={1} slot={slot() as never} readOnly={false} onVerified={jest.fn()} />);
    expect(await screen.findByText(/Mục tiêu buổi này: 3.0 km/)).toBeTruthy();
    expect(screen.getByText('Chạy đủ 3 km.')).toBeTruthy();
    expect(screen.getByText('Chọn ảnh kết quả')).toBeTruthy();
  });

  it('đã xác minh: chỉ hiện trạng thái, không cho gửi thêm', async () => {
    await renderScreen(<RunEvidencePanel roadmapId={1} slot={slot({ verificationStatus: 'VERIFIED' }) as never} readOnly onVerified={jest.fn()} />);
    expect(await screen.findByText('Đã xác minh')).toBeTruthy();
    expect(screen.queryByText('Chọn ảnh kết quả')).toBeNull();
  });

  it('chưa đạt: báo cần gửi thêm, không tự hoàn thành', async () => {
    mockUploadEvidence.mockResolvedValue({ evidenceId: 1, outcome: 'NOT_MET', message: 'AI đọc ảnh thấy 1.0 km nhưng chưa đạt mục tiêu 3.0 km.', verificationStatus: 'NOT_MET', slotStatus: 'IN_PROGRESS', distanceKm: 1, steps: null, durationMinutes: null, missingMetrics: ['distanceKm'], imageUrls: [], createdAt: '2026-12-17T06:40:00Z' });
    await renderScreen(<RunEvidencePanel roadmapId={1} slot={slot({ verificationStatus: 'NOT_MET' }) as never} readOnly={false} onVerified={jest.fn()} />);
    expect(await screen.findByText('Chưa đạt – cần gửi thêm')).toBeTruthy();
    expect(screen.getByText('Gửi AI xác nhận hoàn thành')).toBeTruthy();
  });
});
