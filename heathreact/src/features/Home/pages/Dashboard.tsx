import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/ui/Pressable';
import AppSidebar from '@/components/ui/AppSidebar';
import AppTabBar from '@/components/ui/AppTabBar';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import CircularProgress from '@/components/ui/CircularProgress';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { coachService, type ActiveRoadmap, type RoadmapProgress } from '@/api/services/coach.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import { healthTrackingService, type DailyCheckinSummary, type WeightLog } from '@/api/services/health-tracking.service';
import { nutritionService, type MealLogEntry } from '@/api/services/nutrition.service';
import { profileService } from '@/api/services/profile.service';
import { progressService, type ProgressSummaryResponse } from '@/api/services/progress.service';
import { useUserStore } from '@/stores/user';
import NotificationBell from '@/components/ui/NotificationBell';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';
import { isOpenReview } from '@/utils/doctorReview';
import {
  bmiLabel,
  bmiOf,
  computeHealthScore,
  dailyCalorieTarget,
  healthScoreLabel,
  summarizeMeals,
} from '../utils/healthMetrics';

function localDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

const MEAL_SLOTS = [
  { type: 'BREAKFAST' as const, label: 'Buổi sáng', icon: 'sunny-outline' as const },
  { type: 'LUNCH' as const, label: 'Buổi trưa', icon: 'partly-sunny-outline' as const },
  { type: 'DINNER' as const, label: 'Buổi tối', icon: 'moon-outline' as const },
];

/**
 * Trang chủ: gọn, ưu tiên hôm nay.
 * Thứ tự: sức khỏe hôm nay → việc cần làm hôm nay → bữa ăn → lộ trình → thao tác nhanh → 30 ngày.
 */
