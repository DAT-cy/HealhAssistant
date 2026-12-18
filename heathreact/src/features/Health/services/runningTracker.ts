import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

export const RUNNING_LOCATION_TASK = 'health-assistant-running-location';
const ACTIVE_KEY = 'running-tracker:active';
const HISTORY_KEY = 'running-tracker:history';

export interface RunPoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  timestamp: number;
  lowGpsAccuracy: boolean;
}

export interface RunSession {
  id: string;
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED';
  goal: string;
  strategy: string;
  targetPaceSeconds: number;
  startedAt: number;
  endedAt: number | null;
  elapsedBeforePauseMs: number;
  pausedAt: number | null;
  /** Mốc thời gian lúc tiếp tục: đoạn nối qua lúc tạm dừng không được cộng quãng đường. */
  resumeAt?: number | null;
  distanceMeters: number;
  steps: number;
  cadenceSpm: number | null;
  rpe: number | null;
  points: RunPoint[];
  averagePaceSeconds: number | null;
  calories: number;
  elevationGainMeters: number;
  recoveryHours: number | null;
  compliancePercent: number | null;
}

const validPoint = (location: Location.LocationObject): RunPoint => ({
  latitude: location.coords.latitude,
  longitude: location.coords.longitude,
  altitude: location.coords.altitude,
  accuracy: location.coords.accuracy,
  timestamp: location.timestamp,
  lowGpsAccuracy: (location.coords.accuracy ?? 999) > 20,
});

function distanceBetween(a: RunPoint, b: RunPoint) {
  const toRadians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

async function persistLocationBatch(locations: Location.LocationObject[]) {
  const session = await getActiveRun();
  if (!session || session.status !== 'IN_PROGRESS') return;
  for (const location of locations) {
    const point = validPoint(location);
    const previous = session.points[session.points.length - 1];
    if (previous) {
      // Điểm ngay sau khi tiếp tục: bỏ đoạn nối qua lúc tạm dừng (đã đi trong lúc dừng không tính).
      const resumedAfterPause = previous.timestamp < (session.resumeAt ?? 0);
      const delta = distanceBetween(previous, point);
      const seconds = Math.max(0.1, (point.timestamp - previous.timestamp) / 1000);
      // Bỏ điểm GPS sai số lớn khi cộng quãng đường (điểm vẫn được giữ để hậu xử lý),
      // loại nhiễu nhỏ và bước nhảy phi thực tế (> 8 m/s ~ 28.8 km/h).
      const poorAccuracy = (point.accuracy ?? 999) > 30 || (previous.accuracy ?? 999) > 30;
      if (!resumedAfterPause && !poorAccuracy && delta >= 1.5 && delta / seconds < 8) session.distanceMeters += delta;
      if (!resumedAfterPause && point.altitude != null && previous.altitude != null && point.altitude > previous.altitude + 1) {
        session.elevationGainMeters += point.altitude - previous.altitude;
      }
    }
    session.points.push(point);
  }
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(session));
}

if (!TaskManager.isTaskDefined(RUNNING_LOCATION_TASK)) {
  TaskManager.defineTask(RUNNING_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    const locations = (data as { locations?: Location.LocationObject[] }).locations ?? [];
    if (locations.length) await persistLocationBatch(locations);
  });
}

export async function getActiveRun(): Promise<RunSession | null> {
  const raw = await AsyncStorage.getItem(ACTIVE_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as RunSession; } catch { return null; }
}

export async function getRunHistory(): Promise<RunSession[]> {
  const raw = await AsyncStorage.getItem(HISTORY_KEY);
  if (!raw) return [];
  try { return JSON.parse(raw) as RunSession[]; } catch { return []; }
}

export async function createRun(input: { goal: string; strategy: string; targetPaceSeconds: number }) {
  const session: RunSession = {
    id: `run-${Date.now()}`,
    status: 'IN_PROGRESS',
    goal: input.goal,
    strategy: input.strategy,
    targetPaceSeconds: input.targetPaceSeconds,
    startedAt: Date.now(),
    endedAt: null,
    elapsedBeforePauseMs: 0,
    pausedAt: null,
    distanceMeters: 0,
    steps: 0,
    cadenceSpm: null,
    rpe: null,
    points: [],
    averagePaceSeconds: null,
    calories: 0,
    elevationGainMeters: 0,
    recoveryHours: null,
    compliancePercent: null,
  };
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(session));
  return session;
}

export async function appendForegroundLocation(location: Location.LocationObject) {
  await persistLocationBatch([location]);
}

/** Ghi điểm gốc ngay khi bắt đầu: quãng đường được tính từ đúng vị trí lúc bấm bắt đầu. */
export async function seedOrigin(location: Location.LocationObject) {
  const session = await getActiveRun();
  if (!session || session.points.length) return;
  await persistLocationBatch([location]);
}

export async function addSteps(stepDelta: number, cadenceSpm: number) {
  const session = await getActiveRun();
  if (!session || session.status !== 'IN_PROGRESS') return session;
  session.steps += Math.max(0, stepDelta);
  session.cadenceSpm = cadenceSpm;
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(session));
  return session;
}

export async function updateRun(update: Partial<RunSession>) {
  const session = await getActiveRun();
  if (!session) return null;
  const next = { ...session, ...update };
  await AsyncStorage.setItem(ACTIVE_KEY, JSON.stringify(next));
  return next;
}

export async function pauseRun() {
  const session = await getActiveRun();
  if (!session || session.status !== 'IN_PROGRESS') return session;
  return updateRun({ status: 'PAUSED', elapsedBeforePauseMs: elapsedMs(session), pausedAt: Date.now() });
}

export async function resumeRun() {
  const session = await getActiveRun();
  if (!session || session.status !== 'PAUSED') return session;
  return updateRun({ status: 'IN_PROGRESS', startedAt: Date.now(), pausedAt: null, resumeAt: Date.now() });
}

export function elapsedMs(session: RunSession, now = Date.now()) {
  return session.elapsedBeforePauseMs + (session.status === 'IN_PROGRESS' ? Math.max(0, now - session.startedAt) : 0);
}

export async function finishRun(rpe: number | null, weightKg: number | null) {
  const session = await getActiveRun();
  if (!session) return null;
  const durationMs = elapsedMs(session);
  const durationMinutes = durationMs / 60_000;
  const kilometers = session.distanceMeters / 1000;
  const pace = kilometers > 0 ? durationMinutes * 60 / kilometers : null;
  const estimatedRpe = rpe ?? 5;
  // Coarse running-energy estimate; explicitly an estimate, not HealthKit output.
  const calories = Math.round((weightKg ?? 70) * kilometers * (0.9 + estimatedRpe * 0.02));
  const compliance = pace == null ? null : Math.max(0, Math.round(100 - Math.min(100, Math.abs(pace - session.targetPaceSeconds) / session.targetPaceSeconds * 100)));
  const completed: RunSession = {
    ...session,
    status: 'COMPLETED',
    endedAt: Date.now(),
    rpe: rpe ?? estimatedRpe,
    averagePaceSeconds: pace,
    calories,
    recoveryHours: estimatedRpe >= 8 ? 36 : estimatedRpe <= 4 ? 18 : 24,
    compliancePercent: compliance,
  };
  const history = await getRunHistory();
  await AsyncStorage.multiSet([
    [HISTORY_KEY, JSON.stringify([completed, ...history].slice(0, 100))],
    [ACTIVE_KEY, ''],
  ]);
  return completed;
}

export async function clearActiveRun() {
  await AsyncStorage.removeItem(ACTIVE_KEY);
}
