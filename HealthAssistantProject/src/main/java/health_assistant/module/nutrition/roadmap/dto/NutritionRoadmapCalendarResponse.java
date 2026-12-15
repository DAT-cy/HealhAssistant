package health_assistant.module.nutrition.roadmap.dto;

import java.time.LocalDate;
import java.util.List;

/** Lịch tháng/tuần: mỗi ngày có nhãn rút gọn và tiến độ. */
public record NutritionRoadmapCalendarResponse(Long roadmapId, String name, String roadmapStatus, int month, int year,
                                               List<DayCell> days, int completedDays, int totalDays) {
    public record DayCell(LocalDate date, int dayIndex, String status, String label,
                          int completedMeals, int totalMeals, List<String> mealLabels) {}
}
