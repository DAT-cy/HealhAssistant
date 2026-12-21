package health_assistant.module.workout.dto;

import jakarta.validation.constraints.*;

/** Admin thêm hoặc sửa một bộ môn. */
public record SportCatalogRequest(@NotBlank @Size(max = 40) String code,
                                  @NotBlank @Size(max = 120) String name,
                                  @NotBlank @Pattern(regexp = "RUNNING|GYM|WALKING|STRENGTH|MOBILITY|OTHER", message = "activityType phải là RUNNING, GYM, WALKING, STRENGTH, MOBILITY hoặc OTHER") String activityType,
                                  @Size(max = 500) String keywords,
                                  @Size(max = 60) String icon,
                                  @Min(0) @Max(999) Integer sortOrder,
                                  Boolean active) {}
