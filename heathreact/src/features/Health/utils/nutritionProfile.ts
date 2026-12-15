import type { NutritionGoal, ProfileResponse } from '@/api/services/profile.service';

/**
 * Dữ liệu Hồ sơ dinh dưỡng dùng chung cho màn hình Hồ sơ dinh dưỡng và tab Dinh dưỡng.
 * Chỉ tính từ dữ liệu thật trong hồ sơ; thiếu dữ liệu thì trả null để UI hiển thị "--".
 */

export const NUTRITION_GOALS: { value: NutritionGoal; label: string; short: string; icon: string; hint: string }[] = [
  { value: 'WEIGHT_LOSS', label: 'Giảm cân', short: 'Giảm cân', icon: 'trending-down-outline', hint: 'Thâm hụt năng lượng nhẹ, giữ đủ đạm để không mất cơ.' },
  { value: 'WEIGHT_GAIN', label: 'Tăng cân', short: 'Tăng cân', icon: 'trending-up-outline', hint: 'Thặng dư năng lượng nhẹ, ưu tiên bữa giàu dinh dưỡng.' },
  { value: 'MUSCLE_GAIN', label: 'Tăng cơ', short: 'Tăng cơ', icon: 'barbell-outline', hint: 'Đủ đạm và năng lượng cho tập luyện kháng lực.' },
  { value: 'MAINTENANCE', label: 'Duy trì cân nặng', short: 'Duy trì', icon: 'remove-outline', hint: 'Giữ cân nặng ổn định, ăn uống điều độ.' },
  { value: 'HEALTHY_EATING', label: 'Ăn uống cân bằng', short: 'Cân bằng', icon: 'leaf-outline', hint: 'Đa dạng thực phẩm, cân bằng các nhóm chất.' },
];

export const NUTRITION_GOAL_LABELS: Record<NutritionGoal, string> = {
  WEIGHT_LOSS: 'Giảm cân',
  WEIGHT_GAIN: 'Tăng cân',
  MUSCLE_GAIN: 'Tăng cơ',
  MAINTENANCE: 'Duy trì cân nặng',
  HEALTHY_EATING: 'Ăn uống cân bằng',
};

/** Mục tiêu dinh dưỡng đã chọn (chưa chọn thì null). */
export function nutritionGoalOf(profile?: ProfileResponse | null): NutritionGoal | null {
  const value = profile?.nutritionGoal;
  return value && value in NUTRITION_GOAL_LABELS ? value : null;
}

export function hasNutritionProfile(profile?: ProfileResponse | null): boolean {
  return nutritionGoalOf(profile) != null;
}

/** Thông tin cơ bản của hồ sơ người dùng (tuổi, giới tính, chiều cao, cân nặng, vận động). */
export function savedProfileRows(profile?: ProfileResponse | null) {
  return [
    { key: 'age', label: 'Tuổi', icon: 'calendar-outline', value: profile?.age ? `${profile.age} tuổi` : null },
    { key: 'gender', label: 'Giới tính', icon: 'male-female-outline', value: profile?.gender === 'MALE' ? 'Nam' : profile?.gender === 'FEMALE' ? 'Nữ' : null },
    { key: 'height', label: 'Chiều cao', icon: 'resize-outline', value: profile?.heightCm ? `${profile.heightCm} cm` : null },
    { key: 'weight', label: 'Cân nặng', icon: 'scale-outline', value: profile?.weightKg ? `${profile.weightKg} kg` : null },
    { key: 'activity', label: 'Mức độ vận động', icon: 'walk-outline', value: profile?.activityLevel && profile.activityLevel !== 'UNSPECIFIED' ? profile.activityLevel : null },
  ];
}

const ACTIVITY_FACTORS: { keywords: string[]; factor: number }[] = [
  { keywords: ['chuyen nghiep', 'vận động viên', 'cuc cao', 'very active'], factor: 1.9 },
  { keywords: ['nang dong', 'năng động', 'tich cuc', 'thường xuyên', 'active'], factor: 1.725 },
  { keywords: ['trung binh', 'trung bình', 'vua', 'moderate'], factor: 1.55 },
  { keywords: ['nhe', 'nhẹ', 'it van dong', 'ít vận động', 'light'], factor: 1.375 },
  { keywords: ['moi bat dau', 'mới bắt đầu', 'nghi', 'nghỉ', 'sedentary'], factor: 1.2 },
];

