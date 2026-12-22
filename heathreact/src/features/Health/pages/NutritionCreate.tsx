import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Screen from '@/components/ui/Screen';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import AppButton from '@/components/ui/AppButton';
import AppModal from '@/components/ui/AppModal';
import { AppInput } from '@/components/ui/AppInput';
import SectionHeader from '@/components/ui/SectionHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Pressable } from '@/components/ui/Pressable';
import { ApiError } from '@/api/client';
import { profileService, type NutritionGoal } from '@/api/services/profile.service';
import { NUTRITION_GOALS, NUTRITION_GOAL_LABELS, maintenanceCalories, nutritionGoalOf, nutritionTargets } from '@/features/Health/utils/nutritionProfile';
import { mealTimeError } from '@/features/Health/components/roadmapWizard.utils';
import { notify } from '@/utils/notify';
import { navigationService } from '@/routes';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import {
  MEAL_LABELS,
  nutritionRoadmapService,
  type PreviewDay,
  type PreviewInput,
  type PreviewMealTimes,
  type RoadmapType,
} from '@/api/services/nutrition-roadmap.service';

type Step = 1 | 2 | 3 | 4;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

function localDateIso() {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
}

function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function toIsoDate(date: Date): string {
  const local = new Date(date);
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset());
  return local.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

function daysBetween(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.max(1, Math.round((to - from) / 86400000) + 1);
}

