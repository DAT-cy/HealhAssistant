import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/ui/Pressable';
import { useOptionalSegments } from '@/hooks/useOptionalPathname';
import { navigationService, type AppRoute } from '@/routes';
import { useUserStore } from '@/stores/user';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

/** Có navbar được layout dựng sẵn hay không (tránh render trùng khi test render đơn lẻ). */
const NavBarPresenceContext = React.createContext(false);

export function NavBarPresenceProvider({ children }: { children: React.ReactNode }) {
  return <NavBarPresenceContext.Provider value={true}>{children}</NavBarPresenceContext.Provider>;
}
export function useNavBarPresence() {
  return React.useContext(NavBarPresenceContext);
}

export type AdminNavKey = 'dashboard' | 'diseases' | 'knowledge' | 'exercises' | 'sports' | 'design';
export type DoctorTab = 'overview' | 'diseases' | 'reviews';

interface NavDef {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  adminRoute: AppRoute;
  /** Route tương ứng trong khu vực bác sĩ (không có = chỉ Admin thấy). */
  doctorRoute?: AppRoute;
  /** Chỉ dành cho Admin (Bác sĩ không thấy). */
  adminOnly?: boolean;
  /** Mục con của trang Tổng quan bác sĩ (mở bằng tab, không phải route). */
  doctorTab?: DoctorTab;
}

/** Menu của Admin: mỗi mục là một trang riêng. */
const ADMIN_ITEMS: NavDef[] = [
  { key: 'dashboard', label: 'Tổng quan', icon: 'grid-outline', iconActive: 'grid', adminRoute: 'AdminDashboard' },
  { key: 'diseases', label: 'Bệnh lý', icon: 'medkit-outline', iconActive: 'medkit', adminRoute: 'AdminDiseases', adminOnly: true },
  { key: 'knowledge', label: 'Kho tri thức', icon: 'library-outline', iconActive: 'library', adminRoute: 'AdminKnowledge' },
  { key: 'exercises', label: 'Bài tập', icon: 'barbell-outline', iconActive: 'barbell', adminRoute: 'AdminExercises' },
  { key: 'sports', label: 'Bộ môn', icon: 'basketball-outline', iconActive: 'basketball', adminRoute: 'AdminSports', adminOnly: true },
  { key: 'design', label: 'Design', icon: 'color-palette-outline', iconActive: 'color-palette', adminRoute: 'AdminDesignSystem', adminOnly: true },
];

/**
 * Menu của Bác sĩ: một hàng duy nhất. Ba mục đầu là tab của trang Tổng quan,
 * hai mục sau là trang riêng.
 */
const DOCTOR_ITEMS: NavDef[] = [
  { key: 'tab-overview', label: 'Tổng quan', icon: 'grid-outline', iconActive: 'grid', adminRoute: 'DoctorDashboard', doctorRoute: 'DoctorDashboard', doctorTab: 'overview' },
  { key: 'tab-diseases', label: 'Bệnh lý', icon: 'medical-outline', iconActive: 'medical', adminRoute: 'DoctorDashboard', doctorRoute: 'DoctorDashboard', doctorTab: 'diseases' },
  { key: 'tab-reviews', label: 'Yêu cầu', icon: 'clipboard-outline', iconActive: 'clipboard', adminRoute: 'DoctorDashboard', doctorRoute: 'DoctorDashboard', doctorTab: 'reviews' },
  { key: 'knowledge', label: 'Kho tri thức', icon: 'library-outline', iconActive: 'library', adminRoute: 'AdminKnowledge', doctorRoute: 'DoctorKnowledge' },
  { key: 'exercises', label: 'Bài tập', icon: 'barbell-outline', iconActive: 'barbell', adminRoute: 'AdminExercises', doctorRoute: 'DoctorExercises' },
];

const SEGMENT_KEYS: Record<string, AdminNavKey> = {
  index: 'dashboard',
  diseases: 'diseases',
  knowledge: 'knowledge',
  exercises: 'exercises',
  sports: 'sports',
  'design-system': 'design',
};

/** Suy ra mục menu đang mở từ đường dẫn: /admin -> Tổng quan, /doctor/knowledge -> Kho tri thức... */
export function navKeyFromSegments(segments: string[]): AdminNavKey | undefined {
  const areaIndex = segments.findIndex((segment) => segment === 'admin' || segment === 'doctor');
  const rest = areaIndex >= 0 ? segments.slice(areaIndex + 1) : segments;
  const last = rest.length ? rest[rest.length - 1] : 'index';
  return SEGMENT_KEYS[last];
}

