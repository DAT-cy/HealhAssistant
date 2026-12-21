package health_assistant.module.posture.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.posture.dto.PostureAssessmentRequest;
import health_assistant.module.posture.dto.PostureAssessmentResponse;
import health_assistant.module.posture.dto.PostureImageAssessmentResponse;
import health_assistant.module.posture.service.PostureAssessmentService;
import health_assistant.utils.ClientUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import health_assistant.module.posture.entity.PostureReport;
import health_assistant.module.posture.repository.PostureReportRepository;
import health_assistant.utils.SecurityUtils;
import java.util.List;

@RestController
@RequestMapping(ClientUtils.VERSION + "/posture")
@RequiredArgsConstructor
public class PostureController {
    private final PostureAssessmentService assessmentService;
    private final PostureReportRepository reportRepository;

    @PostMapping("/assess")
    public ResponseEntity<DefaultRes<PostureAssessmentResponse>> assess(
            @Valid @RequestBody PostureAssessmentRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                assessmentService.assess(request)));
    }

    /** Đánh giá tư thế từ ảnh chụp/tải lên khi không có landmark từ camera pose. */
    @PostMapping(value = "/assess-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DefaultRes<PostureImageAssessmentResponse>> assessImage(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "FRONT") String view) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                assessmentService.assessImage(file, view)));
    }

    @GetMapping("/reports/me")
    public ResponseEntity<DefaultRes<List<PostureReport>>> reports() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                reportRepository.findTop20ByUserIdOrderByCreatedAtDesc(SecurityUtils.getCurrentUserId())));
    }
}
