package health_assistant.module.nutrition.roadmap.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record NutritionRoadmapDetailResponse(Long id, String name, String type, String status, String goal,
                                             LocalDate startDate, LocalDate endDate, int durationDays,
                                             String overview, String endReason, String createdAt,
                                             String activatedAt, String endedAt,
                                             BaselineView baseline, EndlineView endline,
                                             List<SourceReference> sources,
                                             int completedMeals, int skippedMeals, int totalMeals,
                                             int progressPercent, boolean hasEvaluation) {
    public record BaselineView(Long id, BigDecimal weightKg, String photoUrl, String note, String recordedAt) {}
    public record EndlineView(Long id, BigDecimal weightKg, String photoUrl, String note, String recordedAt) {}
    public record SourceReference(Long documentId, String title) {}
}
