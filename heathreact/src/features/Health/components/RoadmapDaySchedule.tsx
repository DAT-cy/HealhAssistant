import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Pressable } from '@/components/ui/Pressable';
import AppButton from '@/components/ui/AppButton';
import { colors, radius, shadows } from '@/theme/tokens';
import type { RoadmapDayDetail } from '@/api/services/coach.service';
import { weekdays } from './roadmapWizard.utils';
import { exerciseGoalLabel, exerciseMetaLabel } from '../services/workoutDisplay';
import MealPlanCard from './MealPlanCard';
import WorkoutAiChatModal from './WorkoutAiChatModal';

interface Props {
  days: RoadmapDayDetail[];
  /** Đang chờ bác sĩ duyệt → chỉ xem, không kích hoạt. */
  pendingDoctor: boolean;
  /** Lý do cần bác sĩ (bệnh lý liên quan) để người dùng biết trước khi xác nhận. */
  doctorNote?: string;
  submitting?: boolean;
  /** Lịch AI chưa khớp lịch bước 4 → khoá nút xác nhận. */
  confirmDisabled?: boolean;
  /** Chỉ xem (màn bác sĩ): ẩn các nút xác nhận/quay lại. */
  readOnly?: boolean;
  /** Lộ trình đã được duyệt/kích hoạt → người dùng được chọn 1 trong 3 món. */
  mealSelectable?: boolean;
  /** Chọn 1 món cho bữa ăn (chỉ gọi khi mealSelectable). */
  onSelectMeal?: (session: RoadmapDayDetail, optionName: string) => void;
  onBack?: () => void;
  onConfirm?: () => void;
  /** Nhãn nút xác nhận (mặc định theo pendingDoctor) – chế độ ghép dùng "Ghép vào lộ trình hiện tại". */
  confirmLabel?: string;
}

type PeriodKey = 'MORNING' | 'AFTERNOON' | 'EVENING';
const PERIOD_ICON: Record<PeriodKey, 'sunny-outline' | 'partly-sunny-outline' | 'moon-outline'> = { MORNING: 'sunny-outline', AFTERNOON: 'partly-sunny-outline', EVENING: 'moon-outline' };
const PERIOD_LABEL: Record<PeriodKey, string> = { MORNING: 'Sáng', AFTERNOON: 'Chiều', EVENING: 'Tối' };
const PERIOD_TINT: Record<PeriodKey, { icon: string; bg: string }> = {
  MORNING: { icon: '#E7AC5E', bg: '#FDF5E9' },
  AFTERNOON: { icon: '#5F9CCC', bg: '#EDF4FA' },
  EVENING: { icon: '#9578DE', bg: '#F2EEFC' },
};
/** Ngày chỉ ăn (không có buổi tập): nhãn dinh dưỡng thay cho khung giờ tập. */
const isTraining = (day: RoadmapDayDetail) => Boolean(day.startTime && day.endTime);

