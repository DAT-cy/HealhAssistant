package health_assistant.module.knowledge.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import health_assistant.module.ai.service.GeminiClient;
import health_assistant.module.ai.service.GeminiException;
import health_assistant.module.knowledge.entity.KnowledgeChunk;
import health_assistant.module.knowledge.entity.KnowledgeChunkEmbedding;
import health_assistant.module.knowledge.entity.KnowledgeDocument;
import health_assistant.module.knowledge.repository.KnowledgeChunkEmbeddingRepository;
import health_assistant.module.knowledge.repository.KnowledgeChunkRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Tạo/cập nhật vector embedding cho các đoạn trích tri thức để tìm kiếm ngữ nghĩa.
 *
 * <p>Mọi lỗi (chưa cấu hình model, API lỗi, bảng chưa có) chỉ ghi log và bỏ qua:
 * việc duyệt/nhập/xoá tài liệu không được hỏng vì embedding.
 * Ghi embedding trong transaction riêng để lỗi embedding không làm hỏng transaction chính.
 */
@Service
@Slf4j
public class KnowledgeEmbeddingService {
    /** Nội dung dài hơn mức này bị cắt trước khi gửi API (model embedding có giới hạn token). */
    static final int MAX_EMBEDDING_CHARS = 4000;
    private static final int BATCH_SIZE = 20;

    private final KnowledgeChunkEmbeddingRepository embeddingRepository;
    private final KnowledgeChunkRepository chunkRepository;
    private final GeminiClient geminiClient;
    private final ObjectMapper objectMapper;
    /** Transaction riêng cho việc chạy nền (self-invocation không qua proxy nên không dựa vào @Transactional). */
    private final TransactionTemplate requiresNew;
    /** Chạy embedding nền, tuần tự, để không chặn thao tác CRUD của Admin. */
    private final ExecutorService executor = Executors.newSingleThreadExecutor(task -> {
        Thread thread = new Thread(task, "kb-embedding");
        thread.setDaemon(true);
        return thread;
    });

    public KnowledgeEmbeddingService(KnowledgeChunkEmbeddingRepository embeddingRepository,
                                     KnowledgeChunkRepository chunkRepository,
                                     GeminiClient geminiClient,
                                     ObjectMapper objectMapper,
                                     PlatformTransactionManager transactionManager) {
        this.embeddingRepository = embeddingRepository;
        this.chunkRepository = chunkRepository;
        this.geminiClient = geminiClient;
        this.objectMapper = objectMapper;
        this.requiresNew = new TransactionTemplate(transactionManager);
        this.requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Embedding có dùng được không (đã bật + có API key + có model). */
    public boolean isEnabled() {
        return geminiClient != null && geminiClient.isEmbeddingConfigured();
    }

    /** Tạo embedding còn thiếu cho mọi chunk của một tài liệu (chỉ tài liệu đã duyệt, đang dùng). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void refreshDocument(Long documentId) {
        doRefreshDocument(documentId);
    }

    private void doRefreshDocument(Long documentId) {
        if (documentId == null || !isEnabled()) return;
        try {
            List<KnowledgeChunk> chunks = chunkRepository.findAllByDocumentIdOrderByChunkIndexAsc(documentId);
            if (chunks.isEmpty()) return;
            KnowledgeDocument document = chunks.get(0).getDocument();
            if (!isUsable(document)) return;

            Map<Long, KnowledgeChunkEmbedding> existing = new LinkedHashMap<>();
            for (KnowledgeChunkEmbedding embedding : embeddingRepository.findAllByChunkIdIn(idsOf(chunks))) {
                existing.put(embedding.getChunk().getId(), embedding);
            }
            String model = geminiClient.embeddingModel();
            List<KnowledgeChunk> missing = new ArrayList<>();
            for (KnowledgeChunk chunk : chunks) {
                KnowledgeChunkEmbedding embedding = existing.get(chunk.getId());
                if (embedding == null || !model.equals(embedding.getModel())) missing.add(chunk);
            }
            upsert(missing, existing);
        } catch (RuntimeException exception) {
            log.warn("Tạo embedding cho tài liệu {} lỗi ({}) – bỏ qua", documentId, exception.getClass().getSimpleName());
        }
    }

    /** Lên lịch tạo embedding ở nền, sau khi transaction chính commit (không làm chậm CRUD). */
    public void scheduleRefresh(Long documentId) {
        if (documentId == null || !isEnabled()) return;
        runAfterCommit(() -> requiresNew.executeWithoutResult(status -> doRefreshDocument(documentId)));
    }

    /** Lên lịch xoá embedding ở nền sau khi commit (lưu trữ / xoá vĩnh viễn). */
    public void scheduleDelete(Long documentId) {
        if (documentId == null) return;
        runAfterCommit(() -> requiresNew.executeWithoutResult(status -> doDeleteForDocument(documentId)));
    }

    /** Chờ transaction commit rồi mới chạy (đọc được dữ liệu đã lưu); ngoài transaction thì chạy ngay. */
    private void runAfterCommit(Runnable task) {
        Runnable guarded = () -> {
            try {
                executor.execute(task);
            } catch (RuntimeException exception) {
                log.warn("Không xếp được việc embedding vào hàng đợi ({})", exception.getClass().getSimpleName());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() { guarded.run(); }
            });
        } else {
            guarded.run();
        }
    }

    /** Xoá embedding của cả tài liệu (lưu trữ / ngừng dùng / xoá vĩnh viễn). */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void deleteForDocument(Long documentId) {
        doDeleteForDocument(documentId);
    }

