import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/ui/Pressable';
import AppSidebar from '@/components/ui/AppSidebar';
import AppTabBar from '@/components/ui/AppTabBar';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import SectionHeader from '@/components/ui/SectionHeader';
import { profileService } from '@/api/services/profile.service';
import { personalAssistantService } from '@/api/services/personal-assistant.service';
import { healthTrackingService } from '@/api/services/health-tracking.service';
import { coachService } from '@/api/services/coach.service';
import { useUserStore } from '@/stores/user';
import { navigationService } from '@/routes';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';
import { bmiLabel, bmiOf } from '@/features/Home/utils/healthMetrics';

const MENU: { key: string; label: string; detail: string; icon: keyof typeof Ionicons.glyphMap; route?: Parameters<typeof navigationService.navigate>[0] }[] = [
  { key: 'health', label: 'Hồ sơ sức khỏe', detail: 'Chỉ số cơ thể, bệnh lý, dị ứng', icon: 'medkit-outline', route: 'HealthRecord' },
  { key: 'settings', label: 'Cài đặt cá nhân', detail: 'Mục tiêu, thời gian rảnh, thiết bị', icon: 'options-outline', route: 'PersonalSettings' },
  { key: 'checkin', label: 'Nhật ký sức khỏe', detail: 'Check-in cân nặng, giấc ngủ, năng lượng', icon: 'journal-outline', route: 'DailyCheckin' },
  { key: 'subscription', label: 'Gói dịch vụ', detail: 'Free / Premium và lịch sử giao dịch', icon: 'card-outline', route: 'Subscription' },
];

/**
 * Man hinh ho so nguoi dung - tab 5 cua bottom navigation.
 * Gom thong tin ca nhan, chi so suc khoe va cac duong dan cai dat.
 */
