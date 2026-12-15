package health_assistant.module.nutrition.roadmap.dto;

/** Câu hỏi gửi AI về một bữa hoặc một món đã chọn trong lộ trình. */
public record NutritionAskRequest(String question, Long selectedOptionId) {
}
