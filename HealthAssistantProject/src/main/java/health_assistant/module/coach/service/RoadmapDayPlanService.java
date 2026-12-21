package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.NutritionMealTime;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.coach.entity.RoadmapPreview;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapPreviewRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.repository.DoctorReviewRequestRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * Lịch tập chi tiết sau khi người dùng chọn 1 trong 3 phương án:
 * AI sinh lịch từng ngày → người dùng xem lại → xác nhận thì mới lưu và (nếu cần) gửi bác sĩ.
 * Trước khi xác nhận chỉ là bản nháp, không kích hoạt, không gửi bác sĩ.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RoadmapDayPlanService {
    private final RoadmapPreviewRepository previewRepository;
    private final RoadmapRecordRepository roadmapRepository;
    private final DoctorReviewRequestRepository requestRepository;
    private final GeminiCoachService geminiCoachService;
    private final ObjectMapper objectMapper;
    private final RoadmapPlanSlotRepository slotRepository;

    /**
     * Bác sĩ sửa TAY lịch tập / món ăn của một yêu cầu đang chờ duyệt.
     * Chỉ được đổi nội dung buổi tập và bữa ăn: giờ bắt đầu/kết thúc, thứ, ngày luôn giữ nguyên theo lịch
     * người dùng đã đăng ký. Mỗi buổi trong lịch gốc phải còn đúng một mục (không thêm/bớt buổi).
     */
    @Transactional
    public List<RoadmapDayDetail> doctorEditRequestDays(Long requestId, Long doctorId, List<RoadmapDayDetail> edited) {
        DoctorReviewRequest request = requestRepository.findByIdForUpdate(requestId)
                .filter(item -> doctorId.equals(item.getAssignedDoctorId()))
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy yêu cầu được giao cho bác sĩ này."));
        if (!List.of("ASSIGNED", "IN_REVIEW", "NEED_MORE_INFO").contains(request.getStatus()))
            throw new IllegalArgumentException("Yêu cầu đã kết thúc hoặc đang chờ AI điều chỉnh, không sửa tay được.");
        if (edited == null || edited.isEmpty()) throw new IllegalArgumentException("Chưa có nội dung chỉnh sửa.");
        List<RoadmapDayDetail> original = request.getDayDetailsJson() == null || request.getDayDetailsJson().isBlank()
                ? List.of() : readDetails(request.getDayDetailsJson());
        List<RoadmapDayDetail> merged = keepUserSchedule(original, edited);
        request.setDayDetailsJson(write(merged));
        requestRepository.save(request);
        return merged;
    }

    /**
     * Ghép phần bác sĩ được sửa (tên buổi, nhóm cơ, mục tiêu, bài tập, hướng dẫn, an toàn, gợi ý ăn,
     * bữa ăn, 3 món, món đã chọn, loại hoạt động, cách xác nhận) vào lịch gốc.
     * KHÔNG nhận giờ bắt đầu/kết thúc, thứ, ngày, số phút từ bác sĩ vì đó là lịch của người dùng.
     */
    static List<RoadmapDayDetail> keepUserSchedule(List<RoadmapDayDetail> original, List<RoadmapDayDetail> edited) {
        if (original.isEmpty()) throw new IllegalArgumentException("Yêu cầu này chưa có lịch chi tiết để sửa.");
        List<RoadmapDayDetail> result = new ArrayList<>();
        List<RoadmapDayDetail> pool = new ArrayList<>(edited);
        for (RoadmapDayDetail base : original) {
            // Ghép đúng buổi theo thứ + giờ bắt đầu (giờ lấy từ lịch gốc, app không đổi được).
            // Không khớp thì bỏ qua mục đó: không thêm, không xoá, không đổi buổi của người dùng.
            RoadmapDayDetail change = pool.stream()
                    .filter(item -> item.dayOfWeek() == base.dayOfWeek() && equalTime(item.startTime(), base.startTime()))
                    .findFirst().orElse(null);
            if (change == null) { result.add(base); continue; }
            pool.remove(change);
            boolean meal = isMealEntry(base);
            if (meal) {
                // Bữa ăn: giữ nguyên giờ và tên bữa, chỉ nhận món/mô tả/gợi ý món bác sĩ sửa.
                result.add(new RoadmapDayDetail(base.dayOfWeek(), base.date(), base.sessionName(), nonBlank(change.focus(), base.focus()),
                        base.estimatedMinutes(), base.exercises(), nonBlank(change.guidance(), base.guidance()), nonBlank(change.safetyNote(), base.safetyNote()),
                        base.startTime(), base.endTime(),
                        change.mealTips().isEmpty() ? base.mealTips() : change.mealTips(),
                        change.meals().isEmpty() ? base.meals() : change.meals(),
                        change.mealOptions().isEmpty() ? base.mealOptions() : change.mealOptions(),
                        nonBlank(change.selectedMeal(), base.selectedMeal()),
                        base.activityType(), base.targetMetrics(), base.completionMethod()));
            } else {
                result.add(new RoadmapDayDetail(base.dayOfWeek(), base.date(), nonBlank(change.sessionName(), base.sessionName()),
                        nonBlank(change.focus(), base.focus()), base.estimatedMinutes(),
                        change.exercises().isEmpty() ? base.exercises() : change.exercises(),
                        nonBlank(change.guidance(), base.guidance()), nonBlank(change.safetyNote(), base.safetyNote()),
                        base.startTime(), base.endTime(),
                        change.mealTips().isEmpty() ? base.mealTips() : change.mealTips(),
                        base.meals(), base.mealOptions(), base.selectedMeal(),
                        nonBlank(change.activityType(), base.activityType()),
                        change.targetMetrics() == null ? base.targetMetrics() : change.targetMetrics(),
                        change.completionMethod() == null ? base.completionMethod() : change.completionMethod()));
            }
        }
        return result;
    }

    private static boolean equalTime(String a, String b) { return a == null ? b == null : a.equals(b); }
    private static String nonBlank(String value, String fallback) { return value == null || value.isBlank() ? fallback : value; }
    private static String shortTime(String value) { return value != null && value.length() >= 5 ? value.substring(0, 5) : value; }
    private static String periodOf(String startTime) {
        int minutes = minutesOf(startTime);
        return minutes >= 0 && minutes < 720 ? "MORNING" : minutes < 1080 ? "AFTERNOON" : "EVENING";
    }
    /** Loại hoạt động hợp lệ với khung tập; loại lạ (dữ liệu cũ) quy về OTHER. */
    private static String activityTypeOf(String activityType) {
        String type = activityType == null ? "" : activityType.trim().toUpperCase(java.util.Locale.ROOT);
        return List.of("RUNNING", "GYM", "WALKING", "STRENGTH", "MOBILITY", "OTHER").contains(type) ? type : "OTHER";
    }
    private static String limitText(String value, int max) {
        String text = value == null || value.isBlank() ? "Buổi tập" : value.trim();
        return text.length() <= max ? text : text.substring(0, max - 3).trim() + "...";
    }

    /**
     * Bác sĩ cho AI điều chỉnh lịch tập/món ăn theo chỉ dẫn (thay vì sửa tay từng mục).
     * AI sinh lại theo ĐÚNG khung giờ cũ; backend đối chiếu từng buổi và chỉ giữ phần nội dung được sửa,
     * nên giờ/thứ/ngày của người dùng không bao giờ bị đổi.
     */
    @Transactional
    public List<RoadmapDayDetail> doctorAiReviseRequestDays(Long requestId, Long doctorId, String instruction) {
        if (instruction == null || instruction.isBlank()) throw new IllegalArgumentException("Hãy nhập nội dung cần điều chỉnh.");
        DoctorReviewRequest request = requestRepository.findByIdForUpdate(requestId)
                .filter(item -> doctorId.equals(item.getAssignedDoctorId()))
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy yêu cầu được giao cho bác sĩ này."));
        if (!List.of("ASSIGNED", "IN_REVIEW", "NEED_MORE_INFO").contains(request.getStatus()))
            throw new IllegalArgumentException("Yêu cầu đã kết thúc hoặc đang chờ AI điều chỉnh, không sửa tay được.");
        List<RoadmapDayDetail> original = request.getDayDetailsJson() == null || request.getDayDetailsJson().isBlank()
                ? List.of() : readDetails(request.getDayDetailsJson());
        if (original.isEmpty()) throw new IllegalArgumentException("Yêu cầu này chưa có lịch chi tiết để điều chỉnh.");
        // Khung giờ lấy từ chính lịch đã lưu: AI không có cơ hội đặt giờ mới.
        List<RoadmapSlotRequest> slots = original.stream()
                .filter(item -> item.startTime() != null && item.endTime() != null)
                .map(item -> new RoadmapSlotRequest(item.dayOfWeek(), periodOf(item.startTime()),
                        java.time.LocalTime.parse(shortTime(item.startTime())), java.time.LocalTime.parse(shortTime(item.endTime())),
                        activityTypeOf(item.activityType()), limitText(item.sessionName(), 100)))
                .toList();
        var aiRequest = new GeminiRoadmapRequest("Điều chỉnh theo yêu cầu bác sĩ: " + instruction.trim(), 1, "",
                "Bác sĩ yêu cầu: " + instruction.trim(), slots, List.of());
        List<RoadmapDayDetail> generated = geminiCoachService.dayDetails(aiRequest, new GeminiRoadmapResponse(
                "Bản điều chỉnh của bác sĩ", instruction.trim(), List.of("Điều chỉnh theo chỉ dẫn bác sĩ"), List.of(), "gemini"));
        List<RoadmapDayDetail> merged = keepUserSchedule(original, generated);
        request.setDayDetailsJson(write(merged));
        requestRepository.save(request);
        return merged;
    }

    /** AI sinh lịch chi tiết cho phương án đã chọn và lưu vào bản xem trước. */
    @Transactional
    public List<RoadmapDayDetail> generate(String previewId, Long userId, int optionIndex, GeminiRoadmapRequest request) {
        RoadmapPreview preview = editablePreview(previewId, userId);
        List<GeminiRoadmapResponse> options = read(preview.getOptionsJson(), new TypeReference<>() { });
        if (optionIndex < 0 || optionIndex >= options.size()) throw new IllegalArgumentException("Phương án được chọn không hợp lệ.");
        List<RoadmapDayDetail> details = geminiCoachService.dayDetails(request, options.get(optionIndex));
        preview.setDayDetailsJson(write(details));
        preview.setDayDetailsOptionIndex(optionIndex);
        previewRepository.save(preview);
        // Trả kèm ngày ăn (kể cả ngày không tập) để bước xem lại có đủ lịch ăn ngay từ lúc xem trước.
        return withNutritionDays(details, request.nutritionDates(), request.nutritionPlan(), request.nutritionMealTimes());
    }

    /** Lịch tập chi tiết đã sinh (để mở lại màn xem lại mà không gọi AI lần nữa). */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> details(String previewId, Long userId) {
        return details(previewId, userId, null);
    }

    /** Như trên, kiểm tra thêm lịch đã sinh có đúng phương án đang chọn không. */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> details(String previewId, Long userId, Integer optionIndex) {
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getDayDetailsJson() == null || preview.getDayDetailsJson().isBlank()) return List.of();
        // Lịch đã sinh thuộc phương án khác → coi như chưa có, buộc sinh lại cho đúng phương án đang chọn.
        if (optionIndex != null && preview.getDayDetailsOptionIndex() != null
                && !optionIndex.equals(preview.getDayDetailsOptionIndex())) return List.of();
        return withNutritionDays(readDetails(preview.getDayDetailsJson()), readDateList(preview.getNutritionDatesJson()),
                preview.getNutritionPlan(), readMealTimes(preview.getNutritionMealTimesJson()));
    }

    /** Lịch chi tiết đã gửi bác sĩ theo yêu cầu (bác sĩ xem đúng lịch người dùng đã xác nhận). */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> detailsOfRequest(Long requestId, Long userId) {
        DoctorReviewRequest request = requestRepository.findById(requestId)
                .filter(item -> userId.equals(item.getUserId()))
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy yêu cầu bác sĩ."));
        return request.getDayDetailsJson() == null || request.getDayDetailsJson().isBlank()
                ? List.of() : readDetails(request.getDayDetailsJson());
    }

    /**
     * Người dùng xác nhận lịch: đối chiếu với lịch đã đăng ký, lưu chi tiết vào yêu cầu bác sĩ (nếu đã có)
     * và đánh dấu bản xem trước đã dùng. Trả về id yêu cầu bác sĩ nếu có.
     */
    @Transactional
    public Optional<Long> confirm(String previewId, Long userId) {
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getDayDetailsJson() == null || preview.getDayDetailsJson().isBlank())
            throw new IllegalArgumentException("Chưa có lịch tập chi tiết để xác nhận. Hãy tạo lịch trước.");
        // Không cho xác nhận nếu lịch chi tiết không khớp đúng lịch đăng ký ở bước 4.
        validateAgainstSchedule(preview.getScheduleJson(), readDetails(preview.getDayDetailsJson()));
        Long requestId = preview.getReviewRequestId();
        if (requestId != null) {
            requestRepository.findById(requestId).filter(item -> userId.equals(item.getUserId())).ifPresent(item -> {
                item.setDayDetailsJson(detailsWithNutrition(preview));
                requestRepository.save(item);
            });
        }
        if (preview.getConsumedAt() == null) preview.setConsumedAt(java.time.Instant.now());
        previewRepository.save(preview);
        return Optional.ofNullable(requestId);
    }

    /**
     * Chặn xác nhận nếu lịch chi tiết đã sinh không khớp đúng các ngày/khung giờ người dùng chọn ở bước 4.
     * Dùng trước khi kích hoạt hoặc gửi bác sĩ để AI không thể vượt quá lịch người dùng đã chọn.
     */
    @Transactional(readOnly = true)
    public void validatePreview(String previewId, Long userId) {
        validatePreview(previewId, userId, null);
    }

    /** Như trên, kèm kiểm tra lịch chi tiết đã sinh đúng phương án người dùng chọn (không dùng lịch của phương án khác). */
    @Transactional(readOnly = true)
    public void validatePreview(String previewId, Long userId, Integer optionIndex) {
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getDayDetailsJson() == null || preview.getDayDetailsJson().isBlank()) return;
        if (optionIndex != null && preview.getDayDetailsOptionIndex() != null
                && !optionIndex.equals(preview.getDayDetailsOptionIndex()))
            throw new IllegalArgumentException("Lịch tập chi tiết chưa được tạo cho phương án này. Hãy xem lịch tập chi tiết trước khi xác nhận.");
        validateAgainstSchedule(preview.getScheduleJson(), readDetails(preview.getDayDetailsJson()));
    }

    /**
     * Người dùng chốt phương án AUTO (không cần bác sĩ): chép lịch chi tiết đã xác nhận sang lộ trình
     * vừa kích hoạt để màn user và màn bác sĩ (khi cần xem lại) hiển thị đúng lịch đã duyệt.
     * Nếu bản xem trước là bản mở lại từ yêu cầu bác sĩ đã duyệt (không còn lịch trong preview),
     * lấy lại lịch từ chính yêu cầu đó.
     */
    @Transactional
    public void attachToRoadmap(String previewId, Long userId, Long roadmapId) {
        if (roadmapId == null) return;
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        String detailsJson = preview.getDayDetailsJson();
        if ((detailsJson == null || detailsJson.isBlank()) && preview.getReviewRequestId() != null) {
            detailsJson = requestRepository.findById(preview.getReviewRequestId())
                    .filter(item -> userId.equals(item.getUserId()))
                    .map(DoctorReviewRequest::getDayDetailsJson).orElse(null);
        }
        if (detailsJson == null || detailsJson.isBlank()) return;
        // Bữa ăn của chế độ dinh dưỡng đã chọn phải đi theo lộ trình, kể cả khi lịch lấy lại từ yêu cầu bác sĩ.
        detailsJson = write(withNutritionDays(readDetails(detailsJson), readDateList(preview.getNutritionDatesJson()),
                preview.getNutritionPlan(), readMealTimes(preview.getNutritionMealTimesJson())));
        String finalJson = detailsJson;
        roadmapRepository.findByIdAndUserId(roadmapId, userId).ifPresent(roadmap -> {
            roadmap.setDayDetailsJson(withDates(finalJson, roadmap.getStartDate()));
            roadmapRepository.save(roadmap);
            // Mục tiêu gốc của từng buổi được chép sang khung tập để lúc xác minh ảnh không phải tạo lại mục tiêu.
            attachTargets(roadmap, readDetails(finalJson));
        });
    }

    /** Gắn mục tiêu định lượng + cách xác nhận hoàn thành cho khung tập khớp đúng thứ + giờ bắt đầu. */
    private void attachTargets(RoadmapRecord roadmap, List<RoadmapDayDetail> details) {
        if (roadmap.getStartDate() == null) return;
        List<RoadmapPlanSlot> slots = slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(roadmap.getId());
        boolean changed = false;
        for (RoadmapPlanSlot slot : slots) {
            String start = slot.getStartTime() == null ? "" : String.format("%02d:%02d", slot.getStartTime().getHour(), slot.getStartTime().getMinute());
            RoadmapDayDetail match = details.stream()
                    .filter(item -> item.dayOfWeek() == roadmap.getStartDate().plusDays(slot.getDayIndex()).getDayOfWeek().getValue()
                            && start.equals(item.startTime()) && item.endTime() != null)
                    .findFirst().orElse(null);
            if (match == null) continue;
            slot.setCompletionMethod(match.completionMethodResolved());
            if (match.targetMetrics() != null) {
                try {
                    slot.setTargetJson(objectMapper.writeValueAsString(match.targetMetrics()));
                    changed = true;
                } catch (JsonProcessingException exception) {
                    throw new IllegalStateException("Không lưu được mục tiêu của buổi tập.", exception);
                }
            }
        }
        if (changed) slotRepository.saveAll(slots);
    }

    /**
     * Lịch chi tiết lưu theo tuần (mỗi khung giờ 1 mục) nên chưa có ngày cụ thể. Khi đã có lộ trình
     * (có ngày bắt đầu), điền ngày của lần xuất hiện đầu tiên để app không phải tự đoán ngày từ thứ.
     */
    List<RoadmapDayDetail> withDates(List<RoadmapDayDetail> details, java.time.LocalDate startDate) {
        if (startDate == null || details == null || details.isEmpty()) return details == null ? List.of() : details;
        int startDayOfWeek = startDate.getDayOfWeek().getValue();
        return details.stream().map(item -> item.date() != null ? item
                : item.withDate(startDate.plusDays(Math.floorMod(item.dayOfWeek() - startDayOfWeek, 7)).toString())).toList();
    }

    private String withDates(String json, java.time.LocalDate startDate) {
        return write(withDates(readDetails(json), startDate));
    }

    /**
     * Lịch tập chi tiết của một lộ trình (đã xác nhận). Trả về rỗng với lộ trình cũ chưa lưu chi tiết.
     */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> detailsOfRoadmap(Long roadmapId, Long userId) {
        RoadmapRecord roadmap = roadmapRepository.findByIdAndUserId(roadmapId, userId).orElse(null);
        if (roadmap == null) return List.of();
        // Lộ trình chỉ có dinh dưỡng (không có buổi tập) vẫn phải hiện các ngày ăn.
        List<RoadmapDayDetail> details = roadmap.getDayDetailsJson() == null || roadmap.getDayDetailsJson().isBlank()
                ? List.of() : withDates(readDetails(roadmap.getDayDetailsJson()), roadmap.getStartDate());
        // Bữa ăn chỉ thuộc đúng khoảng ngày của lộ trình: lịch chi tiết có thể có mục của tuần sau
        // (mục theo thứ trải ra ngày khác) → không được giữ mục nằm ngoài thời lượng đã chọn.
        details = withinRoadmapRange(details, roadmap.getStartDate(), roadmap.getDurationWeeks());
        return applySelections(withNutritionDays(details, readDateList(roadmap.getNutritionDatesJson()), roadmap.getNutritionPlan(),
                readMealTimes(roadmap.getNutritionMealTimesJson())), readSelections(roadmap.getMealSelectionsJson()));
    }

    /** Bỏ mục có ngày nằm ngoài [startDate, startDate + số tuần): lộ trình 1 tuần không hiện buổi/bữa của tuần sau. */
    static List<RoadmapDayDetail> withinRoadmapRange(List<RoadmapDayDetail> details, java.time.LocalDate startDate, Integer durationWeeks) {
        if (startDate == null || details == null) return details == null ? List.of() : details;
        java.time.LocalDate end = startDate.plusDays(Math.max(1, durationWeeks == null ? 1 : durationWeeks) * 7L);
        return details.stream()
                .filter(item -> item.date() == null || !item.date().matches("\\d{4}-\\d{2}-\\d{2}.*")
                        || (java.time.LocalDate.parse(item.date().substring(0, 10)).compareTo(startDate) >= 0
                        // Bữa ăn của ngày cuối khoảng (được chọn đúng trong lộ trình) vẫn phải hiện, chỉ chặn buổi tập tuần sau.
                        && (java.time.LocalDate.parse(item.date().substring(0, 10)).isBefore(end) || isMealEntry(item))))
                .toList();
    }

    /** Một bữa người dùng đã chọn món: ngày + tên bữa ("Bữa sáng"...) + tên món đã chọn. */
    public record MealSelection(String date, String meal, String option) { }

    /**
     * Người dùng chọn 1 trong 3 món gợi ý cho một bữa ăn. Chỉ cho phép khi lộ trình đã được duyệt/kích hoạt
     * (bác sĩ xác nhận xong hoặc tự động duyệt) – trước đó chỉ được xem. Lựa chọn được lưu vào lộ trình.
     */
    @Transactional
    public List<RoadmapDayDetail> selectMeal(Long roadmapId, Long userId, String date, String meal, String option) {
        RoadmapRecord roadmap = roadmapRepository.findByIdAndUserId(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        if (roadmap.getStatus() == null || !"ACTIVE".equalsIgnoreCase(roadmap.getStatus()))
            throw new IllegalArgumentException("Lộ trình chưa được duyệt. Bác sĩ xác nhận xong mới chọn được món ăn.");
        if (date == null || date.isBlank() || meal == null || meal.isBlank() || option == null || option.isBlank())
            throw new IllegalArgumentException("Thiếu thông tin bữa ăn cần chọn.");
        List<RoadmapDayDetail> details = detailsOfRoadmap(roadmapId, userId);
        RoadmapDayDetail target = details.stream()
                .filter(item -> date.equals(item.date()) && meal.equals(item.sessionName())).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bữa ăn này trong lộ trình."));
        if (target.mealOptions().stream().noneMatch(item -> item.name().equalsIgnoreCase(option)))
            throw new IllegalArgumentException("Món được chọn không có trong gợi ý của bữa ăn này.");
        List<MealSelection> selections = new ArrayList<>(readSelections(roadmap.getMealSelectionsJson()));
        selections.removeIf(item -> date.equals(item.date()) && meal.equals(item.meal()));
        selections.add(new MealSelection(date, meal, option));
        try {
            roadmap.setMealSelectionsJson(objectMapper.writeValueAsString(selections));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Không lưu được món đã chọn.", exception);
        }
        roadmapRepository.save(roadmap);
        return applySelections(details, selections);
    }

    /** Điền món đã chọn vào đúng bữa (theo ngày + tên bữa). */
    static List<RoadmapDayDetail> applySelections(List<RoadmapDayDetail> details, List<MealSelection> selections) {
        if (selections == null || selections.isEmpty()) return details;
        return details.stream().map(item -> selections.stream()
                .filter(selection -> item.date() != null && item.date().equals(selection.date())
                        && item.sessionName().equals(selection.meal()))
                .findFirst()
                .map(selection -> item.mealOptions().stream().anyMatch(option -> option.name().equalsIgnoreCase(selection.option()))
                        ? item.withSelectedMeal(selection.option()) : item)
                .orElse(item)).toList();
    }

    private List<MealSelection> readSelections(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { return List.of(); }
    }

    /**
     * Ngày áp dụng dinh dưỡng nhưng không có buổi tập vẫn phải xuất hiện trong lộ trình (thứ 2, thứ 4...)
     * kèm các bữa ăn, để người dùng thấy đủ ngày ăn chứ không chỉ ngày tập.
     */
    List<RoadmapDayDetail> withNutritionDays(List<RoadmapDayDetail> details, List<String> nutritionDates, String nutritionPlan) {
        return withNutritionDays(details, nutritionDates, nutritionPlan, List.of());
    }

    /** Như trên, dùng giờ 3 bữa người dùng đã chọn (ngày thiếu giờ dùng mặc định 07:00/12:00/18:30). */
    List<RoadmapDayDetail> withNutritionDays(List<RoadmapDayDetail> details, List<String> nutritionDates, String nutritionPlan,
                                             List<NutritionMealTime> mealTimes) {
        if (nutritionDates == null || nutritionDates.isEmpty()) return details;
        // Buổi tập chỉ có vận động: bỏ mọi món ăn từng lưu kèm, món ăn thuộc về mục bữa ăn.
        // Bỏ cả các mục bữa ăn cũ: hàm này chạy lại được nhiều lần (gắn vào lộ trình rồi đọc lại) mà không nhân đôi bữa.
        List<RoadmapDayDetail> result = new ArrayList<>(details.stream()
                .filter(item -> !isMealEntry(item))
                .map(item -> item.withMealOptions(List.of()).withSelectedMeal(null)).toList());
        for (String date : nutritionDates) {
            java.time.LocalDate day;
            try { day = java.time.LocalDate.parse(date); } catch (java.time.format.DateTimeParseException exception) { continue; }
            // Buổi tập của đúng ngày đó (mục có ngày, hoặc mục theo thứ) để gợi ý ăn trước/sau tập đúng giờ.
            List<RoadmapDayDetail> daySessions = details.stream()
                    .filter(item -> item.startTime() != null && item.endTime() != null)
                    .filter(item -> date.equals(item.date()) || (item.date() == null && item.dayOfWeek() == day.getDayOfWeek().getValue()))
                    .toList();
            // Mỗi bữa là một mục riêng (có giờ) để lịch xem trước xen kẽ đúng thứ tự với buổi tập.
            for (MealSlot meal : mealSlots(nutritionPlan, mealTimesOf(mealTimes, date), daySessions)) {
                // Món ăn chỉ thuộc mục bữa ăn: 3 món gợi ý theo thời điểm bữa so với buổi tập.
                result.add(new RoadmapDayDetail(day.getDayOfWeek().getValue(), date, meal.name(),
                        meal.focus(), 0, List.of(), "", "",
                        meal.time(), null, List.of(), List.of(meal.text()))
                        .withMealOptions(meal.options()));
            }
        }
        return result.stream().sorted(java.util.Comparator
                .comparing((RoadmapDayDetail item) -> item.date() == null ? "" : item.date())
                .thenComparing(item -> item.startTime() == null ? "" : item.startTime())).toList();
    }

    /** Mục bữa ăn do withNutritionDays sinh ra: có giờ bắt đầu, không có giờ kết thúc (buổi tập luôn có cả hai). */
    static boolean isMealEntry(RoadmapDayDetail item) {
        return item.sessionName() != null && item.sessionName().startsWith("Bữa ")
                && item.startTime() != null && item.endTime() == null;
    }

    /** Một bữa ăn trong ngày: tên bữa, giờ, mô tả (món + thời điểm so với buổi tập), nhãn ngắn và 3 món gợi ý. */
    record MealSlot(String name, String time, String text, String focus, List<RoadmapDayDetail.MealOption> options) { }

    /** Các bữa ăn (kèm giờ) cho một ngày áp dụng dinh dưỡng, theo giờ người dùng đã chọn. */
    static List<MealSlot> mealSlots(String nutritionPlan, NutritionMealTime times) {
        return mealSlots(nutritionPlan, times, List.of());
    }

    /**
     * Như trên, kèm gợi ý món cụ thể và thời điểm ăn so với buổi tập trong ngày:
     * bữa sát giờ tập được ghi rõ "Trước tập N phút" / "Sau tập N phút" để biết nên ăn gì, lúc nào.
     */
    static List<MealSlot> mealSlots(String nutritionPlan, NutritionMealTime times, List<RoadmapDayDetail> daySessions) {
        String mode = nutritionPlan == null ? "" : nutritionPlan.trim();
        String label = mode.isBlank() ? "Theo chế độ dinh dưỡng đã chọn"
                : mode.replace("Chế độ dinh dưỡng:", "").split(" vào ")[0].trim();
        String breakfast = validTime(times == null ? null : times.breakfast(), "07:00");
        String lunch = validTime(times == null ? null : times.lunch(), "12:00");
        String dinner = validTime(times == null ? null : times.dinner(), "18:30");
        return List.of(
                mealSlot("Bữa sáng", breakfast, "breakfast", label, daySessions),
                mealSlot("Bữa trưa", lunch, "lunch", label, daySessions),
                mealSlot("Bữa tối", dinner, "dinner", label, daySessions));
    }

    private static MealSlot mealSlot(String name, String time, String mealKey, String label, List<RoadmapDayDetail> daySessions) {
        int minutes = minutesOf(time);
        int gapBefore = Integer.MAX_VALUE;
        int gapAfter = Integer.MAX_VALUE;
        for (RoadmapDayDetail session : daySessions) {
            int start = minutesOf(session.startTime());
            int end = minutesOf(session.endTime());
            if (start >= minutes && start - minutes < gapBefore) gapBefore = start - minutes;
            if (end >= 0 && minutes >= end && minutes - end < gapAfter) gapAfter = minutes - end;
        }
        // Ưu tiên mốc gần nhất: bữa ngay trước buổi tập → "Trước tập", ngay sau buổi → "Sau tập".
        String timing = null;
        boolean pre = gapBefore != Integer.MAX_VALUE && (gapAfter == Integer.MAX_VALUE || gapBefore <= gapAfter) && gapBefore <= 180;
        boolean post = gapAfter != Integer.MAX_VALUE && gapAfter <= 180 && !pre;
        if (pre) timing = "Trước tập " + gapBefore + " phút";
        if (post) timing = "Sau tập " + gapAfter + " phút";
        String foods = mealFoods(label, mealKey, pre, post);
        String text = time + " · " + name + (timing == null ? "" : " (" + timing + ")") + ": " + foods;
        String focus = name + (timing == null ? "" : " · " + timing);
        // 3 món gợi ý phù hợp thời điểm của bữa so với buổi tập (trước: carb nhanh, sau: đạm + carb).
        List<RoadmapDayDetail.MealOption> options = GeminiCoachService.fallbackMealOptions(pre, post);
        return new MealSlot(name, time, text, focus, options);
    }

    /** Gợi ý món theo chế độ ăn; bữa sát buổi tập ưu tiên carb nhanh (trước) hoặc đạm + carb (sau). */
    static String mealFoods(String label, String mealKey, boolean pre, boolean post) {
        boolean loss = label.contains("Giảm cân");
        boolean gain = label.contains("Tăng cơ");
        boolean lowCarb = label.contains("Ít tinh bột");
        boolean veg = label.contains("Ăn chay");
        if (pre) return veg ? "Chuối + sữa đậu nành (carb nhanh, dễ tiêu, ăn nhẹ)"
                : "Chuối hoặc bánh mì nguyên cám + sữa (carb nhanh, dễ tiêu, ăn nhẹ)";
        if (post) return gain ? "ức gà/bò nạc hoặc cá + cơm/khoai + sữa (đạm + carb hồi phục)"
                : loss ? "ức gà/cá hoặc đậu hũ + nhiều rau + nửa chén cơm (đạm + carb hồi phục)"
                : "Trứng/thịt nạc/cá/đậu hũ + cơm hoặc khoai + nước (đạm + carb hồi phục)";
        if ("breakfast".equals(mealKey)) {
            if (veg) return "Yến mạch nấu sữa đậu nành, đậu hũ, chuối";
            if (lowCarb) return "Trứng, phô mai, rau xanh, hạn chế bánh mì";
            if (loss) return "Yến mạch, sữa ít béo, trứng luộc, ít trái cây";
            if (gain) return "Yến mạch, sữa, chuối, 2–3 trứng";
            return "Yến mạch, sữa, chuối, trứng luộc";
        }
        if ("lunch".equals(mealKey)) {
            if (veg) return "Cơm gạo lứt, đậu hũ/đậu các loại, rau";
            if (lowCarb) return "Thịt nạc/cá + nhiều rau, thay cơm bằng khoai";
            if (loss) return "Nửa chén cơm, ức gà/cá, nhiều rau";
            if (gain) return "Cơm đầy chén, ức gà/bò nạc, rau";
            return "Cơm gạo lứt, ức gà/cá, rau xanh";
        }
        if (veg) return "Đậu hũ, rau, khoai";
        if (lowCarb) return "Cá/thịt nạc + rau, không cơm";
        if (loss) return "Đạm ít béo (cá/trứng) + rau, ít cơm";
        if (gain) return "Bò nạc/cá + cơm + rau";
        return "Cá hoặc trứng + rau + khoai";
    }

    /** Số phút trong ngày của "HH:mm", -1 nếu không hợp lệ. */
    private static int minutesOf(String value) {
        if (value == null) return -1;
        try { java.time.LocalTime time = java.time.LocalTime.parse(value.length() > 5 ? value.substring(0, 5) : value); return time.getHour() * 60 + time.getMinute(); }
        catch (java.time.format.DateTimeParseException exception) { return -1; }
    }

    /** Các bữa ăn (kèm giờ) cho một ngày áp dụng dinh dưỡng, theo giờ người dùng đã chọn. */
    static List<String> mealEntries(String nutritionPlan, NutritionMealTime times) {
        return mealSlots(nutritionPlan, times).stream().map(MealSlot::text).toList();
    }

    private static NutritionMealTime mealTimesOf(List<NutritionMealTime> mealTimes, String date) {
        if (mealTimes == null) return null;
        return mealTimes.stream().filter(item -> item != null && date.equals(item.date())).findFirst().orElse(null);
    }

    /** Giờ HH:mm hợp lệ, sai hoặc thiếu thì dùng mặc định. */
    private static String validTime(String value, String fallback) {
        if (value == null) return fallback;
        try { return java.time.LocalTime.parse(value.trim()).format(java.time.format.DateTimeFormatter.ofPattern("HH:mm")); }
        catch (java.time.format.DateTimeParseException exception) { return fallback; }
    }

    private List<NutritionMealTime> readMealTimes(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { return List.of(); }
    }

    private List<String> readDateList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { return List.of(); }
    }

    /** Lịch chi tiết của một lộ trình cho bác sĩ xem lại (chỉ bác sĩ được giao yêu cầu của lộ trình đó). */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> detailsOfRoadmapForDoctor(Long roadmapId, Long doctorId) {
        boolean assigned = requestRepository.findAllByAssignedDoctorId(doctorId, org.springframework.data.domain.Sort.unsorted()).stream()
                .anyMatch(item -> roadmapId.equals(item.getRoadmapId()));
        if (!assigned) throw new EntityNotFoundException("Không tìm thấy lộ trình được giao cho bác sĩ này.");
        return roadmapRepository.findById(roadmapId)
                .map(RoadmapRecord::getDayDetailsJson)
                .filter(json -> json != null && !json.isBlank())
                .map(this::readDetails).orElse(List.of());
    }

    /**
     * Lịch chi tiết phải phủ ĐÚNG từng khung giờ đã đăng ký: đủ ngày + giờ bắt đầu, không buổi lạ, không trùng.
     * Chặn ở backend để dữ liệu AI không thể làm sai lịch người dùng đã chọn.
     */
    void validateAgainstSchedule(String scheduleJson, List<RoadmapDayDetail> details) {
        List<RoadmapSlotRequest> slots = readSchedule(scheduleJson);
        if (slots.isEmpty()) return;
        List<String> expected = slots.stream().map(slot -> slot.dayOfWeek() + "@" + shortTime(slot.startTime())).sorted().toList();
        // Bữa ăn (có giờ bắt đầu nhưng không có giờ kết thúc) không phải buổi tập → bỏ qua khi đối chiếu.
        List<String> actual = details.stream().filter(item -> item.startTime() == null || item.endTime() != null)
                .map(item -> item.dayOfWeek() + "@" + (item.startTime() == null ? "" : item.startTime())).sorted().toList();
        if (!expected.equals(actual)) {
            List<String> missing = expected.stream().filter(key -> !actual.contains(key)).toList();
            List<String> extra = actual.stream().filter(key -> !expected.contains(key)).toList();
            throw new IllegalArgumentException("Lịch tập chưa khớp lịch đã đăng ký"
                    + (missing.isEmpty() ? "" : " (thiếu " + missing.size() + " buổi)")
                    + (extra.isEmpty() ? "" : " (thừa " + extra.size() + " buổi)")
                    + ". Hãy tạo lại lịch chi tiết.");
        }
    }

    private List<RoadmapSlotRequest> readSchedule(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        // Không đọc được lịch đã lưu → không thể xác nhận an toàn, báo lỗi thay vì bỏ qua kiểm tra.
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không đọc được lịch đã đăng ký để đối chiếu.", exception); }
    }

    private static String shortTime(java.time.LocalTime time) {
        return time == null ? "" : String.format("%02d:%02d", time.getHour(), time.getMinute());
    }

    /** Gắn lịch tập từng ngày đã xác nhận vào một yêu cầu bác sĩ cụ thể (yêu cầu mới hoặc đang chờ). */
    @Transactional
    public void attachToRequest(String previewId, Long userId, Long requestId) {
        if (requestId == null) return;
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getDayDetailsJson() == null || preview.getDayDetailsJson().isBlank()) return;
        requestRepository.findById(requestId).filter(item -> userId.equals(item.getUserId())).ifPresent(item -> {
            item.setDayDetailsJson(detailsWithNutrition(preview));
            // Lịch tuần cũng cập nhật theo lịch người dùng vừa xác nhận, để bác sĩ xem đúng lịch mới nhất.
            if (preview.getScheduleJson() != null && !preview.getScheduleJson().isBlank()) item.setScheduleJson(preview.getScheduleJson());
            requestRepository.save(item);
        });
    }

    /** Lịch chi tiết + bữa ăn: yêu cầu bác sĩ không có cột dinh dưỡng riêng nên bữa ăn được ghép sẵn vào JSON lịch. */
    private String detailsWithNutrition(RoadmapPreview preview) {
        return write(withNutritionDays(readDetails(preview.getDayDetailsJson()), readDateList(preview.getNutritionDatesJson()),
                preview.getNutritionPlan(), readMealTimes(preview.getNutritionMealTimesJson())));
    }

    /** Bản xem trước còn dùng được: chưa dùng, chưa hết hạn. */
    private RoadmapPreview editablePreview(String previewId, Long userId) {
        RoadmapPreview preview = previewRepository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getConsumedAt() != null) throw new IllegalArgumentException("Bản xem trước đã được sử dụng. Hãy tạo phương án mới.");
        if (!preview.getExpiresAt().isAfter(java.time.Instant.now())) throw new IllegalArgumentException("Bản xem trước đã hết hạn. Hãy tạo lại các phương án.");
        return preview;
    }

    private String write(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không lưu được lịch chi tiết.", exception); }
    }

    private <T> List<T> read(String json, TypeReference<List<T>> type) {
        try { return objectMapper.readValue(json, type); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu lịch chi tiết không hợp lệ.", exception); }
    }

    private List<RoadmapDayDetail> readDetails(String json) {
        try { return objectMapper.readValue(json, objectMapper.getTypeFactory().constructCollectionType(List.class, RoadmapDayDetail.class)); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu lịch chi tiết không hợp lệ.", exception); }
    }

    /** Bác sĩ xem lịch chi tiết của yêu cầu được giao cho chính mình. */
    @Transactional(readOnly = true)
    public List<RoadmapDayDetail> detailsOfRequestForDoctor(Long requestId, Long doctorId) {
        DoctorReviewRequest request = requestRepository.findById(requestId)
                .filter(item -> doctorId.equals(item.getAssignedDoctorId()))
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy yêu cầu được giao cho bác sĩ này."));
        return request.getDayDetailsJson() == null || request.getDayDetailsJson().isBlank()
                ? List.of() : readDetails(request.getDayDetailsJson());
    }
}
