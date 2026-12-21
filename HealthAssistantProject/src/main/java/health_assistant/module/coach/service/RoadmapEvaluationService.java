package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapEvaluationResponse;
import health_assistant.module.coach.entity.RoadmapEvaluation;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapEvaluationRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.module.progress.entity.WeightLog;
import health_assistant.module.progress.repository.WeightLogRepository;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.utils.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Kết thúc & đánh giá lộ trình tập luyện.
 *
 * Nguyên tắc:
 * - Cân nặng hiện tại là bắt buộc; ảnh cân nặng là tùy chọn (gửi kèm để đối chiếu).
 * - AI chỉ đọc SỐ trong ảnh khi có ảnh; cân nặng cuối cùng do người dùng xác nhận,
 *   không bao giờ lấy số AI tự nghĩ ra khi ảnh không có số.
 * - Nhận định AI chỉ dựa trên số liệu backend đã tổng hợp; AI lỗi thì dùng nhận định theo quy tắc
 *   và lộ trình vẫn được đánh giá, không chặn người dùng.
 * - Đánh giá là bước kết thúc: lộ trình chuyển COMPLETED để không thao tác buổi tập tiếp được nữa.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RoadmapEvaluationService {

    private static final String COMPLETED = "COMPLETED";
    private static final String RULE_BASED = "RULE_BASED_V1";
    private static final BigDecimal MIN_WEIGHT = BigDecimal.valueOf(10);
    private static final BigDecimal MAX_WEIGHT = BigDecimal.valueOf(400);

    private final RoadmapRecordRepository roadmapRepository;
    private final RoadmapPlanSlotRepository slotRepository;
    private final RoadmapEvaluationRepository evaluationRepository;
    private final WeightLogRepository weightLogRepository;
    private final UserProfileRepository profileRepository;
    private final CloudinaryUploadService uploadService;
    private final GeminiClient geminiClient;
    private final ObjectMapper objectMapper;

    /**
     * Đánh giá lộ trình.
     *
     * @param weightKg cân nặng người dùng nhập (bắt buộc)
     * @param photo    ảnh cân nặng/chỉ số cân (tùy chọn)
     * @param note     ghi chú cảm nhận (tùy chọn)
     * @param early    true khi người dùng đánh giá sớm trước 100%
     */
    @Transactional
    public RoadmapEvaluationResponse evaluate(Long roadmapId, BigDecimal weightKg, MultipartFile photo, String note, boolean early) {
        Long userId = SecurityUtils.getCurrentUserId();
        RoadmapRecord roadmap = roadmapRepository.findByIdAndUserIdForUpdate(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        if (!"ACTIVE".equals(roadmap.getStatus()) && !"REBUILD_REQUIRED".equals(roadmap.getStatus())) {
            throw new IllegalArgumentException("Chỉ đánh giá được lộ trình đang hoạt động.");
        }
        if (weightKg == null) throw new IllegalArgumentException("Cân nặng hiện tại là bắt buộc khi đánh giá.");
        if (weightKg.compareTo(MIN_WEIGHT) < 0 || weightKg.compareTo(MAX_WEIGHT) > 0) {
            throw new IllegalArgumentException("Cân nặng phải trong khoảng 10-400 kg.");
        }
        boolean hasPhoto = photo != null && !photo.isEmpty();
        if (hasPhoto) uploadService.validateImageFile(photo);

        RoadmapStats stats = stats(roadmap);
        // Đánh giá lần đầu là kết thúc lộ trình; đánh giá lại thì giữ lịch sử và cập nhật báo cáo.
        if (stats.progressPercent() < 100 && !early) {
            throw new IllegalArgumentException("Lộ trình chưa hoàn thành 100%. Hãy dùng \"Đánh giá sớm\" nếu muốn kết thúc trước.");
        }
        String photoUrl = hasPhoto ? uploadService.uploadActivityEvidence(userId, photo).secureUrl() : null;

        Optional<BigDecimal> baseline = baselineWeight(userId, roadmap);
        BigDecimal finalWeight = weightKg.setScale(2, RoundingMode.HALF_UP);
        double change = baseline.map(start -> finalWeight.subtract(start).doubleValue()).orElse(0.0);

        List<String> strengths = new ArrayList<>();
        List<String> gaps = new ArrayList<>();
        List<String> recommendations = new ArrayList<>();
        List<String> limitations = new ArrayList<>();
        limitations.add("Đánh giá dựa trên dữ liệu bạn đã ghi trong app và cân nặng bạn gửi; không phải chẩn đoán y khoa.");
        limitations.add("Thay đổi cân nặng còn do chế độ ăn ngoài lộ trình, sinh hoạt, giấc ngủ – không thể kết luận hoàn toàn do lộ trình.");
        if (hasPhoto) limitations.add("Ảnh cân nặng chỉ dùng để đối chiếu; AI không suy ra tỷ lệ mỡ hay khối lượng cơ từ ảnh.");
        if (roadmap.getStartDate() != null && roadmap.getDurationWeeks() != null) {
            LocalDate plannedEnd = roadmap.getStartDate().plusDays(roadmap.getDurationWeeks() * 7L - 1);
            if (stats.progressPercent() < 100) limitations.add("Bạn kết thúc khi mới " + stats.progressPercent() + "% lộ trình, còn hạn đến " + plannedEnd + ".");
        }

        if (stats.completedSlots() > 0) strengths.add("Hoàn thành " + stats.completedSlots() + "/" + stats.totalSlots() + " buổi tập.");
        if (stats.progressPercent() >= 70) strengths.add("Mức độ hoàn thành tốt (" + stats.progressPercent() + "%).");
        if (stats.completedDays() > 0) strengths.add("Hoàn thành trọn " + stats.completedDays() + "/" + stats.totalActiveDays() + " ngày có lịch.");
        if (stats.actualMinutes() > 0) strengths.add("Tổng thời gian vận động " + stats.actualMinutes() + " phút.");
        if (stats.totalDistanceKm() > 0) strengths.add(String.format(Locale.ROOT, "Đã chạy/đi %.1f km.", stats.totalDistanceKm()));
        if (baseline.isPresent() && change < 0) strengths.add("Cân nặng giảm " + Math.abs(round1(change)) + " kg so với lúc bắt đầu.");

        if (stats.skippedSlots() > 0) gaps.add(stats.skippedSlots() + " buổi bị bỏ qua.");
        if (stats.remainingSlots() > 0) gaps.add(stats.remainingSlots() + " buổi chưa xử lý.");
        if (stats.progressPercent() < 50) gaps.add("Mức độ hoàn thành dưới 50%.");
        if (!baseline.isPresent()) gaps.add("Chưa có cân nặng lúc bắt đầu nên khó so sánh chính xác.");

        if (!baseline.isPresent()) recommendations.add("Cập nhật cân nặng trong Hồ sơ sức khỏe để lần sau so sánh được.");
        if (stats.progressPercent() < 60) recommendations.add("Chọn lịch ít buổi hơn mỗi tuần hoặc khung giờ dễ theo hơn để duy trì đều.");
        if (stats.skippedSlots() > 0) recommendations.add("Xem lại các buổi bị bỏ qua để biết lý do (bận, quá sức, thiếu thời gian) và điều chỉnh lộ trình sau.");
        recommendations.add("Duy trì vận động đều và theo dõi cân nặng định kỳ để lộ trình sau sát thực tế hơn.");
        recommendations.add("Tham khảo bác sĩ nếu cân nặng thay đổi bất thường hoặc bạn có bệnh lý nền.");

        int score = score(stats.progressPercent(), change, baseline.isPresent());
        String summary = "Lộ trình \"" + roadmap.getTitle() + "\": hoàn thành " + stats.completedSlots() + "/" + stats.totalSlots()
                + " buổi (" + stats.progressPercent() + "%)"
                + (baseline.isPresent() ? ", cân nặng " + baseline.get() + " → " + finalWeight + " kg (" + signed(change) + " kg)" : ", cân nặng hiện tại " + finalWeight + " kg")
                + ". Điểm đánh giá " + score + "/100.";

        String aiAssessment = aiAssessment(roadmap, stats, baseline.orElse(null), finalWeight, change, note);
        boolean aiUsed = aiAssessment != null;
        // AI không dùng được → nhận định là bản tóm tắt theo quy tắc, vẫn đủ nội dung cho người dùng đọc.
        if (!aiUsed) aiAssessment = summary;
        String modelVersion = aiUsed ? geminiModelLabel() : RULE_BASED;

        RoadmapEvaluationResponse response = new RoadmapEvaluationResponse(roadmapId, roadmap.getTitle(), COMPLETED,
                early || stats.progressPercent() < 100, stats.progressPercent(), stats.totalSlots(), stats.completedSlots(),
                stats.skippedSlots(), stats.cancelledSlots(), stats.remainingSlots(), stats.completedDays(), stats.totalActiveDays(),
                stats.plannedMinutes(), stats.actualMinutes(), stats.mealsPlanned(), stats.mealsSelected(),
                round1(stats.totalDistanceKm()), stats.totalSteps(),
                baseline.orElse(null), finalWeight, round1(change), photoUrl, score,
                summary, strengths, gaps, limitations, recommendations, aiAssessment, modelVersion, Instant.now().toString());

        save(roadmap, userId, response, early || stats.progressPercent() < 100);
        // Đánh giá xong là lộ trình kết thúc: khóa mọi thao tác buổi tập tiếp theo.
        roadmap.setStatus(COMPLETED);
        roadmapRepository.save(roadmap);
        return response;
    }

    /** Báo cáo đánh giá đã có của lộ trình (nếu đã đánh giá). */
    @Transactional(readOnly = true)
    public RoadmapEvaluationResponse evaluation(Long roadmapId) {
        Long userId = SecurityUtils.getCurrentUserId();
        roadmapRepository.findByIdAndUserId(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        RoadmapEvaluation entity = evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(roadmapId)
                .orElseThrow(() -> new EntityNotFoundException("Lộ trình này chưa được đánh giá."));
        try {
            return objectMapper.readValue(entity.getEvaluationJson(), RoadmapEvaluationResponse.class);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Báo cáo đánh giá bị hỏng.", exception);
        }
    }

    // ---------------------------------------------------------------- Tổng hợp số liệu

    /** Số liệu thống kê của lộ trình – dùng chung cho cả đánh giá và nhận định AI. */
    private record RoadmapStats(int totalSlots, int completedSlots, int skippedSlots, int cancelledSlots, int remainingSlots,
                                int completedDays, int totalActiveDays, int progressPercent, int plannedMinutes, int actualMinutes,
                                int mealsPlanned, int mealsSelected, double totalDistanceKm, int totalSteps) { }

    private RoadmapStats stats(RoadmapRecord roadmap) {
        List<RoadmapPlanSlot> slots = slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(roadmap.getId());
        int completed = 0, skipped = 0, cancelled = 0, remaining = 0, plannedMinutes = 0, actualMinutes = 0;
        double distanceKm = 0;
        int steps = 0;
        java.util.Map<Integer, List<RoadmapPlanSlot>> byDay = new java.util.TreeMap<>();
        for (RoadmapPlanSlot slot : slots) {
            byDay.computeIfAbsent(slot.getDayIndex(), ignored -> new ArrayList<>()).add(slot);
            plannedMinutes += slot.getDurationMinutes();
            actualMinutes += slot.getActualDurationMinutes() == null ? 0 : slot.getActualDurationMinutes();
            switch (slot.getStatus() == null ? "UPCOMING" : slot.getStatus()) {
                case COMPLETED -> completed++;
                case "SKIPPED" -> skipped++;
                case "CANCELLED" -> cancelled++;
                default -> remaining++;
            }
            String metrics = slot.getVerifiedMetricsJson();
            if (metrics != null && !metrics.isBlank()) {
                try {
                    JsonNode node = objectMapper.readTree(metrics);
                    if (node.path("distanceKm").isNumber()) distanceKm += node.path("distanceKm").asDouble();
                    if (node.path("steps").isNumber()) steps += node.path("steps").asInt();
                } catch (JsonProcessingException ignored) {
                    // Chỉ số hỏng thì bỏ qua, không ảnh hưởng tổng hợp còn lại.
                }
            }
        }
        int completedDays = Math.toIntExact(byDay.values().stream()
                .filter(day -> day.stream().allMatch(slot -> COMPLETED.equals(slot.getStatus()))).count());
        int percent = slots.isEmpty() ? 0 : Math.round(completed * 100f / slots.size());
        List<RoadmapDayDetail> days = readDays(roadmap);
        int mealsPlanned = Math.toIntExact(days.stream().filter(item -> !isTraining(item)).count());
        int mealsSelected = Math.toIntExact(days.stream().filter(item -> !isTraining(item) && item.selectedMeal() != null && !item.selectedMeal().isBlank()).count());
        return new RoadmapStats(slots.size(), completed, skipped, cancelled, remaining, completedDays, byDay.size(),
                percent, plannedMinutes, actualMinutes, mealsPlanned, mealsSelected, distanceKm, steps);
    }

    private static boolean isTraining(RoadmapDayDetail item) {
        return item.startTime() != null && item.endTime() != null;
    }

    private List<RoadmapDayDetail> readDays(RoadmapRecord roadmap) {
        if (roadmap.getDayDetailsJson() == null || roadmap.getDayDetailsJson().isBlank()) return List.of();
        try {
            return objectMapper.readValue(roadmap.getDayDetailsJson(),
                    objectMapper.getTypeFactory().constructCollectionType(List.class, RoadmapDayDetail.class));
        } catch (JsonProcessingException exception) {
            return List.of();
        }
    }

    /** Cân nặng lúc bắt đầu: nhật ký cân nặng gần ngày bắt đầu, nếu không có thì hồ sơ sức khỏe. */
    private Optional<BigDecimal> baselineWeight(Long userId, RoadmapRecord roadmap) {
        LocalDate start = roadmap.getStartDate();
        List<WeightLog> logs = weightLogRepository.findAllByUserIdOrderByMeasuredOnAsc(userId);
        if (start != null && !logs.isEmpty()) {
            Optional<WeightLog> nearest = logs.stream()
                    .filter(log -> !log.getMeasuredOn().isAfter(start))
                    .max(java.util.Comparator.comparing(WeightLog::getMeasuredOn));
            if (nearest.isPresent()) return Optional.of(nearest.get().getWeightKg());
            // Chưa có lần đo trước ngày bắt đầu → lấy lần đo sớm nhất trong lộ trình.
            return Optional.of(logs.get(0).getWeightKg());
        }
        if (!logs.isEmpty()) return Optional.of(logs.get(logs.size() - 1).getWeightKg());
        return profileRepository.findByUserId(userId)
                .map(UserProfile::getWeightKg)
                .filter(value -> value != null && value > 0)
                .map(BigDecimal::valueOf);
    }

    /** Điểm 0-100: 70% mức hoàn thành, 30% mức tiến bộ cân nặng (khi có dữ liệu ban đầu). */
    static int score(int progressPercent, double weightChangeKg, boolean hasBaseline) {
        double progressPart = Math.max(0, Math.min(100, progressPercent)) * 0.7;
        if (!hasBaseline) return (int) Math.round(progressPart + 30 * 0.5);
        // Giảm 2 kg trở lên là tối đa điểm tiến bộ; tăng cân chỉ được một phần nhỏ.
        double progressWeight = weightChangeKg <= 0
                ? Math.min(30, Math.abs(weightChangeKg) / 2.0 * 30)
                : Math.max(0, 18 - Math.min(18, weightChangeKg * 6));
        return (int) Math.round(progressPart + progressWeight);
    }

    // ---------------------------------------------------------------- AI

    /** Nhận định AI; null khi AI chưa cấu hình hoặc lỗi (nơi gọi dùng bản tóm tắt theo quy tắc). */
    private String aiAssessment(RoadmapRecord roadmap, RoadmapStats stats, BigDecimal baseline, BigDecimal finalWeight,
                                double change, String note) {
        if (!geminiClient.isConfigured()) return null;
        StringBuilder data = new StringBuilder();
        data.append("Lộ trình: ").append(roadmap.getTitle()).append('\n');
        data.append("Thời gian: ").append(roadmap.getStartDate()).append(" → ")
                .append(roadmap.getDurationWeeks() == null ? "?" : roadmap.getStartDate() == null ? "?" : roadmap.getStartDate().plusDays(roadmap.getDurationWeeks() * 7L - 1)).append('\n');
        data.append("Buổi tập: tổng ").append(stats.totalSlots()).append(", hoàn thành ").append(stats.completedSlots())
                .append(", bỏ qua ").append(stats.skippedSlots()).append(", hủy ").append(stats.cancelledSlots())
                .append(", chưa xử lý ").append(stats.remainingSlots()).append(" → ").append(stats.progressPercent()).append("%\n");
        data.append("Ngày: hoàn thành trọn ").append(stats.completedDays()).append('/').append(stats.totalActiveDays()).append('\n');
        data.append("Thời gian vận động: ").append(stats.actualMinutes()).append(" phút / dự kiến ").append(stats.plannedMinutes()).append(" phút\n");
        if (stats.totalDistanceKm() > 0 || stats.totalSteps() > 0) {
            data.append(String.format(Locale.ROOT, "Chạy/đi bộ: %.1f km, %d bước\n", stats.totalDistanceKm(), stats.totalSteps()));
        }
        data.append("Bữa ăn trong lịch: ").append(stats.mealsPlanned()).append(", đã chọn món ").append(stats.mealsSelected()).append('\n');
        data.append("Cân nặng: ").append(baseline == null ? "không có dữ liệu ban đầu" : baseline + " kg")
                .append(" → ").append(finalWeight).append(" kg (").append(signed(change)).append(" kg)\n");
        if (note != null && !note.isBlank()) data.append("Cảm nhận người dùng: ").append(note.trim()).append('\n');
        try {
            String prompt = """
                    Bạn là huấn luyện viên sức khỏe. Dựa CHỈ trên số liệu cuối kỳ dưới đây, hãy nhận định ngắn gọn bằng tiếng Việt (tối đa 180 từ):
                    - Mức độ hoàn thành và điều đáng khen.
                    - Cân nặng thay đổi thế nào so với lúc bắt đầu và có hợp lý không.
                    - 2-3 gợi ý cụ thể cho lộ trình sau.
                    Không chẩn đoán bệnh, không kết luận thay đổi cân nặng hoàn toàn do lộ trình. Không bịa số liệu không có.
                    Số liệu:
                    %s
                    """.formatted(data);
            JsonNode output = objectMapper.readTree(geminiClient.generateJson(prompt, assessmentSchema(), GeminiClient.Options.DEFAULT));
            String text = output.path("assessment").asText("").trim();
            return text.isBlank() ? null : text;
        } catch (RuntimeException | JsonProcessingException exception) {
            log.warn("Roadmap evaluation AI assessment fallback ({}: {})", exception.getClass().getSimpleName(), exception.getMessage());
            return null;
        }
    }

    private JsonNode assessmentSchema() {
        ObjectNode schema = objectMapper.createObjectNode();
        schema.put("type", "OBJECT");
        ObjectNode properties = schema.putObject("properties");
        properties.putObject("assessment").put("type", "STRING");
        schema.putArray("required").add("assessment");
        return schema;
    }

    private String geminiModelLabel() {
        return "GEMINI_AI";
    }

    // ---------------------------------------------------------------- Lưu & tiện ích

    private void save(RoadmapRecord roadmap, Long userId, RoadmapEvaluationResponse response, boolean early) {
        RoadmapEvaluation entity = evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(roadmap.getId())
                .orElseGet(RoadmapEvaluation::new);
        entity.setRoadmapId(roadmap.getId());
        entity.setUserId(userId);
        entity.setBaselineWeightKg(response.baselineWeightKg());
        entity.setFinalWeightKg(response.finalWeightKg());
        entity.setWeightChangeKg(BigDecimal.valueOf(response.weightChangeKg()));
        entity.setWeightPhotoUrl(response.weightPhotoUrl());
        entity.setCompletionPercent(response.progressPercent());
        entity.setEarly(early);
        entity.setScore(response.score());
        entity.setSummary(response.summary());
        entity.setModelVersion(response.modelVersion());
        if (entity.getCreatedAt() == null) entity.setCreatedAt(Instant.now());
        try {
            entity.setEvaluationJson(objectMapper.writeValueAsString(response));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Không lưu được báo cáo đánh giá.", exception);
        }
        evaluationRepository.save(entity);
    }

    private static String signed(double value) {
        return (value > 0 ? "+" : "") + round1(value);
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }
}
