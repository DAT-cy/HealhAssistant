package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tiện ích dùng chung cho các chiến lược môn: đọc thời lượng bài, chuẩn hoá tên pha,
 * ước lượng quãng đường/bước mặc định và tạo bản sao bài tập với thông số mới.
 * Không chứa bảng lịch tập theo phút – mọi thời lượng đều suy từ dữ liệu của buổi.
 */
public final class WorkoutMetrics {

    public static final String WARMUP_NAME = "Khởi động làm nóng khớp";
    public static final String RECOVERY_NAME = "Nghỉ chủ động / phục hồi nhẹ";
    public static final String COOLDOWN_NAME = "Giãn cơ thư giãn";

    private static final Pattern SECONDS = Pattern.compile("(\\d+)\\s*giây");
    private static final Pattern MINUTES = Pattern.compile("(\\d+)\\s*phút");
    private static final Set<String> DISTANCE_SPORTS = Set.of("RUNNING", "WALKING", "SWIMMING", "CYCLING", "BIKING", "JUMP_ROPE");

    private WorkoutMetrics() {
    }

    /** Chuẩn hoá loại hoạt động (chữ hoa, bỏ khoảng trắng) để so khớp các nhóm môn. */
    public static String normalizeType(String type) {
        return type == null ? "" : type.trim().toUpperCase(Locale.ROOT);
    }

    /** Các môn đo bằng cự ly/bước: chạy, đi bộ, bơi, xe đạp, nhảy dây (kể cả môn Admin thêm mới). */
    public static boolean isDistanceSport(String type) {
        return DISTANCE_SPORTS.contains(normalizeType(type));
    }

    public static boolean isWarmup(String name) {
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        return lower.contains("khởi động") || lower.contains("làm nóng") || lower.contains("warm");
    }

    public static boolean isRecovery(String name) {
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        return lower.contains("nghỉ") || lower.contains("phục hồi") || lower.contains("hồi phục") || lower.contains("recover");
    }

    public static boolean isCooldown(String name) {
        String lower = name == null ? "" : name.toLowerCase(Locale.ROOT);
        return lower.contains("giãn") || lower.contains("thư giãn") || lower.contains("cool");
    }

    /** Bài thuộc pha khởi động / nghỉ / thả lỏng (không phải phần vận động chính). */
    public static boolean isPhase(String name) {
        return isWarmup(name) || isRecovery(name) || isCooldown(name);
    }

    /** Tổng phút dự kiến của một buổi: ưu tiên durationMinutes của từng bài, thiếu thì ước từ hiệp × thời gian. */
    public static int plannedMinutes(List<RoadmapDayDetail.ExerciseDetail> exercises) {
        return exercises == null ? 0 : exercises.stream().mapToInt(WorkoutMetrics::minutesOfExercise).sum();
    }

    public static int minutesOfExercise(RoadmapDayDetail.ExerciseDetail item) {
        if (item.durationMinutes() != null && item.durationMinutes() > 0) return item.durationMinutes();
        String reps = item.reps() == null ? "" : item.reps();
        Matcher seconds = SECONDS.matcher(reps);
        if (seconds.find()) return Math.max(1, item.sets() * Integer.parseInt(seconds.group(1)) / 60);
        Matcher minutes = MINUTES.matcher(reps);
        if (minutes.find()) return Math.max(1, item.sets() * Integer.parseInt(minutes.group(1)));
        // "12 lần" không biết phút → ước 4 phút/hiệp.
        return Math.max(1, item.sets() * 4);
    }

    public static int parseRestSeconds(String value) {
        if (value == null) return 60;
        Matcher seconds = SECONDS.matcher(value);
        if (seconds.find()) return Integer.parseInt(seconds.group(1));
        Matcher minutes = MINUTES.matcher(value);
        if (minutes.find()) return Integer.parseInt(minutes.group(1)) * 60;
        return 60;
    }

    /** Tổng thời gian nghỉ giữa các hiệp của một bài (không tính nghỉ giữa chặng). */
    public static int restTotal(RoadmapDayDetail.ExerciseDetail item) {
        return Math.max(0, item.sets() - 1) * parseRestSeconds(item.restSeconds());
    }

