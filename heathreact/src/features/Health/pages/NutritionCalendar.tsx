import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import AppButton from '@/components/ui/AppButton';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { ApiError } from '@/api/client';
import { notify } from '@/utils/notify';
import { DAY_STATUS_LABELS, nutritionRoadmapService, type CalendarDay, type DayStatus } from '@/api/services/nutrition-roadmap.service';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const CELL_TONE: Record<DayStatus, { bg: string; dot: string; text: string }> = {
  COMPLETED: { bg: colors.successSoft, dot: colors.success, text: colors.success },
  PARTIALLY_COMPLETED: { bg: colors.primarySoft, dot: colors.primary, text: colors.primary },
  IN_PROGRESS: { bg: colors.primarySoft, dot: colors.primary, text: colors.primary },
  SKIPPED: { bg: colors.warningSoft, dot: colors.warning, text: colors.warning },
  MISSED: { bg: colors.warningSoft, dot: colors.warning, text: colors.warning },
  UPCOMING: { bg: colors.surfaceRaised, dot: colors.borderStrong, text: colors.textSecondary },
};

function localDateIso() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

/** Lưới lịch tháng (mục 6.1): điều hướng tháng, nhãn bữa trong ngày, trạng thái màu, mở chi tiết ngày. */
export default function NutritionCalendarPage() {
  const params = useLocalSearchParams<{ roadmapId?: string }>();
  const roadmapId = Number(params.roadmapId);
  const now = new Date();
  const [cursor, setCursor] = useState({ month: now.getMonth() + 1, year: now.getFullYear() });
  const queryClient = useQueryClient();

  const calendarQuery = useQuery({
    queryKey: ['nutrition-roadmap', 'calendar', roadmapId, cursor.month, cursor.year],
    queryFn: () => nutritionRoadmapService.calendar(roadmapId, cursor.month, cursor.year),
    enabled: Number.isFinite(roadmapId) && roadmapId > 0,
  });

  const activateMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.activate(roadmapId),
    onSuccess: () => {
      notify.success('Đã xác nhận lộ trình. Lộ trình chuyển sang trạng thái hoạt động.');
      void queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap'] });
    },
    onError: (error) => notify.error('Không xác nhận được lộ trình', error instanceof ApiError ? error.message : undefined),
  });

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarDay>();
    (calendarQuery.data?.days ?? []).forEach((day) => map.set(day.date, day));
    return map;
  }, [calendarQuery.data]);

  // Lưới bắt đầu từ thứ Hai: offset = (thứ của ngày 1 + 6) % 7.
  const firstWeekday = (new Date(cursor.year, cursor.month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.year, cursor.month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = localDateIso();
  const shiftMonth = (delta: number) => {
    const next = new Date(cursor.year, cursor.month - 1 + delta, 1);
    setCursor({ month: next.getMonth() + 1, year: next.getFullYear() });
  };

  return (
    <Screen title={calendarQuery.data?.name ?? 'Lịch lộ trình'} subtitle="Lịch ăn theo tháng" showBack>
      {calendarQuery.isPending ? <LoadingState label="Đang tải lịch..." /> : null}
      {calendarQuery.isError ? <ErrorState message="Không tải được lịch lộ trình." onRetry={() => void calendarQuery.refetch()} /> : null}

      {calendarQuery.data ? (
        <>
          {calendarQuery.data.roadmapStatus === 'DRAFT' ? (
            <Card>
              <View style={styles.draftBox}>
                <View style={styles.draftHeader}>
                  <Ionicons name="alert-circle-outline" size={18} color={colors.warning} />
                  <Text style={styles.draftTitle}>Lộ trình đang là bản nháp</Text>
                </View>
                <Text style={styles.draftHint}>
                  Xác nhận lộ trình để chuyển sang trạng thái hoạt động. Sau khi xác nhận bạn mới có thể chọn món, hoàn thành hoặc bỏ qua bữa ăn.
                </Text>
                <AppButton
                  label="Xác nhận lộ trình"
                  icon="checkmark-circle-outline"
                  loading={activateMutation.isPending}
                  onPress={() => activateMutation.mutate()}
                />
              </View>
            </Card>
          ) : null}
          <Card>
            <View style={styles.monthHeader}>
              <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="Tháng trước" style={styles.monthButton}>
                <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.monthTitle}>Tháng {cursor.month}</Text>
                <Text style={styles.monthYear}>{cursor.year}</Text>
              </View>
              <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="Tháng sau" style={styles.monthButton}>
                <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
            <View style={styles.summaryRow}>
              <View style={styles.summaryPill}>
                <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
                <Text style={styles.summaryText}>{calendarQuery.data.completedDays}/{calendarQuery.data.totalDays} ngày hoàn thành</Text>
              </View>
            </View>

            <View style={styles.weekRow}>
              {WEEKDAYS.map((label) => <Text key={label} style={styles.weekday}>{label}</Text>)}
            </View>

            <View style={styles.grid}>
              {cells.map((dayNumber, index) => {
                if (dayNumber == null) return <View key={`empty-${index}`} style={styles.cell} />;
                const iso = `${cursor.year}-${String(cursor.month).padStart(2, '0')}-${String(dayNumber).padStart(2, '0')}`;
                const info = byDate.get(iso);
                const isToday = iso === today;
                const tone = info ? CELL_TONE[info.status] : null;
                return (
                  <Pressable
                    key={iso}
                    disabled={!info}
                    onPress={() => info && navigationService.navigate('NutritionDay', { roadmapId, date: iso })}
                    accessibilityRole="button"
                    accessibilityLabel={info ? `Ngày ${dayNumber}, ${DAY_STATUS_LABELS[info.status]}` : `Ngày ${dayNumber}`}
                    style={({ pressed }) => [
                      styles.cell,
                      tone && { backgroundColor: tone.bg },
                      isToday && styles.todayCell,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={[styles.dayNumber, tone && { color: tone.text }, isToday && !tone && styles.todayNumber]}>{dayNumber}</Text>
                    {info ? <View style={[styles.cellDot, { backgroundColor: tone?.dot }]} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </Card>

          <Card>
            <Text style={styles.legendTitle}>Chú thích</Text>
            <View style={styles.legendRow}>
              {(['COMPLETED', 'IN_PROGRESS', 'SKIPPED', 'MISSED', 'UPCOMING'] as DayStatus[]).map((status) => (
                <View key={status} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: CELL_TONE[status].dot }]} />
                  <Text style={styles.legendText}>{DAY_STATUS_LABELS[status]}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.legendHint}>Chạm vào ngày có lịch để xem chi tiết bữa ăn, chọn món và ghi nhận hoàn thành.</Text>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  monthTitle: { ...typography.heading3, color: colors.textPrimary },
  monthYear: { ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.sm },
  summaryPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.successSoft },
  summaryText: { ...typography.micro, color: colors.textPrimary, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginTop: spacing.lg, marginBottom: spacing.xs },
  weekday: { flex: 1, textAlign: 'center', ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    gap: 3,
  },
  todayCell: { borderWidth: 1.5, borderColor: colors.primary },
  dayNumber: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  todayNumber: { color: colors.primary, fontWeight: '800' },
  cellDot: { width: 5, height: 5, borderRadius: 3 },
  legendTitle: { ...typography.label, color: colors.textPrimary },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { ...typography.micro, color: colors.textSecondary },
  legendHint: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.sm, lineHeight: 14 },
  draftBox: { gap: spacing.sm },
  draftHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  draftTitle: { ...typography.label, color: colors.textPrimary },
  draftHint: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
});
