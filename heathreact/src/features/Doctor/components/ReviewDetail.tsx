import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DoctorReviewRequest } from '@/api/services/doctor.service';
import { coachService, type RoadmapDayDetail } from '@/api/services/coach.service';
import { SectionCard, StatusPill } from '@/components/ui/AdminUI';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { canDecide, decisionLabel, doctorStatusLabel, mergeChatMessages, priorityLabel, REVIEW_ACTIONS, viSeverityText, type ReviewAction } from '@/utils/doctorReview';
import RoadmapDaySchedule from '@/features/Health/components/RoadmapDaySchedule';
import ChatLauncher from '@/components/ui/ChatLauncher';
import ReviewChatModal from '@/components/ui/ReviewChatModal';
import { useRequestChatUnread } from '@/stores/reviewChat';
import DoctorDayEditor from './DoctorDayEditor';

interface Props {
  request: DoctorReviewRequest;
  onBack: () => void;
  onDecide: (action: ReviewAction) => void;
  onSaveDays?: (days: RoadmapDayDetail[]) => void;
  onAiReviseDays?: (instruction: string) => void;
  onSendMessage?: (content: string) => void;
  onStartChat?: (content: string) => void;
  sendingMessage?: boolean;
  savingDays?: boolean;
  aiRevisingDays?: boolean;
  daysError?: string | null;
}

const ACTION_ORDER: ReviewAction[] = ['APPROVE', 'REQUEST_REVISION', 'NEED_MORE_INFO', 'REJECT'];

const STATUS_TONE: Record<string, 'warning' | 'primary' | 'info' | 'success' | 'error' | 'muted'> = {
  ASSIGNED: 'warning', IN_REVIEW: 'primary', NEED_MORE_INFO: 'info',
  COMPLETED: 'success', REJECTED: 'error', REVISION_REQUESTED: 'muted',
};

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('vi-VN');
}

