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

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Báo cáo đánh giá cuối kỳ của một lộ trình tập luyện: người dùng gửi ảnh cân nặng,
 * AI so sánh cân nặng ban đầu với cân nặng hiện tại và toàn bộ dữ liệu đã thu thập
 * (buổi hoàn thành/bỏ qua, phút tập, quãng đường, bước chân, bữa ăn đã chọn).
 * Mỗi lộ trình chỉ có một báo cáo: đánh giá là bước kết thúc lộ trình.
 */
@Entity
@Table(name = "roadmap_evaluations", indexes = {
        @Index(name = "idx_roadmap_evaluation_roadmap", columnList = "roadmap_id", unique = true),
        @Index(name = "idx_roadmap_evaluation_user", columnList = "user_id,created_at")
})
@Getter
@Setter
public class RoadmapEvaluation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "roadmap_id", nullable = false)
    private Long roadmapId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** Cân nặng ghi nhận khi bắt đầu lộ trình (kg). */
    @Column(name = "baseline_weight_kg", precision = 5, scale = 2)
    private BigDecimal baselineWeightKg;

    /** Cân nặng người dùng gửi khi đánh giá (kg). */
    @Column(name = "final_weight_kg", nullable = false, precision = 5, scale = 2)
    private BigDecimal finalWeightKg;

    @Column(name = "weight_change_kg", precision = 5, scale = 2)
    private BigDecimal weightChangeKg;

    /** URL ảnh cân nặng (bắt buộc khi đánh giá). */
    @Column(name = "weight_photo_url", length = 1000)
    private String weightPhotoUrl;

    @Column(name = "completion_percent", nullable = false)
    private int completionPercent;

    /** Đánh giá trước khi hoàn thành 100% lộ trình. */
    @Column(name = "early", nullable = false)
    private boolean early;

    @Column(nullable = false)
    private int score;

    @Column(columnDefinition = "TEXT")
    private String summary;

    /** Toàn bộ phản hồi đánh giá (JSON) để màn hình đọc lại đủ các mục. */
    @Column(name = "evaluation_json", columnDefinition = "LONGTEXT")
    private String evaluationJson;

    @Column(name = "model_version", length = 40)
    private String modelVersion;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @jakarta.persistence.PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
