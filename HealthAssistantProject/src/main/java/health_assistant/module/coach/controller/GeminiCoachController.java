package health_assistant.module.coach.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.coach.dto.*;
import health_assistant.module.coach.service.CoachChatConversationService;
import health_assistant.module.coach.service.GeminiCoachService;
import health_assistant.module.coach.service.RoadmapLifecycleService;
import health_assistant.module.coach.service.RoadmapPreviewService;
import health_assistant.module.coach.service.RoadmapDayPlanService;
import health_assistant.module.coach.service.RoadmapScheduleValidator;
import health_assistant.module.coach.service.WaitForDoctorException;
import health_assistant.module.doctor.dto.RiskRoutingDecision;
import health_assistant.module.doctor.repository.DoctorReviewRepository;
import health_assistant.module.doctor.service.DiseaseRiskAssessmentService;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.utils.ClientUtils;
import health_assistant.utils.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping(ClientUtils.VERSION + "/coach")
@RequiredArgsConstructor
public class GeminiCoachController {
    private final GeminiCoachService geminiCoachService;
    private final CoachChatConversationService conversationService;
    private final UserProfileRepository profileRepository;
    private final RoadmapPreviewService roadmapPreviewService;
    private final RoadmapLifecycleService roadmapLifecycleService;
    private final RoadmapScheduleValidator scheduleValidator;
    private final RoadmapDayPlanService roadmapDayPlanService;
    private final DiseaseRiskAssessmentService riskAssessmentService;
    private final DoctorReviewRepository doctorReviewRepository;
    private final health_assistant.module.coach.service.DoctorRevisionService doctorRevisionService;
    private final health_assistant.module.personalassistant.repository.PersonalAssistantProfileRepository personalProfileRepository;

