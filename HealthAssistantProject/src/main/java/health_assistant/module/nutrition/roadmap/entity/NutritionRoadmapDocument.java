package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

/** Tài liệu RAG mà lộ trình đã dùng, kèm tham chiếu chunk để truy vết. */
@Entity
@Table(name = "nutrition_roadmap_documents",
        uniqueConstraints = @UniqueConstraint(name = "uk_nutrition_roadmap_document", columnNames = {"roadmap_id", "document_id"}))
@Getter
@Setter
public class NutritionRoadmapDocument {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "document_title", nullable = false, length = 255)
    private String documentTitle;

    /** Danh sách chunk index đã dùng, dạng "1,4,7". */
    @Column(name = "chunk_references", columnDefinition = "TEXT")
    private String chunkReferences;
}
