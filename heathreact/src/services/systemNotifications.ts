import { Platform } from 'react-native';
import type { Notification } from '@/api/types';

/**
 * Thông báo hệ thống trên thiết bị (expo-notifications).
 * - Web / máy ảo không hỗ trợ: chỉ dùng chuông trong app.
 * - Backend không đẩy FCM/APNs (giữ phạm vi nhỏ) nên khi có thông báo realtime (WebSocket)
 *   hoặc lúc app mở lại, ta hiện thông báo CỤC BỘ để người dùng thấy cả khi đang ở màn khác.
 */
let ready: Promise<typeof import('expo-notifications') | null> | null = null;

function loadNotifications() {
  if (Platform.OS === 'web') return Promise.resolve(null);
  ready ??= import('expo-notifications')
    .then(async (Notifications) => {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      const settings = await Notifications.getPermissionsAsync();
      if (!settings.granted && settings.canAskAgain !== false) await Notifications.requestPermissionsAsync();
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Thông báo',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
      return Notifications;
    })
    .catch(() => null);
  return ready;
}

/** Xin quyền một lần khi vào app (im lặng nếu người dùng từ chối). */
export async function ensureNotificationPermission() {
  await loadNotifications();
}

/** Hiện thông báo hệ thống cho một thông báo mới; bỏ qua trên web. */
export async function showSystemNotification(notification: Notification) {
  const Notifications = await loadNotifications();
  if (!Notifications) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: notification.title, body: notification.message ?? undefined, data: { linkType: notification.linkType, linkId: notification.linkId } },
      trigger: null,
    });
  } catch {
    // Thiếu quyền hoặc nền tảng không hỗ trợ: chuông trong app vẫn hoạt động.
  }
}
