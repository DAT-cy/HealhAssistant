import {
  DEFAULT_LOAD_STEP_KG,
  MIN_SESSIONS_FOR_INCREASE,
  currentLoadFor,
  evaluateProgression,
  loadWorkoutEngineState,
  roundToStep,
  saveWorkoutEngineState,
  sessionVolume,
  sessionsThisWeek,
  validSessionsFor,
  workoutDayFor,
  workoutPlan,
  type PlannedExercise,
  type WorkoutEngineState,
  type WorkoutSessionRecord,
} from './workoutEngine';
import { appStorage } from '@/utils/storage';

/**
 * Đối chiếu BA-02-WORKOUT-ENGINE.md mục 8.3 (Progressive Overload):
 * BR-021, BR-022, BR-023, BR-027, BR-028..BR-031 và AC-06.1..AC-06.4.
 */

const exercise: PlannedExercise = {
  id: 'bench-press',
  name: 'Bench Press',
  muscle: 'Ngực',
  equipment: 'Thanh đòn',
  sets: 3,
  repMin: 8,
  repMax: 12,
  baseLoad: 40,
  restSeconds: 90,
};

let sequence = 0;

/** Buổi tập hoàn tất với đủ set và reps chỉ định. */
function session(date: string, sets: { reps: number; load: number; rpe?: number }[], patch: Partial<WorkoutSessionRecord> = {}): WorkoutSessionRecord {
  sequence += 1;
  return {
    id: `s-${sequence}`,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    date,
    status: 'Completed',
    sets: sets.map((set, index) => ({ setNo: index + 1, ...set })),
    ...patch,
  };
}

const topRange = { reps: exercise.repMax, load: 40 };

function baseState(patch: Partial<WorkoutEngineState> = {}): WorkoutEngineState {
  return { sessions: [], checkins: [], decisions: [], safetyHold: null, appliedLoads: {}, ...patch };
}

describe('workoutEngine – Progressive Overload (BA UC-06)', () => {
  it('không có buổi tập hợp lệ → NoRecommendation, không tăng tải (BR-023)', () => {
    const result = evaluateProgression({ exercise, currentLoad: 40, sessions: [], safetyHold: null, painReported: false });
    expect(result.type).toBe('NoRecommendation');
    expect(result.suggestedLoad).toBeNull();
  });

  it('chỉ có 1 buổi → Maintain vì chưa đủ dữ liệu (BR-022)', () => {
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [session('2026-12-01T10:00:00Z', [topRange, topRange, topRange])],
      safetyHold: null,
      painReported: false,
    });
    expect(result.type).toBe('Maintain');
    expect(result.suggestedLoad).toBeNull();
  });

  it(`đủ ${MIN_SESSIONS_FOR_INCREASE} buổi đạt max reps → Increase đúng 1 bước tải (Double Progression)`, () => {
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [topRange, topRange, topRange]),
        session('2026-12-01T10:00:00Z', [topRange, topRange, topRange]),
      ],
      safetyHold: null,
      painReported: false,
    });
    expect(result.type).toBe('Increase');
    expect(result.suggestedLoad).toBe(40 + DEFAULT_LOAD_STEP_KG);
    expect(result.reason).toContain('2 buổi liên tiếp');
    expect(result.evidence).toHaveLength(2);
  });

  it('chưa đạt max reps hoặc thiếu set → Maintain', () => {
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [{ reps: 10, load: 40 }, { reps: 10, load: 40 }, { reps: 9, load: 40 }]),
        session('2026-12-01T10:00:00Z', [topRange, topRange]),
      ],
      safetyHold: null,
      painReported: false,
    });
    expect(result.type).toBe('Maintain');
  });

  it('RPE trung bình cao (≥9) → DeloadReview và giảm tải, kể cả khi đạt max reps', () => {
    const hard = { reps: exercise.repMax, load: 40, rpe: 10 };
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [hard, hard, hard]),
        session('2026-12-01T10:00:00Z', [hard, hard, hard]),
      ],
      safetyHold: null,
      painReported: false,
    });
    expect(result.type).toBe('DeloadReview');
    expect(result.suggestedLoad).toBeLessThan(40);
  });

  it('RPE vừa phải (≤8) vẫn cho tăng tải', () => {
    const easy = { reps: exercise.repMax, load: 40, rpe: 8 };
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [easy, easy, easy]),
        session('2026-12-01T10:00:00Z', [easy, easy, easy]),
      ],
      safetyHold: null,
      painReported: false,
    });
    expect(result.type).toBe('Increase');
  });

  it('có Safety Hold → không tăng tải, chỉ đề xuất Reduce (BR-027, AC-06.4)', () => {
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [topRange, topRange, topRange]),
        session('2026-12-01T10:00:00Z', [topRange, topRange, topRange]),
      ],
      safetyHold: { active: true, reason: 'Đau vai', createdAt: '2026-12-02T00:00:00Z' },
      painReported: false,
    });
    expect(result.type).toBe('Reduce');
    expect(result.suggestedLoad).toBeLessThan(40);
    expect(result.reason).toContain('Đau vai');
  });

  it('người dùng báo đau trong buổi → không tăng tải (BR-035/BR-036)', () => {
    const result = evaluateProgression({
      exercise,
      currentLoad: 40,
      sessions: [
        session('2026-12-02T10:00:00Z', [topRange, topRange, topRange]),
        session('2026-12-01T10:00:00Z', [topRange, topRange, topRange]),
      ],
      safetyHold: null,
      painReported: true,
    });
    expect(result.type).toBe('Reduce');
  });

  it('chỉ dùng session Completed, bỏ qua CompletedEarly/Interrupted và set rỗng (BR-021, AC-06.1)', () => {
    const sessions = [
      session('2026-12-03T10:00:00Z', [topRange], { status: 'CompletedEarly' }),
      session('2026-12-03T11:00:00Z', [topRange], { status: 'Interrupted' }),
      session('2026-12-03T12:00:00Z', []),
      session('2026-12-01T10:00:00Z', [topRange]),
    ];
    expect(validSessionsFor(exercise.id, sessions)).toHaveLength(1);
  });

  it('đề xuất có id ổn định theo loại + mức tải để tránh hiển thị lặp (BR-030)', () => {
    const first = evaluateProgression({ exercise, currentLoad: 40, sessions: [], safetyHold: null, painReported: false });
    const second = evaluateProgression({ exercise, currentLoad: 40, sessions: [], safetyHold: null, painReported: false });
    expect(first.id).toBe(second.id);
  });
});

