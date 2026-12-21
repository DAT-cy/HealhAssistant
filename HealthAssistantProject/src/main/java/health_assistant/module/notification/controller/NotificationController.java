package health_assistant.module.notification.controller;

import health_assistant.config.response.DefaultRes;
import health_assistant.config.response.ResponseMessage;
import health_assistant.config.response.StatusCode;
import health_assistant.module.notification.dto.NotificationResponse;
import health_assistant.module.notification.service.NotificationService;
import health_assistant.utils.ClientUtils;
import health_assistant.utils.SecurityUtils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Chuông thông báo của tài khoản đang đăng nhập (người dùng hoặc bác sĩ). */
@RestController
@RequestMapping(ClientUtils.VERSION + "/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<DefaultRes<List<NotificationResponse>>> list() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_LIST,
                notificationService.list(SecurityUtils.getCurrentUserId())));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<DefaultRes<Long>> unreadCount() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.GET_ONE,
                notificationService.unreadCount(SecurityUtils.getCurrentUserId())));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<DefaultRes<Long>> markRead(@PathVariable Long id) {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                notificationService.markRead(SecurityUtils.getCurrentUserId(), id)));
    }

    @PostMapping("/read-all")
    public ResponseEntity<DefaultRes<Long>> markAllRead() {
        return ResponseEntity.ok(DefaultRes.res(StatusCode.OK, ResponseMessage.UPDATED,
                notificationService.markAllRead(SecurityUtils.getCurrentUserId())));
    }
}
