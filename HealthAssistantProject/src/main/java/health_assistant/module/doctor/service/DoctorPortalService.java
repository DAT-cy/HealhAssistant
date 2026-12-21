package health_assistant.module.doctor.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.doctor.dto.*;
import health_assistant.module.doctor.entity.*;
import health_assistant.module.doctor.repository.*;
import health_assistant.utils.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service @RequiredArgsConstructor
public class DoctorPortalService {
    private final DoctorProfileRepository doctorRepository;
    private final DiseaseRepository diseaseRepository;
    private final DiseasePolicyAuditRepository policyAuditRepository;
    private final DoctorReviewRequestRepository requestRepository;
    private final DoctorReviewRepository reviewRepository;
    private final ReviewMessageRepository reviewMessageRepository;
    private final ReviewChatService chatService;
    private final ObjectMapper objectMapper;
    private final DoctorReviewResponseMapper responseMapper;
    private final org.springframework.context.ApplicationEventPublisher eventPublisher;
    private final health_assistant.module.notification.service.NotificationService notificationService;

    /** Trạng thái bác sĩ còn được ra quyết định. */
    static final List<String> DECIDABLE_STATUSES = List.of("ASSIGNED", "IN_REVIEW", "NEED_MORE_INFO");

    @Transactional
    public DoctorProfile saveProfile(Long doctorId, DoctorProfileRequest request) {
        DoctorProfile profile = doctorRepository.findByUserId(doctorId).orElseGet(DoctorProfile::new);
        profile.setUserId(doctorId); profile.setFullName(request.fullName().trim()); profile.setSpecialty(request.specialty().trim()); profile.setDegrees(request.degrees()); profile.setYearsExperience(request.yearsExperience()); profile.setBio(request.bio()); profile.setActive(true); profile.setUpdatedAt(Instant.now());
        return doctorRepository.save(profile);
    }

    @Transactional(readOnly = true)
    public DoctorDashboardResponse dashboard(Long doctorId) {
        return new DoctorDashboardResponse(diseaseRepository.countByActiveTrue(), diseaseRepository.countByActiveTrueAndDoctorRequiredTrue(), requestRepository.countByStatus("PENDING_ASSIGNMENT") + requestRepository.countByStatus("ASSIGNED"), requestRepository.countByStatus("IN_REVIEW"), requestRepository.countByStatus("NEED_MORE_INFO"), requestRepository.countByStatus("COMPLETED"), requestRepository.countByStatus("REJECTED"), requestRepository.countByAssignedDoctorId(doctorId), doctorRepository.findByUserId(doctorId).map(DoctorProfile::isOnline).orElse(false));
    }

    @Transactional
    public DoctorProfile heartbeat(Long doctorId) {
        DoctorProfile profile = doctorRepository.findByUserId(doctorId).orElseThrow(() -> new IllegalArgumentException("Chưa có hồ sơ bác sĩ."));
        profile.setLastSeenAt(Instant.now()); profile.setUpdatedAt(Instant.now()); return profile;
    }

