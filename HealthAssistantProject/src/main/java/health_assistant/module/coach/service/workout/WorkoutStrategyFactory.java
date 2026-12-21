package health_assistant.module.coach.service.workout;

import java.util.List;

/**
 * Tra chiến lược theo loại hoạt động của khung giờ. Môn có chiến lược riêng dùng chiến lược đó,
 * môn chưa có (kể cả môn Admin thêm mới) rơi về chiến lược chung – không bao giờ đổi môn.
 */
public final class WorkoutStrategyFactory {

    private static final List<WorkoutSportStrategy> REGISTRY = List.of(
            new StrengthWorkoutStrategy("GYM", "Gym/kháng lực"),
            new StrengthWorkoutStrategy("STRENGTH", "Tập sức mạnh"),
            new StrengthWorkoutStrategy("MOBILITY", "Mobility/yoga"),
            new DistanceWorkoutStrategy("RUNNING", "Chạy bộ"),
            new DistanceWorkoutStrategy("WALKING", "Đi bộ"),
            new DistanceWorkoutStrategy("SWIMMING", "Bơi lội"),
            new DistanceWorkoutStrategy("CYCLING", "Đạp xe"),
            new DistanceWorkoutStrategy("BIKING", "Đạp xe"),
            new DistanceWorkoutStrategy("JUMP_ROPE", "Nhảy dây")
    );

    private WorkoutStrategyFactory() {
    }

    /** Chiến lược cho loại hoạt động; môn lạ/chưa có chiến lược dùng chiến lược chung. */
    public static WorkoutSportStrategy of(String activityType) {
        String type = WorkoutMetrics.normalizeType(activityType);
        for (WorkoutSportStrategy strategy : REGISTRY) {
            if (strategy.code().equals(type)) return strategy;
        }
        return new GenericWorkoutStrategy(type);
    }

    /** Các chiến lược đang có (để test và kiểm tra phủ môn). */
    public static List<WorkoutSportStrategy> registered() {
        return REGISTRY;
    }
}
