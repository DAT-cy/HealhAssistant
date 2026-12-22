import { apiClient } from '../client';
import { apiVersion, baseURL } from '@/config/api.config';
import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { appendFile } from '@/utils/formFile';

/**
 * Lộ trình Dinh dưỡng (BA-Nutrition-Roadmap.md).
 * Mọi endpoint đều xác thực; user_id do backend lấy từ token.
 */

export type RoadmapType = 'MULTI_DAY' | 'ONE_DAY';
export type RoadmapStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ENDED_EARLY' | 'CANCELLED';
export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER';
export type MealStatus = 'PENDING' | 'SELECTED' | 'COMPLETED' | 'SKIPPED';
export type DayStatus = 'UPCOMING' | 'IN_PROGRESS' | 'PARTIALLY_COMPLETED' | 'COMPLETED' | 'SKIPPED' | 'MISSED';

export interface MissingField { field: string; label: string; hint: string }
export interface NutritionProfileCheck {
  ready: boolean;
  profileId: number | null;
  currentWeightKg: number | null;
  /** Bệnh lý đã khai trong hồ sơ (mã trong danh mục bệnh). */
  diseaseCodes: string[];
  missingFields: MissingField[];
  notes: string[];
}

export interface NutritionKnowledgeDocument {
  id: number;
  title: string;
  description: string | null;
  documentType: string;
  sourceOrganization: string | null;
  sourceUrl: string | null;
  /** Mã bệnh tài liệu hướng dẫn; null = tài liệu chung. */
  diseaseCode: string | null;
  chunkCount: number;
}

export interface Ingredient { name: string; amount: string; note: string }
export interface MealRecipe {
  available: boolean;
  dishName: string;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  cookingMethod: string;
  ingredients: Ingredient[];
  steps: string[];
  healthyTips: string[];
  /** true khi công thức do AI tự soạn vì kho tài liệu chưa có cách chế biến món này. */
  aiGenerated?: boolean;
}

export interface PreviewOption {
  name: string;
  description: string;
  recipe: MealRecipe;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbohydratesG: number | null;
  fatG: number | null;
  sourceTitle: string | null;
}
export interface PreviewMeal { mealType: MealType; options: PreviewOption[] }
export interface PreviewDay { dayIndex: number; date: string; focus: string; meals: PreviewMeal[]; weeklyFocus?: string | null }
export interface SourceReference { documentId: number; title: string; sourceOrganization?: string | null; sourceUrl?: string | null }

export interface RoadmapPreview {
  name: string;
  type: RoadmapType;
  goal: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  overview: string;
  focusPoints: string[];
  sources: SourceReference[];
  days: PreviewDay[];
  limitationNote: string;
  modelVersion: string;
}

export interface RoadmapSummary {
  id: number;
  name: string;
  type: RoadmapType;
  status: RoadmapStatus;
  goal: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  completedMeals: number;
  totalMeals: number;
  progressPercent: number;
  baselineWeightKg: number | null;
  endlineWeightKg: number | null;
  hasEvaluation: boolean;
  createdAt: string;
}

export interface RoadmapDetail {
  id: number;
  name: string;
  type: RoadmapType;
  status: RoadmapStatus;
  goal: string;
  startDate: string;
  endDate: string;
  durationDays: number;
  overview: string;
  endReason: string | null;
  createdAt: string;
  activatedAt: string | null;
  endedAt: string | null;
  baseline: { id: number; weightKg: number; photoUrl: string | null; note: string | null; recordedAt: string } | null;
  endline: { id: number; weightKg: number; photoUrl: string | null; note: string | null; recordedAt: string } | null;
  sources: { documentId: number; title: string }[];
  completedMeals: number;
  skippedMeals: number;
  totalMeals: number;
  progressPercent: number;
  hasEvaluation: boolean;
}

export interface CalendarDay {
  date: string;
  dayIndex: number;
  status: DayStatus;
  label: string;
  completedMeals: number;
  totalMeals: number;
  mealLabels: string[];
}
export interface RoadmapCalendar {
  roadmapId: number;
  name: string;
  roadmapStatus: RoadmapStatus;
  month: number;
  year: number;
  days: CalendarDay[];
  completedDays: number;
  totalDays: number;
}

