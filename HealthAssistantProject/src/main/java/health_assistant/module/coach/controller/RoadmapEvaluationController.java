package health_assistant.module.coach.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.coach.dto.RoadmapEvaluationResponse;
import health_assistant.module.coach.service.RoadmapEvaluationService;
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

import java.math.BigDecimal;

/**
 * Kết thúc & đánh giá lộ trình tập luyện.
 * Ảnh cân nặng là tùy chọn; cân nặng hiện tại là bắt buộc.
 */
@RestController
@RequestMapping(ClientUtils.VERSION + "/coach/roadmaps")
@RequiredArgsConstructor
public class RoadmapEvaluationController {
    private final RoadmapEvaluationService evaluationService;

    /**
     * Đánh giá lộ trình: bắt buộc cân nặng hiện tại, ảnh cân nặng là tùy chọn.
     * Đánh giá được khi lộ trình đã hoàn thành 100%; đánh giá sớm thì gửi early=true.
     */
    @PostMapping(value = "/{roadmapId}/evaluate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DefaultRes<RoadmapEvaluationResponse>> evaluate(
            @PathVariable Long roadmapId,
            @RequestParam BigDecimal weightKg,
            @RequestParam(required = false) MultipartFile photo,
            @RequestParam(required = false) String note,
            @RequestParam(defaultValue = "false") boolean early) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                evaluationService.evaluate(roadmapId, weightKg, photo, note, early)));
    }

    /** Báo cáo đánh giá đã có của lộ trình. */
    @GetMapping("/{roadmapId}/evaluation")
    public ResponseEntity<DefaultRes<RoadmapEvaluationResponse>> evaluation(@PathVariable Long roadmapId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                evaluationService.evaluation(roadmapId)));
    }
}
