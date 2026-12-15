import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import SoftCard from '@/components/ui/SoftCard';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import AppModal from '@/components/ui/AppModal';
import { AppInput } from '@/components/ui/AppInput';
import CircularProgress from '@/components/ui/CircularProgress';
import SectionHeader from '@/components/ui/SectionHeader';
import { Pressable } from '@/components/ui/Pressable';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { ApiError } from '@/api/client';
import {
  profileService,
  type NutritionGoal,
  type NutritionProfileUpdate,
  type ProfileResponse,
} from '@/api/services/profile.service';
import { nutritionRoadmapService } from '@/api/services/nutrition-roadmap.service';
import { navigationService } from '@/routes';
import { notify } from '@/utils/notify';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import {
  NUTRITION_GOALS,
  NUTRITION_GOAL_LABELS,
  bmiLabel,
  bmiOf,
  hasNutritionProfile,
  nutritionGoalOf,
  profileCompletion,
} from '@/features/Health/utils/nutritionProfile';

/**
 * Các mục có thể nhập trực tiếp trong Hồ sơ dinh dưỡng.
 * Mọi mục đều sửa tại chỗ (bottom sheet), không chuyển sang màn hình khác.
 */
type EditableKey =
  | 'age' | 'gender' | 'heightCm' | 'weightKg' | 'activityLevel'
  | 'targetWeightKg' | 'nutritionGoal' | 'allergies' | 'foodPreferences' | 'dietaryRestrictions' | 'consent';

type FieldKind = 'number' | 'text' | 'choice' | 'boolean';

interface Field {
  key: EditableKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  kind: FieldKind;
  value: string; // giá trị đã lưu để hiển thị + so sánh dirty
  display: string | null; // nhãn hiển thị (null = "Chưa có thông tin")
  hint: string;
  placeholder?: string;
  keyboard?: 'number-pad' | 'decimal-pad';
  multiline?: boolean;
  options?: { value: string; label: string }[];
  maxLength?: number;
  /** true = giá trị là danh sách cách nhau dấu phẩy, hiển thị thành từng viên tròn. */
  chips?: boolean;
}

const ACTIVITY_OPTIONS = ['Ít vận động', 'Mới bắt đầu', 'Trung bình', 'Năng động'].map((v) => ({ value: v, label: v }));
const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
];
const GOAL_CHOICES = NUTRITION_GOALS.map((item) => ({ value: item.value, label: item.label }));

