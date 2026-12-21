package health_assistant.module.notification.repository;

import health_assistant.module.notification.entity.AppNotification;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AppNotificationRepository extends JpaRepository<AppNotification, Long> {
    List<AppNotification> findAllByUserIdOrderByCreatedAtDesc(Long userId);

    long countByUserIdAndReadAtIsNull(Long userId);

    Optional<AppNotification> findByIdAndUserId(Long id, Long userId);

    List<AppNotification> findAllByUserIdAndReadAtIsNull(Long userId);
}
