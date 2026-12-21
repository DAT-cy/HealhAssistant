import React, { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { coachService, type ActivityReview, type ActivitySession } from '@/api/services/coach.service';
import { colors, radius } from '@/theme/tokens';

interface Props {
  roadmapId: number;
  slotId: number;
  /** JSON mục tiêu của buổi (distanceKm, steps...) để so sánh đạt/chưa đạt. */
  targetJson?: string | null;
}

type SlotTarget = { distanceKm?: number | null; steps?: number | null };

function parseTarget(targetJson?: string | null): SlotTarget {
  if (!targetJson) return {};
  try {
    const parsed = JSON.parse(targetJson) as SlotTarget;
    return {
      distanceKm: typeof parsed.distanceKm === 'number' && parsed.distanceKm > 0 ? parsed.distanceKm : null,
      steps: typeof parsed.steps === 'number' && parsed.steps > 0 ? parsed.steps : null,
    };
  } catch { return {}; }
}

/** Mục tiêu chỉ gồm các chỉ số đo được; đạt khi mọi chỉ số có mục tiêu đều đạt. */
function goalResult(target: SlotTarget, distanceMeters: number, steps: number) {
  const checks: { label: string; reached: boolean }[] = [];
  if (target.distanceKm) {
    const reached = distanceMeters >= target.distanceKm * 1000;
    checks.push({ label: `${formatDistance(distanceMeters)} / ${target.distanceKm.toFixed(1)} km`, reached });
  }
  if (target.steps) {
    const reached = steps >= target.steps;
    checks.push({ label: `${steps} / ${target.steps.toLocaleString('vi-VN')} bước`, reached });
  }
  return checks;
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}` : `${minutes}:${String(remaining).padStart(2, '0')}`;
}

function formatDistance(meters: number) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(2)} km` : `${Math.round(meters)} m`;
}

/**
 * Tóm tắt kết quả chạy bộ/đi bộ đã ghi nhận cho một buổi, hiện ngay trên thẻ buổi tập:
 * - Tổng quãng đường, tổng số bước, tổng thời gian của các phiên đã hoàn thành.
 * - Kết quả phiên gần nhất (quãng đường nguồn GPS hay nhập tay, bước từ cảm biến hay nhập tay).
 * Không có phiên nào thì báo chưa ghi nhận, kèm gợi ý bấm Bắt đầu.
 */
