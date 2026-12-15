import type { MealLogEntry } from '@/api/services/nutrition.service';
import type { DailyCheckinSummary } from '@/api/services/health-tracking.service';
import type { ProfileResponse } from '@/api/services/profile.service';

export type MacroTotals = {
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  /** So bua da ghi nhan co uoc tinh dinh duong. */
  loggedMeals: number;
};

/**
 * Cong don dinh duong tu cac bua an da ghi nhan.
 * Dung diem giua cua khoang uoc tinh de phan anh trung thuc do khong chan ma
 * backend tra ve (caloriesMin/Max, proteinMin/Max...).
 */
export function summarizeMeals(entries: MealLogEntry[]): MacroTotals {
  const totals: MacroTotals = { calories: 0, protein: 0, carbohydrates: 0, fat: 0, loggedMeals: 0 };
  for (const entry of entries) {
    const estimate = entry.analysis?.nutritionEstimate;
    if (!estimate?.available) continue;
    const calories = midpoint(estimate.caloriesMin, estimate.caloriesMax);
    const protein = midpoint(estimate.proteinMinG, estimate.proteinMaxG);
    const carbohydrates = midpoint(estimate.carbohydratesMinG, estimate.carbohydratesMaxG);
    const fat = midpoint(estimate.fatMinG, estimate.fatMaxG);
    if (!calories && !protein && !carbohydrates && !fat) continue;
    totals.calories += calories;
    totals.protein += protein;
    totals.carbohydrates += carbohydrates;
    totals.fat += fat;
    totals.loggedMeals += 1;
  }
  return totals;
}

function midpoint(min: number | null | undefined, max: number | null | undefined) {
  if (min == null && max == null) return 0;
  if (min == null) return max ?? 0;
  if (max == null) return min;
  return (min + max) / 2;
}

const ACTIVITY_FACTORS: { keywords: string[]; factor: number }[] = [
  { keywords: ['chuyen nghiep', 'van dong vien', 'cuc cao', 'very active'], factor: 1.9 },
  { keywords: ['nang dong', 'tich cuc', 'thuong xuyen', 'active'], factor: 1.725 },
  { keywords: ['trung binh', 'vua', 'moderate'], factor: 1.55 },
  { keywords: ['nhe', 'it van dong', 'light'], factor: 1.375 },
  { keywords: ['moi bat dau', 'it', 'nghi', 'sedentary'], factor: 1.2 },
];

/**
 * Muc tieu calo hang ngay uoc tinh theo cong thuc Mifflin-St Jeor + he so hoat dong.
 * Chi dung du lieu that trong ho so; neu thieu thi tra ve null de UI hien thi "--".
 */
export function dailyCalorieTarget(profile?: ProfileResponse | null): number | null {
  if (!profile?.heightCm || !profile.weightKg || !profile.age) return null;
  const height = profile.heightCm;
  const weight = profile.weightKg;
  const age = profile.age;
  const base = profile.gender === 'FEMALE'
    ? 10 * weight + 6.25 * height - 5 * age - 161
    : 10 * weight + 6.25 * height - 5 * age + 5;
  const activity = (profile.activityLevel ?? '').toLowerCase();
  const factor = ACTIVITY_FACTORS.find((item) => item.keywords.some((keyword) => activity.includes(keyword)))?.factor ?? 1.4;
  return Math.round(base * factor);
}

/** He so calo cho 1 g protein / carbohydrate / fat (4 / 4 / 9). */
export const MACRO_CALORIES = { protein: 4, carbohydrates: 4, fat: 9 } as const;

export function macroCalories(totals: Pick<MacroTotals, 'protein' | 'carbohydrates' | 'fat'>) {
  return totals.protein * MACRO_CALORIES.protein
    + totals.carbohydrates * MACRO_CALORIES.carbohydrates
    + totals.fat * MACRO_CALORIES.fat;
}

/**
 * Diem suc khoe tong hop (0-100) chi tinh tu du lieu that da ghi nhan.
 * Moi thanh phan dong gop theo trong so va duoc chuan hoa ve 0-1.
 */
export function computeHealthScore(input: {
  checkin?: DailyCheckinSummary | null;
  roadmapPercent?: number | null;
  mealsLogged?: number;
  workoutSessions?: number;
}): number {
  const { checkin, roadmapPercent, mealsLogged = 0, workoutSessions = 0 } = input;
  const parts: { value: number; weight: number }[] = [];

  if (checkin?.averageSleepHours != null) {
    parts.push({ value: clamp01((checkin.averageSleepHours - 4) / 4), weight: 25 });
  }
  if (checkin?.averageEnergyLevel != null) {
    parts.push({ value: clamp01((checkin.averageEnergyLevel - 1) / 4), weight: 20 });
  }
  if (checkin?.averageFatigueLevel != null) {
    parts.push({ value: clamp01((5 - checkin.averageFatigueLevel) / 4), weight: 15 });
  }
  if (roadmapPercent != null) {
    parts.push({ value: clamp01(roadmapPercent / 100), weight: 20 });
  }
  parts.push({ value: clamp01(mealsLogged / 3), weight: 10 });
  parts.push({ value: clamp01(workoutSessions / 5), weight: 10 });

  if (!parts.length) return 0;
  const totalWeight = parts.reduce((sum, part) => sum + part.weight, 0);
  const score = parts.reduce((sum, part) => sum + part.value * part.weight, 0) / totalWeight;
  return Math.round(clamp01(score) * 100);
}

export function healthScoreLabel(score: number) {
  if (score >= 85) return 'Rất tốt';
  if (score >= 70) return 'Tốt';
  if (score >= 50) return 'Khá';
  if (score >= 30) return 'Cần cải thiện';
  return 'Chưa đủ dữ liệu';
}

export function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function bmiOf(heightCm?: number | null, weightKg?: number | null) {
  if (!heightCm || !weightKg) return null;
  const meters = heightCm / 100;
  if (meters <= 0) return null;
  return weightKg / (meters * meters);
}

export function bmiLabel(bmi: number) {
  if (bmi < 18.5) return 'Gầy';
  if (bmi < 25) return 'Bình thường';
  if (bmi < 30) return 'Thừa cân';
  return 'Béo';
}
