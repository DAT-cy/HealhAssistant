package health_assistant.module.nutrition.dto;

import java.util.List;

/**
 * Cách chế biến món được gợi ý: nguyên liệu kèm định lượng, các bước nấu và mẹo nấu lành mạnh.
 * {@code available=false} khi AI không đưa ra được công thức đáng tin cậy.
 */
public record MealRecipe(boolean available, String dishName, Integer servings, Integer prepMinutes,
                         Integer cookMinutes, String cookingMethod, List<Ingredient> ingredients,
                         List<String> steps, List<String> healthyTips, boolean aiGenerated) {
    public record Ingredient(String name, String amount, String note) {}

    public static MealRecipe unavailable() {
        return new MealRecipe(false, "", null, null, null, "", List.of(), List.of(), List.of(), false);
    }
}
