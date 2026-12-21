package health_assistant.module.doctor.service;

import health_assistant.module.doctor.dto.ReviewMessageResponse;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.entity.ReviewMessage;
import health_assistant.module.doctor.repository.ReviewMessageRepository;
import health_assistant.module.notification.service.NotificationService;
import health_assistant.module.notification.socket.NotificationSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

/**
 * Hội thoại bổ sung thông tin của MỘT yêu cầu: lưu tin nhắn rồi đẩy realtime qua kênh WebSocket thông báo
 * cho đúng bác sĩ phụ trách và người dùng của yêu cầu đó (không lẫn sang yêu cầu khác).
 * Mỗi tin nhắn cũng tạo một thông báo trong chuông cho NGƯỜI NHẬN (không phải người gửi) để mở app sau
 * vẫn thấy nội dung trao đổi, không chỉ có dấu đỏ realtime.
 */
@Service
@RequiredArgsConstructor
public class ReviewChatService {
    private final ReviewMessageRepository messageRepository;
    private final NotificationSocketHandler socketHandler;
    private final NotificationService notificationService;

    @Transactional
    public ReviewMessage post(DoctorReviewRequest request, String senderRole, Long senderUserId, String content) {
        String text = content.trim();
        ReviewMessage saved = messageRepository.save(new ReviewMessage(request.getId(), senderRole, senderUserId, text));
        Object payload = Map.of(
                "event", "review_message",
                "requestId", request.getId(),
                "message", ReviewMessageResponse.from(saved));
        socketHandler.send(request.getUserId(), payload);
        if (request.getAssignedDoctorId() != null) socketHandler.send(request.getAssignedDoctorId(), payload);
        notifyRecipient(request, senderRole, text);
        return saved;
    }

    /**
     * Thông báo cho phía còn lại: bác sĩ nhắn → người dùng nhận; người dùng trả lời → bác sĩ phụ trách nhận.
     * Nội dung cắt ngắn để vừa chuông, bấm vào mở đúng yêu cầu.
     */
    private void notifyRecipient(DoctorReviewRequest request, String senderRole, String text) {
        String preview = text.length() > 160 ? text.substring(0, 157).trim() + "..." : text;
        if (ReviewMessage.DOCTOR.equals(senderRole)) {
            notificationService.notify(request.getUserId(), NotificationService.DOCTOR_MESSAGE,
                    "Bác sĩ đã nhắn về yêu cầu #" + request.getId(),
                    preview,
                    NotificationService.LINK_DOCTOR_REQUEST, request.getId());
        } else if (request.getAssignedDoctorId() != null) {
            notificationService.notify(request.getAssignedDoctorId(), NotificationService.USER_REPLY,
                    "Người dùng đã nhắn về yêu cầu #" + request.getId(),
                    preview,
                    NotificationService.LINK_DOCTOR_REQUEST, request.getId());
        }
    }
}
