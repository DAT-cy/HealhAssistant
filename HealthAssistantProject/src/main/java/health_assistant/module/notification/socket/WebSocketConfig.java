package health_assistant.module.notification.socket;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.net.URI;
import java.util.Map;

/**
 * WebSocket thuần (không STOMP) để đẩy thông báo realtime.
 * Trình duyệt không gửi được header Authorization khi nâng cấp WebSocket nên token nằm ở query string.
 */
@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {
    private final NotificationSocketHandler notificationSocketHandler;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(notificationSocketHandler, "/ws/notifications")
                .addInterceptors(tokenInterceptor(notificationSocketHandler))
                .setAllowedOriginPatterns("*");
    }

    private static HandshakeInterceptor tokenInterceptor(NotificationSocketHandler handler) {
        return new HandshakeInterceptor() {
            @Override
            public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                           WebSocketHandler wsHandler, Map<String, Object> attributes) {
                Long userId = handler.authenticate(tokenOf(request.getURI()));
                if (userId == null) return false;
                attributes.put(NotificationSocketHandler.USER_ID, userId);
                return true;
            }

            @Override
            public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                       WebSocketHandler wsHandler, Exception exception) {
                // Không cần xử lý thêm.
            }
        };
    }

    /** Lấy `token` từ query string (`/ws/notifications?token=...`). */
    static String tokenOf(URI uri) {
        String query = uri == null ? null : uri.getQuery();
        if (query == null || query.isBlank()) return null;
        for (String part : query.split("&")) {
            int index = part.indexOf('=');
            if (index > 0 && "token".equals(part.substring(0, index))) return part.substring(index + 1);
        }
        return null;
    }
}
