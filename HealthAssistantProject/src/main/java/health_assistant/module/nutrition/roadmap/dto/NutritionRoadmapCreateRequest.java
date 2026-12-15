package health_assistant.module.nutrition.roadmap.dto;

/**
 * Tạo lộ trình từ phương án đã xem trước. Backend dùng lại đúng bản xem trước đã sinh
 * (không tin nội dung AI do client gửi lên) rồi lưu ở trạng thái DRAFT.
 */
public record NutritionRoadmapCreateRequest(NutritionRoadmapPreviewRequest plan) {
}
