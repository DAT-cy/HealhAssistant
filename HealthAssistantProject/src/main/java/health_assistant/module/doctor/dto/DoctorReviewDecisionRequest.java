package health_assistant.module.doctor.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

/**
 * Quyết định của bác sĩ cho một yêu cầu.
 * structuredFeedback chỉ dùng cho "Yêu cầu sửa": góp ý có cấu trúc giúp AI điều chỉnh đúng ý bác sĩ.
 */
public record DoctorReviewDecisionRequest(@NotBlank @Size(max = 30) String action,
                                          @Size(max = 5000) String note,
                                          @Valid StructuredFeedback structuredFeedback) {

    /** Góp ý có cấu trúc; mọi trường đều không bắt buộc, gửi trường nào là ràng buộc trường đó. */
    public record StructuredFeedback(@Size(max = 10) List<@Size(max = 80) String> focuses,
                                     @Min(5) @Max(600) Integer maxMinutesPerSession,
                                     @Min(1) @Max(7) Integer daysPerWeek,
                                     @Size(max = 500) String avoidActivities,
                                     @Size(max = 300) String extraGoal) {
        public boolean isEmpty() {
            return (focuses == null || focuses.stream().allMatch(value -> value == null || value.isBlank()))
                    && maxMinutesPerSession == null && daysPerWeek == null
                    && (avoidActivities == null || avoidActivities.isBlank())
                    && (extraGoal == null || extraGoal.isBlank());
        }
    }
}
