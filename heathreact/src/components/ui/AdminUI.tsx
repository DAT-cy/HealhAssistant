import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';

export type UiTone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'muted';

const TONES: Record<UiTone, { color: string; soft: string }> = {
  primary: { color: colors.primary, soft: colors.primarySoft },
  success: { color: colors.success, soft: colors.successSoft },
  warning: { color: colors.warning, soft: colors.warningSoft },
  error: { color: colors.error, soft: colors.errorSoft },
  info: { color: colors.info, soft: colors.infoSoft },
  muted: { color: colors.textSecondary, soft: colors.surfaceRaised },
};

/** Tiêu đề màn hình: một tên chính, một dòng mô tả tối đa, không lặp eyebrow ở mọi trang. */
export function AdminPageHeading({ title, subtitle, action }: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.headingCopy}>
        <Text style={styles.headingTitle}>{title}</Text>
        {subtitle ? <Text style={styles.headingSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {action ? <View style={styles.headingAction}>{action}</View> : null}
    </View>
  );
}

/** Header dùng chung cho các trang Admin/Bác sĩ: nhận diện + một nút đăng xuất. */
export function AdminHeader({ icon, identity, onLogout }: {
  icon: keyof typeof Ionicons.glyphMap;
  identity: string;
  onLogout: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerIcon}><Ionicons name={icon} size={19} color={colors.primary} /></View>
      <View style={styles.headerCopy}>
        <Text style={styles.headerBrand}>HEALTH ASSISTANT</Text>
        <Text style={styles.headerIdentity} numberOfLines={1}>{identity}</Text>
      </View>
      <Pressable onPress={onLogout} hitSlop={8} style={styles.headerButton} accessibilityRole="button" accessibilityLabel="Đăng xuất">
        <Ionicons name="log-out-outline" size={19} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

/** Ô số liệu nhỏ. Giữ value/label là text để test và accessibility vẫn đọc được. */
export function StatTile({ label, value, tone = 'primary', icon, flex = true }: {
  label: string;
  value: number | string;
  tone?: UiTone;
  icon?: keyof typeof Ionicons.glyphMap;
  flex?: boolean;
}) {
  const color = TONES[tone].color;
  return (
    <View style={[styles.stat, flex && styles.statFlex]}>
      <View style={styles.statTop}>
        {icon ? <View style={[styles.statIcon, { backgroundColor: TONES[tone].soft }]}><Ionicons name={icon} size={15} color={color} /></View> : null}
        <Text style={[styles.statValue, { color }]}>{value}</Text>
      </View>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

export function StatRow({ items }: { items: { label: string; value: number | string; tone?: UiTone; icon?: keyof typeof Ionicons.glyphMap }[] }) {
  return <View style={styles.statRow}>{items.map((item) => <StatTile key={item.label} {...item} />)}</View>;
}

/** Chip lọc, chiều cao 40 để dễ chạm bằng một tay. */
export function FilterChip({ label, active, onPress, onLongPress, tone = 'primary', testID }: {
  label: string;
  active: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  tone?: UiTone;
  testID?: string;
}) {
  const color = TONES[tone].color;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      testID={testID}
      style={({ pressed }) => [styles.chip, active && { backgroundColor: TONES[tone].soft, borderColor: color }, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <Text style={[styles.chipText, active && { color }]}>{label}</Text>
    </Pressable>
  );
}

export function SearchField({ value, onChangeText, placeholder, onSubmitEditing, testID }: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onSubmitEditing?: () => void;
  testID?: string;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search-outline" size={18} color={colors.textTertiary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        testID={testID}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityLabel="Xóa từ khóa">
          <Ionicons name="close-circle" size={17} color={colors.textTertiary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Thông báo đơn nhất cho mọi khu vực: success / error / info. */
export function Notice({ type = 'info', text }: { type?: 'success' | 'error' | 'info'; text: string }) {
  const tone = type === 'success' ? 'success' : type === 'error' ? 'error' : 'info';
  const color = TONES[tone].color;
  return (
    <View style={[styles.notice, { backgroundColor: TONES[tone].soft }]} accessibilityLiveRegion="polite">
      <Ionicons name={type === 'success' ? 'checkmark-circle' : type === 'error' ? 'alert-circle' : 'information-circle'} size={17} color={color} />
      <Text style={[styles.noticeText, { color }]}>{text}</Text>
    </View>
  );
}

export function StatusPill({ label, tone = 'muted', icon }: { label: string; tone?: UiTone; icon?: keyof typeof Ionicons.glyphMap }) {
  const color = TONES[tone].color;
  return (
    <View style={[styles.pill, { backgroundColor: TONES[tone].soft }]}>
      {icon ? <Ionicons name={icon} size={11} color={color} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

/** Nhãn + điều khiển của form, căn đều trên mọi trang. */
export function FormField({ label, hint, error, required, children, style }: {
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.fieldLabel}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      {children}
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function FormInput(props: React.ComponentProps<typeof TextInput>) {
  return <TextInput {...props} placeholderTextColor={colors.textTertiary} style={[styles.input, props.multiline && styles.inputMultiline, props.style]} />;
}

/** Xác nhận ngay tại chỗ, không dùng Alert.alert (không hiện trên web). */
export function InlineConfirm({ message, confirmLabel = 'Xác nhận', destructive, loading, onConfirm, onCancel }: {
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <View style={[styles.inlineConfirm, destructive && styles.inlineConfirmDanger]}>
      <Text style={[styles.inlineConfirmText, destructive && styles.inlineConfirmTextDanger]}>{message}</Text>
      <View style={styles.inlineActions}>
        <Pressable onPress={onCancel} disabled={loading} style={styles.inlineGhost} accessibilityRole="button">
          <Text style={styles.inlineGhostText}>Huỷ</Text>
        </Pressable>
        <Pressable
          onPress={onConfirm}
          disabled={loading}
          style={[styles.inlinePrimary, destructive && styles.inlineDanger]}
          accessibilityRole="button"
        >
          <Text style={styles.inlinePrimaryText}>{confirmLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** Card tiêu đề + nội dung, dùng trong trang chi tiết và panel tổng quan. */
export function SectionCard({ title, icon, children, style }: {
  title?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.section, style]}>
      {title ? (
        <View style={styles.sectionHead}>
          {icon ? <View style={styles.sectionIcon}><Ionicons name={icon} size={15} color={colors.primary} /></View> : null}
          <Text style={styles.sectionTitle}>{title}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{message}</Text>
    </View>
  );
}

/** Nút hành động lớn, ghim dưới cùng (vùng dễ chạm bằng ngón tay cái). */
export function PrimaryAction({ label, onPress, loading, disabled, icon, accessibilityLabel }: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.primaryAction, (disabled || loading) && styles.dim, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon ? <Ionicons name={icon} size={18} color={colors.textInverse} /> : null}
      <Text style={styles.primaryActionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headingCopy: { flex: 1, minWidth: 0, gap: 4 },
  headingTitle: { ...typography.heading1, color: colors.textPrimary },
  headingSubtitle: { ...typography.caption, color: colors.textSecondary },
  headingAction: { flexShrink: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  headerIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  headerCopy: { flex: 1, minWidth: 0, gap: 3 },
  headerBrand: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  headerIdentity: { color: colors.textSecondary, fontSize: 12 },
  headerButton: { width: 44, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, minWidth: 0, gap: 4, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.card },
  statFlex: { flexGrow: 1 },
  statTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  statIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  statValue: { ...typography.heading2, fontWeight: '700' },
  statLabel: { color: colors.textSecondary, fontSize: 11 },
  chip: { minHeight: 40, paddingHorizontal: spacing.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.72 },
  search: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 15 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.pill },
  pillText: { fontSize: 11, fontWeight: '700' },
  field: { gap: 6 },
  fieldLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  required: { color: colors.error },
  fieldHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
  fieldError: { color: colors.error, fontSize: 12 },
  input: { minHeight: 48, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.textPrimary, fontSize: 15 },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  inlineConfirm: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.warningSoft },
  inlineConfirmDanger: { backgroundColor: colors.errorSoft },
  inlineConfirmText: { color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  inlineConfirmTextDanger: { color: colors.error },
  inlineActions: { flexDirection: 'row', gap: spacing.sm },
  inlineGhost: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  inlineGhostText: { color: colors.textPrimary, fontWeight: '600' },
  inlinePrimary: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.primary },
  inlineDanger: { backgroundColor: colors.error },
  inlinePrimaryText: { color: colors.textInverse, fontWeight: '700' },
  section: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadows.card },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  sectionIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  sectionTitle: { ...typography.heading3, color: colors.textPrimary },
  empty: { alignItems: 'center', gap: 6, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surface },
  emptyTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  primaryAction: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primary, ...shadows.raised },
  primaryActionText: { color: colors.textInverse, fontSize: 15, fontWeight: '700' },
  dim: { opacity: 0.6 },
});
