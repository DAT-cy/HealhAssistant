import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import type { ReviewMessage, ReviewMessageSocketEvent } from '@/api/types';
import DoctorChatThread from './DoctorChatThread';
import { useReviewChatStore } from '@/stores/reviewChat';

// WebSocket giả: test tự "đẩy" tin nhắn như backend làm.
let reviewListener: ((event: ReviewMessageSocketEvent) => void) | null = null;
jest.mock('@/services/notificationSocket', () => ({
  subscribeNotifications: (listener: { onReviewMessage?: (event: ReviewMessageSocketEvent) => void }) => {
    reviewListener = listener.onReviewMessage ?? null;
    return () => { reviewListener = null; };
  },
}));

const message = (patch: Partial<ReviewMessage>): ReviewMessage => ({
  id: 1, requestId: 5, senderRole: 'DOCTOR', senderUserId: 20, content: 'Bạn đang dùng thuốc gì?',
  createdAt: '2026-12-20T01:00:00Z', ...patch,
});

describe('DoctorChatThread', () => {
  beforeEach(() => useReviewChatStore.getState().reset());

  it('hiện hội thoại của yêu cầu, bong bóng bác sĩ và người dùng', async () => {
    await render(<DoctorChatThread requestId={5} viewer="USER" canSend={false} sending={false} onSend={jest.fn()} messages={[
      message({}),
      message({ id: 2, senderRole: 'USER', senderUserId: 7, content: 'Amlodipine 5mg', createdAt: '2026-12-20T01:05:00Z' }),
    ]} />);
    expect(screen.getByText('Bạn đang dùng thuốc gì?')).toBeTruthy();
    expect(screen.getByText('Amlodipine 5mg')).toBeTruthy();
  });

  it('nhận tin realtime nhưng bỏ qua gói của yêu cầu khác', async () => {
    const { container } = await render(<DoctorChatThread requestId={5} viewer="DOCTOR" canSend sending={false} onSend={jest.fn()} messages={[]} />);
    expect(reviewListener).not.toBeNull();
    await act(async () => {
      reviewListener?.({ event: 'review_message', requestId: 99, message: message({ id: 9, requestId: 99, content: 'Tin của yêu cầu khác' }) });
    });
    expect(container && screen.queryByText('Tin của yêu cầu khác')).toBeNull();
    await act(async () => {
      reviewListener?.({ event: 'review_message', requestId: 5, message: message({ id: 10, content: 'Huyết áp gần nhất?' }) });
    });
    expect(await screen.findByText('Huyết áp gần nhất?')).toBeTruthy();
  });

  it('gửi tin: cắt khoảng trắng, không gửi rỗng, xoá ô nhập', async () => {
    const onSend = jest.fn();
    await render(<DoctorChatThread requestId={5} viewer="DOCTOR" canSend sending={false} onSend={onSend} messages={[]} />);
    await fireEvent.press(screen.getByTestId('review-chat-send'));
    expect(onSend).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId('review-chat-input'), '  Huyết áp 150/95  ');
    await fireEvent.press(screen.getByTestId('review-chat-send'));
    expect(onSend).toHaveBeenCalledWith('Huyết áp 150/95');
    expect(screen.getByTestId('review-chat-input').props.value).toBe('');
  });

  it('không được gửi thì ẩn ô nhập', async () => {
    await render(<DoctorChatThread requestId={5} viewer="USER" canSend={false} sending={false} onSend={jest.fn()} messages={[]} />);
    expect(screen.queryByTestId('review-chat-input')).toBeNull();
  });

  it('đếm số tin nhắn nhận mới ở badge đầu khung, thu gọn được', async () => {
    await render(<DoctorChatThread requestId={5} viewer="USER" canSend={false} sending={false} onSend={jest.fn()} messages={[message({ id: 1 })]} collapsible />);
    // Tin đã có lúc mở không tính là mới.
    expect(screen.queryByText('1')).toBeNull();
    // Thu gọn khung chat rồi mới nhận tin → badge đếm các tin chưa đọc.
    await fireEvent.press(screen.getByLabelText(/Hội thoại bổ sung thông tin/));
    await act(async () => {
      reviewListener?.({ event: 'review_message', requestId: 5, message: message({ id: 6, content: 'Uống mấy viên?' }) });
      reviewListener?.({ event: 'review_message', requestId: 5, message: message({ id: 7, content: 'Có phù chân không?' }) });
    });
    // Tin của chính mình không tính.
    await act(async () => {
      reviewListener?.({ event: 'review_message', requestId: 5, message: message({ id: 8, senderRole: 'USER', content: 'Dạ 1 viên' }) });
    });
    expect(screen.getByText('2')).toBeTruthy();
    // Mở ra đọc → badge được xoá và thấy nội dung tin.
    await fireEvent.press(screen.getByLabelText(/Hội thoại bổ sung thông tin/));
    expect(screen.getByText('Uống mấy viên?')).toBeTruthy();
    expect(screen.queryByText('2')).toBeNull();
  });
});
