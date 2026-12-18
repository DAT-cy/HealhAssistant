import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationService } from '@/routes';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';
import AppSidebar from '@/components/ui/AppSidebar';
import { Pressable } from '@/components/ui/Pressable';
import { routeNameFromSegments, useOptionalSegments } from '@/hooks/useOptionalPathname';
import AppTabBar, { type AppTabKey } from '@/components/ui/AppTabBar';

interface Props {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  scroll?: boolean;
  showBack?: boolean;
  right?: React.ReactNode;
  /** Ref tới ScrollView của màn hình để màn con tự cuộn tới một mục. */
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  /** Header gọn (chữ nhỏ, ít khoảng đệm) cho màn hình cần nhiều nội dung. */
  compactHeader?: boolean;
  /** Khối ghim cố định ngay dưới header, không cuộn theo nội dung. */
  sticky?: React.ReactNode;
  /** Tab dang active trong bottom navigation. */
  activeTab?: AppTabKey;
  /** An header mac dinh (dung khi man hinh tu ve header rieng). */
  hideHeader?: boolean;
  /**
   * Thanh dieu huong duoi than (vd. AdminNavBar). Dat o day thay vi trong
   * children de no duoc ghim co dinh, khong cuon theo noi dung.
   */
  footer?: React.ReactNode;
}

export default function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  showBack = false,
  right,
  scrollRef,
  compactHeader = false,
  sticky,
  activeTab,
  hideHeader = false,
  footer,
}: Props) {
  const insets = useSafeAreaInsets();
  const segments = useOptionalSegments();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Segment cuoi cung chinh la ten route cua man hinh dang mo trong nhom (user).
  const activeRouteName = useMemo(() => routeNameFromSegments(segments), [segments]);

  const header = hideHeader ? null : (
    <View style={[styles.header, showBack && styles.headerCompact, compactHeader && styles.headerTight]}>
      <View style={styles.titleRow}>
        {showBack ? (
          <Pressable
            onPress={() => navigationService.goBack()}
            style={({ pressed }) => [styles.iconButton, compactHeader && styles.iconButtonCompact, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
          >
            <Ionicons name="chevron-back" size={compactHeader ? 19 : 22} color={colors.textPrimary} />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setSidebarOpen(true)}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Mở menu module"
          >
            <Ionicons name="menu-outline" size={21} color={colors.textPrimary} />
          </Pressable>
        )}
        <View style={styles.titleWrap}>
          <Text style={[styles.title, compactHeader && styles.titleCompact]} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, compactHeader && styles.subtitleCompact]} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {right ? <View style={styles.headerAction}>{right}</View> : null}
      </View>
    </View>
  );

  // Non-scrolling screens commonly render a flex child (for example a
  // KeyboardAvoidingView). Give their body a height so that child can fill
  // the available viewport instead of collapsing to zero.
  const body = <View style={[styles.body, !scroll && styles.bodyFill]}>{children}</View>;

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top }}>{header}</View>
      {sticky ? <View style={styles.stickyBar}>{sticky}</View> : null}
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + (activeTab || footer ? 104 : spacing.xxl) }]}
        >
          {body}
        </ScrollView>
      ) : (
        body
      )}
      {footer}
      {activeTab ? (
        <AppTabBar
          bottomInset={insets.bottom}
          activeTab={activeTab}
          onSelectTab={(tab) => {
            navigationService.replace(tab);
          }}
        />
      ) : null}
      <AppSidebar visible={sidebarOpen} onClose={() => setSidebarOpen(false)} activeRouteName={activeRouteName} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  bodyFill: { flex: 1, minHeight: 0 },
  header: {
    paddingHorizontal: screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  headerCompact: { paddingTop: spacing.xs },
  headerTight: { paddingTop: spacing.xs, paddingBottom: spacing.xs },
  stickyBar: { paddingHorizontal: screenPadding, paddingBottom: spacing.sm, backgroundColor: colors.background },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titleWrap: { flex: 1, minWidth: 0 },
  headerAction: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  iconButton: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  iconButtonCompact: { width: 32, height: 32, borderRadius: radius.sm },
  pressed: { opacity: 0.7 },
  title: { ...typography.largeTitle, color: colors.textPrimary },
  titleCompact: { ...typography.heading1 },
  subtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  subtitleCompact: { ...typography.micro, marginTop: 0 },
  body: { paddingHorizontal: screenPadding, gap: spacing.md },
});
