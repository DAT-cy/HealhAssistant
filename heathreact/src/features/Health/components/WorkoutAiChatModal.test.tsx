import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import WorkoutAiChatModal from './WorkoutAiChatModal';
import { chatService } from '@/api/services/chat.service';
import { renderScreen } from '@/test-utils/render';

jest.mock('@/api/services/chat.service', () => ({ chatService: { send: jest.fn() } }));

const mocked = chatService as jest.Mocked<typeof chatService>;

describe('WorkoutAiChatModal', () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it('chào bằng ngữ cảnh buổi tập hôm nay', async () => {
    await renderScreen(<WorkoutAiChatModal visible onClose={jest.fn()} context={['06:00–06:30 Chạy bộ (30 phút)', '0/1 buổi hoàn thành']} />);
    expect(await screen.findByText(/Mình là trợ lý tập luyện của bạn/)).toBeTruthy();
    expect(screen.getAllByText(/0\/1 buổi hoàn thành/).length).toBeGreaterThan(0);
    expect(screen.getByText('Trợ lý tập luyện AI')).toBeTruthy();
  });

  it('gửi câu hỏi và hiện câu trả lời của AI', async () => {
    mocked.send.mockResolvedValue({ threadId: 't1', message: 'Bạn nên khởi động 5 phút trước khi chạy.', source: 'GEMINI', safetyEscalation: false, sources: [], scheduleProposal: null, createdAt: '2026-12-17T09:00:00Z', references: [] } as never);
    await renderScreen(<WorkoutAiChatModal visible onClose={jest.fn()} context={['06:00–06:30 Chạy bộ (30 phút)']} />);
    fireEvent.press(await screen.findByText('Bài tập tiếp theo là gì?'));
    expect(await screen.findByText('Bạn nên khởi động 5 phút trước khi chạy.')).toBeTruthy();
    expect(mocked.send).toHaveBeenCalledWith('Bài tập tiếp theo là gì?');
  });
});
