package health_assistant.module.workout.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.access.service.FeatureAccessService;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.module.workout.dto.GymSessionFinishRequest;
import health_assistant.module.workout.dto.WorkoutSessionResponse;
import health_assistant.module.workout.entity.ExerciseCatalog;
import health_assistant.module.workout.entity.WorkoutSession;
import health_assistant.module.workout.repository.ExerciseCatalogRepository;
import health_assistant.module.workout.repository.WorkoutSessionRepository;
import jakarta.persistence.EntityNotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Đối chiếu BA-02-WORKOUT-ENGINE.md:
 * UC-04 (thực hiện buổi tập, ghi nhận kết quả), BR-011..BR-019, BR-035/036 (an toàn),
 * BR-056 (kiểm tra quyền sở hữu ở server, chống IDOR).
 */
class GymWorkoutSessionFlowTest {
    private final ExerciseCatalogRepository exercises = mock(ExerciseCatalogRepository.class);
    private final WorkoutSessionRepository sessions = mock(WorkoutSessionRepository.class);
    private final RoadmapRecordRepository roadmaps = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slots = mock(RoadmapPlanSlotRepository.class);
    private final UserProfileRepository profiles = mock(UserProfileRepository.class);
    private final GymWorkoutService service = new GymWorkoutService(exercises, sessions, roadmaps, slots, profiles,
            mock(CloudinaryUploadService.class), mock(FeatureAccessService.class), mock(GeminiClient.class), new ObjectMapper());

    private static final long USER = 12L;
    private static final long ROADMAP = 3L;
    private static final long SLOT = 5L;

    private RoadmapRecord roadmap;
    private RoadmapPlanSlot slot;
    private ExerciseCatalog exercise;

