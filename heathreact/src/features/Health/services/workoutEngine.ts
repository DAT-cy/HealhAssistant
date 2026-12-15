import { appStorage } from '@/utils/storage';

/**
 * Workout Engine cục bộ theo BA-02-WORKOUT-ENGINE.md.
 *
 * Phạm vi hiện tại: hồ sơ bài tập mẫu, ghi nhận set thực tế, đánh giá
 * Progressive Overload bằng Double Progression và check-in phục hồi.
 * Toàn bộ dữ liệu lưu offline trên thiết bị; khi backend có API workout
 * thì chỉ cần thay phần load/save bên dưới bằng service API.
 *
 * Nguyên tắc an toàn: engine chỉ ĐỀ XUẤT, không tự áp dụng. Ngưỡng tăng tải
 * là giá trị minh họa, cần Fitness Reviewer/PO phê duyệt trước production.
 */

export const LOAD_UNIT = 'kg';
export const DEFAULT_LOAD_STEP_KG = 2.5;
export const MIN_SESSIONS_FOR_INCREASE = 2;
export const RPE_INCREASE_MAX = 8;
export const RPE_DELOAD_THRESHOLD = 9;

const STORAGE_KEY = 'workout_engine_state_v1';

// ============================================================
// Kiểu dữ liệu nghiệp vụ
// ============================================================

export type SessionStatus = 'Completed' | 'CompletedEarly' | 'Interrupted';

export type RecommendationType =
  | 'Increase'
  | 'Maintain'
  | 'Reduce'
  | 'DeloadReview'
  | 'Substitute'
  | 'NoRecommendation';

export type DecisionStatus = 'Accepted' | 'Rejected' | 'Deferred';

export interface LoggedSet {
  setNo: number;
  reps: number;
  load: number;
  rpe?: number;
}

export interface WorkoutSessionRecord {
  id: string;
  exerciseId: string;
  exerciseName: string;
  date: string;
  status: SessionStatus;
  sets: LoggedSet[];
}

export interface RecoveryCheckin {
  id: string;
  date: string;
  energy: number;
  sleepQuality: number;
  soreness: number;
  painFlag: boolean;
  note: string;
}

export interface SafetyHold {
  active: boolean;
  reason: string;
  createdAt: string;
  clearedAt?: string;
}

export interface ProgressionDecision {
  recommendationId: string;
  exerciseId: string;
  type: RecommendationType;
  status: DecisionStatus;
  suggestedLoad: number | null;
  date: string;
}

export interface WorkoutEngineState {
  sessions: WorkoutSessionRecord[];
  checkins: RecoveryCheckin[];
  decisions: ProgressionDecision[];
  safetyHold: SafetyHold | null;
  appliedLoads: Record<string, number>;
}

export interface ProgressionRecommendation {
  id: string;
  exerciseId: string;
  exerciseName: string;
  type: RecommendationType;
  reason: string;
  currentLoad: number;
  suggestedLoad: number | null;
  evidence: string[];
  createdAt: string;
}

// ============================================================
// Kế hoạch tập mẫu (thay bằng dữ liệu từ Workout Plan khi có API)
// ============================================================

export interface PlannedExercise {
  id: string;
  name: string;
  muscle: string;
  equipment: string;
  sets: number;
  repMin: number;
  repMax: number;
  baseLoad: number;
  restSeconds: number;
}

export interface WorkoutDay {
  id: string;
  title: string;
  focus: string;
  /** getDay(): 0 = Chủ nhật ... 6 = Thứ bảy */
  weekdays: number[];
  exercises: PlannedExercise[];
}

