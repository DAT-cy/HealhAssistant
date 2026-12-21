-- Bổ sung cho module tạo/thực hiện lộ trình (ddl-auto=update tự tạo trên môi trường dev).
-- Chạy tay khi cần lên môi trường không bật ddl-auto.

-- Báo cáo đánh giá cuối kỳ của lộ trình tập luyện (1 báo cáo / lộ trình).
CREATE TABLE roadmap_evaluations (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    roadmap_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    baseline_weight_kg DECIMAL(5,2) NULL,
    final_weight_kg DECIMAL(5,2) NOT NULL,
    weight_change_kg DECIMAL(5,2) NULL,
    weight_photo_url VARCHAR(1000) NULL,
    completion_percent INT NOT NULL,
    early BOOLEAN NOT NULL DEFAULT FALSE,
    score INT NOT NULL,
    summary TEXT NULL,
    evaluation_json LONGTEXT NULL,
    model_version VARCHAR(40) NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE UNIQUE INDEX idx_roadmap_evaluation_roadmap ON roadmap_evaluations (roadmap_id);
CREATE INDEX idx_roadmap_evaluation_user ON roadmap_evaluations (user_id, created_at);
