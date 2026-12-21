package health_assistant.module.coach.repository;

import health_assistant.module.coach.entity.RoadmapEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RoadmapEvidenceRepository extends JpaRepository<RoadmapEvidence, Long> {
    List<RoadmapEvidence> findAllBySlotIdAndUserIdOrderByCreatedAtDesc(Long slotId, Long userId);
    List<RoadmapEvidence> findAllByRoadmapIdAndUserIdOrderByCreatedAtDesc(Long roadmapId, Long userId);
}