/** Chi tiết một yêu cầu: hồ sơ gọn trên đầu, bốn quyết định đặt ngay dưới hồ sơ. */
export default function ReviewDetail({ request, onBack, onDecide, onSaveDays, onAiReviseDays, onSendMessage, onStartChat, sendingMessage = false, savingDays = false, aiRevisingDays = false, daysError = null }: Props) {
  const [chatOpen, setChatOpen] = useState(false);
  const chatRequestId = chatOpen ? request.id : null;
  const pendingReplies = mergeChatMessages(request).length;
  const chatUnread = useRequestChatUnread(request.id);
  const [editRequestId, setEditRequestId] = useState<number | null>(null);
  const [dayDetails, setDayDetails] = useState<RoadmapDayDetail[]>([]);

  useEffect(() => {
    let alive = true;
    const fallback = () => coachService.doctorRequestDays(request.id).catch(() => []);
    const load = request.roadmapId
      ? coachService.doctorRoadmapDays(request.roadmapId).then((days) => days.length ? days : fallback()).catch(fallback)
      : fallback();
    load.then((days) => { if (alive) setDayDetails(days); });
    return () => { alive = false; };
  }, [request.id, request.roadmapId]);

  const diseaseCodes = (request.diseaseCodes || '').split(',').map((code) => code.trim()).filter(Boolean);
  const riskSummary = request.riskSummary?.trim() ?? '';
  const tone = STATUS_TONE[request.status] ?? 'muted';

  return (
    <View style={styles.container}>
      <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel="Quay lại danh sách">
        <Ionicons name="chevron-back" size={18} color={colors.primary} />
        <Text style={styles.backText}>Danh sách yêu cầu</Text>
      </Pressable>

      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Yêu cầu #{request.id}</Text>
          <StatusPill label={doctorStatusLabel(request.status)} tone={tone} />
        </View>
        <Text style={styles.meta}>Người dùng #{request.userId} · {formatDate(request.createdAt)}</Text>
        <Text style={styles.reason} numberOfLines={3}>{request.reason || '—'}</Text>
        <View style={styles.chips}>
          {diseaseCodes.map((code) => <StatusPill key={code} label={code.toUpperCase().startsWith('CUSTOM:') ? `${code.slice(7)} · ngoài danh mục` : code} tone="warning" />)}
          {request.priority === 'HIGH' ? <StatusPill label="Ưu tiên" tone="error" /> : null}
        </View>
      </View>

      {canDecide(request) ? (
        <View style={styles.decisions}>
          <Text style={styles.decisionHeading}>Quyết định</Text>
          <View style={styles.decisionGrid}>
            {ACTION_ORDER.map((action) => {
              const config = REVIEW_ACTIONS[action];
              return (
                <Pressable key={action} onPress={() => {
                  if (action === 'NEED_MORE_INFO' && onStartChat) { setChatOpen(true); return; }
                  if (action === 'REQUEST_REVISION' && dayDetails.length && onSaveDays) {
                    setEditRequestId((current) => current === request.id ? null : request.id);
                    return;
                  }
                  onDecide(action);
                }} style={({ pressed }) => [styles.decision, { borderColor: `${config.color}55` }, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={config.label}>
                  <View style={[styles.decisionIcon, { backgroundColor: `${config.color}1A` }]}><Ionicons name={config.icon as never} size={18} color={config.color} /></View>
                  <Text style={[styles.decisionTitle, { color: config.color }]} numberOfLines={2}>{config.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.closedNote}>
          <Ionicons name="checkmark-done-outline" size={18} color={colors.textSecondary} />
          <Text style={styles.closedText}>{request.completedAt ? `Đã kết luận lúc ${formatDate(request.completedAt)}.` : 'Yêu cầu chưa được giao cho bạn.'}</Text>
        </View>
      )}

      <ChatLauncher
        onPress={() => setChatOpen(true)}
        unread={chatUnread}
        testID="open-doctor-chat"
        accessibilityLabel="Mở hội thoại bổ sung thông tin"
        subtitle={pendingReplies ? `${pendingReplies} tin nhắn · mở để xem và trả lời` : 'Hỏi thêm người dùng bằng khung chat'}
      />

      {request.previousRequestId ? <Text style={styles.muted}>Bản AI điều chỉnh theo nhận xét của yêu cầu #{request.previousRequestId}</Text> : null}
      {request.revisionSummary ? (
        <View style={styles.summaryBox}>
          <Ionicons name="create-outline" size={16} color={colors.primary} />
          <Text style={styles.summaryText}>{request.revisionSummary}</Text>
        </View>
      ) : null}

      <SectionCard title="Thông tin yêu cầu" icon="clipboard-outline">
        <InfoRow label="Mã người dùng" value={`#${request.userId}`} />
        <InfoRow label="Lộ trình" value={request.roadmapId ? `#${request.roadmapId}` : 'Chưa gắn lộ trình'} />
        <InfoRow label="Mức ưu tiên" value={priorityLabel(request.priority)} />
        <InfoRow label="Tạo lúc" value={formatDate(request.createdAt)} />
        <InfoRow label="Quyết định hệ thống" value={`Quyết định hệ thống: ${decisionLabel(request.decision)}`} />
      </SectionCard>

      {riskSummary && riskSummary !== (request.reason || '').trim() ? (
        <SectionCard title="Tóm tắt rủi ro" icon="pulse-outline">
          <Text style={styles.body}>{viSeverityText(riskSummary)}</Text>
        </SectionCard>
      ) : null}

      {dayDetails.length ? (
        <SectionCard title="Lịch trình" icon="calendar-outline">
          <RoadmapDaySchedule days={dayDetails} pendingDoctor={false} readOnly />
        </SectionCard>
      ) : null}

      {dayDetails.length && onSaveDays && canDecide(request) && editRequestId === request.id ? (
        <SectionCard title="Sửa tay lịch tập & món ăn" icon="create-outline">
          <DoctorDayEditor
            mode="manual"
            days={dayDetails}
            saving={savingDays}
            aiRunning={aiRevisingDays}
            error={daysError}
            onSave={onSaveDays}
            onAiRevise={onAiReviseDays ?? (() => {})}
          />
          <Pressable onPress={() => setEditRequestId(null)} style={styles.cancelEdit} accessibilityRole="button">
            <Text style={styles.cancelEditText}>Huỷ chỉnh sửa</Text>
          </Pressable>
        </SectionCard>
      ) : null}

      <ReviewChatModal
        request={chatRequestId === request.id ? request : null}
        visible={chatRequestId === request.id}
        onClose={() => setChatOpen(false)}
        viewer="DOCTOR"
        sending={sendingMessage}
        canSend={!sendingMessage}
        onSend={(content) => {
          if (request.status === 'NEED_MORE_INFO') onSendMessage?.(content);
          else onStartChat?.(content);
        }}
      />
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.row}><Text style={styles.muted}>{label}</Text><Text style={styles.rowValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 44 },
  backText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  headerCard: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.heading2, color: colors.textPrimary },
  meta: { color: colors.textSecondary, fontSize: 12 },
  reason: { color: colors.textPrimary, fontSize: 14, lineHeight: 21 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  muted: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  summaryBox: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.primarySofter },
  summaryText: { flex: 1, color: colors.primaryDark, fontSize: 13, fontWeight: '600', lineHeight: 19 },
  body: { color: colors.textPrimary, fontSize: 14, lineHeight: 21 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  rowValue: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  decisions: { gap: spacing.sm },
  decisionHeading: { ...typography.heading3, color: colors.textPrimary },
  decisionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  decision: { width: '47%', flexGrow: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, backgroundColor: colors.surface },
  decisionIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  decisionTitle: { flex: 1, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  closedNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  closedText: { flex: 1, color: colors.textSecondary, fontSize: 13 },
  cancelEdit: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  cancelEditText: { color: colors.textPrimary, fontWeight: '600', fontSize: 14 },
});