/** "HH:mm" → số phút trong ngày (null nếu không hợp lệ). */
function minutesOf(value: string | null | undefined) {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
/** Buổi suy ra từ giờ bắt đầu: trước 12h sáng, 12h–18h chiều, còn lại tối. */
function periodOf(startTime: string | null | undefined): PeriodKey {
  const minutes = minutesOf(startTime);
  if (minutes === null) return 'MORNING';
  return minutes < 720 ? 'MORNING' : minutes < 1080 ? 'AFTERNOON' : 'EVENING';
}
function shortDate(date: string | null) {
  return date && /^\d{4}-\d{2}-\d{2}/.test(date) ? `${date.slice(8, 10)}/${date.slice(5, 7)}` : null;
}
/** Nhãn ngắn trên tab ngày: "2 buổi", "2 buổi · ăn", "3 bữa"… */
function groupTabMeta(sessions: RoadmapDayDetail[]) {
  const training = sessions.filter(isTraining).length;
  const meals = sessions.some((item) => (item.meals?.length ?? 0) > 0);
  if (!training) return meals ? 'bữa ăn' : '0 buổi';
  return meals ? `${training} buổi · ăn` : `${training} buổi`;
}
/** Dòng mô tả dưới tiêu đề ngày: chỉ đếm buổi tập thật và báo có bữa ăn. */
function sectionMeta(sessions: RoadmapDayDetail[]) {
  const training = sessions.filter(isTraining);
  const meals = sessions.some((item) => (item.meals?.length ?? 0) > 0);
  const minutes = training.reduce((sum, item) => sum + item.estimatedMinutes, 0);
  return [
    training.length ? `${training.length} buổi · ${minutes} phút` : null,
    meals ? 'có bữa ăn' : null,
  ].filter(Boolean).join(' · ') || 'Chưa có lịch';
}

/**
 * Màn xem lại lịch tập AI sinh theo TỪNG KHUNG GIỜ đã đăng ký:
 * - Tổng quan: số ngày, số buổi, tổng phút.
 * - Dải chọn ngày: bấm vào Thứ 2…CN để xem đúng buổi của ngày đó (có chấm đánh dấu ngày có buổi).
 * - Chỉ ngày đang chọn được render buổi tập (mở ra xem bài tập, hiệp, lần lặp, nghỉ, hướng dẫn và lưu ý an toàn).
 */
export default function RoadmapDaySchedule({ days, pendingDoctor, doctorNote, submitting = false, confirmDisabled = false, readOnly = false, mealSelectable = false, onSelectMeal, onBack, onConfirm, confirmLabel }: Props) {
  const orderedDays = weekdays.map((label, index) => ({
    day: index + 1,
    label,
    // Xen kẽ tập và ăn theo giờ trong ngày (06:00 tập → 07:00 bữa sáng → 12:00 bữa trưa…).
    sessions: days.filter((item) => item.dayOfWeek === index + 1)
      .sort((a, b) => (minutesOf(a.startTime) ?? Number.MAX_SAFE_INTEGER) - (minutesOf(b.startTime) ?? Number.MAX_SAFE_INTEGER)),
  })).filter((group) => group.sessions.length > 0);
  const [openSession, setOpenSession] = useState<string | null>(null);
  // Buổi đang hỏi AI: mở trợ lý tập luyện với ngữ cảnh buổi đó.
  const [aiSession, setAiSession] = useState<RoadmapDayDetail | null>(null);
  // Ngày đang xem: mặc định hôm nay nếu có buổi, không thì ngày đầu tiên có buổi.
  const [activeDay, setActiveDay] = useState<number | null>(null);
  const todayDay = new Date().getDay() || 7;
  const selectedDay = activeDay ?? (orderedDays.some((group) => group.day === todayDay) ? todayDay : orderedDays[0]?.day ?? null);
  const visibleGroup = orderedDays.find((group) => group.day === selectedDay) ?? null;
  const toggleSession = (key: string) => setOpenSession((current) => current === key ? null : key);
  const totalMinutes = days.reduce((sum, day) => sum + (isTraining(day) ? day.estimatedMinutes : 0), 0);
  const trainingCount = days.filter(isTraining).length;
  const dayCount = orderedDays.length;
  const mealsOf = (day: RoadmapDayDetail) => day.meals?.length ?? 0;

  const content = <>
    {pendingDoctor ? <View style={styles.doctorBox}>
      <Ionicons name="medkit-outline" size={16} color={colors.warning} />
      <Text style={styles.doctorText}>{doctorNote || 'Lộ trình này liên quan đến bệnh lý cần bác sĩ theo dõi. Bấm xác nhận để gửi bác sĩ duyệt; bạn chỉ dùng được lộ trình sau khi bác sĩ xác nhận.'}</Text>
    </View> : null}

    <View style={styles.summary}>
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.primarySoft }]}><Ionicons name="calendar-outline" size={17} color={colors.primary} /></View>
        <Text style={styles.summaryValue}>{dayCount}</Text>
        <Text style={styles.summaryLabel}>ngày tập</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.infoSoft }]}><Ionicons name="barbell-outline" size={17} color={colors.info} /></View>
        <Text style={styles.summaryValue}>{trainingCount}</Text>
        <Text style={styles.summaryLabel}>buổi/tuần</Text>
      </View>
      <View style={styles.summaryDivider} />
      <View style={styles.summaryItem}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.warningSoft }]}><Ionicons name="time-outline" size={17} color={colors.warning} /></View>
        <Text style={styles.summaryValue}>{totalMinutes}</Text>
        <Text style={styles.summaryLabel}>phút/tuần</Text>
      </View>
    </View>

    {/* Dải chọn ngày: chỉ ngày đang chọn mới render danh sách buổi bên dưới. */}
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayTabs}>
      {orderedDays.map((group) => {
        const active = group.day === selectedDay;
        return <Pressable key={group.day} onPress={() => { setActiveDay(group.day); setOpenSession(null); }} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={`${group.label}, ${group.sessions.filter(isTraining).length} buổi${group.sessions.some((item) => mealsOf(item) > 0) ? ', có bữa ăn' : ''}`} style={[styles.dayTab, active && styles.dayTabActive]}>
          <Text style={[styles.dayTabLabel, active && styles.dayTabLabelActive]}>{group.label.replace('Thứ ', 'T').replace('Chủ nhật', 'CN')}</Text>
          <Text style={[styles.dayTabMeta, active && styles.dayTabLabelActive]}>{groupTabMeta(group.sessions)}</Text>
        </Pressable>;
      })}
    </ScrollView>

    {visibleGroup ? (() => {
      const group = visibleGroup;
      const date = shortDate(group.sessions.find((item) => item.date)?.date ?? null);
      return <View key={group.day} style={{ gap: 10 }}>
        <View style={styles.daySectionHeader}>
          <View style={styles.daySectionTitleRow}>
            <View style={styles.dayBadge}><Text style={styles.dayBadgeText}>{group.label.replace('Thứ ', 'T').replace('Chủ nhật', 'CN')}</Text></View>
            <Text style={styles.daySectionTitle}>{group.label}</Text>
            {date ? <Text style={styles.daySectionDate}>{date}</Text> : null}
          </View>
          <Text style={styles.daySectionMeta}>{sectionMeta(group.sessions)}</Text>
        </View>
        {group.sessions.map((session, sessionIndex) => {
          const key = `${session.dayOfWeek}-${session.startTime ?? 'meal'}-${sessionIndex}`;
          const training = isTraining(session);
          // Bữa ăn dùng chung thẻ với màn Hôm nay (macro, chọn món, hỏi AI), mặc định ẩn.
          if (!training) {
            return <MealPlanCard
              key={key}
              meal={session}
              canSelect={mealSelectable}
              onSelect={(option) => onSelectMeal?.(session, option)}
            />;
          }
          const open = openSession === key;
          const expanded = open;
          const period = periodOf(session.startTime);
          const tint = PERIOD_TINT[period];
          const timeLabel = `${session.startTime}–${session.endTime}`;
          const tagLabel = PERIOD_LABEL[period];
          const metaLabel = `${session.exercises.length} bài · ${session.estimatedMinutes} phút`;
          return <View key={key} style={styles.sessionCard}>
            <Pressable
              onPress={() => toggleSession(key)}
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              accessibilityLabel={`Buổi ${PERIOD_LABEL[period]} ${session.startTime}-${session.endTime}`}
              style={styles.sessionHeader}
            >
              <View style={[styles.periodIcon, { backgroundColor: tint.bg }]}><Ionicons name={PERIOD_ICON[period]} size={16} color={tint.icon} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.sessionTopRow}>
                  <Text style={styles.sessionTime}>{timeLabel}</Text>
                  <View style={[styles.periodTag, { backgroundColor: tint.bg }]}><Text style={[styles.periodTagText, { color: tint.icon }]}>{tagLabel}</Text></View>
                </View>
                <Text style={styles.sessionName} numberOfLines={expanded ? undefined : 1}>{session.sessionName}</Text>
                <Text style={styles.sessionMeta}>{metaLabel}</Text>
              </View>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
            </Pressable>
            {expanded ? <View style={styles.sessionBody}>
              <Text style={styles.focus}>{session.focus}</Text>
              {session.targetMetrics ? <View style={styles.targetBox}>
                <View style={styles.targetHeader}>
                  <Ionicons name="flag-outline" size={13} color={colors.primary} />
                  <Text style={styles.targetTitle}>Mục tiêu buổi tập</Text>
                </View>
                <View style={styles.targetChips}>
                  {[
                    session.targetMetrics.distanceKm ? `${session.targetMetrics.distanceKm.toFixed(1)} km` : null,
                    session.targetMetrics.steps ? `${session.targetMetrics.steps.toLocaleString('vi-VN')} bước` : null,
                    session.targetMetrics.durationMinutes ? `${session.targetMetrics.durationMinutes} phút` : null,
                    session.targetMetrics.intensity ?? null,
                  ].filter(Boolean).map((item) => <View key={String(item)} style={styles.targetChip}><Text style={styles.targetChipText}>{item}</Text></View>)}
                </View>
                {session.targetMetrics.completionCriteria ? <Text style={styles.targetHint}>{session.targetMetrics.completionCriteria}</Text> : null}
                {session.completionMethod ? <Text style={styles.methodHint}>
                  {session.completionMethod === 'AI_IMAGE_VERIFICATION'
                    ? 'Hoàn thành bằng ảnh kết quả – AI xác minh (có thể theo dõi GPS trong app làm phương án phụ).'
                    : 'Hoàn thành bằng nút xác nhận sau khi tập đủ bài.'}
                </Text> : null}
              </View> : null}
              {session.meals?.length ? <View style={styles.mealsBox}>
                <View style={styles.mealsHeader}><Ionicons name="restaurant-outline" size={13} color={colors.success} /><Text style={styles.mealsTitle}>Bữa ăn trong ngày</Text></View>
                {session.meals.map((meal, index) => <Text key={index} style={styles.mealText}>• {meal}</Text>)}
              </View> : null}
              {session.exercises.length ? <View style={styles.exerciseHeaderRow}><Text style={styles.focus}>Bài tập</Text><Text style={styles.exerciseTotal}>Tổng ~{session.exercises.reduce((sum, item) => sum + (item.durationMinutes ?? 0), 0)} phút gồm khởi động, tập, nghỉ, giãn cơ</Text></View> : null}
              {session.exercises.map((exercise, index) => <View key={index} style={styles.exercise}>
                <View style={styles.exerciseIndex}><Text style={styles.exerciseIndexText}>{index + 1}</Text></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.exerciseName}>{exercise.name}</Text>
                  <Text style={styles.exerciseMeta}>{exerciseMetaLabel(exercise)}</Text>
                  {(exercise.metricLabel || exerciseGoalLabel(exercise)) ? <Text style={styles.exerciseMetric}>{exercise.metricLabel || exerciseGoalLabel(exercise)}</Text> : null}
                  {exercise.note ? <Text style={styles.exerciseNote}>{exercise.note}</Text> : null}
                </View>
              </View>)}
              {session.mealTips?.length ? <View style={styles.mealTipsBox}>
                <View style={styles.mealsHeader}><Ionicons name="nutrition-outline" size={13} color={colors.info} /><Text style={[styles.mealsTitle, { color: colors.info }]}>Ăn uống quanh buổi tập</Text></View>
                {session.mealTips.map((tip, index) => <Text key={index} style={styles.mealTipText}>• {tip}</Text>)}
              </View> : null}
              {session.guidance ? <View style={styles.guidanceBox}><Ionicons name="bulb-outline" size={14} color={colors.info} /><Text style={styles.guidance}>{session.guidance}</Text></View> : null}
              {session.safetyNote ? <View style={styles.safety}><Ionicons name="alert-circle-outline" size={15} color={colors.warning} /><Text style={styles.safetyText}>{session.safetyNote}</Text></View> : null}
              <Pressable onPress={() => setAiSession(session)} accessibilityRole="button" accessibilityLabel={`Hỏi AI về ${session.sessionName}`} style={({ pressed }) => [styles.aiButton, pressed && { opacity: 0.8 }]}>
                <View style={styles.aiIcon}><Ionicons name="sparkles" size={13} color={colors.aiAccent} /></View>
                <Text style={styles.aiTitle} numberOfLines={1}>Hỏi AI về buổi này</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.aiAccent} />
              </Pressable>
            </View> : null}
          </View>;
        })}
      </View>;
    })() : <Text style={styles.emptyDays}>Chưa có lịch tập chi tiết cho tuần này.</Text>}
    <WorkoutAiChatModal
      visible={aiSession !== null}
      onClose={() => setAiSession(null)}
      context={aiSession ? [
        `${aiSession.startTime ?? ''}–${aiSession.endTime ?? ''} · ${aiSession.sessionName} (${aiSession.estimatedMinutes} phút)`,
        aiSession.focus,
        aiSession.targetMetrics?.distanceKm ? `${aiSession.targetMetrics.distanceKm.toFixed(1)} km` : null,
        aiSession.targetMetrics?.steps ? `${aiSession.targetMetrics.steps} bước` : null,
      ].filter((item): item is string => Boolean(item)) : []}
      promptPrefix={aiSession ? `Tôi đang hỏi về buổi tập "${aiSession.sessionName}" (${aiSession.estimatedMinutes} phút)${aiSession.targetMetrics?.distanceKm ? `, mục tiêu ${aiSession.targetMetrics.distanceKm.toFixed(1)} km` : ''}${aiSession.targetMetrics?.steps ? `, ${aiSession.targetMetrics.steps} bước` : ''}. Hãy tư vấn dựa trên hồ sơ và lộ trình của tôi.` : undefined}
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

  return <View style={readOnly ? undefined : { flex: 1 }}>
    {readOnly ? content : <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 12 }}>{content}</ScrollView>}
    {readOnly ? null : <View style={styles.actions}>
      {confirmDisabled ? <View style={styles.warningBox}>
        <Ionicons name="alert-circle-outline" size={15} color={colors.warning} />
        <Text style={styles.warningText}>Lịch AI chưa khớp lịch bạn chọn ở bước 4 nên chưa xác nhận được. Quay lại tạo lại lịch.</Text>
      </View> : null}
      <AppButton label="Quay lại chọn phương án khác" variant="secondary" onPress={onBack} />
      <AppButton label={submitting ? 'Đang xử lý…' : confirmLabel ?? (pendingDoctor ? 'Xác nhận và gửi bác sĩ' : 'Xác nhận và bắt đầu tập')} disabled={submitting || confirmDisabled} onPress={onConfirm} />
    </View>}
  </View>;
}