function fieldsFrom(profile: ProfileResponse | null): Field[] {
  const activity = profile?.activityLevel && profile.activityLevel !== 'UNSPECIFIED' ? profile.activityLevel : '';
  return [
    // Phần Hồ sơ người dùng: chỉ 5 chỉ số cơ bản.
    { key: 'age', label: 'Tuổi', icon: 'calendar-outline', kind: 'number', value: profile?.age ? String(profile.age) : '', display: profile?.age ? `${profile.age} tuổi` : null, hint: 'Dùng để ước tính nhu cầu năng lượng.', placeholder: 'Ví dụ: 28', keyboard: 'number-pad' },
    { key: 'gender', label: 'Giới tính', icon: 'male-female-outline', kind: 'choice', value: profile?.gender ?? '', display: profile?.gender === 'MALE' ? 'Nam' : profile?.gender === 'FEMALE' ? 'Nữ' : null, hint: 'Ảnh hưởng công thức tính calo nền.', options: GENDER_OPTIONS },
    { key: 'heightCm', label: 'Chiều cao', icon: 'resize-outline', kind: 'number', value: profile?.heightCm ? String(profile.heightCm) : '', display: profile?.heightCm ? `${profile.heightCm} cm` : null, hint: 'Cần cho BMI và mục tiêu calo.', placeholder: 'Ví dụ: 165', keyboard: 'decimal-pad' },
    { key: 'weightKg', label: 'Cân nặng hiện tại', icon: 'scale-outline', kind: 'number', value: profile?.weightKg ? String(profile.weightKg) : '', display: profile?.weightKg ? `${profile.weightKg} kg` : null, hint: 'Cũng được ghi vào lịch sử cân nặng hôm nay.', placeholder: 'Ví dụ: 60', keyboard: 'decimal-pad' },
    { key: 'activityLevel', label: 'Mức độ vận động', icon: 'walk-outline', kind: 'choice', value: activity, display: activity || null, hint: 'Mức vận động hằng ngày để tính calo tiêu hao.', options: ACTIVITY_OPTIONS },
    // Phần Hồ sơ dinh dưỡng.
    { key: 'nutritionGoal', label: 'Mục tiêu dinh dưỡng', icon: 'nutrition-outline', kind: 'choice', value: nutritionGoalOf(profile) ?? '', display: nutritionGoalOf(profile) ? NUTRITION_GOAL_LABELS[nutritionGoalOf(profile)!] : null, hint: 'Quyết định khẩu phần calo và đạm của thực đơn.', options: GOAL_CHOICES },
    { key: 'targetWeightKg', label: 'Cân nặng mục tiêu', icon: 'trending-down-outline', kind: 'number', value: profile?.targetWeightKg ? String(profile.targetWeightKg) : '', display: profile?.targetWeightKg ? `${profile.targetWeightKg} kg` : null, hint: 'Dùng để tính khẩu phần và đạm khi giảm cân.', placeholder: 'Ví dụ: 58', keyboard: 'decimal-pad' },
    { key: 'allergies', label: 'Dị ứng thực phẩm', icon: 'alert-circle-outline', kind: 'text', value: profile?.allergies ?? '', display: profile?.allergies?.trim() || null, hint: 'Nhập các món cách nhau bằng dấu phẩy. AI sẽ tránh các nguyên liệu này trong thực đơn.', placeholder: 'Ví dụ: hải sản, đậu phộng', multiline: true, chips: true },
    { key: 'foodPreferences', label: 'Sở thích ăn uống', icon: 'heart-outline', kind: 'text', value: profile?.foodPreferences ?? '', display: profile?.foodPreferences?.trim() || null, hint: 'Nhập các món cách nhau bằng dấu phẩy. Món bạn thích, khẩu vị ưu tiên.', placeholder: 'Ví dụ: món luộc, ăn chay', multiline: true, chips: true },
    { key: 'dietaryRestrictions', label: 'Chế độ ăn đặc biệt', icon: 'shield-checkmark-outline', kind: 'text', value: profile?.dietaryRestrictions ?? '', display: profile?.dietaryRestrictions?.trim() || null, hint: 'Nhập các chế độ cách nhau bằng dấu phẩy: ăn chay, không gluten, kiêng sữa...', placeholder: 'Ví dụ: ăn chay, kiêng sữa bò', multiline: true, chips: true },
    { key: 'consent', label: 'Đồng ý xử lý dữ liệu', icon: 'lock-closed-outline', kind: 'boolean', value: profile?.consent ? 'true' : 'false', display: profile?.consent ? 'Đã đồng ý' : 'Chưa đồng ý', hint: 'Cần đồng ý để AI dùng dữ liệu hồ sơ và ảnh phân tích dinh dưỡng.' },
  ];
}

function isNumericValue(value: string): boolean {
  const n = Number(value.replace(',', '.'));
  return value.trim() !== '' && Number.isFinite(n) && n > 0;
}

