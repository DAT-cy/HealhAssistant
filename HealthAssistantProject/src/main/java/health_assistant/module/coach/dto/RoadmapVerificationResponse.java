package health_assistant.module.coach.dto;

import java.time.Instant;
import java.util.List;

/**
 * Kết quả xác minh bằng chứng ảnh cho một buổi chạy bộ/đi bộ.
 * outcome: MET (đạt mục tiêu), NOT_MET (chưa đạt) hoặc NEED_MORE_EVIDENCE (ảnh không đọc được / thiếu ảnh).
 */
public record RoadmapVerificationResponse(Long evidenceId, String outcome, String message,
                                          String verificationStatus, String slotStatus,
                                          Double distanceKm, Integer steps, Integer durationMinutes,
                                          List<String> missingMetrics, List<String> imageUrls,
                                          Instant createdAt) {}
