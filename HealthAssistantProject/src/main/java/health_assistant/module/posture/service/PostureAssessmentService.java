package health_assistant.module.posture.service;

import health_assistant.module.posture.dto.Point3D;
import health_assistant.module.posture.dto.PostureAssessmentRequest;
import health_assistant.module.posture.dto.PostureAssessmentResponse;
import health_assistant.module.posture.dto.PostureImageAssessmentResponse;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.media.service.CloudinaryUploadService;
import org.springframework.stereotype.Service;
import health_assistant.module.posture.entity.PostureReport;
import health_assistant.module.posture.repository.PostureReportRepository;
import health_assistant.utils.SecurityUtils;
import lombok.RequiredArgsConstructor;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.web.multipart.MultipartFile;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class PostureAssessmentService {
    private final PostureReportRepository reportRepository;
    private final ObjectMapper objectMapper;
    private final GeminiClient geminiClient;
    private final CloudinaryUploadService imageValidator;
    private static final double MIN_VISIBILITY = 0.5;
    private static final double SHOULDER_THRESHOLD = 3.0;
    private static final double PELVIS_THRESHOLD = 3.0;
    private static final double FORWARD_HEAD_THRESHOLD = 10.0;
    /** Ảnh/base64 gửi Gemini có thể xử lý lâu qua proxy: 50s/lần, thử lại 1 lần (tổng < 120s của app). */
    private static final GeminiClient.Options POSTURE_IMAGE_OPTIONS =
            new GeminiClient.Options(2048, java.time.Duration.ofSeconds(50), 1);

    public PostureAssessmentResponse assess(PostureAssessmentRequest request) {
        List<Point3D> points = List.of(request.leftShoulder(), request.rightShoulder(),
                request.leftHip(), request.rightHip(), request.leftEar(), request.rightEar(), request.neck());
        boolean reliable = points.stream().allMatch(point -> point.isVisible(MIN_VISIBILITY));

        double shoulder = angleOfLine(request.leftShoulder(), request.rightShoulder());
        double pelvis = angleOfLine(request.leftHip(), request.rightHip());
        double forwardHead = forwardHeadAngle(request);
        List<String> findings = new ArrayList<>();
        List<String> recommendations = new ArrayList<>();
        if (!reliable) {
            findings.add("Chưa nhận đủ điểm mốc. Hãy lùi xa và chỉnh camera để thấy toàn bộ cơ thể.");
        }
        if (shoulder >= SHOULDER_THRESHOLD) {
            findings.add("Phát hiện chênh lệch hai vai.");
            recommendations.add("Tập kiểm soát bả vai và tăng độ linh hoạt lưng trên.");
        }
        if (pelvis >= PELVIS_THRESHOLD) {
            findings.add("Phát hiện độ nghiêng khung chậu.");
            recommendations.add("Tập kiểm soát cơ mông và cơ trung tâm với khung chậu trung lập.");
        }
        if (forwardHead >= FORWARD_HEAD_THRESHOLD) {
            findings.add("Phát hiện đầu đưa về phía trước.");
            recommendations.add("Tập thu cằm và mở rộng vùng lưng ngực.");
        }
        if (findings.isEmpty()) {
            findings.add("Chưa phát hiện sai lệch đáng kể theo ngưỡng hiện tại.");
        }
        PostureAssessmentResponse response = new PostureAssessmentResponse(request.view(), reliable, shoulder, pelvis, forwardHead,
                findings, recommendations);
        if (SecurityUtils.getCurrentUser() != null) {
            PostureReport report = new PostureReport();
            report.setUserId(SecurityUtils.getCurrentUserId());
            report.setView(request.view());
            report.setReliable(reliable);
            report.setShoulderImbalanceDegrees(shoulder);
            report.setPelvicTiltDegrees(pelvis);
            report.setForwardHeadDegrees(forwardHead);
            report.setFindings(writeJson(findings));
            report.setRecommendations(writeJson(recommendations));
            report.setCreatedAt(java.time.Instant.now());
            reportRepository.save(report);
        }
        return response;
    }

    /**
     * Đánh giá tình trạng cơ thể từ ảnh (chụp hoặc tải lên) bằng AI thị giác.
     * Dùng cho bước quét tư thế khi không có landmark từ camera pose.
     */
    public PostureImageAssessmentResponse assessImage(MultipartFile image, String view) {
        String postureView = "SIDE".equalsIgnoreCase(view) ? "SIDE" : "FRONT";
        imageValidator.validateImageFile(image);
        if (!geminiClient.isConfigured()) throw new IllegalStateException("AI đánh giá tư thế chưa được cấu hình ở backend.");
        try {
            byte[] bytes = image.getBytes();
            String rawResponse = geminiClient.generateJson(imagePrompt(postureView),
                    imageSchema(), image.getContentType(), Base64.getEncoder().encodeToString(bytes), POSTURE_IMAGE_OPTIONS);
            JsonNode result;
            try {
                result = objectMapper.readTree(rawResponse);
                if (result == null || !result.isObject()) throw new IllegalArgumentException("AI response is not a JSON object");
            } catch (IllegalArgumentException | JsonProcessingException exception) {
                // AI đã phản hồi nhưng JSON không hợp lệ/bị cắt: vẫn trả đánh giá dùng được thay vì làm hỏng cả lượt.
                // Lỗi GeminiException (timeout/quota/auth/...) vẫn được xử lý ở catch bên dưới.
                return malformedJsonFallback(postureView);
            }
            boolean reliable = result.path("reliable").asBoolean(false);
            String overallCondition = textOrEmpty(result, "overallCondition");
            List<String> observedIssues = textList(result.path("observedIssues"), 6);
            List<String> recommendations = textList(result.path("recommendations"), 6);
            if (overallCondition.isBlank()) overallCondition = "AI chưa đưa ra đánh giá tổng quát cho ảnh này.";
            Double shoulder = boundedAngle(result, "shoulderImbalanceDegrees");
            Double pelvis = boundedAngle(result, "pelvicTiltDegrees");
            Double forwardHead = boundedAngle(result, "forwardHeadDegrees");
            if (!reliable) { shoulder = null; pelvis = null; forwardHead = null; }
            PostureImageAssessmentResponse response = new PostureImageAssessmentResponse(postureView, reliable,
                    shoulder, pelvis, forwardHead, overallCondition, observedIssues, recommendations);
            if (reliable) saveReport(SecurityUtils.getCurrentUser() != null, postureView, true,
                    shoulder == null ? 0 : shoulder, pelvis == null ? 0 : pelvis, forwardHead == null ? 0 : forwardHead,
                    observedIssues, recommendations);
            return response;
        } catch (IllegalArgumentException | IllegalStateException exception) {
            throw exception;
        } catch (GeminiException exception) {
            if (exception.getKind() == GeminiException.Kind.TIMEOUT)
                throw new IllegalStateException("AI đánh giá tư thế phản hồi quá lâu. Vui lòng thử lại với ảnh nhỏ hơn hoặc sau ít phút.");
            if (exception.getKind() == GeminiException.Kind.QUOTA)
                throw new IllegalStateException("AI đánh giá tư thế đang quá tải. Vui lòng thử lại sau ít phút.");
            throw new IllegalStateException("Không thể phân tích ảnh tư thế lúc này. Vui lòng thử lại.");
        } catch (Exception exception) {
            throw new IllegalStateException("Không thể phân tích ảnh tư thế lúc này. Vui lòng thử lại.");
        }
    }

    private PostureImageAssessmentResponse malformedJsonFallback(String view) {
        String overallCondition = "AI đã nhận diện ảnh và ghi nhận có người trong khung hình, nhưng dữ liệu chi tiết chưa đọc được. "
                + "Hãy thử đánh giá lại hoặc chụp lại ảnh rõ hơn để xem gợi ý cụ thể.";
        List<String> observedIssues = List.of("Chưa đọc được các thông số chi tiết từ phản hồi AI.");
        List<String> recommendations = List.of("Chụp lại ảnh đủ sáng, đứng thẳng và thử đánh giá lại.");
        saveReport(SecurityUtils.getCurrentUser() != null, view, true, 0, 0, 0, observedIssues, recommendations);
        return new PostureImageAssessmentResponse(view, true, null, null, null,
                overallCondition, observedIssues, recommendations);
    }

    private void saveReport(boolean hasUser, String view, boolean reliable, double shoulder,
                            double pelvis, double forwardHead, List<String> findings, List<String> recommendations) {
        if (!hasUser) return;
        PostureReport report = new PostureReport();
        report.setUserId(SecurityUtils.getCurrentUserId());
        report.setView(view);
        report.setReliable(reliable);
        report.setShoulderImbalanceDegrees(shoulder);
        report.setPelvicTiltDegrees(pelvis);
        report.setForwardHeadDegrees(forwardHead);
        report.setFindings(writeJson(findings));
        report.setRecommendations(writeJson(recommendations));
        report.setCreatedAt(java.time.Instant.now());
        reportRepository.save(report);
    }

    private Double boundedAngle(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isNumber()) return null;
        double number = value.asDouble();
        return number < 0 || number > 90 ? null : number;
    }

    private String textOrEmpty(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isTextual()) return "";
        String text = value.asText().trim();
        return text.length() > 500 ? text.substring(0, 500) : text;
    }

    private List<String> textList(JsonNode node, int maxItems) {
        List<String> result = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> {
            if (result.size() < maxItems && item.isTextual() && !item.asText().isBlank()) {
                String text = item.asText().trim();
                result.add(text.length() > 240 ? text.substring(0, 240) : text);
            }
        });
        return result;
    }

    private String imagePrompt(String view) {
        return """
                Bạn là trợ lý hỗ trợ tập luyện trong ứng dụng sức khoẻ cá nhân. Trả lời bằng tiếng Việt.
                Hãy quan sát ảnh của người dùng và đánh giá tình trạng cơ thể hiện tại (tư thế đứng) theo những gì THỰC SỰ thấy được.
                Góc chụp mong muốn: %s (%s), nhưng ảnh có thể lệch góc, chỉ thấy nửa người, hoặc thiếu đầu/chân.
                - LUÔN LUÔN đặt reliable = true khi trong ảnh có thấy người (toàn thân hoặc một phần cơ thể như đầu, vai, ngực, tay, hông, chân), dù ảnh hơi mờ, lệch góc, bị cắt hay che một phần. Hãy đánh giá phần cơ thể nhìn thấy và ghi chú phần nào chưa thấy được trong observedIssues.
                - Chỉ đặt reliable = false khi ảnh HOÀN TOÀN không có người, hoặc ảnh đen kịt / trắng trơn / hỏng / không có nội dung nào để nhìn.
                - Không bao giờ yêu cầu phải thấy toàn thân hoặc đúng góc để đặt reliable = true; không trả lời "Ảnh chưa đủ rõ" khi vẫn thấy một phần cơ thể người.
                - Ước lượng độ lệch vai, nghiêng chậu, đầu đưa trước theo độ (0-90) từ phần cơ thể nhìn thấy. Không ước lượng được chỉ số nào thì điền 0 cho chỉ số đó.
                - overallCondition: 1-3 câu mô tả tình trạng tổng quát (LUÔN có nội dung cụ thể khi reliable=true, kể cả khi chỉ thấy nửa thân trên).
                - observedIssues: các điểm lệch tư thế quan sát được (tối đa 6, mỗi ý ngắn). Có thể ghi chú ảnh chụp thiếu phần nào.
                - recommendations: gợi ý bài tập/điều chỉnh phù hợp (tối đa 6, mỗi ý ngắn).
                Không chẩn đoán bệnh, không kê đơn điều trị. Nếu ảnh không phải người hoặc đen/trắng trơn/hỏng, đặt reliable=false và nói rõ người dùng nên chụp lại.
                """.formatted(view, "FRONT".equals(view) ? "chính diện" : "nghiêng bên");
    }

    private ObjectNode imageSchema() {
        ObjectNode schema = objectMapper.createObjectNode();
        schema.put("type", "OBJECT");
        ObjectNode properties = schema.putObject("properties");
        properties.putObject("reliable").put("type", "BOOLEAN");
        properties.putObject("shoulderImbalanceDegrees").put("type", "NUMBER");
        properties.putObject("pelvicTiltDegrees").put("type", "NUMBER");
        properties.putObject("forwardHeadDegrees").put("type", "NUMBER");
        properties.putObject("overallCondition").put("type", "STRING");
        properties.putObject("observedIssues").put("type", "ARRAY").putObject("items").put("type", "STRING");
        properties.putObject("recommendations").put("type", "ARRAY").putObject("items").put("type", "STRING");
        schema.putArray("required").add("reliable").add("shoulderImbalanceDegrees").add("pelvicTiltDegrees")
                .add("forwardHeadDegrees").add("overallCondition").add("observedIssues").add("recommendations");
        return schema;
    }

    private String writeJson(List<String> values) {
        try { return objectMapper.writeValueAsString(values); }
        catch (JsonProcessingException exception) { return "[]"; }
    }

    private double angleOfLine(Point3D first, Point3D second) {
        return Math.toDegrees(Math.atan2(Math.abs(second.y() - first.y()),
                Math.abs(second.x() - first.x())));
    }

    private double forwardHeadAngle(PostureAssessmentRequest request) {
        Point3D ear = new Point3D((request.leftEar().x() + request.rightEar().x()) / 2,
                (request.leftEar().y() + request.rightEar().y()) / 2,
                (request.leftEar().z() + request.rightEar().z()) / 2, 1);
        Point3D shoulder = new Point3D((request.leftShoulder().x() + request.rightShoulder().x()) / 2,
                (request.leftShoulder().y() + request.rightShoulder().y()) / 2,
                (request.leftShoulder().z() + request.rightShoulder().z()) / 2, 1);
        double horizontal = Math.hypot(ear.x() - shoulder.x(), ear.z() - shoulder.z());
        return Math.toDegrees(Math.atan2(horizontal, Math.abs(ear.y() - shoulder.y())));
    }
}
