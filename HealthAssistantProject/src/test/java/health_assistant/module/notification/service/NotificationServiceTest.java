package health_assistant.module.notification.service;

import health_assistant.module.notification.entity.AppNotification;
import health_assistant.module.notification.repository.AppNotificationRepository;
import health_assistant.module.notification.socket.NotificationSocketHandler;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {
    @Mock
    private AppNotificationRepository repository;
    @Mock
    private NotificationSocketHandler socketHandler;
    @InjectMocks
    private NotificationService service;

    @Test
    void notifySavesAndPushesRealtimeWithUnreadCount() {
        when(repository.save(any(AppNotification.class))).thenAnswer(invocation -> {
            AppNotification saved = invocation.getArgument(0);
            saved.setId(7L);
            return saved;
        });
        when(repository.countByUserIdAndReadAtIsNull(3L)).thenReturn(2L);

        service.notify(3L, NotificationService.DOCTOR_DECISION, "Bác sĩ đã duyệt lộ trình",
                "Nhận xét bác sĩ", NotificationService.LINK_DOCTOR_REQUEST, 11L);

        ArgumentCaptor<AppNotification> saved = ArgumentCaptor.forClass(AppNotification.class);
        verify(repository).save(saved.capture());
        assertThat(saved.getValue().getUserId()).isEqualTo(3L);
        assertThat(saved.getValue().getLinkId()).isEqualTo(11L);
        assertThat(saved.getValue().getCreatedAt()).isNotNull();

        ArgumentCaptor<Object> payload = ArgumentCaptor.forClass(Object.class);
        verify(socketHandler).send(eq(3L), payload.capture());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) payload.getValue();
        assertThat(body.get("unreadCount")).isEqualTo(2L);
        assertThat(body.get("event")).isEqualTo("notification");
    }

    @Test
    void notifySkipsWhenNoTargetUser() {
        assertThat(service.notify(null, "X", "t", "m", null, null)).isNull();
        verify(repository, org.mockito.Mockito.never()).save(any());
    }

    @Test
    void markReadSetsReadAtAndReturnsRemainingUnread() {
        AppNotification notification = new AppNotification();
        notification.setId(5L);
        notification.setUserId(3L);
        when(repository.findByIdAndUserId(5L, 3L)).thenReturn(java.util.Optional.of(notification));
        when(repository.countByUserIdAndReadAtIsNull(3L)).thenReturn(0L);

        long unread = service.markRead(3L, 5L);

        assertThat(notification.getReadAt()).isNotNull();
        assertThat(unread).isZero();
    }

    @Test
    void markAllReadClearsEveryUnreadItem() {
        AppNotification first = new AppNotification();
        AppNotification second = new AppNotification();
        when(repository.findAllByUserIdAndReadAtIsNull(3L)).thenReturn(List.of(first, second));

        service.markAllRead(3L);

        assertThat(first.getReadAt()).isNotNull();
        assertThat(second.getReadAt()).isNotNull();
        verify(repository).saveAll(List.of(first, second));
    }
}
