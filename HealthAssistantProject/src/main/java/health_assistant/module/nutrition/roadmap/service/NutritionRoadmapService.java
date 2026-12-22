package health_assistant.module.nutrition.roadmap.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.nutrition.dto.MealRecipe;
import health_assistant.module.nutrition.roadmap.dto.*;
import health_assistant.module.nutrition.roadmap.entity.*;
import health_assistant.module.nutrition.roadmap.repository.*;
import health_assistant.module.profile.entity.UserProfile;
import health_assistant.module.profile.repository.UserProfileRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Lộ trình dinh dưỡng: tạo từ RAG, lịch ăn theo ngày, chọn món theo bữa, hoàn thành/bỏ qua,
 * kết thúc sớm và đánh giá AI cuối kỳ (BA-Nutrition-Roadmap.md).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class NutritionRoadmapService {
    static final List<String> MEAL_TYPES = List.of("BREAKFAST", "LUNCH", "DINNER");
    private static final int MAX_DAYS = 365;

    private final NutritionRoadmapRepository roadmapRepository;
    private final NutritionRoadmapDocumentRepository documentLinkRepository;
    private final NutritionRoadmapBaselineRepository baselineRepository;
    private final NutritionRoadmapEndlineRepository endlineRepository;
    private final NutritionRoadmapDayRepository dayRepository;
    private final NutritionRoadmapMealRepository mealRepository;
    private final NutritionMealOptionRepository optionRepository;
    private final NutritionRoadmapEvaluationRepository evaluationRepository;
    private final UserProfileRepository profileRepository;
    private final NutritionKnowledgeLookupService knowledgeLookup;
    private final NutritionRoadmapAiService aiService;
    private final NutritionRoadmapPhotoStorage photoStorage;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactionTemplate;

    /** Bản xem trước vừa sinh, giữ ngắn hạn để bước lưu nháp không phải gọi lại AI (1-2 phút). */
    private record CachedPreview(String fingerprint, NutritionRoadmapPreviewResponse preview, java.time.Instant at) {}
    private static final Map<Long, CachedPreview> RECENT_PREVIEWS = new java.util.concurrent.ConcurrentHashMap<>();
    private static final java.time.Duration PREVIEW_TTL = java.time.Duration.ofMinutes(10);

    // ---------------------------------------------------------------- Hồ sơ & tài liệu

    @Transactional(readOnly = true)
    public NutritionProfileCheckResponse profileCheck(Long userId) {
        UserProfile profile = profileRepository.findByUserId(userId).orElse(null);
        List<NutritionProfileCheckResponse.MissingField> missing = new ArrayList<>();
        List<String> notes = new ArrayList<>();
        if (profile == null) {
            missing.add(new NutritionProfileCheckResponse.MissingField("profile", "Hồ sơ sức khỏe",
                    "Tạo hồ sơ sức khỏe trước khi lập lộ trình dinh dưỡng."));
            return NutritionProfileCheckResponse.of(null, null, null, missing, notes);
        }
        if (profile.getAge() == null) {
            missing.add(new NutritionProfileCheckResponse.MissingField("age", "Tuổi",
                    "Cần tuổi để ước lượng nhu cầu năng lượng."));
        }
        if (profile.getHeightCm() == null) {
            missing.add(new NutritionProfileCheckResponse.MissingField("heightCm", "Chiều cao",
                    "Cần chiều cao để đánh giá thể trạng."));
        }
        if (profile.getWeightKg() == null) {
            notes.add("Hồ sơ chưa có cân nặng; bạn sẽ nhập cân nặng khi kích hoạt lộ trình.");
        }
        // BR: chưa có Nutrition Profile (mục tiêu dinh dưỡng) thì không cho tạo Meal Plan.
        if (profile.getNutritionGoal() == null || profile.getNutritionGoal().isBlank()) {
            missing.add(new NutritionProfileCheckResponse.MissingField("nutritionGoal", "Mục tiêu dinh dưỡng",
                    "Chọn mục tiêu dinh dưỡng (giảm cân, tăng cơ, duy trì...) trong Hồ sơ dinh dưỡng."));
        }
        if (profile.getTargetWeightKg() == null) {
            notes.add("Chưa có cân nặng mục tiêu; AI sẽ dựa vào cân nặng hiện tại và mục tiêu dinh dưỡng.");
        }
        if (profile.getAllergies() == null || profile.getAllergies().isBlank()) {
            notes.add("Bạn chưa khai báo dị ứng. Hãy kiểm tra kỹ nguyên liệu trong từng món.");
        }
        if (!profile.isConsent()) {
            missing.add(new NutritionProfileCheckResponse.MissingField("consent", "Đồng ý xử lý dữ liệu",
                    "Cần đồng ý sử dụng dữ liệu hồ sơ và ảnh cho phân tích dinh dưỡng."));
        }
        return NutritionProfileCheckResponse.of(profile.getId(), profile.getWeightKg(), profile.getDiseaseCodes(), missing, notes);
    }

    @Transactional(readOnly = true)
    public List<NutritionKnowledgeDocumentResponse> knowledgeDocuments() {
        return knowledgeLookup.publishedNutritionDocuments().stream().map(NutritionKnowledgeDocumentResponse::from).toList();
    }

    // ---------------------------------------------------------------- Tạo & xem trước

    /**
     * Gọi AI có thể mất 1-2 phút nên KHÔNG giữ transaction trong lúc gọi (không cần dữ liệu để rollback),
     * bản xem trước trả thẳng về client và không lưu DB.
     */
    public NutritionRoadmapPreviewResponse preview(Long userId, NutritionRoadmapPreviewRequest request) {
        validatePreviewRequest(request);
        UserProfile profile = profileRepository.findByUserId(userId).orElse(null);
        // Không còn để người dùng chọn tài liệu: dùng tất cả tài liệu Dinh dưỡng đã duyệt, ưu tiên tài liệu theo bệnh trong hồ sơ.
        List<KnowledgeDocument> documents = knowledgeLookup.documentsForUser(profile == null ? null : profile.getDiseaseCodes());
        String goal = firstNonBlank(request.goal(), profile == null ? null : profile.getNutritionGoal());
        String allergyContext = profile == null ? "" : String.join("; ", java.util.stream.Stream.of(
                profile.getAllergies(), profile.getRestrictions(), profile.getDietaryRestrictions())
                .filter(value -> value != null && !value.isBlank()).map(String::trim).toList());
        String profileContext = profileContext(profile);
        String query = String.join(" ", goal == null ? "" : goal, "thực đơn bữa ăn dinh dưỡng",
                request.preferences() == null ? "" : request.preferences());
        NutritionKnowledgeLookupService.RagContext rag = knowledgeLookup.buildContext(documents, query);
        int durationDays = request.durationDays() == null ? (isOneDay(request.type()) ? 1 : 7) : request.durationDays();
        LocalDate startDate = request.startDate() == null ? LocalDate.now() : request.startDate();
        List<String> titles = documents.stream().map(KnowledgeDocument::getTitle).toList();
        NutritionRoadmapPreviewRequest.MealTimes mealTimes = normalizeMealTimes(request.mealTimes());
        NutritionRoadmapAiService.GeneratedPlan plan = aiService.generate(new NutritionRoadmapAiService.Request(
                userId, request.name(), goal, normalizeType(request.type()), startDate, durationDays,
                profileContext, allergyContext, request.preferences(), request.weeklyNote(), request.budgetNote(),
                request.avoidNote(), mealTimesLine(mealTimes), rag.text(), titles,
                profile == null ? null : profile.getDiseaseCodes()));

        List<NutritionRoadmapPreviewResponse.SourceReference> sources = documents.stream()
                .map(document -> new NutritionRoadmapPreviewResponse.SourceReference(document.getId(), document.getTitle(),
                        document.getSourceOrganization(), document.getSourceUrl())).toList();
        List<NutritionRoadmapPreviewResponse.DayPreview> days = plan.days().stream()
                .map(day -> new NutritionRoadmapPreviewResponse.DayPreview(dayIndex(startDate, day.date()), day.date(), day.focus(),
                        day.meals().stream().map(meal -> new NutritionRoadmapPreviewResponse.MealPreview(meal.mealType(),
                                meal.options().stream().map(option -> new NutritionRoadmapPreviewResponse.OptionPreview(option.name(),
                                        option.description(), option.recipe(), option.caloriesKcal(),
                                        option.proteinG(), option.carbohydratesG(), option.fatG(), option.sourceTitle())).toList()))
                                .toList(), day.weeklyFocus()))
                .toList();
        return new NutritionRoadmapPreviewResponse(plan.name(), normalizeType(request.type()), goal, startDate,
                startDate.plusDays(durationDays - 1L), durationDays, plan.overview(), plan.focusPoints(), sources,
                days, plan.limitationNote(), plan.source());
    }

    /** Lưu bản xem trước vừa sinh để bước tạo nháp dùng lại thay vì gọi AI lần nữa. */
    public NutritionRoadmapPreviewResponse previewAndRemember(Long userId, NutritionRoadmapPreviewRequest request) {
        NutritionRoadmapPreviewResponse preview = preview(userId, request);
        RECENT_PREVIEWS.values().removeIf(item -> item.at().plus(PREVIEW_TTL).isBefore(java.time.Instant.now()));
        RECENT_PREVIEWS.put(userId, new CachedPreview(previewFingerprint(request), preview, java.time.Instant.now()));
        return preview;
    }

    /** Bản xem trước còn hạn đúng với đầu vào hiện tại, nếu không thì null. */
    private NutritionRoadmapPreviewResponse reusePreview(Long userId, NutritionRoadmapPreviewRequest request) {
        CachedPreview cached = RECENT_PREVIEWS.get(userId);
        if (cached == null || cached.at().plus(PREVIEW_TTL).isBefore(java.time.Instant.now())) return null;
        return cached.fingerprint().equals(previewFingerprint(request)) ? cached.preview() : null;
    }

    /** Dấu vân tay của yêu cầu xem trước: cùng đầu vào mới được dùng lại bản xem trước đã sinh. */
    private static String previewFingerprint(NutritionRoadmapPreviewRequest request) {
        return String.join("|", String.valueOf(request.type()),
                String.valueOf(request.startDate()), String.valueOf(request.durationDays()),
                String.valueOf(request.name()), String.valueOf(request.goal()),
                String.valueOf(request.preferences()), String.valueOf(request.weeklyNote()),
                String.valueOf(request.budgetNote()), String.valueOf(request.avoidNote()),
                String.valueOf(request.mealTimes()));
    }

    /** Tạo lộ trình DRAFT (nếu body == null thì tạo lại từ đúng dữ liệu của lần xem trước). */
    public NutritionRoadmapDetailResponse create(Long userId, NutritionRoadmapCreateRequest request) {
        if (request == null) throw new IllegalArgumentException("Thiếu phương án lộ trình để tạo.");
        NutritionRoadmapPreviewRequest previewRequest = request.plan();
        if (previewRequest == null) throw new IllegalArgumentException("Thiếu phương án lộ trình để tạo.");
        // Dùng lại bản xem trước vừa sinh (cùng đầu vào, còn hạn) để lưu nháp ngay; nếu không có thì sinh lại.
        NutritionRoadmapPreviewResponse preview = reusePreview(userId, previewRequest);
        if (preview == null) preview = preview(userId, previewRequest);
        UserProfile profile = profileRepository.findByUserId(userId).orElse(null);
        List<KnowledgeDocument> documents = knowledgeLookup.documentsForUser(profile == null ? null : profile.getDiseaseCodes());
        NutritionKnowledgeLookupService.RagContext rag = knowledgeLookup.buildContext(documents,
                String.join(" ", preview.goal() == null ? "" : preview.goal(), "thực đơn bữa ăn"));

        NutritionRoadmapPreviewResponse resolvedPreview = preview;
        Long roadmapId = transactionTemplate.execute(status -> persistDraft(userId, previewRequest, resolvedPreview, documents, rag, profile));
        return detail(userId, roadmapId);
    }

    private Long persistDraft(Long userId, NutritionRoadmapPreviewRequest request,
                              NutritionRoadmapPreviewResponse preview, List<KnowledgeDocument> documents,
                              NutritionKnowledgeLookupService.RagContext rag, UserProfile profile) {
        long activeCount = roadmapRepository.countByUserIdAndStatus(userId, "ACTIVE");
        if (activeCount > 0) {
            // EX-018: phiên bản đầu chỉ cho một lộ trình ACTIVE; lộ trình mới vẫn tạo được ở dạng nháp.
            log.info("User {} already has an ACTIVE nutrition roadmap; new roadmap is created as draft.", userId);
        }
        NutritionRoadmap roadmap = new NutritionRoadmap();
        roadmap.setUserId(userId);
        roadmap.setName(preview.name());
        roadmap.setType(preview.type());
        roadmap.setGoal(preview.goal());
        roadmap.setStartDate(preview.startDate());
        roadmap.setEndDate(preview.endDate());
        roadmap.setStatus("DRAFT");
        roadmap.setSource(preview.modelVersion());
        roadmap.setPromptVersion(aiService.promptVersion());
        roadmap.setProfileSnapshot(profileSnapshot(profile));
        roadmap.setGenerationContext(rag.text());
        roadmap.setCreatedAt(LocalDateTime.now());
        roadmap.setUpdatedAt(LocalDateTime.now());
        NutritionRoadmap saved = roadmapRepository.save(roadmap);
        for (KnowledgeDocument document : documents) {
            NutritionRoadmapDocument link = new NutritionRoadmapDocument();
            link.setRoadmapId(saved.getId());
            link.setDocumentId(document.getId());
            link.setDocumentTitle(document.getTitle());
            List<Integer> refs = rag.chunkReferences().get(document.getId());
            link.setChunkReferences(refs == null || refs.isEmpty() ? null : refs.stream().map(String::valueOf).collect(Collectors.joining(",")));
            documentLinkRepository.save(link);
        }

        for (NutritionRoadmapPreviewResponse.DayPreview dayPreview : preview.days()) {
            NutritionRoadmapDay day = new NutritionRoadmapDay();
            day.setRoadmapId(saved.getId());
            day.setDayIndex(dayPreview.dayIndex());
            day.setRoadmapDate(dayPreview.date());
            day.setStatus("UPCOMING");
            day.setFocus(dayPreview.focus());
            day.setWeeklyFocus(dayPreview.weeklyFocus());
            NutritionRoadmapDay savedDay = dayRepository.save(day);
            for (NutritionRoadmapPreviewResponse.MealPreview mealPreview : dayPreview.meals()) {
                NutritionRoadmapMeal meal = new NutritionRoadmapMeal();
                meal.setDayId(savedDay.getId());
                meal.setMealType(mealPreview.mealType());
                meal.setMealTime(mealTimeOf(normalizeMealTimes(request.mealTimes()), mealPreview.mealType()));
                meal.setStatus("PENDING");
                meal.setUpdatedAt(LocalDateTime.now());
                NutritionRoadmapMeal savedMeal = mealRepository.save(meal);
                int optionIndex = 0;
                for (NutritionRoadmapPreviewResponse.OptionPreview option : mealPreview.options()) {
                    NutritionMealOption entity = new NutritionMealOption();
                    entity.setMealId(savedMeal.getId());
                    entity.setOptionIndex(optionIndex++);
                    entity.setName(option.name());
                    entity.setDescription(option.description());
                    entity.setRecipeJson(writeRecipe(option.recipe()));
                    entity.setCaloriesKcal(decimal(option.caloriesKcal()));
                    entity.setProteinG(decimal(option.proteinG()));
                    entity.setCarbohydratesG(decimal(option.carbohydratesG()));
                    entity.setFatG(decimal(option.fatG()));
                    entity.setSourceTitle(option.sourceTitle());
                    entity.setCreatedAt(LocalDateTime.now());
                    optionRepository.save(entity);
                }
            }
        }
        return saved.getId();
    }

    // ---------------------------------------------------------------- Kích hoạt & baseline

    @Transactional
    public NutritionRoadmapDetailResponse activate(Long userId, Long roadmapId, BigDecimal weightKg,
                                                   MultipartFile photo, String note) {
        NutritionRoadmap roadmap = ownedForUpdate(userId, roadmapId);
        if ("ACTIVE".equals(roadmap.getStatus())) throw new IllegalArgumentException("Lộ trình đã được kích hoạt.");
        if (!Set.of("DRAFT", "PAUSED").contains(roadmap.getStatus())) {
            throw new IllegalArgumentException("Chỉ kích hoạt được lộ trình ở trạng thái nháp hoặc tạm dừng.");
        }
        // Lộ trình tạm dừng đã có baseline: chỉ bật lại, không tạo baseline mới.
        boolean resuming = "PAUSED".equals(roadmap.getStatus());
        if (!resuming) {
            UserProfile profile = profileRepository.findByUserId(userId).orElse(null);
            // Cân nặng baseline lấy từ hồ sơ; client chỉ gửi khi hồ sơ chưa có.
            BigDecimal baselineWeight = weightKg != null ? weightKg : profile == null || profile.getWeightKg() == null
                    ? null : BigDecimal.valueOf(profile.getWeightKg());
            if (baselineWeight == null) throw new IllegalArgumentException("Hồ sơ chưa có cân nặng, hãy cập nhật Hồ sơ dinh dưỡng trước.");
            if (baselineWeight.compareTo(BigDecimal.valueOf(10)) < 0 || baselineWeight.compareTo(BigDecimal.valueOf(400)) > 0) {
                throw new IllegalArgumentException("Cân nặng phải trong khoảng 10-400 kg.");
            }
            if (baselineRepository.findByRoadmapId(roadmapId).isPresent()) {
                throw new IllegalStateException("Baseline đã tồn tại và không được ghi đè âm thầm.");
            }
            String photoKey = null;
            String photoFilename = null;
            String photoMime = null;
            if (photo != null && !photo.isEmpty()) {
                NutritionRoadmapPhotoStorage.StoredPhoto stored = photoStorage.save(userId, roadmapId, "baseline", photo);
                photoKey = stored.storageKey();
                photoFilename = stored.filename();
                photoMime = stored.contentType();
            }
            NutritionRoadmapBaseline baseline = new NutritionRoadmapBaseline();
            baseline.setRoadmapId(roadmapId);
            baseline.setWeightKg(baselineWeight);
            baseline.setPhotoStorageKey(photoKey == null ? "PROFILE" : photoKey);
            baseline.setPhotoFilename(photoFilename);
            baseline.setPhotoMime(photoMime);
            baseline.setNote(note);
            baseline.setRecordedAt(LocalDateTime.now());
            baselineRepository.save(baseline);
        }

        // Một lộ trình ACTIVE tại một thời điểm: lộ trình cũ chỉ bị tạm dừng (giữ nguyên tiến độ, bật lại được).
        roadmapRepository.findAllByUserIdAndStatus(userId, "ACTIVE").stream()
                .filter(other -> !other.getId().equals(roadmapId))
                .forEach(other -> {
                    other.setStatus("PAUSED");
                    other.setEndReason(null);
                    other.setUpdatedAt(LocalDateTime.now());
                    roadmapRepository.save(other);
                });
        roadmap.setStatus("ACTIVE");
        roadmap.setActivatedAt(LocalDateTime.now());
        roadmap.setUpdatedAt(LocalDateTime.now());
        roadmapRepository.save(roadmap);
        return detail(userId, roadmapId);
    }

    // ---------------------------------------------------------------- Danh sách & chi tiết

    @Transactional(readOnly = true)
    public List<NutritionRoadmapSummaryResponse> list(Long userId) {
        return roadmapRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream().map(this::summary).toList();
    }

    @Transactional(readOnly = true)
    public NutritionRoadmapDetailResponse detail(Long userId, Long roadmapId) {
        NutritionRoadmap roadmap = owned(userId, roadmapId);
        List<NutritionRoadmapMeal> meals = allMeals(roadmapId);
        int completed = (int) meals.stream().filter(meal -> "COMPLETED".equals(meal.getStatus())).count();
        int skipped = (int) meals.stream().filter(meal -> "SKIPPED".equals(meal.getStatus())).count();
        int total = meals.size();
        var baseline = baselineRepository.findByRoadmapId(roadmapId);
        var endline = endlineRepository.findByRoadmapId(roadmapId);
        boolean hasEvaluation = evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(roadmapId).isPresent();
        return new NutritionRoadmapDetailResponse(roadmap.getId(), roadmap.getName(), roadmap.getType(), roadmap.getStatus(),
                roadmap.getGoal(), roadmap.getStartDate(), roadmap.getEndDate(),
                (int) (ChronoUnit.DAYS.between(roadmap.getStartDate(), roadmap.getEndDate()) + 1), null, roadmap.getEndReason(),
                roadmap.getCreatedAt() == null ? null : roadmap.getCreatedAt().toString(),
                roadmap.getActivatedAt() == null ? null : roadmap.getActivatedAt().toString(),
                roadmap.getEndedAt() == null ? null : roadmap.getEndedAt().toString(),
                baseline.map(item -> new NutritionRoadmapDetailResponse.BaselineView(item.getId(), item.getWeightKg(),
                        photoUrl(roadmapId, "baseline", item.getPhotoStorageKey()), item.getNote(), item.getRecordedAt().toString())).orElse(null),
                endline.map(item -> new NutritionRoadmapDetailResponse.EndlineView(item.getId(), item.getWeightKg(),
                        photoUrl(roadmapId, "endline", item.getPhotoStorageKey()), item.getNote(), item.getRecordedAt().toString())).orElse(null),
                documentLinkRepository.findAllByRoadmapIdOrderByIdAsc(roadmapId).stream()
                        .map(link -> new NutritionRoadmapDetailResponse.SourceReference(link.getDocumentId(), link.getDocumentTitle())).toList(),
                completed, skipped, total, percent(completed, total), hasEvaluation);
    }

    // ---------------------------------------------------------------- Lịch & ngày

    @Transactional(readOnly = true)
    public NutritionRoadmapCalendarResponse calendar(Long userId, Long roadmapId, Integer month, Integer year) {
        NutritionRoadmap roadmap = owned(userId, roadmapId);
        List<NutritionRoadmapDay> days = dayRepository.findAllByRoadmapIdOrderByDayIndexAsc(roadmapId);
        Map<Long, List<NutritionRoadmapMeal>> mealsByDay = mealsByDay(days);
        List<NutritionRoadmapCalendarResponse.DayCell> cells = new ArrayList<>();
        int completedDays = 0;
        for (NutritionRoadmapDay day : days) {
            if (month != null && year != null && (day.getRoadmapDate().getMonthValue() != month || day.getRoadmapDate().getYear() != year)) continue;
            List<NutritionRoadmapMeal> meals = mealsByDay.getOrDefault(day.getId(), List.of());
            int completed = (int) meals.stream().filter(meal -> "COMPLETED".equals(meal.getStatus())).count();
            String dayStatus = computeDayStatus(day, meals);
            if ("COMPLETED".equals(dayStatus)) completedDays++;
            List<String> labels = meals.stream().map(meal -> shortMealLabel(meal.getMealType()) + ": "
                    + selectedName(meal).orElse("Chưa chọn")).toList();
            cells.add(new NutritionRoadmapCalendarResponse.DayCell(day.getRoadmapDate(), day.getDayIndex(), dayStatus,
                    completed + "/" + meals.size() + " bữa", completed, meals.size(), labels));
        }
        LocalDate start = roadmap.getStartDate();
        return new NutritionRoadmapCalendarResponse(roadmapId, roadmap.getName(), roadmap.getStatus(),
                month == null ? start.getMonthValue() : month, year == null ? start.getYear() : year,
                cells, completedDays, days.size());
    }

    @Transactional
    public NutritionRoadmapDayResponse day(Long userId, Long roadmapId, LocalDate date) {
        NutritionRoadmap roadmap = owned(userId, roadmapId);
        NutritionRoadmapDay day = dayRepository.findByRoadmapIdAndRoadmapDate(roadmapId, date)
                .orElseThrow(() -> new EntityNotFoundException("Ngày không nằm trong lộ trình này."));
        refreshDayStatus(day);
        List<NutritionRoadmapMeal> meals = mealRepository.findAllByDayIdOrderByMealTypeAsc(day.getId());
        Map<Long, List<NutritionMealOption>> options = optionRepository
                .findAllByMealIdIn(meals.stream().map(NutritionRoadmapMeal::getId).toList()).stream()
                .collect(Collectors.groupingBy(NutritionMealOption::getMealId));
        boolean editable = "ACTIVE".equals(roadmap.getStatus());
        List<NutritionRoadmapDayResponse.MealView> mealViews = meals.stream().map(meal -> {
            List<NutritionMealOption> mealOptions = options.getOrDefault(meal.getId(), List.of());
            String selectedName = mealOptions.stream().filter(option -> option.getId().equals(meal.getSelectedOptionId()))
                    .map(NutritionMealOption::getName).findFirst().orElse(null);
            return new NutritionRoadmapDayResponse.MealView(meal.getId(), meal.getMealType(), meal.getMealTime(), meal.getStatus(),
                    meal.getSelectedOptionId(), selectedName,
                    meal.getCompletedAt() == null ? null : meal.getCompletedAt().toString(), meal.getSkippedReason(),
                    mealOptions.stream().map(option -> {
                        // Lộ trình cũ lưu thiếu chỉ số: bù tại chỗ đọc để mọi màn hình luôn có calo/đạm/carb/béo.
                        BigDecimal[] macros = completeMacros(option, meal.getMealType());
                        return new NutritionRoadmapDayResponse.OptionView(option.getId(),
                                option.getOptionIndex(), option.getName(), option.getDescription(), readRecipe(option.getRecipeJson()),
                                macros[0], macros[1], macros[2], macros[3], option.getSourceTitle());
                    }).toList());
        }).toList();
        return new NutritionRoadmapDayResponse(day.getId(), roadmapId, roadmap.getStatus(), day.getDayIndex(), day.getRoadmapDate(),
                day.getStatus(), day.getFocus(), day.getWeeklyFocus(), editable, "SKIPPED".equals(day.getStatus()), orderMeals(mealViews));
    }

    // ---------------------------------------------------------------- Bữa ăn

    @Transactional
    public NutritionRoadmapDayResponse.MealView selectMeal(Long userId, Long mealId, Long optionId) {
        NutritionRoadmapMeal meal = ownedMealForUpdate(userId, mealId);
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        NutritionRoadmap roadmap = owned(userId, day.getRoadmapId());
        if (!Set.of("ACTIVE").contains(roadmap.getStatus())) throw new IllegalStateException("Chỉ chọn món trong lộ trình đang hoạt động.");
        if ("COMPLETED".equals(meal.getStatus())) throw new IllegalStateException("Bữa ăn đã hoàn thành, không thể đổi món.");
        NutritionMealOption option = optionRepository.findByIdAndMealId(optionId, mealId)
                .orElseThrow(() -> new EntityNotFoundException("Món không thuộc bữa ăn này."));
        meal.setSelectedOptionId(option.getId());
        meal.setStatus("SELECTED");
        meal.setSelectedAt(LocalDateTime.now());
        meal.setUpdatedAt(LocalDateTime.now());
        mealRepository.save(meal);
        return day(userId, roadmap.getId(), day.getRoadmapDate()).meals().stream()
                .filter(view -> view.id().equals(mealId)).findFirst()
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bữa ăn."));
    }

    @Transactional
    public NutritionRoadmapDayResponse completeMeal(Long userId, Long mealId) {
        NutritionRoadmapMeal meal = ownedMealForUpdate(userId, mealId);
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        NutritionRoadmap roadmap = owned(userId, day.getRoadmapId());
        if (!Set.of("ACTIVE").contains(roadmap.getStatus())) throw new IllegalStateException("Chỉ hoàn thành bữa của lộ trình đang hoạt động.");
        if (meal.getSelectedOptionId() == null) throw new IllegalArgumentException("Hãy chọn món trước khi hoàn thành bữa.");
        if ("COMPLETED".equals(meal.getStatus())) {
            // BR-NR-031: bấm lặp không ghi nhận trùng.
            return day(userId, roadmap.getId(), day.getRoadmapDate());
        }
        if ("SKIPPED".equals(meal.getStatus())) throw new IllegalStateException("Bữa đã bỏ qua, không thể hoàn thành.");
        meal.setStatus("COMPLETED");
        meal.setCompletedAt(LocalDateTime.now());
        meal.setUpdatedAt(LocalDateTime.now());
        mealRepository.save(meal);
        refreshDayStatus(day);
        return day(userId, roadmap.getId(), day.getRoadmapDate());
    }

    @Transactional
    public NutritionRoadmapDayResponse skipMeal(Long userId, Long mealId, String reason) {
        NutritionRoadmapMeal meal = ownedMealForUpdate(userId, mealId);
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        NutritionRoadmap roadmap = owned(userId, day.getRoadmapId());
        if (!Set.of("ACTIVE").contains(roadmap.getStatus())) throw new IllegalStateException("Chỉ bỏ qua bữa của lộ trình đang hoạt động.");
        if ("COMPLETED".equals(meal.getStatus())) throw new IllegalStateException("Bữa đã hoàn thành thì không bỏ qua được.");
        if ("SKIPPED".equals(meal.getStatus())) return day(userId, roadmap.getId(), day.getRoadmapDate());
        meal.setStatus("SKIPPED");
        meal.setSkippedReason(reason == null ? null : clip(reason, 300));
        meal.setUpdatedAt(LocalDateTime.now());
        mealRepository.save(meal);
        refreshDayStatus(day);
        return day(userId, roadmap.getId(), day.getRoadmapDate());
    }

    @Transactional
    public NutritionRoadmapDayResponse skipDay(Long userId, Long dayId, String reason) {
        NutritionRoadmapDay day = dayRepository.findById(dayId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày."));
        NutritionRoadmap roadmap = owned(userId, day.getRoadmapId());
        if (!Set.of("ACTIVE").contains(roadmap.getStatus())) throw new IllegalStateException("Chỉ bỏ qua ngày trong lộ trình đang hoạt động.");
        if (day.getRoadmapDate().isBefore(LocalDate.now())) {
            throw new IllegalStateException("Không thể bỏ qua ngày đã qua; chỉ bỏ qua hôm nay hoặc ngày sau.");
        }
        for (NutritionRoadmapMeal meal : mealRepository.findAllByDayIdOrderByMealTypeAsc(dayId)) {
            if ("COMPLETED".equals(meal.getStatus())) continue; // EX-012: không ghi đè bữa đã hoàn thành.
            if ("SKIPPED".equals(meal.getStatus())) continue;
            meal.setStatus("SKIPPED");
            meal.setSkippedReason(reason == null ? null : clip(reason, 300));
            meal.setUpdatedAt(LocalDateTime.now());
            mealRepository.save(meal);
        }
        day.setStatus("SKIPPED");
        dayRepository.save(day);
        return day(userId, roadmap.getId(), day.getRoadmapDate());
    }

    // ---------------------------------------------------------------- Kết thúc & đánh giá

    @Transactional
    public NutritionRoadmapDetailResponse endEarly(Long userId, Long roadmapId, String reason) {
        NutritionRoadmap roadmap = ownedForUpdate(userId, roadmapId);
        if (!"ACTIVE".equals(roadmap.getStatus())) throw new IllegalStateException("Chỉ kết thúc sớm lộ trình đang hoạt động.");
        roadmap.setStatus("ENDED_EARLY");
        roadmap.setEndReason(reason == null ? null : clip(reason, 500));
        roadmap.setEndedAt(LocalDateTime.now());
        roadmap.setUpdatedAt(LocalDateTime.now());
        roadmapRepository.save(roadmap);
        return detail(userId, roadmapId);
    }

    @Transactional
    public NutritionRoadmapDetailResponse submitEndline(Long userId, Long roadmapId, BigDecimal weightKg,
                                                        MultipartFile photo, String note) {
        NutritionRoadmap roadmap = ownedForUpdate(userId, roadmapId);
        if (!Set.of("ACTIVE", "ENDED_EARLY").contains(roadmap.getStatus())) {
            throw new IllegalStateException("Chỉ gửi dữ liệu cuối kỳ cho lộ trình đang chạy hoặc vừa kết thúc sớm.");
        }
        if (weightKg == null) throw new IllegalArgumentException("Cân nặng cuối kỳ là bắt buộc.");
        if (weightKg.compareTo(BigDecimal.valueOf(10)) < 0 || weightKg.compareTo(BigDecimal.valueOf(400)) > 0) {
            throw new IllegalArgumentException("Cân nặng phải trong khoảng 10-400 kg.");
        }
        if (photo == null || photo.isEmpty()) throw new IllegalArgumentException("Ảnh đối chiếu cuối kỳ là bắt buộc.");
        NutritionRoadmapPhotoStorage.StoredPhoto stored = photoStorage.save(userId, roadmapId, "endline", photo);
        NutritionRoadmapEndline endline = endlineRepository.findByRoadmapId(roadmapId).orElseGet(NutritionRoadmapEndline::new);
        String previousKey = endline.getPhotoStorageKey();
        endline.setRoadmapId(roadmapId);
        endline.setWeightKg(weightKg);
        endline.setPhotoStorageKey(stored.storageKey());
        endline.setPhotoFilename(stored.filename());
        endline.setPhotoMime(stored.contentType());
        endline.setNote(note);
        endline.setRecordedAt(LocalDateTime.now());
        endlineRepository.save(endline);
        if (previousKey != null && !previousKey.equals(stored.storageKey())) photoStorage.deleteQuietly(previousKey);
        if ("ACTIVE".equals(roadmap.getStatus()) && !LocalDate.now().isBefore(roadmap.getEndDate())) {
            roadmap.setStatus("COMPLETED");
            roadmap.setEndedAt(LocalDateTime.now());
            roadmap.setUpdatedAt(LocalDateTime.now());
            roadmapRepository.save(roadmap);
        }
        return detail(userId, roadmapId);
    }

    @Transactional
    public NutritionRoadmapEvaluationResponse evaluate(Long userId, Long roadmapId) {
        NutritionRoadmap roadmap = owned(userId, roadmapId);
        var baseline = baselineRepository.findByRoadmapId(roadmapId)
                .orElseThrow(() -> new IllegalStateException("Chưa có dữ liệu baseline để đánh giá."));
        var endline = endlineRepository.findByRoadmapId(roadmapId)
                .orElseThrow(() -> new IllegalStateException("Chưa có dữ liệu cuối kỳ. Nhập cân nặng và ảnh cuối kỳ trước khi đánh giá."));
        List<NutritionRoadmapMeal> meals = allMeals(roadmapId);
        int completed = (int) meals.stream().filter(meal -> "COMPLETED".equals(meal.getStatus())).count();
        int skipped = (int) meals.stream().filter(meal -> "SKIPPED".equals(meal.getStatus())).count();
        int eligible = (int) meals.stream().filter(meal -> !"CANCELLED".equals(meal.getStatus())).count();
        // Bữa "bỏ lỡ": ngày đã qua mà bữa chưa hoàn thành (không phải người dùng chủ động bỏ qua).
        int missed = missedMeals(roadmapId, meals);
        double weightChange = endline.getWeightKg().subtract(baseline.getWeightKg()).doubleValue();
        double completionRate = eligible == 0 ? 0 : Math.round(completed * 10000.0 / eligible) / 100.0;

        List<String> limitations = new ArrayList<>();
        limitations.add("Đánh giá chỉ dựa trên dữ liệu tự khai báo và lịch sử bữa ăn; không phải chẩn đoán y khoa.");
        limitations.add("Không thể kết luận toàn bộ thay đổi cân nặng là do lộ trình gây ra (ảnh hưởng cả chế độ ăn ngoài, vận động, giấc ngủ...).");
        limitations.add("Ảnh chỉ được mô tả khác biệt có thể quan sát; không suy ra tỷ lệ mỡ, khối lượng cơ hay tình trạng bệnh.");
        if (eligible == 0) limitations.add("Không có bữa nào thuộc phạm vi thực hiện nên không tính được mức độ tuân thủ.");

        // Thống kê theo ngày: bao nhiêu ngày miss, bao nhiêu bữa, để tổng kết toàn lộ trình.
        List<NutritionRoadmapDay> days = dayRepository.findAllByRoadmapIdOrderByDayIndexAsc(roadmapId);
        Map<Long, List<NutritionRoadmapMeal>> mealsByDay = mealsByDay(days);
        DayStats stats = dayStats(days, mealsByDay);

        List<String> strengths = new ArrayList<>();
        if (completed > 0) strengths.add("Đã hoàn thành " + completed + " bữa theo lộ trình.");
        if (completionRate >= 70) strengths.add("Mức độ tuân thủ khá tốt (" + completionRate + "%).");
        if (stats.completed() > 0) strengths.add("Hoàn thành " + stats.completed() + "/" + stats.total() + " ngày.");
        if (weightChange < 0 && isWeightLossGoal(roadmap.getGoal())) strengths.add("Cân nặng giảm " + Math.abs(weightChange) + " kg, cùng hướng với mục tiêu.");
        List<String> gaps = new ArrayList<>();
        if (skipped > 0) gaps.add(skipped + " bữa bị bỏ qua (chủ động).");
        if (missed > 0) gaps.add(missed + " bữa bỏ lỡ (ngày đã qua, chưa xử lý).");
        int pending = eligible - completed - skipped - missed;
        if (pending > 0) gaps.add(pending + " bữa chưa xử lý.");
        if (stats.missed() > 0) gaps.add(stats.missed() + " ngày bị bỏ lỡ (không ghi nhận bữa nào).");
        if (stats.skipped() > 0) gaps.add(stats.skipped() + " ngày chủ động bỏ qua.");
        if (completionRate < 50 && eligible > 0) gaps.add("Mức độ tuân thủ dưới 50%.");
        List<String> recommendations = new ArrayList<>();
        recommendations.add(weightChange == 0 ? "Tiếp tục theo dõi cân nặng định kỳ để có dữ liệu so sánh." :
                weightChange < 0 ? "Giữ nhịp ăn đều và bổ sung đủ đạm để duy trì." :
                        "Xem lại khẩu phần và số bữa thực tế nếu mục tiêu giảm cân.");
        if (completionRate < 60) recommendations.add("Chọn ít món hơn mỗi bữa hoặc chuẩn bị nguyên liệu trước để dễ hoàn thành.");
        if (stats.missed() > 0) recommendations.add("Xem lại các ngày bỏ lỡ để biết lý do (quên, bận, thiếu nguyên liệu) và điều chỉnh lịch cho vừa sức.");
        recommendations.add("Tham khảo bác sĩ hoặc chuyên gia dinh dưỡng nếu bạn có bệnh lý nền hoặc thay đổi cân nặng bất thường.");
        String summary = "Cân nặng thay đổi " + (weightChange > 0 ? "+" : "") + round1(weightChange) + " kg ("
                + baseline.getWeightKg() + " → " + endline.getWeightKg() + " kg); hoàn thành " + completed + "/" + eligible
                + " bữa (" + completionRate + "%) · " + stats.completed() + "/" + stats.total() + " ngày hoàn thành, "
                + stats.missed() + " ngày bỏ lỡ.";

        // Nhận định tổng hợp cho toàn bộ lộ trình: AI nếu cấu hình được, không thì dùng bản tóm tắt theo quy tắc.
        String aiAssessment = aiAssessment(roadmap, days, mealsByDay, stats, completed, skipped, missed, pending,
                eligible, completionRate, baseline.getWeightKg(), endline.getWeightKg(), weightChange, summary, gaps);
        // AI có thể không dùng được (chưa cấu hình / lỗi) → nhận định là tóm tắt theo quy tắc.
        boolean aiUsedForAssessment = !aiAssessment.equals(summary);
        String modelVersion = aiUsedForAssessment ? aiService.modelLabel() : "RULE_BASED_V1";

        NutritionRoadmapEvaluationResponse response = new NutritionRoadmapEvaluationResponse(roadmapId,
                weightChange > 0 ? "+" + round1(weightChange) + " kg" : round1(weightChange) + " kg", round1(weightChange),
                completionRate, completed, skipped, missed, eligible,
                stats.total(), stats.completed(), stats.skipped(), stats.missed(), stats.pending(),
                summary, strengths, gaps, limitations, recommendations, aiAssessment,
                modelVersion, LocalDateTime.now().toString());
        NutritionRoadmapEvaluation entity = new NutritionRoadmapEvaluation();
        entity.setRoadmapId(roadmapId);
        entity.setEvaluationJson(writeEvaluation(response));
        entity.setModelVersion(modelVersion);
        entity.setCreatedAt(LocalDateTime.now());
        evaluationRepository.save(entity);
        if ("ACTIVE".equals(roadmap.getStatus())) {
            roadmap.setStatus("COMPLETED");
            roadmap.setEndedAt(LocalDateTime.now());
            roadmap.setUpdatedAt(LocalDateTime.now());
            roadmapRepository.save(roadmap);
        }
        return response;
    }

    /** Nhận định cuối kỳ: gọi Gemini với số liệu đã thống kê; lỗi/không cấu hình thì tóm tắt theo quy tắc. */
    private String aiAssessment(NutritionRoadmap roadmap, List<NutritionRoadmapDay> days,
                                Map<Long, List<NutritionRoadmapMeal>> mealsByDay, DayStats stats, int completed,
                                int skipped, int missed, int pending, int eligible, double completionRate,
                                BigDecimal baselineKg, BigDecimal endlineKg, double weightChange, String summary,
                                List<String> gaps) {
        StringBuilder data = new StringBuilder();
        data.append("Lộ trình: ").append(roadmap.getName()).append('\n');
        data.append("Mục tiêu: ").append(roadmap.getGoal() == null ? "chưa rõ" : roadmap.getGoal()).append('\n');
        data.append("Thời gian: ").append(roadmap.getStartDate()).append(" → ").append(roadmap.getEndDate()).append('\n');
        data.append("Cân nặng: ").append(baselineKg).append(" kg → ").append(endlineKg).append(" kg (").append(round1(weightChange)).append(" kg)\n");
        data.append("Ngày: tổng ").append(stats.total()).append(", hoàn thành ").append(stats.completed())
                .append(", bỏ qua ").append(stats.skipped()).append(", bỏ lỡ ").append(stats.missed())
                .append(", chưa xử lý ").append(stats.pending()).append('\n');
        data.append("Bữa: hoàn thành ").append(completed).append('/').append(eligible).append(", bỏ qua ").append(skipped)
                .append(", bỏ lỡ ").append(missed).append(", chưa xử lý ").append(pending)
                .append(", tỷ lệ hoàn thành ").append(completionRate).append("%\n");
        if (!gaps.isEmpty()) data.append("Điểm cần cải thiện: ").append(String.join("; ", gaps)).append('\n');

        // Diễn biến theo tuần: biết giai đoạn nào duy trì tốt, từ đâu bắt đầu bỏ lỡ.
        data.append("Diễn biến theo tuần (tuần: hoàn thành / bỏ qua / bỏ lỡ / chưa xử lý):\n");
        Map<Integer, int[]> weeks = new java.util.TreeMap<>();
        for (NutritionRoadmapDay day : days) {
            // dayIndex tính từ ngày bắt đầu và bắt đầu bằng 0 (ChronoUnit.DAYS.between) → tuần = dayIndex / 7 + 1.
            int week = Math.max(0, day.getDayIndex()) / 7 + 1;
            int[] counters = weeks.computeIfAbsent(week, ignored -> new int[4]);
            switch (computeDayStatus(day, mealsByDay.getOrDefault(day.getId(), List.of()))) {
                case "COMPLETED", "PARTIALLY_COMPLETED" -> counters[0]++;
                case "SKIPPED" -> counters[1]++;
                case "MISSED" -> counters[2]++;
                default -> counters[3]++;
            }
        }
        weeks.forEach((week, counters) -> data.append("Tuần ").append(week).append(": ")
                .append(counters[0]).append(" / ").append(counters[1]).append(" / ")
                .append(counters[2]).append(" / ").append(counters[3]).append('\n'));

        // Lý do bỏ qua bữa do người dùng ghi lại (nếu có) để AI hiểu nguyên nhân.
        Map<String, Integer> skipReasons = new java.util.TreeMap<>();
        for (NutritionRoadmapMeal meal : mealsByDay.values().stream().flatMap(List::stream).toList()) {
            if ("SKIPPED".equals(meal.getStatus())) {
                String reason = meal.getSkippedReason() == null || meal.getSkippedReason().isBlank()
                        ? "không ghi lý do" : meal.getSkippedReason().trim();
                skipReasons.merge(reason, 1, Integer::sum);
            }
        }
        if (!skipReasons.isEmpty()) {
            data.append("Lý do bỏ qua bữa: ");
            data.append(skipReasons.entrySet().stream().map(entry -> entry.getKey() + " (" + entry.getValue() + ")")
                    .collect(java.util.stream.Collectors.joining("; ")));
            data.append('\n');
        }
        try {
            String prompt = """
                    Bạn là chuyên gia dinh dưỡng. Dựa CHỈ trên số liệu thống kê cuối kỳ dưới đây, hãy nhận định ngắn gọn bằng tiếng Việt (tối đa 180 từ):
                    - Mức độ tuân thủ và điều đáng khen.
                    - Bao nhiêu ngày/bữa bị bỏ lỡ, có thể do đâu và ảnh hưởng gì tới kết quả.
                    - Giai đoạn nào duy trì tốt, từ đâu bắt đầu bỏ lỡ (dựa trên diễn biến theo tuần).
                    - 2-3 gợi ý cụ thể cho lộ trình sau.
                    Không chẩn đoán bệnh, không kết luận thay đổi cân nặng hoàn toàn do lộ trình. Không bịa số liệu không có.
                    Số liệu:
                    %s
                    """.formatted(data);
            JsonNode output = objectMapper.readTree(aiService.assessCompletion(prompt));
            String text = output.path("assessment").asText("");
            if (!text.isBlank()) return text;
        } catch (Exception exception) {
            log.warn("Nutrition evaluation AI assessment fallback ({}: {})", exception.getClass().getSimpleName(), exception.getMessage());
        }
        return summary;
    }

    @Transactional(readOnly = true)
    public NutritionRoadmapEvaluationResponse evaluation(Long userId, Long roadmapId) {
        owned(userId, roadmapId);
        NutritionRoadmapEvaluation entity = evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(roadmapId)
                .orElseThrow(() -> new EntityNotFoundException("Chưa có báo cáo đánh giá cho lộ trình này."));
        return readEvaluation(entity.getEvaluationJson());
    }

    // ---------------------------------------------------------------- Lộ trình ăn hôm nay

    @Transactional
    public NutritionRoadmapDayResponse today(Long userId) {
        NutritionRoadmap roadmap = roadmapRepository.findFirstByUserIdAndStatusOrderByCreatedAtDesc(userId, "ACTIVE")
                .orElseThrow(() -> new EntityNotFoundException("Bạn chưa có lộ trình dinh dưỡng đang hoạt động."));
        LocalDate today = LocalDate.now();
        if (today.isBefore(roadmap.getStartDate()) || today.isAfter(roadmap.getEndDate())) {
            throw new IllegalArgumentException("Hôm nay không thuộc thời gian của lộ trình đang chạy. Mở lịch để xem các ngày khác.");
        }
        return day(userId, roadmap.getId(), today);
    }

    // ---------------------------------------------------------------- Ảnh riêng tư

    public NutritionRoadmapPhotoStorage.StoredFile photo(Long userId, Long roadmapId, String kind) {
        owned(userId, roadmapId);
        String key = "baseline".equals(kind)
                ? baselineRepository.findByRoadmapId(roadmapId).map(NutritionRoadmapBaseline::getPhotoStorageKey)
                .orElseThrow(() -> new EntityNotFoundException("Chưa có ảnh baseline."))
                : endlineRepository.findByRoadmapId(roadmapId).map(NutritionRoadmapEndline::getPhotoStorageKey)
                .orElseThrow(() -> new EntityNotFoundException("Chưa có ảnh cuối kỳ."));
        if (key == null || "PROFILE".equals(key)) throw new EntityNotFoundException("Chưa có ảnh baseline (dùng cân nặng từ hồ sơ).");
        return photoStorage.read(key);
    }

    // ---------------------------------------------------------------- Hỏi AI theo bữa / món

    @Transactional(readOnly = true)
    public NutritionAnswerResponse askMeal(Long userId, Long mealId, NutritionAskRequest request) {
        NutritionRoadmapMeal meal = mealRepository.findById(mealId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bữa ăn."));
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        owned(userId, day.getRoadmapId());
        List<NutritionMealOption> mealOptions = optionRepository.findAllByMealIdOrderByOptionIndexAsc(mealId);
        List<NutritionRoadmapAiService.GeneratedOption> options = mealOptions.stream().map(this::toAiOption).toList();
        NutritionRoadmapAiService.GeneratedOption selected = mealOptions.stream()
                .filter(option -> option.getId().equals(meal.getSelectedOptionId())).findFirst().map(this::toAiOption).orElse(null);
        String question = request == null || request.question() == null || request.question().isBlank()
                ? "Món đang chọn cần nguyên liệu gì và dinh dưỡng thế nào?" : request.question();
        return new NutritionAnswerResponse(aiService.askAboutMeal(question, dayContext(day, meal), options, selected,
                profileRepository.findByUserId(userId).orElse(null)));
    }

    @Transactional(readOnly = true)
    public NutritionAnswerResponse askOption(Long userId, Long optionId, NutritionAskRequest request) {
        NutritionMealOption option = optionRepository.findById(optionId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy món."));
        NutritionRoadmapMeal meal = mealRepository.findById(option.getMealId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bữa ăn."));
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        owned(userId, day.getRoadmapId());
        List<NutritionRoadmapAiService.GeneratedOption> options = optionRepository.findAllByMealIdOrderByOptionIndexAsc(meal.getId())
                .stream().map(this::toAiOption).toList();
        String question = request == null || request.question() == null || request.question().isBlank()
                ? "Món này cần nguyên liệu gì và dinh dưỡng thế nào?" : request.question();
        return new NutritionAnswerResponse(aiService.askAboutMeal(question, dayContext(day, meal), options, toAiOption(option),
                profileRepository.findByUserId(userId).orElse(null)));
    }

    /** Ngữ cảnh bữa đang hỏi: ngày thứ mấy, ngày nào, bữa nào, kèm trọng tâm của ngày để AI bám lộ trình. */
    private static String dayContext(NutritionRoadmapDay day, NutritionRoadmapMeal meal) {
        StringBuilder context = new StringBuilder("Ngày ").append(day.getDayIndex())
                .append(" (").append(day.getRoadmapDate()).append("), bữa ").append(meal.getMealType());
        if (meal.getMealTime() != null) context.append(" lúc ").append(meal.getMealTime());
        if (day.getFocus() != null && !day.getFocus().isBlank()) context.append(", trọng tâm ngày: ").append(day.getFocus());
        if (day.getWeeklyFocus() != null && !day.getWeeklyFocus().isBlank()) context.append(", ưu tiên tuần: ").append(day.getWeeklyFocus());
        return context.toString();
    }

    private NutritionRoadmapAiService.GeneratedOption toAiOption(NutritionMealOption option) {
        NutritionRoadmapDayResponse.MealRecipeView view = readRecipe(option.getRecipeJson());
        NutritionRoadmapPreviewResponse.MealRecipeView recipe = new NutritionRoadmapPreviewResponse.MealRecipeView(
                view.available(), view.dishName(), view.servings(), view.prepMinutes(), view.cookMinutes(),
                view.cookingMethod(), view.ingredients().stream().map(item ->
                        new NutritionRoadmapPreviewResponse.MealRecipeView.Ingredient(item.name(), item.amount(), item.note())).toList(),
                view.steps(), view.healthyTips(), view.aiGenerated());
        return new NutritionRoadmapAiService.GeneratedOption(option.getName(), option.getDescription(),
                recipe, option.getCaloriesKcal() == null ? null : option.getCaloriesKcal().doubleValue(),
                option.getProteinG() == null ? null : option.getProteinG().doubleValue(),
                option.getCarbohydratesG() == null ? null : option.getCarbohydratesG().doubleValue(),
                option.getFatG() == null ? null : option.getFatG().doubleValue(), option.getSourceTitle());
    }

    // ---------------------------------------------------------------- Helpers

    private void validatePreviewRequest(NutritionRoadmapPreviewRequest request) {
        if (request == null) throw new IllegalArgumentException("Thiếu dữ liệu tạo lộ trình.");
        if (!Set.of("ONE_DAY", "MULTI_DAY").contains(normalizeType(request.type()))) {
            throw new IllegalArgumentException("Loại lộ trình không hợp lệ.");
        }
        int duration = request.durationDays() == null ? (isOneDay(request.type()) ? 1 : 7) : request.durationDays();
        if (duration < 1 || duration > MAX_DAYS) {
            throw new IllegalArgumentException("Thời lượng phải từ 1 đến " + MAX_DAYS + " ngày.");
        }
    }

    private static boolean isOneDay(String type) { return "ONE_DAY".equalsIgnoreCase(type); }
    private static String normalizeType(String type) { return isOneDay(type) ? "ONE_DAY" : "MULTI_DAY"; }

    /** Giờ bữa mặc định khi người dùng không chọn. */
    private static final NutritionRoadmapPreviewRequest.MealTimes DEFAULT_MEAL_TIMES =
            new NutritionRoadmapPreviewRequest.MealTimes("07:00", "12:00", "18:30");

    /**
     * Giờ 3 bữa đã chuẩn hóa: ô trống/sai dạng HH:mm dùng mặc định, và phải tăng dần sáng < trưa < tối.
     */
    static NutritionRoadmapPreviewRequest.MealTimes normalizeMealTimes(NutritionRoadmapPreviewRequest.MealTimes times) {
        if (times == null) return DEFAULT_MEAL_TIMES;
        String breakfast = validTime(times.breakfast()) ? times.breakfast() : DEFAULT_MEAL_TIMES.breakfast();
        String lunch = validTime(times.lunch()) ? times.lunch() : DEFAULT_MEAL_TIMES.lunch();
        String dinner = validTime(times.dinner()) ? times.dinner() : DEFAULT_MEAL_TIMES.dinner();
        if (!(minutes(breakfast) < minutes(lunch) && minutes(lunch) < minutes(dinner))) {
            throw new IllegalArgumentException("Giờ bữa ăn chưa hợp lệ: cần đúng dạng HH:mm và sáng < trưa < tối.");
        }
        return new NutritionRoadmapPreviewRequest.MealTimes(breakfast, lunch, dinner);
    }

    private static boolean validTime(String value) {
        return value != null && value.matches("^([01]\\d|2[0-3]):[0-5]\\d$");
    }

    private static int minutes(String value) {
        String[] parts = value.split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }

    /** Giờ của một bữa theo loại bữa, để lưu kèm từng bữa trong nháp. */
    private static String mealTimeOf(NutritionRoadmapPreviewRequest.MealTimes times, String mealType) {
        return switch (mealType) {
            case "BREAKFAST" -> times.breakfast();
            case "LUNCH" -> times.lunch();
            case "DINNER" -> times.dinner();
            default -> null;
        };
    }

    /** Câu nhắc giờ ăn đưa vào prompt để AI sắp bữa và gợi ý đúng nhịp sinh hoạt. */
    private static String mealTimesLine(NutritionRoadmapPreviewRequest.MealTimes times) {
        return "Sáng " + times.breakfast() + ", trưa " + times.lunch() + ", tối " + times.dinner();
    }
    private static int dayIndex(LocalDate start, LocalDate date) { return (int) ChronoUnit.DAYS.between(start, date); }

    private NutritionRoadmap owned(Long userId, Long roadmapId) {
        return roadmapRepository.findByIdAndUserId(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình dinh dưỡng của tài khoản này."));
    }

    private NutritionRoadmap ownedForUpdate(Long userId, Long roadmapId) {
        return roadmapRepository.findByIdAndUserIdForUpdate(roadmapId, userId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy lộ trình dinh dưỡng của tài khoản này."));
    }

    private NutritionRoadmapMeal ownedMealForUpdate(Long userId, Long mealId) {
        NutritionRoadmapMeal meal = mealRepository.findByIdForUpdate(mealId)
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy bữa ăn."));
        NutritionRoadmapDay day = dayRepository.findById(meal.getDayId())
                .orElseThrow(() -> new EntityNotFoundException("Không tìm thấy ngày của bữa ăn."));
        owned(userId, day.getRoadmapId());
        return meal;
    }

    private List<NutritionRoadmapMeal> allMeals(Long roadmapId) {
        List<NutritionRoadmapDay> days = dayRepository.findAllByRoadmapIdOrderByDayIndexAsc(roadmapId);
        if (days.isEmpty()) return List.of();
        return mealRepository.findAllByDayIdIn(days.stream().map(NutritionRoadmapDay::getId).toList());
    }

    private Map<Long, List<NutritionRoadmapMeal>> mealsByDay(List<NutritionRoadmapDay> days) {
        if (days.isEmpty()) return Map.of();
        return mealRepository.findAllByDayIdIn(days.stream().map(NutritionRoadmapDay::getId).toList()).stream()
                .collect(Collectors.groupingBy(NutritionRoadmapMeal::getDayId));
    }

    private Optional<String> selectedName(NutritionRoadmapMeal meal) {
        if (meal.getSelectedOptionId() == null) return Optional.empty();
        return optionRepository.findById(meal.getSelectedOptionId()).map(NutritionMealOption::getName);
    }

    /**
     * Số bữa "bỏ lỡ": thuộc ngày đã qua mà chưa hoàn thành (kể cả bữa bị bỏ qua ở ngày đã qua).
     * Ngày hôm nay và ngày sau chưa xử lý thì không tính.
     */
    private int missedMeals(Long roadmapId, List<NutritionRoadmapMeal> meals) {
        Set<Long> pastDayIds = pastDayIds(roadmapId);
        if (pastDayIds.isEmpty()) return 0;
        return (int) meals.stream()
                .filter(meal -> pastDayIds.contains(meal.getDayId()))
                .filter(meal -> !"COMPLETED".equals(meal.getStatus()) && !"CANCELLED".equals(meal.getStatus()))
                .count();
    }

    private Set<Long> pastDayIds(Long roadmapId) {
        return dayRepository.findAllByRoadmapIdOrderByDayIndexAsc(roadmapId).stream()
                .filter(day -> day.getRoadmapDate().isBefore(LocalDate.now()))
                .map(NutritionRoadmapDay::getId)
                .collect(Collectors.toSet());
    }

    /** Thống kê theo ngày: hoàn thành, chủ động bỏ qua, bỏ lỡ (đã qua), chưa xử lý. */
    private record DayStats(int total, int completed, int skipped, int missed, int pending) {}

    private DayStats dayStats(List<NutritionRoadmapDay> days, Map<Long, List<NutritionRoadmapMeal>> mealsByDay) {
        int completed = 0, skipped = 0, missed = 0, pending = 0;
        for (NutritionRoadmapDay day : days) {
            String status = computeDayStatus(day, mealsByDay.getOrDefault(day.getId(), List.of()));
            switch (status) {
                case "COMPLETED", "PARTIALLY_COMPLETED" -> completed++;
                case "SKIPPED" -> skipped++;
                case "MISSED" -> missed++;
                default -> pending++;
            }
        }
        return new DayStats(days.size(), completed, skipped, missed, pending);
    }

    private void refreshDayStatus(NutritionRoadmapDay day) {
        List<NutritionRoadmapMeal> meals = mealRepository.findAllByDayIdOrderByMealTypeAsc(day.getId());
        String status = computeDayStatus(day, meals);
        if (!status.equals(day.getStatus())) {
            day.setStatus(status);
            dayRepository.save(day);
        }
    }

    /**
     * Trạng thái hiển thị của một ngày. Ngày đã qua mà chưa hoàn thành bữa nào là MISSED ("bỏ lỡ"),
     * không tự coi là người dùng chủ động bỏ qua (EX-013). Ngày chủ động bỏ qua/đã hoàn thành giữ nguyên.
     */
    private static String computeDayStatus(NutritionRoadmapDay day, List<NutritionRoadmapMeal> meals) {
        if ("SKIPPED".equals(day.getStatus()) || "COMPLETED".equals(day.getStatus())) return day.getStatus();
        long completed = meals.stream().filter(meal -> "COMPLETED".equals(meal.getStatus())).count();
        long pending = meals.stream().filter(meal -> Set.of("PENDING", "SELECTED").contains(meal.getStatus())).count();
        if (completed > 0 && pending == 0) return "COMPLETED";
        if (completed > 0) return "PARTIALLY_COMPLETED";
        if (day.getRoadmapDate().isBefore(LocalDate.now())) return "MISSED";
        if (pending == 0 && !meals.isEmpty()) return "SKIPPED";
        if (day.getRoadmapDate().isEqual(LocalDate.now())) return "IN_PROGRESS";
        return "UPCOMING";
    }

    private static String shortMealLabel(String mealType) {
        return switch (mealType) {
            case "BREAKFAST" -> "Sáng";
            case "LUNCH" -> "Trưa";
            default -> "Tối";
        };
    }

    private static List<NutritionRoadmapDayResponse.MealView> orderMeals(List<NutritionRoadmapDayResponse.MealView> meals) {
        List<NutritionRoadmapDayResponse.MealView> sorted = new ArrayList<>(meals);
        sorted.sort(Comparator.comparingInt(meal -> {
            int index = MEAL_TYPES.indexOf(meal.mealType());
            return index < 0 ? MEAL_TYPES.size() : index;
        }));
        return sorted;
    }

    private NutritionRoadmapSummaryResponse summary(NutritionRoadmap roadmap) {
        List<NutritionRoadmapMeal> meals = allMeals(roadmap.getId());
        int completed = (int) meals.stream().filter(meal -> "COMPLETED".equals(meal.getStatus())).count();
        BigDecimal baseline = baselineRepository.findByRoadmapId(roadmap.getId()).map(NutritionRoadmapBaseline::getWeightKg).orElse(null);
        BigDecimal endline = endlineRepository.findByRoadmapId(roadmap.getId()).map(NutritionRoadmapEndline::getWeightKg).orElse(null);
        return new NutritionRoadmapSummaryResponse(roadmap.getId(), roadmap.getName(), roadmap.getType(), roadmap.getStatus(),
                roadmap.getGoal(), roadmap.getStartDate(), roadmap.getEndDate(),
                (int) (ChronoUnit.DAYS.between(roadmap.getStartDate(), roadmap.getEndDate()) + 1),
                completed, meals.size(), percent(completed, meals.size()), baseline, endline,
                evaluationRepository.findFirstByRoadmapIdOrderByCreatedAtDesc(roadmap.getId()).isPresent(),
                roadmap.getCreatedAt() == null ? null : roadmap.getCreatedAt().toString().substring(0, 10));
    }

    private static int percent(int value, int total) { return total == 0 ? 0 : (int) Math.round(value * 100.0 / total); }

    private String photoUrl(Long roadmapId, String kind, String storageKey) {
        // Không public URL: app tải ảnh qua endpoint có kiểm tra quyền. Baseline từ hồ sơ thì không có ảnh.
        if (storageKey == null || "PROFILE".equals(storageKey)) return null;
        return "/api/v1/nutrition/roadmaps/" + roadmapId + "/" + kind + "-photo";
    }

    private static String profileContext(UserProfile profile) {
        if (profile == null) return "Chưa có hồ sơ sức khỏe.";
        List<String> parts = new ArrayList<>();
        parts.add("Tuổi: " + (profile.getAge() == null ? "chưa rõ" : profile.getAge()));
        parts.add("Giới tính: " + (profile.getGender() == null ? "chưa rõ" : profile.getGender()));
        parts.add("Chiều cao: " + (profile.getHeightCm() == null ? "chưa rõ" : profile.getHeightCm() + " cm"));
        parts.add("Cân nặng: " + (profile.getWeightKg() == null ? "chưa rõ" : profile.getWeightKg() + " kg"));
        parts.add("Mức vận động: " + firstNonBlank(profile.getActivityLevel(), "chưa rõ"));
        parts.add("Mục tiêu dinh dưỡng: " + firstNonBlank(profile.getNutritionGoal(), "chưa rõ"));
        parts.add("Cân nặng mục tiêu: " + (profile.getTargetWeightKg() == null ? "chưa rõ" : profile.getTargetWeightKg() + " kg"));
        if (profile.getFoodPreferences() != null && !profile.getFoodPreferences().isBlank()) parts.add("Sở thích ăn uống: " + profile.getFoodPreferences());
        if (profile.getDietaryRestrictions() != null && !profile.getDietaryRestrictions().isBlank()) parts.add("Chế độ ăn đặc biệt: " + profile.getDietaryRestrictions());
        if (profile.getDiseaseCodes() != null && !profile.getDiseaseCodes().isBlank()) parts.add("Bệnh lý đã khai: " + profile.getDiseaseCodes());
        if (profile.getAllergies() != null && !profile.getAllergies().isBlank()) parts.add("Dị ứng: " + profile.getAllergies());
        if (profile.getRestrictions() != null && !profile.getRestrictions().isBlank()) parts.add("Hạn chế ăn uống: " + profile.getRestrictions());
        return String.join("; ", parts);
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) if (value != null && !value.isBlank()) return value.trim();
        return null;
    }

    /** Mục tiêu giảm cân có thể lưu dạng mã (WEIGHT_LOSS) hoặc nhãn tiếng Việt (Giảm cân). */
    private static boolean isWeightLossGoal(String goal) {
        if (goal == null) return false;
        String normalized = goal.trim().toLowerCase();
        return normalized.equals("weight_loss") || normalized.equals("lose_weight") || normalized.equals("giảm cân");
    }

    private static String clip(String text, int max) {
        String normalized = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        return normalized.length() <= max ? normalized : normalized.substring(0, max - 1) + "…";
    }

    private static BigDecimal decimal(Double value) { return value == null ? null : BigDecimal.valueOf(value); }

    /** Bù chỉ số dinh dưỡng còn thiếu (lộ trình tạo trước khi AI trả đủ số liệu) để UI không hiện "Chưa có dinh dưỡng". */
    private static BigDecimal[] completeMacros(NutritionMealOption option, String mealType) {
        BigDecimal calories = option.getCaloriesKcal();
        BigDecimal protein = option.getProteinG();
        BigDecimal carbs = option.getCarbohydratesG();
        BigDecimal fat = option.getFatG();
        if (calories == null && protein == null && carbs == null && fat == null) {
            double[] base = switch (mealType == null ? "" : mealType) {
                case "BREAKFAST" -> new double[] { 380, 18, 52, 10 };
                case "DINNER" -> new double[] { 480, 28, 48, 16 };
                default -> new double[] { 560, 32, 62, 18 };
            };
            // Lệch nhẹ theo thứ tự món để 3 lựa chọn trong bữa không trùng y hệt nhau.
            double[] factor = { 1.0, 0.9, 1.08 };
            double ratio = factor[Math.floorMod(option.getOptionIndex(), factor.length)];
            return new BigDecimal[] { BigDecimal.valueOf(Math.round(base[0] * ratio)), BigDecimal.valueOf(Math.round(base[1] * ratio)),
                    BigDecimal.valueOf(Math.round(base[2] * ratio)), BigDecimal.valueOf(Math.round(base[3] * ratio)) };
        }
        if (calories == null) {
            double kcal = (protein == null ? 0 : protein.doubleValue() * 4) + (carbs == null ? 0 : carbs.doubleValue() * 4)
                    + (fat == null ? 0 : fat.doubleValue() * 9);
            calories = BigDecimal.valueOf(Math.round(kcal));
        }
        if (protein == null) protein = BigDecimal.valueOf(Math.round(calories.doubleValue() * 0.2 / 4));
        if (carbs == null) carbs = BigDecimal.valueOf(Math.round(calories.doubleValue() * 0.45 / 4));
        if (fat == null) fat = BigDecimal.valueOf(Math.round(calories.doubleValue() * 0.35 / 9));
        return new BigDecimal[] { calories, protein, carbs, fat };
    }

    private static double round1(double value) { return Math.round(value * 10.0) / 10.0; }

    private static String profileSnapshot(UserProfile profile) {
        if (profile == null) return null;
        return "{age=" + profile.getAge() + ", height=" + profile.getHeightCm()
                + ", weight=" + profile.getWeightKg() + ", allergies=" + profile.getAllergies()
                + ", diseases=" + profile.getDiseaseCodes() + "}";
    }

    // Recipe JSON áp dụng đúng định dạng MealRecipe mà app đang đọc cho gợi ý bữa ăn.
    private String writeRecipe(NutritionRoadmapPreviewResponse.MealRecipeView recipe) {
        MealRecipe value = new MealRecipe(recipe.available(), recipe.dishName(), recipe.servings(), recipe.prepMinutes(),
                recipe.cookMinutes(), recipe.cookingMethod(),
                recipe.ingredients().stream().map(item -> new MealRecipe.Ingredient(item.name(), item.amount(), item.note())).toList(),
                recipe.steps(), recipe.healthyTips(), recipe.aiGenerated());
        try { return objectMapper.writeValueAsString(value); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu công thức món ăn.", exception); }
    }

    private NutritionRoadmapDayResponse.MealRecipeView readRecipe(String json) {
        try {
            MealRecipe recipe = objectMapper.readValue(json, MealRecipe.class);
            List<NutritionRoadmapDayResponse.IngredientView> ingredients = recipe.ingredients() == null ? List.of()
                    : recipe.ingredients().stream().map(item -> new NutritionRoadmapDayResponse.IngredientView(item.name(), item.amount(), item.note())).toList();
            return new NutritionRoadmapDayResponse.MealRecipeView(recipe.available(), recipe.dishName(), recipe.servings(),
                    recipe.prepMinutes(), recipe.cookMinutes(), recipe.cookingMethod(),
                    ingredients,
                    recipe.steps() == null ? List.of() : recipe.steps(),
                    recipe.healthyTips() == null ? List.of() : recipe.healthyTips(), recipe.aiGenerated());
        } catch (JsonProcessingException exception) {
            return new NutritionRoadmapDayResponse.MealRecipeView(false, "", null, null, null, "", List.of(), List.of(), List.of(), false);
        }
    }

    private String writeEvaluation(NutritionRoadmapEvaluationResponse evaluation) {
        try { return objectMapper.writeValueAsString(evaluation); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Không thể lưu báo cáo đánh giá.", exception); }
    }

    private NutritionRoadmapEvaluationResponse readEvaluation(String json) {
        try { return objectMapper.readValue(json, NutritionRoadmapEvaluationResponse.class); }
        catch (JsonProcessingException exception) { throw new IllegalStateException("Báo cáo đánh giá bị hỏng.", exception); }
    }
}
