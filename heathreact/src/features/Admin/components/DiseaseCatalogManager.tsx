import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { adminDiseaseService, type DiseaseCreateInput, type DiseaseUpdateInput } from '@/api/services/admin.service';
import type { Disease, RiskSeverity } from '@/api/services/doctor.service';
import AppModal from '@/components/ui/AppModal';
import {
  EmptyState,
  FilterChip,
  FormField,
  FormInput,
  InlineConfirm,
  Notice,
  PrimaryAction,
  SearchField,
  SectionCard,
  StatRow,
  StatusPill,
  type UiTone,
} from '@/components/ui/AdminUI';
import { Pressable } from '@/components/ui/Pressable';
import { navigationService } from '@/routes';
import { useUserStore } from '@/stores/user';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';
import { SEVERITY_LABELS } from '@/utils/doctorReview';

export const DISEASE_QUERY_KEY = ['admin', 'diseases'] as const;
const SEVERITIES: RiskSeverity[] = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'];
type StatusFilter = 'active' | 'review' | 'inactive' | 'all';
const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'active', label: 'Đang dùng' },
  { value: 'review', label: 'Cần bác sĩ' },
  { value: 'inactive', label: 'Ngưng dùng' },
  { value: 'all', label: 'Tất cả' },
];
const SEVERITY_TONES: Record<RiskSeverity, UiTone> = { LOW: 'success', MODERATE: 'warning', HIGH: 'error', CRITICAL: 'error' };

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

/** Lọc + tìm kiếm phía client (API trả về toàn bộ danh sách). */
export function filterDiseases(items: Disease[], query: string, status: StatusFilter) {
  const q = normalize(query);
  return items
    .filter((item) => status === 'all' || (status === 'inactive' ? !item.active : item.active && (status !== 'review' || item.doctorRequired)))
    .filter((item) => !q || normalize(`${item.name} ${item.code} ${item.specialty ?? ''}`).includes(q))
    .sort((a, b) => Number(b.active) - Number(a.active) || b.priority - a.priority || a.name.localeCompare(b.name, 'vi'));
}

export type FormState = { code: string; name: string; specialty: string; description: string; severity: RiskSeverity; doctorRequired: boolean; roadmapConfirmationRequired: boolean; aiAllowed: boolean; priority: string };
const emptyForm: FormState = { code: '', name: '', specialty: '', description: '', severity: 'LOW', doctorRequired: false, roadmapConfirmationRequired: false, aiAllowed: true, priority: '0' };

/** Kiểm tra form thêm/sửa bệnh. Trả về map lỗi theo field (rỗng = hợp lệ). Khi sửa truyền `editingCode` để bỏ qua mã của chính bệnh đó. */
export function validateDiseaseForm(form: FormState, existing: Disease[], editingCode?: string): Record<string, string> {
  const errors: Record<string, string> = {};
  const code = form.code.trim().toUpperCase();
  const ownCode = editingCode?.trim().toUpperCase();
  if (!code) errors.code = 'Nhập mã bệnh.';
  else if (!/^[A-Z0-9_]{2,40}$/.test(code)) errors.code = 'Mã 2–40 ký tự, chỉ gồm chữ không dấu, số, dấu _.';
  else if (existing.some((item) => item.code.toUpperCase() === code && item.code.toUpperCase() !== ownCode)) errors.code = 'Mã bệnh đã tồn tại.';
  if (!form.name.trim()) errors.name = 'Nhập tên bệnh.';
  else if (form.name.trim().length > 160) errors.name = 'Tên tối đa 160 ký tự.';
  if (form.specialty.length > 120) errors.specialty = 'Chuyên khoa tối đa 120 ký tự.';
  const priority = Number(form.priority);
  if (!Number.isInteger(priority) || priority < 0 || priority > 100) errors.priority = 'Ưu tiên là số nguyên 0–100.';
  return errors;
}

