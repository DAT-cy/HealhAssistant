package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.NutritionMealTime;
import health_assistant.module.coach.dto.RoadmapPreviewResponse;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.coach.entity.RoadmapPreview;
import health_assistant.module.coach.repository.RoadmapPreviewRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoadmapPreviewService {
    private static final int OPTION_COUNT = 3;
    private final RoadmapPreviewRepository repository;
    private final ObjectMapper objectMapper;

    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options) {
        return create(userId, profileUpdatedAt, options, List.of());
    }

    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule) {
        return create(userId, profileUpdatedAt, options, schedule, null, null);
    }

    /** Tạo bản xem trước từ phương án đã được bác sĩ duyệt (reviewRequestId != null). */
    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule, Long reviewRequestId, String routingReason) {
        return create(userId, profileUpdatedAt, options, schedule, reviewRequestId, routingReason, null);
    }

    /** Như trên, kèm đánh giá tình trạng cơ thể để lưu cùng bản xem trước và dùng lại cho AI. */
    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule, Long reviewRequestId, String routingReason,
                                         String postureSummary) {
        return create(userId, profileUpdatedAt, options, schedule, reviewRequestId, routingReason, postureSummary, null, List.of());
    }

    /** Như trên, kèm chế độ dinh dưỡng theo ngày để lộ trình sau khi kích hoạt hiển thị cả bữa ăn. */
    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule, Long reviewRequestId, String routingReason,
                                         String postureSummary, String nutritionPlan, List<String> nutritionDates) {
        return create(userId, profileUpdatedAt, options, schedule, reviewRequestId, routingReason, postureSummary, nutritionPlan, nutritionDates, List.of());
    }

    /** Như trên, kèm giờ 3 bữa của từng ngày ăn (người dùng chỉnh ở wizard). */
    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule, Long reviewRequestId, String routingReason,
                                         String postureSummary, String nutritionPlan, List<String> nutritionDates,
                                         List<NutritionMealTime> nutritionMealTimes) {
        return create(userId, profileUpdatedAt, options, schedule, reviewRequestId, routingReason,
                postureSummary, nutritionPlan, nutritionDates, nutritionMealTimes, null);
    }

    /** Như trên, kèm phương án người dùng đã chọn trước khi gửi bác sĩ. */
    public RoadmapPreviewResponse create(Long userId, Instant profileUpdatedAt, List<GeminiRoadmapResponse> options,
                                         List<RoadmapSlotRequest> schedule, Long reviewRequestId, String routingReason,
                                         String postureSummary, String nutritionPlan, List<String> nutritionDates,
                                         List<NutritionMealTime> nutritionMealTimes, Integer selectedOptionIndex) {
        if (options.size() != OPTION_COUNT) throw new IllegalArgumentException("Cần tạo đủ ba phương án lộ trình.");
        RoadmapPreview preview = new RoadmapPreview();
        preview.setId(UUID.randomUUID().toString());
        preview.setUserId(userId);
        preview.setProfileUpdatedAt(profileUpdatedAt);
        preview.setOptionsJson(write(options));
        preview.setScheduleJson(writeSchedule(schedule));
        preview.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
        preview.setReviewRequestId(reviewRequestId);
        preview.setPostureSummary(postureSummary == null || postureSummary.isBlank() ? null : postureSummary.trim());
        preview.setNutritionPlan(nutritionPlan == null || nutritionPlan.isBlank() ? null : nutritionPlan.trim());
        preview.setNutritionDatesJson(nutritionDates == null || nutritionDates.isEmpty() ? null : writeStrings(nutritionDates));
        preview.setNutritionMealTimesJson(nutritionMealTimes == null || nutritionMealTimes.isEmpty() ? null : writeMealTimes(nutritionMealTimes));
        repository.save(preview);
        return new RoadmapPreviewResponse(preview.getId(), options, "AUTO_ROADMAP", reviewRequestId, routingReason, selectedOptionIndex);
    }

    /** Giờ 3 bữa theo ngày đã lưu của bản xem trước. */
    public List<NutritionMealTime> nutritionMealTimesOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(p -> readMealTimes(p.getNutritionMealTimesJson())).orElse(List.of());
    }

    /** Lịch chi tiết từng ngày (JSON gốc) đã sinh cho bản xem trước, null nếu chưa có. */
    public String dayDetailsJsonOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(p -> p.getDayDetailsJson()).orElse(null);
    }

    private List<NutritionMealTime> readMealTimes(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu giờ bữa ăn không hợp lệ.", exception); }
    }

    private String writeMealTimes(List<NutritionMealTime> mealTimes) {
        try { return objectMapper.writeValueAsString(mealTimes); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu giờ bữa ăn.", exception); }
    }

    /** Các ngày dinh dưỡng đã lưu của bản xem trước. */
    public List<String> nutritionDatesOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(p -> readStrings(p.getNutritionDatesJson())).orElse(List.of());
    }

    /** Tóm tắt chế độ dinh dưỡng đã lưu của bản xem trước. */
    public String nutritionPlanOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(RoadmapPreview::getNutritionPlan).orElse(null);
    }

    /** Đánh giá tình trạng cơ thể đã lưu của bản xem trước (nếu có). */
    public String postureSummaryOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(RoadmapPreview::getPostureSummary).orElse(null);
    }

    /** Id yêu cầu bác sĩ gắn với bản xem trước (nếu có). */    public java.util.Optional<Long> reviewRequestIdOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId())).map(RoadmapPreview::getReviewRequestId);
    }

    /** Lịch tuần đã lưu trong bản xem trước (để sinh lịch chi tiết từng ngày). */
    public List<RoadmapSlotRequest> scheduleOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(p -> readSchedule(p.getScheduleJson())).orElse(List.of());
    }

    /** Cả 3 phương án của bản xem trước (gửi kèm bác sĩ để màn bác sĩ thấy đủ lựa chọn). */
    public List<GeminiRoadmapResponse> optionsOf(String previewId, Long userId) {
        return repository.findById(previewId).filter(p -> userId.equals(p.getUserId()))
                .map(p -> read(p.getOptionsJson())).orElse(List.of());
    }

    public String toJson(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu phương án.", exception); }
    }

    public List<RoadmapSlotRequest> readScheduleJson(String json) {
        return readSchedule(json);
    }

    public List<GeminiRoadmapResponse> readOptions(String json) {
        return read(json);
    }

    public GeminiRoadmapResponse select(String previewId, Long userId, Instant currentProfileUpdatedAt, int optionIndex) {
        return selectWithSchedule(previewId, userId, currentProfileUpdatedAt, optionIndex).plan();
    }

    /** Xem phương án đã chọn mà KHÔNG đánh dấu đã dùng (dùng khi gửi bác sĩ). */
    public Selection previewSelection(String previewId, Long userId, int optionIndex) {
        RoadmapPreview preview = repository.findByIdAndUserId(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getConsumedAt() != null) throw new IllegalArgumentException("Bản xem trước đã được sử dụng. Hãy tạo phương án mới nếu muốn thay đổi.");
        if (!preview.getExpiresAt().isAfter(Instant.now())) throw new IllegalArgumentException("Bản xem trước đã hết hạn. Hãy tạo lại các phương án.");
        List<GeminiRoadmapResponse> options = read(preview.getOptionsJson());
        if (optionIndex < 0 || optionIndex >= options.size()) throw new IllegalArgumentException("Phương án được chọn không hợp lệ.");
        return new Selection(options.get(optionIndex), readSchedule(preview.getScheduleJson()));
    }

    /** Đánh dấu bản xem trước đã dùng (vd. đã gửi phương án cho bác sĩ). */
    @org.springframework.transaction.annotation.Transactional
    public void consume(String previewId, Long userId) {
        repository.findByIdAndUserId(previewId, userId).ifPresent(preview -> {
            if (preview.getConsumedAt() == null) {
                preview.setConsumedAt(Instant.now());
                repository.save(preview);
            }
        });
    }

    public Selection selectWithSchedule(String previewId, Long userId, Instant currentProfileUpdatedAt, int optionIndex) {        RoadmapPreview preview = repository.findByIdAndUserIdForUpdate(previewId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản xem trước của tài khoản này."));
        if (preview.getConsumedAt() != null) {
            throw new IllegalArgumentException("Bản xem trước đã được sử dụng. Hãy tạo phương án mới nếu muốn thay đổi.");
        }
        if (!preview.getExpiresAt().isAfter(Instant.now())) {
            repository.delete(preview);
            throw new IllegalArgumentException("Bản xem trước đã hết hạn. Hãy tạo lại các phương án.");
        }
        if (!preview.getProfileUpdatedAt().equals(currentProfileUpdatedAt)) {
            throw new IllegalArgumentException("Hồ sơ đã thay đổi. Hãy tạo lại bản xem trước trước khi kích hoạt.");
        }
        List<GeminiRoadmapResponse> options = read(preview.getOptionsJson());
        if (optionIndex < 0 || optionIndex >= options.size()) throw new IllegalArgumentException("Phương án được chọn không hợp lệ.");
        preview.setConsumedAt(Instant.now());
        repository.save(preview);
        return new Selection(options.get(optionIndex), readSchedule(preview.getScheduleJson()));
    }

    private String write(List<GeminiRoadmapResponse> options) {
        try { return objectMapper.writeValueAsString(options); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu bản xem trước.", exception); }
    }

    private List<GeminiRoadmapResponse> read(String json) {
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu bản xem trước không hợp lệ.", exception); }
    }

    private String writeSchedule(List<RoadmapSlotRequest> schedule) {
        try { return objectMapper.writeValueAsString(schedule == null ? List.of() : schedule); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu lịch xem trước.", exception); }
    }

    private List<RoadmapSlotRequest> readSchedule(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu lịch xem trước không hợp lệ.", exception); }
    }

    private String writeStrings(List<String> values) {
        try { return objectMapper.writeValueAsString(values); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu ngày dinh dưỡng.", exception); }
    }

    private List<String> readStrings(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu ngày dinh dưỡng không hợp lệ.", exception); }
    }

    public record Selection(GeminiRoadmapResponse plan, List<RoadmapSlotRequest> schedule) { }
}
