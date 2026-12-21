package health_assistant.module.workout.dto;

import health_assistant.module.workout.entity.SportCatalog;

import java.util.List;

public record SportCatalogResponse(Long id, String code, String name, String activityType,
                                   List<String> keywords, String icon, int sortOrder, boolean active) {
    /** Mã đặc biệt: tài liệu áp dụng cho mọi bộ môn. */
    public static final String ALL = "ALL";

    public static SportCatalogResponse from(SportCatalog sport) {
        return new SportCatalogResponse(sport.getId(), sport.getCode(), sport.getName(), sport.getActivityType(),
                splitKeywords(sport.getKeywords()), sport.getIcon(), sport.getSortOrder(), sport.isActive());
    }

    public static List<String> splitKeywords(String raw) {
        if (raw == null || raw.isBlank()) return List.of();
        return java.util.Arrays.stream(raw.split(",")).map(String::trim).filter(keyword -> !keyword.isEmpty()).distinct().toList();
    }
}
