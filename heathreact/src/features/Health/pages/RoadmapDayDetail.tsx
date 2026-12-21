import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import { LoadingState } from '@/components/ui/StateViews';
import { coachService } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import { useRoadmapDays } from '@/features/Health/hooks/useRoadmapDays';
import type { RoadmapDayDetail } from '@/api/services/coach.service';
import { weekdays } from '@/features/Health/components/roadmapWizard.utils';
import { exerciseGoalLabel, exerciseMetaLabel } from '@/features/Health/services/workoutDisplay';
import { colors, radius, typography } from '@/theme/tokens';

const PERIOD_LABEL = { MORNING: 'Sáng', AFTERNOON: 'Chiều', EVENING: 'Tối' } as const;

/** "HH:mm" → số phút trong ngày để xếp buổi theo giờ. */
function minutesOf(value: string | null | undefined) {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

/** Buổi thuộc sáng/chiều/tối theo giờ bắt đầu (cùng quy ước với lịch tập chi tiết). */
function periodOf(startTime: string | null | undefined) {
  const minutes = minutesOf(startTime);
  return minutes < 720 ? 'MORNING' : minutes < 1080 ? 'AFTERNOON' : 'EVENING';
}

/** Tên thứ tiếng Việt của một ngày ISO (yyyy-mm-dd); 1 = Thứ 2 … 7 = Chủ nhật. */
function dayOfWeekOf(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day).getDay() || 7;
}

/**
 * Chi tiết một ngày trong lịch tháng của lộ trình: những buổi tập AI đã lên cho đúng thứ của ngày đó,
 * kèm bài tập, hiệp, lần lặp, nghỉ, hướng dẫn và lưu ý an toàn. Chỉ đọc, không thao tác tiến độ.
 */
