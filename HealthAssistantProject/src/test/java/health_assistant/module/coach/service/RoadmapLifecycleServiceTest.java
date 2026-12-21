package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.module.users.entity.Role;
import health_assistant.module.users.entity.User;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RoadmapLifecycleServiceTest {
    private final UserProfileRepository profileRepository = mock(UserProfileRepository.class);
    private final RoadmapRecordRepository roadmapRepository = mock(RoadmapRecordRepository.class);
    private final RoadmapPlanSlotRepository slotRepository = mock(RoadmapPlanSlotRepository.class);
    private final RoadmapPreviewService previewService = mock(RoadmapPreviewService.class);
    private final RoadmapLifecycleService service = new RoadmapLifecycleService(
            profileRepository, roadmapRepository, previewService, slotRepository, new ObjectMapper());
    private final Long userId = 41L;

    @BeforeEach
    void authenticate() {
        User user = new User();
        user.setUserId(userId);
        user.setUsername("member@gmail.com");
        user.setRole(Role.ROLE_USER);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(user, "token", user.getAuthorities()));
    }

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void activationCreatesBrandNewRecordPendingUserStartAndKeepsPreviousPlan() {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setConsent(true);
        profile.setHeightCm(170.0);
        profile.setWeightKg(65.0);
        when(profileRepository.findByUserIdForUpdate(userId)).thenReturn(Optional.of(profile));
        when(previewService.selectWithSchedule("preview-id", userId, profile.getUpdatedAt(), 1))
                .thenReturn(new RoadmapPreviewService.Selection(
                        new GeminiRoadmapResponse("Plan 2", "Overview", List.of("Week 1", "Week 2"),
                                List.of("Stop if uncomfortable"), "gemini"),
                        List.of(new RoadmapSlotRequest(1, "MORNING", java.time.LocalTime.of(6, 0),
                                java.time.LocalTime.of(7, 0), "RUNNING", "Chạy nhẹ"))));

        RoadmapRecord previous = new RoadmapRecord();
        previous.setId(8L);
        previous.setUserId(userId);
        previous.setTitle("Plan 1");
        previous.setStatus("ACTIVE");
        previous.setVersionNumber(1);
        when(roadmapRepository.findFirstByUserIdOrderByCreatedAtDesc(userId)).thenReturn(Optional.of(previous));
        when(roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE"))
                .thenReturn(Optional.of(previous));
        when(roadmapRepository.countByUserId(userId)).thenReturn(1L);
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> {
            RoadmapRecord saved = invocation.getArgument(0);
            if (saved.getId() == null) saved.setId(9L);
            return saved;
        });

        var result = service.activate("preview-id", 1);

        // Lộ trình mới chỉ ở trạng thái chờ: lộ trình đang chạy vẫn giữ nguyên cho tới khi người dùng bắt đầu.
        assertThat(previous.getStatus()).isEqualTo("ACTIVE");
        assertThat(result.id()).isEqualTo(9L);
        assertThat(result.versionNumber()).isEqualTo(2);
        // Tạo mới thường không phải nhánh con của lộ trình nào.
        assertThat(result.previousRoadmapId()).isNull();
        assertThat(result.durationWeeks()).isEqualTo(2);
        assertThat(result.status()).isEqualTo("PENDING");
        assertThat(result.changeReason()).isEqualTo("USER_CONFIRMED_NEW_PLAN");
        assertThat(result.promptVersion()).isEqualTo(GeminiCoachService.PROMPT_VERSION);
        assertThat(result.schemaVersion()).isEqualTo(GeminiCoachService.SCHEMA_VERSION);
        verify(profileRepository).findByUserIdForUpdate(userId);
        // Lộ trình đang chạy không bị tạm dừng khi mới tạo lộ trình mới.
        verify(roadmapRepository, never()).save(previous);
        verify(roadmapRepository).save(argThat(record -> record.getId().equals(9L)
                && record.getUserId().equals(userId) && record.getVersionNumber() == 2));
        verify(slotRepository).saveAll(argThat((Iterable<health_assistant.module.coach.entity.RoadmapPlanSlot> slots) -> {
            var materialized = java.util.stream.StreamSupport.stream(slots.spliterator(), false).toList();
            return materialized.size() == 2 && materialized.get(0).getDurationMinutes() == 60
                    && materialized.get(1).getDayIndex() - materialized.get(0).getDayIndex() == 7;
        }));
    }

    @Test
    void activationAfterCompletedRoadmapCreatesStandaloneRecord() {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setConsent(true);
        when(profileRepository.findByUserIdForUpdate(userId)).thenReturn(Optional.of(profile));
        when(previewService.selectWithSchedule("preview-id", userId, profile.getUpdatedAt(), 0))
                .thenReturn(new RoadmapPreviewService.Selection(
                        new GeminiRoadmapResponse("Plan 2", "Overview", List.of("Week 1"),
                                List.of("Stop if uncomfortable"), "gemini"),
                        List.of(new RoadmapSlotRequest(1, "MORNING", java.time.LocalTime.of(6, 0),
                                java.time.LocalTime.of(7, 0), "RUNNING", "Chạy nhẹ"))));

        RoadmapRecord completed = new RoadmapRecord();
        completed.setId(8L);
        completed.setUserId(userId);
        completed.setTitle("Plan 1");
        completed.setStatus("COMPLETED");
        completed.setVersionNumber(1);
        when(roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")).thenReturn(Optional.empty());
        when(roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "COMPLETED"))
                .thenReturn(Optional.of(completed));
        when(roadmapRepository.countByUserId(userId)).thenReturn(1L);
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> {
            RoadmapRecord saved = invocation.getArgument(0);
            if (saved.getId() == null) saved.setId(9L);
            return saved;
        });

        var result = service.activate("preview-id", 0);

        assertThat(result.previousRoadmapId()).isNull();
        assertThat(result.changeReason()).isEqualTo("USER_CONFIRMED_NEW_PLAN");
        assertThat(result.status()).isEqualTo("PENDING");
        // Lộ trình đã hoàn thành giữ nguyên trạng thái, không bị lưu trữ.
        assertThat(completed.getStatus()).isEqualTo("COMPLETED");
        verify(roadmapRepository, never()).save(completed);
    }

    @Test
    void activatingAnotherRoadmapPausesThePreviousOne() {
        RoadmapRecord previous = new RoadmapRecord();
        previous.setId(8L);
        previous.setUserId(userId);
        previous.setTitle("Plan 1");
        previous.setStatus("ACTIVE");
        RoadmapRecord target = new RoadmapRecord();
        target.setId(9L);
        target.setUserId(userId);
        target.setTitle("Plan 2");
        target.setStatus("PAUSED");
        when(roadmapRepository.findByIdAndUserIdForUpdate(9L, userId)).thenReturn(Optional.of(target));
        when(roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE"))
                .thenReturn(Optional.of(previous));
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.activateExisting(9L);

        // Đổi lộ trình: cái đang chạy thành tạm dừng, không bị đánh dấu hoàn thành.
        assertThat(previous.getStatus()).isEqualTo("PAUSED");
        assertThat(target.getStatus()).isEqualTo("ACTIVE");
        assertThat(result.id()).isEqualTo(9L);
    }

    @Test
    void completedRoadmapCannotBeActivatedAgain() {
        RoadmapRecord completed = new RoadmapRecord();
        completed.setId(8L);
        completed.setUserId(userId);
        completed.setStatus("COMPLETED");
        when(roadmapRepository.findByIdAndUserIdForUpdate(8L, userId)).thenReturn(Optional.of(completed));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.activateExisting(8L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đã hoàn thành");
    }

    @Test
    void nextRoadmapFromCompletedParentCreatesChildRecordInsteadOfMerging() {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setConsent(true);
        when(profileRepository.findByUserIdForUpdate(userId)).thenReturn(Optional.of(profile));
        when(previewService.selectWithSchedule("preview-id", userId, profile.getUpdatedAt(), 0))
                .thenReturn(new RoadmapPreviewService.Selection(
                        new GeminiRoadmapResponse("Phần tiếp theo", "Overview mới", List.of("Week 5", "Week 6"),
                                List.of("Stop if uncomfortable"), "gemini"),
                        List.of(new RoadmapSlotRequest(1, "MORNING", java.time.LocalTime.of(6, 0),
                                java.time.LocalTime.of(7, 0), "RUNNING", "Chạy nhẹ"))));
        RoadmapRecord parent = new RoadmapRecord();
        parent.setId(8L);
        parent.setUserId(userId);
        parent.setTitle("Plan 1");
        parent.setStatus("COMPLETED");
        parent.setStartDate(java.time.LocalDate.of(2026, 1, 5));
        parent.setDurationWeeks(4);
        parent.setVersionNumber(1);
        when(roadmapRepository.findByIdAndUserId(8L, userId)).thenReturn(Optional.of(parent));
        when(roadmapRepository.findFirstByPreviousRoadmapIdOrderByCreatedAtDesc(8L)).thenReturn(Optional.empty());
        when(roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")).thenReturn(Optional.empty());
        when(roadmapRepository.countByUserId(userId)).thenReturn(1L);
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> {
            RoadmapRecord saved = invocation.getArgument(0);
            if (saved.getId() == null) saved.setId(9L);
            return saved;
        });

        var result = service.activate("preview-id", 0, null, null, null, 8L);

        // B là bản ghi mới, là con của A; A không bị sửa ngoài mốc phân chia hai phần.
        assertThat(result.id()).isEqualTo(9L);
        assertThat(result.previousRoadmapId()).isEqualTo(8L);
        assertThat(result.changeReason()).isEqualTo("NEXT_ROADMAP");
        // Phần tiếp theo cũng chờ người dùng bắt đầu, không tự chạy.
        assertThat(result.status()).isEqualTo("PENDING");
        // Tên có mốc thời gian + giai đoạn để phân biệt với lộ trình trước trong cùng nhánh.
        assertThat(result.title()).startsWith("Phần tiếp theo · ").contains("giai đoạn 2");
        assertThat(parent.getStatus()).isEqualTo("COMPLETED");
        assertThat(parent.getDurationWeeks()).isEqualTo(4);
        // Ngày cuối của phần cũ = ngày trước khi phần mới bắt đầu, để lịch phân biệt hai phần.
        assertThat(parent.getMergedFromDate()).isEqualTo(result.startDate().minusDays(1));
        verify(roadmapRepository).save(parent);
        verify(slotRepository, never()).findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(8L);
    }

    @Test
    void nutritionDatesOutsideTheRoadmapRangeAreNotSaved() {
        UserProfile profile = new UserProfile();
        profile.setUserId(userId);
        profile.setConsent(true);
        when(profileRepository.findByUserIdForUpdate(userId)).thenReturn(Optional.of(profile));
        when(previewService.selectWithSchedule("preview-id", userId, profile.getUpdatedAt(), 0))
                .thenReturn(new RoadmapPreviewService.Selection(
                        new GeminiRoadmapResponse("Plan", "Overview", List.of("Week 1"), List.of("Stop"), "gemini"),
                        List.of(new RoadmapSlotRequest(1, "MORNING", java.time.LocalTime.of(6, 0),
                                java.time.LocalTime.of(7, 0), "RUNNING", "Chạy nhẹ"))));
        // Ngày ăn chọn từ hôm nay nhưng lộ trình bắt đầu 21/12 → 20/12 và 28/12 nằm ngoài khoảng 1 tuần (21–27).
        when(previewService.nutritionPlanOf("preview-id", userId)).thenReturn("Chế độ dinh dưỡng: Cân bằng");
        when(previewService.nutritionDatesOf("preview-id", userId)).thenReturn(List.of("2026-12-20", "2026-12-21", "2026-12-27", "2026-12-28"));
        when(previewService.nutritionMealTimesOf("preview-id", userId)).thenReturn(List.of(
                new health_assistant.module.coach.dto.NutritionMealTime("2026-12-20", "07:00", "12:00", "18:30"),
                new health_assistant.module.coach.dto.NutritionMealTime("2026-12-21", "07:00", "12:00", "18:30")));
        when(roadmapRepository.countByUserId(userId)).thenReturn(0L);
        when(roadmapRepository.save(any(RoadmapRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.activate("preview-id", 0, null, null, java.time.LocalDate.of(2026, 12, 21));

        // 21–27 là tuần của lộ trình → giữ 21 và 27, bỏ 20 (trước ngày bắt đầu) và 28 (tuần sau).
        assertThat(result.nutritionDates()).containsExactly("2026-12-21", "2026-12-27");
    }

    @Test
    void nextRoadmapRequiresCompletedParent() {
        RoadmapRecord parent = new RoadmapRecord();
        parent.setId(8L);
        parent.setUserId(userId);
        parent.setStatus("ACTIVE");
        when(roadmapRepository.findByIdAndUserId(8L, userId)).thenReturn(Optional.of(parent));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.activate("preview-id", 0, null, null, null, 8L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("hoàn thành");
    }

    @Test
    void nextRoadmapRejectedWhenParentAlreadyHasChild() {
        RoadmapRecord parent = new RoadmapRecord();
        parent.setId(8L);
        parent.setUserId(userId);
        parent.setStatus("COMPLETED");
        when(roadmapRepository.findByIdAndUserId(8L, userId)).thenReturn(Optional.of(parent));
        when(roadmapRepository.findFirstByPreviousRoadmapIdOrderByCreatedAtDesc(8L)).thenReturn(Optional.of(new RoadmapRecord()));

        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.activate("preview-id", 0, null, null, null, 8L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đã có lộ trình tiếp theo");
    }
}
