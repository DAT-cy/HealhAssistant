package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail.ExerciseDetail;

import java.util.Locale;

/**
 * Môn đo bằng cự ly (chạy, đi bộ, bơi, xe đạp, nhảy dây):
 * quãng đường phải khớp tốc độ × thời gian vận động, có số chặng và nghỉ giữa chặng.
 * Tốc độ mặc định theo môn chỉ dùng khi AI chưa trả số liệu.
 */
public class DistanceWorkoutStrategy extends BaseWorkoutStrategy {

    private final String code;
    private final String label;

    public DistanceWorkoutStrategy(String code, String label) {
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
        // Có cự ly liên tục: phần vận động chính chiếm tỷ lệ lớn, nghỉ giữa chặng ngắn.
        return new WorkoutTimeAllocation(12, 74, 6, 8);
    }

    @Override
    public String parameterGuide() {
        return switch (code) {
            case "RUNNING" -> "- Chạy bộ: distanceKm (quãng đường mục tiêu), paceMinPerKm (phút/km mục tiêu), speedKmh (tốc độ dự kiến), "
                    + "durationMinutes (thời gian chạy), rounds (số chặng), distancePerRoundKm (quãng đường mỗi chặng), "
                    + "restBetweenRoundsSeconds (đi bộ phục hồi giữa chặng), restType (ACTIVE_RECOVERY khi đi bộ phục hồi).";
            case "WALKING" -> "- Đi bộ: distanceKm (quãng đường mục tiêu), steps (số bước mục tiêu), speedKmh (tốc độ đi), "
                    + "durationMinutes (thời gian vận động), rounds (số vòng nếu chia), restBetweenRoundsSeconds (nghỉ nếu cần), paceMinPerKm.";
            case "SWIMMING" -> "- Bơi: distanceKm (tổng quãng đường), rounds (số lượt bơi), distancePerRoundKm (quãng đường mỗi lượt), "
                    + "reps ghi kiểu bơi (vd \"Bơi sải 50m\"), durationMinutes mỗi lượt, restSeconds (nghỉ giữa lượt), speedKmh.";
            case "CYCLING", "BIKING" -> "- Đạp xe: distanceKm (quãng đường mục tiêu), speedKmh (tốc độ trung bình dự kiến), rounds (số chặng), "
                    + "durationMinutes (thời gian mỗi chặng), intensity (cường độ), restBetweenRoundsSeconds (thời gian phục hồi).";
            default -> "- Nhảy dây: sets (số hiệp), reps (số lần hoặc thời gian mỗi hiệp), restSeconds (nghỉ giữa hiệp), steps (số lần nhảy), durationMinutes.";
        };
    }

    @Override
    protected ExerciseDetail fillSportMetrics(ExerciseDetail item, int mainMinutes, String intensity) {
        int minutes = item.durationMinutes() != null && item.durationMinutes() > 0 ? item.durationMinutes() : mainMinutes;
        double defaultSpeed = WorkoutMetrics.defaultSpeedKmh(code);
        Double speed = item.speedKmh() != null && item.speedKmh() > 0 ? item.speedKmh() : defaultSpeed;
        Double distance = item.distanceKm() != null && item.distanceKm() > 0 ? item.distanceKm()
                : speed > 0 ? Math.round(minutes / 60.0 * speed * 10) / 10.0 : null;
        // Quãng đường phải khớp tốc độ × thời gian: AI trả lệch nhiều thì lấy theo tốc độ (số liệu thực tế).
        if (distance != null && speed > 0) {
            double consistent = minutes / 60.0 * speed;
            if (Math.abs(distance - consistent) > Math.max(0.5, consistent * 0.35)) distance = Math.round(consistent * 10) / 10.0;
            else speed = WorkoutMetrics.speedFromDistance(distance, minutes);
        }
        Double pace = item.paceMinPerKm() != null && item.paceMinPerKm() > 0 ? item.paceMinPerKm() : WorkoutMetrics.paceFromSpeed(speed);
        Integer steps = item.steps();
        if ((steps == null || steps <= 0) && WorkoutMetrics.stepsPerMinute(code) > 0) steps = minutes * WorkoutMetrics.stepsPerMinute(code);
        Integer rounds = item.rounds() != null && item.rounds() > 0 ? item.rounds() : Math.max(1, Math.min(10, minutes / 10));
        Double perRound = distance != null && rounds > 1 ? Math.round(distance / rounds * 100) / 100.0 : null;
        Integer restBetween = item.restBetweenRoundsSeconds();
        if (restBetween == null) {
            restBetween = rounds <= 1 ? 0 : switch (intensity) {
                case "Cao" -> 90;
                case "Nhẹ" -> 30;
                default -> 60;
            };
        }
        String restType = item.restType() != null ? item.restType()
                : restBetween > 0 ? ExerciseDetail.ACTIVE_RECOVERY : ExerciseDetail.FULL_REST;
        // Số phút ghi trong reps phải khớp thời lượng thật của bài (không để "30 phút" cho bài 20 phút).
        String reps = item.reps() == null ? "" : item.reps();
        if (reps.isBlank()) reps = minutes + " phút";
        else if (reps.matches(".*\\d+\\s*phút.*")) reps = reps.replaceAll("\\d+\\s*phút", minutes + " phút");
        return new ExerciseDetail(item.name(), item.sets(), reps, item.restSeconds(), item.note(),
                distance, steps, minutes, pace, speed, rounds, intensity, restType, perRound, restBetween);
    }

    @Override
    public String toString() {
        return String.format(Locale.ROOT, "%s (%s)", label, code);
    }
}
