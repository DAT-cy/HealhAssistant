package health_assistant.module.workout.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Bắt đầu buổi tập Gym.
 * - Chế độ tự tập (camera): chỉ cần exerciseCode.
 * - Chế độ gắn Lộ trình: truyền thêm roadmapId + planSlotId.
 */
public record GymSessionStartRequest(Long roadmapId, Long planSlotId,
                                     @NotBlank @Size(max = 80) String exerciseCode,
                                     @Size(max = 300) String goal) {}
