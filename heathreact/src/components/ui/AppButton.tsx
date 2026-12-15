import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable } from '@/components/ui/Pressable';
import { colors, gradients, radius, shadows, spacing, typography } from '@/theme/tokens';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'ai';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Button chay ngang toan bo chieu rong (mac dinh khi dung trong card). */
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const bg: Record<Variant, string> = {
  primary: colors.primary,
  secondary: colors.secondarySoft,
  danger: colors.error,
  ghost: 'transparent',
  ai: colors.aiAccent,
};
const fg: Record<Variant, string> = {
  primary: colors.textInverse,
  secondary: colors.textPrimary,
  danger: colors.textInverse,
  ghost: colors.primary,
  ai: colors.textInverse,
};

/** Gradient mềm cho cac bien the primary / ai. */
const softGradient: Record<'primary' | 'ai', readonly string[]> = {
  primary: gradients.primary,
  ai: gradients.aiStrong,
};

export default function AppButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityLabel,
  icon,
  fullWidth = true,
  size = 'md',
}: Props) {
  const isDisabled = disabled || loading;
  const height = size === 'lg' ? 56 : size === 'sm' ? 40 : 50;
  const useGradient = variant === 'primary' || variant === 'ai';
  const align = { alignSelf: fullWidth ? ('stretch' as const) : ('flex-start' as const) };

  const content = loading ? (
    <ActivityIndicator size="small" color={fg[variant]} />
  ) : (
    <View style={styles.content}>
      {icon ? <Ionicons name={icon} size={18} color={fg[variant]} /> : null}
      <Text style={[styles.label, { color: fg[variant] }]} numberOfLines={1}>{label}</Text>
    </View>
  );

  const buttonStyle = [
    styles.button,
    { minHeight: height },
    align,
    variant === 'ghost' && styles.ghost,
    variant === 'secondary' && styles.secondary,
    !useGradient && { backgroundColor: bg[variant] },
    useGradient && shadows.raised,
    isDisabled && styles.disabled,
  ];

  if (useGradient) {
    return (
      <Pressable
        onPress={onPress}
        disabled={isDisabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        style={({ pressed }) => [buttonStyle, pressed && styles.pressed]}
      >
        <LinearGradient
          colors={softGradient[variant] as unknown as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {content}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      android_ripple={{ color: 'rgba(255,255,255,0.18)' }}
      style={({ pressed }) => [buttonStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    overflow: 'hidden',
  },
  ghost: { borderWidth: 1, borderColor: colors.border },
  secondary: { borderWidth: 1, borderColor: colors.border },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { ...typography.button },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
});
