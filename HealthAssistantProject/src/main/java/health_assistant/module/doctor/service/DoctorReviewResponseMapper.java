package health_assistant.module.doctor.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.doctor.dto.DoctorReviewRequestResponse;
import health_assistant.module.doctor.dto.ReviewMessageResponse;
import health_assistant.module.doctor.entity.DoctorReviewRequest;
import health_assistant.module.doctor.repository.DoctorReviewRepository;
import health_assistant.module.doctor.repository.ReviewMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import java.util.List;

/** Gắn nhận xét bác sĩ gần nhất + phương án AI + hội thoại bổ sung vào response. */
@Component
@RequiredArgsConstructor
public class DoctorReviewResponseMapper {
    private final DoctorReviewRepository reviewRepository;
    private final ReviewMessageRepository messageRepository;
    private final ObjectMapper objectMapper;

    public DoctorReviewRequestResponse toResponse(DoctorReviewRequest request) {
        var latest = request.getId() == null ? null : reviewRepository.findFirstByRequestIdOrderByCreatedAtDescIdDesc(request.getId()).orElse(null);
        List<ReviewMessageResponse> messages = request.getId() == null ? List.of()
                : messageRepository.findAllByRequestIdOrderByCreatedAtAscIdAsc(request.getId()).stream().map(ReviewMessageResponse::from).toList();
        return DoctorReviewRequestResponse.from(request, latest, parse(request.getAiPlanJson()), messages);
    }

    private JsonNode parse(String json) {
        if (json == null || json.isBlank()) return null;
        try { return objectMapper.readTree(json); } catch (Exception e) { return null; }
    }
}