interface Props {
  /** Ghi đè mục đang mở (bình thường để tự suy ra từ đường dẫn). */
  active?: AdminNavKey;
  /** true khi đang ở khu vực bác sĩ (ảnh hưởng mục hiển thị và route đích). */
  isDoctor?: boolean;
  /** Trang Tổng quan bác sĩ: tab con đang mở. */
  tab?: DoctorTab;
  /** Có hàm này thì các mục tab mới bấm được (trang Tổng quan truyền vào). */
  onSelectTab?: (tab: DoctorTab) => void;
  /** Số việc cần xử lý, hiện ở mục "Yêu cầu". */
  badge?: number;
}

/** Một mục menu: icon phóng nhẹ khi active, giống cảm giác tab bên người dùng. */
function NavItem({ item, isActive, badge, onPress }: { item: NavDef; isActive: boolean; badge?: number; onPress: () => void }) {
  const scale = React.useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    const animation = Animated.timing(scale, {
      toValue: isActive ? 1.08 : 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [isActive, scale]);

  const triggerHaptic = () => {
    try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); } catch { /* thiết bị không hỗ trợ */ }
  };

  return (
    <Pressable
      onPress={() => { triggerHaptic(); onPress(); }}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      accessibilityLabel={item.label}
    >
      <View style={[styles.indicator, isActive && styles.indicatorActive]} />
      <Animated.View style={[styles.iconWrap, isActive && styles.iconWrapActive, { transform: [{ scale }] }]}>
        <Ionicons name={isActive ? item.iconActive : item.icon} size={20} color={isActive ? colors.primary : colors.textSecondary} />
      </Animated.View>
      {badge ? <View style={styles.badge}><Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text></View> : null}
      <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>{item.label}</Text>
    </Pressable>
  );
}

/**
 * Thanh điều hướng cố định dùng chung cho khu vực Admin và Bác sĩ.
 * Là menu duy nhất của khu vực: được gắn một lần ở layout (/admin, /doctor) nên
 * mọi màn hình con đều thấy cùng một menu, cùng vị trí, không đổi theo từng trang.
 */
export function AdminNavBar({ active, isDoctor, tab, onSelectTab, badge }: Props) {
  const insets = useSafeAreaInsets();
  const segments = useOptionalSegments();
  const role = useUserStore((state) => state.role);
  const doctorMode = isDoctor ?? role === 'ROLE_DOCTOR';
  const activeKey = active ?? navKeyFromSegments(segments);
  const items = doctorMode ? DOCTOR_ITEMS : ADMIN_ITEMS;

  const isItemActive = (item: NavDef) => {
    if (!doctorMode) return activeKey === item.key;
    if (item.doctorTab) {
      // Tab chỉ sáng khi đang ở trang Tổng quan và đúng tab.
      return activeKey === 'dashboard' && (tab ?? 'overview') === item.doctorTab;
    }
    return activeKey === item.key;
  };

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {Platform.OS === 'ios' ? (
          <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={StyleSheet.absoluteFill} />
        )}
        {items.map((item) => {
          const isActive = isItemActive(item);
          const count = item.doctorTab === 'reviews' ? badge : undefined;
          const route = doctorMode ? item.doctorRoute : item.adminRoute;
          const onPress = () => {
            if (doctorMode && item.doctorTab) {
              if (onSelectTab) onSelectTab(item.doctorTab);
              // Trang khác trong khu Bác sĩ: mở lại Tổng quan đúng tab qua tham số route.
              else navigationService.replace('DoctorDashboard', { tab: item.doctorTab });
              return;
            }
            if (!isActive && route) navigationService.replace(route);
          };
          return (
            <NavItem
              key={item.key}
              item={item}
              isActive={isActive}
              badge={count}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.sm,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.82)' : colors.surface,
    overflow: 'hidden',
    ...shadows.float,
  },
  // Mỗi mục chia đều bề ngang và được phép co lại: nhãn dài ("Kho tri thức")
  // không đẩy mục cuối ra ngoài khung trên máy hẹp.
  item: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 2, paddingHorizontal: 2 },
  indicator: { width: 18, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  indicatorActive: { backgroundColor: colors.primary },
  iconWrap: { width: 36, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  badge: { position: 'absolute', top: -2, right: '20%', minWidth: 17, height: 17, paddingHorizontal: 4, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.error, borderWidth: 1.5, borderColor: colors.surface },
  badgeText: { color: colors.textInverse, fontSize: 9, fontWeight: '800' },
  label: { ...typography.micro, color: colors.textSecondary, fontSize: 10, textAlign: 'center', flexShrink: 1 },
  labelActive: { color: colors.primary, fontWeight: '800' },
  pressed: { opacity: 0.6 },
});
