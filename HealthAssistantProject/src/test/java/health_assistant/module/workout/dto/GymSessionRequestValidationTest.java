package health_assistant.module.workout.dto;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Đối chiếu BA-02-WORKOUT-ENGINE.md:
 * BR-015 (giá trị số không hợp lệ bị từ chối ở server), UC-04 E4,
 * BR-011 (session luôn gắn với người dùng/lộ trình hợp lệ).
 */
class GymSessionRequestValidationTest {
    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void finishRejectsNegativeRepetitions() {
        assertThat(validator.validate(new GymSessionFinishRequest(-1, null, null, false))).isNotEmpty();
    }

    @Test
    void finishRejectsRatingOutsideOneToFive() {
        assertThat(validator.validate(new GymSessionFinishRequest(10, 0, null, false))).isNotEmpty();
        assertThat(validator.validate(new GymSessionFinishRequest(10, 6, null, false))).isNotEmpty();
    }

    @Test
    void finishRejectsOverlongNotes() {
        assertThat(validator.validate(new GymSessionFinishRequest(10, 3, "x".repeat(501), false))).isNotEmpty();
    }

    @Test
    void finishAcceptsAValidRequest() {
        assertThat(validator.validate(new GymSessionFinishRequest(30, 4, "Tốt", false))).isEmpty();
        assertThat(validator.validate(new GymSessionFinishRequest(null, null, null, true))).isEmpty();
    }

    @Test
    void startRequiresExerciseCode() {
        assertThat(validator.validate(new GymSessionStartRequest(1L, 2L, "  ", null))).isNotEmpty();
        assertThat(validator.validate(new GymSessionStartRequest(1L, 2L, "BENCH_PRESS", "Mục tiêu"))).isEmpty();
    }
}
