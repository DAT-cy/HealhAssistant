package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail.ExerciseDetail;

import java.util.List;
import java.util.Locale;

/**
 * Môn tự nhập / môn mới chưa có chiến lược riêng: tự xác định thông số phù hợp nhất
 * (số hiệp/vòng, số lần, cự ly, thời lượng, nghỉ) từ chính dữ liệu AI trả về và khung giờ.
 */
public class GenericWorkoutStrategy extends BaseWorkoutStrategy {

    private final String code;

    /** Mã môn của khung giờ (có thể là môn tự nhập) – giữ đúng để không đổi môn. */
    public GenericWorkoutStrategy(String code) {
        this.code = code;
    }

    @Override
    public String code() {
        return code;
    }

    @Override
    public boolean handles(String activityType) {
        return true;
    }

    @Override
    protected WorkoutTimeAllocation baseAllocation() {
        return new WorkoutTimeAllocation(15, 65, 8, 12);
    }

    @Override
    public String parameterGuide() {
        return "- Môn tự nhập/môn khác: tự xác định tập thông số phù hợp nhất (sets số hiệp/vòng, reps số lần hoặc thời gian mỗi hiệp, "
                + "restSeconds nghỉ giữa hiệp, distanceKm/steps nếu có cự ly, rounds số vòng, durationMinutes, intensity, restType) "
                + "và diễn đạt rõ trong các trường có sẵn; không để trống thông số chỉ vì môn chưa có trong danh mục.";
    }

    @Override
    protected ExerciseDetail fillSportMetrics(ExerciseDetail item, int mainMinutes, String intensity) {
        int minutes = item.durationMinutes() != null && item.durationMinutes() > 0 ? item.durationMinutes() : mainMinutes;
        int restSeconds = WorkoutMetrics.parseRestSeconds(item.restSeconds());
        if (restSeconds <= 0) {
            restSeconds = "Cao".equals(intensity) ? 90 : "Nhẹ".equals(intensity) ? 30 : 60;
        }
        String reps = item.reps() == null || item.reps().isBlank() ? "liên tục" : item.reps();
        return new ExerciseDetail(item.name(), Math.max(1, item.sets()), reps, restSeconds + " giây", item.note(),
                item.distanceKm(), item.steps(), minutes, item.paceMinPerKm(), item.speedKmh(), item.rounds(),
                intensity, item.restType() == null ? ExerciseDetail.FULL_REST : item.restType(),
                item.distancePerRoundKm(), item.restBetweenRoundsSeconds());
    }

    @Override
    public String toString() {
        return String.format(Locale.ROOT, "Generic (%s)", code);
    }
}