export default function RoadmapDayDetailPage() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const roadmapId = Number(id);
  const validRoadmapId = Number.isFinite(roadmapId) && roadmapId > 0;
  const dateIso = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;

  const detailsQuery = useRoadmapDays(validRoadmapId ? roadmapId : null);
  const dayOfWeek = dateIso ? dayOfWeekOf(dateIso) : null;

  // Lộ trình này có thể là phần CHA của một nhánh: lịch của ngày đang xem có thể nằm ở phần CON
  // (yêu cầu bác sĩ đã duyệt nhưng chưa ghép, hoặc đã ghép). Tải yêu cầu của nhánh để bổ sung lịch con.
  const requestsQuery = useQuery({ queryKey: ['doctor-requests', 'mine'], queryFn: doctorRequestService.mine, enabled: validRoadmapId });
  const childRequests = useMemo(
    () => (requestsQuery.data ?? []).filter((request) => request.mergeIntoRoadmapId === roadmapId && request.id),
    [requestsQuery.data, roadmapId],
  );
  // Chỉ cần lịch con khi ngày đang xem KHÔNG có trong lịch của phần cha.
  const hasInParent = (detailsQuery.data ?? []).some((item) => (item.date && dateIso ? item.date === dateIso : item.dayOfWeek === dayOfWeek));
  const childToLoad = hasInParent ? undefined : childRequests[childRequests.length - 1];
  const childDaysQuery = useQuery({
    queryKey: ['doctor-requests', 'days', childToLoad?.id],
    queryFn: () => coachService.requestDays(childToLoad?.id ?? 0),
    enabled: Boolean(childToLoad?.id),
  });
  const allDetails = useMemo(
    () => [...(detailsQuery.data ?? []), ...(childDaysQuery.data ?? [])],
    [detailsQuery.data, childDaysQuery.data],
  );
  const sessions = useMemo(
    () => allDetails
      // Mục đã có ngày cụ thể (ngày ăn, lịch từng ngày) phải khớp đúng ngày; mục theo tuần thì khớp thứ.
      .filter((item) => (item.date && dateIso ? item.date === dateIso : item.dayOfWeek === dayOfWeek))
      .sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime)),
    [allDetails, dayOfWeek, dateIso],
  );
  const isTraining = (item: Pick<RoadmapDayDetail, 'startTime' | 'endTime'>) => Boolean(item.startTime && item.endTime);
  const trainingSessions = sessions.filter(isTraining);
  const mealSessions = sessions.filter((item) => !isTraining(item));
  const totalMinutes = trainingSessions.reduce((sum, item) => sum + item.estimatedMinutes, 0);
  const totalExercises = trainingSessions.reduce((sum, item) => sum + item.exercises.length, 0);

  const title = dateIso && dayOfWeek ? `${weekdays[dayOfWeek - 1]} · ${dateIso.split('-').reverse().join('/')}` : 'Chi tiết ngày';

  return <Screen title={title} subtitle="Tập những gì trong ngày này" showBack>
    {!validRoadmapId ? <Card>
      <View style={styles.emptyRow}>
        <Ionicons name="alert-circle-outline" size={20} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Không xác định được lộ trình để xem lịch của ngày này. Hãy mở lại từ màn chi tiết lộ trình.</Text>
      </View>
    </Card> : null}

    {validRoadmapId && (detailsQuery.isPending || (childToLoad && childDaysQuery.isPending)) ? <LoadingState label="Đang tải lịch tập của ngày..." /> : null}

    {validRoadmapId && !detailsQuery.isPending && !(childToLoad && childDaysQuery.isPending) && !sessions.length ? <Card>
      <View style={styles.emptyRow}>
        <Ionicons name="moon-outline" size={20} color={colors.textTertiary} />
        <Text style={styles.emptyText}>Ngày này là ngày nghỉ, không có buổi tập nào.</Text>
      </View>
    </Card> : null}

    {validRoadmapId && (detailsQuery.isPending || (childToLoad && childDaysQuery.isPending) || !sessions.length) ? null : <View style={styles.summary}>
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.primarySoft }]}><Ionicons name="barbell-outline" size={16} color={colors.primary} /></View>
        <Text style={styles.summaryValue}>{trainingSessions.length}</Text>
        <Text style={styles.summaryLabel}>buổi</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.infoSoft }]}><Ionicons name="time-outline" size={16} color={colors.info} /></View>
        <Text style={styles.summaryValue}>{totalMinutes}</Text>
        <Text style={styles.summaryLabel}>phút</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.successSoft }]}><Ionicons name={mealSessions.length ? 'restaurant-outline' : 'checkmark-done-outline'} size={16} color={colors.success} /></View>
        <Text style={styles.summaryValue}>{mealSessions.length ? mealSessions.length : totalExercises}</Text>
        <Text style={styles.summaryLabel}>{mealSessions.length ? 'bữa ăn' : 'bài tập'}</Text>
      </View>
    </View>}

    {sessions.length ? <>
      {/* Một danh sách xen kẽ theo giờ: bữa ăn và buổi tập của cùng một ngày nằm đúng thứ tự. */}
      <SectionHeader title="Lịch trong ngày" subtitle={[
        trainingSessions.length ? `${trainingSessions.length} buổi · ${totalMinutes} phút` : null,
        mealSessions.length ? `${mealSessions.length} bữa ăn` : null,
      ].filter(Boolean).join(' · ')} />
      {sessions.map((session, sessionIndex) => {
        const training = isTraining(session);
        if (!training) return <Card key={`meal-${sessionIndex}`}>
          <View style={styles.sessionHeader}>
            <View style={[styles.timeBadge, { backgroundColor: colors.successSoft }]}><Text style={[styles.timeBadgeText, { color: colors.success }]}>{session.startTime ?? 'Cả ngày'}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.sessionName}>{session.sessionName}</Text>
              <Text style={styles.sessionMeta}>Bữa ăn{session.focus ? ` · ${session.focus}` : ''}</Text>
            </View>
          </View>
          {session.meals?.length ? <View style={styles.mealsBox}>
            <View style={styles.mealsHeader}><Ionicons name="restaurant-outline" size={14} color={colors.success} /><Text style={styles.mealsTitle}>Thực đơn</Text></View>
            {session.meals.map((meal, mealIndex) => <Text key={mealIndex} style={styles.mealText}>• {meal}</Text>)}
          </View> : null}
        </Card>;
        return <Card key={`${session.startTime}-${sessionIndex}`}>
        <View style={styles.sessionHeader}>
          <View style={styles.timeBadge}><Text style={styles.timeBadgeText}>{session.startTime}–{session.endTime}</Text></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.sessionName}>{session.sessionName}</Text>
            <Text style={styles.sessionMeta}>{PERIOD_LABEL[periodOf(session.startTime)]} · {session.estimatedMinutes} phút · {session.exercises.length} bài</Text>
          </View>
        </View>
        {session.focus ? <Text style={styles.focus}>{session.focus}</Text> : null}

        {session.targetMetrics && (session.targetMetrics.distanceKm || session.targetMetrics.steps || session.targetMetrics.durationMinutes || session.targetMetrics.intensity) ? <View style={styles.targetBox}>
          <View style={styles.mealsHeader}>
            <Ionicons name="flag-outline" size={14} color={colors.primary} />
            <Text style={[styles.mealsTitle, { color: colors.primary }]}>Mục tiêu buổi tập</Text>
          </View>
          <Text style={styles.targetText}>{[
            session.targetMetrics.distanceKm ? `${session.targetMetrics.distanceKm.toFixed(1)} km` : null,
            session.targetMetrics.steps ? `${session.targetMetrics.steps.toLocaleString('vi-VN')} bước` : null,
            session.targetMetrics.durationMinutes ? `${session.targetMetrics.durationMinutes} phút` : null,
            session.targetMetrics.intensity ?? null,
          ].filter(Boolean).join(' · ')}</Text>
          {session.targetMetrics.completionCriteria ? <Text style={styles.targetHint}>{session.targetMetrics.completionCriteria}</Text> : null}
        </View> : null}

        {session.completionMethod ? <View style={styles.methodRow}>
          <Ionicons name={session.completionMethod === 'AI_IMAGE_VERIFICATION' ? 'images-outline' : 'checkmark-circle-outline'} size={13} color={colors.info} />
          <Text style={styles.methodText}>{session.completionMethod === 'AI_IMAGE_VERIFICATION'
            ? 'Hoàn thành bằng ảnh kết quả – AI xác minh (có thể theo dõi GPS trong app làm phương án phụ).'
            : 'Hoàn thành bằng nút xác nhận sau khi tập đủ bài.'}</Text>
        </View> : null}

        <View style={styles.exerciseList}>
          {session.exercises.map((exercise, index) => <View key={index} style={styles.exercise}>
            <View style={styles.exerciseIndex}><Text style={styles.exerciseIndexText}>{index + 1}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.exerciseName}>{exercise.name}</Text>
              <Text style={styles.exerciseMeta}>{exerciseMetaLabel(exercise)}</Text>
              {(exercise.metricLabel || exerciseGoalLabel(exercise)) ? <Text style={styles.exerciseMetric}>{exercise.metricLabel || exerciseGoalLabel(exercise)}</Text> : null}
              {exercise.note ? <Text style={styles.exerciseNote}>{exercise.note}</Text> : null}
            </View>
          </View>)}
        </View>

        {session.meals && session.meals.length ? <View style={styles.mealsBox}>
          <View style={styles.mealsHeader}><Ionicons name="restaurant-outline" size={14} color={colors.success} /><Text style={styles.mealsTitle}>Bữa ăn trong ngày</Text></View>
          {session.meals.map((meal, index) => <Text key={index} style={styles.mealText}>• {meal}</Text>)}
        </View> : null}
        {session.mealTips && session.mealTips.length ? <View style={styles.mealTipsBox}>
          <View style={styles.mealsHeader}><Ionicons name="nutrition-outline" size={14} color={colors.info} /><Text style={[styles.mealsTitle, { color: colors.info }]}>Ăn uống quanh buổi tập</Text></View>
          {session.mealTips.map((tip, index) => <Text key={index} style={styles.mealTipText}>• {tip}</Text>)}
        </View> : null}
        {session.guidance ? <View style={styles.guidanceBox}>
          <Ionicons name="bulb-outline" size={14} color={colors.info} />
          <Text style={styles.guidance}>{session.guidance}</Text>
        </View> : null}
        {session.safetyNote ? <View style={styles.safetyBox}>
          <Ionicons name="alert-circle-outline" size={15} color={colors.warning} />
          <Text style={styles.safetyText}>{session.safetyNote}</Text>
        </View> : null}
      </Card>;
      })}
    </> : null}
  </Screen>;
}