    @PostMapping("/roadmap")
    public ResponseEntity<DefaultRes<GeminiRoadmapResponse>> roadmap(@Valid @RequestBody GeminiRoadmapRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, geminiCoachService.plan(request)));
    }

    @PostMapping("/roadmap/preview")
    public ResponseEntity<DefaultRes<RoadmapPreviewResponse>> preview(@Valid @RequestBody GeminiRoadmapRequest request) {
        scheduleValidator.validate(request.schedule(), request.weeks(), true);
        Long userId = SecurityUtils.getCurrentUserId();
        var profile = profileRepository.findByUserId(userId).orElse(null);
        // Bắt buộc hoàn thành Hồ sơ sức khoẻ và Cài đặt cá nhân trước khi tạo lộ trình (thiết lập 1 lần).
        if (profile == null) throw new IllegalArgumentException("Hãy hoàn thành Hồ sơ sức khỏe trước khi tạo lộ trình.");
        if (personalProfileRepository.findByUserId(userId).isEmpty()) throw new IllegalArgumentException("Hãy hoàn thành Cài đặt cá nhân trước khi tạo lộ trình.");
        if (!profile.isConsent()) throw new IllegalArgumentException("Cần đồng ý sử dụng dữ liệu hồ sơ trước.");
        if (profile != null && (profile.getHeightCm() == null || profile.getWeightKg() == null))
            throw new IllegalArgumentException("Hãy nhập chiều cao và cân nặng trước khi xem phác thảo.");
        String goal = profile == null ? request.goal() : profile.getGoal();
        // Mục tiêu quá trình + dinh dưỡng người dùng nhập ở wizard vẫn được giữ khi backend thay bằng dữ liệu hồ sơ.
        String objective = request.objective();
        String nutritionPlan = request.nutritionPlan();
        List<String> nutritionDates = request.nutritionDates() == null ? List.of() : request.nutritionDates().stream()
                .filter(java.util.Objects::nonNull).map(String::trim).filter(date -> date.matches("\\d{4}-\\d{2}-\\d{2}"))
                .distinct().sorted().toList();
        // Giờ bữa chỉ giữ cho ngày thực sự áp dụng dinh dưỡng.
        List<NutritionMealTime> nutritionMealTimes = request.nutritionMealTimes() == null ? List.of() : request.nutritionMealTimes().stream()
                .filter(java.util.Objects::nonNull).filter(item -> nutritionDates.contains(item.date())).toList();
        String measurements = profile == null ? request.postureSummary() : measurements(profile);
        String restrictions = profile == null ? request.restrictions() : joinNonBlank("; ", profile.getRestrictions(), profile.getPainAreas());
        String fullText = joinNonBlank("\n", measurements, restrictions);
        Instant profileVersion = profile == null ? Instant.EPOCH : profile.getUpdatedAt();
        // Không tin danh sách bệnh từ app: luôn gộp thêm bệnh đã khai trong Hồ sơ sức khoẻ,
        // để người dùng không thể bỏ tick bệnh trong wizard rồi đi thẳng luồng AI tự động.
        List<String> diseaseCodes = mergeDiseaseCodes(request.diseaseCodes(), profile == null ? null : profile.getDiseaseCodes());
        var assessment = riskAssessmentService.assess(diseaseCodes);

        if (assessment.auto()) {
            var serverRequest = new GeminiRoadmapRequest(goal, request.weeks(), measurements, restrictions, request.schedule(), diseaseCodes, objective, nutritionPlan, nutritionDates, nutritionMealTimes);
            return ok(roadmapPreviewService.create(userId, profileVersion, generateOptions(serverRequest, goal), request.schedule(), null, null, request.postureSummary(), nutritionPlan, nutritionDates, nutritionMealTimes));
        }
        if (assessment.urgent()) {
            RiskRoutingDecision routing = riskAssessmentService.submit(userId, null, assessment, fullText, null, null, null);
            return ok(routed(routing));
        }
        // Bác sĩ đã duyệt → cho người dùng chọn đúng phương án bác sĩ đã xem.
        var approved = riskAssessmentService.findApprovedRequest(userId, assessment);
        if (approved.isPresent()) {
            var approvedRequest = approved.get();
            List<GeminiRoadmapResponse> options = approvedRequest.getAiPlanJson() == null || approvedRequest.getAiPlanJson().isBlank()
                    ? generateOptions(new GeminiRoadmapRequest(goal, request.weeks(), measurements, restrictions, request.schedule(), diseaseCodes, objective, nutritionPlan, nutritionDates), goal)
                    : padToThree(roadmapPreviewService.readOptions(approvedRequest.getAiPlanJson()));
            return ok(roadmapPreviewService.create(userId, profileVersion, options, request.schedule(), approvedRequest.getId(),
                    "Bác sĩ đã duyệt phương án. Hãy chọn một phương án để kích hoạt.", request.postureSummary(), nutritionPlan, nutritionDates, nutritionMealTimes));
        }
        // Người dùng được tạo nhiều yêu cầu cùng lúc (không chặn vì yêu cầu trước còn mở) → luôn tạo phương án mới.
        // AI lập phương án trước, rồi gửi kèm cho bác sĩ duyệt. Nếu bác sĩ từng yêu cầu sửa → đưa nhận xét vào cho AI.
        var revision = riskAssessmentService.findLatestRevision(userId, assessment);
        String doctorFeedback = revision.flatMap(r -> doctorReviewRepository.findFirstByRequestIdOrderByCreatedAtDescIdDesc(r.getId()))
                .map(review -> review.getNote()).filter(note -> note != null && !note.isBlank())
                .map(note -> "Bác sĩ yêu cầu điều chỉnh phương án trước: " + note.trim()).orElse(null);
        String aiRestrictions = joinNonBlank("; ", doctorFeedback, restrictions); // nhận xét bác sĩ đặt trước vì prompt cắt ở 500 ký tự
        var serverRequest = new GeminiRoadmapRequest(goal, request.weeks(), measurements, aiRestrictions, request.schedule(), diseaseCodes, objective, nutritionPlan, nutritionDates, nutritionMealTimes);
        List<GeminiRoadmapResponse> options = generateOptions(serverRequest, goal);
        // Bệnh cần bác sĩ: tạo phương án cho người dùng xem trước; chỉ gửi bác sĩ khi họ chọn và xác nhận.
        // Trả kèm quyết định + lý do để màn xác nhận ghi rõ vì sao cần bác sĩ duyệt trước khi dùng.
        var preview = roadmapPreviewService.create(userId, profileVersion, options, request.schedule(), null, null,
                request.postureSummary(), nutritionPlan, nutritionDates, nutritionMealTimes);
        String note = "Lộ trình này liên quan đến bệnh lý cần bác sĩ theo dõi"
                + (assessment.riskSummary() == null || assessment.riskSummary().isBlank() ? "" : ": " + assessment.riskSummary())
                + ". Khi xác nhận, lộ trình được gửi bác sĩ duyệt và chỉ dùng được sau khi bác sĩ xác nhận.";
        return ok(new RoadmapPreviewResponse(preview.previewId(), preview.options(), assessment.decision(), preview.reviewRequestId(), note));
    }

    private List<GeminiRoadmapResponse> generateOptions(GeminiRoadmapRequest serverRequest, String goal) {
        return geminiCoachService.planOptions(withGoal(serverRequest, goal));
    }

    /**
     * Yêu cầu cũ có thể chỉ lưu 1 phương án (bản cũ chỉ gửi phương án đã chọn) → nhân bản cho đủ 3
     * để màn xem trước không báo "Cần tạo đủ ba phương án lộ trình".
     */
    static List<GeminiRoadmapResponse> padToThree(List<GeminiRoadmapResponse> options) {
        if (options.isEmpty() || options.size() >= 3) return options;
        return java.util.stream.IntStream.range(0, 3).mapToObj(index -> options.get(Math.min(index, options.size() - 1))).toList();
    }

    private static RoadmapPreviewResponse routed(RiskRoutingDecision routing) {
        return new RoadmapPreviewResponse(null, List.of(), routing.decision(), routing.reviewRequestId(), routing.reason());
    }

    private static ResponseEntity<DefaultRes<RoadmapPreviewResponse>> ok(RoadmapPreviewResponse body) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, body));
    }

    /** Tóm tắt chỉ số, bỏ qua trường chưa nhập (tránh "Tuổi: null"). */
    public static String measurements(health_assistant.module.profile.entity.UserProfile profile) {
        List<String> parts = new java.util.ArrayList<>();
        parts.add("Tuổi: " + (profile.getAge() == null ? "chưa cập nhật" : profile.getAge()));
        if (profile.getHeightCm() != null) parts.add("chiều cao cm: " + profile.getHeightCm());
        if (profile.getWeightKg() != null) parts.add("cân nặng kg: " + profile.getWeightKg());
        if (profile.getActivityLevel() != null && !profile.getActivityLevel().isBlank() && !"UNSPECIFIED".equals(profile.getActivityLevel()))
            parts.add("trình độ vận động: " + profile.getActivityLevel());
        return String.join(", ", parts);
    }

    /**
     * Gộp mã bệnh app gửi với bệnh trong hồ sơ. Hồ sơ lưu dạng "CODE", "CODE:TRẠNG_THÁI:ghi chú"
     * hoặc bệnh ngoài danh mục "CUSTOM:Tên bệnh[:TRẠNG_THÁI]" → giữ thành "CUSTOM:Tên bệnh" để bác sĩ thấy tên.
     */
    static List<String> mergeDiseaseCodes(List<String> requested, String profileCodes) {
        java.util.LinkedHashSet<String> codes = new java.util.LinkedHashSet<>();
        if (requested != null) requested.stream().filter(java.util.Objects::nonNull).map(String::trim)
                .filter(c -> !c.isEmpty() && !c.equalsIgnoreCase("CUSTOM")).forEach(codes::add);
        if (profileCodes != null) {
            for (String item : profileCodes.split("[,;\\n]")) {
                String[] parts = item.trim().split(":");
                String code = parts[0].trim();
                if (code.equalsIgnoreCase("CUSTOM")) {
                    String name = parts.length > 1 ? parts[1].trim() : "";
                    if (!name.isEmpty()) codes.add("CUSTOM:" + (name.length() > 60 ? name.substring(0, 60) : name));
                } else if (!code.isEmpty() && code.matches("[A-Za-z0-9_.-]{1,40}")) {
                    codes.add(code);
                }
            }
        }
        return List.copyOf(codes);
    }

    public static String joinNonBlank(String separator, String... values) {
        return java.util.Arrays.stream(values).filter(v -> v != null && !v.isBlank()).map(String::trim).collect(java.util.stream.Collectors.joining(separator));
    }

    /** Người dùng mở phương án bác sĩ đã duyệt ngay từ thẻ yêu cầu (không phải đi lại wizard). */
    @PostMapping("/roadmap/approved/{requestId}/preview")
    public ResponseEntity<DefaultRes<RoadmapPreviewResponse>> approvedPreview(@PathVariable Long requestId) {
        Long userId = SecurityUtils.getCurrentUserId();
        var approved = riskAssessmentService.approvedRequestOf(userId, requestId);
        if (approved.getAiPlanJson() == null || approved.getAiPlanJson().isBlank())
            throw new IllegalArgumentException("Yêu cầu này được tạo trước khi có phương án AI. Hãy bấm \"Tạo lộ trình\" để AI lập phương án theo kết quả duyệt.");
        var profile = profileRepository.findByUserId(userId).orElse(null);
        Instant profileVersion = profile == null ? Instant.EPOCH : profile.getUpdatedAt();
        return ok(roadmapPreviewService.create(userId, profileVersion, roadmapPreviewService.readOptions(approved.getAiPlanJson()),
                roadmapPreviewService.readScheduleJson(approved.getScheduleJson()), approved.getId(),
                "Bác sĩ đã duyệt phương án. Hãy chọn một phương án để kích hoạt.", null, null, List.of(),
                List.of(), approved.getSelectedOptionIndex()));
    }

    /**
     * Bác sĩ duyệt xong → phương án người dùng đã chọn trở thành lộ trình chính thức ngay,
     * người dùng không phải chọn lại. Phương án cũ chưa có chỉ số đã chọn thì để người dùng tự chọn.
     */
    @PostMapping("/roadmap/approved/{requestId}/activate")
    public ResponseEntity<DefaultRes<RoadmapResponse>> approvedActivate(@PathVariable Long requestId) {
        Long userId = SecurityUtils.getCurrentUserId();
        var approved = riskAssessmentService.approvedRequestOf(userId, requestId);
        if (approved.getSelectedOptionIndex() == null)
            throw new IllegalArgumentException("Yêu cầu này chưa lưu phương án bạn đã chọn. Hãy mở danh sách phương án để chọn.");
        if (approved.getAiPlanJson() == null || approved.getAiPlanJson().isBlank())
            throw new IllegalArgumentException("Yêu cầu này được tạo trước khi có phương án AI. Hãy bấm \"Tạo lộ trình\" để AI lập phương án theo kết quả duyệt.");
        var profile = profileRepository.findByUserId(userId).orElse(null);
        Instant profileVersion = profile == null ? Instant.EPOCH : profile.getUpdatedAt();
        var preview = roadmapPreviewService.create(userId, profileVersion, roadmapPreviewService.readOptions(approved.getAiPlanJson()),
                roadmapPreviewService.readScheduleJson(approved.getScheduleJson()), approved.getId(), null);
        // "Tạo lộ trình tiếp theo" gửi bác sĩ duyệt → duyệt xong tạo lộ trình con của lộ trình cha.
        if (approved.getMergeIntoRoadmapId() != null) {
            RoadmapResponse activated = roadmapLifecycleService.activate(preview.previewId(), approved.getSelectedOptionIndex(), null, null, null, approved.getMergeIntoRoadmapId());
            roadmapDayPlanService.attachToRoadmap(preview.previewId(), userId, activated.id());
            riskAssessmentService.markApplied(approved.getId(), userId, activated.id());
            return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, activated));
        }
        RoadmapResponse activated = roadmapLifecycleService.activate(preview.previewId(), approved.getSelectedOptionIndex(), null, null, null);
        roadmapDayPlanService.attachToRoadmap(preview.previewId(), userId, activated.id());
        riskAssessmentService.markApplied(approved.getId(), userId, activated.id());
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.CREATED, activated));
    }

    /** Người dùng thử lại khi AI chưa tính lại được phương án sau "Yêu cầu sửa" của bác sĩ. */
    @PostMapping("/roadmap/revisions/{requestId}/retry")
    public ResponseEntity<DefaultRes<Boolean>> retryRevision(@PathVariable Long requestId) {
        doctorRevisionService.retry(SecurityUtils.getCurrentUserId(), requestId);
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, true));
    }

    /** Bước chi tiết: AI sinh lịch tập từng ngày cho phương án đã chọn (bản nháp, chưa gửi bác sĩ). */
    @PostMapping("/roadmap/preview/{previewId}/days")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> generateDays(@PathVariable String previewId,
                                                                           @RequestParam @Min(0) @Max(2) int optionIndex) {
        Long userId = SecurityUtils.getCurrentUserId();
        var profile = profileRepository.findByUserId(userId).orElse(null);
        if (profile == null) throw new IllegalArgumentException("Hãy hoàn thành Hồ sơ sức khỏe trước khi tạo lộ trình.");
        String goal = profile.getGoal();
        String posture = roadmapPreviewService.postureSummaryOf(previewId, userId);
        String measurements = joinNonBlank(", ", measurements(profile), posture);
        String restrictions = joinNonBlank("; ", profile.getRestrictions(), profile.getPainAreas());
        List<RoadmapSlotRequest> schedule = roadmapPreviewService.scheduleOf(previewId, userId);
        // Giờ bữa người dùng đã chọn đi kèm để gợi ý ăn quanh buổi tập khớp lịch ăn thật.
        var request = new GeminiRoadmapRequest(goal, 4, measurements, restrictions, schedule,
                mergeDiseaseCodes(null, profile.getDiseaseCodes()), null, roadmapPreviewService.nutritionPlanOf(previewId, userId),
                roadmapPreviewService.nutritionDatesOf(previewId, userId), roadmapPreviewService.nutritionMealTimesOf(previewId, userId));
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.CREATED,
                roadmapDayPlanService.generate(previewId, userId, optionIndex, request)));
    }

    /** Lịch chi tiết đã sinh của bản xem trước (mở lại màn xem mà không gọi AI). */
    @GetMapping("/roadmap/preview/{previewId}/days")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> days(@PathVariable String previewId,
                                                                   @RequestParam(required = false) Integer optionIndex) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapDayPlanService.details(previewId, SecurityUtils.getCurrentUserId(), optionIndex)));
    }

    /** Người dùng xác nhận lịch trình → lưu và gắn vào yêu cầu bác sĩ đang chờ (nếu có). */
    @PostMapping("/roadmap/preview/{previewId}/confirm")
    public ResponseEntity<DefaultRes<Long>> confirmDays(@PathVariable String previewId) {
        Long userId = SecurityUtils.getCurrentUserId();
        Long requestId = roadmapDayPlanService.confirm(previewId, userId).orElse(null);
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, requestId));
    }

    /** Lịch chi tiết người dùng đã gửi cho bác sĩ (bác sĩ xem đúng lịch đã xác nhận). */
    @GetMapping("/roadmap/request/{requestId}/days")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> requestDays(@PathVariable Long requestId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapDayPlanService.detailsOfRequest(requestId, SecurityUtils.getCurrentUserId())));
    }

    /** Bác sĩ xem lịch chi tiết của yêu cầu mình phụ trách. */
    @GetMapping("/roadmap/request/{requestId}/days/doctor")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> requestDaysForDoctor(@PathVariable Long requestId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapDayPlanService.detailsOfRequestForDoctor(requestId, SecurityUtils.getCurrentUserId())));
    }

    /** Lịch tập chi tiết đã lưu của một lộ trình (màn user mở lại lộ trình để xem đúng buổi/khung giờ). */
    @GetMapping("/roadmaps/{roadmapId}/days")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> roadmapDays(@PathVariable Long roadmapId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapDayPlanService.detailsOfRoadmap(roadmapId, SecurityUtils.getCurrentUserId())));
    }

    /** Bác sĩ xem lại lịch tập chi tiết của lộ trình người dùng đã dùng (theo dõi sau khi duyệt). */
    @GetMapping("/roadmaps/{roadmapId}/days/doctor")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> roadmapDaysForDoctor(@PathVariable Long roadmapId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapDayPlanService.detailsOfRoadmapForDoctor(roadmapId, SecurityUtils.getCurrentUserId())));
    }

    /**
     * Bác sĩ sửa TAY lịch tập / món ăn của yêu cầu được giao.
     * Giờ, thứ, ngày và số phút của người dùng luôn giữ nguyên ở backend, dù app gửi gì.
     */
    @PutMapping("/roadmap/request/{requestId}/days/doctor")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> doctorEditDays(@PathVariable Long requestId,
                                                                             @RequestBody List<RoadmapDayDetail> days) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapDayPlanService.doctorEditRequestDays(requestId, SecurityUtils.getCurrentUserId(), days)));
    }

    /** Bác sĩ nhờ AI điều chỉnh lịch tập / món ăn theo chỉ dẫn; khung giờ của người dùng không đổi. */
    @PostMapping("/roadmap/request/{requestId}/days/doctor/ai")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> doctorAiReviseDays(@PathVariable Long requestId,
                                                                                 @RequestBody DoctorDaysAiRequest body) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapDayPlanService.doctorAiReviseRequestDays(requestId, SecurityUtils.getCurrentUserId(), body.instruction())));
    }

    /** Người dùng chọn 1 trong 3 món gợi ý cho một bữa (chỉ sau khi lộ trình đã được duyệt/kích hoạt). */
    @PatchMapping("/roadmaps/{roadmapId}/meals")
    public ResponseEntity<DefaultRes<List<RoadmapDayDetail>>> selectMeal(@PathVariable Long roadmapId,
                                                                          @Valid @RequestBody SelectMealRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapDayPlanService.selectMeal(roadmapId, SecurityUtils.getCurrentUserId(), request.date(), request.meal(), request.option())));
    }

    public record SelectMealRequest(@NotBlank @Size(max = 10) String date, @NotBlank @Size(max = 80) String meal,
                                    @NotBlank @Size(max = 200) String option) {}

    /** Chỉ dẫn bác sĩ gửi cho AI khi điều chỉnh lịch tập / món ăn. */
    public record DoctorDaysAiRequest(@NotBlank @Size(max = 1000) String instruction) {}

    @PostMapping("/roadmap/activate")
    public ResponseEntity<DefaultRes<RoadmapResponse>> activate(@Valid @RequestBody ActivateRoadmapRequest request) {
        Long userId = SecurityUtils.getCurrentUserId();
        var reviewRequestId = roadmapPreviewService.reviewRequestIdOf(request.previewId(), userId);
        // Lịch chi tiết phải khớp đúng ngày/khung giờ đã chọn ở bước 4 trước khi kích hoạt hoặc gửi bác sĩ.
        roadmapDayPlanService.validatePreview(request.previewId(), userId, request.optionIndex());
        Long mergeIntoRoadmapId = request.mergeIntoRoadmapId();
        // Bệnh lý cần bác sĩ: chọn + xác nhận là GỬI phương án sang bác sĩ duyệt, chưa kích hoạt lộ trình.
        var profile = profileRepository.findByUserId(userId).orElse(null);
        var assessment = riskAssessmentService.assess(mergeDiseaseCodes(null, profile == null ? null : profile.getDiseaseCodes()));
        if (!assessment.auto()) {
            boolean approved = reviewRequestId.flatMap(id -> riskAssessmentService.findApprovedRequestForActivation(userId, assessment, id)).isPresent();
            if (!approved) {
                // Mỗi lần xác nhận là một yêu cầu mới gửi bác sĩ (người dùng có thể tạo nhiều yêu cầu cùng lúc).
                RoadmapPreviewService.Selection selection = roadmapPreviewService.previewSelection(request.previewId(), userId, request.optionIndex());
                var revision = riskAssessmentService.findLatestRevision(userId, assessment);
                // Gửi kèm ĐỦ 3 phương án (không chỉ phương án đã chọn) để lần sau mở lại không bị thiếu phương án.
                RiskRoutingDecision routing = riskAssessmentService.submit(userId, null, assessment, "",
                        roadmapPreviewService.toJson(roadmapPreviewService.optionsOf(request.previewId(), userId)),
                        roadmapPreviewService.toJson(selection.schedule()), revision.orElse(null), request.optionIndex(),
                        mergeIntoRoadmapId);
                // Phương án đã gửi bác sĩ → coi như đã dùng để không gửi lại lần nữa; gắn luôn lịch từng ngày đã xác nhận.
                roadmapPreviewService.consume(request.previewId(), userId);
                roadmapDayPlanService.attachToRequest(request.previewId(), userId, routing.reviewRequestId());
                throw new WaitForDoctorException(routing.reviewRequestId(), assessment);
            }
        }
        // "Tạo lộ trình tiếp theo": tạo BẢN GHI MỚI là con của lộ trình cha (cha đã hoàn thành).
        if (mergeIntoRoadmapId != null) {
            RoadmapResponse activated = roadmapLifecycleService.activate(request.previewId(), request.optionIndex(), request.title(), request.draftId(), request.startDate(), mergeIntoRoadmapId);
            roadmapDayPlanService.attachToRoadmap(request.previewId(), userId, activated.id());
            reviewRequestId.ifPresent(id -> riskAssessmentService.markApplied(id, userId, activated.id()));
            return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, activated));
        }
        RoadmapResponse activated = roadmapLifecycleService.activate(request.previewId(), request.optionIndex(), request.title(), request.draftId(), request.startDate());
        // Lịch tập chi tiết đã xác nhận → lưu vào lộ trình để màn user/bác sĩ xem lại đúng nội dung đã duyệt.
        roadmapDayPlanService.attachToRoadmap(request.previewId(), userId, activated.id());
        // Phương án do bác sĩ duyệt → đánh dấu đã áp dụng để lần sau không dùng lại.
        reviewRequestId.ifPresent(id -> riskAssessmentService.markApplied(id, userId, activated.id()));
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.CREATED, activated));
    }

    @PostMapping("/roadmaps/draft")
    public ResponseEntity<DefaultRes<RoadmapResponse>> createDraft(@Valid @RequestBody CreateDraftRequest request) {
        return ResponseEntity.status(StatusCode.CREATED).body(DefaultRes.res(StatusCode.CREATED, ResponseMessage.CREATED,
                roadmapLifecycleService.createDraft(request.title())));
    }

    @PatchMapping("/roadmaps/draft/{id}")
    public ResponseEntity<DefaultRes<RoadmapResponse>> renameDraft(@PathVariable Long id, @Valid @RequestBody CreateDraftRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, roadmapLifecycleService.renameDraft(id, request.title())));
    }

    @DeleteMapping("/roadmaps/draft/{id}")
    public ResponseEntity<DefaultRes<Boolean>> deleteDraft(@PathVariable Long id) {
        roadmapLifecycleService.deleteDraft(id);
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.DELETED, true));
    }

    @GetMapping("/roadmaps/active")
    public ResponseEntity<DefaultRes<RoadmapResponse>> active() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, roadmapLifecycleService.active()));
    }

    private GeminiRoadmapRequest withGoal(GeminiRoadmapRequest request, String goal) {
        return new GeminiRoadmapRequest(goal, request.weeks(), request.postureSummary(), request.restrictions(), request.schedule(), request.diseaseCodes(), request.objective(), request.nutritionPlan());
    }

    public record ActivateRoadmapRequest(@NotBlank @Size(max = 36) String previewId, @Min(0) @Max(2) int optionIndex,
                                         @Size(max = 120) String title, Long draftId, LocalDate startDate,
                                         /** Có giá trị: ghép lộ trình mới vào lộ trình này ("Tạo lộ trình tiếp theo"). */
                                         Long mergeIntoRoadmapId) {}
    public record CreateDraftRequest(@NotBlank @Size(max = 160) String title) {}

    @GetMapping("/roadmaps/me")
    public ResponseEntity<DefaultRes<List<RoadmapResponse>>> history() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, roadmapLifecycleService.history()));
    }

    /** Toàn bộ lộ trình kể cả bản nháp/lưu trữ (danh sách chính chỉ hiện lộ trình dùng được). */
    @GetMapping("/roadmaps/history")
    public ResponseEntity<DefaultRes<List<RoadmapResponse>>> fullHistory() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, roadmapLifecycleService.fullHistory()));
    }

    @GetMapping("/roadmaps/{id}")
    public ResponseEntity<DefaultRes<RoadmapResponse>> getMine(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE, roadmapLifecycleService.getMine(id)));
    }

    /** Đưa một lộ trình đã có (không phải bản nháp/lưu trữ) thành lộ trình đang hoạt động; lộ trình cũ chuyển tạm dừng. */
    @PostMapping("/roadmaps/{id}/activate")
    public ResponseEntity<DefaultRes<RoadmapResponse>> activateExisting(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, roadmapLifecycleService.activateExisting(id)));
    }

    @PostMapping("/chat")
    public ResponseEntity<DefaultRes<CoachChatResponse>> chat(@Valid @RequestBody CoachChatRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                conversationService.reply(SecurityUtils.getCurrentUserId(), request)));
    }

    @GetMapping("/chat/{threadId}")
    public ResponseEntity<DefaultRes<List<CoachChatMessageResponse>>> chatHistory(@PathVariable String threadId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                conversationService.history(SecurityUtils.getCurrentUserId(), threadId)));
    }

    @GetMapping("/chat/threads")
    public ResponseEntity<DefaultRes<List<CoachChatThreadResponse>>> chatThreads() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                conversationService.threads(SecurityUtils.getCurrentUserId())));
    }

    @DeleteMapping("/chat/{threadId}")
    public ResponseEntity<DefaultRes<Boolean>> deleteChat(@PathVariable String threadId) {
        conversationService.deleteThread(SecurityUtils.getCurrentUserId(), threadId);
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.SUCCESS, true));
    }
}