    @Transactional
    public DiseaseResponse updatePolicy(Long id, DiseasePolicyUpdateRequest request, Long doctorId) {
        Disease disease = diseaseRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bệnh lý."));
        DoctorProfile actor = doctorRepository.findByUserId(doctorId).orElseThrow(() -> new IllegalArgumentException("Chưa có hồ sơ bác sĩ."));
        if (disease.getSpecialty() != null && !disease.getSpecialty().isBlank() && !disease.getSpecialty().equalsIgnoreCase(actor.getSpecialty())) throw new IllegalArgumentException("Bác sĩ không thuộc chuyên khoa được phân quyền cho bệnh lý này.");
        String before = snapshot(disease);
        disease.setSeverity(request.severity().trim().toUpperCase(Locale.ROOT));
        if (!List.of("LOW", "MODERATE", "HIGH", "CRITICAL").contains(disease.getSeverity())) throw new IllegalArgumentException("Mức độ không hợp lệ.");
        disease.setDoctorRequired(request.doctorRequired()); disease.setRoadmapConfirmationRequired(request.roadmapConfirmationRequired()); disease.setAiAllowed(request.aiAllowed()); disease.setPriority(request.priority()); disease.setSpecialInstructions(request.specialInstructions()); disease.setUpdatedBy(doctorId); disease.setUpdatedAt(Instant.now());
        Disease saved = diseaseRepository.saveAndFlush(disease);
        policyAuditRepository.save(new DiseasePolicyAudit(id, policyAuditRepository.countByDiseaseId(id) + 1, doctorId, request.reason(), before, snapshot(saved)));
        return DiseaseResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<DiseasePolicyAudit> policyHistory(Long diseaseId) {
        if (!diseaseRepository.existsById(diseaseId)) throw new IllegalArgumentException("Không tìm thấy bệnh lý.");
        return policyAuditRepository.findTop50ByDiseaseIdOrderByCreatedAtDesc(diseaseId);
    }

    @Transactional(readOnly = true)
    public List<DoctorReviewRequestResponse> requests(Long doctorId, String status) {
        List<DoctorReviewRequest> rows = status == null || status.isBlank() ? requestRepository.findAllByAssignedDoctorId(doctorId, Sort.by(Sort.Direction.ASC, "createdAt")) : requestRepository.findAllByStatus(status.trim().toUpperCase(Locale.ROOT), Sort.by(Sort.Direction.ASC, "createdAt"));
        return rows.stream().filter(r -> doctorId.equals(r.getAssignedDoctorId())).map(responseMapper::toResponse).toList();
    }

    @Transactional
    public DoctorReviewRequestResponse decide(Long requestId, Long doctorId, DoctorReviewDecisionRequest command) {
        DoctorReviewRequest request = requestRepository.findByIdForUpdate(requestId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu review."));
        if (!doctorId.equals(request.getAssignedDoctorId())) throw new IllegalArgumentException("Yêu cầu chưa được phân công cho bác sĩ này.");
        String action = command.action().trim().toUpperCase(Locale.ROOT);
        if (!List.of("APPROVE", "REJECT", "NEED_MORE_INFO", "REQUEST_REVISION").contains(action)) throw new IllegalArgumentException("Thao tác review không hợp lệ.");
        boolean hasNote = command.note() != null && !command.note().isBlank();
        var structured = command.structuredFeedback();
        boolean hasStructured = structured != null && !structured.isEmpty();
        if (List.of("REJECT", "NEED_MORE_INFO").contains(action) && !hasNote) throw new IllegalArgumentException("Cần ghi nhận xét cho thao tác này.");
        // "Yêu cầu sửa" chấp nhận ghi chú tự do hoặc góp ý có cấu trúc (hoặc cả hai).
        if ("REQUEST_REVISION".equals(action) && !hasNote && !hasStructured) throw new IllegalArgumentException("Cần ghi nhận xét hoặc chọn góp ý cụ thể cho thao tác này.");
        if (!DECIDABLE_STATUSES.contains(request.getStatus())) throw new IllegalArgumentException("Yêu cầu đã kết thúc hoặc chưa sẵn sàng, không thể ra quyết định.");
        String status = switch (action) {
            case "APPROVE" -> "COMPLETED";
            case "REJECT" -> "REJECTED";
            case "REQUEST_REVISION" -> "REVISION_REQUESTED";
            default -> "NEED_MORE_INFO";
        };
        request.setStatus(status);
        // NEED_MORE_INFO vẫn đang mở (chờ người dùng bổ sung) nên chưa có thời điểm kết thúc.
        request.setCompletedAt("NEED_MORE_INFO".equals(status) ? null : Instant.now());
        requestRepository.save(request);
        DoctorReview review = new DoctorReview(requestId, doctorId, action, command.note(), request.getPolicyVersion());
        // Lưu góp ý có cấu trúc đã ghép thành câu tiếng Việt để AI đọc lại đúng ý bác sĩ.
        if (hasStructured) review.setStructuredNote(composeRevisionNote(command.note(), structured));
        reviewRepository.saveAndFlush(review);
        // "Cần bổ sung thông tin": câu hỏi của bác sĩ trở thành tin nhắn đầu tiên của hội thoại của yêu cầu này.
        if ("NEED_MORE_INFO".equals(status) && hasNote) {
            chatService.post(request, ReviewMessage.DOCTOR, doctorId, command.note());
        }
        notifyUserOfDecision(request, action, command.note());
        // Theo nghiệp vụ: yêu cầu sửa → AI tự tính lại theo nhận xét và gửi lại bác sĩ, người dùng không phải tạo lại.
        if ("REVISION_REQUESTED".equals(status)) eventPublisher.publishEvent(new RevisionRequestedEvent(requestId));
        return responseMapper.toResponse(request);
    }

    /** Báo người dùng ngay khi bác sĩ ra quyết định (chuông realtime), kèm nhận xét bác sĩ. */
    private void notifyUserOfDecision(DoctorReviewRequest request, String action, String note) {
        String title = switch (action) {
            case "APPROVE" -> "Bác sĩ đã duyệt lộ trình";
            case "REJECT" -> "Bác sĩ từ chối lộ trình";
            case "REQUEST_REVISION" -> "Bác sĩ yêu cầu sửa lộ trình";
            default -> "Bác sĩ cần thêm thông tin";
        };
        String guidance = switch (action) {
            case "APPROVE" -> "Bạn có thể chọn phương án bác sĩ đã duyệt và bắt đầu tập.";
            case "REJECT" -> "Bác sĩ khuyên bạn đến cơ sở y tế để khám trực tiếp trước khi tập.";
            case "REQUEST_REVISION" -> "AI đang điều chỉnh phương án theo góp ý của bác sĩ, bạn không cần làm gì thêm.";
            default -> "Hãy trả lời bác sĩ trong mục Lộ trình để được xem tiếp.";
        };
        String message = note == null || note.isBlank() ? guidance : note.trim() + " — " + guidance;
        notificationService.notify(request.getUserId(), health_assistant.module.notification.service.NotificationService.DOCTOR_DECISION,
                title, message, health_assistant.module.notification.service.NotificationService.LINK_DOCTOR_REQUEST, request.getId());
    }

    /**
     * Bác sĩ nhắn thêm trong hội thoại bổ sung thông tin của yêu cầu mình phụ trách
     * (chỉ khi yêu cầu đang chờ người dùng bổ sung). Trả về toàn bộ hội thoại của yêu cầu đó.
     */
    @Transactional
    public List<ReviewMessageResponse> sendMessage(Long requestId, Long doctorId, String content) {
        DoctorReviewRequest request = requestRepository.findByIdForUpdate(requestId)
                .filter(item -> doctorId.equals(item.getAssignedDoctorId()))
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu được giao cho bác sĩ này."));
        if (!"NEED_MORE_INFO".equals(request.getStatus())) throw new IllegalArgumentException("Yêu cầu này không ở trạng thái chờ người dùng bổ sung thông tin.");
        if (content == null || content.isBlank()) throw new IllegalArgumentException("Nội dung tin nhắn không được để trống.");
        chatService.post(request, ReviewMessage.DOCTOR, doctorId, content);
        return requestMessages(requestId);
    }

    /** Hội thoại bổ sung thông tin của một yêu cầu (theo thứ tự thời gian). */
    @Transactional(readOnly = true)
    public List<ReviewMessageResponse> requestMessages(Long requestId) {
        return reviewMessageRepository.findAllByRequestIdOrderByCreatedAtAscIdAsc(requestId).stream().map(ReviewMessageResponse::from).toList();
    }

    @Transactional
    public DoctorReviewRequestResponse startReview(Long requestId, Long doctorId) {
        DoctorReviewRequest request = requestRepository.findByIdForUpdate(requestId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy yêu cầu review."));
        if (!doctorId.equals(request.getAssignedDoctorId())) throw new IllegalArgumentException("Yêu cầu chưa được phân công cho bác sĩ này.");
        if (!List.of("ASSIGNED", "PENDING_ASSIGNMENT").contains(request.getStatus())) throw new IllegalArgumentException("Yêu cầu không còn ở trạng thái chờ kiểm tra.");
        request.setStatus("IN_REVIEW");
        return responseMapper.toResponse(requestRepository.save(request));
    }

    /** Ghép ghi chú tự do + góp ý có cấu trúc thành một chỉ dẫn rõ ràng cho AI điều chỉnh. */
    static String composeRevisionNote(String note, DoctorReviewDecisionRequest.StructuredFeedback structured) {
        if (structured == null || structured.isEmpty()) return note == null ? null : note.trim();
        List<String> parts = new java.util.ArrayList<>();
        if (note != null && !note.isBlank()) parts.add(note.trim());
        if (structured.focuses() != null) {
            List<String> focuses = structured.focuses().stream().filter(v -> v != null && !v.isBlank()).map(String::trim).toList();
            if (!focuses.isEmpty()) parts.add("Ưu tiên điều chỉnh: " + String.join(", ", focuses) + ".");
        }
        if (structured.maxMinutesPerSession() != null) parts.add("Mỗi buổi tối đa " + structured.maxMinutesPerSession() + " phút.");
        if (structured.daysPerWeek() != null) parts.add("Tối đa " + structured.daysPerWeek() + " buổi mỗi tuần, phải có ngày nghỉ.");
        if (structured.avoidActivities() != null && !structured.avoidActivities().isBlank()) parts.add("Tránh: " + structured.avoidActivities().trim() + ".");
        if (structured.extraGoal() != null && !structured.extraGoal().isBlank()) parts.add("Bổ sung mục tiêu: " + structured.extraGoal().trim() + ".");
        return String.join(" ", parts);
    }

    private String snapshot(Disease d) { try { return objectMapper.writeValueAsString(new Object[]{d.getSeverity(), d.isDoctorRequired(), d.isRoadmapConfirmationRequired(), d.isAiAllowed(), d.getPriority(), d.getSpecialInstructions()}); } catch (JsonProcessingException e) { throw new IllegalStateException("Không lưu được lịch sử chính sách.", e); } }
}