export const workoutPlan: WorkoutDay[] = [
  {
    id: 'upper-a',
    title: 'Thân trên – Đẩy',
    focus: 'Ngực · Vai · Tay sau',
    weekdays: [1, 4],
    exercises: [
      { id: 'bench-press', name: 'Bench Press', muscle: 'Ngực', equipment: 'Thanh đòn + ghế', sets: 3, repMin: 8, repMax: 12, baseLoad: 40, restSeconds: 90 },
      { id: 'shoulder-press', name: 'Shoulder Press', muscle: 'Vai', equipment: 'Tạ đơn', sets: 3, repMin: 8, repMax: 12, baseLoad: 12, restSeconds: 75 },
      { id: 'triceps-pushdown', name: 'Triceps Pushdown', muscle: 'Tay sau', equipment: 'Cáp', sets: 3, repMin: 10, repMax: 15, baseLoad: 20, restSeconds: 60 },
    ],
  },
  {
    id: 'lower-a',
    title: 'Thân dưới – Chân',
    focus: 'Đùi · Mông · Bắp chân',
    weekdays: [2, 5],
    exercises: [
      { id: 'squat', name: 'Squat', muscle: 'Đùi trước', equipment: 'Thanh đòn', sets: 4, repMin: 6, repMax: 10, baseLoad: 50, restSeconds: 120 },
      { id: 'romanian-deadlift', name: 'Romanian Deadlift', muscle: 'Đùi sau', equipment: 'Thanh đòn', sets: 3, repMin: 8, repMax: 12, baseLoad: 45, restSeconds: 90 },
      { id: 'calf-raise', name: 'Calf Raise', muscle: 'Bắp chân', equipment: 'Máy', sets: 3, repMin: 12, repMax: 20, baseLoad: 30, restSeconds: 45 },
    ],
  },
  {
    id: 'upper-b',
    title: 'Thân trên – Kéo',
    focus: 'Lưng · Tay trước · Bụng',
    weekdays: [3, 6],
    exercises: [
      { id: 'lat-pulldown', name: 'Lat Pulldown', muscle: 'Lưng xô', equipment: 'Cáp', sets: 3, repMin: 8, repMax: 12, baseLoad: 35, restSeconds: 75 },
      { id: 'seated-row', name: 'Seated Row', muscle: 'Lưng giữa', equipment: 'Cáp', sets: 3, repMin: 10, repMax: 15, baseLoad: 30, restSeconds: 75 },
      { id: 'biceps-curl', name: 'Biceps Curl', muscle: 'Tay trước', equipment: 'Tạ đơn', sets: 3, repMin: 10, repMax: 15, baseLoad: 8, restSeconds: 60 },
    ],
  },
];

/** Buổi tập theo thứ trong tuần; null = ngày nghỉ. */
export function workoutDayFor(date = new Date()): WorkoutDay | null {
  return workoutPlan.find((day) => day.weekdays.includes(date.getDay())) ?? null;
}

export function findExercise(exerciseId: string): PlannedExercise | undefined {
  for (const day of workoutPlan) {
    const hit = day.exercises.find((exercise) => exercise.id === exerciseId);
    if (hit) return hit;
  }
  return undefined;
}

// ============================================================
// Lưu trữ cục bộ (offline-first)
// ============================================================

export const emptyWorkoutEngineState: WorkoutEngineState = {
  sessions: [],
  checkins: [],
  decisions: [],
  safetyHold: null,
  appliedLoads: {},
};

export async function loadWorkoutEngineState(): Promise<WorkoutEngineState> {
  const raw = await appStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...emptyWorkoutEngineState };
  try {
    const parsed = JSON.parse(raw) as Partial<WorkoutEngineState>;
    const appliedLoads =
      parsed.appliedLoads && typeof parsed.appliedLoads === 'object' && !Array.isArray(parsed.appliedLoads)
        ? parsed.appliedLoads
        : {};
    const safetyHold =
      parsed.safetyHold && typeof parsed.safetyHold === 'object' && typeof parsed.safetyHold.active === 'boolean'
        ? parsed.safetyHold
        : null;
    return {
      ...emptyWorkoutEngineState,
      ...parsed,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      checkins: Array.isArray(parsed.checkins) ? parsed.checkins : [],
      decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
      appliedLoads,
      safetyHold,
    };
  } catch {
    return { ...emptyWorkoutEngineState };
  }
}

