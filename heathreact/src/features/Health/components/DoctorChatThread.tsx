import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ReviewMessage, ReviewMessageSocketEvent } from '@/api/types';
import { Pressable } from '@/components/ui/Pressable';
import { colors } from '@/theme/tokens';
import { subscribeNotifications } from '@/services/notificationSocket';
import { useRequestChatUnread, useReviewChatStore } from '@/stores/reviewChat';

interface Props {
  /** Hội thoại của đúng một yêu cầu (backend trả kèm mỗi yêu cầu). */
  requestId: number;
  messages: ReviewMessage[] | null | undefined;
  /** Vai trò người đang xem: quyết định bong bóng bên nào là "của mình". */
  viewer: 'DOCTOR' | 'USER';
  /** Có được gửi tin không (yêu cầu đang chờ đúng phía người xem trả lời). */
  canSend: boolean;
  sending: boolean;
  placeholder?: string;
  onSend: (content: string) => void;
  /** Dùng trong khung chat nổi: tin nhắn cuộn được, ô nhập luôn ở đáy. */
  fill?: boolean;
  /** Tiêu đề khung chat (mặc định "Hội thoại bổ sung thông tin"). */
  title?: string;
  /** Thu gọn được: bấm tiêu đề để mở/đóng; badge số tin nhắn nhận vẫn hiện khi đóng. */
  collapsible?: boolean;
  /** Khung chat đang được xem (mở khung nổi) – quyết định có đánh dấu đã đọc hay không. */
  active?: boolean;
}

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Hội thoại bổ sung thông tin giữa bác sĩ và người dùng, kiểu chat:
 * bong bóng hai phía, tin mới nhận realtime qua WebSocket dùng chung.
 * Chỉ tin của đúng requestId này được chèn vào, không lẫn sang yêu cầu khác.
 * Đầu khung bên phải có badge đếm số tin nhắn nhận được chưa xem.
 */
