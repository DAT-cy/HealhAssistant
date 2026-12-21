import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import AppModal from '@/components/ui/AppModal';
import { FilterChip, FormField, FormInput, PrimaryAction } from '@/components/ui/AdminUI';
import { Pressable } from '@/components/ui/Pressable';
import { colors, radius, shadows, spacing, typography } from '@/theme/tokens';
import type { Disease } from '@/api/services/doctor.service';
import { SEVERITY_LABELS, severityKey, severityLabel } from '@/utils/doctorReview';

/** Giá trị gửi lên API khi bác sĩ cập nhật chính sách của một bệnh lý. */
export interface DiseasePolicyValues {
  severity: Disease['severity'];
  doctorRequired: boolean;
  roadmapConfirmationRequired: boolean;
  aiAllowed: boolean;
  priority: number;
  specialInstructions?: string;
  reason: string;
}

const SEVERITIES = Object.keys(SEVERITY_LABELS) as (keyof typeof SEVERITY_LABELS)[];

interface Props {
  disease: Disease | null;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (values: DiseasePolicyValues) => void;
}

/**
 * Bác sĩ chỉnh "chính sách" của bệnh lý (mức độ, có bắt buộc bác sĩ duyệt,
 * AI có được tự lập lộ trình...). Tạo/xoá bệnh lý thuộc về Admin.
 */
export default function DiseasePolicyModal({ disease, submitting, error, onCancel, onSubmit }: Props) {
  return (
    <AppModal visible={disease !== null} transparent animationType="fade" onRequestClose={onCancel}>
      {disease ? (
        <PolicyForm key={disease.id} disease={disease} submitting={submitting} error={error} onCancel={onCancel} onSubmit={onSubmit} />
      ) : null}
    </AppModal>
  );
}

function PolicyForm({ disease, submitting, error, onCancel, onSubmit }: Props & { disease: Disease }) {
  const [severity, setSeverity] = useState<Disease['severity']>(severityKey(disease.severity) ?? 'MODERATE');
  const [doctorRequired, setDoctorRequired] = useState(disease.doctorRequired);
  const [roadmapConfirmationRequired, setRoadmapConfirmationRequired] = useState(disease.roadmapConfirmationRequired);
  const [aiAllowed, setAiAllowed] = useState(disease.aiAllowed);
  const [priority, setPriority] = useState(String(disease.priority));
  const [specialInstructions, setSpecialInstructions] = useState(disease.specialInstructions ?? '');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const missingReason = reason.trim().length === 0;

  const submit = () => {
    setTouched(true);
    if (missingReason || submitting) return;
    const parsedPriority = Number(priority);
    onSubmit({
      severity,
      doctorRequired,
      roadmapConfirmationRequired,
      aiAllowed,
      priority: Number.isFinite(parsedPriority) ? Math.min(100, Math.max(0, parsedPriority)) : disease.priority,
      specialInstructions: specialInstructions.trim() || undefined,
      reason: reason.trim(),
    });
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <View style={styles.titleCopy}>
            <Text style={styles.title}>Chính sách bệnh lý</Text>
            <Text style={styles.subtitle}>{disease.name} · {disease.code}</Text>
          </View>

          <FormField label="Mức độ">
            <View style={styles.chips}>
              {SEVERITIES.map((value) => (
                <FilterChip
                  key={value}
                  label={SEVERITY_LABELS[value]}
                  active={severity === value}
                  onPress={() => setSeverity(value)}
                  tone={severity === value && (value === 'HIGH' || value === 'CRITICAL') ? 'error' : 'primary'}
                />
              ))}
            </View>
            <Text style={styles.hint}>Mức hiện tại: {severityLabel(disease.severity)} · {disease.code}</Text>
          </FormField>

          <PolicySwitch label="Bắt buộc bác sĩ duyệt" hint="Người dùng phải chờ bác sĩ trước khi áp dụng lộ trình." value={doctorRequired} onChange={setDoctorRequired} />
          <PolicySwitch label="Bắt buộc bác sĩ kiểm tra lộ trình" hint="Lộ trình do AI tạo vẫn cần bác sĩ xác nhận." value={roadmapConfirmationRequired} onChange={setRoadmapConfirmationRequired} />
          <PolicySwitch label="Cho phép AI tự lập lộ trình" hint="Tắt khi bệnh lý cần đánh giá chuyên môn." value={aiAllowed} onChange={setAiAllowed} />

          <FormField label="Ưu tiên" hint="0–100, số nhỏ hiện trước trong danh mục.">
            <FormInput
              testID="policy-priority-input"
              value={priority}
              onChangeText={(text) => setPriority(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="vd 10"
            />
          </FormField>

          <FormField label="Lưu ý chuyên môn" hint="Hiện cho người dùng khi bệnh lý được nhắc tới.">
            <FormInput
              testID="policy-instructions-input"
              value={specialInstructions}
              onChangeText={setSpecialInstructions}
              multiline
              maxLength={5000}
              placeholder="vd tránh gập gối sâu, không chạy bộ…"
              style={styles.note}
            />
          </FormField>

          <FormField
            label="Lý do thay đổi"
            required
            hint="Được lưu vào lịch sử chính sách để truy vết."
            error={touched && missingReason ? 'Vui lòng nhập lý do thay đổi.' : null}
          >
            <FormInput
              testID="policy-reason-input"
              value={reason}
              onChangeText={setReason}
              multiline
              maxLength={500}
              placeholder="vd bệnh nhân có tiền sử tăng huyết áp nặng…"
              style={[styles.note, touched && missingReason && styles.inputError]}
            />
          </FormField>

          {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

          <View style={styles.actions}>
            <Pressable onPress={onCancel} disabled={submitting} style={styles.cancel} accessibilityRole="button">
              <Text style={styles.cancelText}>Huỷ</Text>
            </Pressable>
            <View style={styles.confirmWrap}>
              <PrimaryAction label="Lưu chính sách" onPress={submit} loading={submitting} disabled={submitting} accessibilityLabel="Lưu chính sách bệnh lý" />
            </View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

function PolicySwitch({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchCopy}>
        <Text style={styles.switchLabel}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderStrong, true: colors.primarySoft }}
        thumbColor={value ? colors.primary : colors.surface}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayScrim },
  sheet: { maxHeight: '90%', borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, backgroundColor: colors.surface, ...shadows.modal },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: spacing.sm, backgroundColor: colors.borderStrong },
  content: { padding: spacing.xl, paddingBottom: spacing.xxxl, gap: spacing.md },
  titleCopy: { gap: 2 },
  title: { ...typography.heading2, color: colors.textPrimary },
  subtitle: { ...typography.caption, color: colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hint: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised },
  switchCopy: { flex: 1, minWidth: 0, gap: 2 },
  switchLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  note: { minHeight: 80 },
  inputError: { borderColor: colors.error },
  errorBox: { padding: spacing.md, borderRadius: radius.sm, backgroundColor: colors.errorSoft },
  errorText: { color: colors.error, fontSize: 13 },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  cancel: { width: '35%', minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  cancelText: { color: colors.textPrimary, fontWeight: '600' },
  confirmWrap: { flex: 1 },
});
