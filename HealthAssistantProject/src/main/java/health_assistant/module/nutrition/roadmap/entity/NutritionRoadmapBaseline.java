package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Dữ liệu đầu kỳ: cân nặng và ảnh đối chiếu (lưu riêng tư trên backend). */
@Entity
@Table(name = "nutrition_roadmap_baselines", uniqueConstraints = @UniqueConstraint(name = "uk_nutrition_roadmap_baseline", columnNames = "roadmap_id"))
@Getter
@Setter
public class NutritionRoadmapBaseline {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "weight_kg", nullable = false, precision = 5, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "photo_storage_key", nullable = false, length = 300)
    private String photoStorageKey;

    @Column(name = "photo_filename", length = 255)
    private String photoFilename;

    @Column(name = "photo_mime", length = 120)
    private String photoMime;

    @Column(length = 500)
    private String note;

    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt;
}
