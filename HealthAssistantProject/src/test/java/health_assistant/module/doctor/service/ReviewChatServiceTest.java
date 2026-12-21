package health_assistant.module.doctor.service;

import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.entity.ReviewMessage;
import health_assistant.module.doctor.repository.ReviewMessageRepository;
import health_assistant.module.notification.service.NotificationService;
import health_assistant.module.notification.socket.NotificationSocketHandler;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class ReviewChatServiceTest {
    private final ReviewMessageRepository messages = mock(ReviewMessageRepository.class);
    private final NotificationSocketHandler socket = mock(NotificationSocketHandler.class);
    private final NotificationService notifications = mock(NotificationService.class);
    private final ReviewChatService service = new ReviewChatService(messages, socket, notifications);

    private DoctorReviewRequest request(Long assignedDoctorId) {
        DoctorReviewRequest request = new DoctorReviewRequest();
        request.setId(5L);
        request.setUserId(7L);
        request.setAssignedDoctorId(assignedDoctorId);
        return request;
    }

    @Test
    void savesMessageAndPushesOnlyToRequestParticipants() {
        when(messages.save(any(ReviewMessage.class))).thenAnswer(invocation -> {
            ReviewMessage saved = invocation.getArgument(0);
            saved.setId(11L);
            return saved;
        });

        service.post(request(20L), ReviewMessage.USER, 7L, "  Amlodipine 5mg  ");

        ArgumentCaptor<ReviewMessage> saved = ArgumentCaptor.forClass(ReviewMessage.class);
        verify(messages).save(saved.capture());
        assertThat(saved.getValue().getRequestId()).isEqualTo(5L);
        assertThat(saved.getValue().getContent()).isEqualTo("Amlodipine 5mg");
        assertThat(saved.getValue().getSenderRole()).isEqualTo("USER");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> payload = ArgumentCaptor.forClass(Map.class);
        verify(socket).send(eq(7L), payload.capture());
        verify(socket).send(eq(20L), eq(payload.getValue()));
        verifyNoMoreInteractions(socket);
        assertThat(payload.getValue().get("event")).isEqualTo("review_message");
        assertThat(payload.getValue().get("requestId")).isEqualTo(5L);
        // Người GỬI là người dùng → bác sĩ phụ trách phải nhận thông báo trong chuông.
        verify(notifications).notify(eq(20L), eq(NotificationService.USER_REPLY), any(), eq("Amlodipine 5mg"), eq(NotificationService.LINK_DOCTOR_REQUEST), eq(5L));
    }

    @Test
    void doctorMessageNotifiesUserOnBell() {
        when(messages.save(any(ReviewMessage.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.post(request(20L), ReviewMessage.DOCTOR, 20L, "Bạn dùng thuốc huyết áp gì?");

        verify(notifications).notify(eq(7L), eq(NotificationService.DOCTOR_MESSAGE), any(), eq("Bạn dùng thuốc huyết áp gì?"), eq(NotificationService.LINK_DOCTOR_REQUEST), eq(5L));
    }

    @Test
    void unassignedRequestPushesOnlyToUser() {
        when(messages.save(any(ReviewMessage.class))).thenAnswer(invocation -> invocation.getArgument(0));

        service.post(request(null), ReviewMessage.USER, 7L, "Bổ sung");

        verify(socket).send(eq(7L), any());
        verify(socket, times(1)).send(any(), any());
    }
}
