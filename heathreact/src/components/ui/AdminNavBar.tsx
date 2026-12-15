import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressable } from '@/components/ui/Pressable';
import { navigationService } from '@/routes';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';

export type AdminNavKey = 'dashboard' | 'diseases' | 'knowledge' | 'exercises' | 'design';

interface NavDef {
  key: AdminNavKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
  route: 'AdminDashboard' | 'AdminDiseases' | 'AdminKnowledge' | 'AdminExercises' | 'AdminDesignSystem';
  /** Chỉ dành cho Admin (Bác sĩ không thấy). */
  adminOnly?: boolean;
}

const ITEMS: NavDef[] = [
  { key: 'dashboard', label: 'Tổng quan', icon: 'grid-outline', iconActive: 'grid', route: 'AdminDashboard' },
  { key: 'diseases', label: 'Bệnh lý', icon: 'medkit-outline', iconActive: 'medkit', route: 'AdminDiseases', adminOnly: true },
  { key: 'knowledge', label: 'Kho tri thức', icon: 'library-outline', iconActive: 'library', route: 'AdminKnowledge' },
  { key: 'exercises', label: 'Bài tập', icon: 'barbell-outline', iconActive: 'barbell', route: 'AdminExercises' },
  { key: 'design', label: 'Design', icon: 'color-palette-outline', iconActive: 'color-palette', route: 'AdminDesignSystem', adminOnly: true },
];

interface Props {
  active: AdminNavKey;
  /** true khi đăng nhập bằng tài khoản Bác sĩ (ẩn các mục chỉ Admin dùng). */
  isDoctor?: boolean;
}

/**
 * Thanh điều hướng cố định cho khu vực Admin / Bác sĩ.
 * Ghim ở đáy màn hình (hoặc truyền vào prop `footer` của Screen) để khi
 * nội dung thay đổi hay cuộn trang, thanh này vẫn còn nguyên.
 */
export function AdminNavBar({ active, isDoctor = false }: Props) {
  const insets = useSafeAreaInsets();
  const items = ITEMS.filter((item) => !(isDoctor && item.adminOnly));

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {items.map((item) => {
          const isActive = active === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => {
                if (!isActive) navigationService.navigate(item.route);
              }}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={item.label}
            >
              <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
                <Ionicons name={isActive ? item.iconActive : item.icon} size={19} color={isActive ? colors.primary : colors.textSecondary} />
              </View>
              <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>{item.label}</Text>
            </Pressable>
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
    paddingHorizontal: screenPadding,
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
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.9)' : colors.surface,
    ...shadows.float,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2 },
  iconWrap: { width: 36, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  label: { ...typography.micro, color: colors.textSecondary, fontSize: 9.5 },
  labelActive: { color: colors.primary, fontWeight: '700' },
  pressed: { opacity: 0.65 },
});