function toInput(form: FormState): DiseaseCreateInput {
  return {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    specialty: form.specialty.trim() || null,
    description: form.description.trim() || null,
    severity: form.severity,
    doctorRequired: form.doctorRequired,
    roadmapConfirmationRequired: form.roadmapConfirmationRequired,
    aiAllowed: form.aiAllowed,
    priority: Number(form.priority),
  };
}

/** Body PUT: giữ nguyên các trường chi tiết không có trong form để không làm mất dữ liệu. */
function toUpdateInput(form: FormState, disease: Disease, active?: boolean): DiseaseUpdateInput {
  const { code: _code, ...rest } = toInput(form);
  return {
    ...rest,
    symptoms: disease.symptoms ?? null,
    causes: disease.causes ?? null,
    riskFactors: disease.riskFactors ?? null,
    careGuidance: disease.careGuidance ?? null,
    referenceSource: disease.referenceSource ?? null,
    specialInstructions: disease.specialInstructions ?? null,
    active: active ?? disease.active,
  };
}

const formFromDisease = (disease: Disease): FormState => ({
  code: disease.code,
  name: disease.name,
  specialty: disease.specialty ?? '',
  description: disease.description ?? '',
  severity: disease.severity,
  doctorRequired: disease.doctorRequired,
  roadmapConfirmationRequired: disease.roadmapConfirmationRequired,
  aiAllowed: disease.aiAllowed,
  priority: String(disease.priority),
});

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/**
 * Quản lý danh mục bệnh lý dùng chung cho Admin (`/admin/diseases`) và bác sĩ (`/doctor?tab=diseases`):
 * thêm, sửa, xoá mềm (có dùng lại) và xem thống kê.
 */
