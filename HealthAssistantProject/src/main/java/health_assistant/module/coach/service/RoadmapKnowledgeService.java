package health_assistant.module.coach.service;

import health_assistant.module.coach.dto.GeminiRoadmapRequest;
import health_assistant.module.coach.dto.RoadmapReference;
import health_assistant.module.coach.dto.RoadmapSlotRequest;
import health_assistant.module.doctor.entity.Disease;
import health_assistant.module.doctor.repository.DiseaseRepository;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import health_assistant.module.knowledge.service.KnowledgeRetriever;
import health_assistant.module.workout.entity.ExerciseCatalog;
import health_assistant.module.workout.entity.SportCatalog;
import health_assistant.module.workout.repository.ExerciseCatalogRepository;
import health_assistant.module.workout.service.ExerciseSafety;
import health_assistant.module.workout.service.SportCatalogService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Lấy tri thức nội bộ (danh mục bệnh + tài liệu đã duyệt gắn với bệnh) để đưa vào prompt tạo lộ trình,
 * kèm danh sách nguồn tham khảo hiển thị cho bác sĩ và người dùng.
 */
@Service
@Slf4j
public class RoadmapKnowledgeService {
    static final int MAX_CONTEXT_BASE_CHARS = 4000;
    /** Ngân sách riêng cho tài liệu Dinh dưỡng/Tập luyện gắn bệnh – không bị tài liệu chung chiếm chỗ. */
    static final int DISEASE_CONTEXT_BUDGET = 6000;
    static final int MAX_CONTEXT_CHARS = DISEASE_CONTEXT_BUDGET + MAX_CONTEXT_BASE_CHARS;
    /** Tài liệu (tối đa MAX_CONTEXT_CHARS) + phần thư viện bài tập. */
    static final int MAX_PROMPT_CHARS = MAX_CONTEXT_CHARS + 1500;
    private static final int MAX_CHUNK_CHARS = 700;
    /** Độ dài tối đa một đoạn tài liệu bệnh trước khi cắt (đoạn đầu ngắn hơn để mọi tài liệu đều có mặt). */
    static final int DISEASE_CHUNK_CHARS = 900;
    private static final int MAX_DOCUMENTS = 4;
    private static final int CHUNKS_PER_DOCUMENT = 2;
    /** Tài liệu chung (không gắn bệnh) đưa vào ngữ cảnh – đủ chỗ cho cả tài liệu bộ môn lẫn tài liệu nền. */
    private static final int MAX_GENERAL_DOCUMENTS = 4;
    /** Số tài liệu đúng bộ môn lấy thêm cho mỗi bộ môn trong lịch (để chúng luôn có trong nguồn tham khảo). */
    private static final int MAX_SPORT_DOCUMENTS = 2;

    private final DiseaseRepository diseaseRepository;
    private final KnowledgeChunkRepository chunkRepository;
    private final KnowledgeRetriever retriever;
    private final ExerciseCatalogRepository exerciseRepository;
    private final health_assistant.module.workout.service.SportCatalogService sportCatalogService;
    /** Tìm tài liệu theo embedding; có thể thiếu trong unit test cũ → fallback lọc theo bộ môn. */
    private final health_assistant.module.knowledge.service.KnowledgeRagService ragService;
    private static final int MAX_LIBRARY_EXERCISES = 15;
    /** Ngân sách ký tự của khối tài liệu RAG cho lịch chi tiết (nhiều tài liệu cùng môn). */
    static final int DETAIL_CONTEXT_BUDGET = 9000;
    /** Độ dài tối đa một chunk trong khối tài liệu chi tiết trước khi cắt bớt. */
    static final int DETAIL_CHUNK_CHARS = 900;

    public RoadmapKnowledgeService(DiseaseRepository diseaseRepository, KnowledgeChunkRepository chunkRepository,
                                   KnowledgeRetriever retriever, ExerciseCatalogRepository exerciseRepository,
                                   health_assistant.module.workout.service.SportCatalogService sportCatalogService,
                                   @org.springframework.lang.Nullable
                                   health_assistant.module.knowledge.service.KnowledgeRagService ragService) {
        this.diseaseRepository = diseaseRepository;
        this.chunkRepository = chunkRepository;
        this.retriever = retriever;
        this.exerciseRepository = exerciseRepository;
        this.sportCatalogService = sportCatalogService;
        this.ragService = ragService;
    }

    public record RoadmapKnowledge(String context, List<RoadmapReference> references, List<String> uncoveredSports) {
        public static final RoadmapKnowledge EMPTY = new RoadmapKnowledge("", List.of(), List.of());
        public boolean hasInternal() { return context != null && !context.isBlank(); }
        /** Bộ môn chưa có tài liệu nội bộ phù hợp → cần bổ sung nguồn Internet. */
        public boolean needsWebSearch() { return uncoveredSports != null && !uncoveredSports.isEmpty(); }
    }

