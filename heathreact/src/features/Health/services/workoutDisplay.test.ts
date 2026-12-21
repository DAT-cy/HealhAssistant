import type { RoadmapExerciseDetail } from '@/api/services/coach.service';
import { exerciseGoalLabel, exerciseMetaLabel, restTypeLabel } from './workoutDisplay';

function exercise(overrides: Partial<RoadmapExerciseDetail> = {}): RoadmapExerciseDetail {
  return { name: 'Squat', sets: 3, reps: '10 lần', restSeconds: '90 giây', note: '', ...overrides };
}

describe('workoutDisplay', () => {
  it('hiển thị hiệp × lần kèm thời gian nghỉ cụ thể và loại nghỉ', () => {
    expect(exerciseMetaLabel(exercise({ restType: 'ACTIVE_RECOVERY' })))
      .toBe('3 hiệp × 10 lần · nghỉ 90 giây (phục hồi chủ động)');
    expect(exerciseMetaLabel(exercise({ restType: 'FULL_REST' })))
      .toBe('3 hiệp × 10 lần · nghỉ 90 giây (nghỉ hoàn toàn)');
  });

  it('dữ liệu cũ thiếu loại nghỉ vẫn đọc được', () => {
    expect(restTypeLabel(exercise())).toBe('nghỉ hoàn toàn');
  });

  it('thêm số chặng, quãng đường và nghỉ giữa chặng khi có', () => {
    const label = exerciseMetaLabel(exercise({ rounds: 4, distancePerRoundKm: 1.25, restBetweenRoundsSeconds: 60 }));
    expect(label).toContain('4 chặng');
    expect(label).toContain('1.25 km/chặng');
    expect(label).toContain('nghỉ chặng 60 giây');
  });

  it('nhãn mục tiêu gồm quãng đường, pace, tốc độ, thời lượng, cường độ', () => {
    const label = exerciseGoalLabel(exercise({
      distanceKm: 5, paceMinPerKm: 6.5, speedKmh: 9.2, durationMinutes: 32, intensity: 'Trung bình',
    }));
    expect(label).toContain('5.0 km');
    expect(label).toContain('pace 6:30/km');
    expect(label).toContain('9.2 km/h');
    expect(label).toContain('32 phút');
    expect(label).toContain('cường độ Trung bình');
  });

  it('bài chỉ có thời lượng thì nhãn mục tiêu rỗng', () => {
    expect(exerciseGoalLabel(exercise())).toBe('');
  });
});
