import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ProgressBar from '@/components/ui/ProgressBar';
import { Pressable } from '@/components/ui/Pressable';
import { coachService, type RoadmapDay, type RoadmapDayDetail, type RoadmapPlanSlot, type RoadmapProgress } from '@/api/services/coach.service';
import { weekdays } from './roadmapWizard.utils';
import SlotActionList from './SlotActionList';
import MealPlanCard from './MealPlanCard';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

interface Props {
  roadmapId: number;
  /** Lộ trình đang hoạt động → được bắt đầu/hoàn thành buổi tập (backend chặn lộ trình khác). */
  active: boolean;
  /** Lịch chi tiết (buổi tập + bữa ăn) để xen kẽ đúng giờ như màn Lịch tập hôm nay. */
  days?: RoadmapDayDetail[];
  /** Ngày bắt đầu lộ trình – giới hạn phạm vi chuyển ngày. */
  startDate?: string | null;
  /** Số tuần – giới hạn phạm vi chuyển ngày. */
  weeks?: number | null;
  /** Được chọn món cho bữa ăn (lộ trình đã duyệt). */
  mealSelectable?: boolean;
  onSelectMeal?: (session: RoadmapDayDetail, option: string) => void;
}

/** yyyy-mm-dd theo giờ máy. */
function localDateIso(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function dateOfIso(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}
function addDays(iso: string, days: number) {
  const next = dateOfIso(iso);
  next.setDate(next.getDate() + days);
  return localDateIso(next);
}
/** "HH:mm" → số phút trong ngày. */
function minutesOf(value: string | null | undefined) {
  const match = /^(\d{2}):(\d{2})$/.exec(value ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : Number.MAX_SAFE_INTEGER;
}
const isTraining = (item: Pick<RoadmapDayDetail, 'startTime' | 'endTime'>) => Boolean(item.startTime && item.endTime);

/**
 * Theo dõi tiến độ của một lộ trình – cùng phong cách với màn Lịch tập hôm nay:
 * - Thẻ tiến độ tổng (phần trăm, thanh tiến độ, số buổi hoàn thành/đang tập/sắp tới).
 * - Chuyển ngày trước / hôm nay / sau trong phạm vi lộ trình.
 * - Dòng thời gian của ngày đang chọn: buổi tập (Bắt đầu/Kết thúc/Bỏ qua) xen kẽ bữa ăn
 *   đúng theo giờ, mỗi thẻ ẩn chi tiết mặc định và mở ra khi bấm mũi tên.
 */
export default function RoadmapProgressTracker({ roadmapId, active, days = [], startDate, weeks, mealSelectable = false, onSelectMeal }: Props) {
  const queryClient = useQueryClient();
  const [offset, setOffset] = useState(0);
  const today = localDateIso();
  const selectedDate = addDays(today, offset);
  const selected = dateOfIso(selectedDate);
  const dayOfWeek = selected.getDay() || 7; // 1 = Thứ 2 … 7 = Chủ nhật
  const isToday = offset === 0;
  const dayLabel = isToday ? 'Hôm nay' : offset === 1 ? 'Ngày mai' : offset === -1 ? 'Hôm qua' : weekdays[dayOfWeek - 1];

  // Ngày đang chọn nằm trong thời lượng lộ trình (backend từ chối ngày ngoài khoảng này).
  const firstDate = startDate ? startDate.slice(0, 10) : null;
  const lastDate = firstDate ? addDays(firstDate, Math.max(1, weeks ?? 1) * 7 - 1) : null;
  const inRange = !firstDate || !lastDate ? true : firstDate <= selectedDate && selectedDate <= lastDate;

  const progressQuery = useQuery({
    queryKey: ['roadmap', 'progress', roadmapId],
    queryFn: () => coachService.progress(roadmapId),
  });
  const dayQuery = useQuery({
    queryKey: ['roadmap', 'schedule', roadmapId, 'day', selectedDate],
    queryFn: () => coachService.scheduleDay(roadmapId, selectedDate),
    enabled: inRange,
  });

  const progress = progressQuery.data as RoadmapProgress | undefined;
  const day = dayQuery.data as RoadmapDay | undefined;
  const slots = useMemo(
    () => [...(day?.slots ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [day],
  );

  // Buổi tập + bữa ăn của ngày đang chọn (bữa theo ngày cụ thể, hoặc theo thứ nếu lịch lặp tuần).
  const daySessions = useMemo(() => days.filter((item) => item.date
    ? item.date.slice(0, 10) === selectedDate
    : item.dayOfWeek === dayOfWeek), [days, selectedDate, dayOfWeek]);
  const meals = daySessions.filter((item) => !isTraining(item))
    .sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime));

  const timeline = useMemo(() => [
    ...slots.map((slot) => ({ kind: 'training' as const, minutes: minutesOf(slot.startTime), slot })),
    ...meals.map((meal) => ({ kind: 'meal' as const, minutes: minutesOf(meal.startTime), meal })),
  ].sort((a, b) => a.minutes - b.minutes), [slots, meals]);

  const detailForSlot = (slot: RoadmapPlanSlot): RoadmapDayDetail | null => {
    const sameTime = daySessions.find((item) => item.startTime === slot.startTime);
    if (sameTime) return sameTime;
    const index = slots.findIndex((item) => item.id === slot.id);
    return daySessions.filter(isTraining)[index] ?? daySessions.find(isTraining) ?? null;
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'progress', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'schedule', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'active'] });
  };

  const canPrev = !firstDate || selectedDate > firstDate;
  const canNext = !lastDate || selectedDate < lastDate;

  return <>
    <View style={styles.progressCard}>
      <View style={styles.headerRow}>
        <View style={styles.headerIcon}><Ionicons name="flash-outline" size={20} color={colors.primary} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.headerTitle}>Tiến độ tập luyện</Text>
          <Text style={styles.headerMeta} numberOfLines={1}>{progress ? `${progress.completedDays}/${progress.totalActiveDays} ngày tập đã hoàn thành` : 'Đang tải tiến độ...'}</Text>
        </View>
        <Text style={styles.percentText}>{progress?.progressPercent ?? 0}%</Text>
      </View>
      <View style={{ marginTop: spacing.sm }}><ProgressBar value={progress?.progressPercent ?? 0} /></View>
      <Text style={styles.headerHint}>
        {progress ? `${progress.completed} hoàn thành · ${progress.inProgress} đang tập · ${progress.upcoming} sắp tới${progress.skipped ? ` · ${progress.skipped} bỏ qua` : ''}` : ' '}
      </Text>
    </View>

    <View style={styles.daySwitch}>
      <Pressable onPress={() => setOffset((value) => value - 1)} disabled={!canPrev} accessibilityRole="button" accessibilityLabel="Ngày trước" style={[styles.dayArrow, !canPrev && styles.dayArrowDisabled]}>
        <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
      </Pressable>
      <Pressable onPress={() => setOffset(0)} accessibilityRole="button" accessibilityLabel="Về hôm nay" style={[styles.dayPill, isToday && styles.dayPillActive]}>
        <Text style={[styles.dayPillText, isToday && styles.dayPillTextActive]}>{dayLabel}</Text>
        <Text style={[styles.dayPillDate, isToday && styles.dayPillTextActive]}>{selectedDate.split('-').reverse().slice(0, 2).join('/')}</Text>
      </Pressable>
      <Pressable onPress={() => setOffset((value) => value + 1)} disabled={!canNext} accessibilityRole="button" accessibilityLabel="Ngày sau" style={[styles.dayArrow, !canNext && styles.dayArrowDisabled]}>
        <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
      </Pressable>
    </View>

    {!active ? <View style={styles.inactiveBox}>
      <Ionicons name="information-circle-outline" size={15} color={colors.info} />
      <Text style={styles.inactiveText}>Lộ trình này chưa phải lộ trình đang hoạt động nên chưa bắt đầu buổi tập được. Hãy bật nó ở danh sách lộ trình.</Text>
    </View> : null}

    {!inRange ? <View style={styles.restBox}>
      <Ionicons name="calendar-clear-outline" size={16} color={colors.warning} />
      <Text style={styles.restText}>Ngày này nằm ngoài thời gian của lộ trình.</Text>
    </View> : null}

    {inRange && dayQuery.isPending ? <Text style={styles.loading}>Đang tải lịch ngày {selectedDate.split('-').reverse().join('/')}...</Text> : null}
    {inRange && dayQuery.isError ? <Text style={styles.error}>Không tải được lịch tập. Bấm vào lộ trình để thử lại.</Text> : null}

    {inRange && !dayQuery.isPending && !dayQuery.isError && !timeline.length ? <View style={styles.restBox}>
      <Ionicons name="bed-outline" size={16} color={colors.warning} />
      <Text style={styles.restText}>Ngày này không có buổi tập hay bữa ăn nào trong lịch.</Text>
    </View> : null}

    {inRange ? timeline.map((item) => item.kind === 'meal'
      ? <MealPlanCard
        key={`meal-${item.meal.sessionName}-${item.meal.startTime ?? ''}`}
        meal={item.meal}
        canSelect={mealSelectable}
        onSelect={(option) => onSelectMeal?.(item.meal, option)}
        fallbackDate={selectedDate}
      />
      : <SlotActionList
        key={`slot-${item.slot.id}`}
        roadmapId={roadmapId}
        active={active}
        slots={[item.slot]}
        onChanged={refresh}
        actionLabel="Thực hiện"
        actFromDate={today}
        sessionDetail={detailForSlot(item.slot)}
      />) : null}
  </>;
}

