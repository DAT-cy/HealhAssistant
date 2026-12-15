import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import AppButton from './AppButton';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export function LoadingState({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.spinner}><ActivityIndicator size="small" color={colors.primary} /></View>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={[styles.icon, { backgroundColor: colors.errorSoft }]}>
        <Ionicons name="alert-circle-outline" size={24} color={colors.error} />
      </View>
      <Text style={styles.text}>{message}</Text>
      {onRetry ? <View style={styles.buttonWrap}><AppButton label="Thử lại" variant="secondary" onPress={onRetry} /></View> : null}
    </View>
  );
}

export function EmptyState({ message, actionLabel, onAction, icon = 'file-tray-outline' }: { message: string; actionLabel?: string; onAction?: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.icon, { backgroundColor: colors.secondarySoft }]}>
        <Ionicons name={icon} size={24} color={colors.textSecondary} />
      </View>
      <Text style={styles.text}>{message}</Text>
      {actionLabel && onAction ? <View style={styles.buttonWrap}><AppButton label={actionLabel} onPress={onAction} /></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
  icon: { width: 52, height: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  spinner: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  text: { ...typography.body, color: colors.textSecondary, textAlign: 'center', lineHeight: 21 },
  buttonWrap: { alignSelf: 'stretch', paddingHorizontal: spacing.xl },
});
