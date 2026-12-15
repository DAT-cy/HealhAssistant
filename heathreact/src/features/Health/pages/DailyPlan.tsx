import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { dailyPlanService } from '@/api/services/daily-plan.service';
import { coachService } from '@/api/services/coach.service';
import { healthTrackingService } from '@/api/services/health-tracking.service';
import { ApiError } from '@/api/client';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

const DAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export default function DailyPlanPage() {
  const today = dateKey(new Date());
  const { date: routeDate } = useLocalSearchParams<{ date?: string }>();
  const initialDate = typeof routeDate === 'string' && isDateKey(routeDate) ? routeDate : today;
  return <DailyPlanCalendar key={initialDate} initialDate={initialDate} />;
}

function DailyPlanCalendar({ initialDate }: { initialDate: string }) {
  const today = dateKey(new Date());
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [weekStart, setWeekStart] = useState(() => mondayOf(initialDate));
  const [generating, setGenerating] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [generateError, setGenerateError] = useState('');
  const queryClient = useQueryClient();
  const roadmapQuery = useQuery({
    queryKey: ['roadmap', 'active'],
    queryFn: () => coachService.activeWithFallback(),
  });
  const planQuery = useQuery({
    queryKey: ['daily-plan', selectedDate],
    queryFn: () => dailyPlanService.forDate(selectedDate),
    enabled: Boolean(roadmapQuery.data),
  });
  const availabilityQuery = useQuery({
    queryKey: ['availability', 'me'],
    queryFn: healthTrackingService.availability,
    enabled: Boolean(roadmapQuery.data),
  });
  const plan = planQuery.data;
  const selected = fromDateKey(selectedDate);
  const selectedSlots = (availabilityQuery.data ?? []).filter((slot) => slot.dayOfWeek === (selected.getDay() || 7));
  const sourceLabel = plan?.source === 'gemini' ? 'AI đề xuất'
    : plan?.source === 'safety-rule' ? 'Ưu tiên an toàn'
      : plan?.source === 'rest-day' ? 'Ngày nghỉ'
        : plan?.source === 'fallback-no-profile' ? 'Kế hoạch mẫu'
          : 'Kế hoạch dự phòng';

  const changeWeek = (amount: number) => {
    const nextWeek = addDateDays(weekStart, amount * 7);
    setWeekStart(nextWeek);
    setSelectedDate(dateKey(nextWeek));
  };

  const regenerate = async () => {
    setGenerating(true);
    setGenerateError('');
    try {
      const updated = await dailyPlanService.generateDate(selectedDate);
      queryClient.setQueryData(['daily-plan', selectedDate], updated);
    } catch (error) {
      setGenerateError(error instanceof ApiError ? error.message : 'Không thể tạo kế hoạch cho ngày này.');
    } finally {
      setGenerating(false);
    }
  };

  const completeDay = async () => {
    setCompleting(true);
    setGenerateError('');
    try {
      const updated = await dailyPlanService.completeDate(selectedDate);
      queryClient.setQueryData(['daily-plan', selectedDate], updated);
      queryClient.setQueryData(['daily-plan', 'today'], updated);
    } catch (error) {
      setGenerateError(error instanceof ApiError ? error.message : 'Không thể cập nhật trạng thái hoàn thành.');
    } finally {
      setCompleting(false);
    }
  };

  if (roadmapQuery.isLoading) {
    return <Screen title="Lịch tập luyện" showBack><LoadingState label="Đang kiểm tra lộ trình..." /></Screen>;
  }

  if (roadmapQuery.isError || !roadmapQuery.data) {
    return <Screen title="Lịch tập luyện" showBack>
      <Card>
        <Text style={styles.emptyTitle}>Chưa có lộ trình cá nhân</Text>
        <Text style={styles.emptyText}>Tạo và xác nhận lộ trình cá nhân trước để hệ thống lập lịch tập cho bạn.</Text>
        <View style={{ marginTop: spacing.lg }}><AppButton label="Tạo lộ trình" onPress={() => router.replace('/(user)/roadmap')} /></View>
      </Card>
    </Screen>;
  }

  return <Screen title="Lịch tập luyện" subtitle="Chọn ngày để xem buổi tập và giờ đã xếp" showBack>
    <View style={styles.weekHeading}>
      <Pressable onPress={() => changeWeek(-1)} accessibilityRole="button" accessibilityLabel="Tuần trước" style={styles.weekArrow}>
        <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
      </Pressable>
      <Text style={styles.weekTitle}>{formatShortDate(weekStart)} - {formatShortDate(addDateDays(weekStart, 6))}</Text>
      <Pressable onPress={() => changeWeek(1)} accessibilityRole="button" accessibilityLabel="Tuần sau" style={styles.weekArrow}>
        <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
      </Pressable>
    </View>

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.calendarStrip}>
      {Array.from({ length: 7 }, (_, index) => {
        const date = addDateDays(weekStart, index);
        const key = dateKey(date);
        const day = date.getDay() || 7;
        const slot = (availabilityQuery.data ?? []).filter((item) => item.dayOfWeek === day).sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
        const active = key === selectedDate;
        const isToday = key === today;
        return <Pressable key={key} onPress={() => setSelectedDate(key)} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.dateTile, active && styles.dateTileActive]}>
          <Text style={[styles.dateDay, active && styles.dateTextActive]}>{DAY_LABELS[index]}</Text>
          <Text style={[styles.dateNumber, active && styles.dateTextActive]}>{date.getDate()}</Text>
          <View style={[styles.dateBadge, active && styles.dateBadgeActive]}>
            <Text style={[styles.dateTime, active && styles.dateTextActive]}>{slot?.startTime ?? (isToday ? 'Hôm nay' : 'Nghỉ')}</Text>
          </View>
        </Pressable>;
      })}
    </ScrollView>

    <View style={styles.selectedHeading}>
      <View style={{ flex: 1 }}>
        <Text style={styles.selectedKicker}>{selectedDate === today ? 'HÔM NAY' : 'NGÀY ĐÃ CHỌN'}</Text>
        <Text style={styles.selectedTitle}>{selected.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
      </View>
      {plan ? <Badge label={sourceLabel} tone={plan.source === 'gemini' ? 'success' : plan.source === 'safety-rule' ? 'warning' : 'info'} /> : null}
    </View>

    {planQuery.isLoading ? <LoadingState label="Đang xếp lịch cho ngày này..." /> : null}
    {planQuery.isError ? <ErrorState message={planQuery.error instanceof Error ? planQuery.error.message : 'Không thể tải lịch ngày này.'} onRetry={() => void planQuery.refetch()} /> : null}

    {selectedSlots.length > 0 ? <Card style={styles.slotsCard}>
      <Text style={styles.slotsTitle}>Khung giờ trong ngày</Text>
      {selectedSlots.map((slot, index) => <View key={slot.id} style={[styles.slotRow, index > 0 && styles.slotRowDivider]}>
        <View style={styles.slotTime}><Ionicons name="time-outline" size={15} color={colors.primary} /><Text style={styles.slotTimeText}>{formatTime(slot.startTime)} - {formatTime(slot.endTime)}</Text></View>
        <Text style={styles.slotMeta}>{activityLabel(slot.activityType)} · {locationLabel(slot.locationType)}</Text>
      </View>)}
    </Card> : null}

    {plan ? <>
      <View style={[styles.dayStatus, plan.completed && styles.dayStatusDone]}>
        <View style={[styles.dayStatusIcon, plan.completed && styles.dayStatusIconDone]}>
          <Ionicons name={plan.completed ? 'checkmark-circle' : 'sunny-outline'} size={22} color={plan.completed ? colors.success : colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.dayStatusTitle}>{plan.completed ? 'Bạn đã hoàn thành kế hoạch hôm nay' : 'Kế hoạch trong ngày'}</Text>
          <Text style={styles.dayStatusDetail}>{plan.completed ? 'Tiến độ đã được lưu vào hành trình của bạn.' : 'Thực hiện theo thứ tự phù hợp với nhịp sinh hoạt của bạn.'}</Text>
        </View>
      </View>

      {plan.scheduledStart && plan.scheduledEnd ? <Card style={styles.timeCard}>
        <View style={styles.timeIcon}><Ionicons name="time-outline" size={21} color={colors.primary} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.timeLabel}>GIỜ TẬP</Text>
          <Text style={styles.timeValue}>{plan.scheduledStart} - {plan.scheduledEnd}</Text>
          <Text style={styles.timeMeta}>{activityLabel(plan.activityType)} · {locationLabel(plan.locationType)}</Text>
        </View>
        <View style={styles.durationChip}><Text style={styles.duration}>{plan.duration}</Text></View>
      </Card> : <Card style={styles.restCard}>
        <Ionicons name="bed-outline" size={20} color={colors.warning} />
        <Text style={styles.restText}>{plan.source === 'safety-rule' ? 'Tạm dừng vận động theo lưu ý an toàn.' : 'Ngày này chưa có khung giờ tập. Đây là ngày nghỉ trong lịch của bạn.'}</Text>
      </Card>}

      <View style={styles.sectionTitleRow}>
        <Text style={styles.sectionTitle}>{plan.title}</Text>
        <View style={styles.countChip}><Text style={styles.count}>{plan.activities.length} hoạt động</Text></View>
      </View>

      {plan.activities.map((activity, index) => <Card key={`${plan.date}-${index}`} style={styles.activityCard}>
        <View style={styles.activityNumber}><Text style={styles.activityNumberText}>{String(index + 1).padStart(2, '0')}</Text></View>
        <View style={{ flex: 1 }}><Text style={styles.activityKicker}>BƯỚC {index + 1}</Text><Text style={styles.activityText}>{activity}</Text></View>
        <Ionicons name={plan.completed ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={plan.completed ? colors.success : colors.borderStrong} />
      </Card>)}

      {plan.mealGuidance.length ? <Card style={styles.mealCard}>
        <View style={styles.mealHeading}>
          <View style={styles.mealIcon}><Ionicons name="restaurant-outline" size={19} color={colors.warning} /></View>
          <View style={{ flex: 1 }}><Text style={styles.mealTitle}>Gợi ý bữa ăn trong ngày</Text><Text style={styles.mealSubtitle}>Điều chỉnh khẩu phần theo mức đói và tình trạng cơ thể.</Text></View>
        </View>
        {plan.mealGuidance.map((meal, index) => <View key={meal} style={styles.mealRow}>
          <View style={styles.mealDot}><Text style={styles.mealDotText}>{index + 1}</Text></View>
          <Text style={styles.mealText}>{meal}</Text>
        </View>)}
      </Card> : null}

      {plan.activityType === 'WORKOUT' ? <Pressable onPress={() => router.push('/(user)/scan')} style={({ pressed }) => [styles.poseButton, pressed && { opacity: 0.85 }]} accessibilityRole="button">
        <View style={styles.poseIcon}><Ionicons name="scan-outline" size={20} color={colors.primary} /></View>
        <View style={{ flex: 1 }}><Text style={styles.poseTitle}>Kiểm tra tư thế khi tập</Text><Text style={styles.poseDetail}>Mở camera để quét tư thế trước buổi tập.</Text></View>
        <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
      </Pressable> : null}

      <Pressable onPress={() => void completeDay()} disabled={plan.completed || completing} style={({ pressed }) => [styles.completeButton, plan.completed && styles.completeButtonDone, (pressed || completing) && { opacity: 0.85 }]} accessibilityRole="button">
        <Ionicons name={plan.completed ? 'checkmark-circle' : 'checkmark-circle-outline'} size={21} color={colors.textInverse} />
        <Text style={styles.completeButtonText}>{plan.completed ? 'Đã hoàn thành hôm nay' : completing ? 'Đang lưu tiến độ...' : 'Đánh dấu hoàn thành hôm nay'}</Text>
      </Pressable>

      {plan.safetyNotes.length ? <Card style={styles.safetyCard}>
        <View style={styles.safetyHeading}><Ionicons name="shield-checkmark-outline" size={18} color={colors.warning} /><Text style={styles.safetyTitle}>Lưu ý</Text></View>
        {plan.safetyNotes.map((note, index) => <Text key={index} style={styles.safetyText}>{note}</Text>)}
      </Card> : null}

      {plan.source !== 'gemini' && plan.source !== 'safety-rule' && plan.source !== 'rest-day'
        ? <AppButton label="Tạo lại kế hoạch ngày này" variant="secondary" onPress={() => void regenerate()} loading={generating} />
        : null}
      {generateError ? <Text style={styles.error}>{generateError}</Text> : null}
    </> : null}

    {availabilityQuery.isError ? <Text style={styles.error}>Không tải được các khung giờ rảnh.</Text> : null}
    {selectedSlots.length > 1 ? <Text style={styles.moreSlots}>Bạn còn {selectedSlots.length - 1} khung giờ khác trong ngày này.</Text> : null}
  </Screen>;
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function activityLabel(type: string | null) {
  return ({ WORKOUT: 'Tập luyện', WALKING: 'Đi bộ', MOBILITY: 'Giãn cơ', OTHER: 'Hoạt động khác' } as Record<string, string>)[type ?? ''] ?? 'Vận động';
}

function locationLabel(type: string | null) {
  return ({ HOME: 'Tại nhà', GYM: 'Phòng tập', OUTDOOR: 'Ngoài trời', ANYWHERE: 'Bất kỳ đâu' } as Record<string, string>)[type ?? ''] ?? 'Địa điểm linh hoạt';
}

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isDateKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(fromDateKey(value).getTime());
}

function fromDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function mondayOf(value: string) {
  const date = fromDateKey(value);
  return addDateDays(date, -((date.getDay() + 6) % 7));
}

function addDateDays(date: Date, days: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function formatShortDate(date: Date) {
  return date.toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
}

const styles = {
  emptyTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' as const },
  emptyText: { color: colors.textSecondary, lineHeight: 21, marginTop: 8 },

  weekHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 10, marginBottom: spacing.sm },
  weekArrow: { width: 40, height: 40, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  weekTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' as const },

  calendarStrip: { gap: 8, paddingVertical: 2, paddingRight: 4 },
  dateTile: { width: 62, minHeight: 84, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 4, paddingVertical: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  dateTileActive: { backgroundColor: colors.primary, borderColor: colors.primary, ...shadows.raised },
  dateDay: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' as const },
  dateNumber: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' as const },
  dateBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: colors.primarySofter },
  dateBadgeActive: { backgroundColor: 'rgba(255,255,255,0.22)' },
  dateTime: { color: colors.primary, fontSize: 9, fontWeight: '700' as const },
  dateTextActive: { color: colors.textInverse },

  selectedHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginTop: spacing.lg, marginBottom: spacing.sm },
  selectedKicker: { color: colors.primary, fontSize: 10, fontWeight: '800' as const, letterSpacing: 1 },
  selectedTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' as const, textTransform: 'capitalize' as const, marginTop: 3 },

  slotsCard: { gap: 10 },
  slotsTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' as const },
  slotRow: { minHeight: 38, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 8 },
  slotRowDivider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 9 },
  slotTime: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6 },
  slotTimeText: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' as const },
  slotMeta: { color: colors.textSecondary, fontSize: 10, textAlign: 'right' as const, flexShrink: 1 },

  dayStatus: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, padding: spacing.md, borderRadius: radius.xl, backgroundColor: colors.aiAccentSoft, marginBottom: spacing.sm },
  dayStatusDone: { backgroundColor: colors.successSoft },
  dayStatusIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.surface },
  dayStatusIconDone: { backgroundColor: colors.surface },
  dayStatusTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' as const },
  dayStatusDetail: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 3 },

  timeCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 },
  timeIcon: { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: 14, backgroundColor: colors.primarySoft },
  timeLabel: { color: colors.primary, fontSize: 10, fontWeight: '800' as const, letterSpacing: 0.6 },
  timeValue: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' as const, marginTop: 3 },
  timeMeta: { color: colors.textSecondary, fontSize: 10, marginTop: 3 },
  durationChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.secondarySoft },
  duration: { color: colors.textSecondary, fontSize: 10, fontWeight: '700' as const },

  restCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  restText: { flex: 1, color: '#8A6A3C', fontSize: 12, lineHeight: 18 },

  sectionTitleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, gap: 8, marginTop: spacing.lg, marginBottom: spacing.xs },
  sectionTitle: { flex: 1, color: colors.textPrimary, fontSize: 15, fontWeight: '800' as const },
  countChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.primarySoft },
  count: { color: colors.primary, fontSize: 11, fontWeight: '800' as const },

  activityCard: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingVertical: 14 },
  activityNumber: { width: 36, height: 36, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: 12, backgroundColor: colors.aiAccentSoft },
  activityNumberText: { color: colors.aiAccent, fontSize: 11, fontWeight: '800' as const },
  activityKicker: { color: colors.primary, fontSize: 9, fontWeight: '800' as const, marginBottom: 3, letterSpacing: 0.6 },
  activityText: { flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 19 },

  mealCard: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  mealHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10, marginBottom: 10 },
  mealIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.surface },
  mealTitle: { color: '#4A3F33', fontSize: 13, fontWeight: '800' as const },
  mealSubtitle: { color: '#8B8189', fontSize: 10, marginTop: 2 },
  mealRow: { flexDirection: 'row' as const, gap: 10, alignItems: 'flex-start' as const, marginTop: 9 },
  mealDot: { width: 21, height: 21, borderRadius: 11, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.surface },
  mealDotText: { color: colors.warning, fontSize: 10, fontWeight: '800' as const },
  mealText: { flex: 1, color: '#8B8189', fontSize: 11, lineHeight: 17 },

  poseButton: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, padding: spacing.md, borderRadius: radius.xl, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  poseIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: colors.primarySoft },
  poseTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' as const },
  poseDetail: { color: colors.textSecondary, fontSize: 10, marginTop: 3 },

  completeButton: { minHeight: 54, marginTop: spacing.md, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 8, borderRadius: radius.lg, backgroundColor: colors.primary, ...shadows.raised },
  completeButtonDone: { backgroundColor: colors.success },
  completeButtonText: { color: colors.textInverse, fontSize: 13, fontWeight: '800' as const },

  safetyCard: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  safetyHeading: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 7, marginBottom: 6 },
  safetyTitle: { color: '#B58444', fontSize: 12, fontWeight: '800' as const },
  safetyText: { color: '#8B8189', fontSize: 11, lineHeight: 17, marginTop: 4 },

  error: { color: colors.error, fontSize: 12, lineHeight: 18 },
  moreSlots: { color: colors.textSecondary, fontSize: 11, marginBottom: spacing.sm },
};
