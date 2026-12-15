import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { colors, gradients, radius, shadows, spacing } from '@/theme/tokens';

type Tone = 'primary' | 'ai' | 'warning' | 'success' | 'error' | 'info' | 'surface';

interface Props {
  children: React.ReactNode;
  style?: ViewStyle;
  /** Chọn tông gradient mềm. */
  tone?: Tone;
  /** Bỏ padding. */
  padded?: boolean;
  /** Bỏ viền (cho card gradient). */
  bordered?: boolean;
}

const tones: Record<Tone, readonly string[]> = {
  primary: gradients.primary,
  ai: gradients.ai,
  warning: gradients.warning,
  success: gradients.success,
  error: gradients.error,
  info: gradients.info,
  surface: gradients.background,
};

/**
 * Card phong cách "Soft Light UI": nền chuyển màu rất nhạt, bo góc lớn,
 * shadow cực nhẹ. Dùng cho các card cần nổi nhẹ mà không gắt.
 */
export default function SoftCard({ children, style, tone = 'surface', padded = true, bordered = true }: Props) {
  const isSurface = tone === 'surface';
  return (
    <LinearGradient
      colors={tones[tone] as unknown as [string, string, ...string[]]}      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.card,
        isSurface && styles.surface,
        bordered && !isSurface && styles.bordered,
        padded && styles.padded,
        isSurface ? shadows.card : shadows.raised,
        style,
      ]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderRadius: radius.xxl, overflow: 'hidden' },
  surface: { backgroundColor: colors.surface },
  bordered: { borderWidth: 1, borderColor: colors.border },
  padded: { padding: spacing.lg },
});
