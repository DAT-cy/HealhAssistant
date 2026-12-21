package health_assistant.module.notification.dto;

import health_assistant.module.notification.entity.AppNotification;

import java.time.Instant;

/** Một thông báo trả về cho app (danh sách chuông và sự kiện realtime). */
public record NotificationResponse(Long id, String type, String title, String message,
                                   String linkType, Long linkId, Instant readAt, Instant createdAt) {
    public static NotificationResponse from(AppNotification notification) {
        return new NotificationResponse(notification.getId(), notification.getType(), notification.getTitle(),
                notification.getMessage(), notification.getLinkType(), notification.getLinkId(),
                notification.getReadAt(), notification.getCreatedAt());
    }
}
