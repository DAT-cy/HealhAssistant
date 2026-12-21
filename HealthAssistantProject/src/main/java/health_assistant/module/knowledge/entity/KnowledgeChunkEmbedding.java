package health_assistant.module.knowledge.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Vector embedding của một đoạn trích (kb_chunks) để tìm kiếm ngữ nghĩa (RAG).
 * Mỗi chunk chỉ có tối đa một embedding; vector lưu dạng JSON trong MEDIUMTEXT.
 */
@Entity
@Table(name = "kb_chunk_embeddings")
@Getter
@Setter
@NoArgsConstructor
public class KnowledgeChunkEmbedding {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "embedding_id")
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "chunk_id", nullable = false, unique = true)
    private KnowledgeChunk chunk;

    /** Model đã tạo vector (vd. text-embedding-004) – đổi model thì phải tạo lại. */
    @Column(nullable = false, length = 80)
    private String model;

    /** Vector dạng mảng JSON, vd. [0.12,-0.03,...]. */
    @Column(name = "vector_json", nullable = false, columnDefinition = "MEDIUMTEXT")
    private String vectorJson;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public KnowledgeChunkEmbedding(KnowledgeChunk chunk, String model, String vectorJson) {
        this.chunk = chunk;
        this.model = model;
        this.vectorJson = vectorJson;
    }
}