    /** Một chunk tài liệu RAG đã gom cho một bộ môn (kèm tài liệu và điểm tương đồng). */
    public record DetailMatch(String sportCode, Long documentId, String documentTitle, String content, double score) { }

    /** Khối tài liệu RAG theo bộ môn cho prompt lịch chi tiết + dữ liệu có cấu trúc để kiểm thử. */
    public record RoadmapDetailKnowledge(String context, Map<String, List<DetailMatch>> bySport) {
        public static final RoadmapDetailKnowledge EMPTY = new RoadmapDetailKnowledge("", Map.of());
        public boolean hasInternal() { return context != null && !context.isBlank(); }
    }

    /**
     * Gom TOÀN BỘ tài liệu liên quan cho từng bộ môn trong lịch (embedding similarity),
     * dùng cho prompt sinh lịch chi tiết. Lỗi kho tri thức không làm hỏng việc lập lịch.
     */
    @Transactional(readOnly = true)
    public RoadmapDetailKnowledge buildDetailContext(GeminiRoadmapRequest request) {
        if (request == null) return RoadmapDetailKnowledge.EMPTY;
        try {
            return doBuildDetailContext(request);
        } catch (RuntimeException exception) {
            log.warn("Không gom được tài liệu RAG cho lịch chi tiết ({})", exception.getClass().getSimpleName());
            return RoadmapDetailKnowledge.EMPTY;
        }
    }

    private RoadmapDetailKnowledge doBuildDetailContext(GeminiRoadmapRequest request) {
        Map<String, List<String>> topics = SportTopics.topicsOf(safeSports());
        List<RoadmapSlotRequest> schedule = request.schedule() == null ? List.of() : request.schedule();
        // Không có khung giờ thì không cần khối tài liệu cho prompt chi tiết.
        if (schedule.isEmpty()) return RoadmapDetailKnowledge.EMPTY;
        SportTopics.Scheduled scheduled = SportTopics.of(schedule, topics);
        // Bộ môn trong lịch + câu chữ của khung giờ đó làm câu hỏi tìm kiếm.
        Map<String, StringBuilder> queries = new LinkedHashMap<>();
        for (String sport : scheduled.sports()) queries.put(sport, new StringBuilder(SportTopics.labelOf(sport, safeSports())));
        if (queries.isEmpty()) queries.put("", new StringBuilder());
        for (RoadmapSlotRequest slot : schedule) {
            if (slot == null) continue;
            Set<String> found = SportTopics.sportsIn(SportTopics.normalize(SportTopics.sportName(slot.activity())), topics);
            String target = found.isEmpty() ? (scheduled.customPhrases().isEmpty() ? "" : String.join(" ", scheduled.customPhrases()))
                    : found.iterator().next();
            StringBuilder query = queries.computeIfAbsent(target, key -> new StringBuilder());
            query.append(' ').append(slot.activityType() == null ? "" : slot.activityType())
                    .append(' ').append(slot.activity() == null ? "" : slot.activity());
        }
        String goal = request.goal() == null ? "" : request.goal();
        String restrictions = request.restrictions() == null ? "" : request.restrictions();

        Map<String, List<DetailMatch>> bySport = new LinkedHashMap<>();
        for (Map.Entry<String, StringBuilder> entry : queries.entrySet()) {
            String sport = entry.getKey();
            String query = (entry.getValue() + " " + goal + " " + restrictions).trim();
            bySport.put(sport, matchesFor(sport, query));
        }
        return new RoadmapDetailKnowledge(detailContextText(bySport), bySport);
    }

    /**
     * Tài liệu Dinh dưỡng/Tập luyện gắn đúng bệnh của người dùng cho prompt lịch chi tiết (bước 8).
     * Đọc thẳng theo {@code disease_code} nên không phụ thuộc câu hỏi tìm kiếm của bộ môn.
     */
    @Transactional(readOnly = true)
    public String diseaseContext(List<String> diseaseCodes) {
        try {
            List<Disease> diseases = diseasesOf(diseaseCodes);
            if (diseases.isEmpty() || chunkRepository == null) return "";
            StringBuilder context = new StringBuilder();
            appendDiseaseDocuments(context, new StringBuilder(), new ArrayList<>(), diseases);
            return context.toString();
        } catch (RuntimeException exception) {
            log.warn("Không gom được tài liệu bệnh cho lịch chi tiết ({})", exception.getClass().getSimpleName());
            return "";
        }
    }

