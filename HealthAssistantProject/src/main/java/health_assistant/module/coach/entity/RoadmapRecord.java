package health_assistant.module.coach.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Entity
@Table(name = "roadmaps")
@Getter
@Setter
public class RoadmapRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(nullable = false, length = 160)
    private String title;
    @Column(columnDefinition = "TEXT")
    private String overview;
    @Column(name = "weekly_plan", columnDefinition = "MEDIUMTEXT")
    private String weeklyPlan;
    @Column(name = "safety_notes", columnDefinition = "TEXT")
    private String safetyNotes;
    @Column(name = "full_text", columnDefinition = "LONGTEXT")
    private String fullText;
    @Column(nullable = false, length = 30)
    private String source;
    @Column(length = 20)
    private String status = "ACTIVE";
    @Column(name = "start_date")
    private java.time.LocalDate startDate;
    @Column(name = "duration_weeks")
    private Integer durationWeeks;
    @Column(name = "version_number")
    private Integer versionNumber;
    @Column(name = "previous_roadmap_id")
    private Long previousRoadmapId;
    @Column(name = "change_reason", length = 500)
    private String changeReason;
    @Column(name = "prompt_version", length = 40)
    private String promptVersion;
    @Column(name = "schema_version", length = 40)
    private String schemaVersion;
    /** Lịch tập chi tiết từng buổi người dùng đã xác nhận (JSON List<RoadmapDayDetail>). */
    @Column(name = "day_details_json", columnDefinition = "LONGTEXT")
    private String dayDetailsJson;

    /** Đánh giá tình trạng cơ thể (từ bước quét tư thế) để AI dùng lại ở các lần đánh giá sau. */
    @Lob
    @Column(name = "posture_summary", columnDefinition = "TEXT")
    private String postureSummary;

    /** Tóm tắt chế độ dinh dưỡng người dùng đã áp dụng khi tạo lộ trình (vd "Giảm cân vào Thứ 2 20/11"). */
    @Column(name = "nutrition_plan", length = 500)
    private String nutritionPlan;

    /** Các ngày áp dụng dinh dưỡng (JSON List<String> yyyy-mm-dd) để màn lộ trình hiển thị bữa ăn đúng ngày. */
    @Column(name = "nutrition_dates_json", columnDefinition = "TEXT")
    private String nutritionDatesJson;

    /** Giờ 3 bữa của từng ngày ăn (JSON List<NutritionMealTime>) để hiển thị đúng giờ người dùng đã chọn. */
    @Column(name = "nutrition_meal_times_json", columnDefinition = "TEXT")
    private String nutritionMealTimesJson;

    /** Món người dùng đã chọn cho từng bữa sau khi lộ trình được duyệt (JSON List<MealSelection> date+meal+name). */
    @Column(name = "meal_selections_json", columnDefinition = "LONGTEXT")
    private String mealSelectionsJson;

    /**
     * Ngày cuối của phần lộ trình CŨ trước lần ghép gần nhất.
     * Ngày sau mốc này là phần lộ trình MỚI (vẽ khác màu để phân biệt trên lịch).
     */
    @Column(name = "merged_from_date")
    private java.time.LocalDate mergedFromDate;

    @Column(nullable = false)
    private Instant createdAt;
}
