import { apiClient } from '../client';
import { GeminiRoadmapResponse } from '../types';
import { apiVersion } from '@/config/api.config';
import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { appendFile } from '@/utils/formFile';
import { normalizeImage } from '@/utils/imageFile';

/** Gắn ảnh đã chọn vào FormData cho cả web (Blob) và điện thoại (đọc byte qua expo-file-system). */
async function appendPickedFile(form: FormData, field: string, asset: ImagePickerAsset, fallbackName: string) {
  if (Platform.OS === 'web') {
    const blob = asset.file ?? await (await fetch(asset.uri)).blob();
    form.append(field, blob, asset.fileName ?? fallbackName);
  } else {
    await appendFile(form, field, { uri: asset.uri, name: asset.fileName ?? fallbackName, type: asset.mimeType ?? 'image/jpeg' });
  }
}

export type SessionPeriod = 'MORNING' | 'AFTERNOON' | 'EVENING';
export type PlannedActivityType = 'RUNNING' | 'GYM' | 'WALKING' | 'STRENGTH' | 'MOBILITY' | 'OTHER';
export interface RoadmapSlotRequest {
  dayOfWeek: number;
  sessionPeriod: SessionPeriod;
  startTime: string;
  endTime: string;
  activityType: PlannedActivityType;
  activity: string;
}
export interface RoadmapPlanSlot {
  id: number;
  dayIndex: number;
  date: string | null;
  sessionPeriod: SessionPeriod;
  startTime: string;
  endTime: string;
  activityType: PlannedActivityType;
  activity: string;
  durationMinutes: number;
  status: 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'CANCELLED';
  startedAt: string | null;
  completedAt: string | null;
  actualDurationMinutes: number | null;
  notes: string | null;
  skipReason: string | null;
  /** Mục tiêu gốc của buổi (JSON TargetMetrics do AI lập và backend chốt), null với dữ liệu cũ. */
  targetJson?: string | null;
  /** AI_IMAGE_VERIFICATION (chạy bộ/đi bộ) hoặc USER_CONFIRMATION (gym, yoga…). */
  completionMethod?: 'AI_IMAGE_VERIFICATION' | 'USER_CONFIRMATION' | null;
  /** PENDING_VERIFICATION | NEED_MORE_EVIDENCE | NOT_MET | VERIFIED. */
  verificationStatus?: 'PENDING_VERIFICATION' | 'NEED_MORE_EVIDENCE' | 'NOT_MET' | 'VERIFIED' | null;
  verifiedAt?: string | null;
}

/** Mục tiêu cụ thể của một buổi (AI lập theo loại hoạt động, lưu cùng khung tập). */
export interface RoadmapTargetMetrics {
  distanceKm?: number | null;
  steps?: number | null;
  durationMinutes?: number | null;
  intensity?: string | null;
  requiredMetrics?: string[];
  referenceMetrics?: string[];
  completionCriteria?: string | null;
}

