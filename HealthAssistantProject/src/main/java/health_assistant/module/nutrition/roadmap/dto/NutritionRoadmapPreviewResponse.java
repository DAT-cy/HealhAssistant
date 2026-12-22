package health_assistant.module.nutrition.roadmap.dto;

import java.time.LocalDate;
import java.util.List;

/** Bản xem trước AI: chỉ là đề xuất, chưa lưu lộ trình chính thức và chưa ghi nhận món đã ăn. */
public record NutritionRoadmapPreviewResponse(String name, String type, String goal, LocalDate startDate,
                                              LocalDate endDate, int durationDays, String overview,
                                              List<String> focusPoints, List<SourceReference> sources,
                                              List<DayPreview> days, String limitationNote, String modelVersion) {
    public record DayPreview(int dayIndex, LocalDate date, String focus, List<MealPreview> meals, String weeklyFocus) {}

    public record MealPreview(String mealType, List<OptionPreview> options) {}

    public record OptionPreview(String name, String description, MealRecipeView recipe,
                                Double caloriesKcal, Double proteinG, Double carbohydratesG, Double fatG,
                                String sourceTitle) {}

    public record MealRecipeView(boolean available, String dishName, Integer servings, Integer prepMinutes,
                                 Integer cookMinutes, String cookingMethod, List<Ingredient> ingredients,
                                 List<String> steps, List<String> healthyTips, boolean aiGenerated) {
        public record Ingredient(String name, String amount, String note) {}
    }

    public record SourceReference(Long documentId, String title, String sourceOrganization, String sourceUrl) {}
}
