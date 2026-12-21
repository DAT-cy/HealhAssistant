package health_assistant.module.coach.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

public record RoadmapPlanSlotResponse(Long id, int dayIndex, LocalDate date, String sessionPeriod,
                                      @JsonFormat(pattern = "HH:mm") LocalTime startTime,
                                      @JsonFormat(pattern = "HH:mm") LocalTime endTime, int durationMinutes,
                                      String activityType, String activity, String status, Instant startedAt,
                                      Instant completedAt, Integer actualDurationMinutes, String notes,
                                      String skipReason,
                                      /** Mục tiêu gốc của buổi (JSON TargetMetrics), null với dữ liệu cũ. */
                                      String targetJson,
                                      /** AI_IMAGE_VERIFICATION (chạy bộ/đi bộ) hoặc USER_CONFIRMATION. */
                                      String completionMethod,
                                      /** Kết quả xác minh ảnh gần nhất: PENDING_VERIFICATION, NEED_MORE_EVIDENCE, NOT_MET, VERIFIED. */
                                      String verificationStatus,
                                      Instant verifiedAt) {}
