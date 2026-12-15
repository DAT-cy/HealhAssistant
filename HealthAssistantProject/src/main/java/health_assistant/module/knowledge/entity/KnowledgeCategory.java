package health_assistant.module.knowledge.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "kb_categories")
@Getter
@Setter
@NoArgsConstructor
public class KnowledgeCategory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "category_id")
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    /**
     * Module sử dụng tài liệu RAG (TRAINING, NUTRITION, COACH, ...).
     * Mỗi module có kho tài liệu riêng: bộ truy xuất chỉ đọc tài liệu của đúng module mình.
     * null = tài liệu dùng chung cho mọi module.
     */
    @Column(length = 40)
    private String module;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    public KnowledgeCategory(String code, String name, int sortOrder) {
        this(code, name, sortOrder, null);
    }

    public KnowledgeCategory(String code, String name, int sortOrder, String module) {
        this.code = code;
        this.name = name;
        this.sortOrder = sortOrder;
        this.module = module;
    }
}
