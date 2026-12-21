-- Bộ dữ liệu admin mở rộng (phần 2): thêm bệnh thật + tài liệu tri thức chuẩn WHO.
-- Chạy sau seed-admin-who-dataset.sql. An toàn chạy nhiều lần:
--   * bệnh dùng INSERT IGNORE theo mã duy nhất,
--   * tài liệu bỏ qua nếu file_sha256 đã có.
--
-- Nội dung là tóm tắt biên soạn nội bộ theo các ấn phẩm công khai của WHO
-- (physical activity, healthy diet, HEARTS, diabetes, obesity, falls prevention,
--  sleep/mental health, low back pain, COPD, osteoporosis, alcohol, tobacco).
-- KHÔNG phải bản sao nguyên văn tài liệu của WHO.

USE health_assistant;
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================
-- 1. Thêm bệnh thật
-- ============================================================
INSERT IGNORE INTO doctor_diseases
    (code, name, specialty, description, symptoms, causes, risk_factors, care_guidance, reference_source,
     severity, doctor_required, roadmap_confirmation_required, ai_allowed, priority, special_instructions,
     active, updated_by, updated_at)
VALUES
('LOW_BACK_PAIN', 'Đau lưng dưới', 'Cơ xương khớp',
 'Đau thắt lưng không đặc hiệu thường tự cải thiện trong vài tuần; vận động nhẹ giúp hồi phục nhanh hơn nghỉ hoàn toàn.',
 'Đau âm ỉ hoặc nhói ở thắt lưng, cứng khi ngồi lâu, hạn chế cúi/nâng.',
 'Căng cơ, nâng vật sai tư thế, ngồi lâu, ít vận động; đôi khi do thoát vị đĩa đệm.',
 'Nâng nặng, ngồi lâu, thừa cân, tuổi trung niên.',
 'Giữ vận động nhẹ (đi bộ, bài tăng cường cơ thân), tránh nằm nghỉ kéo dài, đổi tư thế khi ngồi. Cờ đỏ cần khám ngay: yếu hai chân, rối loạn đại tiểu tiện, đau sau chấn thương nặng, sụt cân không rõ nguyên nhân, sốt.',
 'WHO - Low back pain fact sheet',
 'MEDIUM', b'0', b'0', b'1', 50,
 'Tránh deadlift nặng, gập lưng tải nặng khi đang đau cấp.',
 b'1', 1, NOW()),

('DYSLIPIDEMIA', 'Rối loạn lipid máu', 'Tim mạch',
 'LDL-cholesterol cao, HDL thấp hoặc triglycerid cao làm tăng nguy cơ xơ vữa và bệnh tim mạch.',
 'Thường không triệu chứng; phát hiện qua xét nghiệm máu.',
 'Di truyền, ăn nhiều chất béo bão hòa/trans, ít vận động, đái tháo đường, béo bụng.',
 'Tiền sử gia đình, thừa cân, hút thuốc, đái tháo đường, tăng huyết áp.',
 'Giảm mỡ bão hòa và thực phẩm chiên, tăng cá, đậu, rau và ngũ cốc nguyên hạt, vận động 150 phút/tuần, kiểm tra lại xét nghiệm theo hẹn bác sĩ.',
 'WHO - HEARTS technical package',
 'MEDIUM', b'1', b'1', b'1', 60, NULL,
 b'1', 1, NOW()),

('OSTEOPOROSIS', 'Loãng xương', 'Cơ xương khớp',
 'Giảm khối lượng và chất lượng xương, dễ gãy khi té ngã nhẹ.',
 'Thường không triệu chứng; đau lưng, giảm chiều cao, gãy xương sau té nhẹ.',
 'Mãn kinh, thiếu canxi và vitamin D, ít vận động chịu tải, thuốc corticoid lâu dài.',
 'Nữ sau mãn kinh, người cao tuổi, hút thuốc, nhẹ cân.',
 'Bài chịu tải vừa (đi bộ, kháng lực nhẹ), đủ canxi và vitamin D, phòng té ngã tại nhà, tham vấn bác sĩ về tầm soát. Tránh gập xoay mạnh thân khi tập.',
 'WHO - Osteoporosis guidance',
 'MEDIUM', b'1', b'1', b'1', 60,
 'Ưu tiên bài giữ thăng bằng và kháng lực nhẹ; tránh động tác xoay/gập mạnh có nguy cơ nén đốt sống.',
 b'1', 1, NOW()),

