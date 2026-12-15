import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { colors, spacing, typography } from '@/theme/tokens';

interface Props {
  title: string;
  subtitle?: string;
  /** Nhan phai cua section (vd: "Hôm nay"). */
  action?: React.ReactNode;
  style?: ViewStyle;
}

/** Tieu de section dung chung, tach bien phan cach ro ret giua cac khoi noi dung. */
export default function SectionHeader({ title, subtitle, action, style }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  copy: { flex: 1, minWidth: 0 },
  title: { ...typography.heading2, color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
});
