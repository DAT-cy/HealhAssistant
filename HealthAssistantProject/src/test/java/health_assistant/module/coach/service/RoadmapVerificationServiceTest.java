package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.entity.RoadmapEvidence;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapEvidenceRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.users.entity.Role;
import health_assistant.module.users.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

class RoadmapVerificationServiceTest {
    private final RoadmapRecordRepository roadmapRepository = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slotRepository = mock(RoadmapPlanSlotRepository.class);
    private final RoadmapEvidenceRepository evidenceRepository = mock(RoadmapEvidenceRepository.class);
    private final CloudinaryUploadService uploadService = mock(CloudinaryUploadService.class);
    private final GeminiClient geminiClient = mock(GeminiClient.class);
    private final RoadmapVerificationService service = new RoadmapVerificationService(roadmapRepository, slotRepository, evidenceRepository,
            uploadService, geminiClient, new ObjectMapper(), new RoadmapSlotGuard());
    private final Long userId = 41L;
    private RoadmapRecord roadmap;
    private RoadmapPlanSlot slot;
    private MockMultipartFile image;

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
        roadmap.setStatus("ACTIVE");
        roadmap.setStartDate(LocalDate.of(2026, 10, 26));
        when(roadmapRepository.findByIdAndUserId(7L, userId)).thenReturn(Optional.of(roadmap));

        slot = new RoadmapPlanSlot();
        slot.setId(15L);
        slot.setRoadmap(roadmap);
        slot.setActivityType("RUNNING");
        slot.setActivity("Chạy nhẹ");
        slot.setStatus("IN_PROGRESS");
        slot.setDurationMinutes(30);
        slot.setStartTime(LocalTime.of(6, 0));
        slot.setEndTime(LocalTime.of(6, 30));
        slot.setTargetJson("{\"distanceKm\":3.0,\"steps\":4000,\"durationMinutes\":30,\"intensity\":\"Trung bình\",\"requiredMetrics\":[\"distanceKm\"]}");
        when(slotRepository.findByIdAndRoadmapIdForUpdate(15L, 7L)).thenReturn(Optional.of(slot));
        when(slotRepository.saveAndFlush(any(RoadmapPlanSlot.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(evidenceRepository.saveAndFlush(any(RoadmapEvidence.class))).thenAnswer(invocation -> {
            RoadmapEvidence evidence = invocation.getArgument(0);
            evidence.setId(99L);
            return evidence;
        });
        when(uploadService.uploadActivityEvidence(eq(userId), any())).thenReturn(new CloudinaryUploadService.UploadedMealPhoto("https://img/evidence.jpg", "public"));
        image = new MockMultipartFile("files", "run.jpg", "image/jpeg", new byte[] { 1, 2, 3 });
    }

    @AfterEach
    void clear() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void completesTheSlotWhenAiReadsEnoughDistance() {
        when(geminiClient.generateJson(anyString(), any(), anyString(), anyString(), any(GeminiClient.Options.class)))
                .thenReturn("{\"readable\":true,\"distanceKm\":3.4,\"steps\":4200,\"durationMinutes\":28,\"message\":\"Ảnh Strava\"}");

        var response = service.verify(7L, 15L, List.of(image));

        assertThat(response.outcome()).isEqualTo("MET");
        assertThat(slot.getVerificationStatus()).isEqualTo("VERIFIED");
        assertThat(slot.getStatus()).isEqualTo("COMPLETED");
        assertThat(slot.getCompletedAt()).isNotNull();
        assertThat(response.distanceKm()).isEqualTo(3.4);
    }

    @Test
    void keepsTheSlotOpenWhenTheDistanceIsShort() {
        when(geminiClient.generateJson(anyString(), any(), anyString(), anyString(), any(GeminiClient.Options.class)))
                .thenReturn("{\"readable\":true,\"distanceKm\":1.2,\"message\":\"Ảnh Strava\"}");

        var response = service.verify(7L, 15L, List.of(image));

        assertThat(response.outcome()).isEqualTo("NOT_MET");
        assertThat(response.missingMetrics()).containsExactly("distanceKm");
        assertThat(slot.getVerificationStatus()).isEqualTo("NOT_MET");
        assertThat(slot.getStatus()).isNotEqualTo("COMPLETED");
    }

    @Test
    void asksForMoreEvidenceWhenTheImageIsUnreadable() {
        when(geminiClient.generateJson(anyString(), any(), anyString(), anyString(), any(GeminiClient.Options.class)))
                .thenReturn("{\"readable\":false,\"message\":\"Ảnh mờ\"}");

        var response = service.verify(7L, 15L, List.of(image));

        assertThat(response.outcome()).isEqualTo("NEED_MORE_EVIDENCE");
        assertThat(slot.getVerificationStatus()).isEqualTo("NEED_MORE_EVIDENCE");
        assertThat(slot.getStatus()).isNotEqualTo("COMPLETED");
    }

    @Test
    void aiFailureNeverCompletesTheSlot() {
        when(geminiClient.generateJson(anyString(), any(), anyString(), anyString(), any(GeminiClient.Options.class)))
                .thenThrow(new health_assistant.module.ai.service.GeminiException(health_assistant.module.ai.service.GeminiException.Kind.TIMEOUT, "timeout"));

        assertThatThrownBy(() -> service.verify(7L, 15L, List.of(image)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("thử lại");
        assertThat(slot.getStatus()).isNotEqualTo("COMPLETED");
        verify(evidenceRepository, never()).saveAndFlush(any(RoadmapEvidence.class));
    }

    @Test
    void nonCardioSlotsCannotSendEvidence() {
        slot.setActivityType("GYM");
        slot.setCompletionMethod("USER_CONFIRMATION");

        assertThatThrownBy(() -> service.verify(7L, 15L, List.of(image)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không cần gửi ảnh");
    }

    @Test
    void rejectsEmptyImages() {
        assertThatThrownBy(() -> service.verify(7L, 15L, List.of()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("ít nhất một ảnh");
    }
}