('COPD', 'Bệnh phổi tắc nghẽn mạn tính', 'Hô hấp',
 'Giới hạn luồng khí mạn tính, thường do thuốc lá, gây khó thở khi gắng sức.',
 'Ho có đàm kéo dài, khó thở khi đi bộ/leo thang, thở khò khè, đợt cấp khi nhiễm trùng.',
 'Hút thuốc lá, khói bụi nghề nghiệp, ô nhiễm không khí, nhiễm trùng hô hấp khi nhỏ.',
 'Hút thuốc, nghề nghiệp tiếp xúc bụi, tiền sử hen.',
 'Tập thở môi chu, thở bụng, tập sức bền nhẹ có nghỉ, mang thuốc dãn phế quản theo chỉ định, tránh khói bụi. Dừng khi khó thở tăng hoặc thuốc không đỡ.',
 'WHO - COPD',
 'HIGH', b'1', b'1', b'1', 70,
 'Không tập ngoài trời khi ô nhiễm cao hoặc trời lạnh gắt.',
 b'1', 1, NOW()),

('CHRONIC_KIDNEY_DISEASE', 'Bệnh thận mạn', 'Thận - Tiết niệu',
 'Giảm chức năng thận kéo dài trên 3 tháng, cần kiểm soát huyết áp, đường huyết và thuốc dùng.',
 'Mệt, phù nhẹ, tiểu ít hoặc tiểu đêm, huyết áp cao; giai đoạn đầu thường không triệu chứng.',
 'Đái tháo đường, tăng huyết áp, viêm cầu thận, thuốc độc thận.',
 'Đái tháo đường, tăng huyết áp, tiền sử gia đình, tuổi cao.',
 'Kiểm soát huyết áp và đường huyết, không tự dùng thuốc đau kháng viêm kéo dài, ăn nhạt theo hướng dẫn, vận động vừa sức, khám định kỳ. Bù nước phù hợp khi tập.',
 'WHO - Kidney health guidance',
 'HIGH', b'1', b'1', b'1', 70, NULL,
 b'1', 1, NOW()),

('GOUT', 'Gout', 'Cơ xương khớp',
 'Viêm khớp do tinh thể urat, thường cấp tính ở ngón chân cái.',
 'Đau dữ dội, sưng nóng đỏ khớp về đêm, thường ngón chân cái, cổ chân, gối.',
 'Acid uric cao do di truyền, thịt đỏ hải sản rượu bia, thuốc lợi tiểu, bệnh thận.',
 'Nam trung niên, béo phì, uống rượu, thừa cân, bệnh thận.',
 'Trong cơn cấp: nghỉ, chườm mát, tránh rượu và bài tập tải khớp đau; ngoài cơn: duy trì cân nặng hợp lý, uống đủ nước, vận động vừa. Tham vấn bác sĩ về thuốc giảm acid uric.',
 'WHO - Rheumatic conditions guidance',
 'MEDIUM', b'1', b'0', b'1', 50,
 'Không tập luyện khớp đang viêm cấp; tránh mất nước.',
 b'1', 1, NOW()),

('INSOMNIA', 'Mất ngủ', 'Tâm thần',
 'Khó đi vào giấc ngủ, khó duy trì hoặc thức dậy sớm ảnh hưởng ban ngày, kéo dài trên 3 tuần.',
 'Khó ngủ, ngủ không sâu, mệt ban ngày, giảm tập trung.',
 'Stress, lo âu, màn hình ban đêm, cà phê, rượu, đau mạn tính, thay đổi giờ sinh hoạt.',
 'Lịch làm ca, lo âu/trầm cảm, ngáy/ngưng thở khi ngủ.',
 'Vệ sinh giấc ngủ: giờ ngủ thức cố định, phòng tối mát, tránh cà phê sau 14h và màn hình 1 giờ trước ngủ, vận động ban ngày nhưng không quá gần giờ ngủ.',
 'WHO - Sleep and mental health guidance',
 'MEDIUM', b'0', b'0', b'1', 50, NULL,
 b'1', 1, NOW()),

