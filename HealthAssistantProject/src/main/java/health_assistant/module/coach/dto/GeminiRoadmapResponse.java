package health_assistant.module.coach.dto;

import java.util.List;

public record GeminiRoadmapResponse(
        String title,
        String overview,
        List<String> weeklyPlan,
        List<String> safetyNotes,
        String source,
        List<RoadmapReference> references,
        /** Phương án có bám mục tiêu người dùng hay không (do backend hậu kiểm); null = chưa đánh giá. */
        Boolean goalAligned) {

    /** Giữ tương thích với code cũ (chưa có nguồn tham khảo, chưa hậu kiểm mục tiêu). */
    public GeminiRoadmapResponse(String title, String overview, List<String> weeklyPlan, List<String> safetyNotes, String source) {
        this(title, overview, weeklyPlan, safetyNotes, source, List.of(), null);
    }

    public GeminiRoadmapResponse(String title, String overview, List<String> weeklyPlan, List<String> safetyNotes, String source,
                                 List<RoadmapReference> references) {
        this(title, overview, weeklyPlan, safetyNotes, source, references, null);
    }

    public GeminiRoadmapResponse withReferences(List<RoadmapReference> refs) {
        return new GeminiRoadmapResponse(title, overview, weeklyPlan, safetyNotes, source, refs == null ? List.of() : List.copyOf(refs), goalAligned);
    }

    public GeminiRoadmapResponse withGoalAligned(Boolean aligned) {
        return new GeminiRoadmapResponse(title, overview, weeklyPlan, safetyNotes, source, references, aligned);
    }
}
