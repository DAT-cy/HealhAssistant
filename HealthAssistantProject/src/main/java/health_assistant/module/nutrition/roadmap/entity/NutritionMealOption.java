package health_assistant.module.nutrition.roadmap.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Món được hệ thống đề xuất cho một bữa; User chọn một món trong danh sách này. */
@Entity
@Table(name = "nutrition_meal_options",
        indexes = @Index(name = "idx_nutrition_meal_options_meal", columnList = "meal_id"))
@Getter
@Setter
public class NutritionMealOption {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "meal_id", nullable = false)
    private Long mealId;

    @Column(name = "option_index", nullable = false)
    private int optionIndex;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(length = 500)
    private String description;

    /** JSON MealRecipe (nguyên liệu, định lượng, bước nấu, mẹo). */
    @Column(name = "recipe_json", nullable = false, columnDefinition = "LONGTEXT")
    private String recipeJson;

    @Column(name = "calories_kcal", precision = 8, scale = 2)
    private BigDecimal caloriesKcal;

    @Column(name = "protein_g", precision = 8, scale = 2)
    private BigDecimal proteinG;

    @Column(name = "carbohydrates_g", precision = 8, scale = 2)
    private BigDecimal carbohydratesG;

    @Column(name = "fat_g", precision = 8, scale = 2)
    private BigDecimal fatG;

    @Column(name = "source_title", length = 255)
    private String sourceTitle;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
}
