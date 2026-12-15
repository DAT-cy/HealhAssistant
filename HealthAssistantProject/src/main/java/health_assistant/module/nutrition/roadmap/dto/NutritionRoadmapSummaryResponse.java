package health_assistant.module.nutrition.roadmap.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Thông tin gọn dùng trong danh sách lộ trình. */
public record NutritionRoadmapSummaryResponse(Long id, String name, String type, String status, String goal,
                                              LocalDate startDate, LocalDate endDate, int totalDays,
                                              int completedMeals, int totalMeals, int progressPercent,
                                              BigDecimal baselineWeightKg, BigDecimal endlineWeightKg,
                                              boolean hasEvaluation, String createdAt) {
}