export default function DiseaseCatalogManager() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Disease | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [restoreId, setRestoreId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const list = useQuery({ queryKey: DISEASE_QUERY_KEY, queryFn: adminDiseaseService.list });
  const all = useMemo(() => list.data ?? [], [list.data]);
  const visible = useMemo(() => filterDiseases(all, query, status), [all, query, status]);
  const stats = {
    active: all.filter((item) => item.active).length,
    review: all.filter((item) => item.active && item.doctorRequired).length,
    inactive: all.filter((item) => !item.active).length,
  };

  const deactivate = useMutation({
    mutationFn: (id: number) => adminDiseaseService.deactivate(id),
    onSuccess: (_result, id) => {
      setConfirmId(null);
      setNotice({ type: 'success', text: `Đã xoá ${all.find((item) => item.id === id)?.name ?? 'bệnh'} (có thể dùng lại ở bộ lọc “Ngưng dùng”).` });
      void queryClient.invalidateQueries({ queryKey: DISEASE_QUERY_KEY });
    },
    onError: (error) => setNotice({ type: 'error', text: errorMessage(error, 'Không xoá được bệnh.') }),
  });

  const restore = useMutation({
    mutationFn: (disease: Disease) => adminDiseaseService.update(disease.id, toUpdateInput(formFromDisease(disease), disease, true)),
    onSuccess: (updated) => {
      setRestoreId(null);
      setNotice({ type: 'success', text: `Đã dùng lại ${updated.name}.` });
      void queryClient.invalidateQueries({ queryKey: DISEASE_QUERY_KEY });
    },
    onError: (error) => { setRestoreId(null); setNotice({ type: 'error', text: errorMessage(error, 'Không dùng lại được bệnh.') }); },
  });

  const openCreate = () => { setNotice(null); setEditing(null); setFormOpen(true); };
  const openEdit = (disease: Disease) => { setNotice(null); setEditing(disease); setConfirmId(null); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); };
  const role = useUserStore((state) => state.role);
  // Mở Kho tri thức và lọc sẵn theo bệnh này để xem tài liệu dinh dưỡng/tập luyện đã gắn.
  const openKnowledge = (disease: Disease) => navigationService.navigate(
    role === 'ROLE_DOCTOR' ? 'DoctorKnowledge' : 'AdminKnowledge',
    { diseaseCode: disease.code },
  );

  return (
    <>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={colors.primary} />}
      >
        <View style={styles.headingRow}>
          <View style={styles.headingCopy}>
            <Text style={styles.headingTitle}>Danh mục bệnh lý</Text>
            <Text style={styles.headingSubtitle}>Bệnh bật “Cần bác sĩ” sẽ khiến lộ trình của người dùng chờ bác sĩ duyệt.</Text>
          </View>
          <Pressable onPress={openCreate} style={styles.addButton} accessibilityRole="button" accessibilityLabel="Thêm bệnh">
            <Ionicons name="add" size={18} color={colors.textInverse} />
            <Text style={styles.addText}>Thêm</Text>
          </Pressable>
        </View>

        <StatRow
          items={[
            { label: 'Đang dùng', value: stats.active, tone: 'primary', icon: 'checkmark-circle-outline' },
            { label: 'Cần bác sĩ', value: stats.review, tone: 'warning', icon: 'medkit-outline' },
            { label: 'Ngưng dùng', value: stats.inactive, tone: 'muted', icon: 'archive-outline' },
          ]}
        />

        {notice ? <Notice type={notice.type} text={notice.text} /> : null}

        <SearchField value={query} onChangeText={setQuery} placeholder="Tìm tên, mã hoặc chuyên khoa" testID="disease-search" />

        <View style={styles.filterRow}>
          {FILTERS.map((filter) => (
            <FilterChip key={filter.value} label={filter.label} active={status === filter.value} onPress={() => setStatus(filter.value)} />
          ))}
        </View>

        {list.isPending ? (
          <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>
        ) : list.isError ? (
          <Notice type="error" text="Không tải được danh mục bệnh. Kéo xuống để thử lại." />
        ) : visible.length === 0 ? (
          <EmptyState
            title={all.length === 0 ? 'Chưa có bệnh nào' : 'Không có bệnh phù hợp'}
            message={all.length === 0 ? 'Bấm “Thêm” để tạo bệnh đầu tiên.' : 'Thử từ khóa khác hoặc đổi bộ lọc trạng thái.'}
          />
        ) : (
          <View style={styles.list}>
            {visible.map((disease) => (
              <DiseaseRow
                key={disease.id}
                disease={disease}
                confirming={confirmId === disease.id}
                restoring={restoreId === disease.id && restore.isPending}
                busy={deactivate.isPending && deactivate.variables === disease.id}
                onEdit={() => openEdit(disease)}
                onAskDeactivate={() => { setNotice(null); setRestoreId(null); setConfirmId(disease.id); }}
                onCancel={() => setConfirmId(null)}
                onConfirm={() => deactivate.mutate(disease.id)}
                onRestore={() => { setNotice(null); setConfirmId(null); setRestoreId(disease.id); restore.mutate(disease); }}
                onOpenKnowledge={() => openKnowledge(disease)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <DiseaseFormModal
        visible={formOpen}
        disease={editing}
        existing={all}
        onClose={closeForm}
        onSaved={(saved, created) => {
          closeForm();
          setStatus(created ? 'active' : 'all');
          setNotice({ type: 'success', text: created ? `Đã thêm bệnh ${saved.name}.` : `Đã cập nhật bệnh ${saved.name}.` });
          void queryClient.invalidateQueries({ queryKey: DISEASE_QUERY_KEY });
        }}
      />
    </>
  );
}

function DiseaseRow({ disease, confirming, restoring, busy, onEdit, onAskDeactivate, onCancel, onConfirm, onRestore, onOpenKnowledge }: {
  disease: Disease; confirming: boolean; restoring: boolean; busy: boolean; onEdit: () => void; onAskDeactivate: () => void; onCancel: () => void; onConfirm: () => void; onRestore: () => void; onOpenKnowledge: () => void;
}) {
  return (
    <SectionCard style={disease.active ? undefined : styles.rowInactive}>
      <View style={styles.rowHeader}>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{disease.name}</Text>
          <Text style={styles.rowMeta} numberOfLines={1}>
            {disease.code} · {disease.specialty || 'Chưa gán chuyên khoa'} · ưu tiên {disease.priority}
          </Text>
        </View>
        <Pressable onPress={onEdit} hitSlop={8} style={styles.iconButton} accessibilityRole="button" accessibilityLabel={`Sửa ${disease.name}`}>
          <Ionicons name="create-outline" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <View style={styles.pills}>
        <StatusPill label={disease.active ? 'Đang dùng' : 'Ngưng dùng'} tone={disease.active ? 'success' : 'muted'} />
        {disease.doctorRequired ? <StatusPill label="Cần bác sĩ duyệt" tone="warning" icon="medkit-outline" /> : <StatusPill label="Tự động" tone="success" icon="flash-outline" />}
        {disease.roadmapConfirmationRequired ? <StatusPill label="Xác nhận lộ trình" tone="info" /> : null}
        <StatusPill label={disease.aiAllowed ? 'AI tự tạo lộ trình' : 'AI không tự tạo'} tone={disease.aiAllowed ? 'primary' : 'error'} />
      </View>

      {disease.description ? <Text style={styles.description} numberOfLines={2}>{disease.description}</Text> : null}

      <Pressable onPress={onOpenKnowledge} style={styles.archiveButton} accessibilityRole="button" accessibilityLabel={`Kho tri thức của ${disease.name}`}>
        <Ionicons name="library-outline" size={16} color={colors.primary} />
        <Text style={[styles.archiveText, styles.restoreText]}>Kho tri thức</Text>
      </Pressable>

      {disease.active ? (
        confirming ? (
          <View style={styles.confirmBox}>
            <Text style={styles.confirmText}>Xoá “{disease.name}”? Bệnh sẽ bị ẩn khỏi danh mục cho người dùng chọn, có thể dùng lại sau.</Text>
            <View style={styles.confirmActions}>
              <Pressable onPress={onCancel} disabled={busy} style={styles.ghostButton} accessibilityRole="button">
                <Text style={styles.ghostText}>Huỷ</Text>
              </Pressable>
              <Pressable
                onPress={onConfirm}
                disabled={busy}
                style={styles.dangerButton}
                accessibilityRole="button"
                accessibilityLabel={`Xác nhận xoá ${disease.name}`}
              >
                {busy ? <ActivityIndicator size="small" color={colors.textInverse} /> : <Text style={styles.dangerText}>Xoá</Text>}
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.rowActions}>
            <Pressable onPress={onEdit} style={styles.archiveButton} accessibilityRole="button" accessibilityLabel={`Chỉnh sửa ${disease.name}`}>
              <Ionicons name="create-outline" size={16} color={colors.textSecondary} />
              <Text style={styles.archiveText}>Sửa</Text>
            </Pressable>
            <Pressable onPress={onAskDeactivate} style={styles.archiveButton} accessibilityRole="button" accessibilityLabel={`Xoá ${disease.name}`}>
              <Ionicons name="trash-outline" size={16} color={colors.error} />
              <Text style={[styles.archiveText, styles.deleteText]}>Xoá</Text>
            </Pressable>
          </View>
        )
      ) : (
        <Pressable onPress={onRestore} disabled={restoring} style={styles.archiveButton} accessibilityRole="button" accessibilityLabel={`Dùng lại ${disease.name}`}>
          {restoring ? <ActivityIndicator size="small" color={colors.primary} /> : <Ionicons name="refresh-outline" size={16} color={colors.primary} />}
          <Text style={[styles.archiveText, styles.restoreText]}>Dùng lại</Text>
        </Pressable>
      )}
    </SectionCard>
  );
}

function DiseaseFormModal({ visible, disease, existing, onClose, onSaved }: { visible: boolean; disease: Disease | null; existing: Disease[]; onClose: () => void; onSaved: (disease: Disease, created: boolean) => void }) {
  return (
    <AppModal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Modal là cửa sổ native riêng: cần SafeAreaProvider để tránh header (nút X) nằm dưới thanh trạng thái. */}
      <SafeAreaProvider>
        {visible ? <DiseaseForm disease={disease} existing={existing} onClose={onClose} onSaved={onSaved} /> : null}
      </SafeAreaProvider>
    </AppModal>
  );
}

function DiseaseForm({ disease, existing, onClose, onSaved }: { disease: Disease | null; existing: Disease[]; onClose: () => void; onSaved: (disease: Disease, created: boolean) => void }) {
  const insets = useSafeAreaInsets();
  const initial = useMemo(() => (disease ? formFromDisease(disease) : emptyForm), [disease]);
  const [form, setForm] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key as string]) setErrors((current) => { const next = { ...current }; delete next[key as string]; return next; });
  };

  const save = useMutation({
    mutationFn: (state: FormState) => (disease
      ? adminDiseaseService.update(disease.id, toUpdateInput(state, disease))
      : adminDiseaseService.create(toInput(state))),
    onSuccess: (saved) => onSaved(saved, !disease),
    onError: (error) => {
      if (error instanceof ApiError && Object.keys(error.validationErrors).length) setErrors(error.validationErrors);
      setServerError(errorMessage(error, disease ? 'Không lưu được thay đổi.' : 'Không thêm được bệnh.'));
    },
  });

  const submit = () => {
    const found = validateDiseaseForm(form, existing, disease?.code);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length === 0) save.mutate(form);
  };

  const dirty = useMemo(() => Object.keys(form).some((key) => form[key as keyof FormState] !== initial[key as keyof FormState]), [form, initial]);
  const requestClose = () => { if (dirty) setDiscardOpen(true); else onClose(); };

  return (
    <SafeAreaView style={styles.modalScreen} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <View style={styles.modalHeader}>
          <Pressable onPress={requestClose} hitSlop={10} style={styles.iconButton} accessibilityRole="button" accessibilityLabel="Đóng">
            <Ionicons name="close" size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.modalTitle}>{disease ? 'Sửa bệnh' : 'Thêm bệnh'}</Text>
          <View style={styles.iconButton} />
        </View>

        <ScrollView contentContainerStyle={[styles.modalContent, { paddingBottom: insets.bottom + spacing.xl }]} keyboardShouldPersistTaps="handled">
          {discardOpen ? (
            <InlineConfirm
              message="Bỏ các thay đổi đã nhập?"
              confirmLabel="Bỏ thay đổi"
              destructive
              onConfirm={onClose}
              onCancel={() => setDiscardOpen(false)}
            />
          ) : null}

          <FormField label="Tên bệnh" required error={errors.name}>
            <FormInput testID="disease-name" value={form.name} onChangeText={(v) => set('name', v)} placeholder="Ví dụ: Tăng huyết áp" />
          </FormField>

          <FormField label="Mã bệnh" required hint={disease ? `${disease.code} · không đổi được sau khi tạo.` : 'Chữ in hoa không dấu, ví dụ HYPERTENSION'} error={errors.code}>
            <FormInput testID="disease-code" value={form.code} onChangeText={(v) => set('code', v.toUpperCase())} editable={!disease} autoCapitalize="characters" autoCorrect={false} placeholder="HYPERTENSION" />
          </FormField>

          <FormField label="Chuyên khoa" error={errors.specialty}>
            <FormInput testID="disease-specialty" value={form.specialty} onChangeText={(v) => set('specialty', v)} placeholder="Ví dụ: Tim mạch" />
          </FormField>

          <FormField label="Mô tả / lưu ý" hint="Nên làm và cần tránh khi mắc bệnh này.">
            <FormInput testID="disease-description" value={form.description} onChangeText={(v) => set('description', v)} multiline maxLength={5000} placeholder="Nên: đi bộ nhanh 30 phút/ngày… Tránh: nín thở khi nâng tạ…" />
          </FormField>

          <FormField label="Mức độ rủi ro">
            <View style={styles.filterRow}>
              {SEVERITIES.map((severity) => (
                <FilterChip
                  key={severity}
                  label={SEVERITY_LABELS[severity]}
                  active={form.severity === severity}
                  onPress={() => set('severity', severity)}
                  tone={SEVERITY_TONES[severity]}
                />
              ))}
            </View>
          </FormField>

          <View style={styles.switchGroup}>
            <Text style={styles.groupLabel}>Quy định duyệt</Text>
            <SwitchRow testID="switch-doctor-required" title="Cần bác sĩ duyệt" description="Lộ trình của người dùng có bệnh này phải chờ bác sĩ duyệt." value={form.doctorRequired} onChange={(v) => set('doctorRequired', v)} />
            <SwitchRow testID="switch-roadmap-confirmation" title="Bác sĩ xác nhận lộ trình" description="Bác sĩ phải xác nhận lộ trình trước khi người dùng bắt đầu." value={form.roadmapConfirmationRequired} onChange={(v) => set('roadmapConfirmationRequired', v)} />
            <SwitchRow testID="switch-ai-allowed" title="Cho phép AI tự tạo lộ trình" description="Tắt nếu bệnh này không được để AI tự lập kế hoạch." value={form.aiAllowed} onChange={(v) => set('aiAllowed', v)} />
          </View>

          <FormField label="Mức ưu tiên (0–100)" hint="Số lớn hơn được ưu tiên hiển thị trước." error={errors.priority}>
            <FormInput testID="disease-priority" value={form.priority} onChangeText={(v) => set('priority', v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={3} />
          </FormField>

          {serverError ? <Notice type="error" text={serverError} /> : null}

          <PrimaryAction label={disease ? 'Lưu thay đổi' : 'Lưu bệnh'} accessibilityLabel={disease ? 'Lưu thay đổi' : 'Lưu bệnh'} onPress={submit} loading={save.isPending} icon="checkmark" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SwitchRow({ testID, title, description, value, onChange }: { testID: string; title: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchCopy}>
        <Text style={styles.switchTitle}>{title}</Text>
        <Text style={styles.switchDescription}>{description}</Text>
      </View>
      <Switch testID={testID} value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.borderStrong }} thumbColor={colors.textInverse} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },

  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  headingCopy: { flex: 1, minWidth: 0, gap: 4 },
  headingTitle: { ...typography.heading2, color: colors.textPrimary },
  headingSubtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19 },

  addButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.primary, ...shadows.card },
  addText: { color: colors.textInverse, fontSize: 14, fontWeight: '700' },

  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  loading: { paddingVertical: spacing.xxl, alignItems: 'center' },
  list: { gap: spacing.md },

  rowInactive: { opacity: 0.72 },
  rowHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { ...typography.heading3, color: colors.textPrimary },
  rowMeta: { color: colors.textSecondary, fontSize: 12 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  description: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },

  archiveButton: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm },
  archiveText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  rowActions: { flexDirection: 'row', gap: spacing.sm },
  deleteText: { color: colors.error },
  restoreText: { color: colors.primary },

  confirmBox: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.errorSoft },
  confirmText: { color: colors.error, fontSize: 13, lineHeight: 19 },
  confirmActions: { flexDirection: 'row', gap: spacing.sm },
  ghostButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  ghostText: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  dangerButton: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.error },
  dangerText: { color: colors.textInverse, fontSize: 13, fontWeight: '700' },

  modalScreen: { flex: 1, backgroundColor: colors.background },
  modalHeader: { minHeight: 56, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  modalTitle: { ...typography.heading3, color: colors.textPrimary },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  modalContent: { padding: spacing.lg, gap: spacing.lg },

  switchGroup: { gap: spacing.sm },
  groupLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  switchCopy: { flex: 1, minWidth: 0, gap: 2 },
  switchTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  switchDescription: { color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
});
