import type { RoadmapExerciseDetail } from '@/api/services/coach.service';

/** Loại nghỉ đọc được: dữ liệu cũ không có thì coi như nghỉ hoàn toàn. */
export function restTypeLabel(exercise: RoadmapExerciseDetail): string {
  return exercise.restType === 'ACTIVE_RECOVERY' ? 'phục hồi chủ động' : 'nghỉ hoàn toàn';
}

/** Dòng thông số ngắn của một bài: hiệp × lần, thời gian thực hiện và thời gian nghỉ cụ thể. */
export function exerciseMetaLabel(exercise: RoadmapExerciseDetail): string {
  const parts = [`${exercise.sets} hiệp × ${exercise.reps}`];
  if (exercise.restSeconds) parts.push(`nghỉ ${exercise.restSeconds} (${restTypeLabel(exercise)})`);
  if (exercise.rounds && exercise.rounds > 1) {
    const perRound = exercise.distancePerRoundKm
      ? ` · ${exercise.distancePerRoundKm.toFixed(2)} km/chặng`
      : '';
    const restBetween = exercise.restBetweenRoundsSeconds
      ? ` · nghỉ chặng ${exercise.restBetweenRoundsSeconds} giây`
      : '';
    parts.push(`${exercise.rounds} chặng${perRound}${restBetween}`);
  }
  return parts.join(' · ');
}

/** Nhãn mục tiêu hoàn thành của một bài (rỗng khi bài chỉ có thời lượng). */
export function exerciseGoalLabel(exercise: RoadmapExerciseDetail): string {
  const parts: string[] = [];
  if (exercise.distanceKm && exercise.distanceKm > 0) parts.push(`${exercise.distanceKm.toFixed(1)} km`);
  if (exercise.steps && exercise.steps > 0) parts.push(`${exercise.steps.toLocaleString('vi-VN')} bước`);
  if (exercise.paceMinPerKm && exercise.paceMinPerKm > 0) {
    const totalSeconds = Math.round(exercise.paceMinPerKm * 60);
    parts.push(`pace ${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}/km`);
  }
  if (exercise.speedKmh && exercise.speedKmh > 0) parts.push(`${exercise.speedKmh.toFixed(1)} km/h`);
  if (exercise.durationMinutes && exercise.durationMinutes > 0) parts.push(`${exercise.durationMinutes} phút`);
  if (exercise.intensity) parts.push(`cường độ ${exercise.intensity}`);
  return parts.join(' · ');
}
