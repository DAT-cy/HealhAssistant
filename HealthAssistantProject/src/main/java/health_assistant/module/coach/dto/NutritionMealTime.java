package health_assistant.module.coach.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/**
 * Giờ 3 bữa của một ngày áp dụng dinh dưỡng (người dùng chỉnh ở wizard), để lộ trình hiển thị đúng giờ ăn.
 * date: yyyy-mm-dd; giờ dạng HH:mm.
 */
public record NutritionMealTime(
        @NotBlank @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}") String date,
        @Pattern(regexp = "\\d{2}:\\d{2}") String breakfast,
        @Pattern(regexp = "\\d{2}:\\d{2}") String lunch,
        @Pattern(regexp = "\\d{2}:\\d{2}") String dinner) {
}
