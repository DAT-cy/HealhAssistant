-- Bổ sung cho module tạo/thực hiện lộ trình (ddl-auto=update tự tạo trên môi trường dev).
-- Chạy tay khi cần lên môi trường không bật ddl-auto.

ALTER TABLE roadmap_plan_slots
    ADD COLUMN target_json TEXT NULL,
    ADD COLUMN completion_method VARCHAR(24) DEFAULT 'USER_CONFIRMATION',
    ADD COLUMN verification_status VARCHAR(24) NULL,
    ADD COLUMN verified_at TIMESTAMP NULL,
    ADD COLUMN verified_metrics_json TEXT NULL;

CREATE TABLE roadmap_evidences (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    roadmap_id BIGINT NOT NULL,
    slot_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    image_url VARCHAR(500) NULL,
    image_urls_json TEXT NULL,
    ai_raw_json TEXT NULL,
    extracted_metrics_json TEXT NULL,
    outcome VARCHAR(16) NOT NULL,
    ai_message VARCHAR(600) NULL,
    created_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_roadmap_evidence_slot ON roadmap_evidences (slot_id, created_at);
CREATE INDEX idx_roadmap_evidence_user ON roadmap_evidences (user_id, created_at);

-- Khung đã có trước đây: mặc định người dùng tự xác nhận; chạy bộ/đi bộ vẫn bị chặn hoàn thành trực tiếp
-- cho tới khi có ảnh được AI xác minh (quy tắc dựa trên activity_type, không phụ thuộc cột này).
UPDATE roadmap_plan_slots SET completion_method = 'AI_IMAGE_VERIFICATION'
    WHERE activity_type IN ('RUNNING', 'WALKING');
