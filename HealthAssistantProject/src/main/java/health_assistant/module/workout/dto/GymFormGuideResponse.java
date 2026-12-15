package health_assistant.module.workout.dto;

import java.util.List;

/** Hướng dẫn form tập của một bài: checklist ngắn + nguồn tài liệu đã duyệt (RAG). */
public record GymFormGuideResponse(String exerciseCode, String exerciseName, List<String> checklist,
                                   List<String> safetyNotes, List<Source> sources) {
    public record Source(Long documentId, String title) {}
}
