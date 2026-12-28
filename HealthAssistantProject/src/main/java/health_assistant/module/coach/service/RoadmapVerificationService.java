package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.dto.RoadmapVerificationResponse;
import health_assistant.module.coach.entity.RoadmapEvidence;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.repository.RoadmapEvidenceRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.media.service.CloudinaryUploadService;
import health_assistant.utils.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Xác minh hoàn thành buổi chạy bộ/đi bộ bằng ảnh kết quả từ ứng dụng ngoài.
 *
 * Nguyên tắc: mục tiêu gốc do lộ trình đặt ra (slot.targetJson) là chuẩn, AI chỉ đọc ảnh và trích xuất
 * chỉ số, backend tự đối chiếu. AI không được tạo lại mục tiêu, và lỗi AI không bao giờ tự đánh hoàn thành.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RoadmapVerificationService {

    /** Trạng thái chờ xác minh (đang gửi/xử lý ảnh). */
    public static final String PENDING = "PENDING_VERIFICATION";
    /** Ảnh không đọc được hoặc thiếu ảnh → cần gửi thêm. */
    public static final String NEED_MORE_EVIDENCE = "NEED_MORE_EVIDENCE";
    /** Đọc được nhưng chưa đạt chỉ số bắt buộc. */
    public static final String NOT_MET = "NOT_MET";
    /** Đã đạt mục tiêu và được backend xác nhận. */
    public static final String VERIFIED = RoadmapSlotGuard.VERIFIED;

    private static final int MAX_IMAGES = 4;
    private static final GeminiClient.Options VERIFY_OPTIONS = new GeminiClient.Options(2048, java.time.Duration.ofSeconds(50), 1);

    private final RoadmapRecordRepository roadmapRepository;
    private final RoadmapPlanSlotRepository slotRepository;
    private final RoadmapEvidenceRepository evidenceRepository;
    private final CloudinaryUploadService uploadService;
    private final GeminiClient geminiClient;
    private final ObjectMapper objectMapper;
    private final RoadmapSlotGuard slotGuard;

    /**
     * Gửi ảnh bằng chứng cho một buổi chạy/đi bộ, AI đọc ảnh và backend đối chiếu mục tiêu gốc.
     * Chỉ chủ lộ trình, chỉ buổi chạy bộ/đi bộ, lộ trình đang ACTIVE.
     */
    @Transactional
    public RoadmapVerificationResponse verify(Long roadmapId, Long slotId, List<MultipartFile> images) {
        Long userId = SecurityUtils.getCurrentUserId();
        RoadmapRecord roadmap = roadmapRepository.findByIdAndUserId(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        if (!"ACTIVE".equals(roadmap.getStatus())) throw new IllegalArgumentException("Chỉ xác minh được hoạt động của lộ trình đang chạy.");
        if (images == null || images.isEmpty()) throw new IllegalArgumentException("Hãy chọn ít nhất một ảnh kết quả.");
        if (images.size() > MAX_IMAGES) throw new IllegalArgumentException("Mỗi lần chỉ gửi tối đa " + MAX_IMAGES + " ảnh.");

        RoadmapPlanSlot slot = slotRepository.findByIdAndRoadmapIdForUpdate(slotId, roadmapId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy khung giờ trong lộ trình này."));
        if (!slotGuard.requiresImageVerification(slot)) {
            throw new IllegalArgumentException("Hoạt động này hoàn thành bằng nút xác nhận, không cần gửi ảnh.");
        }
        String slotStatus = slot.getStatus() == null ? "UPCOMING" : slot.getStatus();
        if ("SKIPPED".equals(slotStatus) || "CANCELLED".equals(slotStatus) || "COMPLETED".equals(slotStatus)) {
            throw new IllegalArgumentException("Khung giờ đã kết thúc nên không xác minh được nữa.");
        }

        // 1) Mục tiêu gốc – không cho AI tạo lại.
        RoadmapDayDetail.TargetMetrics target = readTarget(slot);
        if (target == null) throw new IllegalArgumentException("Khung giờ này chưa có mục tiêu để đối chiếu. Hãy tạo lại lịch chi tiết.");
        List<String> required = target.requiredMetrics().isEmpty()
                ? List.of("RUNNING".equalsIgnoreCase(slot.getActivityType()) ? "distanceKm" : "steps")
                : target.requiredMetrics();

        // 2) Ảnh: đọc nội dung trước khi upload để gọi AI, rồi lưu ảnh.
        List<String> mimeTypes = new ArrayList<>();
        List<String> base64 = new ArrayList<>();
        List<String> urls = new ArrayList<>();
        for (MultipartFile image : images) {
            uploadService.validateImageFile(image);
            try {
                String mime = image.getContentType() == null ? "image/jpeg" : image.getContentType().toLowerCase(Locale.ROOT);
                mimeTypes.add(mime);
                base64.add(Base64.getEncoder().encodeToString(image.getBytes()));
            } catch (java.io.IOException exception) {
                throw new IllegalArgumentException("Không đọc được ảnh đã chọn.", exception);
            }
        }

        // 3) AI đọc ảnh – chỉ trích xuất chỉ số, không quyết định hoàn thành.
        Extracted extracted;
        String rawJson = null;
        try {
            rawJson = generateWithRetry(slot, target, required, mimeTypes.get(0), base64.get(0));
            extracted = parseExtraction(rawJson);
            // Ảnh thứ 2 trở đi: đọc thêm và lấy giá trị lớn nhất cho từng chỉ số (nhiều ảnh có thể là từng phần buổi tập).
            for (int index = 1; index < base64.size(); index++) {
                String extraRaw = generateWithRetry(slot, target, required, mimeTypes.get(index), base64.get(index));
                extracted = extracted.merge(parseExtraction(extraRaw));
            }
        } catch (RuntimeException exception) {
            // AI lỗi/timeout: giữ trạng thái cũ, báo thử lại, KHÔNG hoàn thành.
            log.warn("Xác minh ảnh bằng AI thất bại ({}: {})", exception.getClass().getSimpleName(), exception.getMessage());
            throw new IllegalArgumentException("AI đang bận nên chưa xác minh được ảnh. Vui lòng thử lại sau.", exception);
        }

        for (MultipartFile image : images) urls.add(uploadService.uploadActivityEvidence(userId, image).secureUrl());

        // 4) Backend đối chiếu có cấu trúc.
        List<String> missing = new ArrayList<>();
        if (!extracted.readable()) {
            RoadmapEvidence evidence = saveEvidence(roadmap, slot, userId, urls, rawJson, extracted, "UNREADABLE",
                    extracted.message().isBlank() ? "Không đọc được số liệu trong ảnh. Hãy gửi ảnh rõ hơn." : extracted.message());
            slot.setVerificationStatus(NEED_MORE_EVIDENCE);
            slotRepository.saveAndFlush(slot);
            return response(evidence, "NEED_MORE_EVIDENCE", evidence.getAiMessage(), NEED_MORE_EVIDENCE, slot.getStatus(), extracted, missing);
        }
        for (String metric : required) {
            Double requiredValue = target.valueOf(metric);
            Double actual = extracted.valueOf(metric);
            if (requiredValue == null) continue;
            if (actual == null || actual + 1e-9 < requiredValue) missing.add(metric);
        }
        boolean met = missing.isEmpty();
        String message = met
                ? "AI đọc ảnh thấy bạn đã đạt mục tiêu của buổi: " + summary(extracted) + "."
                : "AI đọc ảnh thấy " + summary(extracted) + " nhưng chưa đạt mục tiêu " + requiredLabel(missing, target) + ". Bạn có thể gửi thêm ảnh.";
        RoadmapEvidence evidence = saveEvidence(roadmap, slot, userId, urls, rawJson, extracted, met ? "MET" : "NOT_MET", message);

        if (met) {
            slot.setVerificationStatus(VERIFIED);
            slot.setVerifiedAt(Instant.now());
            slot.setVerifiedMetricsJson(writeJson(extracted.toMap()));
            slot.setStatus("COMPLETED");
            slot.setCompletedAt(Instant.now());
            slot.setActualDurationMinutes(extracted.durationMinutes() != null ? extracted.durationMinutes() : slot.getDurationMinutes());
            slotRepository.saveAndFlush(slot);
            return response(evidence, "MET", message, VERIFIED, "COMPLETED", extracted, missing);
        }
        slot.setVerificationStatus(NOT_MET);
        slotRepository.saveAndFlush(slot);
        return response(evidence, "NOT_MET", message, NOT_MET, slot.getStatus(), extracted, missing);
    }

    /** Lịch sử bằng chứng của một buổi (mới nhất trước). */
    @Transactional(readOnly = true)
    public List<RoadmapVerificationResponse> history(Long roadmapId, Long slotId) {
        Long userId = SecurityUtils.getCurrentUserId();
        roadmapRepository.findByIdAndUserId(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        RoadmapPlanSlot slot = slotRepository.findByIdAndRoadmap_Id(slotId, roadmapId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy khung giờ trong lộ trình này."));
        return evidenceRepository.findAllBySlotIdAndUserIdOrderByCreatedAtDesc(slotId, userId).stream()
                .map(evidence -> new RoadmapVerificationResponse(evidence.getId(), evidence.getOutcome(), evidence.getAiMessage(),
                        slot.getVerificationStatus(), slot.getStatus(),
                        number(readMetrics(evidence), "distanceKm"), integer(readMetrics(evidence), "steps"), integer(readMetrics(evidence), "durationMinutes"),
                        List.of(), readUrls(evidence), evidence.getCreatedAt()))
                .toList();
    }

    private RoadmapDayDetail.TargetMetrics readTarget(RoadmapPlanSlot slot) {
        if (slot.getTargetJson() == null || slot.getTargetJson().isBlank()) return null;
        try {
            return objectMapper.readValue(slot.getTargetJson(), RoadmapDayDetail.TargetMetrics.class);
        } catch (JsonProcessingException exception) {
            log.warn("target_json không đọc được của slot {}", slot.getId());
            return null;
        }
    }

    /** Gọi AI đọc 1 ảnh bằng chứng: 50s/lần, thử lại 1 lần khi proxy treo/5xx. */
    private String generateWithRetry(RoadmapPlanSlot slot, RoadmapDayDetail.TargetMetrics target,
                                     List<String> required, String mimeType, String imageBase64) {
        return geminiClient.generateJson(verificationPrompt(slot, target, required), verificationSchema(),
                mimeType, imageBase64, VERIFY_OPTIONS);
    }

    private String verificationPrompt(RoadmapPlanSlot slot, RoadmapDayDetail.TargetMetrics target, List<String> required) {
        return """
                Bạn là trợ lý thể lực đọc ảnh kết quả tập luyện (ảnh chụp từ ứng dụng chạy bộ/đi bộ). Trả lời bằng tiếng Việt.
                Buổi tập cần xác minh: %s – %s, khung giờ %s-%s.
                MỤC TIÊU ĐÃ CHỐT CỦA BUỔI (không được thay đổi, không được đặt lại mục tiêu mới): %s.
                Chỉ số BẮT BUỘC phải đạt: %s.
                Nhiệm vụ: đọc số liệu có trong ảnh (quãng đường, số bước, thời gian, tốc độ/pace nếu có).
                - Nếu ảnh không hiển thị được số liệu (mờ, không phải ảnh kết quả tập luyện) → readable=false và message nói rõ vì sao.
                - Chỉ lấy số liệu NHÌN THẤY trong ảnh; không ước lượng hộ, không suy ra từ mục tiêu, không cộng dồn khi ảnh không có tổng.
                - distanceKm tính theo km (ảnh ghi mét thì chia 1000). steps là số bước. durationMinutes là số phút vận động.
                - Không nhận xét sức khỏe, không đưa lời khuyên y tế. Không quyết định buổi tập hoàn thành hay chưa – chỉ trích xuất.
                """.formatted(slot.getActivityType(), slot.getActivity(), slot.getStartTime(), slot.getEndTime(),
                target.metricLabel().isBlank() ? target.completionCriteria() : target.metricLabel(),
                String.join(", ", required));
    }

    private JsonNode verificationSchema() {
        ObjectNode schema = objectMapper.createObjectNode();
        schema.put("type", "OBJECT");
        ObjectNode properties = schema.putObject("properties");
        properties.putObject("readable").put("type", "BOOLEAN");
        properties.putObject("distanceKm").put("type", "NUMBER");
        properties.putObject("steps").put("type", "INTEGER");
        properties.putObject("durationMinutes").put("type", "INTEGER");
        properties.putObject("message").put("type", "STRING");
        schema.putArray("required").add("readable").add("message");
        return schema;
    }

    /** Chỉ số AI đọc được từ (các) ảnh. */
    private record Extracted(boolean readable, Double distanceKm, Integer steps, Integer durationMinutes, String message) {
        static Extracted unreadable(String message) { return new Extracted(false, null, null, null, message); }

        Extracted merge(Extracted other) {
            return new Extracted(readable || other.readable, max(distanceKm, other.distanceKm), max(steps, other.steps),
                    max(durationMinutes, other.durationMinutes), message == null || message.isBlank() ? other.message : message);
        }

        private static Double max(Double a, Double b) { return a == null ? b : b == null ? a : Math.max(a, b); }
        private static Integer max(Integer a, Integer b) { return a == null ? b : b == null ? a : Math.max(a, b); }

        Double valueOf(String metric) {
            return switch (metric) {
                case "distanceKm" -> distanceKm;
                case "steps" -> steps == null ? null : steps.doubleValue();
                case "durationMinutes" -> durationMinutes == null ? null : durationMinutes.doubleValue();
                default -> null;
            };
        }

        Map<String, Object> toMap() {
            Map<String, Object> map = new java.util.LinkedHashMap<>();
            map.put("readable", readable);
            if (distanceKm != null) map.put("distanceKm", distanceKm);
            if (steps != null) map.put("steps", steps);
            if (durationMinutes != null) map.put("durationMinutes", durationMinutes);
            if (message != null && !message.isBlank()) map.put("message", message);
            return map;
        }
    }

    private Extracted parseExtraction(String raw) {
        try {
            JsonNode node = objectMapper.readTree(raw);
            boolean readable = node.path("readable").asBoolean(false);
            String message = node.path("message").asText("").trim();
            if (!readable) return Extracted.unreadable(message);
            Double distance = node.path("distanceKm").isNumber() ? Math.max(0, Math.min(100, node.path("distanceKm").asDouble())) : null;
            Integer steps = node.path("steps").isNumber() ? Math.max(0, Math.min(100_000, node.path("steps").asInt())) : null;
            Integer minutes = node.path("durationMinutes").isNumber() ? Math.max(0, Math.min(1440, node.path("durationMinutes").asInt())) : null;
            if (distance == null && steps == null && minutes == null) return Extracted.unreadable(message.isBlank() ? "Ảnh không có số liệu tập luyện." : message);
            return new Extracted(true, distance, steps, minutes, message);
        } catch (JsonProcessingException exception) {
            return Extracted.unreadable("AI trả kết quả không đọc được, vui lòng thử lại.");
        }
    }

    private RoadmapEvidence saveEvidence(RoadmapRecord roadmap, RoadmapPlanSlot slot, Long userId, List<String> urls,
                                         String rawJson, Extracted extracted, String outcome, String message) {
        RoadmapEvidence evidence = new RoadmapEvidence();
        evidence.setRoadmapId(roadmap.getId());
        evidence.setSlotId(slot.getId());
        evidence.setUserId(userId);
        evidence.setImageUrl(urls.isEmpty() ? null : urls.get(0));
        evidence.setImageUrlsJson(writeJson(urls));
        evidence.setAiRawJson(rawJson);
        evidence.setExtractedMetricsJson(writeJson(extracted.toMap()));
        evidence.setOutcome(outcome);
        evidence.setAiMessage(message == null ? null : message.substring(0, Math.min(600, message.length())));
        return evidenceRepository.saveAndFlush(evidence);
    }

    private RoadmapVerificationResponse response(RoadmapEvidence evidence, String outcome, String message, String verificationStatus,
                                                 String slotStatus, Extracted extracted, List<String> missing) {
        return new RoadmapVerificationResponse(evidence.getId(), outcome, message, verificationStatus, slotStatus,
                extracted.distanceKm(), extracted.steps(), extracted.durationMinutes(), List.copyOf(missing), readUrls(evidence), evidence.getCreatedAt());
    }

    private String summary(Extracted extracted) {
        List<String> parts = new ArrayList<>();
        if (extracted.distanceKm() != null) parts.add(String.format(Locale.ROOT, "%.1f km", extracted.distanceKm()));
        if (extracted.steps() != null) parts.add(String.format(Locale.ROOT, "%,d bước", extracted.steps()).replace(',', '.'));
        if (extracted.durationMinutes() != null) parts.add(extracted.durationMinutes() + " phút");
        return parts.isEmpty() ? "chưa có số liệu" : String.join(" · ", parts);
    }

    private String requiredLabel(List<String> missing, RoadmapDayDetail.TargetMetrics target) {
        List<String> parts = new ArrayList<>();
        for (String metric : missing) {
            Double value = target.valueOf(metric);
            parts.add(switch (metric) {
                case "distanceKm" -> String.format(Locale.ROOT, "%.1f km", value == null ? 0 : value);
                case "steps" -> String.format(Locale.ROOT, "%,d bước", value == null ? 0 : Math.round(value)).replace(',', '.');
                default -> value == null ? metric : Math.round(value) + " phút";
            });
        }
        return String.join(", ", parts);
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Không lưu được dữ liệu xác minh.", exception);
        }
    }

    private JsonNode readMetrics(RoadmapEvidence evidence) {
        try {
            return evidence.getExtractedMetricsJson() == null ? objectMapper.createObjectNode()
                    : objectMapper.readTree(evidence.getExtractedMetricsJson());
        } catch (JsonProcessingException exception) {
            return objectMapper.createObjectNode();
        }
    }

    private List<String> readUrls(RoadmapEvidence evidence) {
        try {
            if (evidence.getImageUrlsJson() == null) return evidence.getImageUrl() == null ? List.of() : List.of(evidence.getImageUrl());
            return objectMapper.readValue(evidence.getImageUrlsJson(), new com.fasterxml.jackson.core.type.TypeReference<List<String>>() {});
        } catch (JsonProcessingException exception) {
            return List.of();
        }
    }

    private static Double number(JsonNode node, String field) {
        return node.path(field).isNumber() ? node.path(field).asDouble() : null;
    }

    private static Integer integer(JsonNode node, String field) {
        return node.path(field).isNumber() ? node.path(field).asInt() : null;
    }
}