const styles = {
  progressCard: { padding: 14, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  headerIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: colors.primarySoft } as const,
  headerTitle: { ...typography.heading3, color: colors.textPrimary } as const,
  headerMeta: { marginTop: 2, ...typography.caption, color: colors.textSecondary } as const,
  percentText: { color: colors.primary, fontSize: 22, fontWeight: '800' } as const,
  headerHint: { marginTop: 6, ...typography.micro, color: colors.textTertiary } as const,
  daySwitch: { flexDirection: 'row', alignItems: 'center', gap: 8 } as const,
  dayArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  dayArrowDisabled: { opacity: 0.4 } as const,
  dayPill: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  dayPillText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  dayPillDate: { color: colors.textSecondary, fontSize: 10, marginTop: 1 } as const,
  dayPillTextActive: { color: colors.textInverse } as const,
  loading: { color: colors.textSecondary, fontSize: 12, paddingVertical: 8 } as const,
  error: { color: colors.error, fontSize: 12, lineHeight: 18 } as const,
  inactiveBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 11, borderRadius: radius.sm, backgroundColor: colors.infoSoft } as const,
  inactiveText: { flex: 1, color: colors.textPrimary, fontSize: 11, lineHeight: 17 } as const,
  restBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.warningSoft } as const,
  restText: { color: '#8A6A3C', fontSize: 12, flex: 1 } as const,
};
