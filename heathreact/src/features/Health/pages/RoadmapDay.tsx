import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SectionHeader from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { coachService, type RoadmapDay, type RoadmapRecord } from '@/api/services/coach.service';
import { useDaySessions, useRoadmapDays } from '@/features/Health/hooks/useRoadmapDays';
import RoadmapDaySchedule from '@/features/Health/components/RoadmapDaySchedule';
import SlotActionList from '@/features/Health/components/SlotActionList';
import { weekdays } from '@/features/Health/components/roadmapWizard.utils';
import { colors, radius, spacing, typography } from '@/theme/tokens';

/** Tên thứ tiếng Việt của một ngày ISO (yyyy-mm-dd). */
function weekdayLabel(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  const dow = new Date(year, month - 1, day).getDay() || 7; // 1 = Thứ 2 … 7 = Chủ nhật
  return weekdays[dow - 1] ?? '';
}

/**
 * Chi tiết một ngày trong lộ trình (mở khi bấm vào lịch tháng):
 * - Các buổi thật của ngày đó kèm nút Bắt đầu / Hoàn thành / Bỏ qua.
 * - Danh sách bài tập chi tiết của buổi (hiệp, lần lặp, nghỉ, hướng dẫn, lưu ý an toàn).
 */
export default function RoadmapDayPage() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const roadmapId = Number(id);
  const dateIso = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const queryClient = useQueryClient();

  const roadmapQuery = useQuery({
    queryKey: ['roadmap', 'detail', roadmapId],
    queryFn: () => coachService.getRoadmap(roadmapId),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const dayQuery = useQuery({
    queryKey: ['roadmap', 'schedule', roadmapId, 'day', dateIso],
    queryFn: () => coachService.scheduleDay(roadmapId, dateIso!),
    enabled: Boolean(dateIso) && Number.isFinite(roadmapId) && roadmapId > 0,
  });
  const detailsQuery = useRoadmapDays(roadmapId);

  const record = roadmapQuery.data as RoadmapRecord | undefined;
  const day = dayQuery.data as RoadmapDay | undefined;

  // Lịch AI của đúng ngày này (theo thứ trong tuần), để hiện bài tập chi tiết.
  const dayOfWeek = dateIso ? ((new Date(Number(dateIso.slice(0, 4)), Number(dateIso.slice(5, 7)) - 1, Number(dateIso.slice(8, 10))).getDay() || 7)) : null;
  const sessions = useDaySessions(detailsQuery.data, dayOfWeek, dateIso);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'schedule', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'progress', roadmapId] });
    void queryClient.invalidateQueries({ queryKey: ['roadmap', 'active'] });
  };

  const title = dateIso ? `${weekdayLabel(dateIso)} · ${dateIso.split('-').reverse().join('/')}` : 'Chi tiết ngày';
  // Mục tiêu tổng thể trong ngày: cộng mục tiêu định lượng của các buổi (km, bước, phút).
  const dayTarget = (day?.slots ?? []).reduce((total, slot) => {
    if (!slot.targetJson) return total;
    try {
      const target = JSON.parse(slot.targetJson) as { distanceKm?: number | null; steps?: number | null; durationMinutes?: number | null };
      return { distanceKm: total.distanceKm + (target.distanceKm ?? 0), steps: total.steps + (target.steps ?? 0), durationMinutes: total.durationMinutes + (target.durationMinutes ?? 0) };
    } catch { return total; }
  }, { distanceKm: 0, steps: 0, durationMinutes: 0 });
  const dayTargetChips = [
    dayTarget.distanceKm > 0 ? `${dayTarget.distanceKm.toFixed(1)} km` : null,
    dayTarget.steps > 0 ? `${dayTarget.steps.toLocaleString('vi-VN')} bước` : null,
    dayTarget.durationMinutes > 0 ? `${dayTarget.durationMinutes} phút` : null,
  ].filter((item): item is string => Boolean(item));

  return <Screen title={title} subtitle="Buổi tập và bài tập của ngày này" showBack>
    {roadmapQuery.isPending || dayQuery.isPending ? <LoadingState label="Đang tải lịch của ngày..." /> : null}
    {roadmapQuery.isError || dayQuery.isError ? <ErrorState message="Không tải được lịch của ngày này." onRetry={() => { void roadmapQuery.refetch(); void dayQuery.refetch(); }} /> : null}

    {day ? <>
      <Card>
        <View style={styles.summaryRow}>
          <View style={styles.summaryIcon}><Ionicons name="calendar-outline" size={20} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.summaryTitle}>{day.slots.length} buổi · {day.expectedMinutes} phút</Text>
            <Text style={styles.summaryMeta}>{day.completedSlots}/{day.totalSlots} buổi hoàn thành{day.weeklyFocus ? ` · ${day.weeklyFocus}` : ''}</Text>
          </View>
        </View>
        {day.safetyNotes.length ? <View style={styles.notesBox}>
          {day.safetyNotes.map((note, index) => <View key={index} style={styles.noteRow}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.warning} />
            <Text style={styles.noteText}>{note}</Text>
          </View>)}
        </View> : null}
        {dayTargetChips.length ? <View style={styles.targetRow}>
          <Ionicons name="flag-outline" size={12} color={colors.primary} />
          <Text style={styles.targetLabel}>Mục tiêu hôm nay:</Text>
          {dayTargetChips.map((chip) => <View key={chip} style={styles.targetChip}><Text style={styles.targetChipText}>{chip}</Text></View>)}
        </View> : null}
      </Card>

      <SectionHeader title="Buổi tập" subtitle="Bắt đầu, hoàn thành hoặc bỏ qua từng buổi" />
      {day.slots.length
        ? <SlotActionList roadmapId={roadmapId} active={record?.status === 'ACTIVE'} slots={day.slots} onChanged={refresh} />
        : <Card><Text style={styles.emptyText}>Ngày này là ngày nghỉ, không có buổi tập nào.</Text></Card>}
    </> : null}

    {sessions.length ? <>
      <SectionHeader title="Bài tập chi tiết" subtitle="Nội dung AI đã lên cho ngày này" />
      <RoadmapDaySchedule days={sessions} pendingDoctor={false} readOnly />
    </> : null}
  </Screen>;
}

const styles = {
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 } as const,
  summaryIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.primarySoft } as const,
  summaryTitle: { ...typography.heading3, color: colors.textPrimary } as const,
  summaryMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 3, lineHeight: 18 } as const,
  notesBox: { marginTop: spacing.md, gap: 7, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningSoft } as const,
  targetRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginTop: spacing.md } as const,
  targetLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' } as const,
  targetChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.primarySoft } as const,
  targetChipText: { color: colors.primary, fontSize: 10, fontWeight: '800' } as const,
  noteRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' } as const,
  noteText: { flex: 1, color: '#8B8189', fontSize: 11, lineHeight: 16 } as const,
  emptyText: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 } as const,
};
