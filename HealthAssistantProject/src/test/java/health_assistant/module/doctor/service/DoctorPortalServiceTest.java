package health_assistant.module.doctor.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.doctor.dto.DoctorReviewDecisionRequest;
import health_assistant.module.doctor.entity.DoctorReview;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DoctorPortalServiceTest {
    private final DoctorProfileRepository doctors = mock(DoctorProfileRepository.class);
    private final DiseaseRepository diseases = mock(DiseaseRepository.class);
    private final DiseasePolicyAuditRepository audits = mock(DiseasePolicyAuditRepository.class);
    private final DoctorReviewRequestRepository requests = mock(DoctorReviewRequestRepository.class);
    private final DoctorReviewRepository reviews = mock(DoctorReviewRepository.class);
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final org.springframework.context.ApplicationEventPublisher events = mock(org.springframework.context.ApplicationEventPublisher.class);
    private final health_assistant.module.notification.service.NotificationService notifications = mock(health_assistant.module.notification.service.NotificationService.class);
    private final ReviewMessageRepository messages = mock(ReviewMessageRepository.class);
    private final ReviewChatService chat = mock(ReviewChatService.class);
    private final DoctorPortalService service = new DoctorPortalService(doctors, diseases, audits, requests, reviews, messages, chat, objectMapper,
            new DoctorReviewResponseMapper(reviews, messages, objectMapper), events, notifications);

    private DoctorReviewRequest request(String status) {
        var r = new DoctorReviewRequest();
        r.setId(1L); r.setUserId(7L); r.setAssignedDoctorId(20L); r.setStatus(status); r.setDecision("DOCTOR_REVIEW_REQUIRED"); r.setReason("x");
        r.setAiPlanJson("[{\"title\":\"A\"}]");
        when(requests.findByIdForUpdate(1L)).thenReturn(Optional.of(r));
        return r;
    }

    @ParameterizedTest
    @CsvSource({"APPROVE,COMPLETED", "REJECT,REJECTED", "REQUEST_REVISION,REVISION_REQUESTED", "NEED_MORE_INFO,NEED_MORE_INFO"})
    void decisionMapsToStatus(String action, String expectedStatus) {
        request("IN_REVIEW");
        var saved = new DoctorReview(1L, 20L, action, "ghi chú", null);
        when(reviews.findFirstByRequestIdOrderByCreatedAtDescIdDesc(1L)).thenReturn(Optional.of(saved));
        var response = service.decide(1L, 20L, new DoctorReviewDecisionRequest(action, "ghi chú", null));
        assertThat(response.status()).isEqualTo(expectedStatus);
        assertThat(response.doctorNote()).isEqualTo("ghi chú");
        assertThat(response.lastAction()).isEqualTo(action);
        assertThat(response.aiPlan().get(0).get("title").asText()).isEqualTo("A");
        if ("NEED_MORE_INFO".equals(expectedStatus)) assertThat(response.completedAt()).isNull();
        else assertThat(response.completedAt()).isNotNull();
        // Chỉ "Yêu cầu sửa" mới kích hoạt AI tính lại
        if ("REVISION_REQUESTED".equals(expectedStatus)) verify(events).publishEvent(new health_assistant.module.doctor.dto.RevisionRequestedEvent(1L));
        else verify(events, never()).publishEvent(any(Object.class));
    }

    @ParameterizedTest
    @CsvSource({"COMPLETED", "REJECTED", "REVISION_REQUESTED", "PENDING_ASSIGNMENT"})
    void cannotDecideOnFinishedOrUnassignedRequest(String status) {
        request(status);
        assertThatThrownBy(() -> service.decide(1L, 20L, new DoctorReviewDecisionRequest("APPROVE", null, null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(reviews, never()).saveAndFlush(any());
    }

    @Test
    void otherDoctorCannotDecide() {
        request("IN_REVIEW");
        assertThatThrownBy(() -> service.decide(1L, 99L, new DoctorReviewDecisionRequest("APPROVE", null, null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void revisionAcceptsStructuredFeedbackWithoutFreeNote() {
        request("IN_REVIEW");
        when(reviews.findFirstByRequestIdOrderByCreatedAtDescIdDesc(1L)).thenReturn(Optional.empty());
        var structured = new DoctorReviewDecisionRequest.StructuredFeedback(List.of("Cường độ"), 25, 4, "chạy bộ", null);
        var response = service.decide(1L, 20L, new DoctorReviewDecisionRequest("REQUEST_REVISION", null, structured));
        assertThat(response.status()).isEqualTo("REVISION_REQUESTED");
        var saved = org.mockito.ArgumentCaptor.forClass(DoctorReview.class);
        verify(reviews).saveAndFlush(saved.capture());
        assertThat(saved.getValue().getStructuredNote())
                .contains("Ưu tiên điều chỉnh: Cường độ")
                .contains("tối đa 25 phút")
                .contains("4 buổi mỗi tuần")
                .contains("Tránh: chạy bộ");
    }

    @Test
    void revisionWithoutNoteOrStructureIsRejected() {
        request("IN_REVIEW");
        assertThatThrownBy(() -> service.decide(1L, 20L, new DoctorReviewDecisionRequest("REQUEST_REVISION", "  ", new DoctorReviewDecisionRequest.StructuredFeedback(null, null, null, null, null))))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void needMoreInfoOpensChatWithDoctorQuestion() {
        request("IN_REVIEW");
        when(messages.findAllByRequestIdOrderByCreatedAtAscIdAsc(1L)).thenReturn(List.of());
        service.decide(1L, 20L, new DoctorReviewDecisionRequest("NEED_MORE_INFO", "Bạn đang dùng thuốc gì?", null));
        verify(chat).post(any(DoctorReviewRequest.class), eq("DOCTOR"), eq(20L), eq("Bạn đang dùng thuốc gì?"));
    }

    @Test
    void doctorCanAddMessageOnlyWhileWaitingForUser() {
        request("NEED_MORE_INFO");
        when(messages.findAllByRequestIdOrderByCreatedAtAscIdAsc(1L)).thenReturn(List.of());
        service.sendMessage(1L, 20L, "Huyết áp gần nhất bao nhiêu?");
        verify(chat).post(any(DoctorReviewRequest.class), eq("DOCTOR"), eq(20L), eq("Huyết áp gần nhất bao nhiêu?"));

        request("IN_REVIEW");
        assertThatThrownBy(() -> service.sendMessage(1L, 20L, "x")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void otherDoctorCannotMessage() {
        request("NEED_MORE_INFO");
        assertThatThrownBy(() -> service.sendMessage(1L, 99L, "x")).isInstanceOf(IllegalArgumentException.class);
        verify(chat, never()).post(any(), any(), any(), any());
    }
}