export default function ProfilePage() {
  const insets = useSafeAreaInsets();
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const [sidebarOpen, setSidebarOpen] = React.useState(false);

  const { data: profile } = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine });
  const { data: personal } = useQuery({ queryKey: ['personal-assistant', 'profile'], queryFn: personalAssistantService.getProfile });
  const { data: checkinSummary } = useQuery({
    queryKey: ['checkin', 'summary', '30d', 'profile'],
    queryFn: async () => {
      try {
        const to = new Date();
        to.setMinutes(to.getMinutes() - to.getTimezoneOffset());
        const from = new Date(to.getTime());
        from.setDate(from.getDate() - 29);
        return await healthTrackingService.checkinSummary(from.toISOString().slice(0, 10), to.toISOString().slice(0, 10));
      } catch {
        return null;
      }
    },
  });
  const { data: activeRoadmap } = useQuery({
    queryKey: ['roadmap', 'active'],
    queryFn: () => coachService.activeWithFallback(),
  });

  const bmi = bmiOf(profile?.heightCm ?? null, profile?.weightKg ?? null);
  const displayName = username?.split('@')[0]?.split(/[._]/)[0] || 'bạn';
  const initials = displayName.slice(0, 2).toUpperCase();

  const personalFields = [
    { label: 'Mục tiêu tập luyện', value: personal?.fitnessGoal || profile?.goal || '' },
    { label: 'Trình độ', value: personal?.fitnessLevel || '' },
    { label: 'Sở thích ăn uống', value: personal?.dietPreferences || '' },
    { label: 'Mức hoạt động', value: profile?.activityLevel || '' },
  ].filter((item) => item.value);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 110 }]}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => setSidebarOpen(true)}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở menu module"
          >
            <Ionicons name="menu-outline" size={21} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Hồ sơ</Text>
          <Pressable
            onPress={() => { void logout(); }}
            style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Đăng xuất"
          >
            <Ionicons name="log-out-outline" size={19} color={colors.error} />
          </Pressable>
        </View>

        {/* Identity card */}
        <Card style={styles.identity}>
          <View style={styles.identityTop}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={styles.identityCopy}>
              <Text style={styles.identityName} numberOfLines={1}>{displayName}</Text>
              <Text style={styles.identityMail} numberOfLines={1}>{username || 'Tài khoản người dùng'}</Text>
              <Badge label="Tài khoản người dùng" tone="primary" style={styles.identityBadge} />
            </View>
          </View>
        </Card>

        {/* Body metrics */}
        <SectionHeader title="Chỉ số cơ thể" />
        <Card>
          <View style={styles.metricsRow}>
            <MetricTile label="Chiều cao" value={profile?.heightCm ? String(profile.heightCm) : '--'} unit="cm" icon="resize-outline" tint={colors.primary} />
            <MetricTile label="Cân nặng" value={profile?.weightKg ? String(profile.weightKg) : '--'} unit="kg" icon="scale-outline" tint={colors.aiAccent} />
            <MetricTile label="BMI" value={bmi ? bmi.toFixed(1) : '--'} unit={bmi ? bmiLabel(bmi) : 'chưa có'} icon="pulse-outline" tint={colors.success} />
          </View>
        </Card>

        {/* Goal card */}
        <SectionHeader title="Hành trình sức khỏe" />
        <Card>
          <View style={styles.goalHeader}>
            <View style={styles.goalIcon}>
              <Ionicons name="flag-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.goalCopy}>
              <Text style={styles.goalTitle} numberOfLines={2}>
                {activeRoadmap?.title ?? (personal?.fitnessGoal || profile?.goal || 'Chưa đặt mục tiêu')}
              </Text>
              <Text style={styles.goalMeta}>
                {activeRoadmap ? `${activeRoadmap.durationWeeks} tuần · bắt đầu ${activeRoadmap.startDate}` : 'Đặt mục tiêu để AI xây lộ trình phù hợp.'}
              </Text>
            </View>
          </View>
          {checkinSummary?.checkinCount ? (
            <>
              <Text style={styles.progressLabel}>Tần suất check-in 30 ngày</Text>
              <ProgressBar value={Math.min(100, (checkinSummary.checkinCount / 30) * 100)} height={8} />
              <Text style={styles.progressHint}>
                {checkinSummary.checkinCount}/30 ngày có dữ liệu · giấc ngủ TB {format(checkinSummary.averageSleepHours, 'h')}
              </Text>
            </>
          ) : (
            <Text style={styles.progressHint}>Chưa có check-in nào. Bắt đầu bằng nhật ký sức khỏe hằng ngày.</Text>
          )}
          <Pressable onPress={() => navigationService.navigate('Roadmap')} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Mở lộ trình">
            <Text style={styles.smallButtonText}>Xem lộ trình</Text>
            <Ionicons name="chevron-forward" size={15} color={colors.primary} />
          </Pressable>
        </Card>

        {/* Personal setup */}
        {personalFields.length ? (
          <>
            <SectionHeader title="Thông tin đã thiết lập" />
            <Card>
              <View style={styles.personalList}>
                {personalFields.map((item) => (
                  <View key={item.label} style={styles.personalRow}>
                    <Text style={styles.personalLabel}>{item.label}</Text>
                    <Text style={styles.personalValue} numberOfLines={2}>{item.value}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </>
        ) : null}

        {/* Menu */}
        <SectionHeader title="Cài đặt" />
        <Card padded={false}>
          {MENU.map((item, index) => (
            <Pressable
              key={item.key}
              onPress={() => item.route && navigationService.navigate(item.route)}
              style={({ pressed }) => [styles.menuRow, index < MENU.length - 1 && styles.menuRowBorder, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={item.label}
            >
              <View style={styles.menuIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.menuCopy}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={styles.menuDetail} numberOfLines={1}>{item.detail}</Text>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.textTertiary} />
            </Pressable>
          ))}
        </Card>

        <Pressable
          onPress={() => { void logout(); }}
          style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Đăng xuất khỏi tài khoản"
        >
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </Pressable>

        <Text style={styles.version}>Health Assistant · Phiên bản 1.0</Text>
      </ScrollView>

      <AppTabBar bottomInset={insets.bottom} activeTab="Profile" onSelectTab={(tab) => {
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
      <AppSidebar visible={sidebarOpen} onClose={() => setSidebarOpen(false)} activeRouteName="profile" />
    </View>
  );
}

function format(value: number | null | undefined, suffix: string) {
  if (value == null) return '--';
  return `${Math.round(value * 10) / 10}${suffix}`;
}

function MetricTile({ label, value, unit, icon, tint }: { label: string; value: string; unit: string; icon: keyof typeof Ionicons.glyphMap; tint: string }) {
  return (
    <View style={styles.metricTile}>
      <View style={[styles.metricIcon, { backgroundColor: `${tint}18` }]}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricUnit} numberOfLines={1}>{unit}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { paddingHorizontal: screenPadding, gap: spacing.md },
  pressed: { opacity: 0.75 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  headerTitle: { ...typography.heading1, color: colors.textPrimary },
  identity: { gap: spacing.md },
  identityTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    ...shadows.raised,
  },
  avatarText: { ...typography.heading1, color: colors.textInverse },
  identityCopy: { flex: 1, minWidth: 0 },
  identityName: { ...typography.heading2, color: colors.textPrimary },
  identityMail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  identityBadge: { marginTop: 6 },
  metricsRow: { flexDirection: 'row', gap: spacing.sm },
  metricTile: { flex: 1, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surfaceRaised, gap: 2 },
  metricIcon: { width: 30, height: 30, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  metricValue: { ...typography.heading2, color: colors.textPrimary },
  metricUnit: { ...typography.caption, color: colors.textSecondary },
  metricLabel: { ...typography.micro, color: colors.textTertiary, marginTop: 2 },
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  goalIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  goalCopy: { flex: 1, minWidth: 0 },
  goalTitle: { ...typography.heading3, color: colors.textPrimary },
  goalMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  progressLabel: { ...typography.label, color: colors.textPrimary, marginTop: spacing.md },
  progressHint: { ...typography.caption, color: colors.textSecondary, marginTop: 6 },
  smallButton: {
    minHeight: 44,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  smallButtonText: { ...typography.label, color: colors.primary, fontWeight: '700' },
  personalList: { gap: spacing.md },
  personalRow: { gap: 3 },
  personalLabel: { ...typography.caption, color: colors.textSecondary },
  personalValue: { ...typography.bodyMedium, color: colors.textPrimary },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  menuRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  menuIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  menuCopy: { flex: 1, minWidth: 0 },
  menuLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  menuDetail: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  logoutButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F5D9DD',
    backgroundColor: colors.errorSoft,
  },
  logoutText: { ...typography.button, color: colors.error },
  version: { ...typography.caption, color: colors.textTertiary, textAlign: 'center' },
});
