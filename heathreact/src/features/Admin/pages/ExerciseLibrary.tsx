import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { adminDiseaseService } from '@/api/services/admin.service';
import { doctorService } from '@/api/services/doctor.service';
import { exerciseAdminService, type ExerciseItem } from '@/api/services/exercise-admin.service';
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
import {
  DIFFICULTIES, difficultyLabel, emptyExerciseForm, formFromExercise, toExerciseInput, validateExerciseForm,
  type ExerciseFormState,
} from './exerciseForm';

type Filter = 'ACTIVE' | 'INACTIVE' | 'ALL';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ACTIVE', label: 'Đang dùng' },
  { value: 'INACTIVE', label: 'Ngừng dùng' },
  { value: 'ALL', label: 'Tất cả' },
];

const errorMessage = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback);

/** Thư viện bài tập: Admin và bác sĩ thêm / sửa bài tập, khai báo chống chỉ định theo bệnh. */
export default function ExerciseLibraryPage() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const role = useUserStore((state) => state.role);
  const username = useUserStore((state) => state.username);
  const logout = useUserStore((state) => state.logout);
  const isAdmin = role === 'ROLE_ADMIN';
  const isDoctor = role === 'ROLE_DOCTOR';
  const allowed = isAdmin || isDoctor;

  const exercises = useQuery({ queryKey: ['exercises', 'library'], queryFn: exerciseAdminService.list, enabled: allowed });
  const diseases = useQuery({
    queryKey: ['knowledge', 'disease-options', role],
    queryFn: async () => (isAdmin ? adminDiseaseService.list() : doctorService.diseases()),
    enabled: allowed,
  });
  const diseaseOptions = useMemo(() => (diseases.data ?? []).filter((item) => item.active), [diseases.data]);
  const diseaseName = (code: string) => diseaseOptions.find((item) => item.code === code)?.name ?? code;

  const [filter, setFilter] = useState<Filter>('ACTIVE');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<ExerciseItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ExerciseFormState>(emptyExerciseForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingToggle, setPendingToggle] = useState<ExerciseItem | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (exercises.data ?? [])
      .filter((item) => (filter === 'ALL' ? true : filter === 'ACTIVE' ? item.active : !item.active))
      .filter((item) => !term || `${item.name} ${item.muscleGroup} ${item.code}`.toLowerCase().includes(term));
  }, [exercises.data, filter, search]);
  const activeCount = (exercises.data ?? []).filter((item) => item.active).length;
  const withContraindication = (exercises.data ?? []).filter((item) => item.contraindicatedDiseaseCodes?.length).length;

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['exercises'] });
  const save = useMutation({
    mutationFn: async () => {
      const input = toExerciseInput(form);
      return editing ? exerciseAdminService.update(editing.id, input) : exerciseAdminService.create(input);
    },
    onSuccess: async () => { setFormOpen(false); await invalidate(); },
    onError: (error) => setFormError(errorMessage(error, 'Không lưu được bài tập.')),
  });
  const toggleActive = useMutation({
    mutationFn: async (item: ExerciseItem) => (item.active
      ? exerciseAdminService.deactivate(item.id)
      : exerciseAdminService.update(item.id, { ...toExerciseInput(formFromExercise(item)), active: true })),
    onSuccess: async (_, item) => {
      setPendingToggle(null);
      setNotice({ type: 'success', text: `${item.active ? 'Đã ngừng dùng' : 'Đã dùng lại'} ${item.name}.` });
      await invalidate();
    },
    onError: (error) => { setPendingToggle(null); setNotice({ type: 'error', text: errorMessage(error, 'Không cập nhật được bài tập.') }); },
  });

  const openCreate = () => { setEditing(null); setForm(emptyExerciseForm); setFormError(null); setFormOpen(true); };
  const openEdit = (item: ExerciseItem) => { setEditing(item); setForm(formFromExercise(item)); setFormError(null); setFormOpen(true); };
  const submit = () => {
    const error = validateExerciseForm(form);
    setFormError(error);
    if (!error) save.mutate();
  };
  const set = <K extends keyof ExerciseFormState>(key: K, value: ExerciseFormState[K]) => setForm((current) => ({ ...current, [key]: value }));
  const toggleDisease = (code: string) => set('diseaseCodes', form.diseaseCodes.includes(code) ? form.diseaseCodes.filter((item) => item !== code) : [...form.diseaseCodes, code]);

  if (!allowed) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.denied}>
          <View style={styles.deniedIcon}><Ionicons name="lock-closed-outline" size={26} color={colors.textSecondary} /></View>
          <Text style={styles.deniedTitle}>Chỉ dành cho quản trị viên và bác sĩ</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={{ paddingTop: insets.top, backgroundColor: colors.surface }}>
        <AdminHeader
          icon="barbell-outline"
          identity={`${isDoctor ? 'Bác sĩ' : 'Quản trị viên'} · ${username || ''}`}
          onLogout={() => void logout()}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 12) + 104 }]}
        refreshControl={<RefreshControl refreshing={exercises.isRefetching} onRefresh={() => void exercises.refetch()} tintColor={colors.primary} />}
        keyboardShouldPersistTaps="handled"
      >
        {isDoctor ? <Text style={styles.eyebrow}>KHU VỰC BÁC SĨ</Text> : null}

        <AdminPageHeading
          title="Thư viện bài tập"
          subtitle="Tư thế chuẩn, lỗi thường gặp và chống chỉ định theo bệnh."
          action={(
            <Pressable onPress={openCreate} style={styles.addButton} accessibilityRole="button" accessibilityLabel="Thêm bài tập" testID="add-exercise">
              <Ionicons name="add" size={20} color={colors.textInverse} />
              <Text style={styles.addText}>Thêm</Text>
            </Pressable>
          )}
        />

        <StatRow
          items={[
            { label: 'Đang dùng', value: activeCount, tone: 'success', icon: 'checkmark-circle-outline' },
            { label: 'Chống chỉ định', value: withContraindication, tone: 'warning', icon: 'warning-outline' },
            { label: 'Tổng', value: exercises.data?.length ?? 0, tone: 'primary', icon: 'barbell-outline' },
          ]}
        />

        {notice ? <Notice type={notice.type} text={notice.text} /> : null}

        <SearchField value={search} onChangeText={setSearch} placeholder="Tìm theo tên, nhóm cơ, mã" />

        <View style={styles.chipRow}>
          {FILTERS.map((item) => (
            <FilterChip
              key={item.value}
              label={item.label}
              active={filter === item.value}
              onPress={() => setFilter(item.value)}
              tone={item.value === 'INACTIVE' ? 'muted' : 'primary'}
            />
          ))}
        </View>

        {exercises.isLoading ? <ActivityIndicator color={colors.primary} style={styles.loading} /> : null}
        {exercises.error ? <Notice type="error" text={errorMessage(exercises.error, 'Không tải được thư viện bài tập.')} /> : null}

        {!exercises.isLoading && !list.length ? (
          <EmptyState
            title={exercises.data?.length ? 'Không có bài tập phù hợp' : 'Chưa có bài tập nào'}
            message={exercises.data?.length ? 'Thử từ khoá khác hoặc bỏ bộ lọc trạng thái.' : 'Bấm “Thêm” để tạo bài tập đầu tiên.'}
          />
        ) : null}

        {list.map((item) => {
          const confirming = pendingToggle?.id === item.id;
          return (
            <Pressable key={item.id} onPress={() => openEdit(item)} accessibilityRole="button" accessibilityLabel={`Sửa ${item.name}`}>
              <SectionCard style={!item.active ? styles.cardInactive : undefined}>
                <View style={styles.cardHead}>
                  <View style={styles.cardIcon}>
                    <Ionicons name="body-outline" size={19} color={item.active ? colors.primary : colors.textSecondary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.cardMeta} numberOfLines={1}>
                      {item.muscleGroup} · {difficultyLabel(item.difficulty)}{item.equipment ? ` · ${item.equipment}` : ''}
                    </Text>
                  </View>
                  <Pressable
                    onPress={(event) => { event.stopPropagation(); setNotice(null); setPendingToggle(item); }}
                    hitSlop={6}
                    style={styles.rowAction}
                    accessibilityRole="button"
                    accessibilityLabel={item.active ? 'Ngừng dùng' : 'Dùng lại'}
                  >
                    <Ionicons name={item.active ? 'pause-circle-outline' : 'play-circle-outline'} size={22} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <View style={styles.badgeRow}>
                  <StatusPill
                    label={item.active ? 'Đang dùng' : 'Ngừng dùng'}
                    tone={item.active ? 'success' : 'muted'}
                    icon={item.active ? 'checkmark-circle' : 'pause-circle'}
                  />
                  {item.sets ? <StatusPill label={`${item.sets} hiệp`} tone="muted" /> : null}
                  {item.reps ? <StatusPill label={`${item.reps} lần`} tone="muted" /> : null}
                  {item.restSeconds != null ? <StatusPill label={`nghỉ ${item.restSeconds}s`} tone="muted" /> : null}
                </View>

                {item.contraindicatedDiseaseCodes?.length ? (
                  <View style={styles.warnRow}>
                    <Ionicons name="warning-outline" size={14} color={colors.warning} />
                    <Text style={styles.warnText} numberOfLines={2}>Không dùng cho: {item.contraindicatedDiseaseCodes.map(diseaseName).join(', ')}</Text>
                  </View>
                ) : null}

                {confirming ? (
                  <InlineConfirm
                    message={item.active ? `"${item.name}" sẽ không được gợi ý cho người dùng nữa.` : `"${item.name}" sẽ được gợi ý lại.`}
                    confirmLabel={item.active ? 'Ngừng dùng' : 'Dùng lại'}
                    destructive={item.active}
                    loading={toggleActive.isPending}
                    onConfirm={() => toggleActive.mutate(item)}
                    onCancel={() => setPendingToggle(null)}
                  />
                ) : null}
              </SectionCard>
            </Pressable>
          );
        })}
      </ScrollView>

      <AppModal visible={formOpen} animationType="slide" onRequestClose={() => setFormOpen(false)}>
        {/* Modal là cửa sổ native riêng: cần SafeAreaProvider để nút X không nằm dưới thanh trạng thái. */}
        <SafeAreaProvider>
          <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Pressable onPress={() => setFormOpen(false)} hitSlop={8} style={styles.modalIconButton} accessibilityRole="button" accessibilityLabel="Đóng">
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
              <Text style={styles.modalTitle}>{editing ? 'Sửa bài tập' : 'Thêm bài tập'}</Text>
              <View style={styles.modalIconButton} />
            </View>

            <ScrollView contentContainerStyle={styles.modalContent} keyboardShouldPersistTaps="handled">
              <FormField label="Tên bài tập" required>
                <FormInput value={form.name} onChangeText={(value) => set('name', value)} placeholder="Ví dụ: Squat với ghế" testID="exercise-name" />
              </FormField>

              {editing ? (
                <FormField label="Mã bài tập" hint={`${editing.code} · không đổi được sau khi tạo.`}>
                  <FormInput value={editing.code} editable={false} />
                </FormField>
              ) : (
                <FormField label="Mã bài tập" hint="Để trống sẽ tự tạo từ tên.">
                  <FormInput value={form.code} onChangeText={(value) => set('code', value)} placeholder="Ví dụ: CHAIR_SQUAT" autoCapitalize="characters" />
                </FormField>
              )}

              <FormField label="Nhóm cơ" required>
                <FormInput value={form.muscleGroup} onChangeText={(value) => set('muscleGroup', value)} placeholder="Ví dụ: Đùi, mông" testID="exercise-muscle" />
              </FormField>

              <FormField label="Độ khó">
                <View style={styles.chipRow}>
                  {DIFFICULTIES.map((item) => (
                    <FilterChip key={item.value} label={item.label} active={form.difficulty === item.value} onPress={() => set('difficulty', item.value)} />
                  ))}
                </View>
              </FormField>

              <FormField label="Dụng cụ" hint="Để trống nếu không cần dụng cụ.">
                <FormInput value={form.equipment} onChangeText={(value) => set('equipment', value)} placeholder="Ví dụ: Ghế, dây kháng lực" />
              </FormField>

              <View style={styles.fieldRow}>
                <FormField label="Số hiệp" style={styles.flex}>
                  <FormInput value={form.sets} onChangeText={(value) => set('sets', value)} keyboardType="number-pad" placeholder="3" />
                </FormField>
                <FormField label="Số lần" style={styles.flex}>
                  <FormInput value={form.reps} onChangeText={(value) => set('reps', value)} placeholder="10-12" />
                </FormField>
                <FormField label="Nghỉ (giây)" style={styles.flex}>
                  <FormInput value={form.restSeconds} onChangeText={(value) => set('restSeconds', value)} keyboardType="number-pad" placeholder="60" />
                </FormField>
              </View>

              <FormField label="Tư thế chuẩn – hướng dẫn từng bước" required>
                <FormInput
                  value={form.instructions}
                  onChangeText={(value) => set('instructions', value)}
                  multiline
                  placeholder={'1. Đứng rộng bằng vai...\n2. Hạ hông như ngồi xuống ghế...'}
                  testID="exercise-instructions"
                />
              </FormField>

              <FormField label="Lỗi thường gặp">
                <FormInput value={form.commonMistakes} onChangeText={(value) => set('commonMistakes', value)} multiline placeholder="Ví dụ: Gối đổ vào trong, gót chân nhấc lên" />
              </FormField>

              <FormField label="Lưu ý an toàn">
                <FormInput value={form.safetyNotes} onChangeText={(value) => set('safetyNotes', value)} multiline placeholder="Ví dụ: Dừng nếu đau nhói ở gối" />
              </FormField>

              <FormField label="Chống chỉ định theo bệnh" hint="Người dùng có bệnh được chọn sẽ không được gợi ý bài này.">
                <View style={styles.chipWrap}>
                  {diseases.isLoading ? <ActivityIndicator color={colors.primary} /> : null}
                  {diseaseOptions.map((item) => (
                    <FilterChip
                      key={item.code}
                      label={item.name}
                      active={form.diseaseCodes.includes(item.code)}
                      onPress={() => toggleDisease(item.code)}
                      tone="warning"
                    />
                  ))}
                  {!diseases.isLoading && !diseaseOptions.length ? <Text style={styles.hint}>Chưa có bệnh trong danh mục.</Text> : null}
                </View>
              </FormField>

              <FormField label="Chống chỉ định khác (ghi chú)">
                <FormInput value={form.contraindications} onChangeText={(value) => set('contraindications', value)} multiline placeholder="Ví dụ: Đau gối cấp, sau phẫu thuật dưới 6 tuần" />
              </FormField>

              {editing ? (
                <View style={styles.switchRow}>
                  <View style={styles.flex}>
                    <Text style={styles.switchTitle}>Đang dùng</Text>
                    <Text style={styles.hint}>Tắt để ngừng gợi ý bài này cho người dùng.</Text>
                  </View>
                  <Switch
                    value={form.active}
                    onValueChange={(value) => set('active', value)}
                    trackColor={{ true: colors.success, false: colors.borderStrong }}
                    thumbColor={colors.surface}
                  />
                </View>
              ) : null}

              {formError ? <Text style={styles.formError} testID="exercise-form-error">{formError}</Text> : null}

              <Pressable
                onPress={submit}
                disabled={save.isPending}
                style={[styles.saveButton, save.isPending && styles.dim]}
                accessibilityRole="button"
                accessibilityLabel={editing ? 'Lưu thay đổi' : 'Thêm bài tập'}
                testID="save-exercise"
              >
                {save.isPending ? <ActivityIndicator color={colors.textInverse} /> : <Ionicons name="checkmark" size={18} color={colors.textInverse} />}
                <Text style={styles.saveText}>{editing ? 'Lưu thay đổi' : 'Thêm bài tập'}</Text>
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

  eyebrow: { ...typography.overline, color: colors.primary },

  addButton: {
    minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.lg, borderRadius: radius.md, backgroundColor: colors.primary,
  },
  addText: { color: colors.textInverse, fontSize: 14, fontWeight: '700' },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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

  warnRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
    paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: radius.sm, backgroundColor: colors.warningSoft,
  },
  warnText: { flex: 1, ...typography.caption, color: colors.textPrimary },

  modalHeader: {
    minHeight: 56, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  modalIconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  modalTitle: { ...typography.heading3, color: colors.textPrimary, flex: 1, textAlign: 'center' },
  modalContent: { padding: spacing.lg, paddingBottom: 40, gap: spacing.lg },

  fieldRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  hint: { ...typography.caption, color: colors.textSecondary },

  switchRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  switchTitle: { ...typography.label, fontWeight: '700', color: colors.textPrimary },

  formError: { ...typography.caption, color: colors.error, fontWeight: '600' },
  saveButton: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    borderRadius: radius.md, backgroundColor: colors.primary,
  },
  saveText: { color: colors.textInverse, ...typography.button },
  dim: { opacity: 0.6 },
});
