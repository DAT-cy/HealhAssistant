package health_assistant.module.coach.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record RoadmapResponse(Long id, String title, String overview, String weeklyPlan, String safetyNotes, String fullText,
                              String source, String status, LocalDate startDate, Integer durationWeeks,
                              Integer versionNumber, Long previousRoadmapId, String changeReason,
                              String promptVersion, String schemaVersion, Instant createdAt,
                              /** Chế độ dinh dưỡng đã áp dụng khi tạo lộ trình (null nếu không áp dụng). */
                              String nutritionPlan,
                              /** Các ngày áp dụng dinh dưỡng (yyyy-mm-dd). */
                              List<String> nutritionDates,
                              /** Lộ trình kế tiếp được tạo từ lộ trình này (null nếu chưa có). */
                              Long nextRoadmapId,
                              /** Ngày cuối của phần lộ trình cũ trước lần ghép gần nhất (ngày sau mốc này là phần mới). */
                              LocalDate mergedFromDate) {
    /** Giữ tương thích với code cũ chưa có dinh dưỡng. */
    public RoadmapResponse(Long id, String title, String overview, String weeklyPlan, String safetyNotes, String fullText,
                           String source, String status, LocalDate startDate, Integer durationWeeks,
                           Integer versionNumber, Long previousRoadmapId, String changeReason,
                           String promptVersion, String schemaVersion, Instant createdAt) {
        this(id, title, overview, weeklyPlan, safetyNotes, fullText, source, status, startDate, durationWeeks,
                versionNumber, previousRoadmapId, changeReason, promptVersion, schemaVersion, createdAt, null, List.of(), null, null);
    }
}
