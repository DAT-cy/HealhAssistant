import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '@/api/services/notification.service';
import type { Notification } from '@/api/types';
import { Pressable } from '@/components/ui/Pressable';
import { useNotifications } from '@/hooks/useNotifications';
import { useReviewChatUnread } from '@/stores/reviewChat';
import { navigationService } from '@/routes';
import { useUserStore } from '@/stores/user';
import { colors, radius } from '@/theme/tokens';

interface Props {
  /** Màu chủ đạo (người dùng: xanh thể thao, bác sĩ: màu bác sĩ). */
  tint?: string;
  /** Hiện danh sách ngay (dùng trong modal có sẵn) thay vì chỉ icon + dropdown. */
  compact?: boolean;
  testID?: string;
}

function timeAgo(value: string) {
  const diff = Date.now() - Date.parse(value);
  if (!Number.isFinite(diff)) return '';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

/**
 * Chuông thông báo dùng chung cho người dùng và bác sĩ:
 * badge số chưa đọc (cập nhật realtime qua WebSocket), dropdown danh sách, chạm một mục để mở nơi liên quan.
 */
export default function NotificationBell({ tint = colors.primary, compact = false, testID = 'notification-bell' }: Props) {
  const [open, setOpen] = useState(compact);
  const { width, height } = useWindowDimensions();
  // Dropdown không được rộng/rơi ra ngoài màn: thu nhỏ theo bề rộng màn hình (chừa lề 2 bên).
  const dropdownWidth = Math.min(310, width - 36);
  const dropdownMaxHeight = Math.min(compact ? 460 : 430, height - 140);
  const queryClient = useQueryClient();
  const { notifications, unreadCount, loading, refetch } = useNotifications();
  // Tin nhắn hội thoại bổ sung thông tin chưa đọc cũng báo ở chuông (dấu đỏ realtime).
  const chatUnread = useReviewChatUnread();
  const badgeCount = unreadCount + chatUnread;
  const role = useUserStore((state) => state.role);
  const isDoctor = role === 'ROLE_DOCTOR';

  const markRead = useMutation({
    mutationFn: (id: number) => notificationService.markRead(id),
    onSuccess: (remaining) => {
      queryClient.setQueryData(['notifications', 'unread-count'], remaining);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
  const markAll = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      queryClient.setQueryData(['notifications', 'unread-count'], 0);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const openNotification = (item: Notification) => {
    if (!item.readAt) markRead.mutate(item.id);
    setOpen(compact);
    // Bác sĩ: mở đúng yêu cầu trong tab "Yêu cầu"; người dùng: mở trang chi tiết lộ trình.
    if (isDoctor) {
      navigationService.navigate('DoctorDashboard', item.linkId != null ? { tab: 'reviews', requestId: item.linkId } : { tab: 'reviews' });
      return;
    }
    if (item.linkType === 'DOCTOR_REQUEST' && item.linkId != null) navigationService.navigate('RoadmapDetail', { requestId: item.linkId });
    else if (item.linkType === 'ROADMAP' && item.linkId != null) navigationService.navigate('RoadmapDetail', { id: item.linkId });
    else navigationService.navigate('Roadmap');
  };

  return (
    <View style={styles.container}>
      {!compact ? (
        <Pressable testID={testID} onPress={() => setOpen((value) => !value)} accessibilityRole="button" accessibilityLabel={`Thông báo${badgeCount ? ` (${badgeCount} chưa đọc)` : ''}`}
          style={({ pressed }) => [styles.bell, pressed && { opacity: 0.7 }]}>
          <Ionicons name="notifications-outline" size={21} color={tint} />
          {badgeCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text></View> : null}
        </Pressable>
      ) : null}

      {open ? (
        <View style={[styles.dropdown, { width: dropdownWidth, maxHeight: dropdownMaxHeight }, compact && styles.dropdownCompact]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: tint }]}>Thông báo {unreadCount > 0 ? `(${unreadCount} chưa đọc)` : ''}</Text>
            <View style={styles.headerActions}>
              {unreadCount > 0 ? <Pressable testID="notification-read-all" onPress={() => markAll.mutate()} accessibilityRole="button" style={styles.readAll}>
                <Text style={[styles.readAllText, { color: tint }]}>Đọc tất cả</Text>
              </Pressable> : null}
              {!compact ? <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Đóng thông báo" hitSlop={8}>
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </Pressable> : null}
            </View>
          </View>
          {loading ? <ActivityIndicator style={{ marginVertical: 24 }} color={tint} /> : null}
          {!loading && notifications.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={22} color={tint} />
              <Text style={styles.emptyText}>Chưa có thông báo</Text>
              <Text style={styles.emptyHint}>Kết quả bác sĩ và cập nhật lộ trình sẽ hiện ở đây.</Text>
            </View>
          ) : null}
          {notifications.length ? (
            <ScrollView style={styles.list} contentContainerStyle={{ gap: 6 }}>
              {notifications.map((item) => (
                <Pressable key={item.id} testID={`notification-item-${item.id}`} onPress={() => openNotification(item)}
                  accessibilityRole="button" accessibilityLabel={item.title}
                  style={({ pressed }) => [styles.item, !item.readAt && { backgroundColor: colors.primarySoft }, pressed && { opacity: 0.75 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle} numberOfLines={2}>{item.title}</Text>
                    {item.message ? <Text style={styles.itemMessage} numberOfLines={3}>{item.message}</Text> : null}
                    <Text style={styles.itemTime}>{timeAgo(item.createdAt)}</Text>
                  </View>
                  {!item.readAt ? <View style={[styles.dot, { backgroundColor: tint }]} /> : null}
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          <Pressable onPress={refetch} accessibilityRole="button" style={styles.refresh}>
            <Text style={styles.refreshText}>Tải lại</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bell: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1EEF8' },
  badge: { position: 'absolute', top: 2, right: 2, minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error },
  badgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  container: { zIndex: 60, ...Platform.select({ web: { position: 'relative' as const }, default: {} }) },
  dropdown: { position: 'absolute', right: 0, top: 46, width: 310, maxHeight: 430, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, zIndex: 60, elevation: 12,
    ...Platform.select({ web: { boxShadow: '0 14px 36px rgba(7, 69, 122, 0.22)' } as object, default: { shadowColor: '#0D2438', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } } }) },
  dropdownCompact: { position: 'relative', top: 0, right: undefined, width: '100%', maxHeight: undefined, borderWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 14, fontWeight: '800' },
  readAll: { paddingVertical: 3, paddingHorizontal: 6 },
  readAllText: { fontSize: 11.5, fontWeight: '800' },
  list: { marginTop: 8, flexShrink: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: colors.background },
  itemTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  itemMessage: { marginTop: 2, color: colors.textSecondary, fontSize: 11.5, lineHeight: 16 },
  itemTime: { marginTop: 3, color: colors.textTertiary, fontSize: 10.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  empty: { alignItems: 'center', gap: 6, paddingVertical: 26, paddingHorizontal: 10 },
  emptyText: { color: colors.textPrimary, fontSize: 12.5, fontWeight: '700' },
  emptyHint: { color: colors.textSecondary, fontSize: 11, textAlign: 'center', lineHeight: 15 },
  refresh: { alignItems: 'center', paddingTop: 10 },
  refreshText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
});