    /** Tài liệu của một bộ môn: ưu tiên embedding; lỗi/không có thì lọc theo sport_code. */
    private List<DetailMatch> matchesFor(String sport, String query) {
        if (ragService != null) {
            try {
                List<health_assistant.module.knowledge.service.KnowledgeRagService.Match> matches = ragService.search(sport, query);
                if (!matches.isEmpty()) {
                    return matches.stream()
                            .map(match -> new DetailMatch(sport, match.document().getId(), match.document().getTitle(),
                                    match.chunk().getContent(), match.score()))
                            .toList();
                }
            } catch (RuntimeException exception) {
                log.warn("Tìm tài liệu RAG cho bộ môn {} lỗi ({}) – lọc theo sport_code", sport, exception.getClass().getSimpleName());
            }
        }
        // Fallback: toàn bộ chunk đã duyệt thuộc đúng bộ môn (hoặc ALL).
        List<DetailMatch> result = new ArrayList<>();
        for (KnowledgeChunk chunk : chunkRepository.findAllApprovedWithDocument()) {
            KnowledgeDocument document = chunk.getDocument();
            if (document == null) continue;
            String code = document.getSportCode() == null ? "" : document.getSportCode().trim().toUpperCase(Locale.ROOT);
            boolean fits = sport.isBlank() || code.equals(sport) || SportCatalogService.ALL.equals(code) || code.isEmpty();
            if (fits) result.add(new DetailMatch(sport, document.getId(), document.getTitle(), chunk.getContent(), 0));
        }
        return List.copyOf(result);
    }

    /**
     * Ghép khối tài liệu RAG theo bộ môn trong ngân sách {@link #DETAIL_CONTEXT_BUDGET} ký tự.
     * Mỗi tài liệu luôn giữ ít nhất một đoạn (rút gọn nếu cần) – ngân sách chỉ cắt bớt nội dung, không bỏ tài liệu.
     */
    static String detailContextText(Map<String, List<DetailMatch>> bySport) {
        StringBuilder context = new StringBuilder();
        // Chia ngân sách cho từng tài liệu để MỌI tài liệu đều có mặt, dù chỉ một đoạn ngắn.
        int documents = countDocuments(bySport);
        int share = documents == 0 ? 300 : Math.max(80, Math.min(300, DETAIL_CONTEXT_BUDGET / documents - 120));
        // Lượt 1: mỗi tài liệu một đoạn ngắn để mọi tài liệu đều xuất hiện.
        for (Map.Entry<String, List<DetailMatch>> entry : bySport.entrySet()) {
            String label = SportTopics.labelOf(entry.getKey());
            Set<Long> seenDocuments = new LinkedHashSet<>();
            for (DetailMatch match : entry.getValue()) {
                if (!seenDocuments.add(match.documentId())) continue;
                appendDetail(context, header(entry.getKey(), label, match), clip(match.content(), share));
            }
        }
        // Lượt 2: các đoạn còn lại, dài hơn, cho tới khi hết ngân sách.
        for (Map.Entry<String, List<DetailMatch>> entry : bySport.entrySet()) {
            String label = SportTopics.labelOf(entry.getKey());
            Set<Long> seenDocuments = new LinkedHashSet<>();
            for (DetailMatch match : entry.getValue()) {
                if (seenDocuments.add(match.documentId())) continue;
                if (context.length() >= DETAIL_CONTEXT_BUDGET) break;
                appendDetail(context, header(entry.getKey(), label, match), clip(match.content(), DETAIL_CHUNK_CHARS));
            }
        }
        String text = context.toString().trim();
        return text.length() > DETAIL_CONTEXT_BUDGET ? text.substring(0, DETAIL_CONTEXT_BUDGET) : text;
    }

    private static int countDocuments(Map<String, List<DetailMatch>> bySport) {
        Set<Long> ids = new LinkedHashSet<>();
        bySport.values().forEach(matches -> matches.forEach(match -> ids.add(match.documentId())));
        return ids.size();
    }

    private static String header(String sportCode, String label, DetailMatch match) {
        String score = match.score() > 0 ? String.format(Locale.ROOT, " – điểm %.2f", match.score()) : "";
        return "[RAG – " + (label.isBlank() ? "mọi bộ môn" : label) + " – sport_code " + (sportCode.isBlank() ? "chung" : sportCode)
                + "] " + match.documentTitle() + score + ": ";
    }

    private static void appendDetail(StringBuilder context, String header, String content) {
        if (context.length() >= DETAIL_CONTEXT_BUDGET) return;
        int remaining = DETAIL_CONTEXT_BUDGET - context.length() - header.length();
        if (remaining <= 40) return;
        if (!context.isEmpty()) context.append('\n');
        context.append(header).append(content.length() > remaining ? content.substring(0, remaining) : content);
    }