/** Kết quả AI xác minh ảnh bằng chứng cho buổi chạy bộ/đi bộ. */
export interface RoadmapVerification {
  evidenceId: number;
  outcome: 'MET' | 'NOT_MET' | 'NEED_MORE_EVIDENCE';
  message: string;
  verificationStatus: string | null;
  slotStatus: string | null;
  distanceKm: number | null;
  steps: number | null;
  durationMinutes: number | null;
  missingMetrics: string[];
  imageUrls: string[];
  createdAt: string;
}
export interface RoadmapDay {
  roadmapId: number;
  roadmapTitle: string;
  dayIndex: number;
  date: string;
  status: 'REST' | 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'CANCELLED';
  totalSlots: number;
  completedSlots: number;
  expectedMinutes: number;
  actualMinutes: number;
  weeklyFocus: string;
  safetyNotes: string[];
  slots: RoadmapPlanSlot[];
}
export interface RoadmapProgress {
  roadmapId: number;
  status: 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'CANCELLED';
  durationDays: number;
  totalSlots: number;
  upcoming: number;
  inProgress: number;
  completed: number;
  skipped: number;
  cancelled: number;
  completedDays: number;
  totalActiveDays: number;
  progressPercent: number;
}
/** Báo cáo kết thúc & đánh giá lộ trình (ảnh cân nặng bắt buộc khi gửi). */
export interface RoadmapEvaluation {
  roadmapId: number;
  roadmapTitle: string;
  status: string;
  /** Đánh giá trước khi hoàn thành 100% lộ trình. */
  early: boolean;
  progressPercent: number;
  totalSlots: number;
  completedSlots: number;
  skippedSlots: number;
  cancelledSlots: number;
  remainingSlots: number;
  completedDays: number;
  totalActiveDays: number;
  plannedMinutes: number;
  actualMinutes: number;
  mealsPlanned: number;
  mealsSelected: number;
  totalDistanceKm: number;
  totalSteps: number;
  baselineWeightKg: number | null;
  finalWeightKg: number;
  weightChangeKg: number;
  weightPhotoUrl: string | null;
  score: number;
  summary: string;
  strengths: string[];
  gaps: string[];
  limitations: string[];
  recommendations: string[];
  aiAssessment: string;
  modelVersion: string;
  createdAt: string;
}
export interface ActivitySession {
  id: number;
  roadmapId: number;
  planSlotId: number;
  activityType: 'RUNNING' | 'WALKING';
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
  steps: number | null;
  paceSecondsPerKm: number | null;
  averageSpeedKmh: number | null;
  distanceSource: 'GPS' | 'MANUAL' | 'UNAVAILABLE';
  stepsSource: 'SENSOR' | 'MANUAL' | 'UNAVAILABLE';
  durationSource: 'TIMER' | 'MANUAL';
  gpsSampleCount: number;
  notes: string | null;
}
export interface ActivityReview {
  summary: string;
  observations: string[];
  suggestions: string[];
  progressionNote: string;
  enoughEvidence: boolean;
  source: 'GEMINI' | 'FALLBACK';
}
/** Giờ 3 bữa của một ngày ăn dinh dưỡng (HH:mm). */
export interface NutritionMealTime { date: string; breakfast: string; lunch: string; dinner: string }
export interface RoadmapRequest { goal: string; weeks: number; postureSummary?: string; restrictions?: string; schedule?: RoadmapSlotRequest[]; diseaseCodes?: string[]; objective?: string; nutritionPlan?: string; nutritionDates?: string[]; nutritionMealTimes?: NutritionMealTime[]; /** Ghép lộ trình mới vào lộ trình đang chạy ("Tạo lộ trình tiếp theo"). */ mergeIntoRoadmapId?: number | null }
export type RoadmapPreviewRequest = RoadmapRequest & { schedule: RoadmapSlotRequest[] };
export interface RoadmapPreview { previewId: string | null; options: GeminiRoadmapResponse[]; routingDecision?: 'AUTO_ROADMAP' | 'DOCTOR_REVIEW_REQUIRED' | 'NEED_MORE_INFORMATION' | 'URGENT_MEDICAL_ATTENTION'; reviewRequestId?: number | null; routingReason?: string | null; selectedOptionIndex?: number | null }
/** Lịch tập chi tiết AI sinh cho 1 ngày đã đăng ký (1 = Thứ 2 … 7 = Chủ nhật). */
export interface RoadmapExerciseDetail { name: string; sets: number; reps: string; restSeconds: string; note: string; distanceKm?: number | null; steps?: number | null; durationMinutes?: number | null; paceMinPerKm?: number | null; speedKmh?: number | null; rounds?: number | null; intensity?: string | null; restType?: 'ACTIVE_RECOVERY' | 'FULL_REST' | string | null; distancePerRoundKm?: number | null; restBetweenRoundsSeconds?: number | null; metricLabel?: string }
export interface RoadmapMealOption { name: string; reason?: string | null; caloriesKcal?: number | null; proteinG?: number | null; carbG?: number | null; fatG?: number | null }
export interface RoadmapDayDetail { dayOfWeek: number; date: string | null; sessionName: string; focus: string; estimatedMinutes: number; exercises: RoadmapExerciseDetail[]; guidance: string; safetyNote: string; startTime?: string | null; endTime?: string | null; mealTips?: string[]; meals?: string[]; mealOptions?: RoadmapMealOption[]; selectedMeal?: string | null; activityType?: string | null; targetMetrics?: RoadmapTargetMetrics | null; completionMethod?: 'AI_IMAGE_VERIFICATION' | 'USER_CONFIRMATION' | null }
export interface RoadmapRecord {
  id: number;
  title: string;
  overview: string;
  weeklyPlan: string;
  safetyNotes: string;
  fullText: string | null;
  source: string;
  status: string;
  startDate: string | null;
  durationWeeks: number | null;
  versionNumber: number | null;
  previousRoadmapId: number | null;
  nextRoadmapId?: number | null;
  /** Ngày cuối của phần lộ trình cũ trước lần ghép gần nhất; ngày sau mốc này là phần mới. */
  mergedFromDate?: string | null;
  changeReason: string | null;
  promptVersion: string | null;
  schemaVersion: string | null;
  createdAt: string;
}
export type ActiveRoadmap = RoadmapRecord & { startDate: string; durationWeeks: number };