const styles = {
  doctorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warningSoft } as const,
  doctorText: { flex: 1, color: colors.textPrimary, fontSize: 12, lineHeight: 18, fontWeight: '600' } as const,
  summary: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card } as const,
  summaryItem: { flex: 1, alignItems: 'center', gap: 4 } as const,
  summaryIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17 } as const,
  summaryValue: { color: colors.textPrimary, fontSize: 19, fontWeight: '800' } as const,
  summaryLabel: { color: colors.textSecondary, fontSize: 11 } as const,
  summaryDivider: { width: 1, height: 40, backgroundColor: colors.border } as const,
  daySectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 } as const,
  dayTabs: { gap: 8, paddingBottom: 4, alignItems: 'center' } as const,
  dayTab: { minWidth: 62, paddingVertical: 8, paddingHorizontal: 12, alignItems: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised } as const,
  dayTabActive: { borderColor: colors.primary, backgroundColor: colors.primary } as const,
  dayTabLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' } as const,
  dayTabMeta: { marginTop: 2, color: colors.textSecondary, fontSize: 9, fontWeight: '600' } as const,
  dayTabLabelActive: { color: colors.textInverse } as const,
  emptyDays: { padding: 14, color: colors.textSecondary, fontSize: 12, textAlign: 'center' } as const,
  daySectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 } as const,
  dayBadge: { minWidth: 30, height: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xs, backgroundColor: colors.primarySoft } as const,
  dayBadgeText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  daySectionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' } as const,
  daySectionDate: { color: colors.textTertiary, fontSize: 11, fontWeight: '600' } as const,
  daySectionMeta: { color: colors.textSecondary, fontSize: 11 } as const,
  sessionCard: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' } as const,
  sessionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 } as const,
  periodIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17 } as const,
  sessionTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6 } as const,
  sessionTime: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  periodTag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill } as const,
  periodTagText: { fontSize: 9, fontWeight: '800' } as const,
  sessionName: { marginTop: 2, color: colors.textPrimary, fontSize: 12, fontWeight: '700' } as const,
  sessionMeta: { marginTop: 1, color: colors.textSecondary, fontSize: 10 } as const,
  sessionBody: { gap: 8, paddingHorizontal: 12, paddingBottom: 12 } as const,
  focus: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, fontStyle: 'italic' } as const,
  exerciseHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' } as const,
  exerciseTotal: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  targetBox: { gap: 5, padding: 10, borderRadius: radius.sm, backgroundColor: colors.primarySoft } as const,
  targetHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  targetTitle: { color: colors.primary, fontSize: 11, fontWeight: '800' } as const,
  targetChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 } as const,
  targetChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.surface } as const,
  targetChipText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  targetHint: { color: colors.textSecondary, fontSize: 10, lineHeight: 15 } as const,
  methodHint: { color: colors.info, fontSize: 10, lineHeight: 15, fontWeight: '600' } as const,
  exercise: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 10, borderRadius: radius.sm, backgroundColor: colors.surfaceRaised } as const,
  exerciseIndex: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primarySoft } as const,
  exerciseIndexText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  exerciseName: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  exerciseMeta: { marginTop: 2, color: colors.primary, fontSize: 11, fontWeight: '700' } as const,
  exerciseMetric: { marginTop: 2, color: colors.info, fontSize: 11, fontWeight: '700' } as const,
  mealsBox: { padding: 9, borderRadius: radius.sm, backgroundColor: colors.successSoft, gap: 4 } as const,
  mealsHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 } as const,
  mealsTitle: { color: colors.success, fontSize: 11, fontWeight: '800' } as const,
  mealText: { color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  mealTipsBox: { padding: 9, borderRadius: radius.sm, backgroundColor: colors.infoSoft, gap: 4 } as const,
  mealTipText: { color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  exerciseNote: { marginTop: 3, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
  guidanceBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, padding: 9, borderRadius: radius.sm, backgroundColor: colors.infoSoft } as const,
  guidance: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  safety: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 } as const,
  safetyText: { flex: 1, color: colors.warning, fontSize: 11, lineHeight: 17 } as const,
  actions: { gap: 8, paddingHorizontal: 20, paddingTop: 10 } as const,
  warningBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 10, borderRadius: radius.sm, backgroundColor: colors.warningSoft } as const,
  warningText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17, fontWeight: '600' } as const,
  aiButton: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, padding: 8, borderRadius: radius.md, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' } as const,
  aiIcon: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: colors.surface } as const,
  aiTitle: { flex: 1, color: colors.aiAccent, fontSize: 11, fontWeight: '700' } as const,
};
