package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.PlanReschedulePreviewRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.module.workout.repository.ActivitySessionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PlanRescheduleServiceTest {
    private final PlanReschedulePreviewRepository previews = mock(PlanReschedulePreviewRepository.class);
    private final RoadmapRecordRepository roadmaps = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slots = mock(RoadmapPlanSlotRepository.class);
    private final ActivitySessionRepository activity = mock(ActivitySessionRepository.class);
    private final UserProfileRepository profiles = mock(UserProfileRepository.class);
    private final RoadmapLifecycleService lifecycle = mock(RoadmapLifecycleService.class);
    private final GeminiClient gemini = mock(GeminiClient.class);
    private final PlanRescheduleService service = new PlanRescheduleService(previews, roadmaps, slots, activity,
            profiles, lifecycle, gemini, new ObjectMapper());
    private final Long userId = 7L;
    private RoadmapRecord roadmap;

    @BeforeEach
    void setUp() {
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        roadmap = new RoadmapRecord();
        roadmap.setId(4L);
        roadmap.setUserId(userId);
        roadmap.setStatus("ACTIVE");
        roadmap.setStartDate(today.minusDays(2));
        roadmap.setDurationWeeks(4);
        roadmap.setVersionNumber(2);
        when(profiles.findByUserIdForUpdate(userId)).thenReturn(Optional.of(consentedProfile()));
        when(roadmaps.findByIdAndUserIdForUpdate(4L, userId)).thenReturn(Optional.of(roadmap));
        when(gemini.isConfigured()).thenReturn(true);
    }

    @Test
    void newRoadmapVersionIsNoLongerBlockedByPremium() {
        var request = request("NEW_VERSION", LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")));
        stubEligibleSlot(2);

        // Không còn chặn quyền: đi tới bước gọi AI (AI mock trả rỗng nên báo lỗi tạo preview).
        assertThatThrownBy(() -> service.preview(userId, request))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("AI");
        verify(gemini).generateJson(anyString(), any());
    }

    @Test
    void previewBeyondSevenDaysIsNoLongerBlockedByPremium() {
        LocalDate target = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(14);
        stubEligibleSlot(16);

        assertThatThrownBy(() -> service.preview(userId, request("DAY", target)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("AI");
        verify(gemini).generateJson(anyString(), any());
    }

    private void stubEligibleSlot(int dayIndex) {
        var slot = new health_assistant.module.coach.entity.RoadmapPlanSlot();
        slot.setId(1L);
        slot.setDayIndex(dayIndex);
        slot.setStatus("UPCOMING");
        slot.setSessionPeriod("MORNING");
        slot.setStartTime(java.time.LocalTime.of(8, 0));
        slot.setEndTime(java.time.LocalTime.of(8, 30));
        slot.setActivityType("STRENGTH");
        slot.setActivity("Tập sức mạnh");
        slot.setDurationMinutes(30);
        when(slots.findAllByRoadmap_IdAndStatusIn(eq(4L), anyList())).thenReturn(java.util.List.of(slot));
    }

    private UserProfile consentedProfile() {        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setConsent(true);
        profile.setGoal("Improve fitness");
        profile.setActivityLevel("Beginner");
        return profile;
    }

    private health_assistant.module.coach.dto.PlanRescheduleRequest request(String scope, LocalDate date) {
        return new health_assistant.module.coach.dto.PlanRescheduleRequest(4L, scope, date,
                "SINGLE_SLOT".equals(scope) ? 1L : null, null, null, null,
                null, null, null, null, null, null, null, null, "Schedule changed");
    }
}