function formatDate(iso: string): string {
  if (!iso) return '';
  const date = parseIsoDate(iso);
  const weekday = WEEKDAYS[(date.getDay() + 6) % 7];
  return `${weekday}, ${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

/** Lịch chọn ngày dạng bottom sheet: điều hướng tháng, không cho chọn ngày trước minDate. */
function DatePickerSheet({
  visible, title, value, minDate, onSelect, onClose, daysHint,
}: {
  visible: boolean;
  title: string;
  value: string;
  minDate?: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
  daysHint?: (iso: string) => string | null;
}) {
  const selected = value || localDateIso();
  const initial = parseIsoDate(selected);
  const [cursor, setCursor] = useState({ month: initial.getMonth() + 1, year: initial.getFullYear() });

  React.useEffect(() => {
    if (!visible) return;
    const date = parseIsoDate(value || localDateIso());
    setCursor({ month: date.getMonth() + 1, year: date.getFullYear() });
  }, [visible, value]);

  const firstWeekday = (new Date(cursor.year, cursor.month - 1, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.year, cursor.month, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const shiftMonth = (delta: number) => {
    const date = new Date(cursor.year, cursor.month - 1 + delta, 1);
    setCursor({ month: date.getMonth() + 1, year: date.getFullYear() });
  };

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetWrap}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Đóng" />
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          <View style={styles.calendarHeader}>
            <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="Tháng trước" style={styles.calendarNav}>
              <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
            </Pressable>
            <Text style={styles.calendarTitle}>Tháng {cursor.month}/{cursor.year}</Text>
            <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="Tháng sau" style={styles.calendarNav}>
              <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
            </Pressable>
          </View>
          <View style={styles.calendarWeek}>
            {WEEKDAYS.map((label) => <Text key={label} style={styles.calendarWeekday}>{label}</Text>)}
          </View>
          <View style={styles.calendarGrid}>
            {cells.map((day, index) => {
              if (day == null) return <View key={`empty-${index}`} style={styles.calendarCell} />;
              const iso = toIsoDate(new Date(cursor.year, cursor.month - 1, day));
              const disabled = minDate ? iso < minDate : false;
              const isSelected = iso === selected;
              const isToday = iso === localDateIso();
              const hint = daysHint?.(iso) ?? null;
              return (
                <Pressable
                  key={iso}
                  disabled={disabled}
                  onPress={() => { onSelect(iso); onClose(); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled }}
                  style={[styles.calendarCell, isSelected && styles.calendarCellSelected, isToday && !isSelected && styles.calendarCellToday]}
                >
                  <Text style={[styles.calendarDay, disabled && styles.calendarDayDisabled, isSelected && styles.calendarDaySelected]}>{day}</Text>
                  {hint ? <Text style={[styles.calendarDayHint, isSelected && styles.calendarDaySelected]}>{hint}</Text> : null}
                </Pressable>
              );
            })}
          </View>
          <View style={styles.sheetActions}>
            <View style={styles.actionItem}><AppButton label="Đóng" variant="secondary" onPress={onClose} /></View>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

/** Tạo lộ trình dinh dưỡng (mục 5): kiểm tra hồ sơ → mục tiêu & nhu cầu → thời gian & nguồn tham khảo → AI xem trước → lưu draft/kích hoạt. */
export default function NutritionCreatePage() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>(1);
  const type: RoadmapType = 'MULTI_DAY';
  const [durationDays, setDurationDays] = useState(7);
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [goal, setGoal] = useState<NutritionGoal | null>(null);
  const [priority, setPriority] = useState<'CALORIES' | 'PROTEIN' | 'BALANCED' | 'FIBER' | null>(null);
  const [preferences, setPreferences] = useState<string | null>(null);
  const [avoidNote, setAvoidNote] = useState<string | null>(null);
  const [goalTouched, setGoalTouched] = useState(false);
  const [budgetNote, setBudgetNote] = useState('');
  const [weeklyNote, setWeeklyNote] = useState('');
  const [mealTimes, setMealTimes] = useState<PreviewMealTimes>({ breakfast: '07:00', lunch: '12:00', dinner: '18:30' });
  const [startDate, setStartDate] = useState(localDateIso());
  const [endDate, setEndDate] = useState(addDays(localDateIso(), 6));
  const [picker, setPicker] = useState<'start' | 'end' | null>(null);
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  // Tiến trình 0 → 100 cho bước AI tạo lộ trình + tự lưu nháp (tối ưu UI/UX).
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  progressRef.current = progress;
  // Ngày bắt đầu / kết thúc / số ngày luôn đồng bộ: đổi một cái thì hai cái kia tự cập nhật.
  const duration = durationDays;
  const pickStart = (iso: string) => {
    setStartDate(iso);
    setEndDate(addDays(iso, duration - 1));
  };
  const pickEnd = (iso: string) => {
    const days = daysBetween(startDate, iso);
    setEndDate(iso);
    setDurationDays(days);
  };

  const profileQuery = useQuery({ queryKey: ['nutrition-roadmap', 'profile-check'], queryFn: nutritionRoadmapService.profileCheck });
  const profileDetailQuery = useQuery({ queryKey: ['profile', 'me'], queryFn: profileService.getMine, enabled: step >= 2 });
  // Nhu cầu dinh dưỡng tính từ Hồ sơ dinh dưỡng (tuổi, chiều cao, cân nặng, vận động, mục tiêu đã lưu).
  const savedTargets = useMemo(() => nutritionTargets(profileDetailQuery.data), [profileDetailQuery.data]);
  const savedMaintenance = useMemo(() => maintenanceCalories(profileDetailQuery.data), [profileDetailQuery.data]);
  const profileDetail = profileDetailQuery.data;
  const profileGoal = nutritionGoalOf(profileDetail);
  // Lấy sẵn từ hồ sơ: bấm Tiếp tục mà không sửa gì là dùng đúng dữ liệu Hồ sơ dinh dưỡng.
  const effectiveGoal = goal ?? profileGoal;
  const effectivePreferences = preferences ?? profileDetail?.foodPreferences ?? '';
  const profileAllergies = profileDetail?.allergies?.trim() ?? '';
  const profileRestrictions = profileDetail?.dietaryRestrictions?.trim() ?? '';
  const effectiveAvoid = avoidNote ?? [profileAllergies, profileRestrictions].filter(Boolean).join(', ');
  const effectiveTargets = useMemo(
    () => nutritionTargets(profileDetail ? { ...profileDetail, nutritionGoal: effectiveGoal ?? undefined } : undefined),
    [profileDetail, effectiveGoal],
  );
  const priorityText: Record<NonNullable<typeof priority>, string> = {
    CALORIES: 'Ưu tiên kiểm soát năng lượng: khẩu phần vừa phải, chia nhỏ bữa, hạn chế đồ ngọt và đồ chiên.',
    PROTEIN: 'Ưu tiên đạm: mỗi bữa có nguồn đạm nạc (thịt nạc, cá, trứng, đậu hũ) và rau xanh.',
    BALANCED: 'Ưu tiên cân bằng: đủ 4 nhóm chất trong ngày, đa dạng thực phẩm, ít đồ chế biến sẵn.',
    FIBER: 'Ưu tiên chất xơ và rau củ: nhiều rau, trái cây nguyên trái, ngũ cốc nguyên hạt, uống đủ nước.',
  };
  const profile = profileQuery.data;
  const input = useMemo<PreviewInput>(() => ({
    type,
    startDate,
    durationDays,
    name: name.trim(),
    goal: [effectiveGoal ? NUTRITION_GOAL_LABELS[effectiveGoal] : '', priority ? priorityText[priority] : ''].filter(Boolean).join('. ') || undefined,
    preferences: effectivePreferences.trim() || undefined,
    weeklyNote: weeklyNote.trim() || undefined,
    budgetNote: budgetNote.trim() || undefined,
    avoidNote: effectiveAvoid.trim() || undefined,
    mealTimes,
  }), [type, startDate, durationDays, name, effectiveGoal, priority, effectivePreferences, effectiveAvoid, weeklyNote, budgetNote, mealTimes]);

  const createMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.create(input),
    onSuccess: (detail) => { setSavedId(detail.id); setProgress(100); void queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap', 'list'] }); },
    onError: (error) => { setProgress(0); notify.error('Không lưu được lộ trình', error instanceof ApiError ? error.message : undefined); },
  });
  const previewMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.preview(input),
    onSuccess: () => { setProgress(90); setStep(4); createMutation.mutate(); },
    onError: (error) => { setProgress(0); notify.error('AI chưa tạo được lộ trình', error instanceof ApiError ? error.message : 'Vui lòng thử lại.'); },
  });
  const generating = previewMutation.isPending || createMutation.isPending;
  // Thanh tiến trình mượt: tăng dần trong lúc AI tạo (tới 85%) và trong lúc lưu nháp (tới 98%).
  useEffect(() => {
    if (!generating) return undefined;
    const timer = setInterval(() => {
      setProgress((current) => {
        const cap = createMutation.isPending ? 98 : 85;
        if (current >= cap) return current;
        return Math.min(cap, current + Math.max(1, Math.round((cap - current) / 12)));
      });
    }, 400);
    return () => clearInterval(timer);
  }, [generating, createMutation.isPending]);
  const activateMutation = useMutation({
    mutationFn: () => nutritionRoadmapService.activate(savedId!),
    onSuccess: () => {
      notify.success('Đã kích hoạt lộ trình dinh dưỡng.');
      void queryClient.invalidateQueries({ queryKey: ['nutrition-roadmap'] });
      navigationService.navigate('NutritionToday', { roadmapId: savedId ?? 0 });
    },
    onError: (error) => notify.error('Không kích hoạt được lộ trình', error instanceof ApiError ? error.message : undefined),
  });

  const canActivate = savedId != null;
  const nameError = nameTouched && !name.trim() ? 'Vui lòng nhập tên lộ trình.' : undefined;
  const canContinue = !!profile?.ready && !!name.trim();

  // Chưa có Hồ sơ sức khỏe → đưa người dùng về trang tạo hồ sơ thay vì để họ kẹt ở bước 1.
  useEffect(() => {
    if (profileQuery.isSuccess && profile && !profile.ready && profile.profileId == null) {
      notify.info('Bạn cần tạo Hồ sơ sức khỏe trước', 'Hãy hoàn thiện hồ sơ rồi quay lại tạo lộ trình dinh dưỡng.');
      navigationService.navigate('HealthRecord');
    }
  }, [profileQuery.isSuccess, profile]);

  return (
    <Screen title="Tạo lộ trình dinh dưỡng" subtitle="AI đề xuất từ tài liệu đã duyệt, bạn quyết định" showBack>
      <StepBar step={step} />

      {step === 1 ? (
        <>
          <SectionHeader title="Bước 1 · Hồ sơ của bạn" subtitle="Kiểm tra dữ liệu trước khi tạo lộ trình" />
          {profileQuery.isPending ? <LoadingState label="Đang kiểm tra hồ sơ..." /> : null}
          {profileQuery.isError ? (
            <ErrorState
              message={profileQuery.error instanceof ApiError ? profileQuery.error.message : 'Không kiểm tra được hồ sơ.'}
              onRetry={() => void profileQuery.refetch()}
            />
          ) : null}
          {profile && profile.profileId == null ? (
            <Card>
              <Text style={styles.cardTitle}>Chưa có Hồ sơ sức khỏe</Text>
              <Text style={styles.meta}>Cần tạo hồ sơ sức khỏe trước khi lập lộ trình dinh dưỡng. Bạn sẽ được đưa về trang tạo hồ sơ.</Text>
              <View style={styles.actionsRow}>
                <View style={{ flex: 1 }}><AppButton label="Tạo Hồ sơ sức khỏe" icon="document-text-outline" onPress={() => navigationService.navigate('HealthRecord')} /></View>
              </View>
            </Card>
          ) : null}
          {profile && profile.profileId != null ? (
            <Card>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>Trạng thái hồ sơ</Text>
                <Badge label={profile.ready ? 'Đủ dữ liệu' : 'Cần bổ sung'} tone={profile.ready ? 'success' : 'warning'} />
              </View>
              {profile.currentWeightKg != null ? <Text style={styles.meta}>Cân nặng hiện tại: {profile.currentWeightKg} kg</Text> : null}
              {profile.missingFields.map((field) => (
                <View key={field.field} style={styles.missingRow}>
                  <Ionicons name="alert-circle-outline" size={15} color={colors.warning} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.missingLabel}>{field.label}</Text>
                    <Text style={styles.meta}>{field.hint}</Text>
                  </View>
                </View>
              ))}
              {profile.notes.map((note, index) => <Text key={`note-${index}`} style={styles.meta}>• {note}</Text>)}
              {!profile.ready ? (
                <View style={styles.actionsRow}>
                  <View style={{ flex: 1 }}><AppButton label="Hoàn thiện hồ sơ" variant="secondary" onPress={() => navigationService.navigate('HealthRecord')} /></View>
                </View>
              ) : null}
            </Card>
          ) : null}
          <Card>
            <Text style={styles.cardTitle}>Tên lộ trình</Text>
            <Text style={styles.meta}>Đặt tên ngắn gọn để dễ theo dõi, ví dụ “Giảm mỡ 7 ngày”.</Text>
            <View style={{ height: spacing.sm }} />
            <AppInput
              label="Tên lộ trình"
              required
              value={name}
              onChangeText={setName}
              onBlur={() => setNameTouched(true)}
              placeholder="Ví dụ: Giảm mỡ 7 ngày"
              maxLength={160}
              error={nameError}
              helperText={nameError ? undefined : 'Tên này hiển thị trong danh sách và lịch lộ trình.'}
            />
          </Card>
          {profile && profile.profileId != null ? (
            <View style={styles.actionsRow}>
              <View style={{ flex: 1 }}>
                <AppButton
                  label="Tiếp tục"
                  disabled={!canContinue}
                  onPress={() => {
                    if (!name.trim()) { setNameTouched(true); return; }
                    setStep(2);
                  }}
                />
              </View>
            </View>
          ) : null}
        </>
      ) : null}

      {step === 2 ? (
        <>
          <SectionHeader title="Bước 2 · Thiết lập mục tiêu dinh dưỡng" subtitle="Đã lấy sẵn từ hồ sơ – giữ nguyên bằng cách bấm Tiếp tục, hoặc chỉnh lại nếu muốn" />
          <Card>
            <Text style={styles.fieldLabel}>Chọn mục tiêu</Text>
            <View style={styles.chipWrap}>
              {NUTRITION_GOALS.map((item) => {
                const active = effectiveGoal === item.value;
                const fromProfile = profileGoal === item.value && goal == null;
                return (
                  <Pressable
                    key={item.value}
                    onPress={() => setGoal(item.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                  >
                    <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={15} color={active ? colors.textInverse : colors.primary} />
                    <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>{item.label}</Text>
                    {fromProfile ? <Text style={[styles.choiceChipFromProfile, active && styles.choiceChipTextActive]}>hồ sơ</Text> : null}
                  </Pressable>
                );
              })}
            </View>
            {goalTouched && !effectiveGoal ? <Text style={styles.fieldError}>Vui lòng chọn mục tiêu dinh dưỡng.</Text> : null}
            {effectiveGoal ? <Text style={styles.meta}>{NUTRITION_GOALS.find((item) => item.value === effectiveGoal)?.hint}</Text> : null}
          </Card>

          <Card>
            <Text style={styles.fieldLabel}>Mức độ ưu tiên & nhu cầu dinh dưỡng</Text>
            {savedMaintenance != null ? (
              <Text style={styles.meta}>{`Nhu cầu duy trì ước tính từ hồ sơ: ~${savedMaintenance} kcal/ngày. Chọn mục tiêu để xem mục tiêu năng lượng và đạm gợi ý.`}</Text>
            ) : (
              <Text style={styles.meta}>Hồ sơ chưa đủ chỉ số (tuổi, chiều cao, cân nặng) nên chưa ước tính được nhu cầu năng lượng.</Text>
            )}
            {effectiveTargets ? (
              <View style={styles.targetRow}>
                <View style={styles.targetItem}><Text style={styles.targetValue}>{effectiveTargets.calories}</Text><Text style={styles.targetLabel}>kcal/ngày</Text></View>
                <View style={styles.targetItem}><Text style={styles.targetValue}>{effectiveTargets.proteinG}g</Text><Text style={styles.targetLabel}>đạm</Text></View>
                <View style={styles.targetItem}><Text style={styles.targetValue}>{effectiveTargets.carbohydratesG}g</Text><Text style={styles.targetLabel}>carb</Text></View>
                <View style={styles.targetItem}><Text style={styles.targetValue}>{effectiveTargets.fatG}g</Text><Text style={styles.targetLabel}>béo</Text></View>
              </View>
            ) : null}
            <View style={styles.chipWrap}>
              {(Object.keys(priorityText) as NonNullable<typeof priority>[]).map((key) => (
                <Pressable
                  key={key}
                  onPress={() => setPriority(priority === key ? null : key)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: priority === key }}
                  style={[styles.choiceChip, priority === key && styles.choiceChipActive]}
                >
                  <Text style={[styles.choiceChipText, priority === key && styles.choiceChipTextActive]}>
                    {{ CALORIES: 'Kiểm soát năng lượng', PROTEIN: 'Nhiều đạm', BALANCED: 'Cân bằng', FIBER: 'Nhiều chất xơ' }[key]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ height: spacing.sm }} />
            <AppInput label="Ưu tiên ngắn hạn theo tuần (tùy chọn)" value={weeklyNote} onChangeText={setWeeklyNote} placeholder={'Mỗi dòng một tuần, ví dụ:\nTuần 1: giảm tinh bột\nTuần 2: tăng đạm'} helperText="Mỗi dòng ứng với một tuần theo thứ tự; AI sẽ nhắc đúng ưu tiên của tuần đó trong ghi chú từng ngày." multiline />
            <View style={{ height: spacing.sm }} />
            <AppInput label="Ngân sách / điều kiện nấu (tùy chọn)" value={budgetNote} onChangeText={setBudgetNote} placeholder="Ví dụ: ăn ngoài trưa, ngân sách tiết kiệm" multiline />
          </Card>

          <Card>
            <Text style={styles.fieldLabel}>Thực phẩm yêu thích, dị ứng hoặc cần tránh</Text>
            <AppInput label="Thực phẩm yêu thích (tùy chọn)" value={effectivePreferences} onChangeText={setPreferences} placeholder="Ví dụ: món luộc, cá, rau củ" helperText="Đã lấy từ Sở thích ăn uống trong hồ sơ." multiline />
            <View style={{ height: spacing.sm }} />
            <AppInput label="Dị ứng / thực phẩm cần tránh (tùy chọn)" value={effectiveAvoid} onChangeText={setAvoidNote} placeholder="Ví dụ: hải sản, đậu phộng" helperText="Đã gộp Dị ứng thực phẩm và Chế độ ăn đặc biệt trong hồ sơ – sửa ở đây không đổi hồ sơ." multiline />
          </Card>

          <View style={styles.actionsRow}>
            <View style={{ flex: 1 }}><AppButton label="Quay lại" variant="secondary" onPress={() => setStep(1)} /></View>
            <View style={{ flex: 1 }}>
              <AppButton
                label="Tiếp tục"
                onPress={() => {
                  if (!effectiveGoal) { setGoalTouched(true); return; }
                  setStep(3);
                }}
              />
            </View>
          </View>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <SectionHeader title="Bước 3 · Thời gian & nguồn tham khảo" subtitle="Chọn thời lượng và tài liệu AI được dùng" />
          <Card>
            <Text style={styles.fieldLabel}>Thời gian lộ trình</Text>
            <View style={styles.dateRow}>
              <Pressable style={styles.dateField} onPress={() => setPicker('start')} accessibilityRole="button" accessibilityLabel="Chọn ngày bắt đầu">
                <Text style={styles.dateLabel}>Ngày bắt đầu</Text>
                <View style={styles.dateValueRow}>
                  <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                  <Text style={styles.dateValue}>{formatDate(startDate)}</Text>
                </View>
              </Pressable>
              <Pressable style={styles.dateField} onPress={() => setPicker('end')} accessibilityRole="button" accessibilityLabel="Chọn ngày kết thúc">
                <Text style={styles.dateLabel}>Ngày kết thúc</Text>
                <View style={styles.dateValueRow}>
                  <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                  <Text style={styles.dateValue}>{formatDate(endDate)}</Text>
                </View>
              </Pressable>
            </View>
            <Text style={styles.dateHint}>
              {`${daysBetween(startDate, endDate)} ngày · chọn ngày bắt đầu hoặc kết thúc, số ngày tự cập nhật. Bản nháp tự lưu khi tạo.`}
            </Text>
            {daysBetween(startDate, endDate) > 14 ? (
              <Text style={styles.durationWarning}>
                {`Lộ trình ${daysBetween(startDate, endDate)} ngày khá dài: nên chọn ngắn hạn (7–14 ngày) để dễ theo dõi và điều chỉnh kịp thời.`}
              </Text>
            ) : (
              <Text style={styles.durationHint}>Nên chọn ngắn hạn (7–14 ngày) để dễ theo dõi và điều chỉnh; lộ trình dài nên chia thành nhiều đợt.</Text>
            )}
          </Card>
          <Card>
            <Text style={styles.fieldLabel}>Giờ bữa ăn</Text>
            <Text style={styles.meta}>AI sắp thực đơn và gợi ý theo đúng nhịp sinh hoạt của bạn. Mặc định 07:00 / 12:00 / 18:30.</Text>
            <View style={styles.mealTimeRow}>
              {([
                { key: 'breakfast', label: 'Sáng' },
                { key: 'lunch', label: 'Trưa' },
                { key: 'dinner', label: 'Tối' },
              ] as const).map((meal) => (
                <View key={meal.key} style={styles.mealTimeField}>
                  <AppInput
                    label={meal.label}
                    value={mealTimes[meal.key]}
                    onChangeText={(value) => setMealTimes((current) => ({ ...current, [meal.key]: value }))}
                    placeholder="HH:mm"
                    maxLength={5}
                    keyboardType="numbers-and-punctuation"
                  />
                </View>
              ))}
            </View>
            {mealTimeError(mealTimes) ? <Text style={styles.fieldError}>{mealTimeError(mealTimes)}</Text> : null}
          </Card>
          <View style={styles.actionsRow}>
            <View style={{ flex: 1 }}><AppButton label="Quay lại" variant="secondary" onPress={() => setStep(2)} /></View>
            <View style={{ flex: 1 }}>
              <AppButton label="AI tạo xem trước" icon="sparkles-outline" variant="ai" loading={previewMutation.isPending} disabled={!!mealTimeError(mealTimes)} onPress={() => previewMutation.mutate()} />
            </View>
          </View>
          <Text style={styles.aiHint}>AI dùng toàn bộ tài liệu Dinh dưỡng đã duyệt, ưu tiên tài liệu theo bệnh lý trong hồ sơ của bạn.</Text>
          {previewMutation.isPending ? (
            <Card>
              <Text style={styles.cardTitle}>AI đang tạo lộ trình… {progress}%</Text>
              <ProgressBar value={progress} />
              <Text style={styles.aiHint}>Có thể mất 1–2 phút. Vui lòng giữ màn hình, bản nháp sẽ tự lưu ngay khi có kết quả.</Text>
            </Card>
          ) : null}
        </>
      ) : null}

      {step === 4 && previewMutation.data ? (
        <PreviewStep
          preview={previewMutation.data}
          expandedDay={expandedDay}
          onToggleDay={setExpandedDay}
          savedId={savedId}
          progress={progress}
          saving={createMutation.isPending}
          onActivate={() => activateMutation.mutate()}
          activating={activateMutation.isPending}
          canActivate={canActivate}
        />
      ) : null}

      <DatePickerSheet
        visible={picker === 'start'}
        title="Chọn ngày bắt đầu"
        value={startDate}
        onSelect={pickStart}
        onClose={() => setPicker(null)}
      />
      <DatePickerSheet
        visible={picker === 'end'}
        title="Chọn ngày kết thúc"
        value={endDate}
        minDate={startDate}
        onSelect={pickEnd}
        onClose={() => setPicker(null)}
      />
    </Screen>
  );
}

function StepBar({ step }: { step: Step }) {
  const labels = ['Hồ sơ', 'Mục tiêu', 'Thời gian', 'Xem trước'];
  return (
    <View style={styles.stepBar}>
      {labels.map((label, index) => {
        const active = step === index + 1;
        const done = step > index + 1;
        return (
          <View key={label} style={styles.stepItem}>
            <View style={[styles.stepDot, active && styles.stepDotActive, done && styles.stepDotDone]}>
              {done ? <Ionicons name="checkmark" size={11} color={colors.textInverse} /> : <Text style={[styles.stepNumber, active && { color: colors.textInverse }]}>{index + 1}</Text>}
            </View>
            <Text style={[styles.stepLabel, active && { color: colors.primary }]} numberOfLines={1}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

function PreviewStep({
  preview, expandedDay, onToggleDay, savedId, progress, saving, onActivate, activating, canActivate,
}: {
  preview: Awaited<ReturnType<typeof nutritionRoadmapService.preview>>;
  expandedDay: number | null;
  onToggleDay: (day: number | null) => void;
  savedId: number | null;
  progress: number;
  saving: boolean;
  onActivate: () => void;
  activating: boolean;
  canActivate: boolean;
}) {
  return (
    <>
      <SectionHeader title="Bước 4 · AI xem trước" subtitle="Bản nháp đã tự lưu khi tạo · kích hoạt để bắt đầu" />
      <Card variant="ai">
        <Text style={styles.previewName}>{preview.name}</Text>
        <Text style={styles.meta}>{preview.startDate} → {preview.endDate} · {preview.durationDays} ngày · {preview.type === 'ONE_DAY' ? 'Một ngày' : 'Nhiều ngày'}</Text>
        <Text style={styles.overview}>{preview.overview}</Text>
        {preview.focusPoints.map((point, index) => <Text key={`focus-${index}`} style={styles.focusPoint}>• {point}</Text>)}
        {preview.limitationNote ? <Text style={styles.limitation}>{preview.limitationNote}</Text> : null}
      </Card>

      <Card>
        <View style={styles.progressHeader}>
          <Text style={styles.cardTitle}>{savedId == null ? 'Đang tự lưu bản nháp' : 'Bản nháp đã tự lưu'}</Text>
          <Badge label={`${progress}%`} tone={savedId == null ? 'warning' : 'success'} compact />
        </View>
        <ProgressBar value={progress} />
        <Text style={styles.meta}>{savedId == null ? 'Lộ trình đang được lưu nháp, vui lòng đợi trong giây lát…' : 'Cân nặng baseline lấy từ Hồ sơ dinh dưỡng của bạn. Muốn đổi thì cập nhật hồ sơ trước khi kích hoạt.'}</Text>
        <AppButton label="Kích hoạt lộ trình" icon="play-circle-outline" loading={activating || saving} disabled={!canActivate || activating || saving} onPress={onActivate} />
      </Card>

      {preview.days.map((day) => (
        <DayPreviewCard key={day.dayIndex} day={day} expanded={expandedDay === day.dayIndex} onToggle={() => onToggleDay(expandedDay === day.dayIndex ? null : day.dayIndex)} />
      ))}
    </>
  );
}

function DayPreviewCard({ day, expanded, onToggle }: { day: PreviewDay; expanded: boolean; onToggle: () => void }) {
  return (
    <Card>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded }} style={styles.dayHeader}>
        <View style={styles.dayBadge}><Text style={styles.dayBadgeText}>{day.dayIndex + 1}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.dayDate}>{day.date}</Text>
          <Text style={styles.meta} numberOfLines={expanded ? undefined : 1}>{day.focus}</Text>
          {day.weeklyFocus ? <Text style={styles.weeklyNote} numberOfLines={expanded ? undefined : 2}>{day.weeklyFocus}</Text> : null}
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
      </Pressable>
      {expanded ? day.meals.map((meal) => (
        <View key={meal.mealType} style={styles.mealBlock}>
          <Text style={styles.mealLabel}>{MEAL_LABELS[meal.mealType]}</Text>
          {meal.options.map((option, index) => (
            <View key={`${meal.mealType}-${index}`} style={styles.optionBlock}>
              <Text style={styles.optionName}>{index + 1}. {option.name}</Text>
              <Text style={styles.meta}>
                {option.caloriesKcal != null ? `${Math.round(option.caloriesKcal)} kcal` : 'Chưa có dinh dưỡng'}
                {option.proteinG != null ? ` · Đạm ${Math.round(option.proteinG)}g` : ''}
                {option.carbohydratesG != null ? ` · Carb ${Math.round(option.carbohydratesG)}g` : ''}
                {option.fatG != null ? ` · Béo ${Math.round(option.fatG)}g` : ''}
              </Text>
            </View>
          ))}
        </View>
      )) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  stepBar: { flexDirection: 'row', gap: spacing.xs },
  stepItem: { flex: 1, alignItems: 'center', gap: 4 },
  stepDot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  stepDotActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  stepDotDone: { backgroundColor: colors.success, borderColor: colors.success },
  stepNumber: { ...typography.micro, color: colors.textSecondary, fontWeight: '800' },
  stepLabel: { ...typography.micro, color: colors.textTertiary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { ...typography.heading3, color: colors.textPrimary },
  progressHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
  meta: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 4 },
  durationWarning: { ...typography.caption, color: colors.error, lineHeight: 18, marginTop: 6, fontWeight: '600' },
  durationHint: { ...typography.caption, color: colors.textSecondary, lineHeight: 18, marginTop: 6 },
  missingRow: { flexDirection: 'row', gap: 8, marginTop: spacing.sm },
  missingLabel: { ...typography.label, color: colors.textPrimary },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  docCard: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  docCardChecked: { borderColor: colors.primary, backgroundColor: colors.primarySofter },
  docTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  docActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.md, marginBottom: spacing.xs },
  docActionText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  choiceChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  choiceChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceChipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  choiceChipTextActive: { color: colors.textInverse },
  choiceChipFromProfile: { ...typography.micro, color: colors.textTertiary },
  fieldError: { ...typography.caption, color: colors.error, marginTop: 6 },
  targetRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.sm },
  targetItem: { flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  targetValue: { ...typography.label, color: colors.textPrimary },
  targetLabel: { ...typography.micro, color: colors.textSecondary },
  mealTimeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  mealTimeField: { flex: 1 },
  fieldLabel: { ...typography.label, color: colors.textPrimary, marginBottom: spacing.sm },
  aiHint: { ...typography.caption, color: colors.aiAccent, textAlign: 'center', marginTop: spacing.sm },
  previewName: { ...typography.heading2, color: colors.textPrimary },
  overview: { ...typography.body, color: colors.textPrimary, lineHeight: 21, marginTop: spacing.sm },
  focusPoint: { ...typography.caption, color: colors.textPrimary, lineHeight: 19, marginTop: 4 },
  limitation: { ...typography.micro, color: colors.textTertiary, lineHeight: 15, marginTop: spacing.sm, fontStyle: 'italic' },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dayBadge: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  dayBadgeText: { ...typography.caption, color: colors.primary, fontWeight: '800' },
  dayDate: { ...typography.label, color: colors.textPrimary },
  mealBlock: { marginTop: spacing.md, gap: 6 },
  mealLabel: { ...typography.overline, color: colors.primary },
  optionBlock: { padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, gap: 4 },
  optionName: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  photoPicker: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.md, marginVertical: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.surfaceRaised },
  photoPickerText: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  weeklyNote: { ...typography.caption, color: colors.aiAccent, lineHeight: 18, marginTop: 6, fontStyle: 'italic' },
  dateRow: { flexDirection: 'row', gap: spacing.sm },
  dateField: { flex: 1, gap: 6, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  dateLabel: { ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  dateValueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dateValue: { ...typography.caption, color: colors.textPrimary, fontWeight: '700' },
  dateHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
  sheetTitle: { ...typography.heading3, color: colors.textPrimary, marginBottom: spacing.xs },
  sheetActions: { flexDirection: 'row', marginTop: spacing.sm },
  actionItem: { flex: 1 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calendarNav: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.surfaceRaised },
  calendarTitle: { ...typography.label, color: colors.textPrimary },
  calendarWeek: { flexDirection: 'row' },
  calendarWeekday: { flex: 1, textAlign: 'center', ...typography.micro, color: colors.textTertiary, fontWeight: '700' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  calendarCellSelected: { backgroundColor: colors.primary },
  calendarCellToday: { borderWidth: 1, borderColor: colors.primary },
  calendarDay: { ...typography.caption, color: colors.textPrimary },
  calendarDayDisabled: { color: colors.textTertiary, opacity: 0.4 },
  calendarDaySelected: { color: '#FFFFFF', fontWeight: '800' },
  calendarDayHint: { ...typography.micro, color: colors.primary },
});
