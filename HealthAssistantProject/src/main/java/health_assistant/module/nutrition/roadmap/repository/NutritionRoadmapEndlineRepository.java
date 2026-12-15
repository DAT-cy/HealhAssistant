package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapEndline;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface NutritionRoadmapEndlineRepository extends JpaRepository<NutritionRoadmapEndline, Long> {
    Optional<NutritionRoadmapEndline> findByRoadmapId(Long roadmapId);
}
