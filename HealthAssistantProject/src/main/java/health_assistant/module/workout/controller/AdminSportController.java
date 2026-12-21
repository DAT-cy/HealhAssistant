package health_assistant.module.workout.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.workout.dto.SportCatalogRequest;
import health_assistant.module.workout.dto.SportCatalogResponse;
import health_assistant.module.workout.service.SportCatalogService;
import health_assistant.utils.ClientUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Quản lý danh mục bộ môn thể thao (Admin). */
@RestController
@RequestMapping(ClientUtils.VERSION + "/admin/sports")
@RequiredArgsConstructor
public class AdminSportController {
    private final SportCatalogService service;

    @GetMapping
    public ResponseEntity<DefaultRes<List<SportCatalogResponse>>> list() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST, service.listAll()));
    }

    @PostMapping
    public ResponseEntity<DefaultRes<SportCatalogResponse>> create(@Valid @RequestBody SportCatalogRequest request) {
        return ResponseEntity.status(StatusCode.CREATED)
                .body(DefaultRes.res(StatusCode.CREATED, ResponseMessage.CREATED, service.create(request)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DefaultRes<SportCatalogResponse>> update(@PathVariable Long id, @Valid @RequestBody SportCatalogRequest request) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, service.update(id, request)));
    }

    /** Ngừng dùng (active=false) hoặc dùng lại (active=true). */
    @PostMapping("/{id}/active")
    public ResponseEntity<DefaultRes<SportCatalogResponse>> setActive(@PathVariable Long id,
                                                                      @RequestParam(defaultValue = "true") boolean active) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED, service.setActive(id, active)));
    }
}
