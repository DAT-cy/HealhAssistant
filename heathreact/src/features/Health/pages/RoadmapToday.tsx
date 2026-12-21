import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { Pressable } from '@/components/ui/Pressable';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { coachService, type ActiveRoadmap, type RoadmapDay, type RoadmapDayDetail, type RoadmapPlanSlot } from '@/api/services/coach.service';
import { useDaySessions, useRoadmapDays } from '@/features/Health/hooks/useRoadmapDays';
import SlotActionList from '@/features/Health/components/SlotActionList';
import MealPlanCard from '@/features/Health/components/MealPlanCard';
import WorkoutAiChatModal from '@/features/Health/components/WorkoutAiChatModal';
import { weekdays } from '@/features/Health/components/roadmapWizard.utils';
import { navigationService } from '@/routes';
import { ApiError } from '@/api/client';
import { notify } from '@/utils/notify';
import { colors, radius, spacing, typography } from '@/theme/tokens';

/** yyyy-mm-dd của một Date theo giờ máy (không dùng UTC để tránh lệch ngày). */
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
function minutesOf(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}

function shortTime(value: string) {
  return value.slice(0, 5);
}

/** Giờ hiện tại theo phút trong ngày. */
function nowMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

type SlotState = 'COMPLETED' | 'SKIPPED' | 'CANCELLED' | 'IN_PROGRESS' | 'READY' | 'UPCOMING' | 'MISSED';

/** Trạng thái thực tế của một buổi: ưu tiên trạng thái backend, còn lại suy theo giờ. */
function slotState(slot: RoadmapPlanSlot, now: number): SlotState {
  if (slot.status === 'COMPLETED' || slot.status === 'SKIPPED' || slot.status === 'CANCELLED' || slot.status === 'IN_PROGRESS') return slot.status;
  if (now > minutesOf(slot.endTime)) return 'MISSED';
  if (now >= minutesOf(slot.startTime)) return 'READY';
  return 'UPCOMING';
}

const isTraining = (item: Pick<RoadmapDayDetail, 'startTime' | 'endTime'>) => Boolean(item.startTime && item.endTime);

/** Bữa ăn gần nhất so với hiện tại: sắp tới (sau) hoặc đã qua (trước). */
function nearestMeal(meals: RoadmapDayDetail[], now: number) {
  const withTime = meals.map((meal) => ({ meal, minutes: minutesOf(meal.startTime ?? '') })).sort((a, b) => a.minutes - b.minutes);
  if (!withTime.length) return null;
  const next = withTime.find((item) => item.minutes >= now);
  if (next) return { meal: next.meal, relation: 'upcoming' as const };
  return { meal: withTime[withTime.length - 1].meal, relation: 'passed' as const };
}

/**
 * Lịch thực hiện của lộ trình đang hoạt động, chọn theo ngày:
 * - Chuyển nhanh Hôm nay / Ngày mai / trước / sau.
 * - Buổi tập của ngày đã chọn (Bắt đầu / Hoàn thành / Bỏ qua).
 * - Bữa ăn gần nhất (trước hoặc sau bữa hiện tại) và bài tập chi tiết của ngày.
 */
