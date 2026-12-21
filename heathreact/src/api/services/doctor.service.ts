import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';

export type RiskSeverity = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
export interface DoctorDashboard { managedDiseases: number; diseasesRequiringReview: number; pending: number; inReview: number; needMoreInfo: number; completed: number; rejected: number; assignedPatients: number; online: boolean }
export interface Disease { id: number; code: string; name: string; specialty: string | null; description: string | null; severity: RiskSeverity; doctorRequired: boolean; roadmapConfirmationRequired: boolean; aiAllowed: boolean; priority: number; specialInstructions: string | null; active: boolean; updatedAt: string;
  /** Nội dung chi tiết (có thể vắng ở vài endpoint cũ). Gửi lại nguyên vẹn khi sửa để không làm mất dữ liệu. */
  symptoms?: string | null; causes?: string | null; riskFactors?: string | null; careGuidance?: string | null; referenceSource?: string | null }
export interface DoctorReviewRequest { id: number; userId: number; roadmapId: number | null; assignedDoctorId: number | null; decision: string; status: string; priority: string; reason: string; diseaseCodes: string; riskSummary: string; fullText: string | null; policyVersion: string; createdAt: string; assignedAt: string | null; completedAt: string | null;
  /** Quyết định gần nhất của bác sĩ. */ doctorNote?: string | null; lastAction?: string | null; decidedAt?: string | null;
  /** 3 phương án AI đề xuất gửi kèm để bác sĩ duyệt. */ aiPlan?: AiPlanOption[] | null;
  userReply?: string | null; previousRequestId?: number | null; appliedAt?: string | null;
  /** Hội thoại bổ sung thông tin của riêng yêu cầu này (bác sĩ ↔ người dùng). */
  messages?: import('@/api/types').ReviewMessage[] | null;
  /** Phương án người dùng đã chọn khi gửi bác sĩ (0–2); bác sĩ duyệt xong sẽ kích hoạt đúng phương án này. */
  selectedOptionIndex?: number | null;
  /** Lộ trình đang chạy mà yêu cầu này sẽ ghép phần lộ trình mới vào ("Tạo lộ trình tiếp theo"). */
  mergeIntoRoadmapId?: number | null;
  /** Lúc AI bắt đầu điều chỉnh theo góp ý; dùng để hiện "AI đang điều chỉnh…" và biết khi nào quá hạn. */
  revisionStartedAt?: string | null;
  /** Tóm tắt ngắn thay đổi AI đã thực hiện so với bản trước để bác sĩ duyệt lại nhanh. */
  revisionSummary?: string | null }
export interface AiPlanOption { title: string; overview: string; weeklyPlan: string[]; safetyNotes: string[]; references?: import('@/api/types').RoadmapReference[] | null }
/** Góp ý có cấu trúc khi bác sĩ "Yêu cầu sửa"; trường nào gửi là ràng buộc trường đó. */
export interface StructuredFeedback { focuses?: string[]; maxMinutesPerSession?: number | null; daysPerWeek?: number | null; avoidActivities?: string | null; extraGoal?: string | null }
const path = `${apiVersion}/doctor`;
export const doctorService = {
  dashboard: () => apiClient.request<DoctorDashboard>(`${path}/dashboard`),
  diseases: (q = '') => apiClient.request<Disease[]>(`${path}/diseases?q=${encodeURIComponent(q)}`),
  updatePolicy: (id: number, body: { severity: RiskSeverity; doctorRequired: boolean; roadmapConfirmationRequired: boolean; aiAllowed: boolean; priority: number; specialInstructions?: string; reason: string }) => apiClient.request<Disease>(`${path}/diseases/${id}/policy`, { method: 'PATCH', body: JSON.stringify(body) }),
  reviews: (status = '') => apiClient.request<DoctorReviewRequest[]>(`${path}/reviews?status=${encodeURIComponent(status)}`),
  decide: (id: number, action: string, note: string, structuredFeedback?: StructuredFeedback) => apiClient.request<DoctorReviewRequest>(`${path}/reviews/${id}/decision`, { method: 'POST', body: JSON.stringify({ action, note, structuredFeedback }) }),
  start: (id: number) => apiClient.request<DoctorReviewRequest>(`${path}/reviews/${id}/start`, { method: 'POST' }),
  /** Bác sĩ nhắn thêm trong hội thoại bổ sung thông tin; trả về cả hội thoại của yêu cầu. */
  sendMessage: (id: number, message: string) => apiClient.request<import('@/api/types').ReviewMessage[]>(`${path}/reviews/${id}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
  heartbeat: () => apiClient.request<boolean>(`${path}/heartbeat`, { method: 'POST' }),
};
