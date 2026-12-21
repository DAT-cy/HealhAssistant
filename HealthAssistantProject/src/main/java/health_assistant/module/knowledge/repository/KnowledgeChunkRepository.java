package health_assistant.module.knowledge.repository;

import health_assistant.module.knowledge.entity.KnowledgeChunk;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/**
 * Mọi truy vấn RAG chỉ lấy tài liệu đã duyệt, chưa lưu trữ và đang dùng
 * (d.active = true), thuộc danh mục đang dùng (c.active = true).
 */
public interface KnowledgeChunkRepository extends JpaRepository<KnowledgeChunk, Long> {
    List<KnowledgeChunk> findAllByDocumentIdOrderByChunkIndexAsc(Long documentId);

    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true and c.code in ('NUTRITION', 'FOOD')",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true and c.code in ('NUTRITION', 'FOOD')")
    List<KnowledgeChunk> findApprovedNutritionChunks(Pageable pageable);

    /** Chỉ tài liệu của module dinh dưỡng (hoặc tài liệu dùng chung chưa gắn module). */
    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true "
            + "and c.code in ('NUTRITION', 'FOOD') and (c.module = :module or c.module is null)",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true "
                    + "and c.code in ('NUTRITION', 'FOOD') and (c.module = :module or c.module is null)")
    List<KnowledgeChunk> findApprovedNutritionChunks(@Param("module") String module, Pageable pageable);

    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true")
    List<KnowledgeChunk> findAllApprovedChunks(Pageable pageable);

    /** Giới hạn kho tài liệu theo module (kèm tài liệu dùng chung). */
    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true "
            + "and (c.module = :module or c.module is null)",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and c.active = true "
                    + "and (c.module = :module or c.module is null)")
    List<KnowledgeChunk> findAllApprovedChunks(@Param("module") String module, Pageable pageable);

    @Query("select c from KnowledgeChunk c join fetch c.document d join fetch d.category cat where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and cat.active = true")
    List<KnowledgeChunk> findAllApprovedWithDocument();

    /** Bộ truy xuất của một module chỉ thấy tài liệu thuộc module đó (và tài liệu dùng chung). */
    @Query("select c from KnowledgeChunk c join fetch c.document d join fetch d.category cat where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and cat.active = true "
            + "and (cat.module = :module or cat.module is null)")
    List<KnowledgeChunk> findApprovedWithDocumentByModule(@Param("module") String module);

    @Query("select c from KnowledgeChunk c join fetch c.document d join fetch d.category cat where d.status = 'APPROVED' and d.deletedAt is null and d.active = true and cat.active = true and d.diseaseCode in :codes order by d.id, c.chunkIndex")
    List<KnowledgeChunk> findApprovedByDiseaseCodes(@Param("codes") Collection<String> codes);

    void deleteAllByDocumentId(Long documentId);
}
