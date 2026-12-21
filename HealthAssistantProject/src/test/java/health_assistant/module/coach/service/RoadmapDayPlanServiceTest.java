package health_assistant.module.coach.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.NutritionMealTime;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.coach.entity.RoadmapPreview;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapPreviewRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.repository.DoctorReviewRequestRepository;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class RoadmapDayPlanServiceTest {
    private final RoadmapPreviewRepository previewRepository = mock(RoadmapPreviewRepository.class);
    private final RoadmapRecordRepository roadmapRepository = mock(RoadmapRecordRepository.class);
    private final DoctorReviewRequestRepository requestRepository = mock(DoctorReviewRequestRepository.class);
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();
    private final GeminiCoachService geminiCoachService = mock(GeminiCoachService.class);
    private final RoadmapPlanSlotRepository slotRepository = mock(RoadmapPlanSlotRepository.class);
    private final RoadmapDayPlanService service = new RoadmapDayPlanService(previewRepository, roadmapRepository, requestRepository, geminiCoachService, objectMapper, slotRepository);

    private final RoadmapDayDetail monday = new RoadmapDayDetail(1, null, "Thân trên", "Tay, vai", 40,
            List.of(new RoadmapDayDetail.ExerciseDetail("Bench Press", 3, "12 lần", "60 giây", "Giữ lưng thẳng")), "Khởi động 5 phút", "Dừng khi đau",
            "06:00", "07:00");

    @Test
    void generatesAndStoresDetailsForTheSelectedOption() {
        RoadmapPreview preview = preview();
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));
        when(geminiCoachService.dayDetails(any(), any())).thenReturn(List.of(monday));

        List<RoadmapDayDetail> details = service.generate("preview-id", 41L, 1, request());

        assertThat(details).containsExactly(monday);
        assertThat(preview.getDayDetailsJson()).contains("Bench Press");
        verify(previewRepository).save(preview);
    }

    @Test
    void rejectsInvalidOptionIndex() {
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview()));

        assertThatThrownBy(() -> service.generate("preview-id", 41L, 3, request()))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("không hợp lệ");
        verifyNoInteractions(geminiCoachService);
    }

    @Test
    void refusesToGenerateOnConsumedPreview() {
        RoadmapPreview preview = preview();
        preview.setConsumedAt(Instant.now());
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));

        assertThatThrownBy(() -> service.generate("preview-id", 41L, 0, request()))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("đã được sử dụng");
    }

    @Test
    void confirmAttachesDetailsToTheOpenDoctorRequest() {
        RoadmapPreview preview = preview();
        preview.setReviewRequestId(7L);
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"sessionName\":\"Thân trên\",\"focus\":\"Tay\",\"estimatedMinutes\":40,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        DoctorReviewRequest request = new DoctorReviewRequest();
        request.setId(7L);
        request.setUserId(41L);
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));
        when(requestRepository.findById(7L)).thenReturn(Optional.of(request));

        assertThat(service.confirm("preview-id", 41L)).contains(7L);
        assertThat(request.getDayDetailsJson()).contains("Thân trên");
        assertThat(preview.getConsumedAt()).isNotNull();
    }

    @Test
    void confirmRequiresGeneratedDetails() {
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview()));

        assertThatThrownBy(() -> service.confirm("preview-id", 41L))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("Chưa có lịch tập");
    }

    @Test
    void rejectsConfirmationWhenDetailsDoNotMatchTheRegisteredSchedule() {
        RoadmapPreview preview = preview();
        // Người dùng đăng ký 3 khung giờ (Thứ 2 sáng/chiều/tối) nhưng lịch chi tiết chỉ có 1 buổi sáng → không cho xác nhận.
        preview.setScheduleJson("[{\"dayOfWeek\":1,\"sessionPeriod\":\"MORNING\",\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"},"
                + "{\"dayOfWeek\":1,\"sessionPeriod\":\"AFTERNOON\",\"startTime\":\"14:00\",\"endTime\":\"14:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"},"
                + "{\"dayOfWeek\":1,\"sessionPeriod\":\"EVENING\",\"startTime\":\"19:00\",\"endTime\":\"19:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"}]");
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"sessionName\":\"Sáng\",\"focus\":\"Toàn thân\",\"estimatedMinutes\":30,\"exercises\":[{\"name\":\"Squat\",\"sets\":3,\"reps\":\"10 lần\",\"restSeconds\":\"60 giây\",\"note\":\"\"}],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));

        assertThatThrownBy(() -> service.confirm("preview-id", 41L))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("chưa khớp lịch đã đăng ký").hasMessageContaining("thiếu 2 buổi");
    }

    @Test
    void acceptsConfirmationWhenEverySlotHasASession() {
        RoadmapPreview preview = preview();
        preview.setScheduleJson("[{\"dayOfWeek\":1,\"sessionPeriod\":\"MORNING\",\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"},"
                + "{\"dayOfWeek\":1,\"sessionPeriod\":\"EVENING\",\"startTime\":\"19:00\",\"endTime\":\"19:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"}]");
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"sessionName\":\"Sáng\",\"focus\":\"Toàn thân\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"},"
                + "{\"dayOfWeek\":1,\"startTime\":\"19:00\",\"endTime\":\"19:30\",\"sessionName\":\"Tối\",\"focus\":\"Toàn thân\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));

        assertThat(service.confirm("preview-id", 41L)).isEmpty();
        assertThat(preview.getConsumedAt()).isNotNull();
    }

    @Test
    void doctorCanOnlyReadDetailsOfOwnRequest() {
        DoctorReviewRequest request = new DoctorReviewRequest();
        request.setId(7L);
        request.setUserId(41L);
        request.setAssignedDoctorId(20L);
        request.setDayDetailsJson("[]");
        when(requestRepository.findById(7L)).thenReturn(Optional.of(request));

        assertThat(service.detailsOfRequestForDoctor(7L, 20L)).isEmpty();
        assertThatThrownBy(() -> service.detailsOfRequestForDoctor(7L, 99L))
                .hasMessageContaining("Không tìm thấy yêu cầu được giao");
    }

    @Test
    void blocksActivationWhenGeneratedScheduleExceedsTheUserSelection() {
        RoadmapPreview preview = preview();
        preview.setScheduleJson("[{\"dayOfWeek\":1,\"sessionPeriod\":\"MORNING\",\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"activityType\":\"GYM\",\"activity\":\"Tập\"}]");
        // Lịch chi tiết còn thêm buổi tối thứ 2 mà người dùng không đăng ký → AI vượt quá lịch đã chọn.
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"sessionName\":\"Sáng\",\"focus\":\"\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"},"
                + "{\"dayOfWeek\":1,\"startTime\":\"19:00\",\"endTime\":\"19:30\",\"sessionName\":\"Tối\",\"focus\":\"\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));

        assertThatThrownBy(() -> service.validatePreview("preview-id", 41L))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("thừa 1 buổi");
    }

    @Test
    void copiesConfirmedDetailsToTheActivatedRoadmap() {
        RoadmapPreview preview = preview();
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"sessionName\":\"Sáng\",\"focus\":\"\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        RoadmapRecord roadmap = new RoadmapRecord();
        roadmap.setId(9L);
        roadmap.setUserId(41L);
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));
        when(roadmapRepository.findByIdAndUserId(9L, 41L)).thenReturn(Optional.of(roadmap));

        service.attachToRoadmap("preview-id", 41L, 9L);

        assertThat(roadmap.getDayDetailsJson()).contains("Sáng");
        verify(roadmapRepository).save(roadmap);
    }

    @Test
    void fillsRealDatesFromTheRoadmapStartDate() {
        // Bắt đầu thứ 4 2026-01-07: thứ 2 phải là ngày kế tiếp (12/01), không rơi về tuần trước.
        var details = service.withDates(List.of(
                new RoadmapDayDetail(1, null, "Thứ 2", "", 30, List.of(), "", ""),
                new RoadmapDayDetail(3, null, "Thứ 4", "", 30, List.of(), "", "")), java.time.LocalDate.of(2026, 1, 7));
        assertThat(details).extracting(RoadmapDayDetail::date).containsExactly("2026-01-12", "2026-01-07");
    }

    @Test
    void dropsEntriesOutsideTheRoadmapDateRange() {
        // Lộ trình 1 tuần bắt đầu Chủ nhật 20/12: buổi tập của ngày 27/12 (tuần sau) không thuộc lộ trình,
        // nhưng bữa ăn của ngày cuối khoảng (26/12) đã được chọn nên vẫn phải hiện.
        var details = service.withinRoadmapRange(List.of(
                new RoadmapDayDetail(7, "2026-12-20", "Chủ nhật", "", 30, List.of(), "", ""),
                new RoadmapDayDetail(7, "2026-12-27", "Chủ nhật sau", "", 30, List.of(), "", ""),
                new RoadmapDayDetail(6, "2026-12-26", "Bữa sáng", "", 0, List.of(), "", "", "07:00", null),
                new RoadmapDayDetail(2, null, "Theo thứ", "", 30, List.of(), "", "")), java.time.LocalDate.of(2026, 12, 20), 1);

        assertThat(details).extracting(RoadmapDayDetail::date).containsExactly("2026-12-20", "2026-12-26", null);
    }

    @Test
    void addsNutritionOnlyDaysWithMeals() {
        var monday = new RoadmapDayDetail(1, "2026-01-05", "Thân trên", "", 40, List.of(), "", "", "06:00", "06:30", List.of(), List.of());
        var result = service.withNutritionDays(List.of(monday), List.of("2026-01-05", "2026-01-07"), "Chế độ dinh dưỡng: Giảm cân vào Thứ 2 05/01, Thứ 4 07/01.");

        // Buổi tập thứ 2 rồi 3 bữa thứ 2 (07/12/18:30), sau đó 3 bữa thứ 4: mỗi bữa là một mục riêng, xếp theo giờ.
        assertThat(result).extracting(RoadmapDayDetail::date)
                .containsExactly("2026-01-05", "2026-01-05", "2026-01-05", "2026-01-05", "2026-01-07", "2026-01-07", "2026-01-07");
        assertThat(result.subList(1, 4)).extracting(RoadmapDayDetail::sessionName).containsExactly("Bữa sáng", "Bữa trưa", "Bữa tối");
        assertThat(result.subList(1, 4)).extracting(RoadmapDayDetail::startTime).containsExactly("07:00", "12:00", "18:30");
        // Bữa sáng 07:00 ngay sau buổi tập 06:00–06:30 → ghi rõ "Sau tập 30 phút" và gợi ý món hồi phục.
        assertThat(result.get(1).meals()).hasSize(1);
        assertThat(result.get(1).meals().get(0)).startsWith("07:00 · Bữa sáng (Sau tập 30 phút)").contains("đạm + carb");
        assertThat(result.get(5).endTime()).isNull();
    }

    @Test
    void detailsOfRoadmapIncludesNutritionDaysEvenWithoutWorkouts() {
        RoadmapRecord roadmap = new RoadmapRecord();
        roadmap.setId(9L);
        roadmap.setUserId(41L);
        roadmap.setStartDate(java.time.LocalDate.of(2026, 1, 5));
        roadmap.setNutritionDatesJson("[\"2026-01-07\"]");
        roadmap.setNutritionPlan("Chế độ dinh dưỡng: Cân bằng");
        when(roadmapRepository.findByIdAndUserId(9L, 41L)).thenReturn(Optional.of(roadmap));

        var details = service.detailsOfRoadmap(9L, 41L);

        assertThat(details).extracting(RoadmapDayDetail::date)
                .containsExactly("2026-01-07", "2026-01-07", "2026-01-07");
        assertThat(details).extracting(RoadmapDayDetail::startTime).containsExactly("07:00", "12:00", "18:30");
        assertThat(details).allSatisfy(day -> assertThat(day.meals()).hasSize(1));
    }

    @Test
    void doesNotDuplicateMealsWhenAppliedAgain() {
        // attachToRoadmap đã chèn bữa ăn vào JSON lưu; đọc lại chạy withNutritionDays lần nữa không được nhân đôi bữa.
        var once = service.withNutritionDays(List.of(), List.of("2026-01-07"), "Chế độ dinh dưỡng: Cân bằng");
        var twice = service.withNutritionDays(once, List.of("2026-01-07"), "Chế độ dinh dưỡng: Cân bằng");

        assertThat(once).hasSize(3);
        assertThat(twice).hasSize(3);
        assertThat(twice).extracting(RoadmapDayDetail::sessionName).containsExactly("Bữa sáng", "Bữa trưa", "Bữa tối");
    }

    @Test
    void usesTheMealTimesTheUserChose() {
        var result = service.withNutritionDays(List.of(), List.of("2026-01-07"), "Chế độ dinh dưỡng: Cân bằng",
                List.of(new NutritionMealTime("2026-01-07", "06:30", "11:45", "19:15")));

        assertThat(result).extracting(RoadmapDayDetail::meals).allSatisfy(meal -> assertThat(meal).hasSize(1));
        assertThat(result).extracting(item -> item.meals().get(0))
                .allMatch(text -> text.startsWith("06:30 · Bữa sáng") || text.startsWith("11:45 · Bữa trưa") || text.startsWith("19:15 · Bữa tối"));
    }

    @Test
    void fallsBackToDefaultMealTimesWhenMissingOrInvalid() {
        var result = service.withNutritionDays(List.of(), List.of("2026-01-07", "2026-01-08"), "Chế độ dinh dưỡng: Cân bằng",
                List.of(new NutritionMealTime("2026-01-07", "6h", null, "18:00")));

        assertThat(result.get(0).meals()).hasSize(1);
        assertThat(result.get(0).meals().get(0)).startsWith("07:00 · Bữa sáng");
        assertThat(result.get(2).meals().get(0)).startsWith("18:00 · Bữa tối");
        // Ngày không có giờ riêng vẫn dùng mặc định.
        assertThat(result.get(5).meals().get(0)).startsWith("18:30 · Bữa tối");
    }

    @Test
    void previewDetailsIncludeNutritionDaysAndMealTimes() {
        RoadmapPreview preview = preview();
        preview.setDayDetailsJson("[{\"dayOfWeek\":1,\"date\":\"2026-01-05\",\"startTime\":\"06:00\",\"endTime\":\"06:30\",\"sessionName\":\"Sáng\",\"focus\":\"\",\"estimatedMinutes\":30,\"exercises\":[],\"guidance\":\"\",\"safetyNote\":\"\"}]");
        preview.setNutritionDatesJson("[\"2026-01-05\",\"2026-01-07\"]");
        preview.setNutritionPlan("Chế độ dinh dưỡng: Giảm cân");
        preview.setNutritionMealTimesJson("[{\"date\":\"2026-01-07\",\"breakfast\":\"08:00\",\"lunch\":\"12:30\",\"dinner\":\"19:00\"}]");
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));

        var details = service.details("preview-id", 41L);

        assertThat(details).extracting(RoadmapDayDetail::date)
                .containsExactly("2026-01-05", "2026-01-05", "2026-01-05", "2026-01-05", "2026-01-07", "2026-01-07", "2026-01-07");
        // Buổi tập 06:00 đứng trước bữa sáng; ngày 07/01 chỉ có bữa ăn với giờ người dùng chọn.
        assertThat(details.get(4).sessionName()).isEqualTo("Bữa sáng");
        assertThat(details.get(6).meals().get(0)).startsWith("19:00 · Bữa tối");
    }

    @Test
    void generateReturnsNutritionDaysForTheFinalStep() {
        RoadmapPreview preview = preview();
        preview.setNutritionDatesJson("[\"2026-01-07\"]");
        preview.setNutritionPlan("Chế độ dinh dưỡng: Giảm cân");
        preview.setNutritionMealTimesJson("[{\"date\":\"2026-01-07\",\"breakfast\":\"08:00\",\"lunch\":\"12:30\",\"dinner\":\"19:00\"}]");
        when(previewRepository.findByIdAndUserId("preview-id", 41L)).thenReturn(Optional.of(preview));
        when(geminiCoachService.dayDetails(any(), any())).thenReturn(List.of(monday));
        var request = new GeminiRoadmapRequest("Giảm cân", 4, "160cm", "",
                List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(7, 0), "GYM", "Tập luyện")), List.of(),
                null, "Chế độ dinh dưỡng: Giảm cân", List.of("2026-01-07"),
                List.of(new NutritionMealTime("2026-01-07", "08:00", "12:30", "19:00")));

        var details = service.generate("preview-id", 41L, 1, request);

        assertThat(details).extracting(RoadmapDayDetail::date)
                .containsExactly(null, "2026-01-07", "2026-01-07", "2026-01-07");
        assertThat(details.get(3).meals().get(0)).startsWith("19:00 · Bữa tối");
        // Chỉ lịch tập được lưu; ngày ăn ghép lại khi đọc để không lẫn vào đối chiếu khung giờ.
        assertThat(preview.getDayDetailsJson()).contains("Thân trên").doesNotContain("Bữa sáng");
        assertThat(service.details("preview-id", 41L)).extracting(RoadmapDayDetail::date)
                .containsExactly(null, "2026-01-07", "2026-01-07", "2026-01-07");
        // Bữa ăn không bị coi là buổi thừa khi đối chiếu lịch đã chọn (mục không có endTime bị bỏ qua).
        service.validatePreview("preview-id", 41L);
    }

    @Test
    void everyMealHasThreeOptionsEvenWithoutAiOptions() {
        var result = service.withNutritionDays(List.of(), List.of("2026-01-07"), "Chế độ dinh dưỡng: Cân bằng");

        assertThat(result).hasSize(3).allSatisfy(meal -> {
            assertThat(meal.mealOptions()).hasSize(3);
            assertThat(meal.mealOptions()).extracting(RoadmapDayDetail.MealOption::name).doesNotHaveDuplicates();
            assertThat(meal.selectedMeal()).isNull();
        });
    }

    @Test
    void mealOptionsStayOnMealEntriesOnly() {
        var session = new RoadmapDayDetail(1, "2026-01-05", "Tập sáng", "", 30, List.of(), "", "", "06:00", "06:30")
                .withMealOptions(List.of(new RoadmapDayDetail.MealOption("Chuối + sữa", "Trước tập", 210d, 8d, 38d, 4d)));

        var result = service.withNutritionDays(List.of(session), List.of("2026-01-05"), "Chế độ dinh dưỡng: Cân bằng");

        // Buổi tập không mang theo 3 món của bữa ăn; mỗi bữa tự có 3 món gợi ý.
        assertThat(result.get(0).sessionName()).isEqualTo("Tập sáng");
        assertThat(result.get(0).mealOptions()).isEmpty();
        assertThat(result.subList(1, 4)).extracting(RoadmapDayDetail::sessionName).containsExactly("Bữa sáng", "Bữa trưa", "Bữa tối");
        assertThat(result.subList(1, 4)).allSatisfy(meal -> assertThat(meal.mealOptions()).hasSize(3));
    }

    @Test
    void blocksMealSelectionUntilTheRoadmapIsApproved() {
        RoadmapRecord roadmap = new RoadmapRecord();
        roadmap.setId(9L);
        roadmap.setUserId(41L);
        roadmap.setStatus("PENDING_REVIEW");
        when(roadmapRepository.findByIdAndUserId(9L, 41L)).thenReturn(Optional.of(roadmap));

        assertThatThrownBy(() -> service.selectMeal(9L, 41L, "2026-01-07", "Bữa sáng", "Cơm gà"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("chưa được duyệt");
        verify(roadmapRepository, never()).save(any());
    }

    @Test
    void savesAndAppliesTheChosenMealOnAnActiveRoadmap() {
        RoadmapRecord roadmap = new RoadmapRecord();
        roadmap.setId(9L);
        roadmap.setUserId(41L);
        roadmap.setStatus("ACTIVE");
        roadmap.setStartDate(java.time.LocalDate.of(2026, 1, 5));
        roadmap.setNutritionDatesJson("[\"2026-01-07\"]");
        roadmap.setNutritionPlan("Chế độ dinh dưỡng: Cân bằng");
        when(roadmapRepository.findByIdAndUserId(9L, 41L)).thenReturn(Optional.of(roadmap));

        var details = service.selectMeal(9L, 41L, "2026-01-07", "Bữa sáng", "Yến mạch + sữa + chuối");

        assertThat(details.stream().filter(item -> "Bữa sáng".equals(item.sessionName())).findFirst().orElseThrow().selectedMeal())
                .isEqualTo("Yến mạch + sữa + chuối");
        assertThat(roadmap.getMealSelectionsJson()).contains("Bữa sáng").contains("Yến mạch + sữa + chuối");
        // Đọc lại lộ trình vẫn thấy món đã chọn.
        var reloaded = service.detailsOfRoadmap(9L, 41L);
        assertThat(reloaded.stream().filter(item -> "Bữa sáng".equals(item.sessionName())).findFirst().orElseThrow().selectedMeal())
                .isEqualTo("Yến mạch + sữa + chuối");
    }

    @Test
    void rejectsAMealThatIsNotAmongTheSuggestions() {
        RoadmapRecord roadmap = new RoadmapRecord();
        roadmap.setId(9L);
        roadmap.setUserId(41L);
        roadmap.setStatus("ACTIVE");
        roadmap.setNutritionDatesJson("[\"2026-01-07\"]");
        when(roadmapRepository.findByIdAndUserId(9L, 41L)).thenReturn(Optional.of(roadmap));

        assertThatThrownBy(() -> service.selectMeal(9L, 41L, "2026-01-07", "Bữa sáng", "Món không có"))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("không có trong gợi ý");
    }

    @Test
    void doctorEditKeepsUserScheduleAndTimesEvenWhenAppSendsNewOnes() {
        requestWithDays(List.of(monday));
        // App gửi cùng buổi (cùng thứ + giờ) nhưng kèm giờ/thứ/ngày/số phút muốn đổi và đổi nội dung.
        var edited = new RoadmapDayDetail(1, "2099-01-01", "Buổi bác sĩ sửa", "Chân", 90,
                List.of(new RoadmapDayDetail.ExerciseDetail("Squat nhẹ", 2, "10 lần", "45 giây", "Giữ gối")), "", "",
                "06:00", "07:00", List.of(), List.of(), List.of(), null, "STRENGTH", null, null);

        List<RoadmapDayDetail> saved = service.doctorEditRequestDays(1L, 20L, List.of(edited));

        assertThat(saved).hasSize(1);
        var day = saved.get(0);
        assertThat(day.sessionName()).isEqualTo("Buổi bác sĩ sửa");
        assertThat(day.exercises().get(0).name()).isEqualTo("Squat nhẹ");
        assertThat(day.dayOfWeek()).isEqualTo(1);
        assertThat(day.startTime()).isEqualTo(monday.startTime());
        assertThat(day.endTime()).isEqualTo(monday.endTime());
        assertThat(day.estimatedMinutes()).isEqualTo(monday.estimatedMinutes());
        assertThat(day.date()).isEqualTo(monday.date());
    }

    @Test
    void doctorEditIgnoresEntriesThatDoNotMatchAUserSession() {
        requestWithDays(List.of(monday));
        // Buổi lạ (thứ/giờ khác) không thể thêm vào lịch của người dùng.
        var strange = new RoadmapDayDetail(3, null, "Lạ", "x", 10, List.of(), "", "", "20:00", "21:00");
        assertThat(service.doctorEditRequestDays(1L, 20L, List.of(strange))).isEqualTo(List.of(monday));
    }

    @Test
    void doctorEditRequiresContent() {
        requestWithDays(List.of(monday));
        assertThatThrownBy(() -> service.doctorEditRequestDays(1L, 20L, List.of()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void doctorEditIsRejectedWhenRequestIsNotOpenOrNotAssigned() {
        DoctorReviewRequest request = requestWithDays(List.of(monday));
        request.setStatus("COMPLETED");
        assertThatThrownBy(() -> service.doctorEditRequestDays(1L, 20L, List.of(monday)))
                .isInstanceOf(IllegalArgumentException.class);
        request.setStatus("IN_REVIEW");
        assertThatThrownBy(() -> service.doctorEditRequestDays(1L, 99L, List.of(monday)))
                .isInstanceOf(jakarta.persistence.EntityNotFoundException.class);
    }

    @Test
    void doctorAiReviseUsesStoredSlotsAndKeepsUserTimes() {
        requestWithDays(List.of(monday));
        var aiDay = new RoadmapDayDetail(1, null, "Buổi AI sửa", "Toàn thân", 20, List.of(), "Nhẹ nhàng", "",
                "06:00", "23:30", List.of(), List.of(), List.of(), null, "MOBILITY", null, null);
        when(geminiCoachService.dayDetails(any(), any())).thenReturn(List.of(aiDay));

        List<RoadmapDayDetail> saved = service.doctorAiReviseRequestDays(1L, 20L, "Giảm cường độ");

        assertThat(saved).hasSize(1);
        assertThat(saved.get(0).sessionName()).isEqualTo("Buổi AI sửa");
        assertThat(saved.get(0).startTime()).isEqualTo(monday.startTime());
        assertThat(saved.get(0).dayOfWeek()).isEqualTo(monday.dayOfWeek());
        org.mockito.ArgumentCaptor<GeminiRoadmapRequest> sent = org.mockito.ArgumentCaptor.forClass(GeminiRoadmapRequest.class);
        verify(geminiCoachService).dayDetails(sent.capture(), any());
        // Khung giờ gửi AI lấy từ lịch đã lưu, không phải từ AI.
        assertThat(sent.getValue().schedule().get(0).startTime()).isEqualTo(LocalTime.of(6, 0));
        assertThat(sent.getValue().restrictions()).contains("Giảm cường độ");
    }

    /** Yêu cầu đang mở, đã giao cho bác sĩ 20, có lịch chi tiết đã lưu. */
    private DoctorReviewRequest requestWithDays(List<RoadmapDayDetail> days) {
        DoctorReviewRequest request = new DoctorReviewRequest();
        request.setId(1L);
        request.setUserId(41L);
        request.setAssignedDoctorId(20L);
        request.setStatus("IN_REVIEW");
        try { request.setDayDetailsJson(objectMapper.writeValueAsString(days)); }
        catch (Exception exception) { throw new IllegalStateException(exception); }
        when(requestRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(request));
        return request;
    }

    private RoadmapPreview preview() {        RoadmapPreview preview = new RoadmapPreview();
        preview.setId("preview-id");
        preview.setUserId(41L);
        preview.setExpiresAt(Instant.now().plusSeconds(600));
        preview.setOptionsJson("""
                [{"title":"Plan 1","overview":"One","weeklyPlan":["Week 1"],"safetyNotes":["Stop"],"source":"gemini"},
                 {"title":"Plan 2","overview":"Two","weeklyPlan":["Week 1"],"safetyNotes":["Stop"],"source":"gemini"},
                 {"title":"Plan 3","overview":"Three","weeklyPlan":["Week 1"],"safetyNotes":["Stop"],"source":"gemini"}]
                """);
        return preview;
    }

    private GeminiRoadmapRequest request() {
        return new GeminiRoadmapRequest("Giảm cân", 4, "160cm", "", List.of(new RoadmapSlotRequest(1, "MORNING", LocalTime.of(6, 0), LocalTime.of(7, 0), "GYM", "Tập luyện")), List.of());
    }
}
