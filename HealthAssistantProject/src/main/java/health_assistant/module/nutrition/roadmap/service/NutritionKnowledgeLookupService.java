package health_assistant.module.nutrition.roadmap.service;

import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.entity.KnowledgeModule;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import health_assistant.module.knowledge.repository.KnowledgeDocumentRepository;
import health_assistant.module.workout.service.ExerciseSafety;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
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
 * Phạm vi tài liệu RAG cho Nutrition Roadmap: chỉ tài liệu module Dinh dưỡng đã được duyệt
 * (APPROVED) và chưa bị lưu trữ. Truy vấn theo đúng tập document User đã chọn (BR-NR-001/002/006).
 */
@Service
@RequiredArgsConstructor
public class NutritionKnowledgeLookupService {
    static final int MAX_DOCUMENTS = 5;
    static final int MAX_CONTEXT_CHARS = 5000;
    private static final int MAX_CHUNKS = 6;
    private static final int MAX_CHUNK_CHARS = 750;

    private final KnowledgeDocumentRepository documentRepository;
    private final KnowledgeChunkRepository chunkRepository;

    @Transactional(readOnly = true)
    public List<KnowledgeDocument> publishedNutritionDocuments() {
        return documentRepository.findAllByCategoryModuleAndStatusAndActiveTrueAndDeletedAtIsNullOrderByCreatedAtDesc(
                KnowledgeModule.NUTRITION.name(), "APPROVED");
    }

    /**
     * Tài liệu dùng cho lộ trình: toàn bộ tài liệu Dinh dưỡng đã duyệt, xếp tài liệu gắn đúng bệnh của
     * người dùng lên trước để ngữ cảnh RAG ưu tiên đúng bệnh đang mắc, sau đó mới tới tài liệu chung.
     */
    @Transactional(readOnly = true)
    public List<KnowledgeDocument> documentsForUser(String diseaseCodes) {
        Set<String> diseases = ExerciseSafety.diseaseCodes(diseaseCodes);
        List<KnowledgeDocument> all = publishedNutritionDocuments();
        if (diseases.isEmpty()) return all;
        List<KnowledgeDocument> matched = new ArrayList<>();
        List<KnowledgeDocument> others = new ArrayList<>();
        for (KnowledgeDocument document : all) {
            String code = document.getDiseaseCode() == null ? "" : document.getDiseaseCode().trim().toUpperCase(java.util.Locale.ROOT);
            (diseases.contains(code) ? matched : others).add(document);
        }
        matched.addAll(others);
        return matched;
    }

    @Transactional(readOnly = true)
    public List<KnowledgeDocument> resolveSelected(List<Long> documentIds) {
        if (documentIds == null || documentIds.isEmpty()) throw new IllegalArgumentException("Hãy chọn ít nhất một tài liệu Dinh dưỡng.");
        if (documentIds.size() > MAX_DOCUMENTS) throw new IllegalArgumentException("Chỉ được chọn tối đa " + MAX_DOCUMENTS + " tài liệu.");
        List<KnowledgeDocument> documents = new ArrayList<>();
        for (Long id : new LinkedHashSet<>(documentIds)) {
            if (id == null) continue;
            KnowledgeDocument document = documentRepository.findByIdAndDeletedAtIsNull(id)
                    .orElseThrow(() -> new EntityNotFoundException("Tài liệu không còn tồn tại hoặc đã bị lưu trữ."));
            if (!"APPROVED".equals(document.getStatus()) || !document.isActive() || document.getCategory() == null
                    || !document.getCategory().isActive()
                    || !KnowledgeModule.NUTRITION.name().equals(document.getCategory().getModule())) {
                throw new IllegalArgumentException("Tài liệu \"" + document.getTitle() + "\" không còn khả dụng trong kho Dinh dưỡng.");
            }
            documents.add(document);
        }
        if (documents.isEmpty()) throw new IllegalArgumentException("Hãy chọn ít nhất một tài liệu Dinh dưỡng.");
        return documents;
    }

    /** Ngữ cảnh RAG + tham chiếu chunk đã dùng cho từng tài liệu (để lưu dấu vết). */
    @Transactional(readOnly = true)
    public RagContext buildContext(List<KnowledgeDocument> documents, String query) {
        Set<String> terms = words(query);
        StringBuilder context = new StringBuilder();
        Map<Long, List<Integer>> chunkReferences = new LinkedHashMap<>();
        List<ScoredChunk> candidates = new ArrayList<>();
        for (KnowledgeDocument document : documents) {
            for (KnowledgeChunk chunk : chunkRepository.findAllByDocumentIdOrderByChunkIndexAsc(document.getId())) {
                candidates.add(new ScoredChunk(chunk, score(terms, chunk.getContent())));
            }
            chunkReferences.put(document.getId(), new ArrayList<>());
        }
        candidates.sort(Comparator.comparingLong(ScoredChunk::score).reversed()
                .thenComparing(item -> item.chunk().getDocument().getId())
                .thenComparingInt(item -> item.chunk().getChunkIndex()));
        int used = 0;
        for (ScoredChunk candidate : candidates) {
            if (used >= MAX_CHUNKS || context.length() >= MAX_CONTEXT_CHARS) break;
            KnowledgeChunk chunk = candidate.chunk();
            String content = clip(chunk.getContent(), MAX_CHUNK_CHARS);
            if (content.isBlank()) continue;
            context.append("[Tài liệu: ").append(chunk.getDocument().getTitle())
                    .append(", đoạn ").append(chunk.getChunkIndex() + 1).append("]\n")
                    .append(content).append("\n\n");
            chunkReferences.computeIfAbsent(chunk.getDocument().getId(), id -> new ArrayList<>()).add(chunk.getChunkIndex());
            used++;
        }
        return new RagContext(context.toString().trim(), chunkReferences);
    }

    public static String clip(String text, int max) {
        String normalized = text == null ? "" : text.replaceAll("\\s+", " ").trim();
        return normalized.length() <= max ? normalized : normalized.substring(0, max - 1) + "…";
    }

    private long score(Set<String> terms, String content) {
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

    private record ScoredChunk(KnowledgeChunk chunk, long score) {}

    public record RagContext(String text, Map<Long, List<Integer>> chunkReferences) {}
}
