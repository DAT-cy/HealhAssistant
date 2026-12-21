import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import ReviewDetail from './ReviewDetail';

jest.mock('@/features/Health/components/WorkoutAiChatModal', () => () => null);

jest.mock('@/api/services/coach.service', () => {
  const actual = jest.requireActual('@/api/services/coach.service');
  return {
    ...actual,
    coachService: {
      ...actual.coachService,
      doctorRequestDays: jest.fn().mockResolvedValue([]),
      doctorRoadmapDays: jest.fn().mockResolvedValue([]),
    },
  };
});

const request = (patch: Partial<DoctorReviewRequest>): DoctorReviewRequest => ({
  id: 5, userId: 7, roadmapId: null, assignedDoctorId: 20, decision: 'DOCTOR_REVIEW_REQUIRED', status: 'IN_REVIEW', priority: 'NORMAL',
  reason: 'Chính sách yêu cầu bác sĩ', diseaseCodes: 'HTN', riskSummary: '', fullText: 'Tuổi: 40', policyVersion: 'v1',
  createdAt: '2026-11-18T00:00:00Z', assignedAt: null, completedAt: null, ...patch,
});

const renderDetail = (patch: Partial<DoctorReviewRequest>, extra: Partial<React.ComponentProps<typeof ReviewDetail>> = {}) =>
  render(<ReviewDetail request={request(patch)} onBack={jest.fn()} onDecide={jest.fn()} {...extra} />);

describe('ReviewDetail', () => {
  it('không hiện phương án AI, chỉ giữ lịch tập chi tiết', async () => {
    await renderDetail({
      aiPlan: [
        { title: 'Đi bộ nhẹ', overview: 'Tăng sức bền', weeklyPlan: ['Đi bộ 15 phút'], safetyNotes: ['Dừng khi chóng mặt'],
          references: [{ kind: 'INTERNAL_DOCUMENT', title: 'Hướng dẫn vận động cho người tăng huyết áp', organization: 'Bộ Y tế', url: null }] },
        { title: 'Giãn cơ', overview: '', weeklyPlan: [], safetyNotes: [] },
      ],
    });
    expect(screen.queryByText('Phương án 1: Đi bộ nhẹ')).toBeNull();
    expect(screen.queryByText('Tuần 1: Đi bộ 15 phút')).toBeNull();
    expect(screen.queryByText('Hướng dẫn vận động cho người tăng huyết áp')).toBeNull();
  });

  it('yêu cầu cũ chưa có phương án vẫn hiển thị bình thường', async () => {
    await renderDetail({ aiPlan: null });
    expect(screen.queryByText(/chưa kèm phương án AI/)).toBeNull();
  });

  it('mở hội thoại bổ sung thông tin dạng bong bóng chat trong một luồng', async () => {
    await renderDetail({ status: 'ASSIGNED', doctorNote: 'Bạn dùng thuốc gì?', lastAction: 'NEED_MORE_INFO', decidedAt: '2026-11-18T01:00:00Z', messages: [
      { id: 1, requestId: 5, senderRole: 'DOCTOR', senderUserId: 20, content: 'Bạn dùng thuốc gì?', createdAt: '2026-11-18T00:30:00Z' },
      { id: 2, requestId: 5, senderRole: 'USER', senderUserId: 7, content: 'Đang uống Amlodipine', createdAt: '2026-11-18T00:40:00Z' },
    ] });
    // Hội thoại không nằm sẵn trong trang, chỉ có nút mở.
    expect(screen.queryByText('Đang uống Amlodipine')).toBeNull();
    expect(screen.queryByText('Nhận xét lần trước')).toBeNull();
    fireEvent.press(screen.getByTestId('open-doctor-chat'));
    expect(await screen.findByText('Đang uống Amlodipine')).toBeTruthy();
    expect(screen.getAllByText('Bạn dùng thuốc gì?').length).toBe(1);
    expect(screen.getAllByText('Hội thoại bổ sung thông tin').length).toBe(2);
  });

  it('ghi rõ đây là bản AI điều chỉnh của yêu cầu trước', async () => {
    await renderDetail({ previousRequestId: 3 });
    expect(screen.getByText('Bản AI điều chỉnh theo nhận xét của yêu cầu #3')).toBeTruthy();
  });

  it('hiển thị tiếng Việt, không lặp "Tuần 1: Tuần 1"', async () => {
    await renderDetail({
      priority: 'NORMAL', riskSummary: 'Tăng huyết áp (HTN) – mức HIGH, chuyên khoa Tim mạch', fullText: 'Tuổi: 25, chiều cao cm: 160.0, cân nặng kg: 65.0',
      aiPlan: [{ title: 'A', overview: '', weeklyPlan: ['Tuần 1: Đi bộ nhẹ'], safetyNotes: [] }],
    });
    expect(screen.getByText('Bình thường')).toBeTruthy();
    expect(screen.getByText('Quyết định hệ thống: Cần bác sĩ duyệt')).toBeTruthy();
    expect(screen.getByText('Tăng huyết áp (HTN) – mức cao, chuyên khoa Tim mạch')).toBeTruthy();
    // Nội dung hồ sơ gửi kèm không còn hiện trên trang chi tiết.
    expect(screen.queryByText(/chiều cao/)).toBeNull();
  });

  it('chưa bấm "Yêu cầu sửa" thì chưa mở công cụ chỉnh sửa', async () => {
    await renderDetail({}, { onSaveDays: jest.fn() });
    expect(screen.queryByLabelText('Lưu chỉnh sửa')).toBeNull();
    expect(screen.queryByLabelText('Điều chỉnh bằng AI')).toBeNull();
  });

  it('bấm "Yêu cầu sửa" mở thẳng công cụ sửa tay, không qua màn chọn cách điều chỉnh', async () => {
    const { coachService } = jest.requireMock('@/api/services/coach.service');
    coachService.doctorRequestDays.mockResolvedValue([
      { sessionName: 'Chạy bộ nhẹ', focus: 'Sức bền', dayOfWeek: 1, startTime: '06:00', endTime: '06:30', estimatedMinutes: 30, exercises: [], guidance: '', safetyNote: '', targetMetrics: [], completionMethod: '', meals: [], mealOptions: [], mealTips: [] },
    ]);
    const onDecide = jest.fn();
    await renderDetail({}, { onDecide, onSaveDays: jest.fn() });
    await fireEvent.press(await screen.findByLabelText('Yêu cầu sửa'));
    expect(onDecide).not.toHaveBeenCalled();
    expect(await screen.findByLabelText('Sửa Chạy bộ nhẹ')).toBeTruthy();
    expect(screen.getByLabelText('Lưu chỉnh sửa')).toBeTruthy();
    // Không còn màn chọn "Điều chỉnh bằng AI" / "Sửa bằng tay".
    expect(screen.queryByLabelText('Điều chỉnh bằng AI')).toBeNull();
    expect(screen.queryByText('Yêu cầu sửa · chọn cách điều chỉnh')).toBeNull();
  });
});
