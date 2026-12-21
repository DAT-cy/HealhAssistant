import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/StateViews';
import { ApiError } from '@/api/client';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import NutritionMealSlot from '@/features/Health/components/nutrition-roadmap/NutritionMealSlot';
import { DAY_STATUS_LABELS, MEAL_LABELS, nutritionRoadmapService, type DayStatus } from '@/api/services/nutrition-roadmap.service';
import { notify } from '@/utils/notify';

const DAY_TONE: Record<DayStatus, 'success' | 'warning' | 'primary' | 'neutral'> = {
  COMPLETED: 'success',
  PARTIALLY_COMPLETED: 'primary',
  IN_PROGRESS: 'primary',
  SKIPPED: 'warning',
  MISSED: 'warning',
  UPCOMING: 'neutral',
};

/** "Lộ trình ăn uống hôm nay" (mục 7.1): chỉ lịch ăn ngày hiện tại của roadmap ACTIVE. */
export default function NutritionTodayPage() {
  const params = useLocalSearchParams<{ roadmapId?: string }>();
  const queryClient = useQueryClient();
  const todayQuery = useQuery({ queryKey: ['nutrition-roadmap', 'today'], queryFn: nutritionRoadmapService.today, retry: false });
  const todayData = todayQuery.data;

  useEffect(() => {
    if (!todayData) return;
    navigationService.replace('NutritionDay', { roadmapId: params.roadmapId ? Number(params.roadmapId) : todayData.roadmapId, date: todayData.date });
  }, [todayData, params.roadmapId]);

  const refresh = async () => {
    await todayQuery.refetch();
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'list'] });
    await queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'calendar'] });
  };

  const selectMutation = useMutation({
    mutationFn: ({ mealId, optionId }: { mealId: number; optionId: number }) => nutritionRoadmapService.selectMeal(mealId, optionId),
    onSuccess: () => { notify.success('Đã chọn món.'); void refresh(); },
    onError: (error) => notify.error('Không chọn được món', error instanceof ApiError ? error.message : undefined),
  });
  const completeMutation = useMutation({
    mutationFn: (mealId: number) => nutritionRoadmapService.completeMeal(mealId),
    onSuccess: () => { notify.success('Đã hoàn thành bữa ăn.'); void refresh(); },
    onError: (error) => notify.error('Không hoàn thành được bữa', error instanceof ApiError ? error.message : undefined),
  });
  const skipMutation = useMutation({
    mutationFn: (mealId: number) => nutritionRoadmapService.skipMeal(mealId),
    onSuccess: () => { notify.info('Đã bỏ qua bữa ăn.'); void refresh(); },
    onError: (error) => notify.error('Không bỏ qua được bữa', error instanceof ApiError ? error.message : undefined),
  });

  const day = todayQuery.data;
  const busy = selectMutation.isPending || completeMutation.isPending || skipMutation.isPending;
  const noActiveRoadmap = todayQuery.isError && todayQuery.error instanceof ApiError && todayQuery.error.status === 404;
  const notInRange = todayQuery.isError && todayQuery.error instanceof ApiError && todayQuery.error.status === 400;

  // Tiến độ trong ngày + bữa sắp tới, cùng cách hiển thị với màn "Lịch tập hôm nay".
  const meals = day?.meals ?? [];
  const doneMeals = meals.filter((meal) => meal.status === 'COMPLETED').length;
  const skippedMeals = meals.filter((meal) => meal.status === 'SKIPPED').length;
  const percent = meals.length ? Math.round((doneMeals * 100) / meals.length) : 0;
  const nextMeal = meals.find((meal) => meal.status === 'PENDING' || meal.status === 'SELECTED');
  const nextMealLabel = nextMeal
    ? `${MEAL_LABELS[nextMeal.mealType]}${nextMeal.selectedName ? ` · ${nextMeal.selectedName}` : ''}`
    : meals.length ? 'Đã xong các bữa hôm nay' : 'Hôm nay chưa có bữa nào';

  const nextCard = day ? <Card>
    <View style={styles.nextRow}>
      <View style={styles.nextIcon}><Ionicons name="nutrition-outline" size={20} color={colors.success} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.nextTitle}>{nextMeal ? 'Tiếp theo' : 'Tiến độ hôm nay'}</Text>
        <Text style={styles.nextMeta} numberOfLines={1}>{nextMealLabel}</Text>
      </View>
      <Text style={styles.percentText}>{percent}%</Text>
    </View>
    <View style={{ marginTop: spacing.sm }}><ProgressBar value={percent} color={colors.success} /></View>
    <Text style={styles.nextHint}>{doneMeals}/{meals.length} bữa hoàn thành{skippedMeals ? ` · ${skippedMeals} bữa bỏ qua` : ''}</Text>
  </Card> : null;

  return (
    <Screen
      title="Ăn uống hôm nay"
      subtitle="Lịch ăn của lộ trình đang áp dụng"
      showBack
      compactHeader
      sticky={nextCard}
      activeTab="Nutrition"
    >
      {todayQuery.isPending ? <LoadingState label="Đang tải lịch ăn hôm nay..." /> : null}
      {todayQuery.isError && !noActiveRoadmap && !notInRange ? (
        <ErrorState message={todayQuery.error instanceof ApiError ? todayQuery.error.message : 'Không tải được lịch ăn hôm nay.'} onRetry={() => void todayQuery.refetch()} />
      ) : null}

      {noActiveRoadmap ? (
        <EmptyState
          message="Bạn chưa có lộ trình dinh dưỡng đang thực hiện. Hãy tạo và kích hoạt một lộ trình trước."
          actionLabel="Tạo lộ trình"
          onAction={() => navigationService.navigate('NutritionCreate')}
          icon="nutrition-outline"
        />
      ) : null}

      {notInRange ? (
        <EmptyState
          message="Hôm nay không nằm trong thời gian của lộ trình. Bạn vẫn xem được kế hoạch trong lịch."
          actionLabel="Mở lịch lộ trình"
          onAction={() => navigationService.navigate('NutritionRoadmaps')}
          icon="calendar-outline"
        />
      ) : null}

      {day ? (
        <>
          <Card>
            <View style={styles.headerRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.dayLabel}>NGÀY {day.dayIndex + 1} · HÔM NAY</Text>
                <Text style={styles.dayDate}>{new Date(`${day.date}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}</Text>
              </View>
              <Badge label={DAY_STATUS_LABELS[day.status]} tone={DAY_TONE[day.status]} />
            </View>
            {day.focus ? <Text style={styles.focus}>{day.focus}</Text> : null}
            <AppButton
              label="Mở lịch tổng"
              variant="secondary"
              icon="calendar-outline"
              onPress={() => navigationService.navigate('NutritionCalendar', { roadmapId: day.roadmapId })}
            />
            <View style={{ height: spacing.sm }} />
            <AppButton
              label="Đánh giá / Kết thúc sớm"
              variant="secondary"
              icon="flag-outline"
              onPress={() => navigationService.navigate('NutritionEvaluation', { roadmapId: day.roadmapId })}
            />
          </Card>

          <SectionHeader title="Lịch ăn trong ngày" subtitle="Chọn món rồi hoàn thành hoặc bỏ qua từng bữa" />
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
              onSkip={() => skipMutation.mutate(meal.id)}
            />
          ))}

          <Card>
            <View style={styles.tipRow}>
              <Ionicons name="bulb-outline" size={16} color={colors.primary} style={{ marginTop: 1 }} />
              <Text style={styles.tipText}>Món đề xuất chưa chọn không được tính là đã ăn. Hoàn thành bữa giúp AI đánh giá đúng mức độ thực hiện lộ trình.</Text>
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  dayLabel: { ...typography.overline, color: colors.primary },
  dayDate: { ...typography.heading3, color: colors.textPrimary, marginTop: 2 },
  focus: { ...typography.body, color: colors.textPrimary, lineHeight: 21, marginTop: spacing.sm, marginBottom: spacing.md },
  tipRow: { flexDirection: 'row', gap: 8 },
  tipText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nextIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, backgroundColor: colors.successSoft },
  nextTitle: { ...typography.heading3, color: colors.textPrimary },
  nextMeta: { marginTop: 2, ...typography.caption, color: colors.textSecondary },
  nextHint: { marginTop: 6, ...typography.micro, color: colors.textTertiary },
  percentText: { color: colors.success, fontSize: 22, fontWeight: '800' },
  spacer: { height: 0 },
  chip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
});
