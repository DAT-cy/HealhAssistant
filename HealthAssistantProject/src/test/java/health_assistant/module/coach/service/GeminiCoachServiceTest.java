package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapReference;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class GeminiCoachServiceTest {
    private final GeminiClient client = mock(GeminiClient.class);
    private final GeminiCoachService service = new GeminiCoachService(client, new ObjectMapper());

    @Test
    void propagatesConfigurationErrorWhenGeminiIsNotConfigured() {
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenThrow(new GeminiException(GeminiException.Kind.CONFIGURATION, "not configured"));
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.plan(new GeminiRoadmapRequest("Tập nhẹ", 8, null, null)))
                .isInstanceOf(GeminiException.class);
    }

    @Test
    void acceptsStructuredOutputWhenWeekCountMatchesRequest() {
        when(client.isConfigured()).thenReturn(true);
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình 2 tuần","overview":"Bắt đầu nhẹ.","weeklyPlan":["Tuần 1","Tuần 2"],"safetyNotes":["Dừng nếu khó chịu."]}
                """);

        GeminiRoadmapResponse response = service.plan(new GeminiRoadmapRequest("Tập nhẹ", 2, null, null));

        assertThat(response.source()).isEqualTo("gemini");
        assertThat(response.weeklyPlan()).containsExactly("Tuần 1", "Tuần 2");
    }

    @Test
    void padsMissingWeeksInsteadOfFailing() {
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":[]}
                """);

        GeminiRoadmapResponse response = service.plan(new GeminiRoadmapRequest("Tập nhẹ", 3, null, null));

        assertThat(response.source()).isEqualTo("gemini");
        assertThat(response.weeklyPlan()).hasSize(3).first().isEqualTo("Tuần 1");
        assertThat(response.weeklyPlan().get(2)).startsWith("Tuần 3:");
        assertThat(response.safetyNotes()).hasSize(1);
    }

    @Test
    void mergesDailyItemsIntoRequestedWeeks() {
        var days = java.util.stream.IntStream.rangeClosed(1, 14).mapToObj(i -> "Ngày " + i).toList();
        var weeks = GeminiCoachService.normalizeWeeks(days, 2);
        assertThat(weeks).hasSize(2);
        assertThat(weeks.get(0)).startsWith("Ngày 1;").endsWith("Ngày 7");
        assertThat(weeks.get(1)).startsWith("Ngày 8;").endsWith("Ngày 14");
    }

    @Test
    void stillRejectsEmptyWeeklyPlan() {
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":[],"safetyNotes":["Dừng nếu đau."]}
                """);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> service.plan(new GeminiRoadmapRequest("Tập nhẹ", 2, null, null)))
                .isInstanceOf(GeminiException.class);
    }

    @Test
    void sendsOnlyTheSelectedTrainingWindowsToThePrompt() {
        when(client.isConfigured()).thenReturn(true);
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":["Dừng nếu đau."]}
                """);
        var request = new GeminiRoadmapRequest("Tăng sức bền", 1, "Mới tập", null,
                List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(7, 0), "RUNNING", "Chạy nhẹ")));

        service.plan(request);

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(client).generateJson(prompt.capture(), any(), any(GeminiClient.Options.class));
        assertThat(prompt.getValue()).contains("Thứ 2 MORNING 06:00-07:00 RUNNING");
        assertThat(prompt.getValue()).contains("Không tự thêm ngày, buổi hoặc giờ tập");
    }

    @Test
    void promptPrioritizesNutritionAndScheduleThenPostureThenObjective() {
        when(client.isConfigured()).thenReturn(true);
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":["Dừng nếu đau."]}
                """);
        var request = new GeminiRoadmapRequest("HEALTH_RECORD", 1, "Vai lệch 4°, đầu đưa trước 15°", null,
                List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(7, 0), "GYM", "Tập luyện")),
                List.of(), "Giảm mỡ bụng, ngủ ngon hơn", "Chế độ dinh dưỡng: Giảm cân vào Thứ 2 20/11.");

        service.planOptions(request);

        ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
        verify(client, times(3)).generateJson(prompt.capture(), any(), any(GeminiClient.Options.class));
        for (String value : prompt.getAllValues()) {
            int nutrition = value.indexOf("Giảm cân vào Thứ 2 20/11");
            int posture = value.indexOf("Vai lệch 4°, đầu đưa trước 15°");
            int objective = value.indexOf("Giảm mỡ bụng, ngủ ngon hơn");
            assertThat(nutrition).isGreaterThanOrEqualTo(0);
            assertThat(posture).isGreaterThan(nutrition);
            assertThat(objective).isGreaterThan(posture);
            assertThat(value).contains("Lịch duy nhất được phép dùng: Thứ 2 MORNING 06:00-07:00 GYM");
            assertThat(value).contains("1) CHẾ ĐỘ DINH DƯỠNG và LỊCH TẬP LUYỆN");
        }
    }

    @Test
    void retriesOnceWhenModelReturnsTruncatedJson() {
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class)))
                .thenReturn("{\"title\":\"Lộ trình\",\"overview\":\"Mô")
                .thenReturn("""
                        {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":["Dừng nếu đau."]}
                        """);

        GeminiRoadmapResponse response = service.plan(new GeminiRoadmapRequest("Tập nhẹ", 1, null, null));

        assertThat(response.title()).isEqualTo("Lộ trình");
        verify(client, times(2)).generateJson(anyString(), any(), any(GeminiClient.Options.class));
    }

    @Test
    void oneTimedOutOptionDoesNotFailTheWholePreview() {
        when(client.isConfigured()).thenReturn(true);
        String ok = """
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":["Dừng nếu đau."]}
                """;
        // 3 phương án chạy song song: đúng 1 lần gọi quá thời gian, hai lần còn lại xong.
        var calls = new java.util.concurrent.atomic.AtomicInteger();
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenAnswer(invocation -> {
            if (calls.incrementAndGet() == 2) throw new GeminiException(GeminiException.Kind.TIMEOUT, "Gemini request timed out.");
            return ok;
        });

        List<GeminiRoadmapResponse> options = service.planOptions(new GeminiRoadmapRequest("Tập nhẹ", 1, null, null));

        // Vẫn đủ 3 phương án (phương án lỗi được thay bằng phương án thành công) thay vì cả lượt báo 503.
        assertThat(options).hasSize(3).allSatisfy(option -> assertThat(option.title()).isEqualTo("Lộ trình"));
    }

    private void verifyNoInteractionsAfterConfigurationCheck() {
        verify(client, never()).generateJson(anyString(), any(), any(GeminiClient.Options.class));
    }

    @Test
    void keepsOnlyTrustedExternalReferences() {
        when(client.generateJson(anyString(), any(), any(GeminiClient.Options.class))).thenReturn("""
                {"title":"Lộ trình","overview":"Mô tả.","weeklyPlan":["Tuần 1"],"safetyNotes":["Dừng nếu đau."],
                 "references":[
                   {"title":"WHO physical activity","organization":"WHO","url":"https://www.who.int/news-room/fact-sheets/detail/physical-activity"},
                   {"title":"Blog lạ","url":"https://random-blog.example.com/bai-viet"},
                   {"title":"Không https","url":"http://www.cdc.gov/physicalactivity"}
                 ]}
                """);

        GeminiRoadmapResponse response = service.plan(new GeminiRoadmapRequest("Tập nhẹ", 1, null, null));

        assertThat(response.references()).hasSize(1);
        assertThat(response.references().get(0).kind()).isEqualTo("EXTERNAL");
        assertThat(response.references().get(0).url()).startsWith("https://www.who.int/");
    }

    @Test
    void allowsFourExternalSourcesPerSportAndSkipsDuplicates() {
        var mapper = new ObjectMapper();
        var output = mapper.createObjectNode();
        var references = output.putArray("references");
        for (int index = 0; index < 6; index++) {
            references.addObject().put("title", "Bơi lội an toàn " + index).put("url", "https://www.cdc.gov/swimming/" + index);
        }
        references.addObject().put("title", "Bơi lội an toàn 0").put("url", "https://www.cdc.gov/swimming/0");
        references.addObject().put("title", "Hướng dẫn tập gym").put("url", "https://www.acsm.org/gym");
        var request = new GeminiRoadmapRequest("Tập nhẹ", 1, null, null, List.of(
                new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(6, 30), "OTHER", "bơi lội"),
                new RoadmapSlotRequest(2, "MORNING", LocalTime.of(6, 0), LocalTime.of(6, 30), "GYM", "Tập luyện")));

        List<RoadmapReference> external = GeminiCoachService.externalReferences(output, request);

        // 4 nguồn bơi (tối đa) + 1 nguồn gym, không lặp URL.
        assertThat(external).hasSize(5);
        assertThat(external).extracting(RoadmapReference::url).doesNotHaveDuplicates();
        assertThat(external.stream().filter(reference -> reference.url().contains("swimming"))).hasSize(4);
    }

    @Test
    void keepsOnlyReferencesMatchingScheduledActivity() {        Map<String, String> activities = GeminiCoachService.scheduledActivities(
                new GeminiRoadmapRequest("Tập nhẹ", 1, null, null,
                        List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(6, 30), "OTHER", "bơi lội"))));

        assertThat(GeminiCoachService.matchesActivity("Hướng dẫn bơi lội an toàn", "https://www.cdc.gov/swimming", activities)).isTrue();
        assertThat(GeminiCoachService.matchesActivity("Hướng dẫn tập gym", "https://www.acsm.org/gym", activities)).isFalse();
        // Người dùng đã chọn môn cụ thể: nguồn chung không nói môn nào cũng bị bỏ.
        assertThat(GeminiCoachService.matchesActivity("WHO physical activity", "https://www.who.int/physical-activity", activities)).isFalse();
    }

    @Test
    void ignoresDefaultGymTypeWhenActivityIsSwimming() {
        Map<String, String> activities = GeminiCoachService.scheduledActivities(
                new GeminiRoadmapRequest("Tập nhẹ", 1, null, null,
                        List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(6, 30), "GYM", "bơi lội"))));

        assertThat(GeminiCoachService.matchesActivity("Hướng dẫn tập Gym đúng cách", "https://www.acsm.org/gym", activities)).isFalse();
        assertThat(GeminiCoachService.matchesActivity("Hướng dẫn bơi lội an toàn", "https://www.cdc.gov/swimming", activities)).isTrue();
    }

    @Test
    void trustedUrlCheckRejectsLookalikeDomains() {        assertThat(GeminiCoachService.isTrustedUrl("https://cdc.gov/x")).isTrue();
        assertThat(GeminiCoachService.isTrustedUrl("https://www.nhs.uk/conditions/")).isTrue();
        assertThat(GeminiCoachService.isTrustedUrl("https://fakewho.int/x")).isFalse();
        assertThat(GeminiCoachService.isTrustedUrl("https://who.int.evil.com/x")).isFalse();
        assertThat(GeminiCoachService.isTrustedUrl("not a url")).isFalse();
    }

    private static RoadmapDayDetail.ExerciseDetail exercise(String name, int sets, String reps, Integer minutes) {
        return new RoadmapDayDetail.ExerciseDetail(name, sets, reps, "60 giây", "", null, null, minutes);
    }

    @Test
    void fillsNonCardioSessionToTheFullSlotDuration() {
        // AI chỉ trả 1 bài 6 phút cho khung 30 phút → backend phải bù đủ khung giờ.
        List<RoadmapDayDetail.ExerciseDetail> filled = GeminiCoachService.fillToSlotDuration(
                List.of(exercise("Squat", 3, "12 lần", 6)), "GYM", 30);

        assertThat(GeminiCoachService.plannedMinutes(filled)).isGreaterThanOrEqualTo(30);
        // Có khởi động mở đầu và giãn cơ kết thúc.
        assertThat(filled.get(0).name()).contains("Khởi động");
        assertThat(filled.get(filled.size() - 1).name()).contains("Giãn cơ");
    }

    @Test
    void longerSlotGetsLongerSession() {
        List<RoadmapDayDetail.ExerciseDetail> shortSlot = GeminiCoachService.fillToSlotDuration(
                List.of(exercise("Plank", 3, "40 giây", 3)), "STRENGTH", 20);
        List<RoadmapDayDetail.ExerciseDetail> longSlot = GeminiCoachService.fillToSlotDuration(
                List.of(exercise("Plank", 3, "40 giây", 3)), "STRENGTH", 60);

        assertThat(GeminiCoachService.plannedMinutes(longSlot)).isGreaterThan(GeminiCoachService.plannedMinutes(shortSlot));
        assertThat(GeminiCoachService.plannedMinutes(longSlot)).isGreaterThanOrEqualTo(60);
    }

    @Test
    void runningSessionGetsDistanceMetricsAndPhases() {
        List<RoadmapDayDetail.ExerciseDetail> running = List.of(exercise("Chạy bộ", 1, "30 phút", 30));

        List<RoadmapDayDetail.ExerciseDetail> normalized = GeminiCoachService.fillToSlotDuration(running, "RUNNING", 30);

        // Môn cự ly vẫn được chuẩn hoá: có khởi động/thả lỏng và bài chính có km + tốc độ khớp thời gian.
        assertThat(normalized.get(0).name()).contains("Khởi động");
        assertThat(normalized.get(normalized.size() - 1).name()).contains("Giãn cơ");
        assertThat(normalized).anySatisfy(item -> {
            assertThat(item.distanceKm()).isNotNull().isGreaterThan(0);
            assertThat(item.speedKmh()).isNotNull().isGreaterThan(0);
            assertThat(item.durationMinutes()).isNotNull().isGreaterThan(0);
        });
    }

    @Test
    void keepsExistingWarmupAndCooldownInsteadOfDuplicating() {
        List<RoadmapDayDetail.ExerciseDetail> filled = GeminiCoachService.fillToSlotDuration(
                List.of(exercise("Khởi động toàn thân", 1, "5 phút", 5), exercise("Deadlift", 3, "8 lần", 6), exercise("Giãn cơ toàn thân", 1, "5 phút", 5)),
                "GYM", 30);

        assertThat(filled.stream().filter(item -> item.name().contains("Khởi động"))).hasSize(1);
        assertThat(filled.stream().filter(item -> item.name().contains("Giãn cơ"))).hasSize(1);
        assertThat(GeminiCoachService.plannedMinutes(filled)).isGreaterThanOrEqualTo(30);
    }
}