describe('workoutEngine – tiện ích và dữ liệu', () => {
  it('roundToStep làm tròn theo bước tạ và không trả số âm', () => {
    expect(roundToStep(41.2)).toBe(40);
    expect(roundToStep(43.8)).toBe(45);
    expect(roundToStep(-5)).toBe(0);
  });

  it('currentLoadFor ưu tiên tải đã được người dùng chấp nhận', () => {
    const state = baseState({ appliedLoads: { [exercise.id]: 47.5 } });
    expect(currentLoadFor(exercise, state)).toBe(47.5);
    expect(currentLoadFor(exercise, baseState())).toBe(exercise.baseLoad);
  });

  it('workoutDayFor trả buổi tập đúng thứ trong tuần', () => {
    const monday = new Date(2026, 11, 7); // Thứ hai
    expect(workoutDayFor(monday)?.id).toBe(workoutPlan[0].id);
    const sunday = new Date(2026, 11, 13);
    expect(workoutDayFor(sunday)).toBeNull();
  });

  it('sessionsThisWeek chỉ đếm buổi từ Thứ hai của tuần hiện tại', () => {
    const now = new Date(2026, 11, 9); // Thứ tư
    const sessions = [
      session('2026-12-09T08:00:00', [topRange]),
      session('2026-12-07T08:00:00', [topRange]),
      session('2026-12-05T08:00:00', [topRange]),
    ];
    expect(sessionsThisWeek(sessions, now)).toBe(2);
  });

  it('sessionsThisWeek bỏ buổi chưa hoàn tất và buổi của tuần sau (BR-012)', () => {
    const now = new Date(2026, 11, 9); // Thứ tư
    const sessions = [
      session('2026-12-09T08:00:00', [topRange]),
      session('2026-12-08T08:00:00', [topRange], { status: 'CompletedEarly' }),
      session('2026-12-14T08:00:00', [topRange]), // thứ Hai tuần sau
      session('not-a-date', [topRange]),
    ];
    expect(sessionsThisWeek(sessions, now)).toBe(1);
  });

  it('validSessionsFor loại buổi có set âm hoặc NaN (BR-014/BR-015)', () => {
    const sessions = [
      session('2026-12-02T10:00:00Z', [{ reps: -5, load: 40 }]),
      session('2026-12-01T10:00:00Z', [{ reps: Number.NaN, load: 40 }]),
      session('2026-11-30T10:00:00Z', [topRange]),
    ];
    expect(validSessionsFor(exercise.id, sessions).map((s) => s.id)).toEqual([sessions[2].id]);
  });

  it('sessionVolume bỏ qua set không hợp lệ thay vì trả NaN', () => {
    const record = session('2026-12-02T10:00:00Z', [{ reps: 10, load: 40 }, { reps: Number.NaN, load: 40 }]);
    expect(sessionVolume(record)).toBe(400);
  });

  it('roundToStep tránh sai số số thực và bước tạ không hợp lệ', () => {
    expect(roundToStep(22.5 + 2.5 * 3)).toBe(30);
    expect(roundToStep(41.25, 1.25)).toBe(41.25);
    expect(roundToStep(40, 0)).toBe(0);
    expect(roundToStep(Number.NaN)).toBe(0);
  });

  it('dữ liệu lưu thiếu/không đúng kiểu → chuẩn hóa về giá trị an toàn', async () => {
    await appStorage.setItem('workout_engine_state_v1', JSON.stringify({
      sessions: 'oops',
      checkins: null,
      decisions: 3,
      appliedLoads: ['bad'],
      safetyHold: { reason: 'thiếu trường active' },
    }));
    await expect(loadWorkoutEngineState()).resolves.toEqual(baseState());
  });

  it('lưu và đọc lại trạng thái engine (offline-first)', async () => {
    const state = baseState({ appliedLoads: { [exercise.id]: 42.5 } });
    await saveWorkoutEngineState(state);
    await expect(loadWorkoutEngineState()).resolves.toEqual(state);
  });

  it('dữ liệu lưu bị hỏng → trả state rỗng thay vì crash', async () => {
    await appStorage.setItem('workout_engine_state_v1', '{not json');
    await expect(loadWorkoutEngineState()).resolves.toEqual(baseState());
  });
});
