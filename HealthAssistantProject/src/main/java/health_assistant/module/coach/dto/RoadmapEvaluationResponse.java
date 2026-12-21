package health_assistant.module.coach.dto;

import java.math.BigDecimal;
import java.util.List;

/**
 * Kết quả đánh giá cuối kỳ của lộ trình tập luyện.
 * Số liệu do backend tổng hợp từ lộ trình; phần nhận định do AI (hoặc quy tắc khi AI không dùng được).
 */
public record RoadmapEvaluationResponse(
        Long roadmapId, String roadmapTitle, String status,
        /** true khi người dùng đánh giá trước lúc hoàn thành 100% lộ trình. */
        boolean early,
        int progressPercent,
        int totalSlots, int completedSlots, int skippedSlots, int cancelledSlots, int remainingSlots,
        int completedDays, int totalActiveDays,
        int plannedMinutes, int actualMinutes,
        int mealsPlanned, int mealsSelected,
        double totalDistanceKm, int totalSteps,
        BigDecimal baselineWeightKg, BigDecimal finalWeightKg, double weightChangeKg,
        String weightPhotoUrl, int score,
        String summary, List<String> strengths, List<String> gaps,
        List<String> limitations, List<String> recommendations, String aiAssessment,
        String modelVersion, String createdAt) {
}
