package health_assistant.module.nutrition.roadmap.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Chi tiết một ngày: 3 bữa, món đã chọn, trạng thái từng bữa (UC-NR-06). overrodeDay = người dùng đã chủ động bỏ qua cả ngày. */
public record NutritionRoadmapDayResponse(Long id, Long roadmapId, String roadmapStatus, int dayIndex, LocalDate date,
                                          String status, String focus, String weeklyFocus, boolean editable,
                                          boolean overrodeDay, List<MealView> meals) {
    public record MealView(Long id, String mealType, String mealTime, String status, Long selectedOptionId,
                           String selectedName, String completedAt, String skippedReason,
                           List<OptionView> options) {}

    public record OptionView(Long id, int optionIndex, String name, String description,
                             MealRecipeView recipe, BigDecimal caloriesKcal, BigDecimal proteinG,
                             BigDecimal carbohydratesG, BigDecimal fatG, String sourceTitle) {}

    public record MealRecipeView(boolean available, String dishName, Integer servings, Integer prepMinutes,
                                 Integer cookMinutes, String cookingMethod, List<IngredientView> ingredients,
                                 List<String> steps, List<String> healthyTips, boolean aiGenerated) {}

    public record IngredientView(String name, String amount, String note) {}
}
