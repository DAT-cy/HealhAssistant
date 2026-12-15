import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';
import type { ImagePickerAsset } from 'expo-image-picker';
import type { ProfileGender } from '@/components/ui/Avatar';
import { appendFile } from '@/utils/formFile';

export interface ProfileRequest {
  goal?: string;
  activityLevel?: string;
  gender?: ProfileGender | null;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  restrictions?: string;
  painAreas?: string;
  consent?: boolean;
  diseaseCodes?: string | null;
  symptoms?: string | null;
  medicalHistory?: string | null;
  familyHistory?: string | null;
  allergies?: string | null;
  medications?: string | null;
  lifestyleNotes?: string | null;
  sleepHours?: number | null;
  healthMetrics?: string | null;
  // Hồ sơ dinh dưỡng (đọc từ ProfileResponse; cập nhật qua updateNutritionProfile)
  targetWeightKg?: number | null;
  nutritionGoal?: NutritionGoal | null;
  foodPreferences?: string | null;
  dietaryRestrictions?: string | null;
}

export interface ProfileResponse extends Omit<ProfileRequest, 'goal' | 'activityLevel' | 'consent' | 'restrictions' | 'painAreas'> {
  id: number;
  userId: number;
  goal: string;
  activityLevel: string;
  restrictions: string;
  painAreas: string;
  consent: boolean;
  avatarUrl: string | null;
  diseaseCodes?: string | null;
  symptoms?: string | null;
  medicalHistory?: string | null;
  familyHistory?: string | null;
  allergies?: string | null;
  medications?: string | null;
  lifestyleNotes?: string | null;
  sleepHours?: number | null;
  healthMetrics?: string | null;
  targetWeightKg?: number | null;
  nutritionGoal?: NutritionGoal | null;
  foodPreferences?: string | null;
  dietaryRestrictions?: string | null;
}

/** Mục tiêu dinh dưỡng của Hồ sơ dinh dưỡng (Nutrition Profile). */
export type NutritionGoal = 'WEIGHT_LOSS' | 'WEIGHT_GAIN' | 'MUSCLE_GAIN' | 'MAINTENANCE' | 'HEALTHY_EATING';

/** Các trường cập nhật được trong màn Hồ sơ dinh dưỡng (dinh dưỡng + chỉ số cơ bản). */
export interface NutritionProfileUpdate {
  targetWeightKg?: number;
  nutritionGoal?: NutritionGoal;
  foodPreferences?: string;
  dietaryRestrictions?: string;
  allergies?: string;
  consent?: boolean;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  gender?: ProfileGender;
  activityLevel?: string;
}

export const profileService = {
  getMine: () => apiClient.request<ProfileResponse>(`${apiVersion}/profiles/me`),
  /** Chỉ bật/tắt đồng ý sử dụng dữ liệu hồ sơ. */
  updateConsent: (consent: boolean) => apiClient.request<ProfileResponse>(`${apiVersion}/profiles/me/consent`, { method: 'PATCH', body: JSON.stringify({ consent }) }),
  /** Cập nhật các mục dinh dưỡng và chỉ số cơ bản (tuổi, chiều cao, cân nặng, giới tính, vận động) tại một màn. */
  updateNutritionProfile: (body: NutritionProfileUpdate) =>
    apiClient.request<ProfileResponse>(`${apiVersion}/profiles/me/nutrition`, { method: 'PATCH', body: JSON.stringify(body) }),
  save: (body: ProfileRequest) => apiClient.request<ProfileResponse>(`${apiVersion}/profiles`, { method: 'POST', body: JSON.stringify(body) }),
  uploadAvatar: async (asset: ImagePickerAsset) => {
    const form = new FormData();
    await appendFile(form, 'file', { uri: asset.uri, name: asset.fileName ?? 'avatar.jpg', type: asset.mimeType ?? 'image/jpeg', file: asset.file });
    return apiClient.request<ProfileResponse>(`${apiVersion}/profiles/me/avatar`, { method: 'POST', body: form });
  },
};
