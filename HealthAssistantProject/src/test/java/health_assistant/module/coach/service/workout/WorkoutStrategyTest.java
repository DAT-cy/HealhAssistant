package health_assistant.module.coach.service.workout;

import health_assistant.module.coach.dto.RoadmapDayDetail.ExerciseDetail;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Chiến lược môn phải tạo buổi tập định lượng, khả thi: tổng thời gian khớp khung giờ,
 * nghỉ không cộng trùng, quãng đường khớp tốc độ × thời gian và có đủ khởi động/thả lỏng.
 */
class WorkoutStrategyTest {

    private static ExerciseDetail main(String name, int sets, String reps, String rest, int minutes) {
        return new ExerciseDetail(name, sets, reps, rest, "", null, null, minutes);
    }

    @ParameterizedTest
    @ValueSource(ints = {30, 45, 60, 90, 120})
    void everySportFillsTheWholeSlot(int slotMinutes) {
        for (String type : List.of("GYM", "RUNNING", "WALKING", "SWIMMING", "CYCLING", "YOGA_CUSTOM")) {
            List<ExerciseDetail> normalized = WorkoutStrategyFactory.of(type).normalize(
                    List.of(main("Bài chính", 3, "10 lần", "60 giây", 10)), slotMinutes);

            assertThat(WorkoutMetrics.plannedMinutes(normalized))
                    .as(type + " khung " + slotMinutes + " phút")
                    .isEqualTo(slotMinutes);
            assertThat(normalized.get(0).name()).contains("Khởi động");
            assertThat(normalized.get(normalized.size() - 1).name()).contains("Giãn cơ");
        }
    }

    @Test
    void allocationIsPercentBasedNotFixedMinutes() {
        WorkoutTimeAllocation shortSlot = WorkoutStrategyFactory.of("GYM").allocation(30, "Trung bình");
        WorkoutTimeAllocation longSlot = WorkoutStrategyFactory.of("GYM").allocation(120, "Trung bình");

        assertThat(shortSlot.totalPercent()).isEqualTo(100.0);
        assertThat(longSlot.totalPercent()).isEqualTo(100.0);
        // Cùng tỷ lệ nhưng thời lượng thực tế khác nhau theo khung giờ.
        assertThat(longSlot.minutesOf(longSlot.mainPercent(), 120))
                .isGreaterThan(shortSlot.minutesOf(shortSlot.mainPercent(), 30));
    }

    @Test
    void highIntensityGetsMoreWarmupAndRecovery() {
        WorkoutTimeAllocation light = WorkoutStrategyFactory.of("RUNNING").allocation(60, "Nhẹ");
        WorkoutTimeAllocation hard = WorkoutStrategyFactory.of("RUNNING").allocation(60, "Cao");

        assertThat(hard.warmupPercent()).isGreaterThanOrEqualTo(light.warmupPercent());
        assertThat(hard.recoveryPercent()).isGreaterThan(light.recoveryPercent());
    }

    @Test
    void distanceSportHasConsistentDistanceSpeedAndPace() {
        List<ExerciseDetail> normalized = WorkoutStrategyFactory.of("RUNNING").normalize(
                List.of(main("Chạy bộ", 1, "20 phút", "0 giây", 20)), 40);
        ExerciseDetail running = normalized.stream().filter(item -> item.distanceKm() != null).findFirst().orElseThrow();

        assertThat(running.speedKmh()).isNotNull().isGreaterThan(0);
        assertThat(running.paceMinPerKm()).isNotNull().isGreaterThan(0);
        double expectedKm = running.durationMinutes() / 60.0 * running.speedKmh();
        assertThat(running.distanceKm()).isCloseTo(expectedKm, org.assertj.core.data.Offset.offset(0.6));
        assertThat(running.rounds()).isNotNull().isGreaterThanOrEqualTo(1);
        assertThat(running.restType()).isNotBlank();
    }

    @Test
    void strengthRestDependsOnIntensityInsteadOfOneFixedValue() {
        List<ExerciseDetail> heavy = WorkoutStrategyFactory.of("GYM").normalize(
                List.of(new ExerciseDetail("Squat", 4, "8 lần", "0 giây", "", null, null, 12, null, null, null, "Cao", null, null, null)), 40);
        List<ExerciseDetail> light = WorkoutStrategyFactory.of("GYM").normalize(
                List.of(new ExerciseDetail("Plank", 3, "30 giây", "0 giây", "", null, null, 6, null, null, null, "Nhẹ", null, null, null)), 20);

        ExerciseDetail heavyMain = heavy.stream().filter(item -> item.name().equals("Squat")).findFirst().orElseThrow();
        ExerciseDetail lightMain = light.stream().filter(item -> item.name().equals("Plank")).findFirst().orElseThrow();
        assertThat(WorkoutMetrics.parseRestSeconds(heavyMain.restSeconds()))
                .isGreaterThan(WorkoutMetrics.parseRestSeconds(lightMain.restSeconds()));
    }

    @Test
    void unknownSportFallsBackToGenericWithoutChangingTheSport() {
        WorkoutSportStrategy strategy = WorkoutStrategyFactory.of("PICKLEBALL");

        assertThat(strategy).isInstanceOf(GenericWorkoutStrategy.class);
        assertThat(strategy.code()).isEqualTo("PICKLEBALL");
        assertThat(strategy.parameterGuide()).contains("Môn tự nhập");
    }

    @Test
    void swimmingAndCyclingKeepTheirOwnParameters() {
        assertThat(WorkoutStrategyFactory.of("SWIMMING").parameterGuide()).contains("kiểu bơi").contains("số lượt bơi");
        assertThat(WorkoutStrategyFactory.of("CYCLING").parameterGuide()).contains("tốc độ trung bình");
        assertThat(WorkoutStrategyFactory.of("WALKING").parameterGuide()).contains("số bước");
    }

    @Test
    void phasesAreMarkedLightAndMainKeepsIntensity() {
        List<ExerciseDetail> normalized = WorkoutStrategyFactory.of("GYM").normalize(
                List.of(main("Deadlift", 3, "8 lần", "90 giây", 10)), 45);

        assertThat(normalized.stream().filter(item -> WorkoutMetrics.isPhase(item.name())))
                .allSatisfy(item -> assertThat(item.intensity()).isEqualTo("Nhẹ"));
        assertThat(normalized.stream().filter(item -> !WorkoutMetrics.isPhase(item.name())))
                .allSatisfy(item -> assertThat(item.intensity()).isNotBlank());
    }
}
