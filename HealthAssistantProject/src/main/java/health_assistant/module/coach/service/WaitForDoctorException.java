package health_assistant.module.coach.service;

import health_assistant.module.doctor.service.DiseaseRiskAssessmentService;

/**
 * Phương án đã được gửi bác sĩ duyệt (bệnh lý cần bác sĩ) → app hiện thông báo chờ, không phải lỗi.
 * Kèm lý do chi tiết (bệnh lý gây chờ, tóm tắt rủi ro, phiên bản chính sách) để app giải thích và chỉ đường thoát.
 */
public class WaitForDoctorException extends RuntimeException {
    private final Long reviewRequestId;
    private final String diseaseCodes;
    private final String riskSummary;
    private final String policyVersion;

    public WaitForDoctorException(Long reviewRequestId, String reason) {
        this(reviewRequestId, reason, null, null, null);
    }

    public WaitForDoctorException(Long reviewRequestId, DiseaseRiskAssessmentService.Assessment assessment) {
        this(reviewRequestId,
                assessment == null ? null : assessment.reason(),
                assessment == null ? null : assessment.codesKey(),
                assessment == null ? null : assessment.riskSummary(),
                assessment == null ? null : assessment.policyVersion());
    }

    public WaitForDoctorException(Long reviewRequestId, String reason, String diseaseCodes, String riskSummary, String policyVersion) {
        super(reason == null || reason.isBlank() ? "Phương án đã được gửi bác sĩ duyệt." : reason);
        this.reviewRequestId = reviewRequestId;
        this.diseaseCodes = diseaseCodes;
        this.riskSummary = riskSummary;
        this.policyVersion = policyVersion;
    }

    public Long getReviewRequestId() {
        return reviewRequestId;
    }

    public String getDiseaseCodes() {
        return diseaseCodes;
    }

    public String getRiskSummary() {
        return riskSummary;
    }

    public String getPolicyVersion() {
        return policyVersion;
    }
}
