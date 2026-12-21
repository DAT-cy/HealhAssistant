package health_assistant.module.coach.service;

import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import org.springframework.stereotype.Component;

import java.util.Locale;

/**
 * Quy tắc xác nhận hoàn thành theo từng loại hoạt động:
 * - Chạy bộ/đi bộ (AI_IMAGE_VERIFICATION) chỉ hoàn thành khi ảnh kết quả đã được AI phân tích và backend
 *   đối chiếu đạt mục tiêu gốc (verificationStatus = VERIFIED).
 * - Các hoạt động còn lại (USER_CONFIRMATION) do người dùng tự xác nhận.
 * Dùng chung cho luồng cập nhật trạng thái buổi và luồng xác minh ảnh để không lệch quy tắc.
 */
@Component
public class RoadmapSlotGuard {

    public static final String VERIFIED = "VERIFIED";

    /** Chạy bộ/đi bộ: bắt buộc xác minh ảnh – loại hoạt động là chuẩn, phương thức chỉ bổ sung cho loại khác. */
    public boolean requiresImageVerification(RoadmapPlanSlot slot) {
        if (slot == null) return false;
        String type = slot.getActivityType() == null ? "" : slot.getActivityType().toUpperCase(Locale.ROOT);
        if (RoadmapDayDetail.requiresImageVerification(type)) return true;
        return RoadmapDayDetail.AI_IMAGE_VERIFICATION.equals(slot.getCompletionMethod());
    }

    public boolean isVerified(RoadmapPlanSlot slot) {
        return slot != null && VERIFIED.equals(slot.getVerificationStatus());
    }
}
