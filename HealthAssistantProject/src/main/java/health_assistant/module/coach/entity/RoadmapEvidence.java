package health_assistant.module.coach.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * Bằng chứng người dùng gửi để AI xác minh hoàn thành buổi chạy bộ/đi bộ (ảnh kết quả từ ứng dụng ngoài).
 * Mỗi lần gửi là một dòng riêng – giữ toàn bộ lịch sử, không ghi đè lần trước, để người dùng xem lại
 * và biết AI đã đọc được gì, thiếu chỉ số nào.
 */
@Entity
@Table(name = "roadmap_evidences", indexes = {
        @Index(name = "idx_roadmap_evidence_slot", columnList = "slot_id,created_at"),
        @Index(name = "idx_roadmap_evidence_user", columnList = "user_id,created_at")
})
@Getter
@Setter
public class RoadmapEvidence {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "slot_id", nullable = false)
    private Long slotId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** Ảnh đầu tiên (để hiển thị nhanh trong lịch sử). */
    @Column(name = "image_url", length = 500)
    private String imageUrl;

    /** Toàn bộ ảnh đã gửi trong lần này (JSON mảng URL). */
    @Column(name = "image_urls_json", columnDefinition = "TEXT")
    private String imageUrlsJson;

    /** Câu trả lời thô của AI (JSON) để tra cứu khi cần. */
    @Column(name = "ai_raw_json", columnDefinition = "TEXT")
    private String aiRawJson;

    /** Chỉ số AI trích xuất từ ảnh, đã tổng hợp nhiều ảnh (JSON). */
    @Column(name = "extracted_metrics_json", columnDefinition = "TEXT")
    private String extractedMetricsJson;

    /** MET (đạt mục tiêu), NOT_MET (chưa đạt) hoặc UNREADABLE (không đọc được ảnh). */
    @Column(nullable = false, length = 16)
    private String outcome;

    @Column(name = "ai_message", length = 600)
    private String aiMessage;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @jakarta.persistence.PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