('ANXIETY', 'Lo âu', 'Tâm thần',
 'Lo lắng quá mức kéo dài, khó kiểm soát, ảnh hưởng sinh hoạt.',
 'Bồn chồn, căng cơ, tim đập nhanh, khó tập trung, rối loạn giấc ngủ, lo sợ kéo dài.',
 'Kết hợp yếu tố tâm lý, môi trường và sinh học.',
 'Stress mạn tính, tiền sử gia đình, caffeine nhiều, bệnh mạn tính.',
 'Thở chậm, vận động đều nhẹ, giảm caffeine, chia nhỏ mục tiêu, kết nối người thân. Lo âu nặng hoặc kéo dài cần hỗ trợ chuyên môn.',
 'WHO - Anxiety disorders fact sheet',
 'MEDIUM', b'1', b'0', b'1', 50, NULL,
 b'1', 1, NOW());

-- ============================================================
-- 2. Tài liệu tri thức WHO bổ sung
-- ============================================================
SET @exercise = (SELECT category_id FROM kb_categories WHERE code = 'EXERCISE');
SET @nutrition = (SELECT category_id FROM kb_categories WHERE code = 'NUTRITION');
SET @food = (SELECT category_id FROM kb_categories WHERE code = 'FOOD');
SET @planning = (SELECT category_id FROM kb_categories WHERE code = 'PLANNING');
SET @adaptation = (SELECT category_id FROM kb_categories WHERE code = 'ADAPTATION');
SET @safety = (SELECT category_id FROM kb_categories WHERE code = 'SAFETY');

