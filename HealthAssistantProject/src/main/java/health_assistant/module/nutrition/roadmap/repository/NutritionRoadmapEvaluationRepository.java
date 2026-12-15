package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapEvaluation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NutritionRoadmapEvaluationRepository extends JpaRepository<NutritionRoadmapEvaluation, Long> {
    Optional<NutritionRoadmapEvaluation> findFirstByRoadmapIdOrderByCreatedAtDesc(Long roadmapId);
}
