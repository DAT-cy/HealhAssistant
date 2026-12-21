package health_assistant.module.coach.service;

import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.coach.dto.RoadmapReference;
import health_assistant.module.coach.service.RoadmapKnowledgeService.RoadmapKnowledge;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.workout.service.SportCatalogService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Bổ sung tài liệu Internet cho những bộ môn CHƯA có tài liệu nội bộ phù hợp.
 *
 * <p>Dùng Google Search grounding của Gemini: link nguồn lấy từ groundingMetadata (trang thật
 * Google Search trả về), không lấy link do model tự viết → không có nguồn giả.
 * Lỗi tìm kiếm ở một bộ môn không làm hỏng việc tạo lộ trình: bộ môn đó chỉ không có nguồn ngoài.
 */
@Service
@Slf4j
public class RoadmapWebSearchService {
    /** Tối đa 4 link nguồn Internet cho mỗi bộ môn thiếu tài liệu nội bộ. */
    static final int MAX_SOURCES_PER_SPORT = 4;
    /** Thời gian chờ tối đa cho mỗi lần gọi grounding (proxy đôi khi mất 20–30s mới trả lời). */
    static final java.time.Duration SEARCH_TIMEOUT = java.time.Duration.ofSeconds(30);
    /** Tổng thời gian chờ tìm kiếm (song song mọi bộ môn), dưới mức chờ của app. */
    static final long TOTAL_BUDGET_SECONDS = 70;
    private static final int MAX_CONTEXT_CHARS = 500;

    private final GeminiClient geminiClient;
    private final boolean enabled;
    /** Tài liệu nội bộ để lấy {@code source_url} khi tìm kiếm Internet lỗi; có thể thiếu trong unit test. */
    private final health_assistant.module.knowledge.repository.KnowledgeChunkRepository chunkRepository;

