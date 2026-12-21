package health_assistant.module.coach.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.coach.dto.GeminiRoadmapResponse;
import health_assistant.module.coach.dto.NutritionMealTime;
import health_assistant.module.coach.dto.RoadmapResponse;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.coach.dto.DailyReviewChanges;
import health_assistant.module.coach.dto.DailyScheduleChange;
import health_assistant.module.coach.dto.RoadmapDayDetail;
import health_assistant.module.coach.entity.RoadmapRecord;
import health_assistant.module.coach.entity.RoadmapPlanSlot;
import health_assistant.module.coach.repository.RoadmapRecordRepository;
import health_assistant.module.coach.repository.RoadmapPlanSlotRepository;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import health_assistant.utils.SecurityUtils;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class RoadmapLifecycleService {
    private final UserProfileRepository profileRepository;
    private final RoadmapRecordRepository roadmapRepository;
    private final RoadmapPreviewService previewService;
    private final RoadmapPlanSlotRepository slotRepository;
    private final ObjectMapper objectMapper;

    @Transactional
    public RoadmapResponse activate(String previewId, int optionIndex) {
        return activate(previewId, optionIndex, null, null);
    }

    @Transactional
    public RoadmapResponse activate(String previewId, int optionIndex, String requestedTitle) {
        return activate(previewId, optionIndex, requestedTitle, null);
    }

    @Transactional
    public RoadmapResponse activate(String previewId, int optionIndex, String requestedTitle, Long draftId) {
        return activate(previewId, optionIndex, requestedTitle, draftId, null);
    }

    @Transactional
    public RoadmapResponse activate(String previewId, int optionIndex, String requestedTitle, Long draftId, LocalDate requestedStartDate) {
        return activate(previewId, optionIndex, requestedTitle, draftId, requestedStartDate, null);
    }

    /**
     * Kích hoạt phương án thành lộ trình.
     * parentRoadmapId != null: đây là "Tạo lộ trình tiếp theo" từ lộ trình cha đã hoàn thành
     * → tạo BẢN GHI MỚI là con của cha (previousRoadmapId = cha), cha giữ nguyên trạng thái.
     */
    @Transactional
    public RoadmapResponse activate(String previewId, int optionIndex, String requestedTitle, Long draftId, LocalDate requestedStartDate, Long parentRoadmapId) {
        Long userId = SecurityUtils.getCurrentUserId();
        // Lộ trình cha: chỉ được tạo tiếp theo khi nó đã hoàn thành và chưa có nhánh con.
        RoadmapRecord parent = null;
        if (parentRoadmapId != null) {
            parent = roadmapRepository.findByIdAndUserId(parentRoadmapId, userId)
                    .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
            if (!"COMPLETED".equals(parent.getStatus()))
                throw new IllegalArgumentException("Chỉ tạo lộ trình tiếp theo từ lộ trình đã hoàn thành.");
            if (roadmapRepository.findFirstByPreviousRoadmapIdOrderByCreatedAtDesc(parent.getId()).isPresent())
                throw new IllegalArgumentException("Lộ trình này đã có lộ trình tiếp theo. Hãy tạo phần tiếp theo ở lộ trình mới nhất.");
        }
        UserProfile profile = profileRepository.findByUserIdForUpdate(userId).orElse(null);
        Instant profileVersion = profile == null ? Instant.EPOCH : profile.getUpdatedAt();
        RoadmapPreviewService.Selection selection = previewService.selectWithSchedule(previewId, userId, profileVersion, optionIndex);
        GeminiRoadmapResponse selected = selection.plan();
        RoadmapRecord draft = draftId == null ? null : roadmapRepository.findByIdAndUserId(draftId, userId).orElse(null);
        RoadmapRecord previous = parent != null ? parent
                : roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                    .or(() -> roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, RoadmapPlanSlotService.REBUILD_REQUIRED))
                    .or(() -> roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "COMPLETED"))
                    .orElse(null);
        String title = requestedTitle == null || requestedTitle.isBlank()
                ? (draft == null ? selected.title() : draft.getTitle()) : requestedTitle.trim();
        // Tên AI thường dài và các lộ trình trong một nhánh gần giống nhau → thêm mốc thời gian + giai đoạn để dễ nhớ, dễ phân biệt.
        if (requestedTitle == null || requestedTitle.isBlank()) {
            LocalDate start = requestedStartDate != null ? requestedStartDate : LocalDate.now();
            int stage = roadmapStage(parent, userId);
            String stamp = " · " + start.format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))
                    + (stage > 1 ? " · giai đoạn " + stage : "");
            int maxBase = Math.max(20, 160 - stamp.length());
            String base = title.length() > maxBase ? title.substring(0, maxBase).trim() : title;
            title = base + stamp;
        }
        if (draft != null && "DRAFT".equals(draft.getStatus())) {
            // Nháp đã dùng để tạo lộ trình thật → xóa, không giữ trạng thái "lưu trữ".
            roadmapRepository.delete(draft);
        }
        String changeReason = parent != null ? "NEXT_ROADMAP"
                : previous == null ? "INITIAL_PLAN" : "USER_CONFIRMED_NEW_PLAN";
        // Lộ trình mới tạo ra ở trạng thái CHỜ: người dùng bấm bắt đầu (activateExisting) mới chạy,
        // và chỉ lúc đó lộ trình đang chạy trước đó mới chuyển sang tạm dừng.
        RoadmapRecord activated = createVersion(userId, previous, parent == null ? null : parent.getId(), title, selected.overview(),
                selected.weeklyPlan(), selected.safetyNotes(), selected.source(),
                changeReason,
                GeminiCoachService.PROMPT_VERSION, GeminiCoachService.SCHEMA_VERSION, false);
        if (requestedStartDate != null) activated.setStartDate(requestedStartDate);
        // Lưu đánh giá tình trạng cơ thể vào lộ trình để AI dùng lại cho các đánh giá/phương án sau này.
        String posture = previewService.postureSummaryOf(previewId, userId);
        if (posture != null && !posture.isBlank()) { activated.setPostureSummary(posture); roadmapRepository.save(activated); }
        // Lộ trình con nối sau cha: đánh dấu ngày cuối của phần CŨ để lịch phân biệt được hai phần.
        if (parent != null && activated.getStartDate() != null) {
            parent.setMergedFromDate(activated.getStartDate().minusDays(1));
            roadmapRepository.save(parent);
        }
        // Chế độ dinh dưỡng đã chọn ở bước 4 đi theo lộ trình để màn chi tiết hiển thị bữa ăn đúng ngày.
        String nutritionPlan = previewService.nutritionPlanOf(previewId, userId);
        // Chỉ giữ ngày ăn thuộc đúng khoảng của lộ trình: chọn nhầm ngày của tuần sau thì không lưu.
        List<String> nutritionDates = withinRoadmapRange(previewService.nutritionDatesOf(previewId, userId), activated);
        List<NutritionMealTime> nutritionMealTimes = previewService.nutritionMealTimesOf(previewId, userId).stream()
                .filter(time -> time.date() != null && nutritionDates.contains(time.date())).toList();
        if (nutritionPlan != null && !nutritionPlan.isBlank()) activated.setNutritionPlan(nutritionPlan);
        if (!nutritionDates.isEmpty()) activated.setNutritionDatesJson(writeJson(nutritionDates));
        if (!nutritionMealTimes.isEmpty()) activated.setNutritionMealTimesJson(writeJson(nutritionMealTimes));
        if ((nutritionPlan != null && !nutritionPlan.isBlank()) || !nutritionDates.isEmpty() || !nutritionMealTimes.isEmpty()) roadmapRepository.save(activated);
        saveSchedule(activated, selection.schedule());
        return toResponse(activated);
    }

    /**
     * "Tạo lộ trình tiếp theo": không còn ghép vào lộ trình cha.
     * Việc tạo lộ trình con đi qua activate(..., parentRoadmapId) để B là bản ghi mới với previousRoadmapId = A.
     */

    @Transactional
    public RoadmapResponse createDraft(String title) {
        Long userId = SecurityUtils.getCurrentUserId();
        if (title == null || title.isBlank()) throw new IllegalArgumentException("Tên lộ trình không được để trống.");
        if (title.trim().length() > 160) throw new IllegalArgumentException("Tên lộ trình tối đa 160 ký tự.");
        RoadmapRecord draft = new RoadmapRecord();
        draft.setUserId(userId);
        draft.setTitle(title.trim());
        draft.setSource("user-draft");
        draft.setStatus("DRAFT");
        draft.setCreatedAt(Instant.now());
        return toResponse(roadmapRepository.save(draft));
    }

    @Transactional
    public RoadmapResponse renameDraft(Long id, String title) {
        Long userId = SecurityUtils.getCurrentUserId();
        if (title == null || title.isBlank()) throw new IllegalArgumentException("Tên lộ trình không được để trống.");
        RoadmapRecord draft = roadmapRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản nháp lộ trình."));
        if (!"DRAFT".equals(draft.getStatus())) throw new IllegalArgumentException("Chỉ có thể sửa tên bản nháp.");
        draft.setTitle(title.trim());
        return toResponse(roadmapRepository.save(draft));
    }

    @Transactional
    public void deleteDraft(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        RoadmapRecord draft = roadmapRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bản nháp lộ trình."));
        if (!"DRAFT".equals(draft.getStatus())) throw new IllegalArgumentException("Chỉ có thể xóa bản nháp.");
        roadmapRepository.delete(draft);
    }

    @Transactional
    public RoadmapResponse applyRecoveryAdjustment(Long baseRoadmapId, List<String> proposedWeeklyPlan) {
        Long userId = SecurityUtils.getCurrentUserId();
        UserProfile profile = profileRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hồ sơ của tài khoản."));
        if (!profile.isConsent()) throw new IllegalArgumentException("Cần đồng ý sử dụng dữ liệu hồ sơ trước.");

        RoadmapRecord active = roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                .orElseThrow(() -> new EntityNotFoundException("Không có lộ trình đang hoạt động."));
        if (!active.getId().equals(baseRoadmapId)) {
            throw new IllegalArgumentException("Lộ trình đã thay đổi. Hãy tạo lại đề xuất điều chỉnh.");
        }
        if (proposedWeeklyPlan == null || proposedWeeklyPlan.size() != active.getDurationWeeks()) {
            throw new IllegalArgumentException("Phương án điều chỉnh không khớp thời lượng lộ trình hiện tại.");
        }
        List<String> safetyNotes = readJson(active.getSafetyNotes());
        if (!safetyNotes.contains("Đây là đề xuất giảm tải dựa trên nhật ký tự khai báo, không phải chẩn đoán.")) {
            safetyNotes = new java.util.ArrayList<>(safetyNotes);
            safetyNotes.add("Đây là đề xuất giảm tải dựa trên nhật ký tự khai báo, không phải chẩn đoán.");
        }
        List<RoadmapPlanSlot> priorSchedule = slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(active.getId());
        RoadmapRecord adjusted = createVersion(userId, active, null, active.getTitle(), active.getOverview(),
                proposedWeeklyPlan, safetyNotes, "rule-adjustment", "USER_CONFIRMED_RECOVERY_ADJUSTMENT",
                "RULES_V1", "ROADMAP_ADJUSTMENT_V1");
        slotRepository.saveAll(priorSchedule.stream().map(slot -> copySlot(slot, adjusted)).toList());
        return toResponse(adjusted);
    }

    @Transactional
    public RoadmapResponse applyDailyReviewAdjustment(Long baseRoadmapId, DailyReviewChanges changes) {
        return applyScheduleVersion(baseRoadmapId, changes, "USER_CONFIRMED_DAILY_REVIEW", "DAILY_REVIEW_ADJUSTMENT_V1");
    }

    @Transactional
    public RoadmapResponse applyRescheduleAdjustment(Long baseRoadmapId, DailyReviewChanges changes) {
        return applyScheduleVersion(baseRoadmapId, changes, "USER_CONFIRMED_AI_RESCHEDULE", "AI_RESCHEDULE_V1");
    }

    private RoadmapResponse applyScheduleVersion(Long baseRoadmapId, DailyReviewChanges changes,
                                                 String changeReason, String schemaVersion) {
        Long userId = SecurityUtils.getCurrentUserId();
        UserProfile profile = profileRepository.findByUserIdForUpdate(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hồ sơ của tài khoản."));
        if (!profile.isConsent()) throw new IllegalArgumentException("Cần đồng ý sử dụng dữ liệu hồ sơ trước.");
        RoadmapRecord active = roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                .orElseThrow(() -> new EntityNotFoundException("Không có lộ trình đang hoạt động."));
        if (!active.getId().equals(baseRoadmapId) || !active.getId().equals(changes.baseRoadmapId())) {
            throw new IllegalArgumentException("Lộ trình đã thay đổi. Hãy tạo lại đánh giá hôm nay.");
        }
        if (active.getVersionNumber() != null && !active.getVersionNumber().equals(changes.baseVersionNumber())) {
            throw new IllegalArgumentException("Phiên bản lộ trình đã thay đổi. Hãy tạo lại đánh giá hôm nay.");
        }
        if (changes.scheduleChanges() == null || changes.scheduleChanges().isEmpty() || changes.scheduleChanges().size() > 30) {
            throw new IllegalArgumentException("Bản điều chỉnh không có thay đổi lịch hợp lệ.");
        }

        List<RoadmapPlanSlot> priorSlots = slotRepository.findAllByRoadmap_IdOrderByDayIndexAscStartTimeAsc(active.getId());
        java.util.Map<Long, DailyScheduleChange> changeById = new java.util.HashMap<>();
        java.time.LocalDate today = LocalDate.now();
        for (DailyScheduleChange change : changes.scheduleChanges()) {
            if (change.dayIndex() < 0 || change.dayIndex() >= active.getDurationWeeks() * 7) {
                throw new IllegalArgumentException("Ngày điều chỉnh nằm ngoài lộ trình.");
            }
            RoadmapPlanSlot original = priorSlots.stream().filter(item -> item.getId().equals(change.slotId())).findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Chỉ được thay đổi slot trong roadmap đang hoạt động."));
            if (!"UPCOMING".equals(original.getStatus()) || original.getDayIndex() < ChronoUnit.DAYS.between(active.getStartDate(), today)) {
                throw new IllegalArgumentException("Chỉ được điều chỉnh hoạt động tương lai chưa bắt đầu.");
            }
            if (changeById.put(change.slotId(), change) != null) throw new IllegalArgumentException("Không được đề xuất trùng một slot.");
            if (!List.of("MORNING", "AFTERNOON", "EVENING").contains(change.sessionPeriod())
                    || !change.endTime().isAfter(change.startTime())) throw new IllegalArgumentException("Buổi hoặc giờ điều chỉnh không hợp lệ.");
            long minutes = java.time.Duration.between(change.startTime(), change.endTime()).toMinutes();
            if (minutes < 15 || minutes > 240) throw new IllegalArgumentException("Slot điều chỉnh phải dài từ 15 đến 240 phút.");
            validateSessionPeriod(change);
        }

        RoadmapRecord newVersion = createVersion(userId, active, null, active.getTitle(), active.getOverview(),
                readJsonWeeklyPlan(active.getWeeklyPlan()), readJson(active.getSafetyNotes()), "gemini-reschedule", changeReason,
                GeminiCoachService.PROMPT_VERSION, schemaVersion);
        newVersion.setStartDate(active.getStartDate());
        RoadmapRecord adjustedVersion = roadmapRepository.save(newVersion);
        List<RoadmapPlanSlot> replacements = priorSlots.stream().filter(slot -> !"CANCEL".equals(changeById.containsKey(slot.getId())
                        ? changeById.get(slot.getId()).action() : ""))
                .map(slot -> copyWithDailyChange(slot, adjustedVersion, changeById.get(slot.getId()), true)).toList();
        slotRepository.saveAll(replacements);
        return toResponse(adjustedVersion);
    }

    @Transactional
    public RoadmapResponse activateExisting(Long id) {
        Long userId = SecurityUtils.getCurrentUserId();
        RoadmapRecord target = roadmapRepository.findByIdAndUserIdForUpdate(id, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
        if ("ACTIVE".equals(target.getStatus())) {
            return toResponse(target);
        }
        if ("COMPLETED".equals(target.getStatus())) {
            throw new IllegalArgumentException("Lộ trình đã hoàn thành không bật lại được. Hãy tạo lộ trình mới hoặc tạo lộ trình tiếp theo từ lộ trình này.");
        }
        // Chỉ một lộ trình được hoạt động: lộ trình đang chạy trước đó chuyển sang tạm dừng (không phải hoàn thành).
        for (String current : List.of("ACTIVE", RoadmapPlanSlotService.REBUILD_REQUIRED)) {
            roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, current).ifPresent(active -> {
                if (!active.getId().equals(target.getId())) {
                    active.setStatus("PAUSED");
                    roadmapRepository.save(active);
                }
            });
        }
        target.setStatus("ACTIVE");
        if (target.getStartDate() == null) target.setStartDate(LocalDate.now());
        return toResponse(roadmapRepository.save(target));
    }

    @Transactional(readOnly = true)
    public RoadmapResponse active() {
        Long userId = SecurityUtils.getCurrentUserId();
        // Lộ trình bị khóa vì bỏ qua quá nhiều vẫn được trả về để màn hình hiển thị yêu cầu lập lộ trình mới.
        return roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                .or(() -> roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, RoadmapPlanSlotService.REBUILD_REQUIRED))
                .map(this::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Tài khoản chưa có lộ trình đang hoạt động."));
    }

    @Transactional(readOnly = true)
    public List<RoadmapResponse> history() {
        Long userId = SecurityUtils.getCurrentUserId();
        List<RoadmapRecord> records = roadmapRepository.findTop10ByUserIdOrderByCreatedAtDesc(userId);
        // Không còn trạng thái "lưu trữ": mọi lộ trình đã tạo đều hiện (bản nháp riêng chưa phải lộ trình chính thức thì ẩn).
        return records.stream()
                .filter(record -> !"DRAFT".equals(record.getStatus()))
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public List<RoadmapResponse> fullHistory() {
        Long userId = SecurityUtils.getCurrentUserId();
        return roadmapRepository.findTop10ByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public RoadmapResponse getMine(Long id) {
        return roadmapRepository.findByIdAndUserId(id, SecurityUtils.getCurrentUserId())
                .map(this::toResponse)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình của tài khoản này."));
    }

    private String writeJson(Object values) {
        try {
            return objectMapper.writeValueAsString(values);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Không thể lưu nội dung lộ trình.", exception);
        }
    }

    /** Giai đoạn của lộ trình trong nhánh: đếm ngược theo chuỗi previousRoadmapId (gốc = 1). */
    private int roadmapStage(RoadmapRecord parent, Long userId) {
        int stage = 1;
        RoadmapRecord current = parent;
        // Chặn vòng lặp dữ liệu lỗi: tối đa 50 tầng.
        while (current != null && stage < 50) {
            stage++;
            Long previousId = current.getPreviousRoadmapId();
            current = previousId == null ? null : roadmapRepository.findByIdAndUserId(previousId, userId).orElse(null);
        }
        return stage;
    }

    private RoadmapRecord createVersion(Long userId, RoadmapRecord previous, Long previousRoadmapId, String title, String overview,
                                        List<String> weeklyPlan, List<String> safetyNotes, String source,
                                        String reason, String promptVersion, String schemaVersion) {
        return createVersion(userId, previous, previousRoadmapId, title, overview, weeklyPlan, safetyNotes, source,
                reason, promptVersion, schemaVersion, true);
    }

    /**
     * activate=false: lộ trình mới ở trạng thái chờ người dùng bắt đầu, không đụng tới lộ trình đang chạy.
     */
    private RoadmapRecord createVersion(Long userId, RoadmapRecord previous, Long previousRoadmapId, String title, String overview,
                                        List<String> weeklyPlan, List<String> safetyNotes, String source,
                                        String reason, String promptVersion, String schemaVersion, boolean activate) {
        long existingVersionCount = roadmapRepository.countByUserId(userId);
        if (previous != null && previous.getVersionNumber() == null) {
            previous.setVersionNumber(Math.toIntExact(existingVersionCount));
            roadmapRepository.save(previous);
        }
        // Chỉ một lộ trình hoạt động tại một thời điểm: lộ trình đang chạy chuyển sang tạm dừng.
        if (activate) {
            for (String current : List.of("ACTIVE", RoadmapPlanSlotService.REBUILD_REQUIRED)) {
                roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, current).ifPresent(active -> {
                    active.setStatus("PAUSED");
                    roadmapRepository.save(active);
                });
            }
        }

        RoadmapRecord record = new RoadmapRecord();
        record.setUserId(userId);
        record.setTitle(title);
        record.setOverview(overview);
        record.setWeeklyPlan(writeJson(weeklyPlan));
        record.setSafetyNotes(writeJson(safetyNotes));
        record.setFullText(buildFullText(title, overview, weeklyPlan, safetyNotes));
        record.setSource(source);
        record.setStatus(activate ? "ACTIVE" : "PENDING");
        record.setStartDate(LocalDate.now());
        record.setDurationWeeks(weeklyPlan.size());
        record.setVersionNumber(Math.toIntExact(existingVersionCount + 1));
        record.setPreviousRoadmapId(previousRoadmapId);
        record.setChangeReason(reason);
        record.setPromptVersion(promptVersion);
        record.setSchemaVersion(schemaVersion);
        record.setCreatedAt(Instant.now());
        return roadmapRepository.save(record);
    }

    private void saveSchedule(RoadmapRecord roadmap, List<RoadmapSlotRequest> weeklySchedule) {
        if (weeklySchedule == null || weeklySchedule.isEmpty()) return;
        List<RoadmapPlanSlot> slots = new java.util.ArrayList<>();
        int startDayOfWeek = roadmap.getStartDate().getDayOfWeek().getValue();
        for (int week = 0; week < roadmap.getDurationWeeks(); week++) {
            for (RoadmapSlotRequest source : weeklySchedule) {
                RoadmapPlanSlot slot = new RoadmapPlanSlot();
                slot.setRoadmap(roadmap);
                int firstOccurrenceOffset = Math.floorMod(source.dayOfWeek() - startDayOfWeek, 7);
                slot.setDayIndex(week * 7 + firstOccurrenceOffset);
                slot.setSessionPeriod(source.sessionPeriod());
                slot.setStartTime(source.startTime());
                slot.setEndTime(source.endTime());
                slot.setDurationMinutes(Math.toIntExact(java.time.Duration.between(source.startTime(), source.endTime()).toMinutes()));
                slot.setActivityType(source.activityType());
                // Nội dung buổi tập là tùy chọn ở request; cột DB NOT NULL nên để chuỗi rỗng thay vì null.
                slot.setActivity(source.activity() == null ? "" : source.activity().trim());
                slot.setCompletionMethod(RoadmapDayDetail.completionMethodFor(source.activityType()));
                slots.add(slot);
            }
        }
        slotRepository.saveAll(slots);
    }

    private RoadmapPlanSlot copySlot(RoadmapPlanSlot source, RoadmapRecord roadmap) {
        RoadmapPlanSlot copy = new RoadmapPlanSlot();
        copy.setRoadmap(roadmap);
        copy.setDayIndex(source.getDayIndex());
        copy.setSessionPeriod(source.getSessionPeriod());
        copy.setStartTime(source.getStartTime());
        copy.setEndTime(source.getEndTime());
        copy.setDurationMinutes(source.getDurationMinutes());
        copy.setActivityType(source.getActivityType());
        copy.setActivity(source.getActivity());
        copy.setCompletionMethod(source.getCompletionMethod());
        copy.setTargetJson(source.getTargetJson());
        copy.setStatus("UPCOMING");
        return copy;
    }

    private RoadmapPlanSlot copyWithDailyChange(RoadmapPlanSlot source, RoadmapRecord roadmap, DailyScheduleChange change) {
        return copyWithDailyChange(source, roadmap, change, false);
    }

    private RoadmapPlanSlot copyWithDailyChange(RoadmapPlanSlot source, RoadmapRecord roadmap,
                                                DailyScheduleChange change, boolean preserveProgress) {
        RoadmapPlanSlot copy = preserveProgress ? copySlotWithProgress(source, roadmap) : copySlot(source, roadmap);
        if (change == null) return copy;
        copy.setDayIndex(change.dayIndex());
        copy.setSessionPeriod(change.sessionPeriod());
        copy.setStartTime(change.startTime());
        copy.setEndTime(change.endTime());
        copy.setDurationMinutes(Math.toIntExact(java.time.Duration.between(change.startTime(), change.endTime()).toMinutes()));
        copy.setActivityType(change.activityType());
        copy.setActivity(change.activity());
        copy.setCompletionMethod(RoadmapDayDetail.completionMethodFor(change.activityType()));
        copy.setNotes("Điều chỉnh theo đánh giá ngày: " + change.reason());
        return copy;
    }

    private RoadmapPlanSlot copySlotWithProgress(RoadmapPlanSlot source, RoadmapRecord roadmap) {
        RoadmapPlanSlot copy = copySlot(source, roadmap);
        copy.setStatus(source.getStatus());
        copy.setStartedAt(source.getStartedAt());
        copy.setCompletedAt(source.getCompletedAt());
        copy.setActualDurationMinutes(source.getActualDurationMinutes());
        copy.setSkipReason(source.getSkipReason());
        copy.setNotes(source.getNotes());
        return copy;
    }

    private void validateSessionPeriod(DailyScheduleChange change) {
        java.time.LocalTime noon = java.time.LocalTime.NOON;
        java.time.LocalTime evening = java.time.LocalTime.of(18, 0);
        boolean valid = switch (change.sessionPeriod()) {
            case "MORNING" -> change.startTime().isBefore(noon) && !change.endTime().isAfter(noon);
            case "AFTERNOON" -> !change.startTime().isBefore(noon) && !change.startTime().isAfter(evening)
                    && change.endTime().isAfter(noon) && !change.endTime().isAfter(evening);
            case "EVENING" -> !change.startTime().isBefore(evening) && change.endTime().isAfter(evening);
            default -> false;
        };
        if (!valid) throw new IllegalArgumentException("Giờ mới không nằm trong buổi được chọn.");
    }

    private List<String> readJsonWeeklyPlan(String value) {
        try { return objectMapper.readValue(value, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Dữ liệu kế hoạch tuần không hợp lệ.", exception); }
    }

    private List<String> readJson(String value) {
        try {
            return objectMapper.readValue(value, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Dữ liệu safety notes của lộ trình không hợp lệ.", exception);
        }
    }

    /** Ngày ăn thuộc đúng khoảng [startDate, startDate + số tuần) của lộ trình; ngày sai định dạng thì bỏ. */
    static List<String> withinRoadmapRange(List<String> dates, RoadmapRecord roadmap) {
        if (dates == null || dates.isEmpty() || roadmap.getStartDate() == null) return dates == null ? List.of() : dates;
        java.time.LocalDate start = roadmap.getStartDate();
        java.time.LocalDate end = start.plusDays(Math.max(1, roadmap.getDurationWeeks() == null ? 1 : roadmap.getDurationWeeks()) * 7L);
        return dates.stream().filter(date -> {
            try {
                java.time.LocalDate day = java.time.LocalDate.parse(date);
                return !day.isBefore(start) && day.isBefore(end);
            } catch (java.time.format.DateTimeParseException exception) {
                return false;
            }
        }).toList();
    }

    private RoadmapResponse toResponse(RoadmapRecord record) {
        // Liên kết hai chiều: lộ trình trước biết lộ trình kế tiếp đã được tạo hay chưa.
        Long nextRoadmapId = roadmapRepository.findFirstByPreviousRoadmapIdOrderByCreatedAtDesc(record.getId())
                .map(RoadmapRecord::getId).orElse(null);
        return new RoadmapResponse(record.getId(), record.getTitle(), record.getOverview(), record.getWeeklyPlan(),
                record.getSafetyNotes(), record.getFullText(), record.getSource(), record.getStatus(), record.getStartDate(),
                record.getDurationWeeks(), record.getVersionNumber(), record.getPreviousRoadmapId(),
                record.getChangeReason(), record.getPromptVersion(), record.getSchemaVersion(), record.getCreatedAt(),
                record.getNutritionPlan(), readJsonSafe(record.getNutritionDatesJson()), nextRoadmapId, record.getMergedFromDate());
    }

    private List<String> readJsonSafe(String value) {
        if (value == null || value.isBlank()) return List.of();
        try { return objectMapper.readValue(value, objectMapper.getTypeFactory().constructCollectionType(List.class, String.class)); }
        catch (JsonProcessingException exception) { return List.of(); }
    }

    private List<RoadmapDayDetail> readDetails(String json) {
        try { return objectMapper.readValue(json, objectMapper.getTypeFactory().constructCollectionType(List.class, RoadmapDayDetail.class)); }
        catch (JsonProcessingException exception) { return List.of(); }
    }

    private String buildFullText(String title, String overview, List<String> weeklyPlan, List<String> safetyNotes) {
        StringBuilder text = new StringBuilder("LỘ TRÌNH SỨC KHỎE: ").append(title).append("\n\nTỔNG QUAN\n").append(overview).append("\n\nKẾ HOẠCH THEO TUẦN\n");
        for (int i = 0; i < weeklyPlan.size(); i++) text.append("Tuần ").append(i + 1).append(": ").append(weeklyPlan.get(i)).append('\n');
        text.append("\nCẢNH BÁO AN TOÀN\n");
        safetyNotes.forEach(note -> text.append("- ").append(note).append('\n'));
        return text.toString().trim();
    }
}
