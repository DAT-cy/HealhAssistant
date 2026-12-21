package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail.ExerciseDetail;

import java.util.ArrayList;
import java.util.List;

/**
 * Phần chung của mọi chiến lược môn:
 * 1) Chia khung giờ theo tỷ lệ % (khởi động – chính – nghỉ/phục hồi – thả lỏng) do từng môn quyết định.
 * 2) Không bỏ rỗng phần khởi động/thả lỏng: thiếu thì bổ sung, có thì nắn lại đúng thời lượng.
 * 3) Nắn phần vận động chính vừa đúng số phút còn lại, số hiệp không vượt thời lượng.
 * 4) Cho lớp con điền thông số chuyên môn (km, pace, tốc độ, chặng, kiểu bơi...).
 * Tổng thời gian sau chuẩn hoá luôn khớp khung giờ, thời gian nghỉ nằm trong thời lượng bài.
 */
public abstract class BaseWorkoutStrategy implements WorkoutSportStrategy {

    /** Tỷ lệ nền của môn (trước khi điều chỉnh theo thời lượng, cường độ). */
    protected abstract WorkoutTimeAllocation baseAllocation();

    /** Tên bài mặc định khi AI bỏ trống phần khởi động/giãn cơ. */
    protected String warmupName() {
        return WorkoutMetrics.WARMUP_NAME;
    }

    protected String cooldownName() {
        return WorkoutMetrics.COOLDOWN_NAME;
    }

    @Override
    public WorkoutTimeAllocation allocation(int slotMinutes, String intensity) {
        WorkoutTimeAllocation base = baseAllocation();
        // Buổi ngắn cần tỷ lệ khởi động cao hơn; buổi dài giữ khởi động ngắn tương đối.
        double warmupDelta = slotMinutes <= 20 ? 3 : slotMinutes >= 90 ? -3 : 0;
        double recoveryDelta = slotMinutes >= 90 ? 2 : 0;
        double cooldownDelta = 0;
        String level = intensity == null ? "" : intensity.trim();
        if (level.equalsIgnoreCase("Cao")) {
            warmupDelta += 2;
            recoveryDelta += 3;
            cooldownDelta += 1;
        } else if (level.equalsIgnoreCase("Nhẹ")) {
            warmupDelta -= 2;
            recoveryDelta -= 2;
        }
        return base.adjusted(warmupDelta, recoveryDelta, cooldownDelta);
    }

    @Override
    public List<ExerciseDetail> normalize(List<ExerciseDetail> exercises, int slotMinutes) {
        if (exercises == null || exercises.isEmpty() || slotMinutes <= 0) {
            return exercises == null ? List.of() : exercises;
        }
        String intensity = WorkoutMetrics.intensityOf(exercises);
        WorkoutTimeAllocation allocation = allocation(slotMinutes, intensity);
        int warmupMinutes = allocation.minutesOf(allocation.warmupPercent(), slotMinutes);
        int recoveryMinutes = allocation.minutesOf(allocation.recoveryPercent(), slotMinutes);
        int cooldownMinutes = allocation.minutesOf(allocation.cooldownPercent(), slotMinutes);
        int mainMinutes = Math.max(1, slotMinutes - warmupMinutes - recoveryMinutes - cooldownMinutes);

        List<ExerciseDetail> warmupItems = exercises.stream().filter(item -> WorkoutMetrics.isWarmup(item.name())).toList();
        List<ExerciseDetail> recoveryItems = exercises.stream().filter(item -> WorkoutMetrics.isRecovery(item.name())).toList();
        List<ExerciseDetail> cooldownItems = exercises.stream().filter(item -> WorkoutMetrics.isCooldown(item.name())).toList();
        List<ExerciseDetail> mainItems = exercises.stream().filter(item -> !WorkoutMetrics.isPhase(item.name())).toList();

        List<ExerciseDetail> result = new ArrayList<>();
        result.addAll(resizePhase(warmupItems, warmupMinutes,
                new ExerciseDetail(warmupName(), 1, warmupMinutes + " phút", "0 giây", "Khởi động khớp và tăng nhịp tim từ từ.", null, null, warmupMinutes)));
        result.addAll(scaleTo(mainItems, mainMinutes));
        result.addAll(resizePhase(recoveryItems, recoveryMinutes,
                new ExerciseDetail(WorkoutMetrics.RECOVERY_NAME, 1, recoveryMinutes + " phút", "0 giây",
                        "Đi bộ chậm, thở sâu hoặc giãn nhẹ để hạ nhịp tim.", null, null, recoveryMinutes)));
        result.addAll(resizePhase(cooldownItems, cooldownMinutes,
                new ExerciseDetail(cooldownName(), 1, cooldownMinutes + " phút", "30 giây", "Giữ mỗi tư thế 20–30 giây, thở đều.", null, null, cooldownMinutes)));

        List<ExerciseDetail> withMetrics = new ArrayList<>();
        for (ExerciseDetail item : result) {
            if (WorkoutMetrics.isPhase(item.name())) {
                // Pha khởi động/nghỉ/thả lỏng luôn là cường độ nhẹ, không mang nhãn cường độ của phần chính.
                withMetrics.add(copyWithIntensity(item, "Nhẹ"));
                continue;
            }
            ExerciseDetail normalized = fillSportMetrics(item, mainMinutes, intensity);
            withMetrics.add(normalized.intensity() == null || normalized.intensity().isBlank()
                    ? copyWithIntensity(normalized, intensity) : normalized);
        }
        return List.copyOf(withMetrics);
    }

