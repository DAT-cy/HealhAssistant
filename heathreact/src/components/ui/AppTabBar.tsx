import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, shadows, typography } from '@/theme/tokens';

/**
 * Key cua 5 tab chinh theo spec SKILL.md:
 * Home · Nutrition · AI Coach · Plans · Profile
 */
export type AppTabKey = 'Dashboard' | 'Nutrition' | 'Beauty' | 'Coach' | 'Roadmap' | 'Profile';

interface TabDef {
  key: AppTabKey;
  label: string;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconInactive: keyof typeof Ionicons.glyphMap;
  /** Tab AI duoc nhan manh rieng nhung van phai hai hoa voi mau chung. */
  accent?: boolean;
}

const TABS: TabDef[] = [
  { key: 'Dashboard', label: 'Trang chủ', iconActive: 'home', iconInactive: 'home-outline' },
  { key: 'Nutrition', label: 'Dinh dưỡng', iconActive: 'restaurant', iconInactive: 'restaurant-outline' },
  { key: 'Beauty', label: 'Sắc đẹp', iconActive: 'flower', iconInactive: 'flower-outline' },
  { key: 'Coach', label: 'AI Coach', iconActive: 'sparkles', iconInactive: 'sparkles-outline', accent: true },
  { key: 'Roadmap', label: 'Lộ trình', iconActive: 'map', iconInactive: 'map-outline' },
  { key: 'Profile', label: 'Hồ sơ', iconActive: 'person-circle', iconInactive: 'person-circle-outline' },
];

interface Props {
  bottomInset: number;
  activeTab: AppTabKey | null;
  onSelectTab: (tab: AppTabKey) => void;
}

/**
 * Bottom navigation 5 tab, phong cach iOS: nền blur nổi, tab active dùng
 * màu primary, icon + luôn đồng bộ và có animation chuyển tab nhẹ.
 */
export default function AppTabBar({ bottomInset, activeTab, onSelectTab }: Props) {
  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Haptics khong ho tro tren nen tang -> bo qua.
    }
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={[styles.bar, { paddingBottom: Math.max(bottomInset, 8) }]}>
        {Platform.OS === 'ios' ? (
          <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={StyleSheet.absoluteFill} />
        )}
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => {
                if (isActive) return;
                triggerHaptic();
                onSelectTab(tab.key);
              }}
              style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <View style={[styles.iconWrap, isActive && styles.iconWrapActive, tab.accent && !isActive && styles.iconWrapAi]}>
                <Ionicons
                  name={isActive ? tab.iconActive : tab.iconInactive}
                  size={21}
                  color={isActive ? colors.primary : tab.accent ? colors.aiAccent : colors.textSecondary}
                />
              </View>
              <Text style={[styles.tabText, isActive && styles.tabTextActive]} numberOfLines={1}>
                {tab.label}
              </Text>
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
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: colors.border,
    backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.82)' : colors.surface,
    overflow: 'hidden',
    ...shadows.float,
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 2 },
  iconWrap: {
    width: 36,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: { backgroundColor: colors.primarySoft },
  iconWrapAi: { backgroundColor: colors.aiAccentSoft },
  tabText: { ...typography.micro, color: colors.textSecondary, fontSize: 9.5 },
  tabTextActive: { color: colors.primary, fontWeight: '700' },
  pressed: { opacity: 0.65 },
});
