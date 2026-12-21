package health_assistant.module.coach.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import java.util.List;

public record GeminiRoadmapRequest(
        @NotBlank @Size(max = 120) String goal,
        @Min(1) @Max(12) int weeks,
        @Size(max = 500) String postureSummary,
        @Size(max = 500) String restrictions,
        @Size(max = 84) List<@NotNull @Valid RoadmapSlotRequest> schedule,
        @Size(max = 20) List<@NotBlank String> diseaseCodes,
        /** Mục tiêu của quá trình người dùng tự mô tả (bước 5 wizard). */
        @Size(max = 300) String objective,
        /** Chế độ dinh dưỡng áp dụng theo ngày (bước 4 wizard). */
        @Size(max = 500) String nutritionPlan,
        /** Các ngày áp dụng dinh dưỡng (yyyy-mm-dd) – để lộ trình có cả ngày ăn không tập. */
        @Size(max = 84) List<String> nutritionDates,
        /** Giờ 3 bữa của từng ngày ăn (người dùng chỉnh); rỗng thì dùng giờ mặc định. */
        @Size(max = 84) List<@Valid NutritionMealTime> nutritionMealTimes,
        /** "Tạo lộ trình tiếp theo": ghép phần lộ trình mới vào lộ trình đang có thay vì tạo lộ trình độc lập. */
        Long mergeIntoRoadmapId) {

    /** Bản đầy đủ chưa có chế độ ghép (luồng tạo lộ trình thường). */
    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions,
                                List<RoadmapSlotRequest> schedule, List<String> diseaseCodes,
                                String objective, String nutritionPlan, List<String> nutritionDates,
                                List<NutritionMealTime> nutritionMealTimes) {
        this(goal, weeks, postureSummary, restrictions, schedule, diseaseCodes, objective, nutritionPlan, nutritionDates, nutritionMealTimes, null);
    }

    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions,
                                List<RoadmapSlotRequest> schedule, List<String> diseaseCodes,
                                String objective, String nutritionPlan, List<String> nutritionDates) {
        this(goal, weeks, postureSummary, restrictions, schedule, diseaseCodes, objective, nutritionPlan, nutritionDates, List.of());
    }

    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions,
                                List<RoadmapSlotRequest> schedule, List<String> diseaseCodes,
                                String objective, String nutritionPlan) {
        this(goal, weeks, postureSummary, restrictions, schedule, diseaseCodes, objective, nutritionPlan, List.of(), List.of());
    }

    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions) {
        this(goal, weeks, postureSummary, restrictions, List.of(), List.of(), null, null);
    }

    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions, List<RoadmapSlotRequest> schedule) {
        this(goal, weeks, postureSummary, restrictions, schedule, List.of(), null, null);
    }

    public GeminiRoadmapRequest(String goal, int weeks, String postureSummary, String restrictions, List<RoadmapSlotRequest> schedule, List<String> diseaseCodes) {
        this(goal, weeks, postureSummary, restrictions, schedule, diseaseCodes, null, null);
    }
}
