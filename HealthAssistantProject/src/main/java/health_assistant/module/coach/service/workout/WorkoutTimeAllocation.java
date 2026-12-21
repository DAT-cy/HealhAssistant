package health_assistant.module.coach.service.workout;

/**
 * Tỷ lệ % thời gian của một buổi tập: khởi động – vận động chính – nghỉ/phục hồi – thả lỏng.
 * Tổng luôn là 100%; thời lượng thực tế tính từ tỷ lệ theo khung giờ, không hard-code số phút.
 */
public record WorkoutTimeAllocation(double warmupPercent, double mainPercent, double recoveryPercent, double cooldownPercent) {

    public WorkoutTimeAllocation {
        if (warmupPercent < 0 || mainPercent < 0 || recoveryPercent < 0 || cooldownPercent < 0) {
            throw new IllegalArgumentException("Tỷ lệ thời gian không được âm");
        }
    }

    public double totalPercent() {
        return warmupPercent + mainPercent + recoveryPercent + cooldownPercent;
    }

    /** Số phút tương ứng một tỷ lệ trong khung giờ (làm tròn, tối thiểu 0). */
    public int minutesOf(double percent, int slotMinutes) {
        if (slotMinutes <= 0 || percent <= 0) return 0;
        return Math.max(0, (int) Math.round(slotMinutes * percent / 100.0));
    }

    /** Điều chỉnh tỷ lệ (vd. tăng khởi động khi cường độ cao), sau đó chuẩn hoá lại về đúng 100%. */
    public WorkoutTimeAllocation adjusted(double warmupDelta, double recoveryDelta, double cooldownDelta) {
        double warmup = clamp(warmupPercent + warmupDelta, 5, 30);
        double recovery = clamp(recoveryPercent + recoveryDelta, 0, 30);
        double cooldown = clamp(cooldownPercent + cooldownDelta, 5, 20);
        double main = clamp(100 - warmup - recovery - cooldown, 30, 85);
        return new WorkoutTimeAllocation(warmup, main, recovery, cooldown);
    }

    public String describe() {
        return String.format(java.util.Locale.ROOT,
                "khởi động %.0f%% – vận động chính %.0f%% – nghỉ/phục hồi %.0f%% – thả lỏng %.0f%%",
                warmupPercent, mainPercent, recoveryPercent, cooldownPercent);
    }

    private static double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }
}
