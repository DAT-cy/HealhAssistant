USE health_assistant;

-- Vector embedding của từng đoạn trích tri thức (RAG ngữ nghĩa).
-- Chạy an toàn nhiều lần: CREATE TABLE IF NOT EXISTS.
CREATE TABLE IF NOT EXISTS kb_chunk_embeddings (
    embedding_id BIGINT NOT NULL AUTO_INCREMENT,
    chunk_id     BIGINT NOT NULL,
    model        VARCHAR(80) NOT NULL,
    vector_json  MEDIUMTEXT NOT NULL,
    updated_at   DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (embedding_id),
    UNIQUE KEY uk_kb_chunk_embeddings_chunk (chunk_id),
    CONSTRAINT fk_kb_chunk_embeddings_chunk FOREIGN KEY (chunk_id)
        REFERENCES kb_chunks (chunk_id) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;
