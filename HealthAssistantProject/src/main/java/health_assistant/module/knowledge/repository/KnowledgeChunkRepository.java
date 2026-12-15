package health_assistant.module.knowledge.repository;

import health_assistant.module.knowledge.entity.KnowledgeChunk;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface KnowledgeChunkRepository extends JpaRepository<KnowledgeChunk, Long> {
    List<KnowledgeChunk> findAllByDocumentIdOrderByChunkIndexAsc(Long documentId);

    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null and c.code in ('NUTRITION', 'FOOD')",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null and c.code in ('NUTRITION', 'FOOD')")
    List<KnowledgeChunk> findApprovedNutritionChunks(Pageable pageable);

    /** Chỉ tài liệu của module dinh dưỡng (hoặc tài liệu dùng chung chưa gắn module). */
    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null "
            + "and c.code in ('NUTRITION', 'FOOD') and (c.module = :module or c.module is null)",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null "
                    + "and c.code in ('NUTRITION', 'FOOD') and (c.module = :module or c.module is null)")
    List<KnowledgeChunk> findApprovedNutritionChunks(@Param("module") String module, Pageable pageable);

    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d where d.status = 'APPROVED' and d.deletedAt is null")
    List<KnowledgeChunk> findAllApprovedChunks(Pageable pageable);

    /** Giới hạn kho tài liệu theo module (kèm tài liệu dùng chung). */
    @Query(value = "select k from KnowledgeChunk k join fetch k.document d join fetch d.category c where d.status = 'APPROVED' and d.deletedAt is null "
            + "and (c.module = :module or c.module is null)",
            countQuery = "select count(k) from KnowledgeChunk k join k.document d join k.category c where d.status = 'APPROVED' and d.deletedAt is null "
                    + "and (c.module = :module or c.module is null)")
    List<KnowledgeChunk> findAllApprovedChunks(@Param("module") String module, Pageable pageable);

    @Query("select c from KnowledgeChunk c join fetch c.document d join fetch d.category cat where d.status = 'APPROVED' and d.deletedAt is null")
    List<KnowledgeChunk> findAllApprovedWithDocument();

    /** Bộ truy xuất của một module chỉ thấy tài liệu thuộc module đó (và tài liệu dùng chung). */
    @Query("select c from KnowledgeChunk c join fetch c.document d join fetch d.category cat where d.status = 'APPROVED' and d.deletedAt is null "
            + "and (cat.module = :module or cat.module is null)")
    List<KnowledgeChunk> findApprovedWithDocumentByModule(@Param("module") String module);

    @Query("select c from KnowledgeChunk c join fetch c.document d where d.status = 'APPROVED' and d.deletedAt is null and d.diseaseCode in :codes order by d.id, c.chunkIndex")
    List<KnowledgeChunk> findApprovedByDiseaseCodes(@Param("codes") Collection<String> codes);

    void deleteAllByDocumentId(Long documentId);
}
