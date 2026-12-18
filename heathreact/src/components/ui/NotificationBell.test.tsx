import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import NotificationBell from '@/components/ui/NotificationBell';
import { notificationService } from '@/api/services/notification.service';
import { navigationService } from '@/routes';
import { renderScreen } from '@/test-utils/render';
import { useUserStore } from '@/stores/user';

jest.mock('@/routes', () => ({ navigationService: { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() } }));
jest.mock('@/api/services/notification.service', () => ({ notificationService: { list: jest.fn(), unreadCount: jest.fn(), markRead: jest.fn(), markAllRead: jest.fn() } }));
jest.mock('@/services/systemNotifications', () => ({ showSystemNotification: jest.fn(), ensureNotificationPermission: jest.fn() }));

// WebSocket giả: cho test tự "đẩy" một thông báo mới như backend làm.
let socketListener: ((event: unknown) => void) | null = null;
jest.mock('@/services/notificationSocket', () => ({
  subscribeNotifications: (listener: { onEvent?: (event: unknown) => void }) => {
    socketListener = listener.onEvent ?? null;
    return () => { socketListener = null; };
  },
}));

const mocked = notificationService as jest.Mocked<typeof notificationService>;
const item = (patch: Record<string, unknown>) => ({
  id: 1, type: 'DOCTOR_DECISION', title: 'Bác sĩ yêu cầu sửa', message: 'Giảm bài gập gối', linkType: 'DOCTOR_REQUEST' as const, linkId: 9,
  readAt: null, createdAt: new Date().toISOString(), ...patch,
});

describe('NotificationBell', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Chuông chỉ tải dữ liệu khi đã đăng nhập.
    useUserStore.setState({ token: 'test-token' });
    mocked.list.mockResolvedValue([item({})]);
    mocked.unreadCount.mockResolvedValue(1);
    mocked.markRead.mockResolvedValue(0);
    mocked.markAllRead.mockResolvedValue(0);
  });

  it('hiện badge số chưa đọc và danh sách khi mở chuông', async () => {
    await renderScreen(<NotificationBell />);
    await screen.findByLabelText('Thông báo (1 chưa đọc)');
    await fireEvent.press(screen.getByTestId('notification-bell'));
    expect(await screen.findByText('Bác sĩ yêu cầu sửa')).toBeTruthy();
    expect(screen.getByText('Giảm bài gập gối')).toBeTruthy();
  });

  it('cập nhật ngay badge khi WebSocket đẩy thông báo mới', async () => {
    await renderScreen(<NotificationBell />);
    await screen.findByLabelText('Thông báo (1 chưa đọc)');
    socketListener?.({ event: 'notification', notification: item({ id: 2, title: 'Bác sĩ đã duyệt lộ trình' }), unreadCount: 2 });
    await screen.findByLabelText('Thông báo (2 chưa đọc)');
  });

  it('chạm một mục: đánh dấu đã đọc và mở nơi liên quan', async () => {
    await renderScreen(<NotificationBell />);
    await screen.findByLabelText('Thông báo (1 chưa đọc)');
    await fireEvent.press(screen.getByTestId('notification-bell'));
    await fireEvent.press(await screen.findByTestId('notification-item-1'));
    await waitFor(() => expect(mocked.markRead).toHaveBeenCalledWith(1));
    expect(navigationService.navigate).toHaveBeenCalledWith('RoadmapDetail', { requestId: 9 });
  });

  it('đọc tất cả: xoá badge', async () => {
    await renderScreen(<NotificationBell />);
    await screen.findByLabelText('Thông báo (1 chưa đọc)');
    await fireEvent.press(screen.getByTestId('notification-bell'));
    await fireEvent.press(await screen.findByTestId('notification-read-all'));
    expect(mocked.markAllRead).toHaveBeenCalled();
  });

  it('bác sĩ chạm thông báo: mở tab Yêu cầu đúng yêu cầu đó', async () => {
    useUserStore.setState({ token: 'test-token', role: 'ROLE_DOCTOR' });
    await renderScreen(<NotificationBell />);
    await screen.findByLabelText('Thông báo (1 chưa đọc)');
    await fireEvent.press(screen.getByTestId('notification-bell'));
    await fireEvent.press(await screen.findByTestId('notification-item-1'));
    await waitFor(() => expect(navigationService.navigate).toHaveBeenCalledWith('DoctorDashboard', { tab: 'reviews', requestId: 9 }));
    useUserStore.setState({ role: null });
  });

  it('không có thông báo: hiện trạng thái rỗng', async () => {
    mocked.list.mockResolvedValue([]);
    mocked.unreadCount.mockResolvedValue(0);
    await renderScreen(<NotificationBell />);
    await fireEvent.press(screen.getByTestId('notification-bell'));
    expect(await screen.findByText('Chưa có thông báo')).toBeTruthy();
  });
});
