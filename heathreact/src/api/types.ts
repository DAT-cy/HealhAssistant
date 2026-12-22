// Types khớp API contract của backend Spring Boot (xem .kilo/.../api-contract.md).
export interface ApiEnvelope<T> {
  statusCode: number;
  responseCode: string | null;
  responseMessage: string;
  data: T | null;
}

export type Role = 'ROLE_ADMIN' | 'ROLE_DOCTOR' | 'ROLE_USER';
export interface LoginResponse { token: string; username: string; role: Role }
export interface ProfileUser { username: string; role: Role }
export interface Point3D { x: number; y: number; z: number; visibility: number }
export type PostureView = 'FRONT' | 'SIDE';
/** Góc ảnh tư thế gửi lên AI: chính diện hoặc nghiêng trái/phải (backend nhận FRONT/SIDE). */
export type PostureAngle = 'FRONT' | 'LEFT' | 'RIGHT';
export const postureAngleView = (angle: PostureAngle): PostureView => (angle === 'FRONT' ? 'FRONT' : 'SIDE');
export interface PostureAssessmentResponse {
  view: PostureView;
  reliable: boolean;
  shoulderImbalanceDegrees: number;
  pelvicTiltDegrees: number;
  forwardHeadDegrees: number;
  findings: string[];
  recommendations: string[];
}
/** Đánh giá tình trạng cơ thể từ ảnh (AI thị giác); số đo có thể null khi ảnh chưa đủ rõ. */
export interface PostureImageAssessmentResponse {
  view: PostureView;
  reliable: boolean;
  shoulderImbalanceDegrees: number | null;
  pelvicTiltDegrees: number | null;
  forwardHeadDegrees: number | null;
  overallCondition: string;
  observedIssues: string[];
  recommendations: string[];
}
export type WorkoutPhase = 'UP' | 'DOWN' | 'TRANSITION' | 'UNAVAILABLE';
export interface WorkoutFeedback { exercise: string; repetitionCount: number; phase: WorkoutPhase; jointAngle: number; corrections: string[]; confident: boolean }
/** Nguồn tham khảo của phương án lộ trình (backend: RoadmapReference). */
export interface RoadmapReference { kind: 'INTERNAL_DOCUMENT' | 'DISEASE_CATALOG' | 'EXTERNAL'; title: string; organization?: string | null; url?: string | null; documentId?: number | null; diseaseCode?: string | null; snippet?: string | null; categoryCode?: string | null }
/** Nội dung xem trước của một nguồn tham khảo nội bộ. */
export interface KnowledgeReferencePreview { kind: string; title: string; organization: string | null; url: string | null; description: string | null; content: string; truncated: boolean }
export interface GeminiRoadmapResponse { title: string; overview: string; weeklyPlan: string[]; safetyNotes: string[]; source: string; references?: RoadmapReference[] | null; goalAligned?: boolean | null }

// 6 bước nghiệp vụ bắt buộc của sản phẩm.
export type OnboardingFlags = 'profileComplete' | 'hasPostureReport' | 'hasRoadmap' | 'hasTodayPlan';

/** Thông báo trong ứng dụng (chuông), nhận realtime qua WebSocket. */
export interface Notification {
  id: number;
  type: string;
  title: string;
  message: string | null;
  linkType: 'DOCTOR_REQUEST' | 'ROADMAP' | null;
  linkId: number | null;
  readAt: string | null;
  createdAt: string;
}

/** Gói tin đẩy qua WebSocket `/ws/notifications`. */
export interface NotificationSocketEvent {
  event: 'notification';
  notification: Notification;
  unreadCount: number;
}

/** Một tin nhắn trong hội thoại bổ sung thông tin của yêu cầu bác sĩ. */
export interface ReviewMessage {
  id: number;
  requestId: number;
  senderRole: 'DOCTOR' | 'USER';
  senderUserId: number | null;
  content: string;
  createdAt: string;
}

/** Gói tin hội thoại đẩy qua cùng WebSocket (chỉ thuộc đúng một yêu cầu). */
export interface ReviewMessageSocketEvent {
  event: 'review_message';
  requestId: number;
  message: ReviewMessage;
}
