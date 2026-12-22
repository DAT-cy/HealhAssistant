package health_assistant.module.nutrition.roadmap.dto;

import java.util.List;

/** Kiểm tra hồ sơ trước khi tạo lộ trình (UC-NR-01). diseaseCodes = bệnh lý đã khai trong hồ sơ. */
public record NutritionProfileCheckResponse(boolean ready, Long profileId, Double currentWeightKg,
                                            List<String> diseaseCodes, List<MissingField> missingFields,
                                            List<String> notes) {
    public record MissingField(String field, String label, String hint) {}

    public static NutritionProfileCheckResponse of(Long profileId, Double weightKg, String diseaseCodes,
                                                   List<MissingField> missing, List<String> notes) {
        return new NutritionProfileCheckResponse(missing.isEmpty(), profileId, weightKg, splitCodes(diseaseCodes), missing, notes);
    }

    /** "HYPERTENSION, GOUT" hoặc "HYPERTENSION,GOUT" → ["HYPERTENSION", "GOUT"]. */
    static List<String> splitCodes(String codes) {
        if (codes == null || codes.isBlank()) return List.of();
        return java.util.Arrays.stream(codes.split(",")).map(String::trim).filter(code -> !code.isEmpty()).toList();
    }
}
