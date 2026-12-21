package health_assistant.module.posture.dto;

import java.util.List;

/**
 * Kết quả đánh giá tình trạng cơ thể từ ảnh do AI phân tích (không phải chẩn đoán y khoa).
 * Các số đo có thể null khi ảnh chưa đủ rõ để ước lượng.
 */
public record PostureImageAssessmentResponse(
        String view,
        boolean reliable,
        Double shoulderImbalanceDegrees,
        Double pelvicTiltDegrees,
        Double forwardHeadDegrees,
        String overallCondition,
        List<String> observedIssues,
        List<String> recommendations) {
}