export interface PlanAdjustmentChanges {
  schemaVersion: string;
  baseRoadmapId: number;
  baseVersionNumber: number | null;
  weekIndex: number;
  checkinDates: string[];
  currentWeeklyPlan: string[];
  proposedWeeklyPlan: string[];
}

export interface PlanAdjustment {
  id: number;
  roadmapId: number | null;
  triggerType: string;
  reason: string;
  proposedChanges: PlanAdjustmentChanges;
  status: 'PROPOSED' | 'ACCEPTED' | 'REJECTED';
  createdAt: string;
  decidedAt: string | null;
}

export interface AdjustmentEvaluation {
  proposalCreated: boolean;
  message: string;
  proposal: PlanAdjustment | null;
}

export interface PlanAdjustmentDecision {
  adjustment: PlanAdjustment;
  roadmap: RoadmapRecord;
}
export interface DailyScheduleChange {
  slotId: number;
  action: 'MOVE' | 'REPLACE' | 'CANCEL';
  dayIndex: number;
  sessionPeriod: SessionPeriod;
  startTime: string;
  endTime: string;
  activityType: PlannedActivityType;
  activity: string;
  reason: string;
}
export interface DailyAiReview {
  id: number;
  reviewDate: string;
  roadmapId: number;
  status: 'AWAITING_CONFIRMATION' | 'NO_CHANGE' | 'ACCEPTED' | 'REJECTED';
  summary: string;
  achievedGoals: string[];
  incompleteActivities: string[];
  workloadAssessment: string[];
  missingData: string[];
  needsScheduleAdjustment: boolean;
  reasons: string[];
  suggestions: string[];
  recommendation: string;
  proposedChanges: { baseRoadmapId: number; baseVersionNumber: number | null; scheduleChanges: DailyScheduleChange[] } | null;
  confirmationRequired: boolean;
  source: 'GEMINI' | 'RULE_FALLBACK';
  createdAt: string;
  decidedAt: string | null;
  appliedRoadmapId: number | null;
}
export type RescheduleScope = 'SINGLE_SLOT' | 'DAY' | 'REMAINING_DAYS' | 'NEW_VERSION';
export interface PlanRescheduleRequest {
  roadmapId: number;
  scope: RescheduleScope;
  targetDate: string;
  targetSlotId?: number;
  goal?: string;
  naturalLanguageRequest?: string;
  availableWeekdays?: number[];
  preferredStartTime?: string;
  preferredEndTime?: string;
  preferredTimeWindows?: string;
  desiredActivityTypes?: string;
  durationMinutes?: number;
  unavailableActivities?: string;
  equipmentOrLocation?: string;
  healthLimits?: string;
  reason: string;
}
export interface PlanReschedulePreview {
  previewId: string;
  roadmapId: number;
  scope: RescheduleScope;
  targetDate: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';
  summary: string;
  differences: string[];
  changes: DailyScheduleChange[];
  safetyNotes: string[];
  expiresAt: string;
  appliedRoadmapId: number | null;
}
/** weeklyPlan / safetyNotes lưu dạng JSON string; đọc an toàn cho cả hai kiểu. */
function parseJsonList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    // Không phải JSON -> tách theo dòng.
  }
  return value.split('\n').map((line) => line.trim()).filter(Boolean);
}

