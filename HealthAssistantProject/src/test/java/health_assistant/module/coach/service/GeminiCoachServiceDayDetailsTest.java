package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.NutritionMealTime;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import org.junit.jupiter.api.Test;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/** Lịch chi tiết phải đi đúng từng khung giờ người dùng đã chọn ở bước 4 (không gộp buổi, không đổi giờ). */
class GeminiCoachServiceDayDetailsTest {
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void labelsDaysWithVietnameseWeekdayNames() {
        assertThat(GeminiCoachService.dayLabel(1)).isEqualTo("Thứ 2");
        assertThat(GeminiCoachService.dayLabel(6)).isEqualTo("Thứ 7");
        assertThat(GeminiCoachService.dayLabel(7)).isEqualTo("Chủ nhật");
    }

    @Test
    void normalizesTimesFromTheModel() {
        assertThat(GeminiCoachService.normalizeTime("6:00")).isEqualTo("06:00");
        assertThat(GeminiCoachService.normalizeTime("19:00:00")).isEqualTo("19:00");
        assertThat(GeminiCoachService.normalizeTime("")).isEmpty();
        assertThat(GeminiCoachService.normalizeTime("abc")).isEmpty();
    }

    @Test
    void fallbackKeepsTheRegisteredSlotAndItsDuration() {
        RoadmapDayDetail day = GeminiCoachService.fallbackDay(slot(4, "14:00", "14:45"));

        assertThat(day.dayOfWeek()).isEqualTo(4);
        assertThat(day.startTime()).isEqualTo("14:00");
        assertThat(day.endTime()).isEqualTo("14:45");
        assertThat(day.estimatedMinutes()).isEqualTo(45);
        assertThat(day.exercises()).hasSizeGreaterThanOrEqualTo(2);
        assertThat(day.safetyNote()).isNotBlank();
    }

    @Test
    void sevenDaysWithThreeSlotsEachProduceTwentyOneSessionsOfSixHundredThirtyMinutes() {
        List<RoadmapSlotRequest> slots = fullWeek();
        List<RoadmapDayDetail> details = slots.stream().map(GeminiCoachService::fallbackDay).toList();

        assertThat(details).hasSize(21);
        assertThat(details.stream().map(RoadmapDayDetail::dayOfWeek).distinct()).hasSize(7);
        assertThat(details.stream().mapToInt(RoadmapDayDetail::estimatedMinutes).sum()).isEqualTo(630);
        assertThat(details).allSatisfy(day -> assertThat(day.estimatedMinutes()).isEqualTo(30));
    }

    @Test
    void twoDaysTwoSlotsAndThreeDaysOneSlotStayExact() {
        List<RoadmapDayDetail> twoByTwo = List.of(slot(2, "06:00", "06:30"), slot(2, "19:00", "19:30"), slot(5, "06:00", "06:30"), slot(5, "19:00", "19:30"))
                .stream().map(GeminiCoachService::fallbackDay).toList();
        List<RoadmapDayDetail> threeByOne = List.of(slot(1, "07:00", "07:20"), slot(3, "12:00", "12:20"), slot(6, "18:00", "18:20"))
                .stream().map(GeminiCoachService::fallbackDay).toList();

        assertThat(twoByTwo).hasSize(4);
        assertThat(twoByTwo.stream().map(RoadmapDayDetail::dayOfWeek).distinct()).hasSize(2);
        assertThat(threeByOne).hasSize(3);
        assertThat(threeByOne.stream().mapToInt(RoadmapDayDetail::estimatedMinutes).sum()).isEqualTo(60);
    }

    @Test
    void mealTipsFollowTheMealTimesTheUserChose() {
        // Tập 08:30–09:00 với bữa sáng 08:00 → nhắc vừa ăn sáng trong vòng 1,5 giờ; bữa kế tiếp là trưa 12:30.
        var times = List.of(new NutritionMealTime("2026-01-05", "08:00", "12:30", "19:00"));
        var tips = GeminiCoachService.autoMealTips(LocalTime.of(8, 30), LocalTime.of(9, 0), times);

        assertThat(tips).anyMatch(tip -> tip.contains("vừa ăn sáng"));
        assertThat(tips).anyMatch(tip -> tip.contains("12:30"));
        // Không có giờ riêng thì dùng mặc định 7h/12h/18h30 (08:30 cách bữa sáng đúng 90 phút nên chỉ nhắc bữa trưa).
        assertThat(GeminiCoachService.autoMealTips(LocalTime.of(8, 30), LocalTime.of(9, 0), List.of()))
                .anyMatch(tip -> tip.contains("12:00"));
    }

    @Test
    void mealTimesForPicksTheDayMatchingTheWeekday() {
        var times = List.of(new NutritionMealTime("2026-01-05", "08:00", "12:30", "19:00"),
                new NutritionMealTime("2026-01-07", "06:30", "11:00", "18:00"));

        assertThat(GeminiCoachService.mealTimesFor(3, times)).singleElement()
                .satisfies(item -> assertThat(item.breakfast()).isEqualTo("06:30"));
        assertThat(GeminiCoachService.mealTimesFor(6, times)).isEmpty();
    }

    // ===== Khối tài liệu RAG trong prompt lịch chi tiết =====

    @Test
    void ragBlockCarriesAllSportDocumentsWithPriorityRules() {
        String context = "[RAG – Bơi lội – sport_code SWIMMING] Bơi - kỹ thuật – điểm 0.81: Chia lượt ngắn.\n"
                + "[RAG – Bơi lội – sport_code SWIMMING] Bơi - an toàn – điểm 0.72: Không bơi một mình.\n"
                + "[RAG – mọi bộ môn – sport_code ALL] Khung chung: tổng thời lượng là 100%.";

        String block = GeminiCoachService.ragBlock(context);

        assertThat(block).contains("Bơi - kỹ thuật").contains("Bơi - an toàn").contains("Khung chung");
        assertThat(block).contains("Dùng HẾT tài liệu");
        assertThat(block).contains("sport_code của môn").contains("ALL");
    }

    @Test
    void ragBlockFallsBackToGeneralGuidanceWithoutDocuments() {
        String block = GeminiCoachService.ragBlock("");

        assertThat(block).contains("chưa có đoạn tài liệu RAG");
        assertThat(block).doesNotContain("<<<");
    }

    @Test
    void twoArgumentConstructorStillWorksWithoutKnowledgeService() {
        // Test 2 tham số (không có kho tri thức): lịch chi tiết vẫn chạy, prompt chỉ thiếu khối RAG.
        GeminiCoachService service = new GeminiCoachService(mock(GeminiClient.class), objectMapper);
        assertThat(service).isNotNull();
    }

    private static List<RoadmapSlotRequest> fullWeek() {
        List<RoadmapSlotRequest> slots = new ArrayList<>();
        for (int day = 1; day <= 7; day++) {
            slots.add(slot(day, "06:00", "06:30"));
            slots.add(slot(day, "14:00", "14:30"));
            slots.add(slot(day, "19:00", "19:30"));
        }
        return slots;
    }

    private static RoadmapSlotRequest slot(int day, String start, String end) {
        return new RoadmapSlotRequest(day, "MORNING", LocalTime.parse(start), LocalTime.parse(end), "GYM", "Tập luyện");
    }
}
