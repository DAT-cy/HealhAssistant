package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmapMeal;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NutritionRoadmapMealRepository extends JpaRepository<NutritionRoadmapMeal, Long> {
    List<NutritionRoadmapMeal> findAllByDayIdOrderByMealTypeAsc(Long dayId);
    List<NutritionRoadmapMeal> findAllByDayIdIn(Collection<Long> dayIds);
    Optional<NutritionRoadmapMeal> findByIdAndDayId(Long id, Long dayId);
    void deleteAllByDayId(Long dayId);

    /** Khoá bữa để hoàn thành/bỏ qua/chọn món không bị ghi nhận trùng khi bấm nhiều lần. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from NutritionRoadmapMeal m where m.id = :id")
    Optional<NutritionRoadmapMeal> findByIdForUpdate(@Param("id") Long id);
}
