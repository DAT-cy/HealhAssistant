import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius, typography } from '@/theme/tokens';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'primary' | 'ai' | 'neutral';

const tone: Record<Tone, { fg: string; bg: string; border: string }> = {
  success: { fg: colors.success, bg: colors.successSoft, border: '#D6EFE1' },
  warning: { fg: colors.warning, bg: colors.warningSoft, border: '#F6E5C9' },
  danger: { fg: colors.error, bg: colors.errorSoft, border: '#F5D9DD' },
  info: { fg: colors.info, bg: colors.infoSoft, border: '#D8E9F5' },
  primary: { fg: colors.primary, bg: colors.primarySoft, border: '#F0D9E4' },
  ai: { fg: colors.aiAccent, bg: colors.aiAccentSoft, border: '#EAE2F8' },
  neutral: { fg: colors.textSecondary, bg: colors.secondarySoft, border: colors.border },
};

interface Props {
  label: string;
  tone?: Tone;
  style?: ViewStyle;
  /** Khoe badge nho hon, dung cho chip trong danh sach. */
  compact?: boolean;
}

export default function Badge({ label, tone: badgeTone = 'info', style, compact = false }: Props) {
  const palette = tone[badgeTone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg, borderColor: palette.border }, compact && styles.compact, style]}>
      <Text style={[styles.text, { color: palette.fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  compact: { paddingHorizontal: 8, paddingVertical: 3 },
  text: { ...typography.micro },
});
