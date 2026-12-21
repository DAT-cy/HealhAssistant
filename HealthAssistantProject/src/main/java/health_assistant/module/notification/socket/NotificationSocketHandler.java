package health_assistant.module.notification.socket;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.config.app.JwtService;
import health_assistant.module.users.entity.User;
import health_assistant.module.users.service.impl.UserDetailServiceImpl;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Kênh realtime cho thông báo: mỗi tài khoản giữ một (hoặc vài) phiên WebSocket.
 * Kết nối qua `/ws/notifications?token=<JWT>`; server chỉ gửi, client không cần gửi gì.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationSocketHandler extends TextWebSocketHandler {
    public static final String USER_ID = "userId";

    private final JwtService jwtService;
    private final UserDetailServiceImpl userDetailsService;
    private final ObjectMapper objectMapper;
    /** userId → các phiên đang mở (một người có thể mở nhiều thiết bị/tab). */
    private final Map<Long, Set<WebSocketSession>> sessions = new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        Long userId = (Long) session.getAttributes().get(USER_ID);
        if (userId == null) {
            session.close(CloseStatus.NOT_ACCEPTABLE.withReason("unauthorized"));
            return;
        }
        sessions.computeIfAbsent(userId, key -> ConcurrentHashMap.newKeySet()).add(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        Long userId = (Long) session.getAttributes().get(USER_ID);
        if (userId == null) return;
        Set<WebSocketSession> userSessions = sessions.get(userId);
        if (userSessions == null) return;
        userSessions.remove(session);
        if (userSessions.isEmpty()) sessions.remove(userId);
    }

    /** Gửi một thông báo tới mọi phiên của tài khoản; phiên lỗi bị đóng và bỏ khỏi danh sách. */
    public void send(Long userId, Object payload) {
        Set<WebSocketSession> userSessions = sessions.get(userId);
        if (userSessions == null) return;
        String json;
        try {
            json = objectMapper.writeValueAsString(payload);
        } catch (Exception exception) {
            log.warn("Không đóng gói được thông báo realtime: {}", exception.getMessage());
            return;
        }
        for (WebSocketSession session : userSessions) {
            try {
                if (session.isOpen()) session.sendMessage(new TextMessage(json));
                else userSessions.remove(session);
            } catch (Exception exception) {
                userSessions.remove(session);
                log.debug("Gửi thông báo realtime lỗi, đóng phiên {}: {}", session.getId(), exception.getMessage());
            }
        }
    }

    /** Xác thực token lúc handshake: hợp lệ thì ghi userId vào phiên. */
    public Long authenticate(String token) {
        if (token == null || token.isBlank()) return null;
        try {
            String username = jwtService.extractUsername(token);
            if (username == null) return null;
            UserDetails details = userDetailsService.loadUserByUsername(username);
            if (!jwtService.isTokenValid(token, details)) return null;
            return details instanceof User user ? user.getUserId() : null;
        } catch (Exception exception) {
            return null;
        }
    }

    /** Số phiên đang mở của một tài khoản (dùng cho test). */
    int sessionCount(Long userId) {
        return sessions.getOrDefault(userId, Set.of()).size();
    }
}
