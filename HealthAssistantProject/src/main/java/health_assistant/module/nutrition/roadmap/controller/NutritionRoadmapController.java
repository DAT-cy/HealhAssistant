package health_assistant.module.nutrition.roadmap.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.nutrition.roadmap.dto.*;
import health_assistant.module.nutrition.roadmap.service.NutritionRoadmapService;
import health_assistant.utils.ClientUtils;
import health_assistant.utils.SecurityUtils;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Nutrition Roadmap cho User (BA-Nutrition-Roadmap.md, mục 11.2).
 * Mọi endpoint đều lấy user_id từ security context, không tin user_id do client gửi.
 */
@RestController
@Validated
@RequestMapping(ClientUtils.VERSION + "/nutrition")
@Tag(name = "Nutrition roadmap")
@RequiredArgsConstructor
public class NutritionRoadmapController {
    private final NutritionRoadmapService roadmapService;

    @GetMapping("/roadmap/profile-check")
    public ResponseEntity<DefaultRes<NutritionProfileCheckResponse>> profileCheck() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.profileCheck(SecurityUtils.getCurrentUserId())));
    }

    /** Tài liệu Dinh dưỡng đã duyệt để User chọn làm căn cứ tạo lộ trình. */
    @GetMapping("/knowledge-documents")
    public ResponseEntity<DefaultRes<List<NutritionKnowledgeDocumentResponse>>> knowledgeDocuments() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST, roadmapService.knowledgeDocuments()));
    }

    /** AI sinh bản xem trước (không lưu lộ trình). Có thể mất 1-2 phút. */
    @PostMapping("/roadmaps/preview")
    public ResponseEntity<DefaultRes<NutritionRoadmapPreviewResponse>> preview(
            @Valid @RequestBody NutritionRoadmapPreviewRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.previewAndRemember(SecurityUtils.getCurrentUserId(), request)));
    }

    @PostMapping("/roadmaps")
    public ResponseEntity<DefaultRes<NutritionRoadmapDetailResponse>> create(
            @RequestBody(required = false) NutritionRoadmapCreateRequest request) {
        return ResponseEntity.status(StatusCode.CREATED).body(DefaultRes.res(StatusCode.CREATED, ResponseMessage.CREATED,
                roadmapService.create(SecurityUtils.getCurrentUserId(), request)));
    }

    @GetMapping("/roadmaps")
    public ResponseEntity<DefaultRes<List<NutritionRoadmapSummaryResponse>>> list() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapService.list(SecurityUtils.getCurrentUserId())));
    }

    @GetMapping("/roadmaps/{id}")
    public ResponseEntity<DefaultRes<NutritionRoadmapDetailResponse>> detail(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.detail(SecurityUtils.getCurrentUserId(), id)));
    }

    @GetMapping("/roadmaps/{id}/calendar")
    public ResponseEntity<DefaultRes<NutritionRoadmapCalendarResponse>> calendar(
            @PathVariable Long id,
            @RequestParam(required = false) Integer month,
            @RequestParam(required = false) Integer year) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                roadmapService.calendar(SecurityUtils.getCurrentUserId(), id, month, year)));
    }

    @GetMapping("/roadmaps/{id}/days/{date}")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse>> day(
            @PathVariable Long id,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.day(SecurityUtils.getCurrentUserId(), id, date)));
    }

    /** Lộ trình ăn uống hôm nay của lộ trình đang ACTIVE. */
    @GetMapping("/today")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse>> today() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.today(SecurityUtils.getCurrentUserId())));
    }

    @PostMapping("/roadmaps/{id}/activate")
    public ResponseEntity<DefaultRes<NutritionRoadmapDetailResponse>> activate(
            @PathVariable Long id,
            @RequestParam(required = false) BigDecimal weightKg,
            @RequestParam(required = false) MultipartFile photo,
            @RequestParam(required = false) String note) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.activate(SecurityUtils.getCurrentUserId(), id, weightKg, photo, note)));
    }

    /** Hỏi AI về một bữa: nguyên liệu, calo/đạm/carb/béo của các món và món đang chọn. */
    @PostMapping("/meals/{id}/ask")
    public ResponseEntity<DefaultRes<NutritionAnswerResponse>> askMeal(
            @PathVariable Long id, @RequestBody NutritionAskRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.askMeal(SecurityUtils.getCurrentUserId(), id, request)));
    }

    /** Hỏi AI về một món cụ thể trong lộ trình. */
    @PostMapping("/meal-options/{id}/ask")
    public ResponseEntity<DefaultRes<NutritionAnswerResponse>> askOption(
            @PathVariable Long id, @RequestBody NutritionAskRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.askOption(SecurityUtils.getCurrentUserId(), id, request)));
    }

    @PostMapping("/meals/{id}/select")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse.MealView>> selectMeal(
            @PathVariable Long id, @RequestParam Long optionId) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.selectMeal(SecurityUtils.getCurrentUserId(), id, optionId)));
    }

    @PostMapping("/meals/{id}/complete")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse>> completeMeal(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.completeMeal(SecurityUtils.getCurrentUserId(), id)));
    }

    @PostMapping("/meals/{id}/skip")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse>> skipMeal(
            @PathVariable Long id, @RequestParam(required = false) String reason) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.skipMeal(SecurityUtils.getCurrentUserId(), id, reason)));
    }

    @PostMapping("/roadmap-days/{id}/skip")
    public ResponseEntity<DefaultRes<NutritionRoadmapDayResponse>> skipDay(
            @PathVariable Long id, @RequestParam(required = false) String reason) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.skipDay(SecurityUtils.getCurrentUserId(), id, reason)));
    }

    @PostMapping("/roadmaps/{id}/end-early")
    public ResponseEntity<DefaultRes<NutritionRoadmapDetailResponse>> endEarly(
            @PathVariable Long id, @RequestParam(required = false) String reason) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.endEarly(SecurityUtils.getCurrentUserId(), id, reason)));
    }

    @PostMapping("/roadmaps/{id}/endline")
    public ResponseEntity<DefaultRes<NutritionRoadmapDetailResponse>> endline(
            @PathVariable Long id,
            @RequestParam BigDecimal weightKg,
            @RequestParam MultipartFile photo,
            @RequestParam(required = false) String note) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                roadmapService.submitEndline(SecurityUtils.getCurrentUserId(), id, weightKg, photo, note)));
    }

    @PostMapping("/roadmaps/{id}/evaluate")
    public ResponseEntity<DefaultRes<NutritionRoadmapEvaluationResponse>> evaluate(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.CREATED,
                roadmapService.evaluate(SecurityUtils.getCurrentUserId(), id)));
    }

    @GetMapping("/roadmaps/{id}/evaluation")
    public ResponseEntity<DefaultRes<NutritionRoadmapEvaluationResponse>> evaluation(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                roadmapService.evaluation(SecurityUtils.getCurrentUserId(), id)));
    }

    /** Ảnh baseline/endline là dữ liệu riêng tư: chỉ chủ lộ trình tải được, qua endpoint có xác thực. */
    @GetMapping("/roadmaps/{id}/{kind}-photo")
    public ResponseEntity<ByteArrayResource> photo(@PathVariable Long id, @PathVariable String kind) {
        if (!"baseline".equals(kind) && !"endline".equals(kind)) throw new IllegalArgumentException("Loại ảnh không hợp lệ.");
        var file = roadmapService.photo(SecurityUtils.getCurrentUserId(), id, kind);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(new ByteArrayResource(file.bytes()));
    }
}
