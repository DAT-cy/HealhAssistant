import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationService } from '@/routes';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

/** Trang dự phòng khi mở nhầm đường dẫn. Giao diện tiếng Việt, cùng token với phần còn lại của app. */
export default function NotFoundPage() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.card}>
        <Text style={styles.code}>404</Text>
        <Text style={styles.title}>Không tìm thấy trang</Text>
        <Text style={styles.message}>Trang bạn mở không tồn tại hoặc đã bị chuyển đi. Hãy quay về màn hình chính để tiếp tục.</Text>
        <Pressable
          onPress={() => navigationService.replace('Home')}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Về trang chủ"
        >
          <Text style={styles.actionText}>Về trang chủ</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: spacing.xxl, backgroundColor: colors.background },
  card: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  code: { ...typography.display, color: colors.primary, fontWeight: '800' },
  title: { ...typography.heading2, color: colors.textPrimary, textAlign: 'center' },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  action: { minHeight: 48, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', marginTop: spacing.sm, paddingHorizontal: spacing.xl, borderRadius: radius.md, backgroundColor: colors.primary },
  actionText: { color: colors.textInverse, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
