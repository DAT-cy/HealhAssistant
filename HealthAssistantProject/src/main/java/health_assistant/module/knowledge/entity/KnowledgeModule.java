package health_assistant.module.knowledge.entity;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Các module có kho tài liệu RAG riêng.
 * Tài liệu được gắn module qua danh mục ({@link KnowledgeCategory#getModule()}),
 * và mỗi bộ truy xuất chỉ đọc tài liệu của đúng module mình.
 * Danh mục chưa gắn module được coi là tài liệu dùng chung cho mọi module.
 */
public enum KnowledgeModule {
    TRAINING("Huấn luyện", "Lịch tập, kỹ thuật, phục hồi, an toàn khi tập"),
    NUTRITION("Dinh dưỡng", "Bữa ăn, calo, thực phẩm và phân tích ảnh món ăn"),
    COACH("Coach & Trợ lý AI", "Chat coach, lộ trình sức khỏe và trợ lý cá nhân");

    private final String displayName;
    private final String description;

    KnowledgeModule(String displayName, String description) {
        this.displayName = displayName;
        this.description = description;
    }

    public String displayName() { return displayName; }
    public String description() { return description; }

    public static Optional<KnowledgeModule> parse(String value) {
        if (value == null || value.isBlank()) return Optional.empty();
        try {
            return Optional.of(valueOf(value.trim().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
    }

    /** Mã module dùng cho truy vấn: module đã chọn + tài liệu dùng chung (module null). */
    public static List<String> scopeCodes(KnowledgeModule module) {
        return module == null ? List.of() : List.of(module.name());
    }
}