export const coachService = {
  roadmap: (body: RoadmapRequest) => apiClient.request<GeminiRoadmapResponse>(`${apiVersion}/coach/roadmap`, { method: 'POST', body: JSON.stringify(body), ai: true }),
  /** Mở các phương án bác sĩ đã duyệt (từ thẻ yêu cầu bác sĩ). */
  /** Thử lại khi AI chưa điều chỉnh xong phương án sau "Yêu cầu sửa". */
  retryRevision: (requestId: number) => apiClient.request<boolean>(`${apiVersion}/coach/roadmap/revisions/${requestId}/retry`, { method: 'POST' }),
  approvedPreview: (requestId: number) => apiClient.request<RoadmapPreview>(`${apiVersion}/coach/roadmap/approved/${requestId}/preview`, { method: 'POST' }),
  /** Kích hoạt thẳng phương án người dùng đã chọn khi gửi bác sĩ (bác sĩ đã duyệt). */
  activateApproved: (requestId: number) => apiClient.request<ActiveRoadmap>(`${apiVersion}/coach/roadmap/approved/${requestId}/activate`, { method: 'POST' }),
  preview: (body: RoadmapPreviewRequest) => apiClient.request<RoadmapPreview>(`${apiVersion}/coach/roadmap/preview`, { method: 'POST', body: JSON.stringify(body), ai: true }),
  /** Lịch tập chi tiết đã lưu của một lộ trình (màn người dùng mở lại lộ trình). */
  roadmapDays: (roadmapId: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/days`),
  /** Lịch tập chi tiết của lộ trình cho bác sĩ xem lại (theo dõi sau khi duyệt). */
  doctorRoadmapDays: (roadmapId: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/days/doctor`),
  /** Người dùng chọn 1 trong 3 món gợi ý cho một bữa (chỉ sau khi lộ trình đã được duyệt). */
  selectMeal: (roadmapId: number, selection: { date: string; meal: string; option: string }) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/meals`, { method: 'PATCH', body: JSON.stringify(selection) }),
  /** Bước chi tiết: AI sinh lịch tập từng ngày cho phương án đã chọn (chưa gửi bác sĩ). */
  generateDays: (previewId: string, optionIndex: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/preview/${previewId}/days?optionIndex=${optionIndex}`, { method: 'POST', ai: true, abortKey: `roadmap-days:${previewId}:${optionIndex}` }),
  cancelGenerateDays: (previewId: string, optionIndex: number) => apiClient.abort(`roadmap-days:${previewId}:${optionIndex}`),
  previewDays: (previewId: string, optionIndex?: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/preview/${previewId}/days${optionIndex == null ? '' : `?optionIndex=${optionIndex}`}`),
  /** Người dùng xác nhận lịch trình → trả id yêu cầu bác sĩ (nếu có). */
  confirmDays: (previewId: string) => apiClient.request<number | null>(`${apiVersion}/coach/roadmap/preview/${previewId}/confirm`, { method: 'POST' }),
  requestDays: (requestId: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/request/${requestId}/days`),
  doctorRequestDays: (requestId: number) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/request/${requestId}/days/doctor`),
  /** Bác sĩ sửa tay lịch tập / món ăn: chỉ nội dung, giờ/thứ/ngày của người dùng giữ nguyên ở backend. */
  doctorSaveRequestDays: (requestId: number, days: RoadmapDayDetail[]) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/request/${requestId}/days/doctor`, { method: 'PUT', body: JSON.stringify(days) }),
  /** Bác sĩ nhờ AI điều chỉnh lịch tập / món ăn theo chỉ dẫn; khung giờ người dùng không đổi. */
  doctorAiReviseRequestDays: (requestId: number, instruction: string) => apiClient.request<RoadmapDayDetail[]>(`${apiVersion}/coach/roadmap/request/${requestId}/days/doctor/ai`, { method: 'POST', body: JSON.stringify({ instruction }), ai: true }),
  activate: (previewId: string, optionIndex: number, title?: string, draftId?: number | null, startDate?: string, mergeIntoRoadmapId?: number | null) => apiClient.request<ActiveRoadmap>(`${apiVersion}/coach/roadmap/activate`, { method: 'POST', body: JSON.stringify({ previewId, optionIndex, title, draftId, startDate, mergeIntoRoadmapId }) }),
  createDraft: (title: string) => apiClient.request<RoadmapRecord>(`${apiVersion}/coach/roadmaps/draft`, { method: 'POST', body: JSON.stringify({ title }) }),
  renameDraft: (id: number, title: string) => apiClient.request<RoadmapRecord>(`${apiVersion}/coach/roadmaps/draft/${id}`, { method: 'PATCH', body: JSON.stringify({ title }) }),
  deleteDraft: (id: number) => apiClient.request<boolean>(`${apiVersion}/coach/roadmaps/draft/${id}`, { method: 'DELETE' }),
  active: () => apiClient.request<ActiveRoadmap>(`${apiVersion}/coach/roadmaps/active`),
  /**
   * Lộ trình đang hoạt động, có fallback về bản ghi mới nhất trong lịch sử.
   * API "active" chỉ trả về bản ghi có status = ACTIVE / REBUILD_REQUIRED; lộ trình
   * tạo từ dữ liệu cũ có thể thiếu status nên sẽ bị 404. Trong trường hợp đó
   * frontend vẫn cần hiển thị được chi tiết, nên ta tự lấy bản ghi mới nhất.
   */
  activeWithFallback: async (): Promise<ActiveRoadmap | null> => {
    try {
      return await apiClient.request<ActiveRoadmap>(`${apiVersion}/coach/roadmaps/active`);
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (status !== 404) throw error;
      const records = await apiClient.request<RoadmapRecord[]>(`${apiVersion}/coach/roadmaps/me`);
      // Lộ trình "chờ bắt đầu" (PENDING) chưa chạy nên không được coi là lộ trình đang hoạt động.
      const fallback = records
        .filter((item) => item.status !== 'DRAFT' && item.status !== 'PENDING' && item.source !== 'user-draft')
        .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))[0];
      if (!fallback) return null;
      const weeks = parseJsonList(fallback.weeklyPlan);
      return {
        ...fallback,
        startDate: fallback.startDate ?? fallback.createdAt.slice(0, 10),
        durationWeeks: fallback.durationWeeks ?? weeks.length,
      } as ActiveRoadmap;
    }
  },
  history: () => apiClient.request<RoadmapRecord[]>(`${apiVersion}/coach/roadmaps/me`),
  /** Toàn bộ lộ trình kể cả bản nháp/lưu trữ – dùng cho danh sách bản nháp khi tạo lộ trình. */
  historyWithDrafts: () => apiClient.request<RoadmapRecord[]>(`${apiVersion}/coach/roadmaps/history`),
  getRoadmap: (id: number) => apiClient.request<RoadmapRecord>(`${apiVersion}/coach/roadmaps/${id}`),
  /** Đưa lộ trình đã có thành lộ trình đang hoạt động (lộ trình cũ chuyển tạm dừng). */
  activateExisting: (id: number) => apiClient.request<RoadmapRecord>(`${apiVersion}/coach/roadmaps/${id}/activate`, { method: 'POST' }),
  evaluateAdjustment: () => apiClient.request<AdjustmentEvaluation>(`${apiVersion}/plan-adjustments/evaluate`, { method: 'POST' }),
  adjustmentHistory: () => apiClient.request<PlanAdjustment[]>(`${apiVersion}/plan-adjustments/me`),
  acceptAdjustment: (id: number) => apiClient.request<PlanAdjustmentDecision>(`${apiVersion}/plan-adjustments/${id}/accept`, { method: 'POST' }),
  rejectAdjustment: (id: number) => apiClient.request<PlanAdjustment>(`${apiVersion}/plan-adjustments/${id}/reject`, { method: 'POST' }),
  schedule: (roadmapId: number) => apiClient.request<RoadmapPlanSlot[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule`),
  scheduleDay: (roadmapId: number, date: string) => apiClient.request<RoadmapDay>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/day?date=${encodeURIComponent(date)}`),
  scheduleHistory: (roadmapId: number, from: string, to: string) => apiClient.request<RoadmapPlanSlot[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  progress: (roadmapId: number) => apiClient.request<RoadmapProgress>(`${apiVersion}/coach/roadmaps/${roadmapId}/progress`),
  startSlot: (roadmapId: number, slotId: number) => apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/start`, { method: 'POST' }),
  completeSlot: (roadmapId: number, slotId: number, body: { actualDurationMinutes?: number; notes?: string }) =>
    apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/complete`, { method: 'POST', body: JSON.stringify(body) }),
  skipSlot: (roadmapId: number, slotId: number, reason?: string) =>
    apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/skip`, { method: 'POST', body: JSON.stringify({ reason }) }),
  /** Tự xác nhận hoàn thành (gym, yoga…) – backend chặn với chạy bộ/đi bộ. */
  confirmSlot: (roadmapId: number, slotId: number, body: { actualDurationMinutes?: number; notes?: string }) =>
    apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/confirm`, { method: 'POST', body: JSON.stringify(body) }),
  /** Gửi ảnh kết quả cho AI xác minh (chỉ chạy bộ/đi bộ). Tự chuẩn hoá JPEG nhẹ cho từng ảnh. */
  uploadEvidence: async (roadmapId: number, slotId: number, assets: ImagePickerAsset[]) => {
    const form = new FormData();
    for (const asset of assets) {
      const normalized = await normalizeImage(asset.uri, asset.fileName ?? 'evidence.jpg');
      const upload = { ...asset, uri: normalized.uri, fileName: normalized.name, mimeType: normalized.type };
      if (Platform.OS === 'web') {
        const image = upload.file ?? await (await fetch(upload.uri)).blob();
        form.append('files', image, upload.fileName);
      } else {
        await appendFile(form, 'files', { uri: upload.uri, name: upload.fileName, type: upload.mimeType });
      }
    }
    return apiClient.request<RoadmapVerification>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/evidence`, { method: 'POST', body: form, ai: true, timeoutMs: 240000 });
  },
  evidenceHistory: (roadmapId: number, slotId: number) =>
    apiClient.request<RoadmapVerification[]>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/evidence`),
  /** Kết thúc & đánh giá lộ trình: bắt buộc cân nặng hiện tại, ảnh cân nặng tùy chọn; early = đánh giá sớm trước 100%. */
  evaluateRoadmap: async (roadmapId: number, body: { weightKg: number; photo?: ImagePickerAsset | null; note?: string; early?: boolean }) => {
    const form = new FormData();
    form.append('weightKg', String(body.weightKg));
    if (body.note?.trim()) form.append('note', body.note.trim());
    form.append('early', body.early ? 'true' : 'false');
    if (body.photo) await appendPickedFile(form, 'photo', body.photo, 'weight-photo.jpg');
    return apiClient.request<RoadmapEvaluation>(`${apiVersion}/coach/roadmaps/${roadmapId}/evaluate`, { method: 'POST', body: form, ai: true, timeoutMs: 150000 });
  },
  /** Báo cáo đánh giá đã có (404 khi lộ trình chưa được đánh giá). */
  roadmapEvaluation: (roadmapId: number) =>
    apiClient.request<RoadmapEvaluation>(`${apiVersion}/coach/roadmaps/${roadmapId}/evaluation`),
  cancelSlot: (roadmapId: number, slotId: number) => apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}/cancel`, { method: 'POST' }),
  updateScheduleSlot: (roadmapId: number, slotId: number, status: RoadmapPlanSlot['status'], notes?: string) =>
    apiClient.request<RoadmapPlanSlot>(`${apiVersion}/coach/roadmaps/${roadmapId}/schedule/${slotId}`, { method: 'PATCH', body: JSON.stringify({ status, notes }) }),
  startActivity: (roadmapId: number, planSlotId: number) => apiClient.request<ActivitySession>(`${apiVersion}/activity-sessions`, { method: 'POST', body: JSON.stringify({ roadmapId, planSlotId }) }),
  pauseActivity: (sessionId: number) => apiClient.request<ActivitySession>(`${apiVersion}/activity-sessions/${sessionId}/pause`, { method: 'POST' }),
  resumeActivity: (sessionId: number) => apiClient.request<ActivitySession>(`${apiVersion}/activity-sessions/${sessionId}/resume`, { method: 'POST' }),
  finishActivity: (sessionId: number, body: { manualDurationSeconds?: number; manualDistanceMeters?: number; sensorSteps?: number; manualSteps?: number; gpsSamples: { timestampEpochMillis: number; latitude: number; longitude: number; accuracyMeters: number }[]; notes?: string }) =>
    apiClient.request<ActivitySession>(`${apiVersion}/activity-sessions/${sessionId}/finish`, { method: 'POST', body: JSON.stringify(body) }),
  cancelActivity: (sessionId: number) => apiClient.request<ActivitySession>(`${apiVersion}/activity-sessions/${sessionId}/cancel`, { method: 'POST' }),
  activityHistory: (roadmapId: number, planSlotId: number) => apiClient.request<ActivitySession[]>(`${apiVersion}/activity-sessions/history?roadmapId=${roadmapId}&planSlotId=${planSlotId}`),
  reviewActivity: (sessionId: number) => apiClient.request<ActivityReview>(`${apiVersion}/activity-sessions/${sessionId}/review`, { ai: true, timeoutMs: 120000 }),
  evaluateDay: (date: string) => apiClient.request<DailyAiReview>(`${apiVersion}/daily-ai-reviews/evaluate?date=${encodeURIComponent(date)}`, { method: 'POST', ai: true, timeoutMs: 120000 }),
  dailyReviewHistory: (roadmapId?: number) => apiClient.request<DailyAiReview[]>(`${apiVersion}/daily-ai-reviews/history${roadmapId ? `?roadmapId=${roadmapId}` : ''}`),
  acceptDailyReview: (id: number) => apiClient.request<DailyAiReview>(`${apiVersion}/daily-ai-reviews/${id}/accept`, { method: 'POST' }),
  rejectDailyReview: (id: number) => apiClient.request<DailyAiReview>(`${apiVersion}/daily-ai-reviews/${id}/reject`, { method: 'POST' }),
  planReschedulePreview: (body: PlanRescheduleRequest) => apiClient.request<PlanReschedulePreview>(`${apiVersion}/coach/reschedules/preview`, { method: 'POST', body: JSON.stringify(body), ai: true, timeoutMs: 120000 }),
  confirmReschedule: (previewId: string) => apiClient.request<PlanReschedulePreview>(`${apiVersion}/coach/reschedules/${encodeURIComponent(previewId)}/confirm`, { method: 'POST' }),
  rejectReschedule: (previewId: string) => apiClient.request<PlanReschedulePreview>(`${apiVersion}/coach/reschedules/${encodeURIComponent(previewId)}/reject`, { method: 'POST' }),
  rescheduleHistory: () => apiClient.request<PlanReschedulePreview[]>(`${apiVersion}/coach/reschedules/history`),
};
