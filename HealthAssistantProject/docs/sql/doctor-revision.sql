-- Nghiệp vụ 2: điều chỉnh theo góp ý của bác sĩ.
-- Dev dùng ddl-auto: update nên các cột dưới đây tự tạo; chạy script này cho môi trường tắt auto-update.

ALTER TABLE doctor_review_requests
    ADD COLUMN revision_started_at DATETIME NULL,
    ADD COLUMN revision_summary TEXT NULL;

ALTER TABLE doctor_reviews
    ADD COLUMN structured_note TEXT NULL;

-- Mỗi yêu cầu cũ chỉ có tối đa một bản điều chỉnh thay thế (chặn tạo trùng khi bấm Thử lại nhiều lần).
CREATE UNIQUE INDEX ux_doctor_review_requests_previous ON doctor_review_requests (previous_request_id);

-- Hội thoại bổ sung thông tin giữa bác sĩ và người dùng, riêng cho từng yêu cầu.
CREATE TABLE review_messages (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id     BIGINT      NOT NULL,
    sender_role    VARCHAR(10) NOT NULL,
    sender_user_id BIGINT      NULL,
    content        TEXT        NOT NULL,
    created_at     DATETIME(6) NOT NULL,
    INDEX idx_review_messages_request (request_id, created_at),
    CONSTRAINT fk_review_messages_request FOREIGN KEY (request_id) REFERENCES doctor_review_requests (id)
);
