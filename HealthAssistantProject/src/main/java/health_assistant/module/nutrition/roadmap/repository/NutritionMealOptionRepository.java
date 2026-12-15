package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionMealOption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface NutritionMealOptionRepository extends JpaRepository<NutritionMealOption, Long> {
    List<NutritionMealOption> findAllByMealIdOrderByOptionIndexAsc(Long mealId);
    List<NutritionMealOption> findAllByMealIdIn(Collection<Long> mealIds);
    Optional<NutritionMealOption> findByIdAndMealId(Long id, Long mealId);
    void deleteAllByMealId(Long mealId);
}