export default function RoadmapTodayPage() {
  const queryClient = useQueryClient();
  const scrollRef = React.useRef<React.ComponentRef<typeof import('react-native').ScrollView> | null>(null);
  // Vị trí (y) từng mục trong timeline để cuộn tới buổi sắp tới khi bấm thanh tiến độ.
  const itemOffsets = React.useRef(new Map<string, number>());
  const [aiOpen, setAiOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  // Buổi được mở chi tiết khi bấm thanh "Tiếp theo" (truyền xuống SlotActionList để nó xổ ra).
  const [expandSlotId, setExpandSlotId] = useState<number | null>(null);
  const today = localDateIso();
  const selectedDate = addDays(today, offset);
  const selected = dateOfIso(selectedDate);
  const now = nowMinutes();
  const dayOfWeek = selected.getDay() || 7; // 1 = Thứ 2 … 7 = Chủ nhật
  const isToday = offset === 0;
  const dayLabel = isToday ? 'Hôm nay' : offset === 1 ? 'Ngày mai' : offset === -1 ? 'Hôm qua' : weekdays[dayOfWeek - 1];
  const dateTitle = `${dayLabel} · ${selectedDate.split('-').reverse().join('/')}`;

  const roadmapQuery = useQuery({ queryKey: ['roadmap', 'active'], queryFn: () => coachService.activeWithFallback() });
  const roadmapRecord = roadmapQuery.data as ActiveRoadmap | null | undefined;
  // activeWithFallback có thể trả về lộ trình CŨ (đã hoàn thành/tạm dừng) khi không có lộ trình đang chạy;
  // màn "Lịch tập hôm nay" chỉ hiện lịch khi lộ trình thật sự đang hoạt động, không xem lại lịch cũ.
  const roadmap = roadmapRecord && (roadmapRecord.status === 'ACTIVE' || roadmapRecord.status === 'REBUILD_REQUIRED')
    ? roadmapRecord : null;
  const roadmapId = roadmap?.id;
  // Ngày đang chọn có nằm trong thời lượng lộ trình không (backend từ chối ngày ngoài khoảng này).
  const lastDate = roadmap?.startDate ? addDays(roadmap.startDate.slice(0, 10), Math.max(1, roadmap.durationWeeks ?? 1) * 7 - 1) : null;
  const inRange = Boolean(roadmap?.startDate && lastDate && roadmap.startDate.slice(0, 10) <= selectedDate && selectedDate <= lastDate);

  const dayQuery = useQuery({
    queryKey: ['roadmap', 'schedule', roadmapId, 'day', selectedDate],
    queryFn: () => coachService.scheduleDay(roadmapId!, selectedDate),
    enabled: Boolean(roadmapId) && inRange,
  });
  const detailsQuery = useRoadmapDays(roadmapId);

  const day = dayQuery.data as RoadmapDay | undefined;
  const slots = useMemo(
    () => [...(day?.slots ?? [])].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [day],
  );
  const sessions = useDaySessions(detailsQuery.data, dayOfWeek, selectedDate);
  const meals = sessions.filter((item) => !isTraining(item)).sort((a, b) => minutesOf(a.startTime ?? '') - minutesOf(b.startTime ?? ''));
  const nearest = isToday ? nearestMeal(meals, now) : null;

  // Một dòng thời gian duy nhất: buổi tập và bữa ăn xen kẽ đúng theo giờ trong ngày.
  const timeline = useMemo(() => [
    ...slots.map((slot) => ({ kind: 'training' as const, minutes: minutesOf(slot.startTime), slot })),
    ...meals.map((meal) => ({ kind: 'meal' as const, minutes: minutesOf(meal.startTime ?? ''), meal })),
  ].sort((a, b) => a.minutes - b.minutes), [slots, meals]);
  // Bài tập chi tiết AI khớp với buổi tập theo khung giờ (để hiện tóm tắt trên thẻ buổi).
  const detailForSlot = (slot: RoadmapPlanSlot): RoadmapDayDetail | null => {
    const sameTime = sessions.find((item) => item.startTime === slot.startTime);
    if (sameTime) return sameTime;
    // Lịch theo tuần không có giờ tuyệt đối: khớp buổi gần nhất trong ngày theo thứ tự.
    const index = slots.findIndex((item) => item.id === slot.id);
    const dayTraining = sessions.filter(isTraining);
    return dayTraining[index] ?? dayTraining[0] ?? null;
  };

  const states = slots.map((slot) => slotState(slot, now));
  const done = states.filter((state) => state === 'COMPLETED').length;
  const percent = slots.length ? Math.round((done * 100) / slots.length) : 0;
  const nextSlot = slots.find((slot, index) => states[index] === 'READY' || states[index] === 'UPCOMING');
  // Bấm thanh tiến độ/khung "Tiếp theo" → mở chi tiết buổi sắp tới rồi cuộn tới đúng buổi đó trong lịch.
  const scrollToNext = () => {
    if (!nextSlot) return;
    setExpandSlotId(nextSlot.id);
    // Đợi buổi xổ chi tiết xong (layout mới) rồi mới cuộn cho đúng vị trí.
    setTimeout(() => {
      const itemY = itemOffsets.current.get(`slot-${nextSlot.id}`);
      if (itemY === undefined) return;
      scrollRef.current?.scrollTo({ y: Math.max(0, itemY - 12), animated: true });
    }, 80);
  };
  const expectedMinutes = day?.expectedMinutes ?? slots.reduce((sum, slot) => sum + slot.durationMinutes, 0);
  const dayStatus = !slots.length ? 'Ngày nghỉ' : done === slots.length ? 'Đã hoàn thành' : states.includes('IN_PROGRESS') ? 'Đang tập' : 'Chưa hoàn thành';
  const emptyLabel = isToday ? 'Hôm nay chưa có lịch tập luyện' : 'Ngày này chưa có lịch tập luyện';

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'schedule', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'progress', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'active'] });
  };

  // Chọn món cho một bữa: chọn xong là món đó được dùng cho bữa (backend lưu vào lộ trình và trả lại lịch chi tiết).
  const selectMeal = useMutation({
    mutationFn: (body: { date: string; meal: string; option: string }) => coachService.selectMeal(roadmapId!, body),
    onSuccess: (details) => {
      queryClient.setQueryData(['roadmap', 'days', roadmapId], details);
      notify.success('Đã chọn món', 'Bữa ăn của bạn đã cập nhật theo món này.');
    },
    onError: (error) => notify.error('Chưa chọn được món', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'),
  });

  const aiContext = [
    ...slots.map((slot) => `${shortTime(slot.startTime)}–${shortTime(slot.endTime)} ${slot.activity} (${slot.durationMinutes} phút)`),
    `${done}/${slots.length} buổi hoàn thành`,
    nearest ? `Bữa ăn gần nhất: ${nearest.meal.sessionName} lúc ${nearest.meal.startTime ?? '--:--'}` : null,
  ].filter((item): item is string => Boolean(item));

  const loading = roadmapQuery.isPending || (Boolean(roadmapId) && inRange && (dayQuery.isPending || detailsQuery.isPending));
  const failed = roadmapQuery.isError || dayQuery.isError || detailsQuery.isError;

  // Chọn ngày nhanh: trước / sau, nhảy về hôm nay.
  const daySwitch = <View style={styles.daySwitch}>
    <Pressable onPress={() => setOffset((value) => value - 1)} accessibilityRole="button" accessibilityLabel="Ngày trước" style={styles.dayArrow}>
      <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
    </Pressable>
    <Pressable onPress={() => setOffset(0)} accessibilityRole="button" accessibilityLabel="Về hôm nay" style={[styles.dayPill, isToday && styles.dayPillActive]}>
      <Text style={[styles.dayPillText, isToday && styles.dayPillTextActive]}>{dayLabel}</Text>
      <Text style={[styles.dayPillDate, isToday && styles.dayPillTextActive]}>{selectedDate.split('-').reverse().slice(0, 2).join('/')}</Text>
    </Pressable>
    <Pressable onPress={() => setOffset((value) => value + 1)} accessibilityRole="button" accessibilityLabel="Ngày sau" style={styles.dayArrow}>
      <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
    </Pressable>
  </View>;

  // Thanh "Tiếp theo" ghim cố định: bấm vào để xổ buổi sắp tới trong lịch.
  const nextCard = !loading && !failed && roadmap && inRange && day && slots.length ? <Card>
    <Pressable onPress={scrollToNext} disabled={!nextSlot} accessibilityRole="button" accessibilityLabel={nextSlot ? `Tới buổi tiếp theo ${nextSlot.activity}` : 'Không còn buổi nào'}>
      <View style={styles.headerRow}>
        <View style={styles.headerIcon}><Ionicons name="flash-outline" size={20} color={colors.primary} /></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.headerTitle}>{nextSlot ? `Tiếp theo · ${shortTime(nextSlot.startTime)}` : 'Đã xong các buổi'}</Text>
          <Text style={styles.headerMeta} numberOfLines={1}>{nextSlot ? nextSlot.activity : 'Nghỉ ngơi và giãn cơ nhé'}</Text>
        </View>
        <Text style={styles.percentText}>{percent}%</Text>
      </View>
      <View style={{ marginTop: spacing.sm }}><ProgressBar value={percent} /></View>
      <Text style={styles.headerHint}>{done}/{slots.length} buổi hoàn thành · {expectedMinutes} phút</Text>
    </Pressable>
  </Card> : null;

  const stickyBlock = <View style={{ gap: spacing.sm }}>{daySwitch}{nextCard}</View>;

  return <Screen
    title="Lịch tập hôm nay"
    subtitle={dateTitle}
    showBack
    compactHeader
    sticky={stickyBlock}
    scrollRef={scrollRef}
    right={<Pressable onPress={() => navigationService.navigate('PersonalSettings')} accessibilityRole="button" accessibilityLabel="Cài đặt" style={styles.settingsButton}>
      <Ionicons name="settings-outline" size={19} color={colors.textPrimary} />
    </Pressable>}
  >
    {loading ? <LoadingState label="Đang tải lịch tập..." /> : null}
    {failed ? <ErrorState message="Không tải được lịch tập." onRetry={() => {
      void roadmapQuery.refetch();
      void dayQuery.refetch();
      void detailsQuery.refetch();
    }} /> : null}

    {!loading && !failed && !roadmap ? <Card>
      <View style={styles.emptyRow}>
        <Ionicons name="calendar-outline" size={22} color={colors.textTertiary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.emptyTitle}>Bạn chưa có lộ trình đang hoạt động</Text>
          <Text style={styles.emptyText}>Tạo lộ trình tập luyện để xem lịch thực hiện hằng ngày.</Text>
        </View>
      </View>
    </Card> : null}

    {!loading && !failed && roadmap && !inRange ? <Card>
      <View style={styles.emptyRow}>
        <Ionicons name="calendar-clear-outline" size={22} color={colors.textTertiary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.emptyTitle}>{emptyLabel}</Text>
          <Text style={styles.emptyText}>Ngày này nằm ngoài thời gian của lộ trình “{roadmap.title}”.</Text>
        </View>
      </View>
    </Card> : null}

    {!loading && !failed && roadmap && inRange && day ? <>
      {!slots.length ? <Card>
        <View style={styles.emptyRow}>
          <Ionicons name="moon-outline" size={22} color={colors.textTertiary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.emptyTitle}>{emptyLabel}</Text>
            <Text style={styles.emptyText}>Ngày nghỉ trong lộ trình “{roadmap.title}”. Đi bộ nhẹ hoặc giãn cơ nhé.</Text>
          </View>
        </View>
      </Card> : null}

      {/* Bữa ăn: hôm nay chỉ bữa gần nhất (trước/sau), ngày khác liệt kê đủ. */}
      {!timeline.length && nearest ? <Card>
        <View style={styles.mealRow}>
          <View style={styles.mealIcon}><Ionicons name="restaurant-outline" size={17} color={colors.success} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.mealKicker}>{nearest.relation === 'upcoming' ? 'BỮA ĂN TIẾP THEO' : 'BỮA ĂN GẦN NHẤT'}</Text>
            <Text style={styles.mealName} numberOfLines={1}>{nearest.meal.sessionName}</Text>
            <Text style={styles.mealMeta} numberOfLines={1}>{nearest.meal.startTime ?? 'Cả ngày'}</Text>
          </View>
          <View style={[styles.mealBadge, { backgroundColor: nearest.relation === 'upcoming' ? colors.successSoft : colors.secondarySoft }]}>
            <Text style={[styles.mealBadgeText, { color: nearest.relation === 'upcoming' ? colors.success : colors.textSecondary }]}>
              {nearest.relation === 'upcoming' ? 'Sắp tới' : 'Đã qua'}
            </Text>
          </View>
        </View>
      </Card> : null}

      {/* Một danh sách duy nhất: buổi tập (có nút thực hiện) xen kẽ bữa ăn đúng theo giờ. */}
      {timeline.length ? <>
        <SectionHeader title="Lịch trong ngày" subtitle={dayStatus} />
        <Card style={{ gap: 8 }}>
        {timeline.map((item, index) => item.kind === 'meal'
          ? <MealPlanCard
            key={`meal-${index}`}
            meal={item.meal}
            canSelect={roadmap.status === 'ACTIVE'}
            selectingOption={selectMeal.isPending ? selectMeal.variables?.option ?? null : null}
            onSelect={(option) => item.meal.date && selectMeal.mutate({ date: item.meal.date, meal: item.meal.sessionName, option })}
            fallbackDate={selectedDate}
          />
          : <View
            key={`slot-${item.slot.id}`}
            onLayout={(event) => { itemOffsets.current.set(`slot-${item.slot.id}`, event.nativeEvent.layout.y); }}
          >
            <SlotActionList
              roadmapId={roadmap.id}
              active={roadmap.status === 'ACTIVE'}
              slots={[item.slot]}
              onChanged={refresh}
              actionLabel="Thực hiện"
              actFromDate={today}
              expandSlotId={expandSlotId}
              sessionDetail={detailForSlot(item.slot)}
            />
          </View>)}
        </Card>
      </> : null}

      <Pressable
        onPress={() => setAiOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Mở trợ lý tập luyện AI"
        style={({ pressed }) => [styles.aiButton, pressed && { opacity: 0.8 }]}
      >
        <View style={styles.aiIcon}><Ionicons name="sparkles" size={16} color={colors.aiAccent} /></View>
        <Text style={styles.aiTitle}>Trợ lý AI</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.aiAccent} />
      </Pressable>

      {day.safetyNotes.length ? <Card>
        <Text style={styles.notesTitle}>Lưu ý an toàn</Text>
        {day.safetyNotes.map((note, index) => <View key={index} style={styles.noteRow}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.warning} />
          <Text style={styles.noteText}>{note}</Text>
        </View>)}
      </Card> : null}

      <WorkoutAiChatModal visible={aiOpen} onClose={() => setAiOpen(false)} context={aiContext} />
    </> : null}
  </Screen>;
}

