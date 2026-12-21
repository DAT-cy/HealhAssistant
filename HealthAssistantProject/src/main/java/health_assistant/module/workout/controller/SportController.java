package health_assistant.module.workout.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.workout.dto.SportCatalogResponse;
import health_assistant.module.workout.service.SportCatalogService;
import health_assistant.utils.ClientUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Danh sách bộ môn đang dùng cho app (bước 5 tạo lộ trình, chọn bộ môn khi xem tài liệu). */
@RestController
@RequestMapping(ClientUtils.VERSION + "/sports")
@RequiredArgsConstructor
public class SportController {
    private final SportCatalogService service;

    @GetMapping
    public ResponseEntity<DefaultRes<List<SportCatalogResponse>>> list() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST, service.listActive()));
    }
}