export interface DayOption {
  id: number;
  optionIndex: number;
  name: string;
  description: string;
  recipe: MealRecipe;
  caloriesKcal: number | null;
  proteinG: number | null;
  carbohydratesG: number | null;
  fatG: number | null;
  sourceTitle: string | null;
}
export interface DayMeal {
  id: number;
  mealType: MealType;
  /** Giờ bữa (HH:mm) người dùng chọn khi tạo lộ trình; null = chưa đặt. */
  mealTime?: string | null;
  status: MealStatus;
  selectedOptionId: number | null;
  selectedName: string | null;
  completedAt: string | null;
  skippedReason: string | null;
  options: DayOption[];
}
export interface RoadmapDay {
  id: number;
  roadmapId: number;
  roadmapStatus: RoadmapStatus;
  dayIndex: number;
  date: string;
  status: DayStatus;
  focus: string;
  weeklyFocus?: string | null;
  editable: boolean;
  /** Người dùng đã chủ động bỏ qua cả ngày. */
  overrodeDay: boolean;
  meals: DayMeal[];
}

export interface RoadmapEvaluation {
  roadmapId: number;
  weightChange: string;
  weightChangeKg: number | null;
  mealCompletionRate: number | null;
  completedMeals: number | null;
  skippedMeals: number | null;
  missedMeals: number | null;
  eligibleMeals: number | null;
  totalDays: number | null;
  completedDays: number | null;
  skippedDays: number | null;
  missedDays: number | null;
  pendingDays: number | null;
  summary: string;
  strengths: string[];
  gaps: string[];
  limitations: string[];
  recommendations: string[];
  aiAssessment: string | null;
  modelVersion: string;
  createdAt: string;
}

export interface PreviewMealTimes { breakfast: string; lunch: string; dinner: string }

export interface PreviewInput {
  type: RoadmapType;
  startDate?: string;
  durationDays?: number;
  name?: string;
  goal?: string;
  preferences?: string;
  weeklyNote?: string;
  budgetNote?: string;
  /** Dị ứng / thực phẩm cần tránh (gộp từ hồ sơ hoặc người dùng sửa tại bước thiết lập). */
  avoidNote?: string;
  /** Giờ 3 bữa (HH:mm); bỏ trống thì backend dùng 07:00 / 12:00 / 18:30. */
  mealTimes?: PreviewMealTimes;
}

async function appendPickedFile(form: FormData, field: string, asset: ImagePickerAsset, fallbackName: string) {
  if (Platform.OS === 'web') {
    const blob = asset.file ?? await (await fetch(asset.uri)).blob();
    form.append(field, blob, asset.fileName ?? fallbackName);
  } else {
    await appendFile(form, field, { uri: asset.uri, name: asset.fileName ?? fallbackName, type: asset.mimeType ?? 'image/jpeg' });
  }
}


