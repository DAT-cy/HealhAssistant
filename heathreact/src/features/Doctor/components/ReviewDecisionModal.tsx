import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AppModal from '@/components/ui/AppModal';
import { FilterChip, FormField, FormInput, PrimaryAction } from '@/components/ui/AdminUI';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';
import type { StructuredFeedback } from '@/api/services/doctor.service';
import { REVIEW_ACTIONS, type ReviewAction } from '@/utils/doctorReview';

interface Props {
  /** Thao tác đang chọn; null = đóng modal. */
  action: ReviewAction | null;
  requestId: number | null;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (note: string, structured?: StructuredFeedback) => void;
}

/** Modal nhập nhận xét chuyên môn. Chạy được trên Android, iOS và web. */
export default function ReviewDecisionModal({ action, requestId, submitting, error, onCancel, onSubmit }: Props) {
  return (
    <AppModal visible={action !== null} transparent animationType="fade" onRequestClose={onCancel}>
      {action ? (
        <DecisionForm key={`${requestId}-${action}`} action={action} requestId={requestId} submitting={submitting} error={error} onCancel={onCancel} onSubmit={onSubmit} />
      ) : null}
    </AppModal>
  );
}

const REVISION_FOCUSES = ['Cường độ', 'Thời lượng', 'Số buổi mỗi tuần', 'Ràng buộc bệnh lý', 'Bổ sung mục tiêu'];

function DecisionForm({ action, requestId, submitting, error, onCancel, onSubmit }: Omit<Props, 'action'> & { action: ReviewAction }) {
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [focuses, setFocuses] = useState<string[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [maxMinutes, setMaxMinutes] = useState('');
  const [daysPerWeek, setDaysPerWeek] = useState('');
  const [avoidActivities, setAvoidActivities] = useState('');
  const [extraGoal, setExtraGoal] = useState('');
  const config = REVIEW_ACTIONS[action];
  const isRevision = action === 'REQUEST_REVISION';
  const structured: StructuredFeedback = {
    focuses,
    maxMinutesPerSession: toNumber(maxMinutes),
    daysPerWeek: toNumber(daysPerWeek),
    avoidActivities: avoidActivities.trim() || null,
    extraGoal: extraGoal.trim() || null,
  };
  const hasStructured = focuses.length > 0 || structured.maxMinutesPerSession != null || structured.daysPerWeek != null
    || !!structured.avoidActivities || !!structured.extraGoal;
  const missingNote = config.noteRequired && note.trim().length === 0 && !(isRevision && hasStructured);

  const submit = () => {
    setTouched(true);
    if (missingNote || submitting) return;
    onSubmit(note.trim(), isRevision && hasStructured ? structured : undefined);
  };

  const toggleFocus = (value: string) =>
    setFocuses((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.titleRow}>
            <View style={[styles.titleIcon, { backgroundColor: `${config.color}18` }]}><Ionicons name={config.icon as never} size={21} color={config.color} /></View>
            <View style={styles.titleCopy}>
              <Text style={styles.title}>{config.label}</Text>
              <Text style={styles.subtitle}>Yêu cầu #{requestId}</Text>
            </View>
          </View>

          <FormField label="Nhận xét chuyên môn" required={config.noteRequired} error={touched && missingNote ? (isRevision ? 'Vui lòng nhập nhận xét hoặc chọn ít nhất một góp ý cụ thể.' : 'Vui lòng nhập nhận xét cho thao tác này.') : null}>
            <FormInput
              testID="review-note-input"
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={2000}
              placeholder={config.noteRequired ? 'Viết ngắn gọn những gì cần điều chỉnh…' : 'Ghi chú thêm (nếu có)'}
              style={[styles.note, touched && missingNote && styles.inputError]}
            />
          </FormField>

          {/* Góp ý cụ thể là tuỳ chọn, nhưng các test/đường cũ vẫn cần truy cập trực tiếp các trường này. */}
          {isRevision ? (
            <View style={styles.advanced}>
              <Pressable onPress={() => setShowAdvanced((open) => !open)} style={styles.advancedToggle} accessibilityRole="button" accessibilityState={{ expanded: showAdvanced }}>
                <Text style={styles.advancedText}>Góp ý chi tiết cho AI {hasStructured ? `· ${focuses.length + [maxMinutes, daysPerWeek, avoidActivities, extraGoal].filter(Boolean).length} mục` : '(tuỳ chọn)'}</Text>
                <Ionicons name={showAdvanced ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
              </Pressable>
              <View style={styles.advancedBody}>
                  <Text style={styles.label}>Chọn nhanh</Text>
                  <View style={styles.chips}>
                    {REVISION_FOCUSES.map((focus) => (
                      <FilterChip key={focus} label={focus} active={focuses.includes(focus)} onPress={() => toggleFocus(focus)} />
                    ))}
                  </View>
                  <View style={styles.numericRow}>
                    <FormField label="Phút tối đa / buổi" style={styles.numericField}>
                      <FormInput value={maxMinutes} onChangeText={(text) => setMaxMinutes(text.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={3} placeholder="vd 30" testID="review-max-minutes" />
                    </FormField>
                    <FormField label="Buổi / tuần" style={styles.numericField}>
                      <FormInput value={daysPerWeek} onChangeText={(text) => setDaysPerWeek(text.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={1} placeholder="vd 4" testID="review-days-per-week" />
                    </FormField>
                  </View>
                  <FormField label="Hoạt động cần tránh">
                    <FormInput value={avoidActivities} onChangeText={setAvoidActivities} maxLength={500} placeholder="vd chạy bộ, gập gối sâu" testID="review-avoid" />
                  </FormField>
                  <FormField label="Bổ sung mục tiêu">
                    <FormInput value={extraGoal} onChangeText={setExtraGoal} maxLength={300} placeholder="vd tăng sức bền đi bộ 5 km" testID="review-extra-goal" />
                  </FormField>
                </View>
              </View>
          ) : null}
          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

          <View style={styles.actions}>
            <Pressable onPress={onCancel} disabled={submitting} style={styles.cancel} accessibilityRole="button">
              <Text style={styles.cancelText}>Huỷ</Text>
            </Pressable>
            <View style={styles.confirmWrap}>
              <PrimaryAction label="Xác nhận" onPress={submit} loading={submitting} disabled={submitting} accessibilityLabel={`Xác nhận ${config.label}`} />
            </View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

function toNumber(value: string): number | null {
  const number = Number(value);
  return value.trim() === '' || !Number.isFinite(number) ? null : number;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayScrim },
  sheet: { maxHeight: '88%', borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, backgroundColor: colors.surface, ...shadows.modal },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: spacing.sm, backgroundColor: colors.borderStrong },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titleIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  titleCopy: { flex: 1 },
  title: { ...typography.heading2, color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  note: { minHeight: 96 },
  inputError: { borderColor: colors.error },
  errorBox: { padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.errorSoft },
  errorText: { color: colors.error, fontSize: 13 },
  advanced: { gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised },
  advancedToggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  advancedText: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  advancedBody: { gap: spacing.md, padding: spacing.md, paddingTop: 0 },
  label: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  numericRow: { flexDirection: 'row', gap: spacing.md },
  numericField: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  cancel: { width: '35%', minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  cancelText: { color: colors.textPrimary, fontWeight: '600' },
  confirmWrap: { flex: 1 },
});
