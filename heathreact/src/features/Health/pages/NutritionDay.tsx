import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import SectionHeader from '@/components/ui/SectionHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { navigationService } from '@/routes';
import { notify } from '@/utils/notify';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import NutritionMealSlot from '@/features/Health/components/nutrition-roadmap/NutritionMealSlot';
import { DAY_STATUS_LABELS, nutritionRoadmapService, type DayStatus } from '@/api/services/nutrition-roadmap.service';

const DAY_TONE: Record<DayStatus, 'success' | 'warning' | 'primary' | 'neutral'> = {
  COMPLETED: 'success',
  PARTIALLY_COMPLETED: 'primary',
  IN_PROGRESS: 'primary',
  SKIPPED: 'warning',
  MISSED: 'warning',
  UPCOMING: 'neutral',
};

const SKIP_REASONS = ['Không có thời gian', 'Không có nguyên liệu', 'Không muốn ăn món này', 'Không ăn đúng giờ'];

/** Chi tiết một ngày của lộ trình (UC-NR-06): 3 bữa, chọn món, hoàn thành/bỏ qua từng bữa hoặc cả ngày. */
export default function NutritionDayPage() {
  const params = useLocalSearchParams<{ roadmapId?: string; date?: string }>();
  const roadmapId = Number(params.roadmapId);
  const date = params.date ?? '';
  const queryClient = useQueryClient();
  const [showSkipDay, setShowSkipDay] = useState(false);
  const autoToday = !date && !roadmapId;

  const dayQuery = useQuery({
    queryKey: ['nutrition-roadmap', 'day', roadmapId, date],
    queryFn: () => nutritionRoadmapService.day(roadmapId, date),
    enabled: !autoToday && Number.isFinite(roadmapId) && roadmapId > 0 && Boolean(date),
  });

  const autoTodayQuery = useQuery({
    queryKey: ['nutrition-roadmap', 'today', 'active'],
    queryFn: nutritionRoadmapService.today,
    enabled: autoToday,
    retry: false,
  });

  const activeRoadmapId = autoToday ? Number(autoTodayQuery.data?.roadmapId ?? 0) : roadmapId;
  const resolvedDate = date || autoTodayQuery.data?.date || '';
  const activeDayQuery = autoToday ? autoTodayQuery : dayQuery;

  useEffect(() => {
    if (!autoToday || !resolvedDate) return;
    navigationService.replace('NutritionDay', { roadmapId: activeRoadmapId, date: resolvedDate });
  }, [autoToday, activeRoadmapId, resolvedDate]);

  const refresh = async () => {
    await activeDayQuery.refetch();
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'calendar'] });
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'today'] });
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'list'] });
  };

  const selectMutation = useMutation({
    mutationFn: ({ mealId, optionId }: { mealId: number; optionId: number }) => nutritionRoadmapService.selectMeal(mealId, optionId),
    onSuccess: () => { notify.success('Đã chọn món cho bữa ăn.'); void refresh(); },
    onError: (error) => notify.error('Không chọn được món', error instanceof ApiError ? error.message : undefined),
  });
  const completeMutation = useMutation({
    mutationFn: (mealId: number) => nutritionRoadmapService.completeMeal(mealId),
    onSuccess: () => { notify.success('Đã hoàn thành bữa ăn.'); void refresh(); },
    onError: (error) => notify.error('Không hoàn thành được bữa', error instanceof ApiError ? error.message : undefined),
  });
  const skipMealMutation = useMutation({
    mutationFn: (mealId: number) => nutritionRoadmapService.skipMeal(mealId),
    onSuccess: () => { notify.info('Đã bỏ qua bữa ăn.'); void refresh(); },
    onError: (error) => notify.error('Không bỏ qua được bữa', error instanceof ApiError ? error.message : undefined),
  });
  const skipDayMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.skipDay(roadmapId > 0 ? activeDayQuery.data!.id : 0),
    onSuccess: () => { notify.info('Đã bỏ qua cả ngày.'); setShowSkipDay(false); void refresh(); },
    onError: (error) => notify.error('Không bỏ qua được ngày', error instanceof ApiError ? error.message : undefined),
  });
  const activateMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.activate(roadmapId),
    onSuccess: () => { notify.success('Đã kích hoạt lộ trình. Bây giờ bạn có thể chọn món và hoàn thành bữa.'); void refresh(); },
    onError: (error) => notify.error('Không kích hoạt được lộ trình', error instanceof ApiError ? error.message : undefined),
  });

  const day = activeDayQuery.data;
  const busy = selectMutation.isPending || completeMutation.isPending || skipMealMutation.isPending || skipDayMutation.isPending;

  return (
    <Screen title="Chi tiết ngày ăn" subtitle={resolvedDate || 'Chọn ngày trên lịch'} showBack>
      {activeDayQuery.isPending ? <LoadingState label="Đang tải ngày ăn..." /> : null}
      {activeDayQuery.isError ? <ErrorState message="Không tải được chi tiết ngày ăn." onRetry={() => void activeDayQuery.refetch()} /> : null}

      {day ? (
        <>
          <Card>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.dayLabel}>NGÀY {day.dayIndex + 1}</Text>
                <Text style={styles.dayDate}>{new Date(`${day.date}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</Text>
              </View>
              <Badge label={DAY_STATUS_LABELS[day.status]} tone={DAY_TONE[day.status]} />
            </View>
            {day.focus ? <Text style={styles.focus}>{day.focus}</Text> : null}
            {day.weeklyFocus ? <Text style={styles.weeklyFocus}>{day.weeklyFocus}</Text> : null}
            {day.roadmapStatus === 'DRAFT' ? (
              <View style={styles.draftBox}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.draftTitle}>Lộ trình đang là bản nháp</Text>
                  <Text style={styles.draftHint}>Xác nhận lộ trình để chuyển sang trạng thái hoạt động trước khi chọn món hoặc hoàn thành bữa.</Text>
                </View>
                <AppButton label="Confirm" icon="checkmark" loading={activateMutation.isPending} onPress={() => activateMutation.mutate()} />
              </View>
            ) : null}
            {day.overrodeDay ? (
              <View style={styles.skippedDayBox}>
                <View style={styles.skippedDayHeader}>
                  <Ionicons name="close-circle" size={16} color={colors.warning} />
                  <Text style={styles.skippedDayTitle}>Ngày này đã được bỏ qua</Text>
                </View>
                <Text style={styles.skippedDayHint}>Bạn vẫn xem được nội dung và món đã chọn, nhưng không thể thực hiện thêm. Các bữa chưa hoàn thành được tính là không hoàn thành khi tổng kết cuối kỳ.</Text>
              </View>
            ) : null}
            {!day.editable && day.roadmapStatus !== 'DRAFT' && !day.overrodeDay ? (
              <Text style={styles.locked}>
                {day.status === 'MISSED'
                  ? 'Ngày này đã qua và chưa được xử lý: chỉ xem nội dung, được tính là bỏ lỡ khi tổng kết.'
                  : 'Ngày này đã qua hoặc chưa đến: chỉ xem nội dung, không thao tác được.'}
              </Text>
            ) : null}
            {day.status === 'PARTIALLY_COMPLETED' ? (
              <Text style={styles.locked}>Hoàn thành một phần: một số bữa đã xong, các bữa còn lại chưa hoàn thành.</Text>
            ) : null}
            {day.editable && day.status !== 'SKIPPED' && day.status !== 'COMPLETED' ? (
              <Pressable onPress={() => setShowSkipDay((value) => !value)} accessibilityRole="button" style={({ pressed }) => [styles.skipDayLink, pressed && { opacity: 0.7 }]}>
                <Ionicons name="close-circle-outline" size={15} color={colors.textSecondary} />
                <Text style={styles.skipDayText}>{showSkipDay ? 'Hủy' : 'Bỏ qua cả ngày'}</Text>
              </Pressable>
            ) : null}
            {showSkipDay ? (
              <View style={styles.skipDayBox}>
                <Text style={styles.skipDayHint}>Các bữa chưa hoàn thành sẽ được đánh dấu bỏ qua. Bữa đã hoàn thành vẫn giữ nguyên lịch sử.</Text>
                <AppButton label="Xác nhận bỏ qua ngày" variant="secondary" loading={skipDayMutation.isPending} onPress={() => skipDayMutation.mutate()} />
              </View>
            ) : null}
          </Card>

          <SectionHeader title="Ba bữa trong ngày" subtitle="Sáng · Trưa · Tối" />
          {day.meals.map((meal) => (
            <NutritionMealSlot
              key={meal.id}
              meal={meal}
              editable={day.editable}
              busy={busy}
              dayIndex={day.dayIndex + 1}
              date={day.date}
              onSelect={(optionId) => selectMutation.mutate({ mealId: meal.id, optionId })}
              onComplete={() => completeMutation.mutate(meal.id)}
              onSkip={() => skipMealMutation.mutate(meal.id)}
            />
          ))}

          <Card>
            <Text style={styles.reasonLabel}>Lý do bỏ qua thường gặp</Text>
            <View style={styles.reasonRow}>
              {SKIP_REASONS.map((reason) => (
                <View key={reason} style={styles.reasonChip}><Text style={styles.reasonChipText}>{reason}</Text></View>
              ))}
            </View>
            <Text style={styles.reasonHint}>Bỏ qua không được tính là hoàn thành bữa.</Text>
          </Card>
        </>
      ) : null}

      {!activeDayQuery.isPending && !activeDayQuery.isError && !day ? (
        <EmptyState message="Chưa có dữ liệu cho ngày này." icon="calendar-clear-outline" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dayLabel: { ...typography.overline, color: colors.primary },
  dayDate: { ...typography.heading3, color: colors.textPrimary, marginTop: 2 },
  focus: { ...typography.body, color: colors.textPrimary, lineHeight: 21, marginTop: spacing.sm },
  weeklyFocus: { ...typography.caption, color: colors.primary, lineHeight: 18, marginTop: spacing.xs },
  locked: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm, lineHeight: 18 },
  skippedDayBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.warningSoft, gap: 4 },
  skippedDayHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  skippedDayTitle: { ...typography.label, color: colors.textPrimary },
  skippedDayHint: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  draftBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.warningSoft },
  draftTitle: { ...typography.label, color: colors.textPrimary },
  draftHint: { ...typography.caption, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  skipDayLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md, alignSelf: 'flex-start' },
  skipDayText: { ...typography.caption, color: colors.textSecondary, fontWeight: '700' },
  skipDayBox: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.warningSoft, gap: spacing.sm },
  skipDayHint: { ...typography.caption, color: colors.textPrimary, lineHeight: 18 },
  reasonLabel: { ...typography.label, color: colors.textPrimary },
  reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  reasonChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  reasonChipText: { ...typography.micro, color: colors.textSecondary },
  reasonHint: { ...typography.micro, color: colors.textTertiary, marginTop: spacing.sm },
});
