import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError } from '@/api/client';
import { coachService } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import Card from '@/components/ui/Card';
import { Pressable } from '@/components/ui/Pressable';
import { colors } from '@/theme/tokens';
import { isOpenReview, revisionStalled, userReviewView } from '@/utils/doctorReview';
import { notify } from '@/utils/notify';

interface Props {
  request: DoctorReviewRequest;
  onOpenApproved?: (requestId: number) => void;
  onRetryRevision?: (requestId: number) => void;
  retryingRevision?: boolean;
}

/**
 * Khối kết luận bác sĩ ở trang chi tiết: trạng thái, nhận xét, nội dung người dùng đã bổ sung,
 * ô trả lời khi "Cần bổ sung thông tin" và nút chọn phương án đã duyệt.
 */
export default function DoctorResultBlock({ request, onOpenApproved, onRetryRevision, retryingRevision = false }: Props) {
  const queryClient = useQueryClient();
  const [reply, setReply] = useState('');
  const view = userReviewView(request.status, request.appliedAt, request.previousRequestId);
  const tone = view.tone === 'success' ? colors.success
    : view.tone === 'warning' ? '#B58444'
      : view.tone === 'danger' ? colors.error : colors.primary;
  const toneBg = view.tone === 'success' ? colors.successSoft
    : view.tone === 'warning' ? colors.warningSoft
      : view.tone === 'danger' ? colors.errorSoft : colors.primarySoft;
  const canReply = request.status === 'NEED_MORE_INFO';
  const approved = request.status === 'COMPLETED' && !request.appliedAt;
  // Yêu cầu mới đã lưu phương án người dùng chọn → kích hoạt thẳng, không bắt chọn lại.
  const canActivateDirectly = approved && request.selectedOptionIndex != null && !!request.aiPlan?.length;
  const canApply = approved && !canActivateDirectly && !!request.aiPlan?.length && !!onOpenApproved;
  const stalled = revisionStalled(request) && !!onRetryRevision;

  const activateMutation = useMutation({
    mutationFn: () => coachService.activateApproved(request.id),
    onSuccess: () => {
      notify.success('Lộ trình đã sẵn sàng', 'Mở Lộ trình để bắt đầu tập theo phương án bác sĩ duyệt.');
      void queryClient.invalidateQueries({ queryKey: ['roadmap'] });
      void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
    },
    onError: (error) => notify.error('Chưa kích hoạt được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  const replyMutation = useMutation({
    mutationFn: (message: string) => doctorRequestService.reply(request.id, message),
    onSuccess: () => {
      setReply('');
      notify.success('Đã gửi bác sĩ', 'Bác sĩ sẽ xem thông tin bạn bổ sung.');
      void queryClient.invalidateQueries({ queryKey: ['doctor-requests'] });
    },
    onError: (error) => notify.error('Chưa gửi được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  return (
    <Card style={{ ...styles.card, borderColor: tone }}>
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: toneBg }]}>
          <Ionicons name={view.tone === 'danger' ? 'medkit-outline' : view.tone === 'success' ? 'checkmark-circle-outline' : 'information-circle-outline'} size={18} color={tone} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: tone }]}>KẾT LUẬN CỦA BÁC SĨ · YÊU CẦU #{request.id}</Text>
          <Text style={styles.title}>{view.title}</Text>
        </View>
      </View>
      {view.message ? <Text style={styles.message}>{view.message}</Text> : null}
      {request.doctorNote ? (
        <View style={styles.note}>
          <Text style={styles.noteLabel}>Nhận xét của bác sĩ</Text>
          <Text style={styles.noteText}>{request.doctorNote}</Text>
        </View>
      ) : null}
      {request.userReply ? <Text style={styles.meta}>Bạn đã bổ sung: {request.userReply.replace(/^\[[^\]]*\]\s*/gm, '')}</Text> : null}
      {request.completedAt && !isOpenReview(request.status) ? <Text style={styles.meta}>Kết luận lúc {new Date(request.completedAt).toLocaleString('vi-VN')}</Text> : null}

      {canReply ? (
        <View style={styles.replyBox}>
          <TextInput
            testID="detail-reply-input"
            value={reply}
            onChangeText={setReply}
            placeholder="Trả lời bác sĩ (thuốc đang dùng, triệu chứng, chỉ số…)"
            placeholderTextColor={colors.textSecondary}
            multiline
            maxLength={3000}
            style={styles.replyInput}
          />
          <Pressable testID="detail-reply-send" onPress={() => reply.trim() && replyMutation.mutate(reply.trim())}
            disabled={replyMutation.isPending || !reply.trim()} accessibilityRole="button"
            style={[styles.button, (replyMutation.isPending || !reply.trim()) && styles.dim]}>
            {replyMutation.isPending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Gửi bác sĩ</Text>}
          </Pressable>
        </View>
      ) : null}

      {stalled ? (
        <Pressable testID="detail-retry-revision" onPress={() => onRetryRevision!(request.id)} disabled={retryingRevision} accessibilityRole="button" style={[styles.button, retryingRevision && styles.dim]}>
          {retryingRevision ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Thử lại</Text>}
        </Pressable>
      ) : null}

      {canActivateDirectly ? (
        <Pressable testID="detail-activate-approved" onPress={() => activateMutation.mutate()} disabled={activateMutation.isPending} accessibilityRole="button" style={[styles.button, activateMutation.isPending && styles.dim]}>
          {activateMutation.isPending ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Bắt đầu lộ trình bác sĩ duyệt</Text>}
        </Pressable>
      ) : null}

      {canApply ? (
        <Pressable testID="detail-open-approved" onPress={() => onOpenApproved!(request.id)} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>Chọn phương án bác sĩ đã duyệt</Text>
        </Pressable>
      ) : null}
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
  replyBox: { gap: 8 },
  replyInput: { minHeight: 70, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, color: colors.textPrimary, fontSize: 13, textAlignVertical: 'top' },
  button: { alignItems: 'center', justifyContent: 'center', height: 40, borderRadius: 10, backgroundColor: colors.primary },
  buttonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  dim: { opacity: 0.5 },
});