export default function DoctorChatThread({
  requestId, messages, viewer, canSend, sending, placeholder, onSend,
  fill = false, title = 'Hội thoại bổ sung thông tin', collapsible = false, active = true,
}: Props) {
  const [draft, setDraft] = useState('');
  const [live, setLive] = useState<ReviewMessage[]>([]);
  const [expanded, setExpanded] = useState(true);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const unread = useRequestChatUnread(requestId);
  const markSeen = useReviewChatStore((state) => state.markSeen);
  const receive = useReviewChatStore((state) => state.receive);
  const setOpen = useReviewChatStore((state) => state.setOpen);
  const hydrate = useReviewChatStore((state) => state.hydrate);

  // Danh sách server vừa đổi (sau khi gửi / tải lại) → bỏ các tin realtime đã có trong đó, ngay trong render.
  const [syncedMessages, setSyncedMessages] = useState(messages);
  if (syncedMessages !== messages) {
    setSyncedMessages(messages);
    if (live.length) setLive([]);
  }

  useEffect(() => { void hydrate(); }, [hydrate]);

  useEffect(() => subscribeNotifications({
    onReviewMessage: (event: ReviewMessageSocketEvent) => {
      if (event.requestId !== requestId || !event.message) return;
      receive(requestId, event.message, viewer);
      setLive((current) => current.some((item) => item.id === event.message.id) ? current : [...current, event.message]);
    },
  }), [requestId, receive, viewer]);

  const all = [...(messages ?? []), ...live.filter((item) => !(messages ?? []).some((saved) => saved.id === item.id))]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const shown = collapsible && !expanded;
  const open = active && !shown;

  // Đang mở khung chat → báo store biết để tin đến được tính là đã đọc; đóng thì ngừng.
  useEffect(() => {
    setOpen(requestId, open);
    return () => setOpen(requestId, false);
  }, [open, requestId, setOpen]);

  // Mở ra xem → đánh dấu đã đọc hết tin hiện có.
  useEffect(() => {
    if (open) markSeen(requestId, all);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, requestId, all.length]);

  const send = () => {
    const content = draft.trim();
    if (!content || sending) return;
    onSend(content);
    setDraft('');
  };

  return (
    <View style={[styles.container, fill && styles.containerFill]}>
      <Pressable
        onPress={collapsible ? () => setExpanded((value) => !value) : undefined}
        disabled={!collapsible}
        accessibilityRole={collapsible ? 'button' : undefined}
        accessibilityLabel={collapsible ? `${title}${unread ? `, ${unread} tin nhắn mới` : ''}` : undefined}
        style={styles.header}
      >
        <Ionicons name="chatbubbles-outline" size={15} color={colors.primary} />
        <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        {unread ? (
          <View style={styles.badge}><Text style={styles.badgeText}>{unread > 99 ? '99+' : unread}</Text></View>
        ) : null}
        {collapsible ? <Ionicons name={shown ? 'chevron-down' : 'chevron-up'} size={15} color={colors.textSecondary} /> : null}
      </Pressable>

      {!shown ? (
        <>
          {all.length ? (
            <ScrollView style={fill ? styles.threadFill : undefined} contentContainerStyle={styles.threadContent} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })} ref={scrollRef}>
              <View style={styles.thread}>
                {all.map((message) => {
                  const mine = message.senderRole === viewer;
                  return (
                    <View key={message.id} style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
                      {!mine ? <View style={[styles.avatar, { backgroundColor: message.senderRole === 'DOCTOR' ? colors.primarySoft : colors.successSoft }]}>
                        <Ionicons name={message.senderRole === 'DOCTOR' ? 'medkit-outline' : 'person-outline'} size={13} color={message.senderRole === 'DOCTOR' ? colors.primary : colors.success} />
                      </View> : null}
                      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                        <Text style={[styles.sender, mine && styles.senderMine]}>{message.senderRole === 'DOCTOR' ? 'Bác sĩ' : 'Người dùng'} · {formatTime(message.createdAt)}</Text>
                        <Text style={[styles.content, mine && styles.contentMine]}>{message.content}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          ) : (
            <Text style={styles.empty}>Chưa có tin nhắn. Bác sĩ sẽ hỏi những thông tin còn thiếu ở đây.</Text>
          )}

          {canSend ? (
            <View style={styles.inputRow}>
              <TextInput
                testID="review-chat-input"
                value={draft}
                onChangeText={setDraft}
                placeholder={placeholder ?? 'Nhập nội dung…'}
                placeholderTextColor={colors.textSecondary}
                multiline
                maxLength={3000}
                style={styles.input}
              />
              <Pressable testID="review-chat-send" onPress={send} disabled={sending || !draft.trim()} accessibilityRole="button" accessibilityLabel="Gửi tin nhắn"
                style={[styles.send, (sending || !draft.trim()) && styles.dim]}>
                {sending ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Ionicons name="send" size={16} color="#FFFFFF" />}
              </Pressable>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  containerFill: { flex: 1, minHeight: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26 },
  headerTitle: { flex: 1, color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  badge: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  threadContent: { gap: 8, paddingBottom: 4 },
  threadFill: { flex: 1, minHeight: 0 },
  thread: { gap: 8 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  bubbleRowMine: { justifyContent: 'flex-end' },
  avatar: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '82%', paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12 },
  bubbleTheirs: { backgroundColor: colors.surfaceRaised, borderTopLeftRadius: 4 },
  bubbleMine: { backgroundColor: colors.primary, borderTopRightRadius: 4 },
  sender: { fontSize: 9, fontWeight: '800', color: colors.textSecondary, marginBottom: 2 },
  senderMine: { color: 'rgba(255,255,255,0.8)' },
  content: { fontSize: 13, lineHeight: 19, color: colors.textPrimary },
  contentMine: { color: '#FFFFFF' },
  empty: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 42, maxHeight: 120, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: colors.border, color: colors.textPrimary, fontSize: 13, textAlignVertical: 'top' },
  send: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primary },
  dim: { opacity: 0.5 },
});
