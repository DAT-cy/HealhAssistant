package health_assistant.module.notification.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * Thông báo trong ứng dụng của một tài khoản (người dùng hoặc bác sĩ).
 * Lưu lại để mở danh sách sau này vẫn thấy, đồng thời được đẩy realtime qua WebSocket khi có mục mới.
 */
@Entity
@Table(name = "app_notifications", indexes = {
        @Index(name = "idx_notification_user_read_created", columnList = "user_id, read_at, created_at")
})
@Getter
@Setter
public class AppNotification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** Loại thông báo: DOCTOR_DECISION, DOCTOR_ASSIGNED, USER_REPLY, ROADMAP_READY… */
    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(length = 1000)
    private String message;

    /** Màn hình đích khi chạm vào: DOCTOR_REQUEST hoặc ROADMAP. */
    @Column(name = "link_type", length = 30)
    private String linkType;

    @Column(name = "link_id")
    private Long linkId;

    @Column(name = "read_at")
    private Instant readAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
