package health_assistant.module.doctor.repository;

import health_assistant.module.doctor.entity.ReviewMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReviewMessageRepository extends JpaRepository<ReviewMessage, Long> {
    List<ReviewMessage> findAllByRequestIdOrderByCreatedAtAscIdAsc(Long requestId);
}
