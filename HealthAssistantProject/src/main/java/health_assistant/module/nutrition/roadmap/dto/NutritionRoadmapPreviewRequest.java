package health_assistant.module.nutrition.roadmap.dto;

import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

/**
 * Yêu cầu AI sinh bản xem trước lộ trình (UC-NR-03/05, POST /preview). Baseline được nhập ở bước kích hoạt.
 * Không còn documentIds: backend tự dùng toàn bộ tài liệu Dinh dưỡng đã duyệt, ưu tiên tài liệu theo bệnh trong hồ sơ.
 */
public record NutritionRoadmapPreviewRequest(
        @NotNull String type,
        LocalDate startDate,
        Integer durationDays,
        String name,
        String goal,
        String preferences,
        String weeklyNote,
        String budgetNote,
        String avoidNote,
        MealTimes mealTimes) {

    /** Giờ ba bữa trong ngày dạng HH:mm; null = dùng mặc định 07:00 / 12:00 / 18:30. */
    public record MealTimes(String breakfast, String lunch, String dinner) {}
}
