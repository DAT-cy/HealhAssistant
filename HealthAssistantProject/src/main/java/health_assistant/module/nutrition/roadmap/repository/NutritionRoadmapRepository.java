package health_assistant.module.nutrition.roadmap.repository;

import health_assistant.module.nutrition.roadmap.entity.NutritionRoadmap;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface NutritionRoadmapRepository extends JpaRepository<NutritionRoadmap, Long> {
    List<NutritionRoadmap> findAllByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<NutritionRoadmap> findByIdAndUserId(Long id, Long userId);
    Optional<NutritionRoadmap> findFirstByUserIdAndStatusOrderByCreatedAtDesc(Long userId, String status);
    List<NutritionRoadmap> findAllByUserIdAndStatus(Long userId, String status);
    long countByUserIdAndStatus(Long userId, String status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from NutritionRoadmap r where r.id = :id and r.userId = :userId")
    Optional<NutritionRoadmap> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from NutritionRoadmap r where r.id = :id")
    Optional<NutritionRoadmap> findByIdForUpdate(@Param("id") Long id);
}