    @Transactional(readOnly = true)
    public RoadmapKnowledge build(List<String> diseaseCodes, String goal, List<RoadmapSlotRequest> schedule) {
        try {
            return doBuild(diseaseCodes == null ? List.of() : diseaseCodes, goal == null ? "" : goal, schedule == null ? List.of() : schedule);
        } catch (RuntimeException exception) {
            // Kho tri thức lỗi không được làm hỏng việc tạo lộ trình: AI vẫn chạy, chỉ là không có tài liệu nội bộ.
            log.warn("Không lấy được tài liệu nội bộ cho lộ trình ({})", exception.getClass().getSimpleName());
            return RoadmapKnowledge.EMPTY;
        }
    }

    private RoadmapKnowledge doBuild(List<String> diseaseCodes, String goal, List<RoadmapSlotRequest> schedule) {
        StringBuilder context = new StringBuilder();
        List<RoadmapReference> references = new ArrayList<>();
        // Chữ của các tài liệu nội bộ ĐÃ được giữ lại, để biết bộ môn nào còn thiếu tài liệu.
        StringBuilder keptText = new StringBuilder();
        // Bộ môn của các tài liệu đã giữ (sport_code) – phủ bộ môn mà không cần đoán theo chữ.
        Set<String> coveredSports = new LinkedHashSet<>();
        Map<String, List<String>> topics = SportTopics.topicsOf(safeSports());
        SportTopics.Scheduled scheduled = SportTopics.of(schedule, topics);

        // 1) Hướng dẫn trong danh mục bệnh do Admin/Doctor quản lý.
        List<Disease> diseases = diseasesOf(diseaseCodes);
        for (Disease disease : diseases) {
            String guidance = joinNonBlank(" ", disease.getCareGuidance(), disease.getSpecialInstructions());
            if (guidance.isBlank()) continue;
            append(context, "[Danh mục bệnh – " + disease.getName() + "] " + clip(guidance, MAX_CHUNK_CHARS));
            references.add(new RoadmapReference(RoadmapReference.DISEASE_CATALOG, "Hướng dẫn bệnh lý: " + disease.getName(),
                    "Danh mục bệnh lý nội bộ", httpUrl(disease.getReferenceSource()), null, disease.getCode()));
        }

        // 2) Tài liệu đã duyệt được gắn với đúng bệnh của người dùng (cả Dinh dưỡng lẫn Tập luyện).
        appendDiseaseDocuments(context, keptText, references, diseases);

        // 3) Tài liệu đã duyệt gắn đúng bộ môn của lịch: luôn có trong "Nguồn tham khảo",
        //    kể cả khi nội dung chi tiết của chúng chỉ được dùng ở bước sinh lịch chi tiết.
        appendSportReferences(scheduled, context, keptText, coveredSports, references);

        // 4) Tài liệu chung (không gắn bệnh) về vận động, nếu khớp mục tiêu.
        String sportTerms = schedule.stream()
                .map(slot -> slot.activityType() + " " + (slot.activity() == null ? "" : slot.activity()))
                .reduce("", (a, b) -> a + " " + b);
        if (context.length() < MAX_CONTEXT_CHARS - 400) {
            Set<Long> used = new LinkedHashSet<>();
            List<KnowledgeRetriever.Match> matches = new ArrayList<>(retriever.retrieve(goal + " " + sportTerms + " vận động tập luyện thể dục an toàn", health_assistant.module.knowledge.entity.KnowledgeModule.TRAINING));
            // Tài liệu gắn đúng bộ môn trong lịch được xét trước – tài liệu chung/nền không được chiếm hết chỗ.
            matches.sort(Comparator.comparingInt((KnowledgeRetriever.Match match) -> sportPriority(match.chunk().getDocument(), scheduled) ? 0 : 1));
            for (KnowledgeRetriever.Match match : matches) {
                KnowledgeDocument document = match.chunk().getDocument();
                if (document.getDiseaseCode() != null || !used.add(document.getId()) || used.size() > MAX_GENERAL_DOCUMENTS) continue;
                if (!documentFits(document, document.getTitle() + " " + match.chunk().getContent(), scheduled, topics)) continue;
                append(context, "[Tài liệu chung: " + document.getTitle() + "] " + clip(match.chunk().getContent(), MAX_CHUNK_CHARS));
                keptText.append(' ').append(document.getTitle()).append(' ').append(match.chunk().getContent());
                markCovered(document, scheduled, coveredSports);
                references.add(internal(document));
            }
        }

        // 5) Thư viện bài tập nội bộ: chỉ khi lịch có buổi gym/sức mạnh, tránh mớm bài gym cho người tập bơi/chạy.
        String library = trainsWithWeights(schedule) ? exerciseLibrary(diseaseCodes) : "";
        if (!library.isBlank()) context.append(context.isEmpty() ? "" : "\n").append(library);

        String text = context.length() > MAX_PROMPT_CHARS ? context.substring(0, MAX_PROMPT_CHARS) : context.toString();
        return new RoadmapKnowledge(text, dedupe(references), uncoveredSports(schedule, keptText.toString(), coveredSports));
    }

