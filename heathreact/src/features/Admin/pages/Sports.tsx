import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { sportAdminService, type SportInput } from '@/api/services/sport-admin.service';
import { ALL_SPORTS_CODE, type SportActivityType, type SportItem } from '@/api/services/sport.service';
import {
  AdminHeader,
  AdminPageHeading,
  EmptyState,
  FilterChip,
  FormField,
  FormInput,
  InlineConfirm,
  Notice,
  SearchField,
  SectionCard,
  StatRow,
  StatusPill,
} from '@/components/ui/AdminUI';
import AppModal from '@/components/ui/AppModal';
import { Pressable } from '@/components/ui/Pressable';
import { useUserStore } from '@/stores/user';
import { colors, radius, spacing, typography } from '@/theme/tokens';

const QUERY_KEY = ['admin', 'sports'] as const;
export const ACTIVITY_TYPES: { value: SportActivityType; label: string }[] = [
  { value: 'RUNNING', label: 'Chạy bộ' },
  { value: 'GYM', label: 'Gym' },
  { value: 'WALKING', label: 'Đi bộ' },
  { value: 'STRENGTH', label: 'Sức mạnh' },
  { value: 'MOBILITY', label: 'Giãn cơ / Yoga' },
  { value: 'OTHER', label: 'Khác' },
];

export interface SportFormState {
  code: string; name: string; activityType: SportActivityType; keywords: string; icon: string; sortOrder: string; active: boolean;
}
export const emptySportForm: SportFormState = { code: '', name: '', activityType: 'OTHER', keywords: '', icon: '', sortOrder: '0', active: true };

export const formFromSport = (item: SportItem): SportFormState => ({
  code: item.code, name: item.name, activityType: item.activityType, keywords: (item.keywords ?? []).join(', '),
  icon: item.icon ?? '', sortOrder: String(item.sortOrder), active: item.active,
});

/** Mã bộ môn tự sinh từ tên: bỏ dấu, viết hoa, nối bằng "_". */
export function codeFromSportName(name: string) {
  return name.normalize('NFD').replace(/\p{M}+/gu, '').replace(/đ/gi, 'D').toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
}

/** Kiểm tra form; trả về lỗi đầu tiên (tiếng Việt) hoặc null. */
export function validateSportForm(form: SportFormState, existing: SportItem[], editingId?: number | null): string | null {
  const code = form.code.trim().toUpperCase() || codeFromSportName(form.name);
  if (!form.name.trim()) return 'Nhập tên bộ môn.';
  if (!code) return 'Tên bộ môn cần có chữ hoặc số để tạo mã.';
  if (code === ALL_SPORTS_CODE) return 'Mã ALL dành riêng cho tài liệu dùng chung.';
  if (!/^[A-Z0-9_]{2,40}$/.test(code)) return 'Mã 2–40 ký tự, chỉ gồm chữ không dấu, số, dấu _.';
  if (!editingId && existing.some((item) => item.code.toUpperCase() === code)) return 'Mã bộ môn đã tồn tại.';
  const order = Number(form.sortOrder);
  if (form.sortOrder.trim() && (!Number.isInteger(order) || order < 0 || order > 999)) return 'Thứ tự là số nguyên 0–999.';
  return null;
}

export function toSportInput(form: SportFormState): SportInput {
  return {
    code: form.code.trim().toUpperCase() || codeFromSportName(form.name),
    name: form.name.trim(),
    activityType: form.activityType,
    keywords: form.keywords.split(',').map((keyword) => keyword.trim()).filter(Boolean).join(', '),
    icon: form.icon.trim() || null,
    sortOrder: form.sortOrder.trim() ? Number(form.sortOrder) : 0,
    active: form.active,
  };
}

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

type StatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'ACTIVE', label: 'Đang dùng' },
  { value: 'INACTIVE', label: 'Ngừng dùng' },
];

