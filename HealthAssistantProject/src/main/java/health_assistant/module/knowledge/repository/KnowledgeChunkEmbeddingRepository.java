package health_assistant.module.knowledge.repository;

import health_assistant.module.knowledge.entity.KnowledgeChunkEmbedding;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface KnowledgeChunkEmbeddingRepository extends JpaRepository<KnowledgeChunkEmbedding, Long> {
    Optional<KnowledgeChunkEmbedding> findByChunkId(Long chunkId);

    List<KnowledgeChunkEmbedding> findAllByChunkIdIn(Collection<Long> chunkIds);

    /** Xoá embedding của cả tài liệu (khi lưu trữ / xoá vĩnh viễn). */
    @Modifying
    @Query("delete from KnowledgeChunkEmbedding e where e.chunk.id in "
            + "(select c.id from KnowledgeChunk c where c.document.id = :documentId)")
    void deleteAllByDocumentId(@Param("documentId") Long documentId);
}