    /** Lớp con điền thông số chuyên môn cho một bài vận động chính. Mặc định giữ nguyên. */
    protected ExerciseDetail fillSportMetrics(ExerciseDetail item, int mainMinutes, String intensity) {
        return item;
    }

    /**
     * Nắn các bài của một pha (khởi động/nghỉ/thả lỏng) cho tổng đúng số phút.
     * Thiếu bài → dùng bài mặc định; có nhiều bài → chia đều theo tỷ lệ hiện tại.
     */
    static List<ExerciseDetail> resizePhase(List<ExerciseDetail> items, int targetMinutes, ExerciseDetail fallback) {
        if (targetMinutes <= 0) return List.of();
        if (items.isEmpty()) return List.of(withTiming(fallback, 1, targetMinutes));
        return scaleTo(items, targetMinutes);
    }

    /**
     * Chia đúng targetMinutes cho các bài, giữ tỷ lệ thời lượng hiện có (bài dài vẫn dài hơn).
     * Không dùng mốc phút cố định – mọi con số suy từ dữ liệu bài và khung giờ.
     */
    static List<ExerciseDetail> scaleTo(List<ExerciseDetail> items, int targetMinutes) {
        if (items.isEmpty() || targetMinutes <= 0) return items;
        // Khung quá ngắn: giữ các bài đầu, mỗi bài tối thiểu 1 phút.
        List<ExerciseDetail> source = items.size() > targetMinutes ? items.subList(0, targetMinutes) : items;
        int current = WorkoutMetrics.plannedMinutes(source);
        List<ExerciseDetail> result = new ArrayList<>();
        int assigned = 0;
        for (int index = 0; index < source.size(); index++) {
            ExerciseDetail item = source.get(index);
            int minutes;
            if (index == source.size() - 1) {
                minutes = Math.max(1, targetMinutes - assigned);
            } else if (current <= 0) {
                minutes = Math.max(1, targetMinutes / source.size());
            } else {
                minutes = Math.max(1, (int) Math.round(WorkoutMetrics.minutesOfExercise(item) * (targetMinutes / (double) current)));
            }
            assigned += minutes;
            int sets = Math.max(1, Math.min(item.sets(), minutes));
            result.add(withTiming(item, sets, minutes));
        }
        return List.copyOf(result);
    }

    static ExerciseDetail withTiming(ExerciseDetail item, int sets, int durationMinutes) {
        return new ExerciseDetail(item.name(), sets, item.reps(), item.restSeconds(), item.note(),
                item.distanceKm(), item.steps(), durationMinutes, item.paceMinPerKm(), item.speedKmh(), item.rounds(),
                item.intensity(), item.restType(), item.distancePerRoundKm(), item.restBetweenRoundsSeconds());
    }

    static ExerciseDetail copyWithIntensity(ExerciseDetail item, String intensity) {
        return new ExerciseDetail(item.name(), item.sets(), item.reps(), item.restSeconds(), item.note(),
                item.distanceKm(), item.steps(), item.durationMinutes(), item.paceMinPerKm(), item.speedKmh(), item.rounds(),
                intensity, item.restType(), item.distancePerRoundKm(), item.restBetweenRoundsSeconds());
    }
}
