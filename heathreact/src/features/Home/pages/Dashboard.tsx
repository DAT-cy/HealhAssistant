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
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import CircularProgress from '@/components/ui/CircularProgress';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { ApiError } from '@/api/client';
import { coachService, type ActiveRoadmap, type RoadmapProgress } from '@/api/services/coach.service';
import { dailyPlanService } from '@/api/services/daily-plan.service';
import { doctorRequestService } from '@/api/services/doctor-request.service';
import { healthTrackingService, type DailyCheckinSummary, type WeightLog } from '@/api/services/health-tracking.service';
import { nutritionService, type MealLogEntry } from '@/api/services/nutrition.service';
import { profileService } from '@/api/services/profile.service';
import { progressService, type ProgressSummaryResponse } from '@/api/services/progress.service';
import { useUserStore } from '@/stores/user';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';
import { userModules } from '../modules';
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
 * Man hinh trang chu - tong quan suc khoe.
 * Mobile-first, dung cho iPhone 12 (390pt) va iPhone 15 Pro Max (430pt).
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
  const { data: todayPlan } = useQuery({
    queryKey: ['daily-plan', 'today'],
    queryFn: dailyPlanService.today,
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

  const pendingDoctor = useMemo(
    () => (doctorRequests ?? []).filter((item) => ['PENDING', 'IN_REVIEW', 'NEED_INFO'].includes(String(item.status).toUpperCase())).length,
    [doctorRequests],
  );

  const displayName = username?.split('@')[0]?.split(/[._]/)[0] || 'bạn';
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Chào buổi sáng';
    if (hour < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
  }, []);

  const moduleStats = useMemo(() => {
    const total = userModules.reduce((sum, module) => sum + module.capabilities.length, 0);
    const done = userModules.reduce((sum, module) => sum + module.capabilities.filter((item) => item.status === 'done').length, 0);
    return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
  }, []);

  const quickActions = [
    { label: 'Check-in', icon: 'journal-outline' as const, tint: colors.primary, onPress: () => router.push('/(user)/daily-check-in') },
    { label: 'Kế hoạch', icon: 'calendar-outline' as const, tint: colors.aiAccent, onPress: () => router.push('/(user)/daily-plan') },
    { label: 'Cân nặng', icon: 'scale-outline' as const, tint: colors.success, onPress: () => router.push('/(user)/progress') },
    { label: 'Quét tư thế', icon: 'scan-outline' as const, tint: colors.info, onPress: () => router.push('/(user)/scan') },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={colors.primary} colors={[colors.primary]} />}
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 110 }]}
      >
        {/* Header */}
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
            <Text style={styles.greeting}>{greeting},</Text>
            <Text style={styles.headerName} numberOfLines={1}>{displayName}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/(user)/progress')}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Xem tiến độ"
          >
            <Ionicons name="notifications-outline" size={20} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/(user)/profile')}
            style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở hồ sơ"
          >
            <Ionicons name="person" size={18} color={colors.textInverse} />
          </Pressable>
        </View>
        <Text style={styles.dateLine}>
          {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </Text>

        {/* Daily health overview */}
        <SoftCard tone="primary" style={styles.scoreCard} padded={false}>
          <View style={styles.scoreRow}>
            <CircularProgress
              value={healthScore}
              size={124}
              thickness={11}
              trackColor="rgba(255,255,255,0.22)"
              gradient={{ from: '#FFFFFF', to: '#F7DCE9' }}
              style={styles.scoreRing}
            >
              <Text style={styles.scoreValue}>{healthScore}</Text>
              <Text style={styles.scoreUnit}>Điểm</Text>
            </CircularProgress>
            <View style={styles.scoreCopy}>
              <Text style={styles.scoreEyebrow}>SỨC KHỎE TỔNG THỂ</Text>
              <Text style={styles.scoreLabel}>{healthScoreLabel(healthScore)}</Text>
              <Text style={styles.scoreHint}>
                {checkinSummary?.checkinCount
                  ? `Dựa trên ${checkinSummary.checkinCount} lần check-in gần nhất.`
                  : 'Check-in hằng ngày để có điểm sức khỏe chính xác hơn.'}
              </Text>
            </View>
          </View>

          <View style={styles.calorieRow}>
            <CalorieStat label="Đã tiêu thụ" value={calorieTarget ? `${caloriesConsumed}` : '--'} unit="kcal" />
            <View style={styles.calorieDivider} />
            <CalorieStat label="Còn lại" value={caloriesRemaining != null ? `${caloriesRemaining}` : '--'} unit="kcal" />
            <View style={styles.calorieDivider} />
            <CalorieStat label="Mục tiêu" value={calorieTarget ? `${calorieTarget}` : '--'} unit="kcal" />
          </View>
          {calorieTarget ? (
            <ProgressBar value={caloriePercent} height={7} color="#FFFFFF" trackColor="rgba(255,255,255,0.22)" />
          ) : (
            <Text style={styles.calorieHint}>Cập nhật chiều cao, cân nặng và tuổi trong hồ sơ để tính mục tiêu calo.</Text>
          )}
        </SoftCard>

        {/* Nutrition summary */}
        <SectionHeader title="Dinh dưỡng hôm nay" subtitle={`${macros.loggedMeals} bữa đã ghi nhận`} />
        <Card>
          {macros.loggedMeals === 0 ? (
            <View style={styles.emptyBlock}>
              <View style={styles.emptyIcon}>
                <Ionicons name="restaurant-outline" size={22} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>Chưa có bữa ăn nào hôm nay</Text>
              <Text style={styles.emptyText}>Ghi nhật bữa ăn để xem calo, protein, carbohydrate và fat thực tế của bạn.</Text>
              <Pressable onPress={() => router.push('/(user)/nutrition')} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Mở nhật ký dinh dưỡng">
                <Text style={styles.smallButtonText}>Mở nhật ký dinh dưỡng</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.macroList}>
              <MacroRow label="Protein" value={macros.protein} unit="g" color={colors.primary} />
              <MacroRow label="Carbohydrate" value={macros.carbohydrates} unit="g" color={colors.aiAccent} />
              <MacroRow label="Fat" value={macros.fat} unit="g" color={colors.warning} />
            </View>
          )}
        </Card>

        {/* Today's meals */}
        <SectionHeader title="Bữa ăn hôm nay" />
        {MEAL_SLOTS.map((slot) => {
          const entry = (meals ?? []).find((item) => item.mealType === slot.type);
          return <MealRow key={slot.type} slot={slot} entry={entry} />;
        })}

        {/* AI recommendation */}
        <SectionHeader title="Gợi ý từ AI" />
        <SoftCard tone="ai" style={styles.aiCard}>
          <View style={styles.aiHeader}>
            <View style={styles.aiIcon}>
              <Ionicons name="sparkles" size={17} color={colors.aiAccent} />
            </View>
            <View style={styles.aiHeaderCopy}>
              <Text style={styles.aiTitle}>Trợ lý sức khỏe</Text>
              <Text style={styles.aiMeta}>Dựa trên dữ liệu bạn đã ghi nhận</Text>
            </View>
          </View>
          <Text style={styles.aiBody}>
            {buildRecommendation({ checkinSummary, roadmapProgress, macros: macros.loggedMeals, bmi })}
          </Text>
          <Pressable onPress={() => router.push('/(user)/coach')} style={({ pressed }) => [styles.aiButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Xem đề xuất của trợ lý">
            <Text style={styles.aiButtonText}>Xem đề xuất</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.aiAccent} />
          </Pressable>
        </SoftCard>

        {/* Daily activity */}
        <SectionHeader title="Hoạt động 30 ngày" />
        <Card>
          <View style={styles.signalGrid}>
            <SignalTile label="Năng lượng" value={formatNumber(checkinSummary?.averageEnergyLevel, '/5')} icon="flash-outline" tint={colors.warning} />
            <SignalTile label="Giấc ngủ" value={formatNumber(checkinSummary?.averageSleepHours, 'h')} icon="moon-outline" tint={colors.aiAccent} />
            <SignalTile label="Chất lượng ngủ" value={formatNumber(checkinSummary?.averageSleepQuality, '/5')} icon="bed-outline" tint={colors.info} />
            <SignalTile label="Mệt mỏi" value={formatNumber(checkinSummary?.averageFatigueLevel, '/5')} icon="battery-half-outline" tint={colors.error} />
          </View>
          <View style={styles.weightRow}>
            <View style={styles.weightCopy}>
              <Text style={styles.weightLabel}>Thay đổi cân nặng</Text>
              <Text style={styles.weightHint}>
                {checkinSummary?.firstWeightKg ?? '--'} kg → {checkinSummary?.latestWeightKg ?? '--'} kg
              </Text>
            </View>
            <Badge
              label={checkinSummary?.weightChangeKg == null
                ? '--'
                : `${checkinSummary.weightChangeKg > 0 ? '+' : ''}${checkinSummary.weightChangeKg} kg`}
              tone={(checkinSummary?.weightChangeKg ?? 0) > 0 ? 'warning' : 'success'}
            />
          </View>
          <WeightSparkline weights={weights ?? []} />
        </Card>

        {/* Body metrics */}
        <SectionHeader title="Chỉ số cơ thể" />
        <Card>
          <View style={styles.bodyGrid}>
            <BodyStat label="Quét tư thế" value={String(summary?.postureScans ?? 0)} unit="lần" onPress={() => router.push('/(user)/scan')} />
            <BodyStat label="Buổi tập" value={String(summary?.workoutSessions ?? 0)} unit="lần" onPress={() => router.push('/(user)/workout')} />
            <BodyStat label="Lộ trình" value={String(summary?.roadmapsCreated ?? 0)} unit="mục" onPress={() => router.push('/(user)/roadmap')} />
            <BodyStat label="BMI" value={bmi ? bmi.toFixed(1) : '--'} unit={bmi ? bmiLabel(bmi) : 'chưa có'} onPress={() => router.push('/(user)/health-record')} />
          </View>
        </Card>

        {/* Roadmap progress */}
        <SectionHeader title="Lộ trình đang theo dõi" />
        <Card>
          {activeRoadmap ? (
            <>
              <View style={styles.roadmapHeader}>
                <View style={styles.roadmapCopy}>
                  <Text style={styles.roadmapTitle} numberOfLines={2}>{activeRoadmap.title}</Text>
                  <Text style={styles.roadmapMeta}>{activeRoadmap.durationWeeks} tuần · bắt đầu {activeRoadmap.startDate}</Text>
                </View>
                <View style={styles.percentBadge}>
                  <Text style={styles.percentBadgeText}>{roadmapProgress?.progressPercent ?? 0}%</Text>
                </View>
              </View>
              <ProgressBar value={roadmapProgress?.progressPercent ?? 0} height={8} />
              <View style={styles.miniGrid}>
                <MiniStat label="Tổng buổi" value={String(roadmapProgress?.totalSlots ?? 0)} />
                <MiniStat label="Hoàn thành" value={String(roadmapProgress?.completed ?? 0)} />
                <MiniStat label="Sắp tới" value={String(roadmapProgress?.upcoming ?? 0)} />
                <MiniStat label="Bỏ qua" value={String(roadmapProgress?.skipped ?? 0)} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.roadmapTitle}>Chưa có lộ trình nào</Text>
              <Text style={styles.roadmapMeta}>Tạo lộ trình AI để bắt đầu theo dõi tiến độ tập luyện của bạn.</Text>
            </>
          )}
          <Pressable onPress={() => router.push('/(user)/roadmap')} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Mở lộ trình">
            <Text style={styles.smallButtonText}>{activeRoadmap ? 'Xem chi tiết lộ trình' : 'Tạo lộ trình ngay'}</Text>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} />
          </Pressable>
        </Card>

        {/* Today's plan */}
        <SectionHeader title="Kế hoạch hôm nay" />
        <Card>
          <View style={styles.roadmapHeader}>
            <View style={styles.roadmapCopy}>
              <Text style={styles.roadmapTitle} numberOfLines={2}>{todayPlan?.title ?? 'Chưa có kế hoạch cho hôm nay'}</Text>
              <Text style={styles.roadmapMeta}>{todayPlan?.duration ?? 'Tạo lộ trình để AI lên kế hoạch theo ngày cho bạn.'}</Text>
            </View>
            <Badge label={todayPlan?.completed ? 'Xong' : 'Đang lên'} tone={todayPlan?.completed ? 'success' : 'primary'} />
          </View>
          {todayPlan?.activities?.length ? (
            <View style={styles.activityList}>
              {todayPlan.activities.slice(0, 4).map((activity, index) => (
                <View key={`${activity}-${index}`} style={styles.activityRow}>
                  <View style={styles.activityDot} />
                  <Text style={styles.activityText} numberOfLines={2}>{activity}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <Pressable onPress={() => router.push('/(user)/daily-plan')} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Mở kế hoạch ngày">
            <Text style={styles.smallButtonText}>Mở kế hoạch ngày</Text>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} />
          </Pressable>
        </Card>

        {/* Doctor review */}
        <SectionHeader title="Duyệt của bác sĩ" />
        <Card>
          <View style={styles.weightRow}>
            <View style={styles.weightCopy}>
              <Text style={styles.weightLabel}>Yêu cầu đang chờ xử lý</Text>
              <Text style={styles.weightHint}>
                {pendingDoctor > 0 ? 'Bác sĩ sẽ phản hồi trong thời gian sớm nhất.' : 'Không có yêu cầu nào đang chờ.'}
              </Text>
            </View>
            <Badge label={String(pendingDoctor)} tone={pendingDoctor > 0 ? 'warning' : 'success'} />
          </View>
        </Card>

        {/* Quick actions */}
        <SectionHeader title="Hành động nhanh" />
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

        {/* Module coverage */}
        <SectionHeader title="Tình trạng lộ trình" subtitle={`${moduleStats.done}/${moduleStats.total} chức năng đã sẵn sàng`} />
        <Card>
          <ProgressBar value={moduleStats.percent} height={8} />
          <View style={styles.moduleList}>
            {userModules.map((module) => {
              const total = module.capabilities.length;
              const done = module.capabilities.filter((item) => item.status === 'done').length;
              return (
                <View key={module.key} style={styles.moduleRow}>
                  <Text style={styles.moduleGroup}>{module.label}</Text>
                  <Text style={styles.moduleCount}>{done}/{total}</Text>
                </View>
              );
            })}
            {userModules.flatMap((module) => module.sections).map((section) => (
              <View key={section.label} style={styles.moduleRow}>
                <Text style={styles.moduleGroupSub}>{section.label}</Text>
                <Text style={styles.moduleCount}>{section.items.length} màn</Text>
              </View>
            ))}
          </View>
        </Card>
      </ScrollView>

      <AppTabBar bottomInset={insets.bottom} activeTab="Dashboard" onSelectTab={(tab) => {
        const map = {
          Dashboard: '/(user)',
          Nutrition: '/(user)/nutrition',
          Beauty: '/(user)/beauty',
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
    tips.push('Các chỉ số đang ổn định. Hãy duy trì check-in hằng ngày và lịch tập để duy trì tiến độ.');
  }
  return tips.slice(0, 3).join(' ');
}

function formatNumber(value: number | null | undefined, suffix: string) {
  if (value === null || value === undefined) return '--';
  const rounded = Math.round(value * 10) / 10;
  return `${rounded}${suffix}`;
}

function CalorieStat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View style={styles.calorieStat}>
      <Text style={styles.calorieValue}>{value}</Text>
      <Text style={styles.calorieLabel}>{label}</Text>
      <Text style={styles.calorieUnit}>{unit}</Text>
    </View>
  );
}

function MacroRow({ label, value, unit, color }: { label: string; value: number; unit: string; color: string }) {
  const rounded = Math.round(value * 10) / 10;
  return (
    <View style={styles.macroRow}>
      <View style={styles.macroHeader}>
        <Text style={styles.macroLabel}>{label}</Text>
        <Text style={styles.macroValue}>{rounded}{unit}</Text>
      </View>
      <ProgressBar value={Math.min(100, (rounded / 150) * 100)} height={7} color={color} />
    </View>
  );
}

function MealRow({ slot, entry }: { slot: typeof MEAL_SLOTS[number]; entry?: MealLogEntry }) {
  const estimate = entry?.analysis?.nutritionEstimate;
  const calories = estimate?.available
    ? Math.round(((estimate.caloriesMin ?? 0) + (estimate.caloriesMax ?? 0)) / 2)
    : null;
  return (
    <Card style={styles.mealCard} padded={false}>
      <View style={styles.mealRow}>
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
    </Card>
  );
}

function SignalTile({ label, value, icon, tint }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; tint: string }) {
  return (
    <View style={styles.signalTile}>
      <View style={[styles.signalIcon, { backgroundColor: `${tint}18` }]}>
        <Ionicons name={icon} size={15} color={tint} />
      </View>
      <Text style={styles.signalValue}>{value}</Text>
      <Text style={styles.signalLabel} numberOfLines={1}>{label}</Text>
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
    return <Text style={styles.sparklineHint}>Cần thêm ít nhất 2 số đo cân nặng để vẽ biểu đồ xu hướng.</Text>;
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
            <View style={[styles.sparkBar, { height: 12 + ((entry.weightKg - min) / spread) * 42 }]} />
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
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  greeting: { ...typography.caption, color: colors.textSecondary },
  headerName: { ...typography.heading1, color: colors.textPrimary, marginTop: 1 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadows.raised,
  },
  dateLine: { ...typography.caption, color: colors.textTertiary, marginTop: -4 },
  scoreCard: { padding: spacing.lg, gap: spacing.md },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  scoreRing: { flexShrink: 0 },
  scoreValue: { ...typography.display, color: colors.textInverse },
  scoreUnit: { ...typography.caption, color: 'rgba(255,255,255,0.75)', marginTop: -2 },
  scoreCopy: { flex: 1, minWidth: 0 },
  scoreEyebrow: { ...typography.overline, color: 'rgba(255,255,255,0.72)' },
  scoreLabel: { ...typography.heading2, color: colors.textInverse, marginTop: 4 },
  scoreHint: { ...typography.caption, color: 'rgba(255,255,255,0.82)', marginTop: 6, lineHeight: 17 },
  calorieRow: { flexDirection: 'row', alignItems: 'center' },
  calorieStat: { flex: 1, alignItems: 'center' },
  calorieValue: { ...typography.heading1, color: colors.textInverse },
  calorieLabel: { ...typography.caption, color: 'rgba(255,255,255,0.82)', marginTop: 2 },
  calorieUnit: { ...typography.micro, color: 'rgba(255,255,255,0.6)' },
  calorieDivider: { width: 1, height: 30, backgroundColor: 'rgba(255,255,255,0.24)' },
  calorieHint: { ...typography.caption, color: 'rgba(255,255,255,0.8)' },
  macroList: { gap: spacing.md },
  macroRow: { gap: 6 },
  macroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  macroLabel: { ...typography.label, color: colors.textPrimary },
  macroValue: { ...typography.label, color: colors.textPrimary },
  emptyBlock: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  emptyIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  emptyTitle: { ...typography.heading3, color: colors.textPrimary, textAlign: 'center' },
  emptyText: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', lineHeight: 18 },
  mealCard: { padding: spacing.md },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mealThumb: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.secondarySoft },
  mealThumbEmpty: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  mealCopy: { flex: 1, minWidth: 0 },
  mealLabel: { ...typography.caption, color: colors.textSecondary },
  mealDish: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: 2 },
  mealKcal: { alignItems: 'flex-end' },
  mealKcalValue: { ...typography.heading3, color: colors.textPrimary },
  mealKcalUnit: { ...typography.micro, color: colors.textTertiary },
  aiCard: { gap: spacing.md },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  aiIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  aiHeaderCopy: { flex: 1 },
  aiTitle: { ...typography.heading3, color: colors.textPrimary },
  aiMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 1 },
  aiBody: { ...typography.body, color: colors.textPrimary, lineHeight: 22 },
  aiButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 38, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surface },
  aiButtonText: { ...typography.label, color: colors.aiAccent, fontWeight: '700' },
  signalGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  signalTile: { flexGrow: 1, flexBasis: '45%', padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, gap: 5 },
  signalIcon: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  signalValue: { ...typography.heading2, color: colors.textPrimary },
  signalLabel: { ...typography.caption, color: colors.textSecondary },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  weightCopy: { flex: 1 },
  weightLabel: { ...typography.label, color: colors.textPrimary },
  weightHint: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  sparkline: { height: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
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
  roadmapHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  roadmapCopy: { flex: 1, minWidth: 0 },
  roadmapTitle: { ...typography.heading3, color: colors.textPrimary },
  roadmapMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 4, lineHeight: 17 },
  percentBadge: { minWidth: 52, height: 32, paddingHorizontal: 10, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  percentBadgeText: { ...typography.label, color: colors.primary, fontWeight: '700' },
  miniGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  miniStat: { flexGrow: 1, flexBasis: '45%', alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  miniStatValue: { ...typography.heading3, color: colors.textPrimary },
  miniStatLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  smallButton: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  smallButtonText: { ...typography.label, color: colors.primary, fontWeight: '700' },
  activityList: { gap: spacing.sm },
  activityRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  activityDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6, backgroundColor: colors.primary },
  activityText: { flex: 1, ...typography.body, color: colors.textPrimary, lineHeight: 20 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionCard: { flexGrow: 1, flexBasis: '22%', paddingVertical: spacing.md, paddingHorizontal: spacing.xs, alignItems: 'center', gap: 7, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
  actionIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { ...typography.caption, color: colors.textPrimary, textAlign: 'center' },
  moduleList: { gap: spacing.sm },
  moduleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  moduleGroup: { ...typography.label, color: colors.textPrimary },
  moduleGroupSub: { ...typography.caption, color: colors.textSecondary, paddingLeft: 10 },
  moduleCount: { ...typography.label, color: colors.textSecondary },
});
