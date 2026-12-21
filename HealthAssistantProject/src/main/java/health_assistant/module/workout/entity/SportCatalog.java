package health_assistant.module.workout.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Danh mục bộ môn/hoạt động thể thao do Admin quản lý.
 *
 * <p>App lấy danh sách này ở bước 5 khi tạo lộ trình; tài liệu tri thức có thể gắn với một bộ môn
 * (hoặc {@code ALL} = áp dụng cho mọi bộ môn) để AI dùng đúng tài liệu cho từng môn.
 */
@Entity
@Table(name = "sport_catalog",
        uniqueConstraints = @UniqueConstraint(name = "uk_sport_catalog_code", columnNames = "code"),
        indexes = @Index(name = "idx_sport_catalog_active", columnList = "is_active,sort_order"))
@Getter
@Setter
public class SportCatalog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String code;

    @Column(nullable = false, length = 120)
    private String name;

    /** Giá trị gửi lên {@code RoadmapSlotRequest.activityType}: RUNNING|GYM|WALKING|STRENGTH|MOBILITY|OTHER. */
    @Column(name = "activity_type", nullable = false, length = 20)
    private String activityType;

    /** Từ khoá nhận diện bộ môn trong tên hoạt động, phân tách dấu phẩy (không dấu, chữ thường). */
    @Column(length = 500)
    private String keywords;

    /** Tên icon Ionicons hiển thị ở app. */
    @Column(length = 60)
    private String icon;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