/** Đường dẫn ảnh baseline/endline là endpoint có xác thực (không phải URL công khai). */
export function nutritionPhotoUrl(photoUrl: string | null | undefined) {
  if (!photoUrl) return null;
  if (/^https?:\/\//.test(photoUrl)) return photoUrl;
  return `${baseURL}${photoUrl}`;
}

export const nutritionRoadmapService = {
  profileCheck: () => apiClient.request<NutritionProfileCheck>(`${apiVersion}/nutrition/roadmap/profile-check`),
  knowledgeDocuments: () => apiClient.request<NutritionKnowledgeDocument[]>(`${apiVersion}/nutrition/knowledge-documents`),
  preview: (input: PreviewInput) =>
    apiClient.request<RoadmapPreview>(`${apiVersion}/nutrition/roadmaps/preview`, { method: 'POST', body: JSON.stringify(input), ai: true }),
  create: (plan: PreviewInput) =>
    apiClient.request<RoadmapDetail>(`${apiVersion}/nutrition/roadmaps`, { method: 'POST', body: JSON.stringify({ plan }), ai: true }),
  list: () => apiClient.request<RoadmapSummary[]>(`${apiVersion}/nutrition/roadmaps`),
  detail: (id: number) => apiClient.request<RoadmapDetail>(`${apiVersion}/nutrition/roadmaps/${id}`),
  calendar: (id: number, month?: number, year?: number) => {
    const query = new URLSearchParams();
    if (month) query.set('month', String(month));
    if (year) query.set('year', String(year));
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return apiClient.request<RoadmapCalendar>(`${apiVersion}/nutrition/roadmaps/${id}/calendar${suffix}`);
  },
  day: (id: number, date: string) => apiClient.request<RoadmapDay>(`${apiVersion}/nutrition/roadmaps/${id}/days/${encodeURIComponent(date)}`),
  today: () => apiClient.request<RoadmapDay>(`${apiVersion}/nutrition/today`),
  activate: (id: number) =>
    apiClient.request<RoadmapDetail>(`${apiVersion}/nutrition/roadmaps/${id}/activate`, { method: 'POST' }),
  askMeal: (mealId: number, question: string, selectedOptionId?: number | null) =>
    apiClient.request<NutritionAnswer>(`${apiVersion}/nutrition/meals/${mealId}/ask`, { method: 'POST', ai: true, body: JSON.stringify({ question, selectedOptionId }) }),
  askOption: (optionId: number, question: string) =>
    apiClient.request<NutritionAnswer>(`${apiVersion}/nutrition/meal-options/${optionId}/ask`, { method: 'POST', ai: true, body: JSON.stringify({ question }) }),
  selectMeal: (mealId: number, optionId: number) =>
    apiClient.request<DayMeal>(`${apiVersion}/nutrition/meals/${mealId}/select?optionId=${optionId}`, { method: 'POST' }),
  completeMeal: (mealId: number) => apiClient.request<RoadmapDay>(`${apiVersion}/nutrition/meals/${mealId}/complete`, { method: 'POST' }),
  skipMeal: (mealId: number, reason?: string) => {
    const query = reason?.trim() ? `?reason=${encodeURIComponent(reason.trim())}` : '';
    return apiClient.request<RoadmapDay>(`${apiVersion}/nutrition/meals/${mealId}/skip${query}`, { method: 'POST' });
  },
  skipDay: (dayId: number, reason?: string) => {
    const query = reason?.trim() ? `?reason=${encodeURIComponent(reason.trim())}` : '';
    return apiClient.request<RoadmapDay>(`${apiVersion}/nutrition/roadmap-days/${dayId}/skip${query}`, { method: 'POST' });
  },
  endEarly: (id: number, reason?: string) => {
    const query = reason?.trim() ? `?reason=${encodeURIComponent(reason.trim())}` : '';
    return apiClient.request<RoadmapDetail>(`${apiVersion}/nutrition/roadmaps/${id}/end-early${query}`, { method: 'POST' });
  },
  submitEndline: async (id: number, weightKg: number, asset: ImagePickerAsset, note?: string) => {
    const form = new FormData();
    form.append('weightKg', String(weightKg));
    if (note?.trim()) form.append('note', note.trim());
    await appendPickedFile(form, 'photo', asset, 'roadmap-photo.jpg');
    return apiClient.request<RoadmapDetail>(`${apiVersion}/nutrition/roadmaps/${id}/endline`, { method: 'POST', body: form });
  },
  evaluate: (id: number) =>
    apiClient.request<RoadmapEvaluation>(`${apiVersion}/nutrition/roadmaps/${id}/evaluate`, { method: 'POST', ai: true }),
  evaluation: (id: number) => apiClient.request<RoadmapEvaluation>(`${apiVersion}/nutrition/roadmaps/${id}/evaluation`),
};

export interface NutritionAnswer { answer: string }

export const MEAL_LABELS: Record<MealType, string> = {
  BREAKFAST: 'Bữa sáng',
  LUNCH: 'Bữa trưa',
  DINNER: 'Bữa tối',
};

export const ROADMAP_STATUS_LABELS: Record<RoadmapStatus, string> = {
  DRAFT: 'Bản nháp',
  ACTIVE: 'Đang thực hiện',
  PAUSED: 'Tạm dừng',
  COMPLETED: 'Hoàn thành',
  ENDED_EARLY: 'Kết thúc sớm',
  CANCELLED: 'Đã hủy',
};

export const DAY_STATUS_LABELS: Record<DayStatus, string> = {
  UPCOMING: 'Chưa đến',
  IN_PROGRESS: 'Đang thực hiện',
  PARTIALLY_COMPLETED: 'Hoàn thành một phần',
  COMPLETED: 'Hoàn thành',
  SKIPPED: 'Đã bỏ qua',
  MISSED: 'Bỏ lỡ',
};

export const MEAL_STATUS_LABELS: Record<MealStatus, string> = {
  PENDING: 'Chưa thực hiện',
  SELECTED: 'Đã chọn món',
  COMPLETED: 'Đã hoàn thành',
  SKIPPED: 'Đã bỏ qua',
};
