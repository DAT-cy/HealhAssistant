package health_assistant.module.knowledge.service;

import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeChunkEmbedding;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.repository.KnowledgeChunkEmbeddingRepository;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import health_assistant.module.workout.service.SportCatalogService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Tìm đoạn trích liên quan bằng cosine similarity trên embedding đã lưu.
 *
 * <p>Chỉ dùng tài liệu APPROVED, đang bật, chưa lưu trữ, danh mục đang bật và gắn đúng bộ môn
 * ({@code sport_code = mã môn} hoặc {@code ALL}). KHÔNG giới hạn 4 chunk như bộ truy xuất theo từ khoá cũ:
 * mục đích là gom TOÀN BỘ tài liệu liên quan cho bộ môn rồi để prompt chọn.
 *
 * <p>Embedding chưa có / lỗi API → trả toàn bộ tài liệu đúng bộ môn (score 0) để không mất tài liệu.
 */
@Service
@Slf4j
public class KnowledgeRagService {
    /** Một đoạn trích khớp, kèm tài liệu chứa nó và điểm tương đồng (0–1). */
    public record Match(KnowledgeChunk chunk, KnowledgeDocument document, double score) { }

    private final KnowledgeChunkRepository chunkRepository;
    private final KnowledgeChunkEmbeddingRepository embeddingRepository;
    private final KnowledgeEmbeddingService embeddingService;
    private final GeminiClient geminiClient;
    private final double similarityThreshold;
    private final int maxChunks;

    public KnowledgeRagService(KnowledgeChunkRepository chunkRepository,
                               KnowledgeChunkEmbeddingRepository embeddingRepository,
                               KnowledgeEmbeddingService embeddingService,
                               GeminiClient geminiClient,
                               @Value("${knowledge.rag.similarity-threshold:0.55}") double similarityThreshold,
                               @Value("${knowledge.rag.max-chunks:40}") int maxChunks) {
        this.chunkRepository = chunkRepository;
        this.embeddingRepository = embeddingRepository;
        this.embeddingService = embeddingService;
        this.geminiClient = geminiClient;
        this.similarityThreshold = similarityThreshold;
        this.maxChunks = Math.max(1, maxChunks);
    }

    /** Tìm tài liệu liên quan cho một bộ môn; query rỗng vẫn trả tài liệu theo bộ môn. */
    @Transactional(readOnly = true)
    public List<Match> search(String sportCode, String query) {
        List<KnowledgeChunk> chunks = approvedChunks(sportCode);
        if (chunks.isEmpty()) return List.of();
        if (query == null || query.isBlank()) return matches(chunks);

        double[] queryVector;
        try {
            queryVector = geminiClient.embed(query);
        } catch (GeminiException exception) {
            log.warn("Embedding câu hỏi lỗi ({}) – dùng toàn bộ tài liệu theo bộ môn {}", exception.getKind(), sportCode);
            return matches(chunks);
        }
        if (queryVector == null || queryVector.length == 0) return matches(chunks);

        Map<Long, double[]> vectors = new LinkedHashMap<>();
        for (KnowledgeChunkEmbedding embedding : embeddingRepository.findAllByChunkIdIn(chunks.stream().map(KnowledgeChunk::getId).toList())) {
            double[] vector = embeddingService.vectorOf(embedding);
            if (vector != null) vectors.put(embedding.getChunk().getId(), vector);
        }
        if (vectors.isEmpty()) {
            log.info("Chưa có embedding cho bộ môn {} – dùng toàn bộ tài liệu", sportCode);
            return matches(chunks);
        }
        List<Match> scored = new ArrayList<>();
        List<Match> belowThreshold = new ArrayList<>();
        for (KnowledgeChunk chunk : chunks) {
            double[] vector = vectors.get(chunk.getId());
            // Chunk chưa có embedding: vẫn giữ ở cuối danh sách (score 0) để không mất tài liệu.
            double score = vector == null ? 0 : KnowledgeEmbeddingService.cosine(queryVector, vector);
            Match match = new Match(chunk, chunk.getDocument(), score);
            if (vector != null && score >= similarityThreshold) scored.add(match); else belowThreshold.add(match);
        }
        if (scored.isEmpty()) {
            // Không chunk nào vượt ngưỡng: vẫn trả tài liệu theo bộ môn thay vì rỗng.
            log.info("Không chunk nào vượt ngưỡng {} cho bộ môn {} – dùng toàn bộ tài liệu", similarityThreshold, sportCode);
            return matches(chunks);
        }
        scored.sort(Comparator.comparingDouble(Match::score).reversed());
        List<Match> result = new ArrayList<>(scored);
        // Tài liệu ALL (nền tảng chung) có thể dưới ngưỡng nhưng vẫn hữu ích: thêm phần đuôi cho tới giới hạn.
        belowThreshold.sort(Comparator.comparingDouble(Match::score).reversed());
        for (Match match : belowThreshold) {
            if (result.size() >= maxChunks) break;
            result.add(match);
        }
        return result.size() > maxChunks ? List.copyOf(result.subList(0, maxChunks)) : List.copyOf(result);
    }

    /** Toàn bộ chunk đã duyệt của bộ môn (hoặc ALL), không xếp hạng. */
    private List<Match> matches(List<KnowledgeChunk> chunks) {
        List<Match> result = new ArrayList<>();
        for (KnowledgeChunk chunk : chunks) result.add(new Match(chunk, chunk.getDocument(), 0));
        return List.copyOf(result);
    }

    /** Chunk của tài liệu đã duyệt, đang dùng, thuộc bộ môn cho trước hoặc ALL. */
    private List<KnowledgeChunk> approvedChunks(String sportCode) {
        String code = sportCode == null ? "" : sportCode.trim().toUpperCase(Locale.ROOT);
        List<KnowledgeChunk> result = new ArrayList<>();
        for (KnowledgeChunk chunk : chunkRepository.findAllApprovedWithDocument()) {
            KnowledgeDocument document = chunk.getDocument();
            if (document == null) continue;
            if (document.getCategory() != null && !document.getCategory().isActive()) continue;
            String documentSport = document.getSportCode() == null ? "" : document.getSportCode().trim().toUpperCase(Locale.ROOT);
            boolean fits = code.isBlank()
                    || documentSport.equals(code)
                    || SportCatalogService.ALL.equals(documentSport)
                    || documentSport.isEmpty(); // tài liệu chung chưa gắn môn
            if (fits) result.add(chunk);
        }
        return result;
    }
}
