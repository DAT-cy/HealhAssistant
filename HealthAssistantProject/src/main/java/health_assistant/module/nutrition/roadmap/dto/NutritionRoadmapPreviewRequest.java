package health_assistant.module.nutrition.roadmap.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

/** Yêu cầu AI sinh bản xem trước lộ trình (UC-NR-03/05, POST /preview). Baseline được nhập ở bước kích hoạt. */
public record NutritionRoadmapPreviewRequest(
        @NotEmpty List<Long> documentIds,
        @NotNull String type,
        LocalDate startDate,
        Integer durationDays,
        String name,
        String goal,
        String preferences,
        String weeklyNote,
        String budgetNote) {
}
