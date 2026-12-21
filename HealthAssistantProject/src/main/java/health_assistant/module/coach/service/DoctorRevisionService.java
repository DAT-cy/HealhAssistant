package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.controller.GeminiCoachController;
import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.doctor.dto.RevisionRequestedEvent;
import health_assistant.module.doctor.entity.DoctorReview;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.repository.DoctorReviewRepository;
import health_assistant.module.doctor.repository.DoctorReviewRequestRepository;
import health_assistant.module.doctor.service.DiseaseRiskAssessmentService;
import health_assistant.module.notification.service.NotificationService;
import health_assistant.module.profile.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * Bác sĩ "Yêu cầu sửa" → AI tính lại 3 phương án theo nhận xét (dùng hồ sơ + lịch đã lưu),
 * tạo phiên bản yêu cầu mới (previousRequestId) và gửi lại đúng bác sĩ đó để duyệt lại.
 * Người dùng không phải tạo lại lộ trình.
 *
 * Giới hạn: mỗi chuỗi yêu cầu tối đa {@link #MAX_REVISION_ROUNDS} vòng AI sửa; quá giới hạn thì
 * trả yêu cầu về bác sĩ để quyết thủ công, không gọi AI vô hạn.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorRevisionService {
    /** Số vòng AI được sửa lại liên tiếp trên cùng một chuỗi yêu cầu. */
    public static final int MAX_REVISION_ROUNDS = 2;

    private final DoctorReviewRequestRepository requestRepository;
    private final DoctorReviewRepository reviewRepository;
    private final UserProfileRepository profileRepository;
    private final GeminiCoachService geminiCoachService;
    private final DiseaseRiskAssessmentService riskService;
    private final ObjectMapper objectMapper;
    private final NotificationService notificationService;

    /** Chạy sau khi quyết định của bác sĩ đã lưu; gọi AI trên luồng riêng để bác sĩ không phải chờ. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onRevisionRequested(RevisionRequestedEvent event) {
        log.info("Bác sĩ yêu cầu sửa #{} → AI bắt đầu tính lại", event.requestId());
        startAsync(event.requestId());
    }

    /**
     * Người dùng bấm "Thử lại" khi AI chưa tính lại được (vd. proxy AI lỗi).
     * Chỉ cho yêu cầu của chính họ, đang "yêu cầu sửa" và chưa có phiên bản mới.
     */
    public void retry(Long userId, Long requestId) {
        DoctorReviewRequest request = requestRepository.findById(requestId).filter(r -> userId.equals(r.getUserId()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu bác sĩ."));
        if (!"REVISION_REQUESTED".equals(request.getStatus())) throw new IllegalArgumentException("Yêu cầu này không ở trạng thái chờ điều chỉnh.");
        if (requestRepository.existsByPreviousRequestId(requestId)) throw new IllegalArgumentException("Phương án đã được điều chỉnh, vui lòng tải lại.");
        log.info("Người dùng thử lại tính lại yêu cầu #{}", requestId);
        startAsync(requestId);
    }

    private void startAsync(Long requestId) {
        Thread.ofVirtual().name("doctor-revision-" + requestId).start(() -> {
            try {
                regenerate(requestId);
            } catch (Throwable exception) {
                log.warn("AI chưa tính lại được yêu cầu #{} ({}: {}). Người dùng có thể bấm Thử lại.",
                        requestId, exception.getClass().getSimpleName(), exception.getMessage());
                notifyRevisionFailed(requestId);
            }
        });
    }

    /** @return id yêu cầu mới, hoặc empty nếu không cần / không thể tính lại. */
    public Optional<Long> regenerate(Long requestId) {
        DoctorReviewRequest previous = requestRepository.findById(requestId).orElse(null);
        if (previous == null || !"REVISION_REQUESTED".equals(previous.getStatus())) {
            log.info("Bỏ qua tính lại #{}: trạng thái hiện tại {}", requestId, previous == null ? "không tồn tại" : previous.getStatus());
            return Optional.empty();
        }
        // Đã có phiên bản điều chỉnh (vd. bấm Thử lại 2 lần) → không tạo trùng.
        if (requestRepository.existsByPreviousRequestId(requestId)) {
            log.info("Bỏ qua tính lại #{}: đã có phiên bản điều chỉnh", requestId);
            return Optional.empty();
        }
        int depth = revisionDepth(previous);
        if (depth >= MAX_REVISION_ROUNDS) {
            log.info("Yêu cầu #{} đã qua {} vòng sửa → trả bác sĩ quyết thủ công", requestId, depth);
            handBackToDoctor(previous);
            return Optional.empty();
        }
        String note = latestDoctorFeedback(requestId);
        var profile = profileRepository.findByUserId(previous.getUserId()).orElse(null);
        List<String> codes = previous.getDiseaseCodes() == null ? List.of()
                : Arrays.stream(previous.getDiseaseCodes().split(",")).map(String::trim).filter(c -> !c.isEmpty()).toList();
        var assessment = riskService.assess(codes);
        if (assessment.auto()) {
            log.info("Yêu cầu #{}: chính sách bệnh đã đổi, không còn cần bác sĩ → đóng yêu cầu.", requestId);
            closePolicyChanged(previous);
            return Optional.empty();
        }
        String goal = profile == null || profile.getGoal() == null || profile.getGoal().isBlank() ? "Duy trì sức khoẻ" : profile.getGoal();
        String measurements = profile == null ? "" : GeminiCoachController.measurements(profile);
        String restrictions = profile == null ? "" : GeminiCoachController.joinNonBlank("; ", profile.getRestrictions(), profile.getPainAreas());
        String feedback = note.isBlank() ? null : "Bác sĩ yêu cầu điều chỉnh phương án trước: " + note.trim();
        List<RoadmapSlotRequest> schedule = readSchedule(previous.getScheduleJson());
        int weeks = weeksOf(previous.getAiPlanJson());
        // Giành quyền chạy điều chỉnh (chặn 2 luồng cùng tạo bản sửa khi bấm Thử lại 2 lần).
        // Quá 10 phút coi như lần chạy trước đã chết nên cho giành lại.
        Instant now = Instant.now();
        if (requestRepository.claimRevision(requestId, now, now.minusSeconds(600)) == 0) {
            log.info("Bỏ qua tính lại #{}: một luồng điều chỉnh khác đang chạy", requestId);
            return Optional.empty();
        }
        var request = new GeminiRoadmapRequest(goal, weeks, measurements,
                limit(GeminiCoachController.joinNonBlank("; ", feedback, restrictions), 500), schedule, codes);
        List<GeminiRoadmapResponse> options;
        try {
            options = geminiCoachService.planOptions(request);
        } catch (RuntimeException exception) {
            // AI lỗi: nhả quyền để người dùng bấm Thử lại ngay, không phải chờ hết hạn.
            requestRepository.releaseRevision(requestId);
            throw exception;
        }
        var routing = riskService.submit(previous.getUserId(), null, assessment, previous.getFullText(),
                write(options), previous.getScheduleJson(), previous, previous.getSelectedOptionIndex());
        String summary = summarize(previous.getAiPlanJson(), options);
        requestRepository.findById(routing.reviewRequestId()).ifPresent(created -> {
            created.setRevisionSummary(summary);
            requestRepository.save(created);
        });
        notificationService.notify(previous.getUserId(), NotificationService.REVISION_UPDATE,
                "AI đã điều chỉnh lộ trình theo góp ý bác sĩ",
                "Phương án đã được tính lại và gửi lại bác sĩ duyệt. Bạn không cần làm gì thêm.",
                NotificationService.LINK_DOCTOR_REQUEST, routing.reviewRequestId());
        log.info("Yêu cầu #{} đã được AI tính lại theo nhận xét bác sĩ → yêu cầu mới #{}", requestId, routing.reviewRequestId());
        return Optional.ofNullable(routing.reviewRequestId());
    }

    /** Số vòng sửa đã xảy ra trước yêu cầu này (đi ngược previousRequestId, tối đa 10 bước). */
    int revisionDepth(DoctorReviewRequest request) {
        int depth = 0;
        Long previousId = request.getPreviousRequestId();
        while (previousId != null && depth < 10) {
            depth++;
            previousId = requestRepository.findById(previousId).map(DoctorReviewRequest::getPreviousRequestId).orElse(null);
        }
        return depth;
    }

    /** Nhận xét mới nhất của bác sĩ: ưu tiên góp ý có cấu trúc đã ghép sẵn, sau đó mới tới ghi chú tự do. */
    private String latestDoctorFeedback(Long requestId) {
        return reviewRepository.findFirstByRequestIdOrderByCreatedAtDescIdDesc(requestId)
                .map(review -> {
                    if (review.getStructuredNote() != null && !review.getStructuredNote().isBlank()) return review.getStructuredNote().trim();
                    return review.getNote() == null ? "" : review.getNote().trim();
                })
                .filter(value -> !value.isBlank())
                .orElse("");
    }

    /** Quá số vòng sửa: trả yêu cầu về bác sĩ để tự quyết (duyệt / từ chối / chuyển khám). */
    private void handBackToDoctor(DoctorReviewRequest request) {
        Long doctorId = request.getAssignedDoctorId();
        request.setStatus("ASSIGNED");
        request.setCompletedAt(null);
        requestRepository.save(request);
        reviewRepository.save(new DoctorReview(request.getId(), doctorId == null ? 0L : doctorId, "REVISION_LIMIT_REACHED",
                "Hệ thống: đã đạt giới hạn " + MAX_REVISION_ROUNDS + " vòng AI điều chỉnh. Bác sĩ cần quyết định thủ công.", null));
        if (doctorId != null) {
            notificationService.notify(doctorId, NotificationService.DOCTOR_ASSIGNED,
                    "Yêu cầu cần bác sĩ quyết định thủ công",
                    "Yêu cầu #" + request.getId() + " đã hết số vòng AI điều chỉnh, hãy duyệt hoặc từ chối.",
                    NotificationService.LINK_DOCTOR_REQUEST, request.getId());
        }
        notificationService.notify(request.getUserId(), NotificationService.REVISION_UPDATE,
                "Lộ trình cần bác sĩ xem trực tiếp",
                "Đã qua số lần điều chỉnh tự động. Bác sĩ sẽ xem và quyết định phương án cho bạn.",
                NotificationService.LINK_DOCTOR_REQUEST, request.getId());
    }

    /** Chính sách bệnh đổi khiến không còn cần bác sĩ: đóng yêu cầu thay vì để treo. */
    private void closePolicyChanged(DoctorReviewRequest request) {
        request.setStatus("POLICY_CHANGED");
        request.setCompletedAt(Instant.now());
        requestRepository.save(request);
        notificationService.notify(request.getUserId(), NotificationService.DOCTOR_DECISION,
                "Không cần bác sĩ duyệt nữa",
                "Chính sách y tế đã cập nhật nên yêu cầu #" + request.getId() + " được đóng. Hãy tạo lộ trình mới.",
                NotificationService.LINK_DOCTOR_REQUEST, request.getId());
        if (request.getAssignedDoctorId() != null) {
            notificationService.notify(request.getAssignedDoctorId(), NotificationService.DOCTOR_DECISION,
                    "Yêu cầu đã tự đóng",
                    "Yêu cầu #" + request.getId() + " không còn cần duyệt do chính sách bệnh lý thay đổi.",
                    NotificationService.LINK_DOCTOR_REQUEST, request.getId());
        }
    }

    private void notifyRevisionFailed(Long requestId) {
        requestRepository.findById(requestId).ifPresent(request ->
                notificationService.notify(request.getUserId(), NotificationService.REVISION_UPDATE,
                        "AI chưa điều chỉnh được lộ trình",
                        "Hệ thống chưa tính lại được phương án. Bạn có thể bấm Thử lại sau ít phút.",
                        NotificationService.LINK_DOCTOR_REQUEST, requestId));
    }

    /** Tóm tắt ngắn thay đổi so với bản trước để bác sĩ duyệt lại nhanh. */
    String summarize(String previousPlanJson, List<GeminiRoadmapResponse> options) {
        List<GeminiRoadmapResponse> before = readOptions(previousPlanJson);
        if (options == null || options.isEmpty()) return "AI chưa trả về phương án mới.";
        int oldWeeks = before.isEmpty() || before.get(0).weeklyPlan() == null ? 0 : before.get(0).weeklyPlan().size();
        int newWeeks = options.get(0).weeklyPlan() == null ? 0 : options.get(0).weeklyPlan().size();
        String oldTitle = before.isEmpty() ? "?" : String.valueOf(before.get(0).title());
        String newTitle = String.valueOf(options.get(0).title());
        String weeks = oldWeeks == newWeeks ? "giữ " + newWeeks + " tuần" : oldWeeks + " → " + newWeeks + " tuần";
        String title = oldTitle.equals(newTitle) ? "phương án \"" + newTitle + "\"" : "\"" + oldTitle + "\" → \"" + newTitle + "\"";
        return "AI đã điều chỉnh: " + weeks + " · " + title + ".";
    }

    private List<GeminiRoadmapResponse> readOptions(String json) {
        try {
            return json == null || json.isBlank() ? List.of() : objectMapper.readValue(json, new TypeReference<>() { });
        } catch (Exception exception) {
            return List.of();
        }
    }

    /** Số tuần lấy theo phương án cũ (1–12), mặc định 4. */
    int weeksOf(String aiPlanJson) {
        List<GeminiRoadmapResponse> options = readOptions(aiPlanJson);
        if (!options.isEmpty() && options.get(0).weeklyPlan() != null && !options.get(0).weeklyPlan().isEmpty())
            return Math.max(1, Math.min(12, options.get(0).weeklyPlan().size()));
        return 4;
    }

    private List<RoadmapSlotRequest> readSchedule(String json) {
        try { return json == null || json.isBlank() ? List.of() : objectMapper.readValue(json, new TypeReference<>() { }); }
        catch (Exception exception) { return List.of(); }
    }

    private String write(Object value) {
        try { return objectMapper.writeValueAsString(value); }
        catch (Exception exception) { throw new IllegalStateException("Không lưu được phương án AI.", exception); }
    }

    /** Giới hạn độ dài chuỗi gửi vào AI theo ràng buộc của request (không cắt giữa từ nếu có thể). */
    private static String limit(String value, int max) {
        if (value == null) return null;
        String text = value.trim();
        return text.length() <= max ? text : text.substring(0, max - 3).trim() + "...";
    }
}
