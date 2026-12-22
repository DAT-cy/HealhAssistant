USE health_assistant;

-- Nutrition Roadmap (BA-Nutrition-Roadmap.md). Hibernate ddl-auto=update cũng tạo được các bảng này;
-- file này để môi trường chạy bằng Docker init có schema đầy đủ ngay từ đầu.
CREATE TABLE IF NOT EXISTS nutrition_roadmaps (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    name VARCHAR(160) NOT NULL,
    type VARCHAR(20) NOT NULL,
    goal VARCHAR(500) NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT', -- DRAFT, ACTIVE, PAUSED, COMPLETED, ENDED_EARLY, CANCELLED
    source VARCHAR(30) NOT NULL DEFAULT 'AI',
    prompt_version VARCHAR(40) NULL,
    model_version VARCHAR(80) NULL,
    profile_snapshot LONGTEXT NULL,
    generation_context TEXT NULL,
    end_reason VARCHAR(500) NULL,
    activated_at DATETIME NULL,
    ended_at DATETIME NULL,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    KEY idx_nutrition_roadmaps_user_status (user_id, status),
    KEY idx_nutrition_roadmaps_dates (user_id, start_date, end_date),
    CONSTRAINT fk_nutrition_roadmaps_user FOREIGN KEY (user_id) REFERENCES tbl_users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_documents (
    id BIGINT NOT NULL AUTO_INCREMENT,
    roadmap_id BIGINT NOT NULL,
    document_id BIGINT NOT NULL,
    document_title VARCHAR(255) NOT NULL,
    chunk_references TEXT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_nutrition_roadmap_document (roadmap_id, document_id),
    CONSTRAINT fk_nutrition_roadmap_documents_roadmap FOREIGN KEY (roadmap_id) REFERENCES nutrition_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_baselines (
    id BIGINT NOT NULL AUTO_INCREMENT,
    roadmap_id BIGINT NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    photo_storage_key VARCHAR(300) NOT NULL,
    photo_filename VARCHAR(255) NULL,
    photo_mime VARCHAR(120) NULL,
    note VARCHAR(500) NULL,
    recorded_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_nutrition_roadmap_baseline (roadmap_id),
    CONSTRAINT fk_nutrition_roadmap_baselines_roadmap FOREIGN KEY (roadmap_id) REFERENCES nutrition_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_endlines (
    id BIGINT NOT NULL AUTO_INCREMENT,
    roadmap_id BIGINT NOT NULL,
    weight_kg DECIMAL(5,2) NOT NULL,
    photo_storage_key VARCHAR(300) NOT NULL,
    photo_filename VARCHAR(255) NULL,
    photo_mime VARCHAR(120) NULL,
    note VARCHAR(500) NULL,
    recorded_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_nutrition_roadmap_endline (roadmap_id),
    CONSTRAINT fk_nutrition_roadmap_endlines_roadmap FOREIGN KEY (roadmap_id) REFERENCES nutrition_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_days (
    id BIGINT NOT NULL AUTO_INCREMENT,
    roadmap_id BIGINT NOT NULL,
    day_index INT NOT NULL,
    roadmap_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'UPCOMING',
    focus VARCHAR(500) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_nutrition_roadmap_day_date (roadmap_id, roadmap_date),
    KEY idx_nutrition_roadmap_days_date (roadmap_date, status),
    CONSTRAINT fk_nutrition_roadmap_days_roadmap FOREIGN KEY (roadmap_id) REFERENCES nutrition_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_meals (
    id BIGINT NOT NULL AUTO_INCREMENT,
    day_id BIGINT NOT NULL,
    meal_type VARCHAR(20) NOT NULL,
    meal_time VARCHAR(5) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    selected_option_id BIGINT NULL,
    selected_at DATETIME NULL,
    completed_at DATETIME NULL,
    skipped_reason VARCHAR(300) NULL,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_nutrition_roadmap_meal (day_id, meal_type),
    CONSTRAINT fk_nutrition_roadmap_meals_day FOREIGN KEY (day_id) REFERENCES nutrition_roadmap_days(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_meal_options (
    id BIGINT NOT NULL AUTO_INCREMENT,
    meal_id BIGINT NOT NULL,
    option_index INT NOT NULL,
    name VARCHAR(180) NOT NULL,
    description VARCHAR(500) NULL,
    recipe_json LONGTEXT NOT NULL,
    calories_kcal DECIMAL(8,2) NULL,
    protein_g DECIMAL(8,2) NULL,
    carbohydrates_g DECIMAL(8,2) NULL,
    fat_g DECIMAL(8,2) NULL,
    source_title VARCHAR(255) NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    KEY idx_nutrition_meal_options_meal (meal_id),
    CONSTRAINT fk_nutrition_meal_options_meal FOREIGN KEY (meal_id) REFERENCES nutrition_roadmap_meals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nutrition_roadmap_evaluations (
    id BIGINT NOT NULL AUTO_INCREMENT,
    roadmap_id BIGINT NOT NULL,
    evaluation_json LONGTEXT NOT NULL,
    model_version VARCHAR(80) NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    KEY idx_nutrition_roadmap_evaluations_roadmap (roadmap_id),
    CONSTRAINT fk_nutrition_roadmap_evaluations_roadmap FOREIGN KEY (roadmap_id) REFERENCES nutrition_roadmaps(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