const styles = {
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 9 } as const,
  emptyText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 } as const,
  summary: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  summaryItem: { flex: 1, alignItems: 'center', gap: 4 } as const,
  summaryIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 } as const,
  summaryValue: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' } as const,
  summaryLabel: { color: colors.textSecondary, fontSize: 11 } as const,
  summaryDivider: { width: 1, height: 38, backgroundColor: colors.border } as const,
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 } as const,
  timeBadge: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: colors.primarySoft } as const,
  timeBadgeText: { color: colors.primary, fontSize: 11, fontWeight: '800' } as const,
  sessionName: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' } as const,
  sessionMeta: { marginTop: 2, color: colors.textSecondary, fontSize: 11 } as const,
  focus: { marginTop: 8, color: colors.textSecondary, fontSize: 12, fontStyle: 'italic', lineHeight: 18 } as const,
  exerciseList: { marginTop: 10, gap: 8 } as const,
  exercise: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised } as const,
  exerciseIndex: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primarySoft } as const,
  exerciseIndexText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  exerciseName: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  exerciseMeta: { marginTop: 2, color: colors.primary, fontSize: 11, fontWeight: '700' } as const,
  exerciseMetric: { marginTop: 2, color: colors.info, fontSize: 11, fontWeight: '700' } as const,
  mealsBox: { marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.successSoft, gap: 4 } as const,
  mealsHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  mealsTitle: { color: colors.success, fontSize: 11, fontWeight: '800' } as const,
  mealText: { color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  mealTipsBox: { marginTop: 8, padding: 10, borderRadius: radius.sm, backgroundColor: colors.infoSoft, gap: 4 } as const,
  mealTipText: { color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  exerciseNote: { marginTop: 3, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
  guidanceBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 10, padding: 9, borderRadius: radius.sm, backgroundColor: colors.infoSoft } as const,
  guidance: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  safetyBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 8 } as const,
  safetyText: { flex: 1, color: colors.warning, fontSize: 11, lineHeight: 17 } as const,
  targetBox: { marginTop: 10, padding: 10, borderRadius: radius.sm, backgroundColor: colors.primarySoft, gap: 3 } as const,
  targetText: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' } as const,
  targetHint: { color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  methodRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 8 } as const,
  methodText: { flex: 1, color: colors.info, fontSize: 10, lineHeight: 15, fontWeight: '600' } as const,
};