    private void doDeleteForDocument(Long documentId) {
        if (documentId == null) return;
        try {
            embeddingRepository.deleteAllByDocumentId(documentId);
        } catch (RuntimeException exception) {
            log.warn("Xoá embedding của tài liệu {} lỗi ({}) – bỏ qua", documentId, exception.getClass().getSimpleName());
        }
    }

    /**
     * Bù embedding cho mọi chunk đã duyệt, đang dùng mà chưa có vector.
     * Trả về số embedding đã tạo. Gọi lúc khởi động để xử lý tài liệu seed/cũ.
     */
    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    public void backfillOnStartup() {
        try {
            int count = backfill();
            if (count > 0) log.info("Đã tạo {} embedding cho kho tri thức lúc khởi động", count);
        } catch (RuntimeException exception) {
            log.warn("Backfill embedding lúc khởi động lỗi ({}) – bỏ qua", exception.getClass().getSimpleName());
        }
    }

    @Transactional
    public int backfill() {
        if (!isEnabled()) return 0;
        List<KnowledgeChunk> chunks = chunkRepository.findAllApprovedWithDocument();
        if (chunks.isEmpty()) return 0;
        Map<Long, KnowledgeChunkEmbedding> existing = new LinkedHashMap<>();
        for (KnowledgeChunkEmbedding embedding : embeddingRepository.findAllByChunkIdIn(idsOf(chunks))) {
            existing.put(embedding.getChunk().getId(), embedding);
        }
        String model = geminiClient.embeddingModel();
        List<KnowledgeChunk> missing = new ArrayList<>();
        for (KnowledgeChunk chunk : chunks) {
            KnowledgeChunkEmbedding embedding = existing.get(chunk.getId());
            if (embedding == null || !model.equals(embedding.getModel())) missing.add(chunk);
        }
        return upsert(missing, existing);
    }

    /** Gọi API theo lô nhỏ rồi lưu; lỗi một lô không làm hỏng các lô khác. */
    private int upsert(List<KnowledgeChunk> chunks, Map<Long, KnowledgeChunkEmbedding> existing) {
        if (chunks == null || chunks.isEmpty()) return 0;
        String model = geminiClient.embeddingModel();
        int saved = 0;
        for (int start = 0; start < chunks.size(); start += BATCH_SIZE) {
            List<KnowledgeChunk> batch = chunks.subList(start, Math.min(start + BATCH_SIZE, chunks.size()));
            try {
                List<double[]> vectors = geminiClient.embedAll(batch.stream().map(KnowledgeEmbeddingService::textOf).toList());
                for (int index = 0; index < batch.size() && index < vectors.size(); index++) {
                    KnowledgeChunk chunk = batch.get(index);
                    KnowledgeChunkEmbedding embedding = existing.get(chunk.getId());
                    if (embedding == null) embedding = new KnowledgeChunkEmbedding(chunk, model, "[]");
                    embedding.setModel(model);
                    embedding.setVectorJson(objectMapper.writeValueAsString(vectors.get(index)));
                    embedding.setUpdatedAt(LocalDateTime.now());
                    embeddingRepository.save(embedding);
                    saved++;
                }
            } catch (GeminiException exception) {
                log.warn("Embedding lô {} chunk lỗi ({}) – bỏ qua lô này", batch.size(), exception.getKind());
            } catch (Exception exception) {
                log.warn("Embedding lô {} chunk lỗi ({}) – bỏ qua lô này", batch.size(), exception.getClass().getSimpleName());
            }
        }
        return saved;
    }

    /** Văn bản đem đi embed: tiêu đề tài liệu + nội dung chunk (cắt bớt cho vừa giới hạn model). */
    static String textOf(KnowledgeChunk chunk) {
        String title = chunk.getDocument() == null ? "" : chunk.getDocument().getTitle();
        String text = (title == null ? "" : title) + "\n" + (chunk.getContent() == null ? "" : chunk.getContent());
        text = text.trim();
        return text.length() <= MAX_EMBEDDING_CHARS ? text : text.substring(0, MAX_EMBEDDING_CHARS);
    }

    private static List<Long> idsOf(List<KnowledgeChunk> chunks) {
        return chunks.stream().map(KnowledgeChunk::getId).toList();
    }

    /** Tài liệu còn được AI dùng: đã duyệt, chưa lưu trữ, đang bật và danh mục đang bật. */
    static boolean isUsable(KnowledgeDocument document) {
        return document != null && "APPROVED".equals(document.getStatus()) && document.getDeletedAt() == null
                && document.isActive() && (document.getCategory() == null || document.getCategory().isActive());
    }

    /** Đọc vector đã lưu; dữ liệu hỏng trả null thay vì ném lỗi. */
    public double[] vectorOf(KnowledgeChunkEmbedding embedding) {
        if (embedding == null || embedding.getVectorJson() == null || embedding.getVectorJson().isBlank()) return null;
        try {
            return objectMapper.readValue(embedding.getVectorJson(), double[].class);
        } catch (Exception exception) {
            log.warn("Vector embedding của chunk {} hỏng ({}) – bỏ qua", embedding.getChunk() == null ? null : embedding.getChunk().getId(),
                    exception.getClass().getSimpleName());
            return null;
        }
    }

    /** Cosine similarity; vector rỗng/lệch chiều/không hữu hạn trả 0. */
    public static double cosine(double[] left, double[] right) {
        if (left == null || right == null || left.length == 0 || left.length != right.length) return 0;
        double dot = 0;
        double leftNorm = 0;
        double rightNorm = 0;
        for (int index = 0; index < left.length; index++) {
            dot += left[index] * right[index];
            leftNorm += left[index] * left[index];
            rightNorm += right[index] * right[index];
        }
        if (!(leftNorm > 0) || !(rightNorm > 0)) return 0;
        double score = dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
        return Double.isFinite(score) ? score : 0;
    }
}