-- ------------------------------------------------------------
-- 2.1 Khởi động và giãn cơ an toàn (TRAINING)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-warmup-cooldown-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Khởi động trước tập và thả lỏng sau tập: thời lượng, nội dung, lỗi thường gặp theo khuyến nghị vận động của WHO.',
       'text/markdown', 'GUIDELINE',
       'Khởi động và giãn cơ an toàn: mục đích, khởi động động, giãn cơ sau tập, lỗi thường gặp.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-warmup-cooldown.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-warmup-', UUID()),
       'Khởi động và giãn cơ an toàn - trước và sau buổi tập', NOW(6), @exercise, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Mục đích khởi động: tăng nhịp tim và nhiệt độ cơ từ từ, chuẩn bị khớp và giảm nguy cơ chấn thương. Nên khởi động 5-10 phút, chủ yếu là vận động động nhẹ toàn thân thay vì giãn tĩnh kéo dài trước khi tập nặng.' AS content
  UNION ALL SELECT 1, 'Mẫu khởi động: 2-3 phút đi bộ nhanh hoặc đạp xe nhẹ, sau đó xoay khớp cổ, vai, hông, gối, cổ chân mỗi hướng 8-10 lần, thêm 1 hiệp nhẹ bài sắp tập (ví dụ squat không tạ 12 lần). Với bài chạy, thêm vài đoạn chạy chậm tăng dần.'
  UNION ALL SELECT 2, 'Sau tập: 5 phút thả lỏng bằng vận động nhẹ (đi bộ chậm) rồi giãn cơ tĩnh 20-30 giây mỗi nhóm cơ vừa tập, thở đều. Uống nước, không giãn tới mức đau nhói.'
  UNION ALL SELECT 3, 'Lỗi thường gặp: bỏ khởi động khi vội, giãn tĩnh quá lâu trước bài nặng làm giảm lực, nhún nảy khi giãn, tập ngay sau bữa ăn lớn. Nếu có bệnh khớp hoặc tim mạch, khởi động dài hơn và chậm hơn.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.2 Kháng lực cho người mới (TRAINING)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-strength-start-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Tập tăng cường cơ cho người mới: 2 buổi/tuần theo WHO, chọn bài, số hiệp-lần, tăng tải và hồi phục.',
       'text/markdown', 'GUIDELINE',
       'Kháng lực cho người mới: nguyên tắc, bài cơ bản, liều lượng, tăng tải và hồi phục.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-strength-start.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-strength-', UUID()),
       'Kháng lực cho người mới - 2 buổi mỗi tuần theo WHO', NOW(6), @exercise, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'WHO khuyến nghị hoạt động tăng cường cơ từ 2 ngày/tuần cho người lớn. Người mới nên chọn 5-6 bài cho toàn thân: squat, đẩy ngực, kéo lưng, gập háng, gập bụng hoặc plank, mỗi bài 2 hiệp 8-12 lần với trọng lượng còn kiểm soát được form.' AS content
  UNION ALL SELECT 1, 'Chọn mức tạ: 2 hiệp cuối thấy khó nhưng kỹ thuật vẫn chuẩn (RPE 6-8). Nếu làm được trên 15 lần dễ dàng, tăng tạ; nếu dưới 8 lần mà form xấu, giảm tạ. Nghỉ 60-120 giây giữa hiệp với bài đa khớp, 45-60 giây với bài cô lập.'
  UNION ALL SELECT 2, 'Tăng tải (progressive overload): khi đủ số hiệp-lần mục tiêu 2 buổi liên tiếp, tăng tạ 2,5-5% hoặc thêm 1-2 lần, chỉ tăng một yếu tố mỗi tuần. Deload 40-60% khối lượng một tuần sau 4-6 tuần tập nặng.'
  UNION ALL SELECT 3, 'Hồi phục: ngủ 7-9 giờ, ăn đủ đạm và tinh bột toàn phần, nghỉ 48 giờ cho cùng nhóm cơ. Đau cơ nhẹ 24-48 giờ là bình thường; đau khớp nhói, tê tay chân hoặc yếu sức bất thường là dấu hiệu phải dừng và hỏi chuyên gia.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.3 Phòng té ngã cho người cao tuổi (TRAINING / SAFETY)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-falls-prevention-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Phòng té ngã ở người từ 65 tuổi: bài giữ thăng bằng, an toàn tại nhà, khi nào cần hỗ trợ y tế.',
       'text/markdown', 'GUIDELINE',
       'Phòng té ngã: vì sao quan trọng, bài tập thăng bằng, an toàn môi trường, xử lý sau té.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-falls-prevention.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-falls-', UUID()),
       'Phòng té ngã cho người cao tuổi - bài thăng bằng và an toàn', NOW(6), @safety, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Té ngã là nguyên nhân chấn thương phổ biến ở người từ 65 tuổi, có thể gây gãy xương và giảm vận động. WHO khuyến nghị tập giữ thăng bằng ít nhất 3 ngày/tuần, kết hợp bài tăng cường cơ, và điều chỉnh môi trường sống.' AS content
  UNION ALL SELECT 1, 'Bài thăng bằng gợi ý: đứng một chân (bám ghế nếu cần) 10-20 giây mỗi bên; đi kiểu gót chạm mũi (tandem walk) 10 bước; đứng nhón gót 10 lần; đứng lên ngồi xuống ghế 8-12 lần. Luôn có ghế hoặc tay vịn gần đó.'
  UNION ALL SELECT 2, 'An toàn tại nhà: dọn dây điện, thảm trơn, đủ ánh sáng, tay vịn cầu thang và phòng tắm, mang giày chống trượt, không mang dép lê lỏng. Kiểm tra thị lực và thuốc gây chóng mặt với bác sĩ.'
  UNION ALL SELECT 3, 'Sau khi té: đau đầu dữ dội, nôn, lẫn, đau hông không đứng được, chảy máu hoặc đau ngực thì cần đi khám/cấp cứu ngay. Té không thương tích vẫn nên ghi lại hoàn cảnh để chỉnh môi trường và hỏi bác sĩ về nguy cơ.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.4 Ăn nhạt khi tăng huyết áp (NUTRITION / FOOD - WHO HEARTS)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-salt-hypertension-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Giảm muối và chế độ ăn hỗ trợ kiểm soát huyết áp theo gói WHO HEARTS.',
       'text/markdown', 'GUIDELINE',
       'Ăn nhạt khi tăng huyết áp: mục tiêu muối, thực phẩm giàu kali, cách đọc nhãn, mẹo giảm muối.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-salt-hypertension.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/salt-reduction', 'APPROVED', CONCAT('seed-who-salt-', UUID()),
       'Ăn nhạt và kiểm soát tăng huyết áp (WHO HEARTS)', NOW(6), @food, 'HYPERTENSION', b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'WHO khuyến nghị giảm muối dưới 5g/ngày (khoảng 2g natri) cho người lớn. Phần lớn muối đến từ thực phẩm chế biến và nước mắm, không chỉ từ muối nêm khi nấu, nên cần xem nhãn và hạn chế đồ ăn mặn sẵn.' AS content
  UNION ALL SELECT 1, 'Cách giảm muối: bớt nước mắm và hạt nêm theo từng bữa, dùng tiêu, chanh, tỏi, ớt, hành thay vị mặn, chọn sản phẩm có natri thấp, rửa ít nước chấm. Một muỗng nước mắm (15ml) đã chứa khoảng 2-3g muối.'
  UNION ALL SELECT 2, 'Thực phẩm giàu kali: chuối, khoai lang, đậu, rau xanh, cam. Người có bệnh thận cần hỏi bác sĩ trước khi tăng kali. Chế độ ăn kiểu Địa Trung Hải (rau, đậu, cá, dầu thực vật) được khuyến khích cho tim mạch.'
  UNION ALL SELECT 3, 'Kiểm soát huyết áp gồm: đo định kỳ và ghi lại, giảm muối, vận động 150 phút/tuần, không hút thuốc, uống thuốc đúng giờ theo chỉ định, giảm rượu và duy trì cân nặng. Không tự ngừng thuốc khi thấy huyết áp bình thường.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.5 Dinh dưỡng cho đái tháo đường type 2 (NUTRITION / FOOD)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-diabetes-diet-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Chọn thực phẩm và sắp bữa cho người đái tháo đường type 2: tinh bột chậm, chất xơ, đạm, thứ tự ăn và theo dõi.',
       'text/markdown', 'GUIDELINE',
       'Dinh dưỡng cho đái tháo đường: nguyên tắc chung, tinh bột, thứ tự bữa ăn, theo dõi đường huyết.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-diabetes-diet.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/diabetes', 'APPROVED', CONCAT('seed-who-diabetes-', UUID()),
       'Dinh dưỡng cho người đái tháo đường type 2', NOW(6), @food, 'TYPE2_DIABETES', b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Nguyên tắc chung: ăn đều bữa, hạn chế đồ uống có đường và bánh kẹo, ưu tiên rau, đậu, ngũ cốc nguyên hạt, cá và đạm nạc. Không cần cắt hoàn toàn tinh bột, nhưng chọn loại tiêu hóa chậm và khẩu phần vừa phải.' AS content
  UNION ALL SELECT 1, 'Tinh bột: thay cơm trắng bằng gạo lứt/khoai/bắp một phần, mỗi bữa chính khoảng 1 chén nhỏ vừa với nhu cầu. Chất xơ từ rau, đậu giúp làm chậm tăng đường huyết. Hạn chế nước ép trái cây, ưu tiên trái cây nguyên quả.'
  UNION ALL SELECT 2, 'Thứ tự ăn: rau và đạm trước, tinh bột sau; đi bộ 10-15 phút sau bữa ăn giúp giảm đường huyết sau ăn. Tránh ăn no rồi tập mạnh ngay; mang đường nhanh khi vận động để phòng hạ đường huyết.'
  UNION ALL SELECT 3, 'Theo dõi: ghi đường huyết trước và sau bữa khi đổi thực đơn, chú ý dấu hiệu hạ đường huyết (run tay, vã mồ hôi, chóng mặt, hoa mắt) và xử lý bằng 15g đường nhanh rồi đo lại sau 15 phút. Tái khám theo hẹn để kiểm tra HbA1c.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.6 Quản lý cân nặng bền vững (NUTRITION)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-weight-management-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Quản lý cân nặng theo WHO: mục tiêu thực tế, khẩu phần, vận động, giấc ngủ và khi nào cần tư vấn y tế.',
       'text/markdown', 'GUIDELINE',
       'Quản lý cân nặng: mục tiêu hợp lý, chọn thực phẩm, vận động, giấc ngủ và dấu hiệu bất thường.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-weight-management.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight', 'APPROVED', CONCAT('seed-who-weight-', UUID()),
       'Quản lý cân nặng bền vững theo WHO', NOW(6), @nutrition, 'OBESITY', b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Mục tiêu hợp lý: giảm 5-10% cân nặng trong 3-6 tháng đã mang lại lợi ích rõ cho huyết áp, đường huyết và mỡ máu. Giảm nhanh hơn 0,5-1 kg/tuần kéo dài thường khó duy trì và dễ giảm cơ.' AS content
  UNION ALL SELECT 1, 'Khẩu phần: nửa đĩa rau và trái cây, một phần tư đạm, một phần tư ngũ cốc nguyên hạt; uống nước thay đồ ngọt; ăn chậm; hạn chế thực phẩm siêu chế biến và đồ chiên. Không bỏ bữa sáng để bù.'
  UNION ALL SELECT 2, 'Vận động: 150-300 phút vừa/tuần kèm kháng lực 2 lần/tuần để giữ cơ. Tăng dần số bước chân, chọn hoạt động mình thích để duy trì lâu dài. Ngủ 7-9 giờ giúp kiểm soát thèm ăn.'
  UNION ALL SELECT 3, 'Cần tư vấn y tế khi: sụt cân không rõ nguyên nhân, thừa cân kèm khó thở/ngưng thở khi ngủ, hoặc có bệnh tim, thận, đái tháo đường đang dùng thuốc trước khi ăn kiêng nghiêm ngặt. Tránh chế độ ăn cực đoan thiếu dưỡng chất.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.7 Giấc ngủ và sức khỏe tinh thần (COACH / ADAPTATION)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-sleep-mental-health-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Giấc ngủ và sức khỏe tinh thần: vệ sinh giấc ngủ, vận động hỗ trợ khí sắc, khi nào cần hỗ trợ chuyên môn.',
       'text/markdown', 'GUIDELINE',
       'Giấc ngủ và sức khỏe tinh thần: nhu cầu ngủ, vệ sinh giấc ngủ, vận động và khí sắc, dấu hiệu cần hỗ trợ.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-sleep-mental-health.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response', 'APPROVED', CONCAT('seed-who-sleep-', UUID()),
       'Giấc ngủ và sức khỏe tinh thần - vệ sinh giấc ngủ và vận động', NOW(6), @adaptation, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Người lớn cần khoảng 7-9 giờ ngủ. Thiếu ngủ kéo dài liên quan tới tăng cân, huyết áp cao, giảm tập trung và tăng lo âu. Ngủ đủ là phần của lối sống lành mạnh ngang với dinh dưỡng và vận động.' AS content
  UNION ALL SELECT 1, 'Vệ sinh giấc ngủ: giờ ngủ và thức cố định kể cả cuối tuần, phòng tối mát yên tĩnh, tránh caffeine sau 14h, không rượu để dễ ngủ, tránh màn hình 1 giờ trước ngủ, ngủ trưa ngắn dưới 30 phút nếu cần.'
  UNION ALL SELECT 2, 'Vận động ban ngày giúp ngủ sâu hơn nhưng tránh tập nặng sát giờ ngủ. Thở chậm 4-6 (hít 4 giây, thở 6 giây) vài phút có thể giúp dễ ngủ. Viết ra việc cần làm để giảm suy nghĩ lặp lại.'
  UNION ALL SELECT 3, 'Cần hỗ trợ chuyên môn khi: mất ngủ trên 3 tuần ảnh hưởng ban ngày, ngáy to kèm ngưng thở, buồn kéo dài, lo âu nặng, hoặc có ý tưởng tự hại. Tại trường hợp ý tưởng tự hại cần liên hệ ngay người thân hoặc cơ sở y tế khẩn cấp.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.8 Rượu bia, thuốc lá (COACH / PLANNING)
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-alcohol-tobacco-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Tác động của rượu bia và thuốc lá, cách giảm dần và hỗ trợ cai theo WHO.',
       'text/markdown', 'GUIDELINE',
       'Rượu bia và thuốc lá: rủi ro, ngưỡng khuyến nghị, cách giảm, hỗ trợ cai.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-alcohol-tobacco.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/tobacco', 'APPROVED', CONCAT('seed-who-alcohol-', UUID()),
       'Rượu bia, thuốc lá và lối sống - rủi ro và cách giảm', NOW(6), @planning, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Thuốc lá gây ung thư, bệnh tim mạch, đột quỵ và bệnh phổi mạn tính; không có mức hút an toàn. Cai thuốc mang lại lợi ích ngay trong vài tuần: dễ thở hơn, giảm nguy cơ tim mạch. WHO khuyến nghị bỏ hoàn toàn và tránh khói thuốc thụ động.' AS content
  UNION ALL SELECT 1, 'Hỗ trợ cai thuốc: đặt ngày cai, bỏ thuốc/gạt tàn thuốc, tránh tình huống hút, thay bằng nước, kẹo cao su không đường, đi bộ ngắn khi thèm. Có thể hỏi bác sĩ về thuốc hỗ trợ hoặc liệu pháp thay thế nicotine. Cơn thèm thường qua sau 3-5 phút.'
  UNION ALL SELECT 2, 'Rượu bia: không có mức uống nào hoàn toàn an toàn cho sức khỏe; rủi ro tăng theo số lượng. Nếu uống, giới hạn rất ít và có ngày không uống. Uống nhiều làm tăng huyết áp, bệnh gan, ung thư, lo âu và mất ngủ, tăng nguy cơ té ngã.'
  UNION ALL SELECT 3, 'Giảm rượu: ghi lại số ly mỗi ngày, đổi đồ uống không cồn, không giữ bia rượu trong nhà, nhờ người thân cùng tham gia. Dấu hiệu run tay, vã mồ hôi, lo lắng khi ngừng đột ngột ở người uống nhiều cần hỗ trợ y tế để cai an toàn.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ============================================================
-- 3. Đồng bộ số đoạn và dung lượng
-- ============================================================
UPDATE kb_documents d SET
    chunk_count = (SELECT COUNT(*) FROM kb_chunks c WHERE c.document_id = d.document_id),
    file_size_bytes = (SELECT COALESCE(SUM(CHAR_LENGTH(content)), 0) FROM kb_chunks c WHERE c.document_id = d.document_id),
    updated_at = NOW(6)
WHERE d.deleted_at IS NULL
  AND d.file_sha256 IN (
    SHA2('HealthAssistant who-warmup-cooldown-v1', 256),
    SHA2('HealthAssistant who-strength-start-v1', 256),
    SHA2('HealthAssistant who-falls-prevention-v1', 256),
    SHA2('HealthAssistant who-salt-hypertension-v1', 256),
    SHA2('HealthAssistant who-diabetes-diet-v1', 256),
    SHA2('HealthAssistant who-weight-management-v1', 256),
    SHA2('HealthAssistant who-sleep-mental-health-v1', 256),
    SHA2('HealthAssistant who-alcohol-tobacco-v1', 256)
  );

SELECT 'Seed phần 2 hoàn tất: thêm bệnh và 8 tài liệu WHO.' AS message;
