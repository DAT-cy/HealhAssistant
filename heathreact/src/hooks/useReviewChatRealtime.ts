import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { subscribeNotifications } from '@/services/notificationSocket';
import { useReviewChatStore } from '@/stores/reviewChat';
import { useUserStore } from '@/stores/user';

/**
 * Lắng nghe tin nhắn hội thoại bổ sung thông tin ở cấp ứng dụng (không phụ thuộc màn đang mở),
 * để dấu đỏ trên biểu tượng nhận tin và nút mở bong bóng chat cập nhật realtime ở mọi trang.
 */
export function useReviewChatRealtime() {
  const token = useUserStore((state) => state.token);
  const role = useUserStore((state) => state.role);
  const queryClient = useQueryClient();
  const receive = useReviewChatStore((state) => state.receive);
  const hydrate = useReviewChatStore((state) => state.hydrate);

  useEffect(() => {
    if (!token) return;
    void hydrate();
    const viewer = role === 'ROLE_DOCTOR' ? 'DOCTOR' : 'USER';
    return subscribeNotifications({
      onReviewMessage: (event) => {
        if (event.message) receive(event.requestId, event.message, viewer);
      },
      // Nối lại sau khi đứt: tải lại yêu cầu để không bỏ lỡ tin trong lúc mất kết nối.
      onReconnected: () => {
        void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
      },
    });
  }, [token, role, receive, hydrate, queryClient]);
}