    public RoadmapWebSearchService(GeminiClient geminiClient,
                                   @Value("${gemini.web-search.enabled:true}") boolean enabled) {
        this(geminiClient, enabled, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public RoadmapWebSearchService(GeminiClient geminiClient,
                                   @Value("${gemini.web-search.enabled:true}") boolean enabled,
                                   @org.springframework.lang.Nullable
                                   health_assistant.module.knowledge.repository.KnowledgeChunkRepository chunkRepository) {
        this.geminiClient = geminiClient;
        this.enabled = enabled;
        this.chunkRepository = chunkRepository;
    }

    public RoadmapKnowledge supplement(RoadmapKnowledge knowledge) {
        if (knowledge == null || !knowledge.needsWebSearch() || !enabled || !geminiClient.isConfigured()) return knowledge;
        List<String> missing = knowledge.uncoveredSports();
        Map<String, GeminiClient.GroundedSearch> results = new LinkedHashMap<>();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            Map<String, CompletableFuture<GeminiClient.GroundedSearch>> futures = new LinkedHashMap<>();
            for (String sport : missing) {
                futures.put(sport, CompletableFuture.supplyAsync(() -> search(sport), executor));
            }
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(TOTAL_BUDGET_SECONDS);
            for (Map.Entry<String, CompletableFuture<GeminiClient.GroundedSearch>> entry : futures.entrySet()) {
                long remaining = deadline - System.nanoTime();
                try {
                    GeminiClient.GroundedSearch result = remaining <= 0 ? null
                            : entry.getValue().get(remaining, TimeUnit.NANOSECONDS);
                    if (result != null && !result.sources().isEmpty()) results.put(entry.getKey(), result);
                } catch (Exception exception) {
                    log.warn("Tìm tài liệu Internet cho '{}' lỗi ({}) – dùng nguồn nội bộ thay thế", entry.getKey(), exception.getClass().getSimpleName());
                    entry.getValue().cancel(true);
                }
            }
        }

        StringBuilder context = new StringBuilder(knowledge.context() == null ? "" : knowledge.context());
        List<RoadmapReference> references = new ArrayList<>(knowledge.references());
        for (Map.Entry<String, GeminiClient.GroundedSearch> entry : results.entrySet()) {
            String sport = entry.getKey();
            String label = SportTopics.labelOf(sport);
            GeminiClient.GroundedSearch result = entry.getValue();
            String summary = result.text() == null ? "" : result.text().replaceAll("\\s+", " ").trim();
            if (summary.length() > MAX_CONTEXT_CHARS) summary = summary.substring(0, MAX_CONTEXT_CHARS - 1) + "…";
            if (!summary.isBlank()) {
                if (!context.isEmpty()) context.append('\n');
                context.append("[Internet – ").append(label).append("] ").append(summary);
            }
            for (GeminiClient.WebSource source : pickSources(result.sources())) {
                references.add(new RoadmapReference(RoadmapReference.EXTERNAL,
                        label + ": " + source.title(), organizationOf(source.url()), source.url(),
                        null, null, summary.isBlank() ? null : summary));
            }
        }
        // Bộ môn tìm kiếm Internet lỗi/không có kết quả: vẫn dẫn source_url của tài liệu nội bộ đã duyệt.
        for (String sport : missing) {
            if (results.containsKey(sport)) continue;
            for (RoadmapReference reference : internalSources(sport, references)) references.add(reference);
        }
        return new RoadmapKnowledge(context.toString(), List.copyOf(references), List.of());
    }

    /**
     * Nguồn thay thế khi không tìm được tài liệu Internet: tài liệu nội bộ đã duyệt gắn đúng bộ môn
     * (hoặc ALL) có {@code source_url} https hợp lệ. Không tạo link giả – chỉ dùng đường dẫn đã có sẵn.
     */
    private List<RoadmapReference> internalSources(String sport, List<RoadmapReference> existing) {
        if (chunkRepository == null) return List.of();
        Set<Long> alreadyKept = new LinkedHashSet<>();
        for (RoadmapReference reference : existing) if (reference.documentId() != null) alreadyKept.add(reference.documentId());
        Map<Long, RoadmapReference> found = new LinkedHashMap<>();
        String label = SportTopics.labelOf(sport);
        try {
            for (KnowledgeChunk chunk : chunkRepository.findAllApprovedWithDocument()) {
                if (found.size() >= MAX_SOURCES_PER_SPORT) break;
                KnowledgeDocument document = chunk.getDocument();
                if (document == null || alreadyKept.contains(document.getId())) continue;
                String sportCode = document.getSportCode() == null ? "" : document.getSportCode().trim().toUpperCase(Locale.ROOT);
                if (!sportCode.equals(sport) && !SportCatalogService.ALL.equals(sportCode)) continue;
                String url = document.getSourceUrl();
                if (!isHttps(url)) continue;
                found.putIfAbsent(document.getId(), new RoadmapReference(RoadmapReference.INTERNAL_DOCUMENT,
                        label + ": " + document.getTitle(), document.getSourceOrganization(), url,
                        document.getId(), null));
            }
        } catch (RuntimeException exception) {
            log.warn("Không lấy được nguồn nội bộ thay thế cho '{}' ({})", label, exception.getClass().getSimpleName());
            return List.of();
        }
        return List.copyOf(found.values());
    }

    private GeminiClient.GroundedSearch search(String sport) {
        String label = SportTopics.labelOf(sport);
        String prompt = """
                Bạn tìm tài liệu công khai cho người mới tập môn "%s".
                Tìm hướng dẫn tập luyện an toàn: khởi động, kỹ thuật cơ bản, phòng chống chấn thương,
                người có bệnh lý nền cần lưu ý gì. Ưu tiên tổ chức y tế/thể thao uy tín
                (WHO, CDC, NIH, bệnh viện lớn, liên đoàn thể thao quốc gia).
                Trả lời ngắn gọn bằng tiếng Việt, tối đa 120 từ, nêu các điểm chính và tên tổ chức của từng nguồn.
                """.formatted(label);
        try {
            return geminiClient.searchGrounding(prompt,
                    new GeminiClient.Options(1024, SEARCH_TIMEOUT, 1));
        } catch (GeminiException exception) {
            log.warn("Tìm tài liệu Internet cho '{}' lỗi ({})", label, exception.getKind());
            return GeminiClient.GroundedSearch.EMPTY;
        }
    }

    /**
     * Chọn tối đa 4 nguồn: chỉ link https hợp lệ, ưu tiên tổ chức y tế/thể thao uy tín trước,
     * sau đó nguồn thật khác, bỏ trùng URL.
     */
    static List<GeminiClient.WebSource> pickSources(List<GeminiClient.WebSource> sources) {
        if (sources == null || sources.isEmpty()) return List.of();
        Map<String, GeminiClient.WebSource> unique = new LinkedHashMap<>();
        for (GeminiClient.WebSource source : sources) {
            if (source == null || !isHttps(source.url())) continue;
            unique.putIfAbsent(source.url().toLowerCase(Locale.ROOT), source);
        }
        return unique.values().stream()
                .sorted(Comparator.comparingInt((GeminiClient.WebSource source) -> trusted(source.url()) ? 0 : 1))
                .limit(MAX_SOURCES_PER_SPORT)
                .toList();
    }

    static boolean isHttps(String url) {
        if (url == null || url.length() > 500) return false;
        try {
            java.net.URI uri = java.net.URI.create(url);
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null;
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    static boolean trusted(String url) {
        try {
            String host = java.net.URI.create(url).getHost();
            if (host == null) return false;
            host = host.toLowerCase(Locale.ROOT);
            String finalHost = host;
            return GeminiCoachService.TRUSTED_DOMAINS.stream().anyMatch(domain -> finalHost.equals(domain) || finalHost.endsWith("." + domain));
        } catch (IllegalArgumentException exception) {
            return false;
        }
    }

    /** Tên tổ chức hiển thị: tên miền chính (vd. "who.int"). */
    static String organizationOf(String url) {
        try {
            String host = java.net.URI.create(url).getHost();
            if (host == null) return null;
            String value = host.toLowerCase(Locale.ROOT).replaceFirst("^(www|m|mobile)\\.", "");
            return value.length() > 120 ? null : value;
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }
}
