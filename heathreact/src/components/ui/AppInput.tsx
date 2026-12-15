import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/theme/tokens';

type Props = TextInputProps & {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
};

/** Input dung chung, bo goc 16 theo spec, co icon va thong bao loi. */
export function AppInput({ label, error, helperText, required, icon, style, multiline, ...props }: Props) {
  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}{required ? ' *' : ''}</Text> : null}
      <View style={[styles.field, multiline && styles.fieldMultiline, error ? styles.fieldError : null]}>
        {icon ? <Ionicons name={icon} size={18} color={colors.textTertiary} style={styles.icon} /> : null}
        <TextInput
          {...props}
          multiline={multiline}
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, multiline && styles.multiline, style]}
        />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

export function AppSearchInput(props: TextInputProps) {
  return <AppInput {...props} icon="search-outline" placeholder={props.placeholder || 'Tìm kiếm'} clearButtonMode="while-editing" />;
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  label: { ...typography.label, color: colors.textPrimary },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  fieldMultiline: { minHeight: 96, alignItems: 'flex-start', paddingVertical: spacing.md },
  fieldError: { borderColor: colors.error },
  icon: { marginRight: 2 },
  input: { flex: 1, ...typography.body, color: colors.textPrimary, paddingVertical: 0 },
  multiline: { textAlignVertical: 'top', minHeight: 72 },
  error: { ...typography.caption, color: colors.error },
  helper: { ...typography.caption, color: colors.textSecondary },
});
