package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/** Một bữa (sáng/trưa/tối) trong ngày. */
@Entity
@Table(name = "nutrition_roadmap_meals",
        uniqueConstraints = @UniqueConstraint(name = "uk_nutrition_roadmap_meal", columnNames = {"day_id", "meal_type"}))
@Getter
@Setter
public class NutritionRoadmapMeal {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "day_id", nullable = false)
    private Long dayId;

    /** BREAKFAST, LUNCH, DINNER. */
    @Column(name = "meal_type", nullable = false, length = 20)
    private String mealType;

    /** Giờ gợi ý cho bữa (HH:mm), người dùng chọn khi tạo lộ trình; null = chưa đặt. */
    @Column(name = "meal_time", length = 5)
    private String mealTime;

    /** PENDING, SELECTED, COMPLETED, SKIPPED. */
    @Column(nullable = false, length = 20)
    private String status = "PENDING";

    @Column(name = "selected_option_id")
    private Long selectedOptionId;

    @Column(name = "selected_at")
    private LocalDateTime selectedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @Column(name = "skipped_reason", length = 300)
    private String skippedReason;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;
}
