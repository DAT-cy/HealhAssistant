package health_assistant.module.notification.service;

import health_assistant.module.notification.dto.NotificationResponse;
import health_assistant.module.notification.entity.AppNotification;
import health_assistant.module.notification.repository.AppNotificationRepository;
import health_assistant.module.notification.socket.NotificationSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Thông báo dùng chung cho người dùng và bác sĩ: lưu vào DB rồi đẩy ngay qua WebSocket
 * để chuông cập nhật realtime; mở lại app sau vẫn thấy đủ danh sách.
 */
@Service
@RequiredArgsConstructor
public class NotificationService {
    public static final String DOCTOR_DECISION = "DOCTOR_DECISION";
    public static final String DOCTOR_ASSIGNED = "DOCTOR_ASSIGNED";
    public static final String USER_REPLY = "USER_REPLY";
    /** Bác sĩ nhắn trong hội thoại của yêu cầu → người dùng nhận thông báo. */
    public static final String DOCTOR_MESSAGE = "DOCTOR_MESSAGE";
    public static final String ROADMAP_READY = "ROADMAP_READY";
    /** Tiến trình vòng AI điều chỉnh theo góp ý bác sĩ (đang sửa / sửa xong / lỗi). */
    public static final String REVISION_UPDATE = "REVISION_UPDATE";
    public static final String LINK_DOCTOR_REQUEST = "DOCTOR_REQUEST";
    public static final String LINK_ROADMAP = "ROADMAP";

    private final AppNotificationRepository repository;
    private final NotificationSocketHandler socketHandler;

    /** Tạo thông báo cho một tài khoản và đẩy realtime (nếu đang kết nối). */
    @Transactional
    public AppNotification notify(Long userId, String type, String title, String message, String linkType, Long linkId) {
        if (userId == null) return null;
        AppNotification notification = new AppNotification();
        notification.setUserId(userId);
        notification.setType(type);
        notification.setTitle(truncate(title, 200));
        notification.setMessage(truncate(message, 1000));
        notification.setLinkType(linkType);
        notification.setLinkId(linkId);
        notification.setCreatedAt(Instant.now());
        AppNotification saved = repository.save(notification);
        socketHandler.send(userId, Map.of(
                "event", "notification",
                "notification", NotificationResponse.from(saved),
                "unreadCount", repository.countByUserIdAndReadAtIsNull(userId)));
        return saved;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> list(Long userId) {
        return repository.findAllByUserIdOrderByCreatedAtDesc(userId).stream().map(NotificationResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return repository.countByUserIdAndReadAtIsNull(userId);
    }

    @Transactional
    public long markRead(Long userId, Long id) {
        repository.findByIdAndUserId(id, userId).ifPresent(notification -> {
            if (notification.getReadAt() == null) {
                notification.setReadAt(Instant.now());
                repository.save(notification);
            }
        });
        return repository.countByUserIdAndReadAtIsNull(userId);
    }

    @Transactional
    public long markAllRead(Long userId) {
        List<AppNotification> unread = repository.findAllByUserIdAndReadAtIsNull(userId);
        Instant now = Instant.now();
        unread.forEach(notification -> notification.setReadAt(now));
        repository.saveAll(unread);
        return 0;
    }

    private static String truncate(String value, int max) {
        if (value == null) return null;
        String text = value.trim();
        return text.length() > max ? text.substring(0, max - 3) + "..." : text;
    }
}