    /** Tên danh mục để đọc trong prompt (NUTRITION → Dinh dưỡng). */
    static String categoryLabel(KnowledgeDocument document) {
        String code = document == null || document.getCategory() == null ? "" : document.getCategory().getCode();
        if (code == null) return "Tài liệu";
        return switch (code.trim().toUpperCase(Locale.ROOT)) {
            case "NUTRITION", "FOOD" -> "Dinh dưỡng";
            case "EXERCISE" -> "Tập luyện";
            default -> "Tài liệu";
        };
    }

    /**
     * Tài liệu Dinh dưỡng/Tập luyện gắn đúng bệnh của người dùng: giữ ĐỦ mọi tài liệu đã duyệt (không giới hạn 4),
     * không lọc theo bộ môn (tài liệu bệnh là trung tính về môn) và chia ngân sách riêng
     * {@link #DISEASE_CONTEXT_BUDGET} để tài liệu chung không chiếm chỗ.
     * Mỗi tài liệu luôn có ít nhất một đoạn ngắn; đoạn còn lại được thêm khi còn ngân sách.
     */
    private void appendDiseaseDocuments(StringBuilder context, StringBuilder keptText, List<RoadmapReference> references,
                                        List<Disease> diseases) {
        if (diseases.isEmpty() || chunkRepository == null) return;
        List<String> codes = diseases.stream().map(Disease::getCode).toList();
        Map<Long, List<KnowledgeChunk>> byDocument = new LinkedHashMap<>();
        for (KnowledgeChunk chunk : chunkRepository.findApprovedByDiseaseCodes(codes)) {
            if (chunk.getDocument() == null) continue;
            byDocument.computeIfAbsent(chunk.getDocument().getId(), id -> new ArrayList<>()).add(chunk);
        }
        diseaseDocumentsText(context, keptText, references, diseases, byDocument);
    }

    /**
     * Phần ghép chữ của {@link #appendDiseaseDocuments}: tách riêng để kiểm thử không cần DB.
     * Mọi tài liệu đều có mặt (đoạn ngắn), rồi thêm các đoạn còn lại trong ngân sách {@link #DISEASE_CONTEXT_BUDGET}.
     */
    static void diseaseDocumentsText(StringBuilder context, StringBuilder keptText, List<RoadmapReference> references,
                                     List<Disease> diseases, Map<Long, List<KnowledgeChunk>> byDocument) {
        if (diseases == null || byDocument == null || byDocument.isEmpty()) return;
        Set<String> terms = words(names(diseases));
        int used = 0;
        // Lượt 1: mỗi tài liệu một đoạn ngắn để MỌI tài liệu của bệnh đều xuất hiện.
        int share = Math.max(150, Math.min(400, DISEASE_CONTEXT_BUDGET / byDocument.size() - 120));
        Map<Long, Set<Long>> keptChunks = new LinkedHashMap<>();
        for (Map.Entry<Long, List<KnowledgeChunk>> entry : byDocument.entrySet()) {
            KnowledgeDocument document = entry.getValue().get(0).getDocument();
            KnowledgeChunk best = bestChunk(entry.getValue(), terms);
            if (best == null) continue;
            String line = diseaseHeader(document) + clip(best.getContent(), share);
            if (context.length() + line.length() + 1 > MAX_CONTEXT_CHARS) break;
            appendRaw(context, line);
            keptChunks.computeIfAbsent(document.getId(), id -> new LinkedHashSet<>()).add(best.getId());
            used += line.length() + 1;
            if (keptText != null) keptText.append(' ').append(document.getTitle());
            if (references != null && references.stream().noneMatch(reference -> document.getId().equals(reference.documentId()))) {
                references.add(internal(document));
            }
        }
        // Lượt 2: các đoạn còn lại, dài hơn, cho tới khi hết ngân sách của tài liệu bệnh.
        for (Map.Entry<Long, List<KnowledgeChunk>> entry : byDocument.entrySet()) {
            KnowledgeDocument document = entry.getValue().get(0).getDocument();
            Set<Long> kept = keptChunks.getOrDefault(document.getId(), Set.of());
            for (KnowledgeChunk chunk : sortedChunks(entry.getValue(), terms)) {
                if (kept.contains(chunk.getId())) continue;
                if (used >= DISEASE_CONTEXT_BUDGET) return;
                String line = "[Tài liệu bệnh – " + document.getTitle() + " – " + categoryLabel(document) + "] " + clip(chunk.getContent(), DISEASE_CHUNK_CHARS);
                if (context.length() + line.length() + 1 > MAX_CONTEXT_CHARS) return;
                appendRaw(context, line);
                used += line.length() + 1;
            }
        }
    }