export async function saveWorkoutEngineState(state: WorkoutEngineState): Promise<void> {
  await appStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function currentLoadFor(exercise: PlannedExercise, state: WorkoutEngineState): number {
  return state.appliedLoads[exercise.id] ?? exercise.baseLoad;
}

// ============================================================
// Progressive Overload
// ============================================================

export function roundToStep(value: number, step = DEFAULT_LOAD_STEP_KG): number {
  if (!Number.isFinite(value) || !Number.isFinite(step) || step <= 0) return 0;
  // Làm tròn 2 chữ số để tránh lỗi số thực (vd. 42.50000000000001) của Math.round(value / step) * step.
  return Math.max(0, Math.round(Math.round(value / step) * step * 100) / 100);
}

/** Set hợp lệ: reps/load là số hữu hạn, không âm (BR-014/BR-015). */
export function isValidSet(set: LoggedSet): boolean {
  return Number.isFinite(set.reps) && Number.isFinite(set.load) && set.reps >= 0 && set.load >= 0;
}

export function validSessionsFor(exerciseId: string, sessions: WorkoutSessionRecord[]): WorkoutSessionRecord[] {
  return sessions
    .filter(
      (session) =>
        session.exerciseId === exerciseId
        && session.status === 'Completed'
        && Array.isArray(session.sets)
        && session.sets.length > 0
        && session.sets.every(isValidSet),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function sessionVolume(session: WorkoutSessionRecord): number {
  return session.sets.filter(isValidSet).reduce((total, set) => total + set.reps * set.load, 0);
}

interface ProgressionInput {
  exercise: PlannedExercise;
  currentLoad: number;
  sessions: WorkoutSessionRecord[];
  safetyHold: SafetyHold | null;
  painReported: boolean;
  now?: Date;
}

export function evaluateProgression({
  exercise,
  currentLoad,
  sessions,
  safetyHold,
  painReported,
  now = new Date(),
}: ProgressionInput): ProgressionRecommendation {
  const valid = validSessionsFor(exercise.id, sessions);
  const suggestedBase = {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    currentLoad,
    createdAt: now.toISOString(),
  };

  if (safetyHold?.active || painReported) {
    const suggestedLoad = roundToStep(currentLoad - DEFAULT_LOAD_STEP_KG);
    return {
      ...suggestedBase,
      id: `rec-${exercise.id}-Reduce-${suggestedLoad}`,
      type: 'Reduce',
      suggestedLoad,
      reason: safetyHold?.active
        ? `Đang tạm dừng tăng tải: ${safetyHold.reason}`
        : 'Bạn vừa báo đau/khó chịu nên chưa thể tăng tải cho bài này.',
      evidence: valid.slice(0, 2).map((session) => `${formatShortDate(session.date)}: ${session.sets.length} set`),
    };
  }

  if (!valid.length) {
    return {
      ...suggestedBase,
      id: `rec-${exercise.id}-NoRecommendation-none`,
      type: 'NoRecommendation',
      suggestedLoad: null,
      reason: 'Chưa có buổi tập hợp lệ nào được ghi nhận cho bài này.',
      evidence: [],
    };
  }

  const recent = valid.slice(0, MIN_SESSIONS_FOR_INCREASE);
  const evidence = recent.map(
    (session) => `${formatShortDate(session.date)}: ${session.sets.map((set) => `${set.reps}×${set.load}${LOAD_UNIT}`).join(', ')}`,
  );

  if (valid.length < MIN_SESSIONS_FOR_INCREASE) {
    return {
      ...suggestedBase,
      id: `rec-${exercise.id}-Maintain-${currentLoad}`,
      type: 'Maintain',
      suggestedLoad: null,
      reason: `Cần ít nhất ${MIN_SESSIONS_FOR_INCREASE} buổi hợp lệ để đánh giá tăng tải.`,
      evidence,
    };
  }

  const allHitTopRange = recent.every(
    (session) => session.sets.length >= exercise.sets && session.sets.every((set) => set.reps >= exercise.repMax),
  );
  const rpeValues = recent.flatMap((session) =>
    session.sets.map((set) => set.rpe).filter((value): value is number => typeof value === 'number'),
  );
  const averageRpe = rpeValues.length ? rpeValues.reduce((total, value) => total + value, 0) / rpeValues.length : null;

  if (averageRpe !== null && averageRpe >= RPE_DELOAD_THRESHOLD) {
    const suggestedLoad = roundToStep(currentLoad * 0.9);
    return {
      ...suggestedBase,
      id: `rec-${exercise.id}-DeloadReview-${suggestedLoad}`,
      type: 'DeloadReview',
      suggestedLoad,
      reason: `RPE trung bình ${averageRpe.toFixed(1)} ở 2 buổi gần nhất – nên xem xét giảm tải để hồi phục.`,
      evidence,
    };
  }

  if (allHitTopRange && (averageRpe === null || averageRpe <= RPE_INCREASE_MAX)) {
    const suggestedLoad = roundToStep(currentLoad + DEFAULT_LOAD_STEP_KG);
    return {
      ...suggestedBase,
      id: `rec-${exercise.id}-Increase-${suggestedLoad}`,
      type: 'Increase',
      suggestedLoad,
      reason: `Hoàn thành đủ ${exercise.sets} set ở mức ${exercise.repMax} reps trong 2 buổi liên tiếp${
        averageRpe !== null ? ` (RPE ~${averageRpe.toFixed(1)})` : ''
      }.`,
      evidence,
    };
  }

  return {
    ...suggestedBase,
    id: `rec-${exercise.id}-Maintain-${currentLoad}`,
    type: 'Maintain',
    suggestedLoad: null,
    reason: allHitTopRange
      ? 'Hiệu suất chưa ổn định hoặc RPE còn cao, giữ nguyên tải thêm một buổi.'
      : `Chưa đạt đủ ${exercise.sets} set × ${exercise.repMax} reps ở cả 2 buổi gần nhất.`,
    evidence,
  };
}

// ============================================================
// Tiện ích
// ============================================================

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function formatShortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

/**
 * Số phiên hợp lệ (Completed) trong tuần hiện tại, tính từ Thứ hai đến hết Chủ nhật.
 * Theo BR-012/BR-021: chỉ session Completed mới được tính vào thống kê;
 * bỏ qua CompletedEarly/Interrupted và dữ liệu của tuần khác.
 */
export function sessionsThisWeek(sessions: WorkoutSessionRecord[], now = new Date()): number {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const start = monday.getTime();
  const end = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7).getTime();
  return sessions.filter((session) => {
    if (session.status !== 'Completed') return false;
    const time = new Date(session.date).getTime();
    return Number.isFinite(time) && time >= start && time < end;
  }).length;
}