    @BeforeEach
    void setUp() {
        roadmap = new RoadmapRecord();
        roadmap.setId(ROADMAP);
        roadmap.setUserId(USER);
        roadmap.setStatus("ACTIVE");

        slot = new RoadmapPlanSlot();
        slot.setId(SLOT);
        slot.setRoadmap(roadmap);
        slot.setActivityType("GYM");
        slot.setActivity("Tập gym thân trên");
        slot.setStatus("UPCOMING");

        exercise = new ExerciseCatalog();
        exercise.setCode("BENCH_PRESS");
        exercise.setName("Bench Press");
        exercise.setMuscleGroup("Ngực");
        exercise.setInstructions("Nằm ghế, hạ tạ tới ngực rồi đẩy lên.");
        exercise.setActive(true);

        when(roadmaps.findByIdAndUserId(ROADMAP, USER)).thenReturn(Optional.of(roadmap));
        when(slots.findByIdAndRoadmapIdForUpdate(SLOT, ROADMAP)).thenReturn(Optional.of(slot));
        when(exercises.findByCodeAndActiveTrue("BENCH_PRESS")).thenReturn(Optional.of(exercise));
        when(profiles.findByUserId(USER)).thenReturn(Optional.empty());
        when(sessions.saveAndFlush(any(WorkoutSession.class))).thenAnswer(inv -> inv.getArgument(0));
        when(slots.saveAndFlush(any(RoadmapPlanSlot.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void startCreatesInProgressSessionAndMarksSlot() {
        when(sessions.findFirstByPlanSlotIdAndStatusInOrderByStartedAtDesc(eq(SLOT), any())).thenReturn(Optional.empty());

        WorkoutSessionResponse response = service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null);

        assertThat(response.status()).isEqualTo("IN_PROGRESS");
        assertThat(response.exerciseCode()).isEqualTo("BENCH_PRESS");
        assertThat(response.repetitions()).isZero();
        assertThat(response.repetitionSource()).isEqualTo("NOT_MEASURED");
        assertThat(slot.getStatus()).isEqualTo("IN_PROGRESS");
        assertThat(slot.getStartedAt()).isNotNull();
    }

    @Test
    void startIsIdempotentWhileASessionIsAlreadyInProgress() {
        WorkoutSession active = new WorkoutSession();
        active.setId(99L);
        active.setStatus("IN_PROGRESS");
        active.setExercise("BENCH_PRESS");
        active.setRepsSource("NOT_MEASURED");
        when(sessions.findFirstByPlanSlotIdAndStatusInOrderByStartedAtDesc(eq(SLOT), any())).thenReturn(Optional.of(active));

        WorkoutSessionResponse response = service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null);

        assertThat(response.id()).isEqualTo(99L);
        verify(sessions, never()).saveAndFlush(any(WorkoutSession.class));
    }

    @Test
    void startRejectsSlotThatAlreadyFinished() {
        slot.setStatus("COMPLETED");
        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đã kết thúc");
        verify(sessions, never()).saveAndFlush(any(WorkoutSession.class));
    }

    @Test
    void startRejectsNonGymSlotType() {
        slot.setActivityType("NUTRITION");
        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void startRejectsInactiveExercise() {
        when(exercises.findByCodeAndActiveTrue("BENCH_PRESS")).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test
    void startBlocksContraindicatedExerciseForUserDisease() {
        UserProfile profile = new UserProfile();
        profile.setDiseaseCodes("KNEE_OA");
        when(profiles.findByUserId(USER)).thenReturn(Optional.of(profile));
        exercise.setContraindicatedDiseaseCodes("KNEE_OA");

        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không phù hợp với bệnh lý");
        verify(sessions, never()).saveAndFlush(any(WorkoutSession.class));
    }

    @Test
    void startRejectsRoadmapOfAnotherUser() {
        when(roadmaps.findByIdAndUserId(ROADMAP, USER)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test
    void startRejectsInactiveRoadmap() {
        roadmap.setStatus("PAUSED");
        assertThatThrownBy(() -> service.start(USER, ROADMAP, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không còn hoạt động");
    }

    @Test
    void startRejectsSlotWithoutRoadmap() {
        assertThatThrownBy(() -> service.start(USER, null, SLOT, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Cần truyền cả lộ trình và khung tập");
        verify(sessions, never()).saveAndFlush(any(WorkoutSession.class));
    }

    @Test
    void startRejectsRoadmapWithoutSlot() {
        assertThatThrownBy(() -> service.start(USER, ROADMAP, null, "BENCH_PRESS", null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Cần truyền cả lộ trình và khung tập");
        verify(sessions, never()).saveAndFlush(any(WorkoutSession.class));
    }

    @Test
    void startAllowsFreestyleSessionWithoutRoadmapOrSlot() {
        WorkoutSession saved = new WorkoutSession();
        saved.setId(77L);
        saved.setStatus("IN_PROGRESS");
        saved.setExercise("BENCH_PRESS");
        saved.setRepsSource("NOT_MEASURED");
        when(sessions.findFirstByUserIdAndExerciseAndPlanSlotIdIsNullAndStatusInOrderByStartedAtDesc(eq(USER), eq("BENCH_PRESS"), any()))
                .thenReturn(Optional.empty());
        when(sessions.saveAndFlush(any(WorkoutSession.class))).thenReturn(saved);

        WorkoutSessionResponse response = service.start(USER, null, null, "BENCH_PRESS", "Tập tự do");

        assertThat(response.id()).isEqualTo(77L);
        verify(slots, never()).saveAndFlush(any(RoadmapPlanSlot.class));
    }

    private WorkoutSession inProgressSession() {
        WorkoutSession session = new WorkoutSession();
        session.setId(50L);
        session.setUserId(USER);
        session.setExercise("BENCH_PRESS");
        session.setPlanSlotId(SLOT);
        session.setRoadmapId(ROADMAP);
        session.setStartedAt(Instant.now().minusSeconds(600));
        session.setStatus("IN_PROGRESS");
        session.setRepsSource("NOT_MEASURED");
        when(sessions.findByIdAndUserIdForUpdate(50L, USER)).thenReturn(Optional.of(session));
        return session;
    }

    @Test
    void finishCompletedStoresActualResultSeparatelyFromPlan() {
        WorkoutSession session = inProgressSession();

        WorkoutSessionResponse response = service.finish(USER, 50L,
                new GymSessionFinishRequest(30, 4, "  Hơi mỏi vai  ", false));

        assertThat(response.status()).isEqualTo("COMPLETED");
        assertThat(response.repetitions()).isEqualTo(30);
        assertThat(response.repetitionSource()).isEqualTo("USER_ENTRY");
        assertThat(response.notes()).isEqualTo("Hơi mỏi vai");
        assertThat(response.durationSeconds()).isGreaterThanOrEqualTo(600);
        assertThat(slot.getStatus()).isEqualTo("COMPLETED");
        assertThat(slot.getCompletedAt()).isNotNull();
        assertThat(session.getCompletedAt()).isNotNull();
    }

    @Test
    void finishWithoutRepetitionsKeepsSourceNotMeasured() {
        inProgressSession();
        WorkoutSessionResponse response = service.finish(USER, 50L, new GymSessionFinishRequest(null, null, null, false));
        assertThat(response.repetitions()).isZero();
        assertThat(response.repetitionSource()).isEqualTo("NOT_MEASURED");
    }

    @Test
    void finishWithReportedPainCancelsAndSkipsSlotWithoutCountingRepetitions() {
        WorkoutSession session = inProgressSession();

        WorkoutSessionResponse response = service.finish(USER, 50L, new GymSessionFinishRequest(20, 2, null, true));

        assertThat(response.status()).isEqualTo("CANCELLED");
        assertThat(response.repetitions()).isZero();
        assertThat(response.repetitionSource()).isEqualTo("NOT_MEASURED");
        assertThat(slot.getStatus()).isEqualTo("SKIPPED");
        assertThat(slot.getSkipReason()).isNotBlank();
        assertThat(session.getCompletedAt()).isNotNull();
    }

    @Test
    void finishIsIdempotentForCompletedSession() {
        WorkoutSession session = inProgressSession();
        session.setStatus("COMPLETED");
        session.setReps(10);

        WorkoutSessionResponse response = service.finish(USER, 50L, new GymSessionFinishRequest(99, 1, null, false));

        assertThat(response.repetitions()).isEqualTo(10);
        verify(slots, never()).saveAndFlush(any(RoadmapPlanSlot.class));
    }

    @Test
    void finishRejectsSessionOfAnotherUser() {
        when(sessions.findByIdAndUserIdForUpdate(50L, USER)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.finish(USER, 50L, new GymSessionFinishRequest(10, 3, null, false)))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test
    void historyRejectsSlotOfAnotherUser() {
        when(slots.findByIdAndUserId(SLOT, USER)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.history(USER, SLOT))
                .isInstanceOf(EntityNotFoundException.class);
    }

    @Test
    void historyReturnsRecentSessionsOfOwnSlot() {
        when(slots.findByIdAndUserId(SLOT, USER)).thenReturn(Optional.of(slot));
        WorkoutSession old = new WorkoutSession();
        old.setId(7L);
        old.setStatus("COMPLETED");
        old.setExercise("BENCH_PRESS");
        old.setRepsSource("USER_ENTRY");
        when(sessions.findTop10ByPlanSlotIdAndUserIdOrderByStartedAtDesc(SLOT, USER)).thenReturn(List.of(old));

        assertThat(service.history(USER, SLOT)).extracting(WorkoutSessionResponse::id).containsExactly(7L);
    }
}