    /** Tiêu đề đoạn tài liệu bệnh: tên bệnh + danh mục (Dinh dưỡng/Tập luyện) để AI biết đang dùng dữ liệu nào. */
    private static String diseaseHeader(KnowledgeDocument document) {
        String disease = document.getDiseaseCode() == null || document.getDiseaseCode().isBlank() ? "" : " – bệnh " + document.getDiseaseCode();
        return "[Tài liệu bệnh – " + document.getTitle() + disease + " – " + categoryLabel(document) + "] ";
    }

    private static String names(List<Disease> diseases) {
        StringBuilder result = new StringBuilder();
        for (Disease disease : diseases) result.append(' ').append(disease.getName() == null ? "" : disease.getName());
        return result.toString();
    }

    private static List<KnowledgeChunk> sortedChunks(List<KnowledgeChunk> chunks, Set<String> terms) {
        return chunks.stream()
                .sorted(Comparator.comparingLong((KnowledgeChunk c) -> -overlap(terms, c.getContent()))
                        .thenComparingInt(KnowledgeChunk::getChunkIndex))
                .toList();
    }

    private static KnowledgeChunk bestChunk(List<KnowledgeChunk> chunks, Set<String> terms) {
        if (chunks == null || chunks.isEmpty()) return null;
        return sortedChunks(chunks, terms).get(0);
    }

    private static void appendRaw(StringBuilder context, String line) {
        if (!context.isEmpty()) context.append('\n');
        context.append(line);
    }

    /**
     * Bộ môn trong lịch chưa có tài liệu nội bộ nhắc tới chính nó.
     * Tài liệu trung tính (bệnh lý, hướng dẫn chung) không tính là đã phủ bộ môn: người tập bơi vẫn cần
     * tài liệu bơi, không phải chỉ hướng dẫn chung về vận động.
     */
    static List<String> uncoveredSports(List<RoadmapSlotRequest> schedule, String keptText) {
        return uncoveredSports(schedule, keptText, Set.of());
    }

    /**
     * @param coveredSports bộ môn đã có tài liệu nội bộ gắn đúng {@code sport_code} (hoặc {@code ALL})
     */
    static List<String> uncoveredSports(List<RoadmapSlotRequest> schedule, String keptText, Set<String> coveredSports) {
        SportTopics.Scheduled scheduled = SportTopics.of(schedule);
        if (scheduled.isEmpty()) return List.of();
        Set<String> covered = SportTopics.sportsIn(keptText);
        if (coveredSports != null) {
            // Tài liệu gắn ALL áp dụng cho mọi bộ môn trong lịch.
            if (coveredSports.contains(SportCatalogService.ALL)) covered.addAll(scheduled.sports());
            else covered.addAll(coveredSports);
        }
        List<String> missing = new ArrayList<>();
        for (String sport : scheduled.sports()) if (!covered.contains(sport)) missing.add(sport);
        String normalized = SportTopics.normalize(keptText);
        for (String phrase : scheduled.customPhrases()) {
            if (!SportTopics.containsTopic(normalized, phrase)) missing.add(phrase);
        }
        return List.copyOf(missing);
    }

    /**
     * Tài liệu có đúng bộ môn của lịch không.
     *
     * <p>{@code sport_code} là nguồn quyết định: tài liệu gắn một bộ môn cụ thể mà lịch không có môn đó
     * thì bỏ; {@code ALL} áp dụng mọi bộ môn; tài liệu chưa gắn thì khớp theo chữ như trước.
     */
    static boolean documentFits(KnowledgeDocument document, String text, SportTopics.Scheduled scheduled,
                                Map<String, List<String>> topics) {
        // Tài liệu theo BỆNH (Dinh dưỡng/Tập luyện cho người bệnh) áp dụng cho mọi bộ môn: không loại vì lệch môn.
        if (document != null && document.getDiseaseCode() != null && !document.getDiseaseCode().isBlank()) return true;
        String sportCode = document == null ? null : document.getSportCode();
        if (sportCode != null && !sportCode.isBlank()) {
            String code = sportCode.trim().toUpperCase(Locale.ROOT);
            if (SportCatalogService.ALL.equals(code)) return true;
            if (scheduled == null || scheduled.isEmpty()) return true;
            return scheduled.sports().contains(code);
        }
        return SportTopics.matches(text, scheduled, true, topics);
    }

