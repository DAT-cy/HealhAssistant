package health_assistant.module.workout.repository;

import health_assistant.module.workout.entity.SportCatalog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SportCatalogRepository extends JpaRepository<SportCatalog, Long> {
    List<SportCatalog> findAllByActiveTrueOrderBySortOrderAscNameAsc();

    List<SportCatalog> findAllByOrderBySortOrderAscNameAsc();

    Optional<SportCatalog> findByCodeIgnoreCaseAndActiveTrue(String code);

    Optional<SportCatalog> findByCodeIgnoreCase(String code);

    boolean existsByCodeIgnoreCase(String code);
}
