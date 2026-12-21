package health_assistant.module.coach.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.coach.dto.RoadmapVerificationResponse;
import health_assistant.module.coach.service.RoadmapVerificationService;
import health_assistant.utils.ClientUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Bằng chứng ảnh cho buổi chạy bộ/đi bộ: gửi ảnh để AI xác minh và xem lịch sử.
 * Việc tự xác nhận hoàn thành các hoạt động khác nằm ở RoadmapScheduleController (/confirm).
 */
@RestController
@RequestMapping(ClientUtils.VERSION + "/coach/roadmaps")
@RequiredArgsConstructor
public class RoadmapVerificationController {
    private final RoadmapVerificationService verificationService;

    @PostMapping(value = "/{roadmapId}/schedule/{slotId}/evidence", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DefaultRes<RoadmapVerificationResponse>> submit(
            @PathVariable Long roadmapId, @PathVariable Long slotId,
            @RequestParam("files") List<MultipartFile> files) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                verificationService.verify(roadmapId, slotId, files)));
    }

    @GetMapping("/{roadmapId}/schedule/{slotId}/evidence")
    public ResponseEntity<DefaultRes<List<RoadmapVerificationResponse>>> history(
            @PathVariable Long roadmapId, @PathVariable Long slotId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                verificationService.history(roadmapId, slotId)));
    }
}