    /** Ghi nhận bộ môn mà tài liệu đã giữ phủ được (theo sport_code). */
    static void markCovered(KnowledgeDocument document, SportTopics.Scheduled scheduled, Set<String> coveredSports) {
        if (document == null || coveredSports == null) return;
        String sportCode = document.getSportCode();
        if (sportCode == null || sportCode.isBlank()) return;
        String code = sportCode.trim().toUpperCase(Locale.ROOT);
        if (SportCatalogService.ALL.equals(code)) coveredSports.add(SportCatalogService.ALL);
        else if (scheduled != null && scheduled.sports().contains(code)) coveredSports.add(code);
    }

    /** Tài liệu có gắn đúng bộ môn trong lịch (hoặc ALL) – dùng để ưu tiên khi có nhiều tài liệu cùng khớp. */
    static boolean sportPriority(KnowledgeDocument document, SportTopics.Scheduled scheduled) {
        if (document == null || scheduled == null || scheduled.isEmpty()) return false;
        String sportCode = document.getSportCode();
        if (sportCode == null || sportCode.isBlank()) return false;
        String code = sportCode.trim().toUpperCase(Locale.ROOT);
        return SportCatalogService.ALL.equals(code) || scheduled.sports().contains(code);
    }

    /**
     * Thêm tài liệu đã duyệt gắn đúng bộ môn của lịch vào ngữ cảnh và "Nguồn tham khảo".
     * Nội dung dài được dùng ở bước sinh lịch chi tiết, nhưng nguồn vẫn phải hiện ngay ở bước xem phương án.
     * Tài liệu chưa có trong ngữ cảnh thì thêm một đoạn ngắn để AI biết đúng tài liệu của bộ môn đó.
     */
    private void appendSportReferences(SportTopics.Scheduled scheduled, StringBuilder context, StringBuilder keptText,
                                       Set<String> coveredSports, List<RoadmapReference> references) {
        if (scheduled == null || scheduled.isEmpty()) return;
        Set<Long> alreadyKept = new LinkedHashSet<>();
        for (RoadmapReference reference : references) if (reference.documentId() != null) alreadyKept.add(reference.documentId());
        List<KnowledgeChunk> chunks = chunkRepository.findAllApprovedWithDocument();
        for (String sport : scheduled.sports()) {
            int added = 0;
            for (KnowledgeChunk chunk : chunks) {
                if (added >= MAX_SPORT_DOCUMENTS) break;
                KnowledgeDocument document = chunk.getDocument();
                if (document == null || alreadyKept.contains(document.getId())) continue;
                String sportCode = document.getSportCode() == null ? "" : document.getSportCode().trim().toUpperCase(Locale.ROOT);
                if (!sportCode.equals(sport)) continue;
                // Mỗi tài liệu chỉ thêm một lần (đoạn đầu), kể cả khi có nhiều chunk.
                if (!alreadyKept.add(document.getId())) continue;
                append(context, "[Tài liệu bộ môn: " + document.getTitle() + "] " + clip(chunk.getContent(), MAX_CHUNK_CHARS));
                keptText.append(' ').append(document.getTitle());
                markCovered(document, scheduled, coveredSports);
                references.add(internal(document));
                added++;
            }
        }
    }

    private List<SportCatalog> safeSports() {
        if (sportCatalogService == null) return List.of();
        try {
            return sportCatalogService.activeSports();
        } catch (RuntimeException exception) {
            // Không có DB (unit test) hoặc bảng chưa sẵn sàng: dùng từ khoá mặc định.
            return List.of();
        }
    }

    /** Danh mục bệnh đang hoạt động của các mã người dùng khai (bỏ mã tự nhập CUSTOM:). */
    private List<Disease> diseasesOf(List<String> diseaseCodes) {
        List<Disease> diseases = new ArrayList<>();
        if (diseaseRepository == null || diseaseCodes == null) return diseases;
        for (String code : diseaseCodes) {
            if (code == null || code.isBlank() || code.toUpperCase(Locale.ROOT).startsWith("CUSTOM:")) continue;
            diseaseRepository.findByCodeAndActiveTrue(code).ifPresent(diseases::add);
        }
        return diseases;
    }

    /** Lịch có buổi gym/sức mạnh (theo tên hoạt động hoặc loại khung giờ) thì mới cần thư viện bài tập. */
    static boolean trainsWithWeights(List<RoadmapSlotRequest> schedule) {
        SportTopics.Scheduled scheduled = SportTopics.of(schedule);
        return scheduled.sports().contains("GYM") || scheduled.sports().contains("STRENGTH");
    }