const styles = {
  settingsButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  daySwitch: { flexDirection: 'row', alignItems: 'center', gap: 8 } as const,
  dayArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  dayPill: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const,
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary } as const,
  dayPillText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  dayPillDate: { color: colors.textSecondary, fontSize: 10, marginTop: 1 } as const,
  dayPillTextActive: { color: colors.textInverse } as const,
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  headerIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: colors.primarySoft } as const,
  headerTitle: { ...typography.heading3, color: colors.textPrimary } as const,
  headerMeta: { marginTop: 2, ...typography.caption, color: colors.textSecondary } as const,
  percentText: { color: colors.primary, fontSize: 22, fontWeight: '800' } as const,
  headerHint: { marginTop: 6, ...typography.micro, color: colors.textTertiary } as const,
  emptyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 } as const,
  emptyTitle: { ...typography.label, color: colors.textPrimary } as const,
  emptyText: { marginTop: 3, ...typography.caption, color: colors.textSecondary, lineHeight: 18 } as const,
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 10 } as const,
  mealIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: colors.successSoft } as const,
  mealKicker: { color: colors.success, fontSize: 9, fontWeight: '800', letterSpacing: 0.5 } as const,
  mealName: { marginTop: 2, color: colors.textPrimary, fontSize: 13, fontWeight: '800' } as const,
  mealMeta: { marginTop: 2, color: colors.textSecondary, fontSize: 10 } as const,
  mealBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill } as const,
  mealBadgeText: { fontSize: 9, fontWeight: '800' } as const,
  aiButton: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, backgroundColor: colors.aiAccentSoft, borderWidth: 1, borderColor: colors.aiAccent + '33' } as const,
  aiIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 17, backgroundColor: colors.surface } as const,
  aiTitle: { flex: 1, ...typography.label, color: colors.textPrimary } as const,
  notesTitle: { ...typography.label, color: colors.textPrimary, marginBottom: 8 } as const,
  noteRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 6 } as const,
  noteText: { flex: 1, color: colors.textSecondary, fontSize: 11, lineHeight: 16 } as const,
};