export default function SlotActivitySummary({ roadmapId, slotId, targetJson }: Props) {
  const [review, setReview] = useState<ActivityReview | null>(null);
  const [reviewError, setReviewError] = useState('');
  const historyQuery = useQuery({
    queryKey: ['activity-sessions', roadmapId, slotId],
    queryFn: () => coachService.activityHistory(roadmapId, slotId),
  });
  // AI nhận xét kết quả phiên gần nhất (backend đọc quãng đường, số bước, thời gian thật).
  const reviewMutation = useMutation({
    mutationFn: (sessionId: number) => coachService.reviewActivity(sessionId),
    onSuccess: setReview,
    onError: (error) => setReviewError(error instanceof ApiError ? error.message : 'AI chưa nhận xét được, thử lại nhé.'),
  });

  const sessions = (historyQuery.data ?? []) as ActivitySession[];
  const completed = sessions.filter((session) => session.status === 'COMPLETED');
  const latest = completed[completed.length - 1];

  if (historyQuery.isError) return <View style={styles.box}>
    <Ionicons name="alert-circle-outline" size={13} color={colors.warning} />
    <Text style={styles.muted}>Không tải được kết quả theo dõi của buổi này.</Text>
  </View>;

  if (!latest) return <View style={styles.box}>
    <Ionicons name="footsteps-outline" size={13} color={colors.textTertiary} />
    <Text style={styles.muted}>{historyQuery.isPending ? 'Đang tải kết quả chạy/đi bộ...' : 'Chưa ghi nhận quãng đường hay số bước. Bấm Bắt đầu để theo dõi bằng GPS và bộ đếm bước.'}</Text>
  </View>;

  const totalDistance = completed.reduce((sum, session) => sum + (session.distanceMeters ?? 0), 0);
  const totalSteps = completed.reduce((sum, session) => sum + (session.steps ?? 0), 0);
  const totalSeconds = completed.reduce((sum, session) => sum + (session.durationSeconds ?? 0), 0);
  const target = parseTarget(targetJson);
  const goalChecks = goalResult(target, totalDistance, totalSteps);
  const goalMet = goalChecks.length > 0 && goalChecks.every((check) => check.reached);

  return <View style={styles.box}>
    <View style={styles.chips}>
      <View style={styles.chip}>
        <Ionicons name="navigate-outline" size={12} color={colors.primary} />
        <Text style={styles.chipText}>{totalDistance > 0 ? formatDistance(totalDistance) : 'Chưa có km'}</Text>
      </View>
      <View style={styles.chip}>
        <Ionicons name="footsteps-outline" size={12} color={colors.primary} />
        <Text style={styles.chipText}>{totalSteps > 0 ? `${totalSteps} bước` : 'Chưa có bước'}</Text>
      </View>
      <View style={styles.chip}>
        <Ionicons name="time-outline" size={12} color={colors.primary} />
        <Text style={styles.chipText}>{formatDuration(totalSeconds)}</Text>
      </View>
    </View>
      {goalChecks.length ? <View style={[styles.goalBox, { backgroundColor: goalMet ? colors.success + '14' : colors.warning + '14' }]}>
        <View style={styles.goalHeader}>
          <Ionicons name={goalMet ? 'checkmark-circle' : 'close-circle-outline'} size={13} color={goalMet ? colors.success : colors.warning} />
          <Text style={[styles.goalTitle, { color: goalMet ? colors.success : colors.warning }]}>{goalMet ? 'Đạt mục tiêu' : 'Chưa đạt mục tiêu'}</Text>
        </View>
        {goalChecks.map((check) => <View key={check.label} style={styles.goalRow}>
          <Ionicons name={check.reached ? 'checkmark' : 'remove'} size={11} color={check.reached ? colors.success : colors.textTertiary} />
          <Text style={[styles.goalText, { color: check.reached ? colors.success : colors.textSecondary }]}>{check.label}</Text>
        </View>)}
      </View> : null}
    <Text style={styles.caption}>
      Phiên gần nhất: {latest.distanceMeters !== null ? `${formatDistance(latest.distanceMeters)} (${latest.distanceSource})` : 'chưa có quãng đường'}
      {' · '}{latest.steps !== null ? `${latest.steps} bước (${latest.stepsSource})` : 'chưa có số bước'}
      {' · '}{latest.durationSeconds !== null ? formatDuration(latest.durationSeconds) : '—'}
      {completed.length > 1 ? ` · ${completed.length} phiên đã xong` : ''}
    </Text>

    {review ? <View style={styles.reviewBox}>
      <View style={styles.reviewHeader}>
        <Ionicons name="sparkles" size={12} color={colors.aiAccent} />
        <Text style={styles.reviewTitle}>AI nhận xét{review.source === 'FALLBACK' ? ' (gợi ý chung)' : ''}</Text>
      </View>
      <Text style={styles.reviewText}>{review.summary}</Text>
      {review.observations.map((item, index) => <Text key={`o-${index}`} style={styles.reviewItem}>• {item}</Text>)}
      {review.suggestions.map((item, index) => <Text key={`s-${index}`} style={styles.reviewItem}>→ {item}</Text>)}
      {review.progressionNote ? <Text style={styles.reviewNote}>{review.progressionNote}</Text> : null}
      {!review.enoughEvidence ? <Text style={styles.reviewNote}>Dữ liệu chưa đủ để đánh giá chắc chắn; AI chỉ góp ý chung.</Text> : null}
    </View> : <View style={styles.reviewActionRow}>
      <Pressable
        onPress={() => { setReviewError(''); reviewMutation.mutate(latest.id); }}
        disabled={reviewMutation.isPending}
        accessibilityRole="button"
        accessibilityLabel="Hỏi AI nhận xét kết quả chạy bộ"
        style={({ pressed }) => [styles.reviewButton, pressed && { opacity: 0.75 }, reviewMutation.isPending && { opacity: 0.5 }]}
      >
        {reviewMutation.isPending
          ? <ActivityIndicator size="small" color={colors.aiAccent} />
          : <Ionicons name="sparkles" size={12} color={colors.aiAccent} />}
        <Text style={styles.reviewButtonText}>{reviewMutation.isPending ? 'AI đang nhận xét…' : 'Hỏi AI nhận xét kết quả'}</Text>
      </Pressable>
      {reviewError ? <Text style={styles.reviewNote}>{reviewError}</Text> : null}
    </View>}
  </View>;
}

const styles = {
  box: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 8, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised } as const,
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 } as const,
  chip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  chipText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  caption: { width: '100%', color: colors.textSecondary, fontSize: 10, lineHeight: 14 } as const,
  goalBox: { width: '100%', gap: 3, marginTop: 2, padding: 7, borderRadius: radius.sm } as const,
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 } as const,
  goalTitle: { fontSize: 10, fontWeight: '800' } as const,
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 4 } as const,
  goalText: { fontSize: 10, lineHeight: 14 } as const,
  muted: { flex: 1, color: colors.textTertiary, fontSize: 10, lineHeight: 14 } as const,
  reviewBox: { width: '100%', gap: 3, marginTop: 4, padding: 8, borderRadius: radius.sm, backgroundColor: colors.aiAccentSoft } as const,
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 } as const,
  reviewTitle: { color: colors.aiAccent, fontSize: 10, fontWeight: '800' } as const,
  reviewText: { color: colors.textPrimary, fontSize: 10, lineHeight: 15 } as const,
  reviewItem: { color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  reviewNote: { color: colors.textTertiary, fontSize: 9, lineHeight: 13, fontStyle: 'italic' } as const,
  reviewActionRow: { width: '100%', gap: 4, marginTop: 2 } as const,
  reviewButton: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' } as const,
  reviewButtonText: { color: colors.aiAccent, fontSize: 10, fontWeight: '700' } as const,
};
