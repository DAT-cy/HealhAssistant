package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.entity.RoadmapEvaluation;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapEvaluationRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.progress.repository.WeightLogRepository;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.module.users.entity.Role;
import health_assistant.module.users.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class RoadmapEvaluationServiceTest {
    private final RoadmapRecordRepository roadmapRepository = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slotRepository = mock(RoadmapPlanSlotRepository.class);
    private final RoadmapEvaluationRepository evaluationRepository = mock(RoadmapEvaluationRepository.class);
    private final WeightLogRepository weightLogRepository = mock(WeightLogRepository.class);
    private final UserProfileRepository profileRepository = mock(UserProfileRepository.class);
    private final CloudinaryUploadService uploadService = mock(CloudinaryUploadService.class);
    private final GeminiClient geminiClient = mock(GeminiClient.class);
    private final RoadmapEvaluationService service = new RoadmapEvaluationService(roadmapRepository, slotRepository,
            evaluationRepository, weightLogRepository, profileRepository, uploadService, geminiClient, new ObjectMapper());
    private final Long userId = 41L;
    private RoadmapRecord roadmap;
    private MockMultipartFile photo;

    @BeforeEach
    void prepare() {
        User user = new User();
        user.setUserId(userId);
        user.setUsername("member@example.com");
        user.setRole(Role.ROLE_USER);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(user, "token", user.getAuthorities()));

        roadmap = new RoadmapRecord();
        roadmap.setId(7L);
        roadmap.setUserId(userId);
        roadmap.setTitle("Lộ trình 4 tuần");
        roadmap.setStatus("ACTIVE");
        roadmap.setStartDate(LocalDate.of(2026, 11, 1));
        roadmap.setDurationWeeks(2);
        when(roadmapRepository.findByIdAndUserIdForUpdate(7L, userId)).thenReturn(Optional.of(roadmap));
        when(roadmapRepository.findByIdAndUserId(7L, userId)).thenReturn(Optional.of(roadmap));
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

        RoadmapPlanSlot done = slot(1L, 0, "COMPLETED", 30, "{\"distanceKm\":3.2,\"steps\":3500}");
        RoadmapPlanSlot done2 = slot(2L, 1, "COMPLETED", 30, null);
        when(slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(7L)).thenReturn(List.of(done, done2));

        when(weightLogRepository.findAllByUserIdOrderByMeasuredOnAsc(userId)).thenReturn(List.of());
        when(profileRepository.findByUserId(userId)).thenReturn(Optional.empty());
        when(uploadService.uploadActivityEvidence(eq(userId), any()))
                .thenReturn(new CloudinaryUploadService.UploadedMealPhoto("https://img/weight.jpg", "public"));
        when(evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(7L)).thenReturn(Optional.empty());
        when(evaluationRepository.save(any(RoadmapEvaluation.class))).thenAnswer(invocation -> invocation.getArgument(0));
        photo = new MockMultipartFile("photo", "weight.jpg", "image/jpeg", new byte[] { 1, 2, 3 });
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    private RoadmapPlanSlot slot(Long id, int dayIndex, String status, int minutes, String metrics) {
        RoadmapPlanSlot slot = new RoadmapPlanSlot();
        slot.setId(id);
        slot.setRoadmap(roadmap);
        slot.setDayIndex(dayIndex);
        slot.setActivityType("RUNNING");
        slot.setActivity("Chạy nhẹ");
        slot.setStatus(status);
        slot.setDurationMinutes(minutes);
        slot.setActualDurationMinutes(minutes);
        slot.setStartTime(LocalTime.of(6, 0));
        slot.setEndTime(LocalTime.of(6, 30));
        slot.setVerifiedMetricsJson(metrics);
        return slot;
    }

    @Test
    void evaluatesWithoutTheWeightPhoto() {
        var response = service.evaluate(7L, BigDecimal.valueOf(62), null, null, true);

        assertThat(response.weightPhotoUrl()).isNull();
        assertThat(response.finalWeightKg()).isEqualByComparingTo("62.00");
        assertThat(roadmap.getStatus()).isEqualTo("COMPLETED");
    }

    @Test
    void rejectsEvaluationWithoutFullCompletionUnlessEarly() {
        RoadmapPlanSlot upcoming = slot(3L, 2, "UPCOMING", 30, null);
        when(slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(7L))
                .thenReturn(List.of(slot(1L, 0, "COMPLETED", 30, null), upcoming));

        assertThatThrownBy(() -> service.evaluate(7L, BigDecimal.valueOf(62), photo, null, false))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("100%");
        assertThat(roadmap.getStatus()).isEqualTo("ACTIVE");
    }

    @Test
    void earlyEvaluationMarksTheRoadmapAsCompleted() {
        var response = service.evaluate(7L, BigDecimal.valueOf(62), photo, "thấy khỏe hơn", true);

        assertThat(response.early()).isTrue();
        assertThat(response.progressPercent()).isEqualTo(100);
        assertThat(response.weightPhotoUrl()).isEqualTo("https://img/weight.jpg");
        assertThat(response.modelVersion()).isEqualTo("RULE_BASED_V1");
        assertThat(response.aiAssessment()).isNotBlank();
        assertThat(roadmap.getStatus()).isEqualTo("COMPLETED");
    }
}
