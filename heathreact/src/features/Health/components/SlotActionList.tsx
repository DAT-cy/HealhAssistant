import React, { useEffect, useReducer, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from '@/components/ui/Pressable';
import ConfirmDialog, { type ConfirmOptions } from '@/components/ui/ConfirmDialog';
import { coachService, type RoadmapDayDetail, type RoadmapPlanSlot } from '@/api/services/coach.service';
import { ApiError } from '@/api/client';
import { navigationService } from '@/routes';
import { notify } from '@/utils/notify';
import { colors, radius } from '@/theme/tokens';
import ActivityTrackerModal from './ActivityTrackerModal';
import SlotActivitySummary from './SlotActivitySummary';
import WorkoutAiChatModal from './WorkoutAiChatModal';

interface Props {
  roadmapId: number;
  /** Lộ trình đang hoạt động mới được bắt đầu/hoàn thành/bỏ qua (backend chặn lộ trình khác). */
  active: boolean;
  slots: RoadmapPlanSlot[];
  /** Gọi sau khi một buổi thay đổi trạng thái để màn cha tải lại số liệu tiến độ. */
  onChanged: () => void;
  /** Nhãn nút bắt đầu (mặc định "Bắt đầu"; màn hôm nay dùng "Thực hiện"). */
  actionLabel?: string;
  /**
   * Ngày sớm nhất được thao tác (yyyy-mm-dd). Buổi trước ngày này chỉ xem, không làm nữa
   * ("lịch đã qua thì không làm"). Không truyền thì cho thao tác như cũ.
   */
  actFromDate?: string;
  /**
   * 'detail' (mặc định): thẻ đầy đủ cho từng buổi.
   * 'summary': dòng gọn cho lịch trong ngày – chỉ giờ, tên buổi, trạng thái và nút thực hiện, không lặp mục tiêu/ghi chú.
   */
  variant?: 'detail' | 'summary';
  /** Bài tập chi tiết AI của buổi – bản gọn hiện tóm tắt để người dùng theo dõi. */
  sessionDetail?: RoadmapDayDetail | null;
  /** Buổi cần xổ chi tiết ra (vd. khi bấm thanh "Tiếp theo"). Đổi giá trị là mở buổi đó. */
  expandSlotId?: number | null;
}

const SLOT_STATUS: Record<RoadmapPlanSlot['status'], { label: string; color: string; bg: string; icon: 'ellipse-outline' | 'time-outline' | 'checkmark-circle' | 'remove-circle-outline' | 'close-circle-outline' }> = {
  UPCOMING: { label: 'Sắp tới', color: colors.textSecondary, bg: colors.secondarySoft, icon: 'ellipse-outline' },
  IN_PROGRESS: { label: 'Đang tập', color: colors.warning, bg: colors.warningSoft, icon: 'time-outline' },
  COMPLETED: { label: 'Đã xong', color: colors.success, bg: colors.successSoft, icon: 'checkmark-circle' },
  SKIPPED: { label: 'Bỏ qua', color: colors.textTertiary, bg: colors.secondarySoft, icon: 'remove-circle-outline' },
  CANCELLED: { label: 'Đã huỷ', color: colors.error, bg: colors.errorSoft, icon: 'close-circle-outline' },
};

function shortTime(value: string) {
  return value.slice(0, 5);
}

/** Icon cho chip mục tiêu theo đơn vị trong chuỗi ("3.0 km", "4.000 bước", "30 phút"). */
function chipIcon(chip: string): 'footsteps-outline' | 'timer-outline' | 'walk-outline' | 'barbell-outline' {
  if (chip.includes('bước')) return 'footsteps-outline';
  if (chip.includes('phút')) return 'timer-outline';
  if (chip.includes('km')) return 'walk-outline';
  return 'barbell-outline';
}

/** Chạy bộ/đi bộ: bắt buộc gửi ảnh cho AI xác minh (theo phương thức backend trả, dữ liệu cũ suy từ loại). */
function needsImageVerification(slot: RoadmapPlanSlot) {
  if (slot.completionMethod) return slot.completionMethod === 'AI_IMAGE_VERIFICATION';
  return slot.activityType === 'RUNNING' || slot.activityType === 'WALKING';
}

/** Mục tiêu gốc của buổi (targetJson do AI lập, backend chốt) → các chỉ số ngắn để hiện trên thẻ. */
function targetChips(slot: RoadmapPlanSlot): string[] {
  if (!slot.targetJson) return [];
  try {
    const target = JSON.parse(slot.targetJson) as { distanceKm?: number | null; steps?: number | null; durationMinutes?: number | null; intensity?: string | null };
    return [
      target.distanceKm ? `${target.distanceKm.toFixed(1)} km` : null,
      target.steps ? `${target.steps.toLocaleString('vi-VN')} bước` : null,
      target.durationMinutes ? `${target.durationMinutes} phút` : null,
      target.intensity ?? null,
    ].filter((item): item is string => Boolean(item));
  } catch { return []; }
}

function targetCriteria(slot: RoadmapPlanSlot): string | null {
  if (!slot.targetJson) return null;
  try {
    const target = JSON.parse(slot.targetJson) as { completionCriteria?: string | null };
    return target.completionCriteria ?? null;
  } catch { return null; }
}

function clockOf(iso: string | null) {
  if (!iso) return '--:--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Số phút đã trôi qua kể từ lúc bắt đầu buổi tập (ít nhất 1 phút để không ghi nhận 0). */
function elapsedMinutes(startedAt: string | null) {
  if (!startedAt) return null;
  const started = Date.parse(startedAt);
  if (Number.isNaN(started)) return null;
  return Math.max(1, Math.floor((Date.now() - started) / 60000));
}

function formatElapsed(startedAt: string | null) {
  if (!startedAt) return '';
  const started = Date.parse(startedAt);
  if (Number.isNaN(started)) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const clock = `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  return hours ? `${hours}:${clock}` : clock;
}

/**
 * Danh sách buổi tập theo đúng vòng đời thực tế của một buổi:
 * - Chưa làm: chỉ có nút Bắt đầu (không cho "hoàn thành" khi chưa tập).
 * - Đang tập: đồng hồ đếm, nút Kết thúc (mở màn tổng kết) và Bỏ qua.
 * - Kết thúc: người dùng xem lại thời lượng/ghi chú rồi bấm Xác nhận hoàn thành thì buổi mới "Đã xong".
 * - Đã xong: chỉ hiển thị kết quả đã xác nhận, không còn thao tác.
 * Chạy bộ/đi bộ dùng màn theo dõi quãng đường, số bước thay cho màn tổng kết thường.
 */
export default function SlotActionList({ roadmapId, active, slots, onChanged, actionLabel = 'Bắt đầu', actFromDate, variant = 'detail', sessionDetail = null, expandSlotId = null }: Props) {
  const summary = variant === 'summary';
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [trackingSlot, setTrackingSlot] = useState<RoadmapPlanSlot | null>(null);
  const [finishingSlot, setFinishingSlot] = useState<RoadmapPlanSlot | null>(null);
  const [finishNotes, setFinishNotes] = useState('');
  const [confirm, setConfirm] = useState<ConfirmOptions | null>(null);
  // Buổi đang hỏi AI: mở hội thoại trợ lý tập luyện với ngữ cảnh buổi đó.
  const [aiSlot, setAiSlot] = useState<RoadmapPlanSlot | null>(null);
  // Ẩn/hiện chi tiết từng buổi: mặc định ẩn, bấm mũi tên để mở phần mô tả.
  const [detailOpenIds, setDetailOpenIds] = useState<number[]>([]);
  // Màn cha yêu cầu xổ một buổi cụ thể (bấm thanh "Tiếp theo") → mở buổi đó.
  useEffect(() => {
    if (expandSlotId == null) return;
    setDetailOpenIds((current) => current.includes(expandSlotId) ? current : [...current, expandSlotId]);
  }, [expandSlotId]);
  // Đồng hồ đang chạy của buổi IN_PROGRESS: chỉ để render lại mỗi giây, dữ liệu lấy từ startedAt.
  const [, tick] = useReducer((value: number) => value + 1, 0);
  const hasRunning = slots.some((slot) => slot.status === 'IN_PROGRESS');

  useEffect(() => {
    if (!hasRunning) return;
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hasRunning]);

  /** Buổi đã qua ngày (khi màn truyền actFromDate) thì không thao tác được nữa. */
  const isPast = (slot: RoadmapPlanSlot) => Boolean(actFromDate && slot.date && slot.date.slice(0, 10) < actFromDate);
  const canStart = (slot: RoadmapPlanSlot) => active && !isPast(slot) && (slot.status === 'UPCOMING' || slot.status === 'IN_PROGRESS');
  const isTracked = (slot: RoadmapPlanSlot) => slot.activityType === 'RUNNING' || slot.activityType === 'WALKING';
  const needsEvidence = (slot: RoadmapPlanSlot) => needsImageVerification(slot);
  const isVerified = (slot: RoadmapPlanSlot) => slot.verificationStatus === 'VERIFIED' || slot.status === 'COMPLETED';
  const toggleDetail = (slotId: number) => setDetailOpenIds((current) => current.includes(slotId) ? current.filter((id) => id !== slotId) : [...current, slotId]);

  const startSlot = async (slot: RoadmapPlanSlot) => {
    // Buổi đang tập dở: không gọi lại API bắt đầu, mở thẳng màn theo dõi.
    if (slot.status === 'IN_PROGRESS') {
      if (isTracked(slot)) setTrackingSlot(slot);
      else openFinish(slot);
      return;
    }
    setBusySlot(slot.id);
    try {
      const updated = await coachService.startSlot(roadmapId, slot.id);
      onChanged();
      if (isTracked(slot)) setTrackingSlot(updated);
      else notify.success('Bắt đầu buổi tập', `${slot.activity} · ${shortTime(slot.startTime)}–${shortTime(slot.endTime)}`);
    } catch (error) {
      notify.error('Chưa bắt đầu được buổi tập', error instanceof ApiError ? error.message : 'Vui lòng thử lại.');
    } finally { setBusySlot(null); }
  };

  const openFinish = (slot: RoadmapPlanSlot) => {
    setFinishNotes('');
    setFinishingSlot(slot);
  };

  const closeFinish = () => {
    setFinishingSlot(null);
    setFinishNotes('');
  };

  const completeSlot = async (slot: RoadmapPlanSlot, notes?: string, actualDurationMinutes?: number) => {
    setBusySlot(slot.id);
    try {
      const body = {
        actualDurationMinutes: actualDurationMinutes ?? elapsedMinutes(slot.startedAt) ?? slot.durationMinutes,
        notes,
      };
      // Hoạt động thường do người dùng tự xác nhận; chạy/đi bộ đã được xác minh qua ảnh hoặc theo dõi trong app.
      if (needsImageVerification(slot)) await coachService.completeSlot(roadmapId, slot.id, body);
      else await coachService.confirmSlot(roadmapId, slot.id, body);
      notify.success('Đã xác nhận hoàn thành buổi tập', slot.activity);
      closeFinish();
      onChanged();
    } catch (error) {
      notify.error('Chưa cập nhật được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.');
    } finally { setBusySlot(null); }
  };

  const confirmFinish = (slot: RoadmapPlanSlot) => {
    const minutes = elapsedMinutes(slot.startedAt);
    setConfirm({
      title: 'Xác nhận đã hoàn thành buổi tập?',
      message: `${slot.activity} · ${minutes === null ? `${slot.durationMinutes} phút dự kiến` : `đã tập ${minutes} phút`}. Buổi tập chỉ được tính vào tiến độ sau khi bạn xác nhận.`,
      confirmLabel: 'Xác nhận',
      onConfirm: () => void completeSlot(slot, finishNotes.trim() || undefined),
    });
  };

  const skipSlot = (slot: RoadmapPlanSlot) => {
    setConfirm({
      title: 'Bỏ qua buổi tập này?',
      message: `${slot.activity} · ${shortTime(slot.startTime)}–${shortTime(slot.endTime)}. Buổi tập sẽ được đánh dấu bỏ qua và không tính vào tiến độ hoàn thành.`,
      confirmLabel: 'Bỏ qua',
      destructive: true,
      onConfirm: () => void (async () => {
        setBusySlot(slot.id);
        try { await coachService.skipSlot(roadmapId, slot.id, 'Người dùng bỏ qua buổi tập'); onChanged(); }
        catch (error) { notify.error('Chưa bỏ qua được', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'); }
        finally { setBusySlot(null); }
      })(),
    });
  };

  return <>
    {slots.map((slot) => {
      const meta = SLOT_STATUS[slot.status];
      const busy = busySlot === slot.id;
      const running = slot.status === 'IN_PROGRESS';
      const finishing = finishingSlot?.id === slot.id;
      const detailOpen = detailOpenIds.includes(slot.id);
      return <View key={slot.id} style={[summary ? styles.summaryCard : styles.card, running && styles.cardRunning]}>
        <View style={styles.top}>
          <View style={[styles.icon, { backgroundColor: meta.bg }]}>
            <Ionicons name={meta.icon} size={16} color={meta.color} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.time}>{shortTime(slot.startTime)} – {shortTime(slot.endTime)} · {slot.durationMinutes} phút</Text>
            <Text style={styles.name} numberOfLines={detailOpen ? 2 : 1}>{sessionDetail?.sessionName ?? slot.activity}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: meta.bg }]}><Text style={[styles.badgeText, { color: meta.color }]}>{meta.label}</Text></View>
          <Pressable
            onPress={() => toggleDetail(slot.id)}
            accessibilityRole="button"
            accessibilityState={{ expanded: detailOpen }}
            accessibilityLabel={`${detailOpen ? 'Ẩn' : 'Hiện'} chi tiết ${slot.activity}`}
            style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={detailOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
          </Pressable>
        </View>

        {detailOpen ? <>
          {/* Mục tiêu của chính khung giờ này: ngay dưới dòng thời gian, gọn một vùng nền tím/hồng nhạt. */}
          {targetChips(slot).length ? <View style={styles.targetBox}>
            <View style={styles.targetLabelRow}>
              <Ionicons name="locate-outline" size={13} color={colors.aiAccent} />
              <Text style={styles.targetLabel}>Mục tiêu trong ngày</Text>
            </View>
            <View style={styles.targetChipRow}>
              {targetChips(slot).map((chip) => <View key={chip} style={styles.targetChip}>
                <View style={styles.targetChipIcon}><Ionicons name={chipIcon(chip)} size={12} color={colors.aiAccent} /></View>
                <Text style={styles.targetChipText}>{chip}</Text>
              </View>)}
            </View>
          </View> : null}
          {targetCriteria(slot) ? <Text style={styles.targetCriteria}>{targetCriteria(slot)}</Text> : null}

          <Pressable onPress={() => setAiSlot(slot)} accessibilityRole="button" accessibilityLabel={`Hỏi AI về ${slot.activity}`} style={({ pressed }) => [styles.aiButton, pressed && { opacity: 0.8 }]}>
            <View style={styles.aiIcon}><Ionicons name="sparkles" size={13} color={colors.aiAccent} /></View>
            <Text style={styles.aiTitle} numberOfLines={1}>Hỏi AI về buổi này</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.aiAccent} />
          </Pressable>

          {/* Bài tập AI của buổi: mô tả và các bài chính. */}
          {sessionDetail ? <View style={styles.sessionCard}>
            <View style={styles.sessionAccent} />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text style={styles.sessionKicker}>Bài tập hôm nay</Text>
              {sessionDetail.focus ? <Text style={styles.sessionFocus} numberOfLines={2}>{sessionDetail.focus}</Text> : null}
              {sessionDetail.exercises.slice(0, 3).map((exercise, index) => <View key={index} style={styles.sessionExercise}>
                <Text style={styles.sessionExerciseIndex}>{index + 1}</Text>
                <Text style={styles.sessionExerciseName} numberOfLines={1}>{exercise.name}</Text>
                <Text style={styles.sessionExerciseMeta}>{exercise.sets}×{exercise.reps}</Text>
              </View>)}
              {sessionDetail.exercises.length > 3 ? <Text style={styles.sessionMore}>+{sessionDetail.exercises.length - 3} bài khác</Text> : null}
            </View>
          </View> : null}
        </> : null}

        {/* Bản gọn cho lịch trong ngày: không lặp mục tiêu/ghi chú, chỉ giữ thao tác chính. */}
        {summary ? (running ? <View style={styles.actions}>
          <Pressable onPress={() => openFinish(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Kết thúc ${slot.activity}`} style={[styles.action, styles.actionSuccess, busy && styles.actionDisabled]}>
            <Ionicons name="stop" size={13} color={colors.textInverse} /><Text style={styles.actionPrimaryText}>Kết thúc</Text>
          </Pressable>
        </View> : isTracked(slot) ? null : canStart(slot) ? <View style={styles.actions}>
          <Pressable onPress={() => void startSlot(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`${actionLabel} ${slot.activity}`} style={[styles.action, styles.actionPrimary, busy && styles.actionDisabled]}>
            <Ionicons name="play" size={13} color={colors.textInverse} />
            <Text style={styles.actionPrimaryText}>{actionLabel}</Text>
          </Pressable>
          <Pressable onPress={() => skipSlot(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Bỏ qua ${slot.activity}`} style={[styles.action, styles.actionGhost, busy && styles.actionDisabled]}>
            <Text style={styles.actionGhostText}>Bỏ qua</Text>
          </Pressable>
        </View> : null) : null}

        {running ? <View style={styles.runningRow}>
          <Text style={styles.runningTimer}>{formatElapsed(slot.startedAt)}</Text>
          <Text style={styles.runningMeta}>Bắt đầu lúc {clockOf(slot.startedAt)} · đang thực hiện</Text>
        </View> : null}

        {slot.status === 'COMPLETED' ? <Text style={styles.doneText}>
          Đã xác nhận hoàn thành{slot.completedAt ? ` lúc ${clockOf(slot.completedAt)}` : ''}{slot.actualDurationMinutes ? ` · ${slot.actualDurationMinutes} phút thực tế` : ''}.
        </Text> : null}

        {isPast(slot) && slot.status === 'UPCOMING' ? <Text style={styles.pastText}>Đã qua ngày – không thực hiện nữa.</Text> : null}

        {/* Kết quả theo dõi chỉ hiện khi buổi đã bắt đầu/xong, tránh lặp gợi ý khi chưa tập. */}
        {isTracked(slot) && (slot.status !== 'UPCOMING' || isVerified(slot)) ? <View style={{ marginTop: 8 }}>
          <SlotActivitySummary roadmapId={roadmapId} slotId={slot.id} targetJson={slot.targetJson} />
        </View> : null}

        {/* Chạy bộ/đi bộ: mở trang riêng để mở app chạy bộ, chọn ảnh kết quả và gửi AI xác nhận.
            Đang tập dở hoặc mở lại buổi cũ vẫn vào được để tiếp tục ghi nhận. */}
        {needsEvidence(slot) && slot.status !== 'SKIPPED' && slot.status !== 'CANCELLED' ? <View style={{ gap: 8, marginTop: 8 }}>
          <View style={styles.actions}>
            <Pressable
              onPress={() => navigationService.navigate('RunningEvidence', { id: roadmapId, slot: slot.id, date: slot.date?.slice(0, 10) ?? actFromDate ?? '' })}
              accessibilityRole="button"
              accessibilityLabel={`Mở app chạy bộ cho ${slot.activity}`}
              style={[styles.action, styles.actionPrimary]}
            >
              <Ionicons name="open-outline" size={13} color={colors.textInverse} />
              <Text style={styles.actionPrimaryText}>Mở app chạy bộ</Text>
            </Pressable>
            <Pressable onPress={() => setTrackingSlot(slot)} accessibilityRole="button" accessibilityLabel={`Theo dõi trong app ${slot.activity}`} style={[styles.action, styles.actionGhost]}>
              <Ionicons name="navigate-outline" size={13} color={colors.textSecondary} />
              <Text style={styles.actionGhostText}>Theo dõi trong app</Text>
            </Pressable>
          </View>
        </View> : null}

        {!summary && needsEvidence(slot) && canStart(slot) && slot.status === 'IN_PROGRESS' ? <View style={styles.actions}>
          <Pressable onPress={() => skipSlot(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Bỏ qua ${slot.activity}`} style={[styles.action, styles.actionGhost, busy && styles.actionDisabled]}>
            <Text style={styles.actionGhostText}>Bỏ qua</Text>
          </Pressable>
        </View> : null}

        {!summary && canStart(slot) && !finishing && !needsEvidence(slot) ? <View style={styles.actions}>
          <Pressable onPress={() => void startSlot(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`${running ? 'Tiếp tục' : actionLabel} ${slot.activity}`} style={[styles.action, styles.actionPrimary, busy && styles.actionDisabled]}>
            <Ionicons name={running ? 'play-forward' : 'play'} size={13} color={colors.textInverse} />
            <Text style={styles.actionPrimaryText}>{running ? 'Đang tập' : actionLabel}</Text>
          </Pressable>
          {running ? <Pressable onPress={() => openFinish(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Kết thúc ${slot.activity}`} style={[styles.action, styles.actionSuccess, busy && styles.actionDisabled]}>
            <Ionicons name="stop" size={13} color={colors.textInverse} /><Text style={styles.actionPrimaryText}>Kết thúc</Text>
          </Pressable> : null}
          <Pressable onPress={() => skipSlot(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Bỏ qua ${slot.activity}`} style={[styles.action, styles.actionGhost, busy && styles.actionDisabled]}>
            <Text style={styles.actionGhostText}>Bỏ qua</Text>
          </Pressable>
        </View> : null}

        {finishing ? <View style={styles.finishPanel}>
          <Text style={styles.finishTitle}>Kết thúc buổi tập</Text>
          <Text style={styles.finishMeta}>
            {slot.activity} · {elapsedMinutes(slot.startedAt) === null ? `${slot.durationMinutes} phút dự kiến` : `thời lượng thực tế ${elapsedMinutes(slot.startedAt)} phút`}
            {slot.startedAt ? ` (bắt đầu ${clockOf(slot.startedAt)})` : ''}
          </Text>
          <TextInput
            value={finishNotes}
            onChangeText={setFinishNotes}
            placeholder="Cảm nhận hoặc ghi chú (không bắt buộc)"
            maxLength={300}
            accessibilityLabel="Ghi chú buổi tập"
            style={styles.notesInput}
          />
          <View style={styles.actions}>
            <Pressable onPress={closeFinish} disabled={busy} accessibilityRole="button" accessibilityLabel="Tiếp tục tập" style={[styles.action, styles.actionGhost, busy && styles.actionDisabled]}>
              <Text style={styles.actionGhostText}>Tiếp tục tập</Text>
            </Pressable>
            <Pressable onPress={() => confirmFinish(slot)} disabled={busy} accessibilityRole="button" accessibilityLabel={`Xác nhận hoàn thành ${slot.activity}`} style={[styles.action, styles.actionSuccess, busy && styles.actionDisabled]}>
              <Ionicons name="checkmark" size={13} color={colors.textInverse} /><Text style={styles.actionPrimaryText}>Xác nhận hoàn thành</Text>
            </Pressable>
          </View>
        </View> : null}
      </View>;
    })}

    <ActivityTrackerModal
      visible={trackingSlot !== null}
      roadmapId={roadmapId}
      slot={trackingSlot}
      onClose={() => setTrackingSlot(null)}
      onSaved={async (slot) => { await completeSlot(slot, 'Hoàn thành qua theo dõi hoạt động'); }}
    />
    <ConfirmDialog options={confirm} onClose={() => setConfirm(null)} />
    <WorkoutAiChatModal
      visible={aiSlot !== null}
      onClose={() => setAiSlot(null)}
      context={aiSlot ? [
        `${shortTime(aiSlot.startTime)}–${shortTime(aiSlot.endTime)} · ${aiSlot.activity} (${aiSlot.durationMinutes} phút)`,
        ...targetChips(aiSlot),
        aiSlot.status === 'COMPLETED' ? 'Đã hoàn thành' : aiSlot.status === 'IN_PROGRESS' ? 'Đang tập' : 'Chưa thực hiện',
      ] : []}
      promptPrefix={aiSlot ? `Tôi đang hỏi về buổi tập "${aiSlot.activity}" lúc ${shortTime(aiSlot.startTime)}–${shortTime(aiSlot.endTime)} (${aiSlot.durationMinutes} phút)${targetChips(aiSlot).length ? `, mục tiêu: ${targetChips(aiSlot).join(', ')}` : ''}. Hãy tư vấn dựa trên hồ sơ và lộ trình của tôi.` : undefined}
      quickPrompts={[
        'Buổi này tập gì và cần chú ý gì?',
        'Kỹ thuật thực hiện đúng cách?',
        'Tôi nên khởi động bao lâu?',
        'Tôi thấy mệt, nên giảm cường độ thế nào?',
        'Mục tiêu buổi này đạt được chưa?',
      ]}
      placeholder="Hỏi về buổi tập, bài tập, kỹ thuật…"
    />
  </>;
}

const styles = {
  card: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  summaryCard: { padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  sessionCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border } as const,
  sessionAccent: { width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: colors.primary } as const,
  sessionKicker: { color: colors.primary, fontSize: 9, fontWeight: '800', letterSpacing: 0.4 } as const,
  targetBox: { marginTop: 10, padding: 10, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: '#EAE2F8', gap: 7 } as const,
  targetLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  targetLabel: { color: colors.aiAccent, fontSize: 10, fontWeight: '800', letterSpacing: 0.2 } as const,
  targetChipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 } as const,
  targetChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 4, paddingLeft: 4, paddingRight: 9, borderRadius: radius.pill, backgroundColor: colors.surface } as const,
  targetChipIcon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: colors.aiAccentSoft } as const,
  sessionFocus: { color: colors.textSecondary, fontSize: 10, fontStyle: 'italic', lineHeight: 15 } as const,
  sessionExercise: { flexDirection: 'row', alignItems: 'center', gap: 6 } as const,
  sessionExerciseIndex: { width: 16, height: 16, textAlign: 'center', lineHeight: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.primarySoft, color: colors.primary, fontSize: 9, fontWeight: '800' } as const,
  sessionExerciseName: { flex: 1, color: colors.textPrimary, fontSize: 11, fontWeight: '700' } as const,
  sessionExerciseMeta: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  sessionMore: { color: colors.textTertiary, fontSize: 10 } as const,
  sessionGuidance: { marginTop: 2, color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  cardRunning: { borderColor: colors.warning, backgroundColor: colors.warningSoft } as const,
  top: { flexDirection: 'row', alignItems: 'center', gap: 9 } as const,
  icon: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15 } as const,
  time: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' } as const,
  name: { marginTop: 2, color: colors.textSecondary, fontSize: 11 } as const,
  badge: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill } as const,
  badgeText: { fontSize: 9, fontWeight: '800' } as const,
  runningRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8 } as const,
  runningTimer: { color: colors.warning, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] } as const,
  runningMeta: { flex: 1, color: colors.textSecondary, fontSize: 10 } as const,
  doneText: { marginTop: 8, color: colors.success, fontSize: 10, fontWeight: '700' } as const,
  actions: { flexDirection: 'row', gap: 6, marginTop: 10 } as const,
  action: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10, borderRadius: radius.sm } as const,
  actionPrimary: { backgroundColor: colors.primary } as const,
  actionSuccess: { backgroundColor: colors.success } as const,
  actionGhost: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface } as const,
  actionDisabled: { opacity: 0.5 } as const,
  actionPrimaryText: { color: colors.textInverse, fontSize: 11, fontWeight: '800' } as const,
  actionGhostText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  pastText: { marginTop: 8, color: colors.textTertiary, fontSize: 10, fontStyle: 'italic' } as const,
  targetChipText: { color: colors.aiAccent, fontSize: 10, fontWeight: '700' } as const,
  targetCriteria: { marginTop: 4, color: colors.textSecondary, fontSize: 10, lineHeight: 14 } as const,
  aiButton: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, padding: 8, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' } as const,
  aiIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.surface } as const,
  aiTitle: { flex: 1, color: colors.aiAccent, fontSize: 11, fontWeight: '700' } as const,
  toggle: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.surfaceRaised } as const,
  evidenceHint: { color: colors.textSecondary, fontSize: 10, lineHeight: 14 } as const,
  finishPanel: { marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: 7 } as const,
  finishTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' } as const,
  finishMeta: { color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  notesInput: { minHeight: 38, paddingHorizontal: 10, color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderRadius: radius.sm, fontSize: 11 } as const,
};
