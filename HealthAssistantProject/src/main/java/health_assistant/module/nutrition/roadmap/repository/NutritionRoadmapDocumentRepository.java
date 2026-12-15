package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapDocument;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface NutritionRoadmapDocumentRepository extends JpaRepository<NutritionRoadmapDocument, Long> {
    List<NutritionRoadmapDocument> findAllByRoadmapIdOrderByIdAsc(Long roadmapId);
    void deleteAllByRoadmapId(Long roadmapId);
}