/** Hệ số vận động suy ra từ mô tả mức vận động đã lưu trong hồ sơ. */
export function activityFactor(activityLevel?: string | null): number {
  const text = (activityLevel ?? '').toLowerCase();
  return ACTIVITY_FACTORS.find((item) => item.keywords.some((keyword) => text.includes(keyword)))?.factor ?? 1.4;
}

/** Calo theo công thức Mifflin-St Jeor nhân hệ số vận động (TDEE). */
export function maintenanceCalories(profile?: ProfileResponse | null): number | null {
  if (!profile?.heightCm || !profile.weightKg || !profile.age) return null;
  const base = profile.gender === 'FEMALE'
    ? 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age - 161
    : 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + 5;
  return Math.round(base * activityFactor(profile.activityLevel));
}

export interface NutritionTargets {
  calories: number;
  proteinG: number;
  carbohydratesG: number;
  fatG: number;
  /** Chênh lệch so với nhu cầu duy trì (âm = thâm hụt). */
  calorieDelta: number;
}

/**
 * Mục tiêu calo/macros theo mục tiêu dinh dưỡng.
 * Cần cân nặng hiện tại; cân nặng mục tiêu chỉ dùng để tính đạm (nếu có).
 */
export function nutritionTargets(profile?: ProfileResponse | null): NutritionTargets | null {
  const maintenance = maintenanceCalories(profile);
  const goal = nutritionGoalOf(profile);
  if (maintenance == null || !goal) return null;
  const weight = profile?.weightKg ?? null;
  const referenceWeight = profile?.targetWeightKg && goal === 'WEIGHT_LOSS' ? Math.min(profile.targetWeightKg, weight ?? profile.targetWeightKg) : (weight ?? profile?.targetWeightKg);
  const deltaPercent: Record<NutritionGoal, number> = {
    WEIGHT_LOSS: -0.15,
    WEIGHT_GAIN: 0.12,
    MUSCLE_GAIN: 0.08,
    MAINTENANCE: 0,
    HEALTHY_EATING: 0,
  };
  const floor = profile?.gender === 'FEMALE' ? 1200 : 1500;
  const calories = Math.max(floor, Math.round((maintenance * (1 + deltaPercent[goal])) / 10) * 10);
  const proteinPerKg: Record<NutritionGoal, number> = {
    WEIGHT_LOSS: 1.8,
    WEIGHT_GAIN: 1.6,
    MUSCLE_GAIN: 2,
    MAINTENANCE: 1.4,
    HEALTHY_EATING: 1.4,
  };
  const proteinG = referenceWeight ? Math.round(referenceWeight * proteinPerKg[goal]) : Math.round((calories * 0.2) / 4);
  const fatG = Math.round((calories * 0.25) / 9);
  const carbohydratesG = Math.max(0, Math.round((calories - proteinG * 4 - fatG * 9) / 4));
  return { calories, proteinG, carbohydratesG, fatG, calorieDelta: calories - maintenance };
}

/** BMI từ hồ sơ (không phải chẩn đoán). */
export function bmiOf(profile?: ProfileResponse | null): number | null {
  if (!profile?.heightCm || !profile?.weightKg) return null;
  const meters = profile.heightCm / 100;
  return meters > 0 ? profile.weightKg / (meters * meters) : null;
}

export function bmiLabel(bmi: number): string {
  if (bmi < 18.5) return 'Gầy';
  if (bmi < 25) return 'Bình thường';
  if (bmi < 30) return 'Thừa cân';
  return 'Béo';
}

/** Tỉ lệ hoàn thiện Hồ sơ dinh dưỡng (0-100) để vẽ vòng tròn tiến độ. */
/** Mức hoàn thiện Hồ sơ dinh dưỡng: chỉ tính các mục thuộc dinh dưỡng. */
export function profileCompletion(profile?: ProfileResponse | null): number {
  const checks = [
    Boolean(nutritionGoalOf(profile)),
    Boolean(profile?.targetWeightKg),
    Boolean(profile?.allergies?.trim()),
    Boolean(profile?.foodPreferences?.trim()),
    Boolean(profile?.dietaryRestrictions?.trim()),
    Boolean(profile?.consent),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
