package health_assistant.module.doctor.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;

/**
 * Một tin nhắn trong hội thoại bổ sung thông tin giữa bác sĩ và người dùng của MỘT yêu cầu.
 * Mỗi yêu cầu có hội thoại riêng (lọc theo requestId), gửi realtime qua WebSocket thông báo.
 */
@Entity
@Table(name = "review_messages", indexes = @Index(name = "idx_review_messages_request", columnList = "request_id,created_at"))
@Getter @Setter @NoArgsConstructor
public class ReviewMessage {
    public static final String DOCTOR = "DOCTOR";
    public static final String USER = "USER";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "request_id", nullable = false) private Long requestId;
    /** DOCTOR hoặc USER. */
    @Column(name = "sender_role", nullable = false, length = 10) private String senderRole;
    @Column(name = "sender_user_id") private Long senderUserId;
    @Column(columnDefinition = "TEXT", nullable = false) private String content;
    @Column(name = "created_at", nullable = false) private Instant createdAt = Instant.now();

    public ReviewMessage(Long requestId, String senderRole, Long senderUserId, String content) {
        this.requestId = requestId;
        this.senderRole = senderRole;
        this.senderUserId = senderUserId;
        this.content = content;
    }
}
