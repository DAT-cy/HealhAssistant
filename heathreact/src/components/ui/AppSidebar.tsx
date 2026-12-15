import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationService } from '@/routes';
import { colors, radius, screenPadding, shadows, spacing, typography } from '@/theme/tokens';
import {
  findUserModuleByRoute,
  findUserModuleItemByRoute,
  userModules,
  type UserModuleItem,
} from '@/features/Home/modules';
import { useUserStore } from '@/stores/user';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Ten route hien tai de danh dau module dang mo. */
  activeRouteName?: string;
}

/**
 * Sidebar liet ke module cua khu vuc nguoi dung.
 * Menu duoc giu gon: module -> man hinh. Mo module la thay ngay danh sach
 * man hinh con (khong con cap "nhom" phai mo them mot lan nua).
 */
export default function AppSidebar({ visible, onClose, activeRouteName }: Props) {
  const insets = useSafeAreaInsets();
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const displayName = username?.split('@')[0]?.split(/[._]/)[0] || 'bạn';
  const [translateX] = useState(() => new Animated.Value(-440));
  const [keyword, setKeyword] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [closedKey, setClosedKey] = useState<string | null>(null);

  useEffect(() => {
    Animated.timing(translateX, {
      toValue: visible ? 0 : -440,
      duration: visible ? 280 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [translateX, visible]);

  const activeModule = findUserModuleByRoute(activeRouteName);
  const activeItem = findUserModuleItemByRoute(activeRouteName);

  // Module dang dung tu mo san de thay ngay man hinh con; nguoi dung van co
  // the dong lai (closedKey giu lai lua chon do cho den khi doi module).
  const autoExpandedKey = activeModule && closedKey !== activeModule.key ? activeModule.key : null;
  const expandedModuleKey = expandedKey ?? autoExpandedKey;

  // Tu khoa loc tren ten man hinh. Khi co tu khoa: mo het module va chi
  // hien cac man hinh khop, de nguoi dung khong phai mo lung tung cap.
  const filtered = useMemo(() => {
    const term = keyword.trim().toLowerCase();
    if (!term) return userModules;
    return userModules
      .map((module) => ({
        ...module,
        sections: module.sections
          .map((section) => ({
            ...section,
            items: section.items.filter((item) => item.label.toLowerCase().includes(term)),
          }))
          .filter((section) => section.items.length > 0),
      }))
      .filter((module) => module.sections.length > 0);
  }, [keyword]);

  const isSearching = Boolean(keyword.trim());

  const toggleModule = (key: string) => {
    if (expandedModuleKey === key) {
      setExpandedKey(null);
      setClosedKey(key);
      return;
    }
    setExpandedKey(key);
    setClosedKey(null);
  };

  const goToItem = (item: UserModuleItem) => {
    onClose();
    if (item.route) navigationService.replace(item.route);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng menu" />
      <Animated.View style={[styles.panel, { paddingTop: insets.top + 10, paddingBottom: Math.max(insets.bottom, 12), transform: [{ translateX }] }]}>
        <View style={styles.header}>
          <View style={styles.brandIcon}><Ionicons name="heart" size={17} color={colors.textInverse} /></View>
          <View style={styles.brandCopy}>
            <Text style={styles.brand}>Health Assistant</Text>
            <Text style={styles.brandSub}>Menu</Text>
          </View>
          <Pressable onPress={onClose} style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Đóng sidebar">
            <Ionicons name="close" size={19} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.profileCard}>
          <View style={styles.profileAvatar}>
            <Ionicons name="person" size={17} color={colors.primary} />
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName} numberOfLines={1}>{displayName}</Text>
            <Text style={styles.profileRole}>Tài khoản người dùng</Text>
          </View>
          <Pressable
            onPress={() => { onClose(); void logout(); }}
            style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Đăng xuất"
          >
            <Ionicons name="log-out-outline" size={16} color={colors.error} />
          </Pressable>
        </View>

        <View style={styles.search}>
          <Ionicons name="search-outline" size={17} color={colors.textTertiary} />
          <TextInput
            value={keyword}
            onChangeText={setKeyword}
            placeholder="Tìm chức năng"
            placeholderTextColor={colors.textTertiary}
            style={styles.searchInput}
            accessibilityLabel="Tìm chức năng"
          />
          {keyword ? (
            <Pressable onPress={() => setKeyword('')} hitSlop={8} accessibilityLabel="Xoá từ khoá">
              <Ionicons name="close-circle" size={16} color={colors.textTertiary} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {filtered.map((module) => {
            const expanded = isSearching || expandedModuleKey === module.key;
            const isActive = activeModule?.key === module.key;
            return (
              <View key={module.key} style={[styles.module, isActive && styles.moduleActive]}>
                <Pressable
                  onPress={() => toggleModule(module.key)}
                  style={({ pressed }) => [styles.moduleRow, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={module.label}
                >
                  <View style={[styles.moduleIcon, isActive && styles.moduleIconActive]}>
                    <Ionicons name={module.icon} size={17} color={isActive ? colors.textInverse : colors.primary} />
                  </View>
                  <Text style={[styles.moduleLabel, isActive && styles.moduleLabelActive]} numberOfLines={1}>{module.label}</Text>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
                </Pressable>

                {expanded ? (
                  <View style={styles.moduleBody}>
                    {module.sections.map((section) => section.items.map((item) => {
                      const itemActive = activeItem?.key === item.key;
                      return (
                        <Pressable
                          key={`${section.label}-${item.key}`}
                          onPress={() => goToItem(item)}
                          style={({ pressed }) => [styles.item, itemActive && styles.itemActive, pressed && styles.pressed]}
                          accessibilityRole="button"
                          accessibilityLabel={`Mở ${item.label}`}
                        >
                          <Ionicons name={item.icon} size={17} color={itemActive ? colors.primary : colors.textSecondary} />
                          <Text style={[styles.itemLabel, itemActive && styles.itemLabelActive]} numberOfLines={1}>{item.label}</Text>
                        </Pressable>
                      );
                    }))}
                  </View>
                ) : null}
              </View>
            );
          })}
          {filtered.length === 0 ? (
            <Text style={styles.empty}>Không tìm thấy chức năng nào khớp với “{keyword}”.</Text>
          ) : null}
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlayScrim },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: Platform.OS === 'web' ? 300 : '78%',
    maxWidth: 320,
    paddingHorizontal: screenPadding,
    backgroundColor: colors.background,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    ...shadows.modal,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  brandIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  brandCopy: { flex: 1 },
  brand: { ...typography.heading3, color: colors.textPrimary },
  brandSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  closeButton: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  profileAvatar: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  profileCopy: { flex: 1, minWidth: 0 },
  profileName: { ...typography.bodyMedium, color: colors.textPrimary },
  profileRole: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  logoutButton: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.errorSoft },
  search: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, ...typography.body, color: colors.textPrimary },
  list: { paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
  module: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  moduleActive: { borderColor: colors.primary },
  moduleRow: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  moduleIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  moduleIconActive: { backgroundColor: colors.primary },
  moduleLabel: { flex: 1, ...typography.bodyMedium, color: colors.textPrimary },
  moduleLabelActive: { color: colors.primary },
  moduleBody: { paddingHorizontal: spacing.sm, paddingBottom: spacing.sm, gap: 2 },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 42,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  itemActive: { backgroundColor: colors.primarySoft },
  itemLabel: { flex: 1, ...typography.body, color: colors.textPrimary },
  itemLabelActive: { color: colors.primary, fontWeight: '700' },
  empty: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.xl },
  pressed: { opacity: 0.75 },
});