export default function DashboardPage() {
  const insets = useSafeAreaInsets();
  const username = useUserStore((state) => state.username);
  const [refreshing, setRefreshing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { data: summary } = useQuery<ProgressSummaryResponse>({
    queryKey: ['progress', 'summary'],
    queryFn: progressService.summary,
  });
  const { data: profile } = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine });
  const { data: activeRoadmap } = useQuery<ActiveRoadmap | null>({
    queryKey: ['roadmap', 'active'],
    queryFn: () => coachService.activeWithFallback(),
  });
  const { data: roadmapProgress } = useQuery<RoadmapProgress | null>({
    queryKey: ['roadmap', 'progress', activeRoadmap?.id],
    queryFn: async () => {
      if (!activeRoadmap) return null;
      try {
        return await coachService.progress(activeRoadmap.id);
      } catch {
        return null;
      }
    },
    enabled: Boolean(activeRoadmap),
  });
  const { data: checkinSummary } = useQuery<DailyCheckinSummary | null>({
    queryKey: ['checkin', 'summary', '30d'],
    queryFn: async () => {
      try {
        return await healthTrackingService.checkinSummary(localDate(-29), localDate());
      } catch {
        return null;
      }
    },
  });
  const { data: weights } = useQuery<WeightLog[]>({
    queryKey: ['weights', 'me'],
    queryFn: async () => {
      try {
        return await healthTrackingService.weights();
      } catch {
        return [];
      }
    },
  });
  const { data: meals } = useQuery<MealLogEntry[]>({
    queryKey: ['meals', 'today'],
    queryFn: async () => {
      try {
        return await nutritionService.listMine(localDate());
      } catch {
        return [];
      }
    },
  });
  const { data: doctorRequests } = useQuery({
    queryKey: ['doctor-requests', 'me'],
    queryFn: async () => {
      try {
        return await doctorRequestService.mine();
      } catch {
        return [];
      }
    },
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        progressService.summary(),
        profileService.getMine(),
        coachService.activeWithFallback(),
        healthTrackingService.checkinSummary(localDate(-29), localDate()),
        healthTrackingService.weights(),
        nutritionService.listMine(localDate()),
      ]);
    } catch {
      // Bo qua loi mang, giu nguyen du lieu cu de hien thi.
    } finally {
      setRefreshing(false);
    }
  }, []);

  const bmi = bmiOf(profile?.heightCm ?? null, profile?.weightKg ?? null);
  const macros = useMemo(() => summarizeMeals(meals ?? []), [meals]);
  const calorieTarget = useMemo(() => dailyCalorieTarget(profile ?? null), [profile]);
  const healthScore = useMemo(() => computeHealthScore({
    checkin: checkinSummary ?? null,
    roadmapPercent: roadmapProgress?.progressPercent ?? null,
    mealsLogged: macros.loggedMeals,
    workoutSessions: summary?.workoutSessions ?? 0,
  }), [checkinSummary, roadmapProgress, macros.loggedMeals, summary?.workoutSessions]);

  const caloriesConsumed = Math.round(macros.calories);
  const caloriesRemaining = calorieTarget ? Math.max(0, calorieTarget - caloriesConsumed) : null;
  const caloriePercent = calorieTarget ? Math.min(100, (caloriesConsumed / calorieTarget) * 100) : 0;

  // Dùng chung danh sách trạng thái đang mở với màn Lộ trình.
  const pendingDoctor = useMemo(
    () => (doctorRequests ?? []).filter((item) => isOpenReview(item.status)).length,
    [doctorRequests],
  );

  const displayName = username?.split('@')[0]?.split(/[._]/)[0] || 'bạn';
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, []);

  const quickActions = [
    { label: 'Check-in', icon: 'journal-outline' as const, tint: colors.primary, onPress: () => router.push('/(user)/daily-check-in') },
    { label: 'Cân nặng', icon: 'scale-outline' as const, tint: colors.success, onPress: () => router.push('/(user)/progress') },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.primary} colors={[colors.primary]} />}
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 110 }]}
      >
        {/* Header gọn */}
        <View style={styles.header}>
          <Pressable
            onPress={() => setSidebarOpen(true)}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở menu module"
          >
            <Ionicons name="menu-outline" size={21} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={styles.greeting}>{greeting}, {displayName}</Text>
            <Text style={styles.dateLine}>
              {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </Text>
          </View>
          <NotificationBell tint={colors.textPrimary} testID="dashboard-notification-bell" />
          <Pressable
            onPress={() => router.push('/(user)/profile')}
            style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở hồ sơ"
          >
            <Ionicons name="person" size={17} color={colors.textInverse} />
          </Pressable>
        </View>

        {/* Hôm nay: điểm sức khỏe + calo */}
        <SoftCard tone="primary" style={styles.scoreCard} padded={false}>
          <View style={styles.scoreRow}>
            <CircularProgress
              value={healthScore}
              size={92}
              thickness={9}
              trackColor="rgba(255,255,255,0.22)"
              gradient={{ from: '#FFFFFF', to: '#F7DCE9' }}
              style={styles.scoreRing}
            >
              <Text style={styles.scoreValue}>{healthScore}</Text>
              <Text style={styles.scoreUnit}>Điểm</Text>
            </CircularProgress>
            <View style={styles.scoreCopy}>
              <Text style={styles.scoreEyebrow}>SỨC KHỎE HÔM NAY</Text>
              <Text style={styles.scoreLabel}>{healthScoreLabel(healthScore)}</Text>
              <Text style={styles.scoreHint} numberOfLines={2}>
                {calorieTarget
                  ? `${caloriesConsumed} / ${calorieTarget} kcal · còn ${caloriesRemaining} kcal`
                  : 'Cập nhật hồ sơ để tính mục tiêu calo.'}
              </Text>
            </View>
          </View>
          {calorieTarget ? (
            <ProgressBar value={caloriePercent} height={6} color="#FFFFFF" trackColor="rgba(255,255,255,0.22)" />
          ) : null}
        </SoftCard>

        {/* Việc hôm nay: lịch tập */}
        <SectionHeader title="Hôm nay" subtitle={activeRoadmap ? activeRoadmap.title : 'Chưa có lộ trình'} />
        <Card style={styles.todayCard}>
          <Pressable
            onPress={() => router.push('/(user)/roadmap-today')}
            style={({ pressed }) => [styles.todayRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở lịch tập hôm nay"
          >
            <View style={[styles.todayIcon, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="flash-outline" size={17} color={colors.primary} />
            </View>
            <View style={styles.todayCopy}>
              <Text style={styles.todayTitle}>Lịch tập hôm nay</Text>
              <Text style={styles.todayMeta} numberOfLines={1}>
                {activeRoadmap
                  ? roadmapProgress
                    ? `${roadmapProgress.completed}/${roadmapProgress.totalSlots} buổi · ${roadmapProgress.progressPercent}% lộ trình`
                    : 'Xem buổi tập và bữa ăn theo giờ'
                  : 'Tạo lộ trình để có lịch tập'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </Pressable>

          {activeRoadmap && roadmapProgress ? (
            <View style={styles.progressBlock}>
              <ProgressBar value={roadmapProgress.progressPercent} height={7} />
              <View style={styles.miniGrid}>
                <MiniStat label="Tổng buổi" value={String(roadmapProgress.totalSlots)} />
                <MiniStat label="Xong" value={String(roadmapProgress.completed)} />
                <MiniStat label="Sắp tới" value={String(roadmapProgress.upcoming)} />
                <MiniStat label="Bỏ qua" value={String(roadmapProgress.skipped)} />
              </View>
            </View>
          ) : null}
        </Card>

        {/* Menu dinh dưỡng hôm nay: cùng kiểu thẻ với lịch tập */}
        <SectionHeader title="Menu dinh dưỡng hôm nay" subtitle={`${macros.loggedMeals} bữa đã ghi nhận`} />
        <Card style={styles.todayCard}>
          <Pressable
            onPress={() => router.push('/(user)/nutrition-today')}
            style={({ pressed }) => [styles.todayRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở menu dinh dưỡng hôm nay"
          >
            <View style={[styles.todayIcon, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="nutrition-outline" size={17} color={colors.success} />
            </View>
            <View style={styles.todayCopy}>
              <Text style={styles.todayTitle}>Menu dinh dưỡng hôm nay</Text>
              <Text style={styles.todayMeta} numberOfLines={1}>
                {calorieTarget
                  ? `${caloriesConsumed} / ${calorieTarget} kcal · còn ${caloriesRemaining} kcal`
                  : `${macros.loggedMeals} bữa đã ghi nhận`}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.success} />
          </Pressable>

          <View style={styles.progressBlock}>
            <ProgressBar value={caloriePercent} height={7} color={colors.success} />
            <View style={styles.miniGrid}>
              <MiniStat label="Mục tiêu" value={calorieTarget ? String(calorieTarget) : '--'} />
              <MiniStat label="Đã nạp" value={String(caloriesConsumed)} />
              <MiniStat label="Còn lại" value={caloriesRemaining != null ? String(caloriesRemaining) : '--'} />
              <MiniStat label="Bữa" value={`${macros.loggedMeals}/3`} />
            </View>
          </View>

          <View style={styles.mealList}>
            {MEAL_SLOTS.map((slot, index) => {
              const entry = (meals ?? []).find((item) => item.mealType === slot.type);
              return <MealRow key={slot.type} slot={slot} entry={entry} first={index === 0} />;
            })}
          </View>
        </Card>

        {/* Duyệt bác sĩ: chỉ hiện khi có việc */}
        {pendingDoctor > 0 ? <Pressable
          onPress={() => router.push('/(user)/roadmap')}
          style={({ pressed }) => [styles.notice, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Xem yêu cầu duyệt của bác sĩ"
        >
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.warning} />
          <Text style={styles.noticeText}>{pendingDoctor} yêu cầu đang chờ bác sĩ duyệt</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.warning} />
        </Pressable> : null}

        {/* Thao tác nhanh */}
        <SectionHeader title="Thao tác nhanh" />
        <View style={styles.actionGrid}>
          {quickActions.map((action) => (
            <Pressable key={action.label} onPress={action.onPress} style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={action.label}>
              <View style={[styles.actionIcon, { backgroundColor: `${action.tint}18` }]}>
                <Ionicons name={action.icon} size={18} color={action.tint} />
              </View>
              <Text style={styles.actionLabel} numberOfLines={1}>{action.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Gợi ý AI */}
        <SectionHeader title="Gợi ý từ AI" />
        <SoftCard tone="ai" style={styles.aiCard}>
          <View style={styles.aiHeader}>
            <View style={styles.aiIcon}>
              <Ionicons name="sparkles" size={17} color={colors.aiAccent} />
            </View>
            <Text style={styles.aiTitle}>Trợ lý sức khỏe</Text>
          </View>
          <Text style={styles.aiBody} numberOfLines={3}>
            {buildRecommendation({ checkinSummary, roadmapProgress, macros: macros.loggedMeals, bmi })}
          </Text>
          <Pressable onPress={() => router.push('/(user)/coach')} style={({ pressed }) => [styles.aiButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Xem đề xuất của trợ lý">
            <Text style={styles.aiButtonText}>Xem đề xuất</Text>
            <Ionicons name="arrow-forward" size={15} color={colors.aiAccent} />
          </Pressable>
        </SoftCard>

        {/* 30 ngày qua: gọn một thẻ */}
        <SectionHeader title="30 ngày qua" />
        <Card>
          <View style={styles.signalRow}>
            <MiniSignal label="Năng lượng" value={formatNumber(checkinSummary?.averageEnergyLevel, '/5')} />
            <MiniSignal label="Ngủ" value={formatNumber(checkinSummary?.averageSleepHours, 'h')} />
            <MiniSignal label="Mệt" value={formatNumber(checkinSummary?.averageFatigueLevel, '/5')} />
            <MiniSignal label="Cân" value={checkinSummary?.weightChangeKg == null ? '--' : `${checkinSummary.weightChangeKg > 0 ? '+' : ''}${checkinSummary.weightChangeKg}kg`} />
          </View>
          <WeightSparkline weights={weights ?? []} />
        </Card>

        {/* Chỉ số cơ thể */}
        <SectionHeader title="Chỉ số cơ thể" />
        <Card>
          <View style={styles.bodyGrid}>
            <BodyStat label="Quét tư thế" value={String(summary?.postureScans ?? 0)} unit="lần" onPress={() => router.push('/(user)/scan')} />
            <BodyStat label="Buổi tập" value={String(summary?.workoutSessions ?? 0)} unit="lần" onPress={() => router.push('/(user)/workout')} />
            <BodyStat label="Lộ trình" value={String(summary?.roadmapsCreated ?? 0)} unit="mục" onPress={() => router.push('/(user)/roadmap')} />
            <BodyStat label="BMI" value={bmi ? bmi.toFixed(1) : '--'} unit={bmi ? bmiLabel(bmi) : 'chưa có'} onPress={() => router.push('/(user)/health-record')} />
          </View>
        </Card>
      </ScrollView>

      <AppTabBar bottomInset={insets.bottom} activeTab="Dashboard" onSelectTab={(tab) => {
        const map = {
          Dashboard: '/(user)',
          Nutrition: '/(user)/nutrition-day',
          Coach: '/(user)/coach',
          Roadmap: '/(user)/roadmap',
          Profile: '/(user)/profile',
        } as const;
        router.replace(map[tab]);
      }} />
      <AppSidebar visible={sidebarOpen} onClose={() => setSidebarOpen(false)} activeRouteName="index" />
    </View>
  );
}

function buildRecommendation(input: {
  checkinSummary?: DailyCheckinSummary | null;
  roadmapProgress?: RoadmapProgress | null;
  macros: number;
  bmi: number | null;
}) {
  const { checkinSummary, roadmapProgress, macros, bmi } = input;
  if (!checkinSummary?.checkinCount && !roadmapProgress && !macros) {
    return 'Chưa có đủ dữ liệu để đưa ra gợi ý. Hãy bắt đầu bằng check-in sức khỏe hằng ngày và ghi nhận một bữa ăn.';
  }
  const tips: string[] = [];
  if (checkinSummary?.averageSleepHours != null && checkinSummary.averageSleepHours < 7) {
    tips.push(`Giấc ngủ trung bình của bạn chỉ ${Math.round(checkinSummary.averageSleepHours * 10) / 10}h. Hãy cố gắng ngủ sớm 30 phút mỗi tối.`);
  }
  if (checkinSummary?.averageFatigueLevel != null && checkinSummary.averageFatigueLevel >= 3.5) {
    tips.push('Mức mệt mỏi đang ở mức cao. Cân nhắc giảm cường độ tập trong tuần này.');
  }
  if (!macros) {
    tips.push('Bạn chưa ghi nhận bữa ăn hôm nay. Chụp ảnh bữa ăn để nhận ước tính dinh dưỡng chính xác.');
  }
  if (bmi != null && bmi >= 25) {
    tips.push(`Chỉ số BMI hiện tại là ${bmi.toFixed(1)}. Kết hợp kế hoạch ăn và lịch tập sẽ giúp cải thiện chỉ số này.`);
  }
  if (!tips.length) {
    tips.push('Các chỉ số đang ổn định. Hãy duy trì check-in hằng ngày và lịch tập để giữ tiến độ.');
  }
  return tips.slice(0, 2).join(' ');
}

function formatNumber(value: number | null | undefined, suffix: string) {
  if (value === null || value === undefined) return '--';
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}${suffix}`;
}

function MealRow({ slot, entry, first }: { slot: typeof MEAL_SLOTS[number]; entry?: MealLogEntry; first?: boolean }) {
  const estimate = entry?.analysis?.nutritionEstimate;
  const calories = estimate?.available
    ? Math.round(((estimate.caloriesMin ?? 0) + (estimate.caloriesMax ?? 0)) / 2)
    : null;
  return (
    <View style={[styles.mealRow, !first && styles.mealRowDivider]}>
      {entry?.photoUrl ? (
        <Image source={{ uri: entry.photoUrl }} accessibilityLabel={`Ảnh ${entry.dishName ?? slot.label}`} resizeMode="cover" style={styles.mealThumb} />
      ) : (
        <View style={styles.mealThumbEmpty}>
          <Ionicons name={slot.icon} size={20} color={colors.primary} />
        </View>
      )}
      <View style={styles.mealCopy}>
        <Text style={styles.mealLabel}>{slot.label}</Text>
        <Text style={styles.mealDish} numberOfLines={1}>
          {entry?.dishName ?? (entry ? 'Đã ghi nhận' : 'Chưa ghi nhận')}
        </Text>
      </View>
      {calories ? (
        <View style={styles.mealKcal}>
          <Text style={styles.mealKcalValue}>{calories}</Text>
          <Text style={styles.mealKcalUnit}>kcal</Text>
        </View>
      ) : (
        <Ionicons name="add-circle-outline" size={22} color={colors.textTertiary} />
      )}
    </View>
  );
}

function MiniSignal({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniSignal}>
      <Text style={styles.miniSignalValue}>{value}</Text>
      <Text style={styles.miniSignalLabel} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function BodyStat({ label, value, unit, onPress }: { label: string; value: string; unit: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.bodyStat, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={`${label}: ${value} ${unit}`}>
      <Text style={styles.bodyStatValue}>{value}</Text>
      <Text style={styles.bodyStatLabel}>{label}</Text>
      <Text style={styles.bodyStatUnit} numberOfLines={1}>{unit}</Text>
    </Pressable>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniStatValue}>{value}</Text>
      <Text style={styles.miniStatLabel}>{label}</Text>
    </View>
  );
}

function WeightSparkline({ weights }: { weights: WeightLog[] }) {
  const recent = weights.slice(-10);
  if (recent.length < 2) {
    return <Text style={styles.sparklineHint}>Cần thêm ít nhất 2 số đo cân nặng để vẽ xu hướng.</Text>;
  }
  const values = recent.map((entry) => entry.weightKg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const spread = Math.max(max - min, 0.5);
  return (
    <View>
      <View style={styles.sparkline} accessibilityRole="image" accessibilityLabel={`Biểu đồ cân nặng ${recent.length} lần đo gần nhất`}>
        {recent.map((entry) => (
          <View key={entry.id} style={styles.sparkColumn}>
            <View style={[styles.sparkBar, { height: 10 + ((entry.weightKg - min) / spread) * 34 }]} />
          </View>
        ))}
      </View>
      <View style={styles.sparkFooter}>
        <Text style={styles.sparkDate}>{recent[0].measuredOn}</Text>
        <Text style={styles.sparkDate}>{recent[recent.length - 1].measuredOn}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { paddingHorizontal: screenPadding, gap: spacing.md },
  pressed: { opacity: 0.75 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, zIndex: 20 },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  greeting: { ...typography.caption, color: colors.textSecondary },
  dateLine: { ...typography.label, color: colors.textPrimary, marginTop: 1 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadows.raised,
  },
  scoreCard: { padding: spacing.md, gap: spacing.sm },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  scoreRing: { flexShrink: 0 },
  scoreValue: { ...typography.heading1, color: colors.textInverse },
  scoreUnit: { ...typography.micro, color: 'rgba(255,255,255,0.75)', marginTop: -2 },
  scoreCopy: { flex: 1, minWidth: 0 },
  scoreEyebrow: { ...typography.overline, color: 'rgba(255,255,255,0.72)' },
  scoreLabel: { ...typography.heading3, color: colors.textInverse, marginTop: 3 },
  scoreHint: { ...typography.caption, color: 'rgba(255,255,255,0.82)', marginTop: 4, lineHeight: 16 },
  todayCard: { gap: spacing.sm },
  todayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  todayIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  todayCopy: { flex: 1, minWidth: 0 },
  todayTitle: { ...typography.label, color: colors.textPrimary },
  todayMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  progressBlock: { gap: spacing.sm, marginTop: 2 },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  miniStat: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', paddingVertical: 6, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  miniStatValue: { ...typography.heading3, color: colors.textPrimary },
  miniStatLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 1 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.warningSoft },
  noticeText: { flex: 1, ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  mealList: { gap: 0, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, paddingHorizontal: spacing.md },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  mealRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  mealThumb: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.secondarySoft },
  mealThumbEmpty: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  mealCopy: { flex: 1, minWidth: 0 },
  mealLabel: { ...typography.caption, color: colors.textSecondary },
  mealDish: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: 2 },
  mealKcal: { alignItems: 'flex-end' },
  mealKcalValue: { ...typography.heading3, color: colors.textPrimary },
  mealKcalUnit: { ...typography.micro, color: colors.textTertiary },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionCard: { flexGrow: 1, flexBasis: '22%', paddingVertical: spacing.md, paddingHorizontal: spacing.xs, alignItems: 'center', gap: 7, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
  actionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { ...typography.caption, color: colors.textPrimary, textAlign: 'center' },
  aiCard: { gap: spacing.sm },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aiIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  aiTitle: { ...typography.heading3, color: colors.textPrimary },
  aiBody: { ...typography.body, color: colors.textPrimary, lineHeight: 21 },
  aiButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 36, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surface },
  aiButtonText: { ...typography.label, color: colors.aiAccent, fontWeight: '700' },
  signalRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  miniSignal: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  miniSignalValue: { ...typography.label, color: colors.textPrimary },
  miniSignalLabel: { ...typography.micro, color: colors.textSecondary, marginTop: 1 },
  sparkline: { height: 44, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  sparkColumn: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  sparkBar: { width: '100%', borderRadius: 5, backgroundColor: colors.primary, opacity: 0.8 },
  sparkFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  sparkDate: { ...typography.micro, color: colors.textTertiary },
  sparklineHint: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
  bodyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bodyStat: { flexGrow: 1, flexBasis: '45%', padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, gap: 2 },
  bodyStatValue: { ...typography.heading1, color: colors.textPrimary },
  bodyStatLabel: { ...typography.label, color: colors.textPrimary },
  bodyStatUnit: { ...typography.caption, color: colors.textSecondary },
});
