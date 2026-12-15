package health_assistant.module.profile.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/**
 * Cập nhật Hồ sơ dinh dưỡng cùng các chỉ số cơ bản của Hồ sơ người dùng
 * (tuổi, chiều cao, cân nặng, giới tính, mức vận động) để người dùng nhập tại một màn.
 * null = giữ nguyên; chuỗi rỗng = xoá giá trị.
 */
public record NutritionProfileRequest(
        @Positive Double targetWeightKg,
        @Pattern(regexp = "WEIGHT_LOSS|WEIGHT_GAIN|MUSCLE_GAIN|MAINTENANCE|HEALTHY_EATING",
                message = "Mục tiêu dinh dưỡng không hợp lệ") String nutritionGoal,
        @Size(max = 3000) String foodPreferences,
        @Size(max = 3000) String dietaryRestrictions,
        @Size(max = 3000) String allergies,
        Boolean consent,
        // Chỉ số cơ thể cơ bản (phần Hồ sơ người dùng).
        @Positive Integer age,
        @Positive Double heightCm,
        @Positive Double weightKg,
        @Pattern(regexp = "MALE|FEMALE", message = "Gender must be MALE or FEMALE") String gender,
        @Size(max = 40) String activityLevel) {
}
