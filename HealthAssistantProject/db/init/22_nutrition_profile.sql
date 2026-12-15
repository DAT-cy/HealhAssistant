USE health_assistant;

-- Hồ sơ dinh dưỡng: dùng chung bảng user_profiles với Hồ sơ sức khỏe để không lặp dữ liệu.
-- Hibernate ddl-auto=update cũng tạo được các cột này; file này để môi trường chạy bằng Docker init
-- có schema đầy đủ ngay từ đầu (chạy an toàn nhiều lần).
SET @db = DATABASE();

SET @add_target_weight = IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'user_profiles' AND column_name = 'target_weight_kg') = 0,
    'ALTER TABLE user_profiles ADD COLUMN target_weight_kg DOUBLE NULL',
    'SELECT 1');
PREPARE stmt FROM @add_target_weight; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_nutrition_goal = IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'user_profiles' AND column_name = 'nutrition_goal') = 0,
    'ALTER TABLE user_profiles ADD COLUMN nutrition_goal VARCHAR(40) NULL',
    'SELECT 1');
PREPARE stmt FROM @add_nutrition_goal; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_food_preferences = IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'user_profiles' AND column_name = 'food_preferences') = 0,
    'ALTER TABLE user_profiles ADD COLUMN food_preferences TEXT NULL',
    'SELECT 1');
PREPARE stmt FROM @add_food_preferences; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @add_dietary_restrictions = IF(
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = @db AND table_name = 'user_profiles' AND column_name = 'dietary_restrictions') = 0,
    'ALTER TABLE user_profiles ADD COLUMN dietary_restrictions TEXT NULL',
    'SELECT 1');
PREPARE stmt FROM @add_dietary_restrictions; EXECUTE stmt; DEALLOCATE PREPARE stmt;
