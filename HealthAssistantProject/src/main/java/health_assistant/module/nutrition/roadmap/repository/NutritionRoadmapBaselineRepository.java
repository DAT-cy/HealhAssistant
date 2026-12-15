package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapBaseline;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NutritionRoadmapBaselineRepository extends JpaRepository<NutritionRoadmapBaseline, Long> {
    Optional<NutritionRoadmapBaseline> findByRoadmapId(Long roadmapId);
}
