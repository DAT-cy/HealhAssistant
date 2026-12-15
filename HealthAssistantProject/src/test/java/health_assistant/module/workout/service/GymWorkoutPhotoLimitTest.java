package health_assistant.module.workout.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.access.service.FeatureAccessService;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.module.workout.entity.WorkoutSession;
import health_assistant.module.workout.repository.ExerciseCatalogRepository;
import health_assistant.module.workout.repository.WorkoutSessionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Đối chiếu BA-02 UC-04 (E5/E6) và UC-08 (giới hạn AI) cho luồng phân tích ảnh gym:
 * giới hạn 10 lần/buổi, cooldown, kiểm tra quyền premium, quyền sở hữu session.
 */
class GymWorkoutPhotoLimitTest {
    private final ExerciseCatalogRepository exercises = mock(ExerciseCatalogRepository.class);
    private final WorkoutSessionRepository sessions = mock(WorkoutSessionRepository.class);
    private final RoadmapRecordRepository roadmaps = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slots = mock(RoadmapPlanSlotRepository.class);
    private final UserProfileRepository profiles = mock(UserProfileRepository.class);
    private final CloudinaryUploadService imageValidator = mock(CloudinaryUploadService.class);
    private final FeatureAccessService access = mock(FeatureAccessService.class);
    private final GeminiClient gemini = mock(GeminiClient.class);
    private final GymWorkoutService service = new GymWorkoutService(exercises, sessions, roadmaps, slots, profiles,
            imageValidator, access, gemini, new ObjectMapper());

    private final MockMultipartFile image = new MockMultipartFile("file", "pose.jpg", "image/jpeg", new byte[] { 1 });

    private WorkoutSession session(int analysesDone, Instant lastAnalysis) {
        WorkoutSession session = new WorkoutSession();
        session.setId(5L);
        session.setUserId(12L);
        session.setStatus("IN_PROGRESS");
        session.setAiAnalysisCount(analysesDone);
        session.setLastAiAnalysisAt(lastAnalysis);
        when(sessions.findByIdAndUserIdForUpdate(5L, 12L)).thenReturn(Optional.of(session));
        return session;
    }

    @Test
    void rejectsPhotoWhenSessionIsNoLongerInProgress() {
        WorkoutSession session = session(0, null);
        session.setStatus("COMPLETED");
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không còn mở");
        verifyNoInteractions(gemini);
    }

    @Test
    void rejectsInvalidCameraFacing() {
        session(0, null);
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "side"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("camera");
    }

    @Test
    void rejectsEleventhPhotoInTheSameSession() {
        session(10, null);
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("10 lần");
        verify(imageValidator, never()).validateImageFile(any());
        verifyNoInteractions(gemini);
    }

    @Test
    void rejectsPhotoDuringCooldownWindow() {
        session(1, Instant.now());
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đợi vài giây");
        verifyNoInteractions(gemini);
    }

    @Test
    void rejectsWhenAiIsNotConfiguredAfterValidation() {
        session(0, null);
        when(gemini.isConfigured()).thenReturn(false);
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(IllegalStateException.class);
        verify(imageValidator).validateImageFile(image);
    }

    @Test
    void requiresPremiumBeforeAnyImageValidation() {
        session(0, null);
        doThrow(new AccessDeniedException("Premium required")).when(access).requireFeature(12L, GymWorkoutService.PREMIUM_FEATURE);
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(AccessDeniedException.class);
        verify(imageValidator, never()).validateImageFile(any());
        verifyNoInteractions(gemini);
    }

    @Test
    void rejectsSessionOfAnotherUser() {
        when(sessions.findByIdAndUserIdForUpdate(5L, 12L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.analyzePhoto(12L, 5L, image, "back"))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
    }
}
