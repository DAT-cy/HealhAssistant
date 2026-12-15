package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapDay;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface NutritionRoadmapDayRepository extends JpaRepository<NutritionRoadmapDay, Long> {
    List<NutritionRoadmapDay> findAllByRoadmapIdOrderByDayIndexAsc(Long roadmapId);
    List<NutritionRoadmapDay> findAllByRoadmapIdAndRoadmapDateBetweenOrderByRoadmapDateAsc(Long roadmapId, LocalDate from, LocalDate to);
    Optional<NutritionRoadmapDay> findByRoadmapIdAndRoadmapDate(Long roadmapId, LocalDate roadmapDate);
    Optional<NutritionRoadmapDay> findByIdAndRoadmapId(Long id, Long roadmapId);
    List<NutritionRoadmapDay> findAllByRoadmapIdAndStatus(Long roadmapId, String status);
    void deleteAllByRoadmapId(Long roadmapId);
}
