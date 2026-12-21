package health_assistant.module.doctor.dto;

import health_assistant.module.doctor.entity.ReviewMessage;
import java.time.Instant;

/** Một tin nhắn trong hội thoại bổ sung thông tin của yêu cầu bác sĩ. */
public record ReviewMessageResponse(Long id, Long requestId, String senderRole, Long senderUserId, String content, Instant createdAt) {
    public static ReviewMessageResponse from(ReviewMessage message) {
        return new ReviewMessageResponse(message.getId(), message.getRequestId(), message.getSenderRole(),
                message.getSenderUserId(), message.getContent(), message.getCreatedAt());
    }
}
