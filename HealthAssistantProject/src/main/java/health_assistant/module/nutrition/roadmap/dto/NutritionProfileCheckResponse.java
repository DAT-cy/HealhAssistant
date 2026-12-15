package health_assistant.module.nutrition.roadmap.dto;

import java.util.List;

/** Kiểm tra hồ sơ trước khi tạo lộ trình (UC-NR-01). */
public record NutritionProfileCheckResponse(boolean ready, Long profileId, Double currentWeightKg,
                                            List<MissingField> missingFields, List<String> notes) {
    public record MissingField(String field, String label, String hint) {}

    public static NutritionProfileCheckResponse of(Long profileId, Double weightKg, List<MissingField> missing, List<String> notes) {
        return new NutritionProfileCheckResponse(missing.isEmpty(), profileId, weightKg, missing, notes);
    }
}
