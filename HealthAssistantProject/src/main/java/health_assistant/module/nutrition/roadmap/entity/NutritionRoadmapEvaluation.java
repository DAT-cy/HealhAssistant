package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** Báo cáo đánh giá AI cuối kỳ (JSON) cho một lộ trình. */
@Entity
@Table(name = "nutrition_roadmap_evaluations",
        indexes = @Index(name = "idx_nutrition_roadmap_evaluations_roadmap", columnList = "roadmap_id"))
@Getter
@Setter
public class NutritionRoadmapEvaluation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "evaluation_json", nullable = false, columnDefinition = "LONGTEXT")
    private String evaluationJson;

    @Column(name = "model_version", length = 80)
    private String modelVersion;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
