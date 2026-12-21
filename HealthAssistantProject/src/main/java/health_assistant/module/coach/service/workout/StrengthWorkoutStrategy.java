package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail.ExerciseDetail;

import java.util.Locale;

/**
 * Môn sức mạnh/hiệp lặp (gym, kháng lực, calisthenics, yoga...): mỗi bài là các hiệp × số lần,
 * nghỉ giữa hiệp phụ thuộc cường độ (bài nặng nghỉ lâu hơn), không dùng chung một mức nghỉ.
 */
public class StrengthWorkoutStrategy extends BaseWorkoutStrategy {

    private final String code;
    private final String label;

    public StrengthWorkoutStrategy(String code, String label) {
        this.code = code;
        this.label = label;
    }

    @Override
    public String code() {
        return code;
    }

    @Override
    public boolean handles(String activityType) {
        return code.equals(WorkoutMetrics.normalizeType(activityType));
    }

    @Override
    protected WorkoutTimeAllocation baseAllocation() {
        // Gym khối lượng lớn, nghỉ giữa hiệp chiếm phần đáng kể → khởi động/thả lỏng vừa phải.
        return new WorkoutTimeAllocation(14, 66, 8, 12);
    }

    @Override
    public String parameterGuide() {
        return "- " + label + ": mỗi bài ghi tên bài + nhóm cơ (trong note), sets (số hiệp), reps (số lần, vd \"10 lần\" hoặc thời gian giữ \"40 giây\"), "
                + "restSeconds (nghỉ giữa hiệp – bài nặng 90–180 giây, bài nhẹ/trung bình 45–90 giây, KHÔNG dùng một mức chung), "
                + "durationMinutes (cả bài gồm hiệp và nghỉ), intensity (Nhẹ/Trung bình/Cao), restType (ACTIVE_RECOVERY nếu đi bộ nhẹ/thở sâu giữa hiệp, FULL_REST nếu ngồi nghỉ), "
                + "note ghi mức tạ/mức kháng lực gợi ý nếu có dữ liệu và thời gian chuyển bài.";
    }

    @Override
    protected ExerciseDetail fillSportMetrics(ExerciseDetail item, int mainMinutes, String intensity) {
        int restSeconds = WorkoutMetrics.parseRestSeconds(item.restSeconds());
        // Chưa có nghỉ → suy theo cường độ: nặng nghỉ dài hơn để hồi phục, nhẹ nghỉ ngắn.
        if (restSeconds <= 0) {
            restSeconds = switch (intensity) {
                case "Cao" -> 120;
                case "Nhẹ" -> 45;
                default -> 75;
            };
        }
        int sets = Math.max(1, item.sets());
        // Thời gian một hiệp không vượt phần còn lại sau khi trừ nghỉ (nghỉ đã nằm trong durationMinutes).
        int restTotal = Math.max(0, sets - 1) * restSeconds;
        int workMinutes = Math.max(1, item.durationMinutes() == null ? mainMinutes : item.durationMinutes());
        int perSetMinutes = Math.max(1, (workMinutes - restTotal / 60) / sets);
        String reps = item.reps() == null || item.reps().isBlank() ? perSetMinutes + " phút" : item.reps();
        return new ExerciseDetail(item.name(), sets, reps, restSeconds + " giây", item.note(),
                item.distanceKm(), item.steps(), workMinutes, item.paceMinPerKm(), item.speedKmh(), item.rounds(),
                intensity, item.restType() == null ? ExerciseDetail.FULL_REST : item.restType(),
                item.distancePerRoundKm(), item.restBetweenRoundsSeconds());
    }

    @Override
    public String toString() {
        return String.format(Locale.ROOT, "%s (%s)", label, code);
    }
}