/** Quản lý danh mục bộ môn: app lấy danh sách này ở bước 5 tạo lộ trình và khi gắn tài liệu. */
export default function AdminSportsPage() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const role = useUserStore((state) => state.role);
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const isAdmin = role === 'ROLE_ADMIN';

  const list = useQuery({ queryKey: QUERY_KEY, queryFn: sportAdminService.listAll, enabled: isAdmin });
  const all = useMemo(() => list.data ?? [], [list.data]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [editing, setEditing] = useState<SportItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<SportFormState>(emptySportForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return all.filter((item) => {
      if (statusFilter === 'ACTIVE' && !item.active) return false;
      if (statusFilter === 'INACTIVE' && item.active) return false;
      return !term || `${item.name} ${item.code} ${item.keywords.join(' ')}`.toLowerCase().includes(term);
    });
  }, [all, query, statusFilter]);
  const activeCount = all.filter((item) => item.active).length;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ['sports'] });
  };
  const save = useMutation({
    mutationFn: async () => (editing ? sportAdminService.update(editing.id, toSportInput(form)) : sportAdminService.create(toSportInput(form))),
    onSuccess: async (saved) => {
      setFormOpen(false);
      setNotice({ type: 'success', text: `${editing ? 'Đã cập nhật' : 'Đã thêm'} bộ môn ${saved.name}.` });
      invalidate();
    },
    onError: (error) => setFormError(errorMessage(error, 'Không lưu được bộ môn.')),
  });
  const toggleActive = useMutation({
    mutationFn: (item: SportItem) => sportAdminService.setActive(item.id, !item.active),
    onSuccess: (saved) => { setNotice({ type: 'success', text: `${saved.active ? 'Đã dùng lại' : 'Đã ngừng dùng'} ${saved.name}.` }); invalidate(); },
    onError: (error) => setNotice({ type: 'error', text: errorMessage(error, 'Không cập nhật được bộ môn.') }),
  });

  const openCreate = () => {
    setEditing(null); setForm(emptySportForm); setFormError(null); setPendingDeactivate(false); setNotice(null); setFormOpen(true);
  };
  const openEdit = (item: SportItem) => {
    setEditing(item); setForm(formFromSport(item)); setFormError(null); setPendingDeactivate(false); setFormOpen(true);
  };
  const closeForm = () => { setFormOpen(false); setPendingDeactivate(false); };
  const submit = () => {
    const error = validateSportForm(form, all, editing?.id ?? null);
    setFormError(error);
    if (!error) save.mutate();
  };
  const set = <K extends keyof SportFormState>(key: K, value: SportFormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  if (!isAdmin) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.denied}>
          <View style={styles.deniedIcon}><Ionicons name="lock-closed-outline" size={26} color={colors.textSecondary} /></View>
          <Text style={styles.deniedTitle}>Chỉ dành cho quản trị viên</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: colors.surface }}>
        <AdminHeader
          icon="basketball-outline"
          identity={`Quản trị viên · ${username || 'admin'}`}
          onLogout={() => void logout()}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}
        refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.primary} />}
        keyboardShouldPersistTaps="handled"
      >
        <AdminPageHeading
          title="Bộ môn"
          subtitle="Danh mục dùng ở bước 5 khi tạo lộ trình và khi gắn tài liệu."
          action={(
            <Pressable onPress={openCreate} style={styles.addButton} accessibilityRole="button" accessibilityLabel="Thêm bộ môn" testID="add-sport">
              <Ionicons name="add" size={20} color={colors.textInverse} />
              <Text style={styles.addText}>Thêm</Text>
            </Pressable>
          )}
        />

        <StatRow
          items={[
            { label: 'Đang dùng', value: activeCount, tone: 'success', icon: 'checkmark-circle-outline' },
            { label: 'Ngừng dùng', value: all.length - activeCount, tone: 'muted', icon: 'pause-circle-outline' },
            { label: 'Tổng', value: all.length, tone: 'primary', icon: 'basketball-outline' },
          ]}
        />

        {notice ? <Notice type={notice.type} text={notice.text} /> : null}

        <SearchField value={query} onChangeText={setQuery} placeholder="Tìm theo tên, mã, từ khoá" />

        <View style={styles.chipRow}>
          {STATUS_FILTERS.map((filter) => (
            <FilterChip
              key={filter.value}
              label={filter.label}
              active={statusFilter === filter.value}
              onPress={() => setStatusFilter(filter.value)}
              tone={filter.value === 'INACTIVE' ? 'muted' : 'primary'}
            />
          ))}
        </View>

        {list.isPending ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
        {list.isError ? <Notice type="error" text="Không tải được danh mục bộ môn. Kéo xuống để thử lại." /> : null}

        {!list.isPending && !visible.length ? (
          <EmptyState
            title={all.length ? 'Không có bộ môn phù hợp' : 'Chưa có bộ môn nào'}
            message={all.length ? 'Thử từ khoá khác hoặc bỏ bộ lọc trạng thái.' : 'Bấm “Thêm” để tạo bộ môn đầu tiên.'}
          />
        ) : null}

        {visible.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => openEdit(item)}
            accessibilityRole="button"
            accessibilityLabel={`Sửa ${item.name}`}
          >
            <SectionCard style={!item.active ? styles.cardInactive : undefined}>
              <View style={styles.cardHead}>
                <View style={styles.cardIcon}>
                  <Ionicons name={item.active ? 'basketball-outline' : 'basketball'} size={19} color={item.active ? colors.primary : colors.textSecondary} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {item.code} · {ACTIVITY_TYPES.find((type) => type.value === item.activityType)?.label ?? item.activityType} · #{item.sortOrder}
                  </Text>
                </View>
                <Pressable
                  onPress={(event) => { event.stopPropagation(); toggleActive.mutate(item); }}
                  hitSlop={6}
                  style={styles.rowAction}
                  accessibilityRole="button"
                  accessibilityLabel={item.active ? 'Ngừng dùng' : 'Dùng lại'}
                >
                  {toggleActive.isPending && toggleActive.variables?.id === item.id
                    ? <ActivityIndicator size="small" color={colors.textSecondary} />
                    : <Ionicons name={item.active ? 'pause-circle-outline' : 'play-circle-outline'} size={22} color={colors.textSecondary} />}
                </Pressable>
              </View>

              <View style={styles.badgeRow}>
                <StatusPill
                  label={item.active ? 'Đang dùng' : 'Ngừng dùng'}
                  tone={item.active ? 'success' : 'muted'}
                  icon={item.active ? 'checkmark-circle' : 'pause-circle'}
                />
                {item.keywords.slice(0, 3).map((keyword) => <StatusPill key={keyword} label={keyword} tone="muted" />)}
                {item.keywords.length > 3 ? <StatusPill label={`+${item.keywords.length - 3}`} tone="muted" /> : null}
              </View>
            </SectionCard>
          </Pressable>
        ))}
      </ScrollView>

      <AppModal visible={formOpen} animationType="slide" onRequestClose={closeForm}>
        <SafeAreaProvider>
          <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Pressable onPress={closeForm} hitSlop={8} style={styles.modalIconButton} accessibilityRole="button" accessibilityLabel="Đóng">
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
              <Text style={styles.modalTitle}>{editing ? 'Sửa bộ môn' : 'Thêm bộ môn'}</Text>
              <View style={styles.modalIconButton} />
            </View>

            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <FormField label="Tên bộ môn" required>
                <FormInput
                  value={form.name}
                  onChangeText={(value) => set('name', value)}
                  placeholder="Ví dụ: Leo núi"
                  testID="sport-name"
                />
              </FormField>

              {editing ? (
                <FormField label="Mã bộ môn" hint={`${editing.code} · không đổi được sau khi tạo.`}>
                  <FormInput value={editing.code} editable={false} />
                </FormField>
              ) : (
                <FormField label="Mã bộ môn" hint="Để trống sẽ tự tạo từ tên.">
                  <FormInput
                    value={form.code}
                    onChangeText={(value) => set('code', value)}
                    placeholder="Ví dụ: CLIMBING"
                    autoCapitalize="characters"
                  />
                </FormField>
              )}

              <FormField label="Loại hoạt động" required hint="Gửi kèm khung giờ khi tạo lộ trình.">
                <View style={styles.chipRow}>
                  {ACTIVITY_TYPES.map((type) => (
                    <FilterChip
                      key={type.value}
                      label={type.label}
                      active={form.activityType === type.value}
                      onPress={() => set('activityType', type.value)}
                    />
                  ))}
                </View>
              </FormField>

              <FormField label="Từ khoá nhận diện" hint="Cách nhau dấu phẩy, không dấu. Ví dụ: leo nui, climbing.">
                <FormInput
                  value={form.keywords}
                  onChangeText={(value) => set('keywords', value)}
                  placeholder="leo nui, climbing, hiking"
                  testID="sport-keywords"
                />
              </FormField>

              <View style={styles.fieldRow}>
                <FormField label="Icon Ionicons" style={styles.flex}>
                  <FormInput value={form.icon} onChangeText={(value) => set('icon', value)} placeholder="trail-sign-outline" />
                </FormField>
                <FormField label="Thứ tự" style={styles.orderField}>
                  <FormInput value={form.sortOrder} onChangeText={(value) => set('sortOrder', value)} keyboardType="number-pad" placeholder="0" />
                </FormField>
              </View>

              <View style={styles.switchRow}>
                <View style={styles.flex}>
                  <Text style={styles.switchTitle}>Đang dùng</Text>
                  <Text style={styles.switchHint}>Tắt để ẩn khỏi app; tài liệu đã gắn vẫn được giữ.</Text>
                </View>
                <Switch
                  value={form.active}
                  onValueChange={(value) => {
                    if (!value) setPendingDeactivate(true);
                    else { setPendingDeactivate(false); set('active', true); }
                  }}
                  trackColor={{ true: colors.success, false: colors.borderStrong }}
                  thumbColor={colors.surface}
                />
              </View>

              {pendingDeactivate ? (
                <InlineConfirm
                  message="Bộ môn sẽ bị ẩn khỏi app sau khi lưu. Tiếp tục?"
                  confirmLabel="Ngừng dùng"
                  loading={save.isPending}
                  onConfirm={() => { set('active', false); setPendingDeactivate(false); }}
                  onCancel={() => setPendingDeactivate(false)}
                />
              ) : null}

              {formError ? <Text style={styles.formError} testID="sport-form-error">{formError}</Text> : null}

              <Pressable
                onPress={submit}
                disabled={save.isPending}
                style={[styles.saveButton, save.isPending && styles.dim]}
                accessibilityRole="button"
                testID="save-sport"
              >
                {save.isPending
                  ? <ActivityIndicator color={colors.textInverse} />
                  : <Ionicons name="checkmark" size={18} color={colors.textInverse} />}
                <Text style={styles.saveText}>{editing ? 'Lưu thay đổi' : 'Thêm bộ môn'}</Text>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </SafeAreaProvider>
      </AppModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1, minWidth: 0 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },

  denied: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  deniedIcon: {
    width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  deniedTitle: { ...typography.heading3, color: colors.textPrimary, textAlign: 'center' },

  addButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.primary,
  },
  addText: { color: colors.textInverse, fontSize: 14, fontWeight: '700' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  loading: { marginVertical: spacing.xxl },

  cardInactive: { opacity: 0.65 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cardIcon: {
    width: 40, height: 40, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  cardTitle: { ...typography.heading3, color: colors.textPrimary },
  cardMeta: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },

  modalHeader: {
    minHeight: 56, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  modalIconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  modalTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1, textAlign: 'center' },
  modalContent: { padding: spacing.lg, paddingBottom: 40, gap: spacing.lg },

  fieldRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  orderField: { width: 104 },

  switchRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  switchTitle: { ...typography.label, fontWeight: '700', color: colors.textPrimary },
  switchHint: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },

  formError: { ...typography.caption, color: colors.error, fontWeight: '600' },

  saveButton: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    borderRadius: radius.md, backgroundColor: colors.primary,
  },
  saveText: { color: colors.textInverse, ...typography.button },
  dim: { opacity: 0.6 },
});
