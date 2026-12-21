package health_assistant.module.coach.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "roadmap_previews")
@Getter
@Setter
public class RoadmapPreview {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "profile_updated_at", nullable = false)
    private Instant profileUpdatedAt;

    @Lob
    @Column(name = "options_json", nullable = false, columnDefinition = "LONGTEXT")
    private String optionsJson;

    @Lob
    @Column(name = "schedule_json", columnDefinition = "LONGTEXT")
    private String scheduleJson;

    /** Lịch tập chi tiết AI sinh cho từng ngày đã đăng ký (JSON List<RoadmapDayDetail>). */
    @Lob
    @Column(name = "day_details_json", columnDefinition = "LONGTEXT")
    private String dayDetailsJson;

    /** Phương án (0-2) mà dayDetailsJson được sinh cho; đổi phương án là phải sinh lại. */
    @Column(name = "day_details_option_index")
    private Integer dayDetailsOptionIndex;

    /** Đánh giá tình trạng cơ thể (từ bước quét tư thế) dùng làm ngữ cảnh cho AI. */
    @Lob
    @Column(name = "posture_summary", columnDefinition = "TEXT")
    private String postureSummary;

    /** Chế độ dinh dưỡng đã chọn ở bước 4 (text đã tóm tắt) để dùng lại khi kích hoạt. */
    @Column(name = "nutrition_plan", length = 500)
    private String nutritionPlan;

    /** Các ngày áp dụng dinh dưỡng (JSON List<String> yyyy-mm-dd). */
    @Column(name = "nutrition_dates_json", columnDefinition = "TEXT")
    private String nutritionDatesJson;

    /** Giờ 3 bữa của từng ngày ăn (JSON List<NutritionMealTime>). */
    @Column(name = "nutrition_meal_times_json", columnDefinition = "TEXT")
    private String nutritionMealTimesJson;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "consumed_at")
    private Instant consumedAt;

    /** Yêu cầu bác sĩ đã duyệt mà bản xem trước này lấy phương án từ đó (null nếu AI tự tạo). */
    @Column(name = "review_request_id")
    private Long reviewRequestId;
}