/** "hải sản, đậu phộng" → ["hải sản", "đậu phộng"]; chấp nhận cả dấu phẩy tiếng Trung, chấm phẩy. */
export function splitItems(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[,;，；]/)
    .map((item) => item.trim())
    .filter((item) => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** Viên tròn cho từng món: vòng tròn chứa chữ cái đầu, kèm tên món. */
function ItemChips({ items }: { items: string[] }) {
  return (
    <View style={styles.chipRow}>
      {items.map((item) => (
        <View key={item} style={styles.chip} accessibilityLabel={item}>
          <View style={styles.chipCircle}>
            <Text style={styles.chipInitial}>{item.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.chipLabel} numberOfLines={1}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Hồ sơ dinh dưỡng (Nutrition Profile): các thông tin đã có và các mục cần điền,
 * tất cả nhập trực tiếp tại chỗ (không chuyển route khác).
 * BR: chưa có Hồ sơ dinh dưỡng thì không tạo được lộ trình bữa ăn; đổi cân nặng/mục tiêu
 * không tự thay đổi lộ trình đang thực hiện.
 */
export default function NutritionProfilePage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine, retry: false });
  const roadmapsQuery = useQuery({ queryKey: ['nutrition-roadmap', 'list'], queryFn: nutritionRoadmapService.list, retry: false });

  const [edits, setEdits] = useState<Partial<Record<EditableKey, string>>>({});
  const [editing, setEditing] = useState<Field | null>(null);
  const [sheetValue, setSheetValue] = useState('');
  const [saveError, setSaveError] = useState('');

  const profile = profileQuery.data ?? null;
  const fields = useMemo(() => fieldsFrom(profile), [profile]);
  const current = (field: Field) => edits[field.key] ?? field.value;

  const dirty = useMemo(
    () => fields.some((field) => (edits[field.key] ?? field.value) !== field.value),
    [fields, edits],
  );

  const saveMutation = useMutation({
    mutationFn: () => {
      const body: NutritionProfileUpdate = {};
      for (const field of fields) {
        const value = current(field);
        if (value === field.value) continue;
        switch (field.key) {
          case 'age': body.age = Number(value); break;
          case 'heightCm': body.heightCm = Number(value.replace(',', '.')); break;
          case 'weightKg': body.weightKg = Number(value.replace(',', '.')); break;
          case 'gender': body.gender = value as 'MALE' | 'FEMALE'; break;
          case 'activityLevel': body.activityLevel = value; break;
          case 'targetWeightKg': body.targetWeightKg = Number(value.replace(',', '.')); break;
          case 'nutritionGoal': body.nutritionGoal = value as NutritionGoal; break;
          case 'allergies': body.allergies = value; break;
          case 'foodPreferences': body.foodPreferences = value; break;
          case 'dietaryRestrictions': body.dietaryRestrictions = value; break;
          case 'consent': body.consent = value === 'true'; break;
        }
      }
      return profileService.updateNutritionProfile(body);
    },
    onSuccess: async () => {
      setSaveError('');
      setEdits({});
      notify.success('Đã lưu Hồ sơ dinh dưỡng', 'Lộ trình đang thực hiện không tự thay đổi.');
      await queryClient.invalidateQueries({ queryKey: ['profile', 'me'] });
    },
    onError: (error) => setSaveError(error instanceof ApiError ? error.message : 'Không lưu được Hồ sơ dinh dưỡng. Vui lòng thử lại.'),
  });

  const activeRoadmap = (roadmapsQuery.data ?? []).find((item) => item.status === 'ACTIVE') ?? null;
  const nutritionReady = hasNutritionProfile(profile);
  // Xem trước: chỉ áp dụng các mục dinh dưỡng đang nhập (chưa lưu) để calo cập nhật ngay.
  const preview = useMemo<ProfileResponse | null>(() => {
    if (!profile) return null;
    const num = (value?: string) => (value && isNumericValue(value) ? Number(value.replace(',', '.')) : undefined);
    return {
      ...profile,
      age: num(edits.age) ?? profile.age,
      heightCm: num(edits.heightCm) ?? profile.heightCm,
      weightKg: num(edits.weightKg) ?? profile.weightKg,
      gender: (edits.gender as ProfileResponse['gender']) ?? profile.gender,
      activityLevel: edits.activityLevel ?? profile.activityLevel,
      targetWeightKg: num(edits.targetWeightKg) ?? profile.targetWeightKg,
      nutritionGoal: (edits.nutritionGoal as NutritionGoal) ?? profile.nutritionGoal,
      allergies: edits.allergies ?? profile.allergies,
      foodPreferences: edits.foodPreferences ?? profile.foodPreferences,
      dietaryRestrictions: edits.dietaryRestrictions ?? profile.dietaryRestrictions,
      consent: edits.consent ? edits.consent === 'true' : profile.consent,
    };
  }, [profile, edits]);
  const completion = profileCompletion(preview);
  const bmi = bmiOf(preview);
  const selectedGoal = nutritionGoalOf(preview);

  const openSheet = (field: Field) => {
    setSheetValue(current(field));
    setEditing(field);
  };

  const applySheet = () => {
    if (!editing) return;
    const value = sheetValue.trim();
    if (editing.kind === 'number') {
      if (!isNumericValue(value)) {
        notify.error(`${editing.label} không hợp lệ`, 'Nhập một số lớn hơn 0.');
        return;
      }
      if (editing.key === 'age' && (Number(value) < 1 || Number(value) > 120 || !Number.isInteger(Number(value)))) {
        notify.error('Tuổi không hợp lệ', 'Nhập số nguyên từ 1 đến 120.');
        return;
      }
    }
    const key = editing.key;
    setEdits((prev) => ({ ...prev, [key]: editing.kind === 'number' ? value.replace(',', '.') : value }));
    setEditing(null);
  };

  const renderFieldValue = (field: Field) => {
    const value = current(field);
    if (field.kind === 'boolean') {
      return (
        <Switch
          value={value === 'true'}
          onValueChange={(next) => setEdits((prev) => ({ ...prev, consent: next ? 'true' : 'false' }))}
          trackColor={{ true: colors.primary, false: colors.borderStrong }}
          accessibilityLabel="Đồng ý xử lý dữ liệu"
        />
      );
    }
    if (field.chips) {
      const items = splitItems(value);
      if (items.length === 0) return <Text style={[styles.rowValue, styles.rowValueEmpty]}>Chưa có thông tin</Text>;
      return <ItemChips items={items} />;
    }
    return (
      <Text style={[styles.rowValue, !value && styles.rowValueEmpty]} numberOfLines={2}>
        {!value ? 'Chưa có thông tin' : value === field.value && field.display ? field.display : field.options?.find((option) => option.value === value)?.label ?? value}
      </Text>
    );
  };

  return (
    <Screen title="Hồ sơ dinh dưỡng" subtitle="Thông tin sức khỏe của bạn và mục tiêu ăn uống" showBack>
      {profileQuery.isPending ? <LoadingState label="Đang tải hồ sơ..." /> : null}
      {profileQuery.isError && !(profileQuery.error instanceof ApiError && profileQuery.error.status === 404) ? (
        <ErrorState
          message={profileQuery.error instanceof ApiError ? profileQuery.error.message : 'Không tải được hồ sơ.'}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : null}

      {/* Chưa có hồ sơ nào: chỉ trường hợp này mới cần tạo hồ sơ gốc trước. */}
      {!profileQuery.isPending && !profile ? (
        <Card variant="ai">
          <View style={styles.noticeRow}>
            <Ionicons name="document-text-outline" size={18} color={colors.aiAccent} style={{ marginTop: 1 }} />
            <Text style={styles.noticeText}>
              Bạn chưa có hồ sơ sức khỏe nào. Hãy tạo hồ sơ gốc một lần, sau đó các mục dinh dưỡng đều nhập trực tiếp tại đây.
            </Text>
          </View>
          <View style={styles.actionsRow}>
            <View style={styles.actionItem}>
              <AppButton label="Tạo hồ sơ" icon="add-circle-outline" onPress={() => navigationService.navigate('HealthRecord')} />
            </View>
          </View>
        </Card>
      ) : null}

      {/* Hero: mức hoàn thiện hồ sơ + cân nặng hiện tại → mục tiêu */}
      <SoftCard tone="primary" style={styles.hero}>
        <View style={styles.heroRow}>
          <CircularProgress
            value={completion}
            size={104}
            thickness={10}
            trackColor="rgba(255,255,255,0.24)"
            gradient={{ from: '#FFFFFF', to: '#F7DCE9' }}
          >
            <Text style={styles.heroPercent}>{completion}%</Text>
            <Text style={styles.heroPercentLabel}>hoàn thiện</Text>
          </CircularProgress>
          <View style={styles.heroCopy}>
            <Text style={styles.heroEyebrow}>HỒ SƠ DINH DƯỠNG</Text>
            <Text style={styles.heroTitle} numberOfLines={1}>
              {selectedGoal ? NUTRITION_GOAL_LABELS[selectedGoal] : 'Chưa chọn mục tiêu'}
            </Text>
            <Text style={styles.heroHint}>
              {preview?.weightKg ? `${preview.weightKg} kg hiện tại` : 'Chưa có cân nặng'}
              {preview?.targetWeightKg ? ` → ${preview.targetWeightKg} kg` : ' → chưa đặt mục tiêu cân nặng'}
            </Text>
            <View style={styles.heroBadges}>
              {bmi ? <Badge label={`BMI ${bmi.toFixed(1)} · ${bmiLabel(bmi)}`} tone="neutral" compact /> : null}
              {preview?.age ? <Badge label={`${preview.age} tuổi`} tone="neutral" compact /> : null}
            </View>
          </View>
        </View>
      </SoftCard>
      {/* Số đo cơ thể thuộc Hồ sơ người dùng, không sửa ở đây. */}
      <Text style={styles.footnote}>
        Tuổi, chiều cao, cân nặng, giới tính và mức vận động lấy từ Hồ sơ người dùng (màn Hồ sơ sức khỏe).
      </Text>

      {/* Tất cả thông tin: chạm để nhập trực tiếp */}
      <SectionHeader title="Thông tin dinh dưỡng" subtitle="Chạm vào từng mục để nhập hoặc chỉnh ngay tại đây" />
      <Card padded={false}>
        {fields.map((field, index) => {
          const value = current(field);
          const changed = value !== field.value;
          return (
            <Pressable
              key={field.key}
              onPress={() => field.kind === 'boolean' ? undefined : openSheet(field)}
              accessibilityRole="button"
              accessibilityLabel={`${field.label}: ${value || 'chưa có'}`}
              style={({ pressed }) => [styles.row, index < fields.length - 1 && styles.rowBorder, pressed && field.kind !== 'boolean' && styles.pressed]}
            >
              <View style={styles.rowIcon}>
                <Ionicons name={field.icon} size={16} color={colors.primary} />
              </View>
              <View style={styles.rowCopy}>
                <View style={styles.rowLabelLine}>
                  <Text style={styles.rowLabel}>{field.label}</Text>
                  {changed ? <Badge label="Chưa lưu" tone="warning" compact /> : null}
                </View>
                {renderFieldValue(field)}
              </View>
              {field.kind === 'boolean' ? null : (
                <View style={value ? styles.editChip : undefined}>
                  <Ionicons
                    name={value ? 'create-outline' : 'add-circle-outline'}
                    size={value ? 14 : 17}
                    color={colors.primary}
                  />
                </View>
              )}
            </Pressable>
          );
        })}
      </Card>

      {/* Lưu thay đổi */}
      <AppButton
        label={dirty ? 'Lưu Hồ sơ dinh dưỡng' : 'Đã lưu Hồ sơ dinh dưỡng'}
        icon={dirty ? 'save-outline' : 'checkmark'}
        disabled={!dirty || saveMutation.isPending}
        loading={saveMutation.isPending}
        onPress={() => saveMutation.mutate()}
      />
      {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

      {/* Quy tắc nghiệp vụ */}
      <SectionHeader title="Lộ trình ăn uống" />
      {!nutritionReady ? (
        <Card variant="ai">
          <View style={styles.noticeRow}>
            <Ionicons name="lock-closed-outline" size={18} color={colors.aiAccent} style={{ marginTop: 1 }} />
            <Text style={styles.noticeText}>
              Bạn chưa có Hồ sơ dinh dưỡng nên chưa tạo được lộ trình bữa ăn. Hãy chọn mục tiêu dinh dưỡng và lưu trước.
            </Text>
          </View>
        </Card>
      ) : null}
      {activeRoadmap ? (
        <Card>
          <View style={styles.noticeRow}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} style={{ marginTop: 1 }} />
            <Text style={styles.noticeText}>
              Lộ trình “{activeRoadmap.name}” đang thực hiện. Khi đổi cân nặng hoặc mục tiêu, bạn có thể yêu cầu AI tính lại,
              nhưng kế hoạch đang chạy <Text style={styles.bold}>không tự thay đổi</Text> nếu bạn chưa xác nhận.
            </Text>
          </View>
        </Card>
      ) : null}
      <View style={styles.actionsRow}>
        <View style={styles.actionItem}>
          <AppButton label="Tạo lộ trình" icon="sparkles-outline" variant="ai" disabled={!nutritionReady} onPress={() => navigationService.navigate('NutritionCreate')} />
        </View>
        <View style={styles.actionItem}>
          <AppButton label="AI tính lại" icon="refresh-outline" variant="secondary" disabled={!nutritionReady || !activeRoadmap} onPress={() => navigationService.navigate('NutritionCreate')} />
        </View>
      </View>
      {!activeRoadmap ? <Text style={styles.footnote}>Chưa có lộ trình đang chạy để tính lại.</Text> : null}

      {/* Bottom sheet: nhập một mục (số / chữ / lựa chọn) */}
      <AppModal visible={editing != null} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
          <Pressable style={styles.sheetBackdrop} onPress={() => setEditing(null)} accessibilityRole="button" accessibilityLabel="Đóng" />
          {editing ? (
            <View style={styles.sheet}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>{editing.label}</Text>
              <Text style={styles.sheetHint}>{editing.hint}</Text>
              {editing.kind === 'choice' ? (
                <View style={styles.choiceList}>
                  {editing.options?.map((option) => {
                    const selected = sheetValue === option.value;
                    const key = editing.key;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => { setEdits((prev) => ({ ...prev, [key]: option.value })); setEditing(null); }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [styles.choiceRow, selected && styles.choiceRowSelected, pressed && styles.pressed]}
                      >
                        <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{option.label}</Text>
                        {selected ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <>
                  <AppInput
                    value={sheetValue}
                    onChangeText={setSheetValue}
                    placeholder={editing.placeholder}
                    keyboardType={editing.keyboard}
                    multiline={editing.multiline}
                    maxLength={editing.maxLength}
                    autoFocus
                  />
                  {editing.chips ? (
                    <View style={styles.chipPreview}>
                      <Text style={styles.chipPreviewLabel}>Sẽ lưu {splitItems(sheetValue).length} món</Text>
                      <ItemChips items={splitItems(sheetValue)} />
                    </View>
                  ) : null}
                  <View style={styles.sheetActions}>
                    <View style={styles.actionItem}>
                      <AppButton label="Hủy" variant="secondary" onPress={() => setEditing(null)} />
                    </View>
                    <View style={styles.actionItem}>
                      <AppButton label="Lưu" icon="checkmark" onPress={applySheet} />
                    </View>
                  </View>
                </>
              )}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </AppModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { padding: spacing.lg },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  heroPercent: { ...typography.heading2, color: colors.textInverse },
  heroPercentLabel: { ...typography.micro, color: 'rgba(255,255,255,0.8)' },
  heroCopy: { flex: 1, minWidth: 0, gap: 3 },
  heroEyebrow: { ...typography.overline, color: 'rgba(255,255,255,0.75)' },
  heroTitle: { ...typography.heading2, color: colors.textInverse },
  heroHint: { ...typography.caption, color: 'rgba(255,255,255,0.88)' },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 4 },

  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  rowCopy: { flex: 1, minWidth: 0 },
  rowLabelLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowLabel: { ...typography.caption, color: colors.textSecondary },
  rowValue: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: 1 },
  rowValueEmpty: { ...typography.bodyMedium, color: colors.textTertiary, fontWeight: '400', marginTop: 1 },
  editChip: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },

  error: { ...typography.caption, color: colors.error },
  noticeRow: { flexDirection: 'row', gap: spacing.sm },
  noticeText: { flex: 1, ...typography.caption, color: colors.textSecondary, lineHeight: 19 },
  bold: { fontWeight: '700', color: colors.textPrimary },
  actionsRow: { flexDirection: 'row', gap: spacing.sm },
  actionItem: { flex: 1 },
  footnote: { ...typography.caption, color: colors.textTertiary, textAlign: 'center' },
  pressed: { opacity: 0.78 },

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: spacing.sm, paddingLeft: 3, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.primarySofter, borderWidth: 1, borderColor: colors.border },
  chipCircle: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  chipInitial: { ...typography.micro, color: colors.textInverse },
  chipLabel: { maxWidth: 130, ...typography.caption, color: colors.textPrimary },
  chipPreview: { gap: 4, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  chipPreviewLabel: { ...typography.caption, color: colors.textSecondary },

  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.overlayScrim },
  sheet: {
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginBottom: spacing.sm },
  sheetTitle: { ...typography.heading2, color: colors.textPrimary, textAlign: 'center' },
  sheetHint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xs },
  sheetActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  choiceList: { gap: spacing.xs },
  choiceRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  choiceRowSelected: { borderColor: colors.primary, backgroundColor: colors.primarySofter },
  choiceLabel: { flex: 1, ...typography.body, color: colors.textPrimary },
  choiceLabelSelected: { color: colors.primary, fontWeight: '700' },
});
