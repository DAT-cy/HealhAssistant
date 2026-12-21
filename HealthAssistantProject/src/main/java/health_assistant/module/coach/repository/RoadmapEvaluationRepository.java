package health_assistant.module.coach.repository;

import health_assistant.module.coach.entity.RoadmapEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface RoadmapEvaluationRepository extends JpaRepository<RoadmapEvaluation, Long> {
    Optional<RoadmapEvaluation> findFirstByRoadmapIdOrderByCreatedAtDesc(Long roadmapId);
}