    private String exerciseLibrary(List<String> diseaseCodes) {
        Set<String> diseases = ExerciseSafety.diseaseCodes(String.join(",", diseaseCodes));
        List<String> allowed = new ArrayList<>();
        List<String> blocked = new ArrayList<>();
        for (ExerciseCatalog exercise : exerciseRepository.findAllByActiveTrueOrderByNameAsc()) {
            if (!ExerciseSafety.blockedBy(exercise, diseases).isEmpty()) { blocked.add(exercise.getName()); continue; }
            if (allowed.size() >= MAX_LIBRARY_EXERCISES) continue;
            String dose = exercise.getSets() == null ? "" : " " + exercise.getSets() + " hiệp"
                    + (exercise.getReps() == null ? "" : " x " + exercise.getReps());
            allowed.add(exercise.getName() + " (" + exercise.getMuscleGroup() + dose + ")");
        }
        if (allowed.isEmpty() && blocked.isEmpty()) return "";
        StringBuilder text = new StringBuilder("[Thư viện bài tập nội bộ] Ưu tiên dùng các bài sau khi lên buổi tập: ")
                .append(allowed.isEmpty() ? "(không có bài phù hợp)" : String.join("; ", allowed)).append('.');
        if (!blocked.isEmpty()) text.append(" TUYỆT ĐỐI KHÔNG đưa vào lộ trình (chống chỉ định với bệnh của người dùng): ")
                .append(String.join("; ", blocked)).append('.');
        text.append(" Nếu cần bài ngoài thư viện, chỉ ghi tên bài và mức độ, không tự mô tả chi tiết tư thế.");
        return text.toString();
    }

    private static RoadmapReference internal(KnowledgeDocument document) {
        return new RoadmapReference(RoadmapReference.INTERNAL_DOCUMENT, document.getTitle(),
                document.getSourceOrganization(), httpUrl(document.getSourceUrl()), document.getId(), document.getDiseaseCode(),
                null, document.getCategory() == null ? null : document.getCategory().getCode());
    }

    /**
     * Tài liệu nội bộ chỉ được dùng khi đúng bộ môn trong lịch: tài liệu nhắc tới môn khác (vd. gym) mà lịch
     * không có môn đó thì bỏ, tránh AI lấy bài gym cho người đang tập bơi lội. Tài liệu không nhắc môn nào
     * (bệnh lý, hướng dẫn chung) vẫn giữ vì là tài liệu đã được Admin/Bác sĩ duyệt.
     */
    static boolean matchesSchedule(String text, List<RoadmapSlotRequest> schedule) {
        return SportTopics.matches(text, SportTopics.of(schedule), true);
    }

    /** Như {@link #matchesSchedule(String, List)} nhưng dùng từ khoá bộ môn của danh mục Admin cấu hình. */
    static boolean matchesSchedule(String text, List<RoadmapSlotRequest> schedule, Map<String, List<String>> topics) {
        return SportTopics.matches(text, SportTopics.of(schedule, topics), true, topics);
    }

    private static List<RoadmapReference> dedupe(List<RoadmapReference> references) {
        Map<String, RoadmapReference> unique = new LinkedHashMap<>();
        for (RoadmapReference reference : references) unique.putIfAbsent(reference.kind() + "|" + reference.title(), reference);
        return List.copyOf(unique.values());
    }

    private static void append(StringBuilder context, String line) {
        if (context.length() >= MAX_CONTEXT_CHARS) return;
        if (!context.isEmpty()) context.append('\n');
        context.append(line);
    }

    static String httpUrl(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.matches("(?i)https?://\\S{3,}") && trimmed.length() <= 1000 ? trimmed : null;
    }

    private static String clip(String text, int max) {
        String normalized = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        return normalized.length() <= max ? normalized : normalized.substring(0, max - 1) + "…";
    }

    private static String joinNonBlank(String separator, String... values) {
        List<String> parts = new ArrayList<>();
        for (String value : values) if (value != null && !value.isBlank()) parts.add(value.trim());
        return String.join(separator, parts);
    }

    private static long overlap(Set<String> terms, String content) {
        if (terms.isEmpty()) return 0;
        Set<String> contentWords = words(content);
        return terms.stream().filter(contentWords::contains).count();
    }

    private static Set<String> words(String text) {
        String normalized = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
        Set<String> result = new LinkedHashSet<>();
        for (String word : normalized.split("[^\\p{L}\\p{N}]+")) if (word.length() > 2) result.add(word);
        return result;
    }
}
