package health_assistant.module.nutrition.roadmap.dto;

/** Kết quả đánh giá AI cuối kỳ (đọc từ JSON đã lưu). */
public record NutritionRoadmapEvaluationResponse(Long roadmapId, String weightChange, Double weightChangeKg,
                                                 Double mealCompletionRate, Integer completedMeals, Integer skippedMeals,
                                                 Integer missedMeals, Integer eligibleMeals,
                                                 Integer totalDays, Integer completedDays, Integer skippedDays,
                                                 Integer missedDays, Integer pendingDays,
                                                 String summary, java.util.List<String> strengths,
                                                 java.util.List<String> gaps, java.util.List<String> limitations,
                                                 java.util.List<String> recommendations, String aiAssessment, String modelVersion,
                                                 String createdAt) {
}
