import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import Card from '@/components/ui/Card';
import ChatLauncher from '@/components/ui/ChatLauncher';
import ReviewChatModal from '@/components/ui/ReviewChatModal';
import { Pressable } from '@/components/ui/Pressable';
import { colors } from '@/theme/tokens';
import { useRequestChatUnread } from '@/stores/reviewChat';
import { isOpenReview, mergeChatMessages, pickUserRequest, revisionStalled, userReviewView } from '@/utils/doctorReview';

const TONES = {
  info: { color: colors.primary, bg: colors.primarySoft, icon: 'time-outline' },
  warning: { color: '#B58444', bg: colors.warningSoft, icon: 'alert-circle-outline' },
  success: { color: colors.success, bg: colors.successSoft, icon: 'checkmark-circle-outline' },
  danger: { color: colors.error, bg: colors.errorSoft, icon: 'medkit-outline' },
} as const;

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('vi-VN');
}

/**
 * Thẻ trạng thái yêu cầu bác sĩ cho người dùng. Hiện cả khi đang chờ lẫn khi đã có kết quả
 * (đã duyệt / cần bổ sung / bị từ chối), ưu tiên yêu cầu đang mở.
 */
interface Props {
  requests: DoctorReviewRequest[] | undefined;
  /** Gửi thông tin bổ sung khi bác sĩ chọn "Cần thêm thông tin". */
  onReply?: (requestId: number, message: string) => Promise<unknown> | void;
  replying?: boolean;
  /** Mở các phương án bác sĩ đã duyệt để chọn và kích hoạt. */
  onOpenApproved?: (requestId: number) => void;
  /** Mở trang chi tiết phương án AI (kể cả chưa được bác sĩ duyệt). */
  onOpenDetail?: (requestId: number) => void;
  /** AI chưa điều chỉnh xong sau "Yêu cầu sửa" → người dùng bấm thử lại. */
  onRetryRevision?: (requestId: number) => void;
  retryingRevision?: boolean;
}

export default function DoctorRequestStatusCard({ requests, onReply, replying = false, onOpenApproved, onOpenDetail, onRetryRevision, retryingRevision = false }: Props) {
  const request = pickUserRequest(requests);
  const [chatOpen, setChatOpen] = useState(false);
  // Dấu đỏ realtime trên nút mở chat khi bác sĩ vừa nhắn.
  const chatUnread = useRequestChatUnread(request?.id ?? 0);
  if (!request) return null;
  const stalled = revisionStalled(request) && !!onRetryRevision;
  const baseView = userReviewView(request.status, request.appliedAt, request.previousRequestId, request.revisionStartedAt);
  const view = stalled ? { ...baseView, message: 'AI chưa điều chỉnh xong phương án theo góp ý của bác sĩ (có thể do hệ thống AI đang bận). Bấm "Thử lại" để AI tính lại.' } : baseView;
  const canReply = request.status === 'NEED_MORE_INFO' && !!onReply;
  // Hội thoại bổ sung thông tin chỉ là của yêu cầu hiện tại: gộp các lượt cũ + tin nhắn chat thành một luồng.
  const chatMessages = mergeChatMessages(request);
  const canApply = request.status === 'COMPLETED' && !request.appliedAt && !!request.aiPlan?.length && !!onOpenApproved;
  // Phương án AI luôn xem được, kể cả khi bác sĩ chưa duyệt.
  const canViewDetail = !!request.aiPlan?.length && !!onOpenDetail;
  const tone = TONES[view.tone];
  const finishedAt = isOpenReview(request.status) ? null : formatDate(request.completedAt);
  const history = (requests?.length ?? 0) - 1;

  return (
    <Card style={{ ...styles.card, borderColor: tone.color }}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: tone.bg }]}><Ionicons name={tone.icon} size={18} color={tone.color} /></View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: tone.color }]}>THEO DÕI YÊU CẦU BÁC SĨ</Text>
          <Text style={styles.title}>{view.title}</Text>
        </View>
      </View>
      {view.message ? <Text style={styles.message}>{view.message}</Text> : null}
      {chatMessages.length || canReply || chatUnread > 0 ? (
        <>
          <ChatLauncher
            onPress={() => setChatOpen(true)}
            unread={chatUnread}
            testID="open-user-chat"
            subtitle={canReply ? 'Bác sĩ đang chờ bạn trả lời' : undefined}
          />
          <ReviewChatModal
            request={chatOpen ? request : null}
            visible={chatOpen}
            onClose={() => setChatOpen(false)}
            viewer="USER"
            sending={replying}
            canSend={canReply}
            onSend={(content) => { void onReply!(request.id, content); }}
          />
        </>
      ) : null}
      {stalled ? (
        <Pressable testID="retry-revision" onPress={() => onRetryRevision!(request.id)} disabled={retryingRevision} accessibilityRole="button" style={[styles.replyButton, retryingRevision && styles.dim]}>
          {retryingRevision ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.replyButtonText}>Thử lại</Text>}
        </Pressable>
      ) : null}
      {canViewDetail ? (
        <Pressable testID="open-plan-detail" onPress={() => onOpenDetail!(request.id)} accessibilityRole="button" style={[styles.replyButton, styles.secondaryButton]}>
          <Text style={styles.secondaryButtonText}>Xem chi tiết phương án{request.status === 'COMPLETED' ? ' đã duyệt' : ' đang chờ duyệt'}</Text>
        </Pressable>
      ) : null}
      {canApply ? (
        <Pressable testID="open-approved-plan" onPress={() => onOpenApproved!(request.id)} accessibilityRole="button" style={styles.replyButton}>
          <Text style={styles.replyButtonText}>Chọn phương án bác sĩ đã duyệt</Text>
        </Pressable>
      ) : null}
      {request.reason ? <Text style={styles.meta}>Lý do chuyển bác sĩ: {request.reason}</Text> : null}
      {finishedAt ? <Text style={styles.meta}>Kết luận lúc {finishedAt}</Text> : null}
      {history > 0 ? <Text style={styles.meta}>Còn {history} yêu cầu trước đó.</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8, borderWidth: 1.5 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  title: { marginTop: 3, color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  message: { color: colors.textPrimary, fontSize: 12, lineHeight: 18 },
  meta: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 },
  note: { gap: 3, padding: 10, borderRadius: 10, backgroundColor: colors.surfaceRaised },
  noteLabel: { color: colors.textSecondary, fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  noteText: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  replyButton: { alignItems: 'center', justifyContent: 'center', height: 40, borderRadius: 10, backgroundColor: colors.primary },
  replyButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secondaryButton: { backgroundColor: colors.primarySoft },
  secondaryButtonText: { color: colors.primary, fontSize: 13, fontWeight: '800' },
  dim: { opacity: 0.5 },
});
