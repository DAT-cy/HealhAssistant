import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '@/theme/tokens';

type Variant = 'surface' | 'flat' | 'primary' | 'ai';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  /** Bo goc, padding va nen cua card. */
  variant?: Variant;
  /** Bo vien mac dinh (chi ap dung cho nen surface). */
  bordered?: boolean;
  padded?: boolean;
}

const variants: Record<Variant, ViewStyle> = {
  surface: { backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, ...shadows.card },
  flat: { backgroundColor: colors.surfaceRaised, borderRadius: radius.xl },
  primary: { backgroundColor: colors.primary, borderRadius: radius.xl, ...shadows.raised },
  ai: { backgroundColor: colors.aiAccentSoft, borderRadius: radius.xl, borderWidth: 1, borderColor: '#EAE2F8' },
};

/** Card dung chung cho toan bo man hinh nguoi dung. */
export default function Card({ children, style, variant = 'surface', bordered = true, padded = true }: Props) {
  const base = variant === 'surface' && !bordered ? { ...variants.surface, borderWidth: 0 } : variants[variant];
  return <View style={[styles.card, base, padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: { width: '100%' },
  padded: { padding: spacing.lg },
});