    /** Cường độ buổi: tôn trọng nhãn AI đã gắn cho bài chính, thiếu thì suy từ phần nghỉ so với thời lượng. */
    public static String intensityOf(List<RoadmapDayDetail.ExerciseDetail> exercises) {
        if (exercises == null || exercises.isEmpty()) return "Trung bình";
        String declared = exercises.stream()
                .filter(item -> !isPhase(item.name()))
                .map(RoadmapDayDetail.ExerciseDetail::intensity)
                .filter(value -> value != null && !value.isBlank())
                .findFirst().orElse("");
        if (!declared.isBlank()) return declared;
        int total = plannedMinutes(exercises);
        int rest = exercises.stream().filter(item -> !isPhase(item.name())).mapToInt(WorkoutMetrics::restTotal).sum();
        double restRatio = total <= 0 ? 1 : rest / (total * 60.0);
        // Nghỉ càng ít so với buổi thì cường độ càng cao; ngược lại là nhẹ/phục hồi.
        return restRatio <= 0.12 ? "Cao" : restRatio <= 0.3 ? "Trung bình" : "Nhẹ";
    }

    /** Tốc độ mặc định (km/h) khi AI không trả km/tốc độ: chạy ~8, đi bộ ~5, bơi ~2, xe đạp ~18. */
    public static double defaultSpeedKmh(String type) {
        return switch (normalizeType(type)) {
            case "RUNNING" -> 8.0;
            case "WALKING" -> 5.0;
            case "SWIMMING" -> 2.0;
            case "CYCLING", "BIKING" -> 18.0;
            case "JUMP_ROPE" -> 10.0;
            default -> 0.0;
        };
    }

    /** Số bước mỗi phút khi AI không trả bước: đi bộ ~100, nhảy dây ~120. */
    public static int stepsPerMinute(String type) {
        return switch (normalizeType(type)) {
            case "WALKING" -> 100;
            case "JUMP_ROPE" -> 120;
            default -> 0;
        };
    }

    public static Double estimatedDistanceKm(String type, int minutes) {
        double kmPerHour = defaultSpeedKmh(type);
        return kmPerHour <= 0 ? null : Math.round(minutes / 60.0 * kmPerHour * 10) / 10.0;
    }

    public static Integer estimatedSteps(String type, int minutes) {
        int perMinute = stepsPerMinute(type);
        return perMinute <= 0 ? null : minutes * perMinute;
    }

    /** Pace (phút/km) từ tốc độ km/h. */
    public static Double paceFromSpeed(Double speedKmh) {
        if (speedKmh == null || speedKmh <= 0) return null;
        return Math.round(60.0 / speedKmh * 100) / 100.0;
    }

    /** Tốc độ (km/h) từ quãng đường và số phút vận động. */
    public static Double speedFromDistance(Double distanceKm, int minutes) {
        if (distanceKm == null || distanceKm <= 0 || minutes <= 0) return null;
        return Math.round(distanceKm / (minutes / 60.0) * 10) / 10.0;
    }

    /** Bản sao bài giữ nguyên mọi thông số, chỉ đổi số hiệp và thời lượng. */
    public static RoadmapDayDetail.ExerciseDetail withTiming(RoadmapDayDetail.ExerciseDetail item, int sets, int durationMinutes) {
        return new RoadmapDayDetail.ExerciseDetail(item.name(), sets, item.reps(), item.restSeconds(), item.note(),
                item.distanceKm(), item.steps(), durationMinutes, item.paceMinPerKm(), item.speedKmh(), item.rounds(),
                item.intensity(), item.restType(), item.distancePerRoundKm(), item.restBetweenRoundsSeconds());
    }

    /** Bản sao bài với bộ thông số vận động mới (quãng đường, bước, chặng, pace, tốc độ, nghỉ giữa chặng). */
    public static RoadmapDayDetail.ExerciseDetail withMetrics(RoadmapDayDetail.ExerciseDetail item,
                                                              Double distanceKm, Integer steps, int durationMinutes,
                                                              Double paceMinPerKm, Double speedKmh, Integer rounds,
                                                              Double distancePerRoundKm, Integer restBetweenRoundsSeconds) {
        return new RoadmapDayDetail.ExerciseDetail(item.name(), item.sets(), item.reps(), item.restSeconds(), item.note(),
                distanceKm, steps, durationMinutes, paceMinPerKm, speedKmh, rounds, item.intensity(), item.restType(),
                distancePerRoundKm, restBetweenRoundsSeconds);
    }
}
