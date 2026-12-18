import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AppModal from '@/components/ui/AppModal';
import AppButton from '@/components/ui/AppButton';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}

interface Props {
  options: ConfirmOptions | null;
  onClose: () => void;
}

/**
 * Hộp thoại xác nhận dùng chung thay cho Alert.alert.
 * Alert.alert không hiển thị trên bản web (react-native-web), nên dùng AppModal để chạy được mọi nền tảng.
 */
export default function ConfirmDialog({ options, onClose }: Props) {
  return (
    <AppModal visible={options != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title}>{options?.title}</Text>
          <Text style={styles.message}>{options?.message}</Text>
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <AppButton label={options?.cancelLabel ?? 'Hủy'} variant="secondary" onPress={onClose} />
            </View>
            <View style={{ flex: 1 }}>
              <AppButton
                label={options?.confirmLabel ?? 'Xác nhận'}
                variant={options?.destructive ? 'danger' : 'primary'}
                onPress={() => {
                  const action = options?.onConfirm;
                  onClose();
                  action?.();
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, backgroundColor: 'rgba(0,0,0,0.4)' },
  card: { width: '100%', maxWidth: 420, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, gap: spacing.sm },
  title: { ...typography.heading3, color: colors.textPrimary },
  message: { ...typography.body, color: colors.textSecondary, lineHeight: 20 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
