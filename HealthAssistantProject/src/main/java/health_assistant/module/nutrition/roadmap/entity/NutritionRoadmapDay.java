package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

/** Một ngày trong lộ trình, gắn lịch ngày cụ thể. */
@Entity
@Table(name = "nutrition_roadmap_days",
        uniqueConstraints = @UniqueConstraint(name = "uk_nutrition_roadmap_day_date", columnNames = {"roadmap_id", "roadmap_date"}),
        indexes = @Index(name = "idx_nutrition_roadmap_days_date", columnList = "roadmap_date,status"))
@Getter
@Setter
public class NutritionRoadmapDay {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "day_index", nullable = false)
    private int dayIndex;

    @Column(name = "roadmap_date", nullable = false)
    private LocalDate roadmapDate;

    /** UPCOMING, IN_PROGRESS, PARTIALLY_COMPLETED, COMPLETED, SKIPPED, MISSED, CANCELLED. */
    @Column(nullable = false, length = 24)
    private String status = "UPCOMING";

    @Column(length = 500)
    private String focus;

    /** Ghi chú ưu tiên ngắn hạn theo tuần để theo dõi dinh dưỡng. */
    @Column(name = "weekly_focus", length = 1000)
    private String weeklyFocus;
}
