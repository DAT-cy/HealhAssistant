package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Lộ trình dinh dưỡng của một người dùng (BA-Nutrition-Roadmap.md, mục 10.2). */
@Entity
@Table(name = "nutrition_roadmaps", indexes = {
        @Index(name = "idx_nutrition_roadmaps_user_status", columnList = "user_id,status"),
        @Index(name = "idx_nutrition_roadmaps_dates", columnList = "user_id,start_date,end_date")
})
@Getter
@Setter
public class NutritionRoadmap {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 160)
    private String name;

    /** ONE_DAY hoặc MULTI_DAY. */
    @Column(nullable = false, length = 20)
    private String type;

    @Column(length = 500)
    private String goal;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    /** DRAFT, ACTIVE, PAUSED, COMPLETED, ENDED_EARLY, CANCELLED. */
    @Column(nullable = false, length = 30)
    private String status = "DRAFT";

    @Column(nullable = false, length = 30)
    private String source = "AI";

    @Column(name = "prompt_version", length = 40)
    private String promptVersion;

    @Column(name = "model_version", length = 80)
    private String modelVersion;

    /** Snapshot hồ sơ tại thời điểm sinh lộ trình để giải thích kết quả AI sau này. */
    @Column(name = "profile_snapshot", columnDefinition = "LONGTEXT")
    private String profileSnapshot;

    @Column(name = "generation_context", columnDefinition = "TEXT")
    private String generationContext;

    @Column(name = "end_reason", length = 500)
    private String endReason;

    @Column(name = "activated_at")
    private LocalDateTime activatedAt;

    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }
}
