import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '@/api/services/notification.service';
import { useUserStore } from '@/stores/user';
import { subscribeNotifications } from '@/services/notificationSocket';
import { useReviewChatStore } from '@/stores/reviewChat';
import type { Notification, NotificationSocketEvent } from '@/api/types';
import { showSystemNotification } from '@/services/systemNotifications';

export const NOTIFICATIONS_KEY = ['notifications'] as const;
export const UNREAD_COUNT_KEY = ['notifications', 'unread-count'] as const;

/**
 * Chuông thông báo realtime: tải danh sách + số chưa đọc, nhận đẩy qua WebSocket để cập nhật ngay,
 * hiện thông báo hệ thống (expo-notifications) khi có mục mới. Dùng chung cho người dùng và bác sĩ.
 */
export function useNotifications() {
  const queryClient = useQueryClient();
  const token = useUserStore((state) => state.token);
  const role = useUserStore((state) => state.role);
  const receiveChat = useReviewChatStore((state) => state.receive);
  const hydrateChat = useReviewChatStore((state) => state.hydrate);

  const listQuery = useQuery({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: notificationService.list,
    enabled: !!token,
  });

  const unreadQuery = useQuery({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: notificationService.unreadCount,
    enabled: !!token,
  });

  useEffect(() => {
    if (!token) return;
    void hydrateChat();
    const viewer = role === 'ROLE_DOCTOR' ? 'DOCTOR' : 'USER';
    const unsubscribe = subscribeNotifications({
      onEvent: (event: NotificationSocketEvent) => {
        // Cập nhật ngay badge và chèn đầu danh sách, không chờ tải lại.
        queryClient.setQueryData(UNREAD_COUNT_KEY, event.unreadCount);
        queryClient.setQueryData<Notification[]>(NOTIFICATIONS_KEY, (current) => current
          ? [event.notification, ...current.filter((item) => item.id !== event.notification.id)]
          : [event.notification]);
        void showSystemNotification(event.notification);
      },
      // Tin nhắn hội thoại bổ sung thông tin: cộng vào dấu đỏ của chuông ngay cả khi không mở trang.
      onReviewMessage: (event) => {
        if (event.message) receiveChat(event.requestId, event.message, viewer);
      },
      // Mất kết nối xong nối lại: tải lại một lần để không bỏ lỡ thông báo trong lúc đứt.
      onReconnected: () => {
        void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY });
        void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
      },
    });
    return unsubscribe;
  }, [queryClient, token, role, receiveChat, hydrateChat]);

  return {
    notifications: listQuery.data ?? [],
    unreadCount: unreadQuery.data ?? 0,
    loading: listQuery.isPending || unreadQuery.isPending,
    refetch: () => {
      void listQuery.refetch();
      void unreadQuery.refetch();
    },
  };
}
