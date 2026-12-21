USE health_assistant;

-- Danh mục bộ môn thể thao do Admin quản lý (bước 5 tạo lộ trình lấy danh sách từ đây).
-- Hibernate ddl-auto=update cũng tạo được bảng; file này để môi trường chạy bằng Docker init có sẵn dữ liệu.
CREATE TABLE IF NOT EXISTS sport_catalog (
    id BIGINT NOT NULL AUTO_INCREMENT,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    activity_type VARCHAR(20) NOT NULL,
    keywords VARCHAR(500) NULL,
    icon VARCHAR(60) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_sport_catalog_code (code),
    KEY idx_sport_catalog_active (is_active, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO sport_catalog (code, name, activity_type, keywords, icon, sort_order, is_active) VALUES
    ('RUNNING',   'Chạy bộ',         'RUNNING',  'chay bo,chay,running,runner,jog,marathon',                 'walk',     1, TRUE),
    ('GYM',       'Gym',             'GYM',      'gym,ta,khang luc,strength,resistance,weight training',     'barbell',  2, TRUE),
    ('WALKING',   'Đi bộ',           'WALKING',  'di bo,walking,walk',                                      'footsteps',3, TRUE),
    ('STRENGTH',  'Sức mạnh',        'STRENGTH', 'suc manh,khang luc,strength,resistance',                   'fitness',  4, TRUE),
    ('MOBILITY',  'Giãn cơ / Yoga',   'MOBILITY', 'gian co,mobility,stretch,flexibility,yoga,pilates',        'body',     5, TRUE),
    ('SWIMMING',  'Bơi lội',          'OTHER',    'boi loi,boi,swim,swimming',                                'water',    6, TRUE),
    ('JUMP_ROPE', 'Nhảy dây',         'OTHER',    'nhay day,day nhay,jump rope,skipping rope',                'infinite', 7, TRUE);

-- Tài liệu tri thức gắn bộ môn (ALL = áp dụng mọi bộ môn); bảng do Hibernate tạo nên chỉ thêm cột khi đã có.
SET @db = DATABASE();
SET @add_sport_code = IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'kb_documents' AND column_name = 'sport_code') = 0,
    'ALTER TABLE kb_documents ADD COLUMN sport_code VARCHAR(40) NULL',
    'SELECT 1');
PREPARE stmt FROM @add_sport_code; EXECUTE stmt; DEALLOCATE PREPARE stmt;
