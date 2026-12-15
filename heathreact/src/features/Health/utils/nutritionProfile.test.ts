import { NUTRITION_GOAL_LABELS, hasNutritionProfile, maintenanceCalories, nutritionTargets, profileCompletion, savedProfileRows } from './nutritionProfile';
import type { ProfileResponse } from '@/api/services/profile.service';

const base: ProfileResponse = {
  id: 1,
  userId: 9,
  goal: 'Giảm cân',
  activityLevel: 'Trung bình',
  restrictions: 'Không có',
  painAreas: 'Không có',
  consent: true,
  avatarUrl: null,
  gender: 'MALE',
  age: 30,
  heightCm: 175,
  weightKg: 80,
  allergies: 'hải sản',
};

describe('Hồ sơ dinh dưỡng – tính toán', () => {
  it('chưa có mục tiêu dinh dưỡng → chưa có Nutrition Profile', () => {
    expect(hasNutritionProfile(base)).toBe(false);
    expect(nutritionTargets(base)).toBeNull();
    expect(NUTRITION_GOAL_LABELS.WEIGHT_LOSS).toBe('Giảm cân');
  });

  it('giảm cân → thâm hụt calo và đủ đạm theo cân nặng', () => {
    const profile = { ...base, nutritionGoal: 'WEIGHT_LOSS' as const };
    const targets = nutritionTargets(profile)!;
    expect(targets.calorieDelta).toBeLessThan(0);
    expect(targets.proteinG).toBe(Math.round(80 * 1.8));
    expect(targets.carbohydratesG).toBeGreaterThan(0);
  });

  it('tăng cơ → thặng dư nhẹ so với nhu cầu duy trì', () => {
    const targets = nutritionTargets({ ...base, nutritionGoal: 'MUSCLE_GAIN' })!;
    expect(targets.calorieDelta).toBeGreaterThan(0);
    expect(targets.proteinG).toBe(Math.round(80 * 2));
  });

  it('thiếu chiều cao/cân nặng/tuổi → không ước tính calo', () => {
    expect(maintenanceCalories({ ...base, heightCm: undefined })).toBeNull();
  });

  it('chỉ list thông tin cơ bản của hồ sơ, mục trống để null', () => {
    const rows = savedProfileRows({ ...base, gender: 'FEMALE' });
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    expect(rows.map((row) => row.key)).toEqual(['age', 'gender', 'height', 'weight', 'activity']);
    expect(byKey.age).toBe('30 tuổi');
    expect(byKey.gender).toBe('Nữ');
    expect(byKey.height).toBe('175 cm');
    expect(byKey.weight).toBe('80 kg');
    expect(savedProfileRows({ ...base, age: undefined, activityLevel: 'UNSPECIFIED' })[0].value).toBeNull();
  });

  it('completion chỉ tính các mục dinh dưỡng (0-100)', () => {
    // Dị ứng và đồng ý dữ liệu đã có = 2/6 mục dinh dưỡng.
    expect(profileCompletion(base)).toBe(Math.round((2 / 6) * 100));
    expect(profileCompletion({ ...base, nutritionGoal: 'MAINTENANCE', targetWeightKg: 80, foodPreferences: 'ăn chay', dietaryRestrictions: 'kiêng sữa', consent: true })).toBe(100);
    expect(profileCompletion(null)).toBe(0);
  });
});
