-- Bộ dữ liệu mẫu cho khu vực Admin: danh mục bệnh thật + kho tri thức chuẩn WHO.
-- Chạy trong DB health_assistant. An toàn chạy nhiều lần:
--   * xóa bệnh/tài liệu mẫu giả (AA, HH01 ...) đã tạo tay,
--   * bỏ qua tài liệu đã có (kiểm tra theo file_sha256).
--
-- Nguồn nội dung: WHO Guidelines on Physical Activity and Sedentary Behaviour (2020),
-- WHO Healthy diet fact sheet, WHO HEARTS (huyết áp), WHO phòng ngừa đái tháo đường type 2,
-- WHO recommendation on antenatal care, WHO Guidelines for weight management.
-- Đây là tóm tắt biên soạn nội bộ, KHÔNG phải bản sao nguyên văn tài liệu của WHO.

USE health_assistant;
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ============================================================
-- 0. Dọn dữ liệu giả
-- ============================================================
DELETE FROM doctor_diseases WHERE code IN ('AA', 'HH01');

UPDATE user_profiles SET disease_codes = NULL WHERE disease_codes IN ('AA', 'HH01');
UPDATE kb_documents SET disease_code = NULL, updated_at = NOW(6) WHERE disease_code IN ('AA', 'HH01');
UPDATE doctor_review_requests SET disease_codes = NULL WHERE disease_codes IN ('AA', 'HH01');

-- ============================================================
-- 1. Danh mục bệnh thật (mã theo tiếng Anh, tên tiếng Việt)
-- ============================================================
INSERT IGNORE INTO doctor_diseases
    (code, name, specialty, description, symptoms, causes, risk_factors, care_guidance, reference_source,
     severity, doctor_required, roadmap_confirmation_required, ai_allowed, priority, special_instructions,
     active, updated_by, updated_at)
VALUES
('HYPERTENSION', 'Tăng huyết áp', 'Tim mạch',
 'Huyết áp tâm thu >= 140 mmHg hoặc tâm trương >= 90 mmHg đo nhiều lần. Đa số không triệu chứng nên dễ bỏ sót.',
 'Thường không triệu chứng; đau đầu, chóng mặt, hoa mắt khi huyết áp rất cao; khó thở, đau ngực, chảy máu cam nếu nặng.',
 'Không rõ nguyên nhân (nguyên phát) phần lớn; thứ phát do bệnh thận, hẹp động mạch thận, hormone, thuốc.',
 'Tuổi cao, tiền sử gia đình, thừa cân, ăn nhiều muối, ít vận động, rượu, thuốc lá, đái tháo đường.',
 'Đo và ghi lại huyết áp định kỳ, giảm muối dưới 5g/ngày, vận động 150 phút/tuần nếu không có chống chỉ định, không hút thuốc, duy trì thuốc theo chỉ định bác sĩ. Dừng vận động khi huyết áp >= 180/110 hoặc có đau ngực, khó thở.',
 'WHO HEARTS - Hypertension',
 'HIGH', b'1', b'1', b'1', 80,
 'Không cho phép bài tập cường độ mạnh, nín thở gắng sức hoặc tập quá sức khi huyết áp chưa ổn định.',
 b'1', 1, NOW()),

('TYPE2_DIABETES', 'Đái tháo đường type 2', 'Nội tiết',
 'Tăng đường huyết mạn do đề kháng insulin. Cần theo dõi lâu dài để phòng biến chứng tim mạch, thận, mắt, thần kinh.',
 'Khát nhiều, tiểu nhiều, mệt, sút cân, chậm lành vết thương; giai đoạn đầu có thể không triệu chứng.',
 'Kết hợp di truyền và lối sống: thừa cân, ăn nhiều đường/tinh bột nhanh, ít vận động, tuổi cao.',
 'Béo bụng, tiền sử gia đình, tiền đái tháo đường thai kỳ, tăng huyết áp, rối loạn lipid.',
 'Kiểm soát khẩu phần tinh bột, ưu tiên rau và đạm, vận động đều (đi bộ sau ăn giúp giảm đường huyết), khám định kỳ HbA1c. Mang theo đường nhanh khi tập để xử lý hạ đường huyết; không tập khi đường huyết quá cao kèm ceton.',
 'WHO - Diabetes fact sheet',
 'HIGH', b'1', b'1', b'1', 80,
 'Cảnh báo hạ đường huyết khi tập nặng hoặc dùng insulin.',
 b'1', 1, NOW()),

('OBESITY', 'Thừa cân - béo phì', 'Nội tiết',
 'BMI >= 25 là thừa cân, >= 30 là béo phì (WHO). Tăng nguy cơ tim mạch, đái tháo đường, khớp, ngưng thở khi ngủ.',
 'Thường kèm mệt, khó thở khi gắng sức, đau khớp, ngủ ngáy.',
 'Cân bằng năng lượng dương kéo dài, môi trường thực phẩm siêu chế biến, ít vận động, yếu tố hormone hoặc thuốc.',
 'Lối sống ít vận động, chế độ ăn nhiều năng lượng, tiền sử gia đình, rối loạn giấc ngủ.',
 'Mục tiêu giảm cân vừa phải 0,5-1 kg/tuần, kết hợp vận động 150-300 phút/tuần và kháng lực 2 lần/tuần, ngủ đủ. Ưu tiên thay đổi bền vững hơn là ăn kiêng khắt khe.',
 'WHO - Obesity and overweight fact sheet',
 'MEDIUM', b'0', b'0', b'1', 50, NULL,
 b'1', 1, NOW()),

('KNEE_OA', 'Thoái hóa khớp gối', 'Cơ xương khớp',
 'Thoái hóa sụn khớp gối gây đau và cứng khớp, thường tăng theo tuổi và cân nặng.',
 'Đau gối khi leo cầu thang hoặc sau ngồi lâu, cứng khớp buổi sáng dưới 30 phút, tiếng lạo xạo, sưng nhẹ.',
 'Mòn sụn theo thời gian, chấn thương khớp, tải trọng lớn, cơ yếu.',
 'Tuổi cao, nữ sau mãn kinh, thừa cân, chấn thương gối trước đây, nghề nghiệp phải quỳ nhiều.',
 'Tập cơ đùi và cơ mông nhẹ đều, bơi/đạp xe thay cho chạy nhiều, giữ cân nặng hợp lý, tránh ngồi xổm sâu và bật nhảy nếu đau. Đau tăng kéo dài cần khám bác sĩ.',
 'WHO - Osteoarthritis is not inevitable',
 'MEDIUM', b'0', b'0', b'1', 50,
 'Tránh bài nhảy, chạy dốc, squat sâu khi đang đau.',
 b'1', 1, NOW()),

('ASTHMA', 'Hen phế quản', 'Hô hấp',
 'Viêm mạn đường thở gây co thắt từng đợt, khò khè và khó thở khi gặp tác nhân kích thích.',
 'Khò khè, ho đêm, khó thở, nặng ngực; nặng hơn khi gắng sức, dị ứng, cảm cúm.',
 'Cơ địa dị ứng, yếu tố di truyền, tác nhân môi trường (bụi, phấn hoa, lạnh, khói).',
 'Tiền sử gia đình, dị ứng, hút thuốc, ô nhiễm không khí.',
 'Khởi động kỹ và tập từ từ để tránh co thắt khi gắng sức, mang thuốc giãn phế quản theo chỉ định. Dừng ngay khi khó thở tăng, thuốc cấp cứu không hiệu quả thì cần cấp cứu.',
 'WHO - Asthma fact sheet',
 'HIGH', b'1', b'1', b'1', 70,
 'Không tập khi đang lên cơn hen cấp.',
 b'1', 1, NOW()),

('ANEMIA', 'Thiếu máu', 'Huyết học',
 'Giảm huyết sắc tố do thiếu sắt (phổ biến nhất), thiếu vitamin B12/folate hoặc bệnh mạn tính.',
 'Mệt, da niêm nhạt, chóng mặt khi đứng lên, hồi hộp, khó thở khi gắng sức.',
 'Thiếu sắt trong khẩu phần, mất máu kinh nguyệt hoặc tiêu hóa, kém hấp thu, mang thai.',
 'Phụ nữ, chế độ ăn ít thịt, bệnh tiêu hóa, mang thai.',
 'Ăn thực phẩm giàu sắt kèm vitamin C, tránh trà/cà phê ngay sau bữa ăn, khám tìm nguyên nhân nếu kéo dài. Tập nhẹ và ngồi nghỉ khi chóng mặt.',
 'WHO - Anaemia guidance',
 'MEDIUM', b'0', b'0', b'1', 50, NULL,
 b'1', 1, NOW()),

('DEPRESSION', 'Trầm cảm', 'Tâm thần',
 'Rối loạn khí sắc kéo dài trên 2 tuần ảnh hưởng ăn, ngủ và sinh hoạt hằng ngày.',
 'Buồn kéo dài, mất hứng thú, mệt, rối loạn ngủ và ăn, khó tập trung; có thể có ý tưởng tự hại.',
 'Kết hợp yếu tố tâm lý, môi trường và sinh học.',
 'Biến cố lớn, cô đơn, bệnh mạn tính, tiền sử gia đình.',
 'Vận động đều là biện pháp hỗ trợ có bằng chứng, kèm ngủ đủ và kết nối xã hội. Ý tưởng tự hại cần hỗ trợ chuyên môn ngay.',
 'WHO - Depression fact sheet',
 'HIGH', b'1', b'1', b'1', 70,
 'Nếu có ý tưởng tự hại, ưu tiên thông tin hỗ trợ khẩn cấp thay vì lộ trình tập.',
 b'1', 1, NOW()),

('PREGNANCY', 'Thai kỳ - chăm sóc trước sinh', 'Sản phụ khoa',
 'Giai đoạn cần điều chỉnh vận động và dinh dưỡng theo khuyến nghị chăm sóc trước sinh.',
 'Thay đổi kinh nguyệt, mệt, buồn nôn, thay đổi cân nặng.',
 '—',
 'Thiếu máu, tăng huyết áp, đái tháo đường thai kỳ.',
 'Vận động cường độ vừa 150 phút/tuần nếu thai kỳ bình thường và bác sĩ không chống chỉ định, tránh môn có nguy cơ té ngã hoặc đụng chạm, tránh nằm ngửa lâu sau 3 tháng đầu. Dinh dưỡng đủ sắt, acid folic, canxi theo hướng dẫn.',
 'WHO - Antenatal care recommendations',
 'MEDIUM', b'1', b'1', b'1', 70,
 'Luôn tham vấn bác sĩ sản khoa trước khi tạo lộ trình tập.',
 b'1', 1, NOW());

-- ============================================================
-- 2. Kho tri thức chuẩn WHO (TRAINING / NUTRITION / COACH)
-- ============================================================
SET @exercise = (SELECT category_id FROM kb_categories WHERE code = 'EXERCISE');
SET @nutrition = (SELECT category_id FROM kb_categories WHERE code = 'NUTRITION');
SET @food = (SELECT category_id FROM kb_categories WHERE code = 'FOOD');
SET @planning = (SELECT category_id FROM kb_categories WHERE code = 'PLANNING');
SET @adaptation = (SELECT category_id FROM kb_categories WHERE code = 'ADAPTATION');
SET @safety = (SELECT category_id FROM kb_categories WHERE code = 'SAFETY');

-- ------------------------------------------------------------
-- 2.1 Vận động theo WHO
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-guidelines-physical-activity-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 5, NOW(6), 1,
       'Khuyến nghị của WHO về vận động thể lực theo nhóm tuổi, giới hạn hành vi ít vận động và cách tăng dần an toàn.',
       'text/markdown', 'GUIDELINE',
       'Khuyến nghị vận động theo WHO: tổng quan, người lớn, trẻ em và thanh thiếu niên, người cao tuổi và thai phụ, cách tăng dần.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-physical-activity.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-pa-', UUID()),
       'Vận động thể lực theo WHO - khuyến nghị theo nhóm tuổi', NOW(6), @exercise, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Vận động thể lực là yếu tố quan trọng phòng ngừa bệnh tim mạch, đái tháo đường type 2, ung thư phổ biến và trầm cảm. WHO khuyến nghị tất cả người lớn nên vận động đều đặn và giảm thời gian ngồi lâu. Nguyên tắc: bất kỳ vận động nào cũng tốt hơn không có, nhiều hơn thì lợi ích lớn hơn, và nên tăng dần theo thời gian.' AS content
  UNION ALL SELECT 1, 'Người lớn 18-64 tuổi: 150-300 phút vận động cường độ vừa mỗi tuần hoặc 75-150 phút cường độ mạnh, kết hợp hoạt động tăng cường cơ bắp từ 2 ngày/tuần. Có thể chia nhỏ 10-30 phút mỗi lần. Cường độ vừa là mức còn nói chuyện được nhưng không hát được.'
  UNION ALL SELECT 2, 'Trẻ em và thanh thiếu niên 5-17 tuổi: trung bình 60 phút/ngày vận động vừa đến mạnh, gồm hoạt động tăng cường cơ và xương ít nhất 3 ngày/tuần. Trẻ dưới 5 tuổi cần ít nhất 180 phút vận động mỗi ngày cho trẻ 1-4 tuổi, và vận động thường xuyên cho trẻ dưới 1 tuổi.'
  UNION ALL SELECT 3, 'Người từ 65 tuổi: 150-300 phút vận động vừa hoặc 75-150 phút mạnh mỗi tuần, kèm bài giữ thăng bằng 3 ngày/tuần để phòng té ngã và tăng cường cơ 2 ngày/tuần. Phụ nữ mang thai và sau sinh: 150 phút vừa mỗi tuần nếu không có chống chỉ định của bác sĩ. Người có bệnh mạn tính vẫn nên vận động trong mức phù hợp.'
  UNION ALL SELECT 4, 'Cách tăng dần: tuần 1-2 đi bộ 10-15 phút, 2-3 lần/tuần; thêm 5 phút mỗi tuần cho tới 30 phút/lần; sau 4-6 tuần thêm bài kháng lực 2 buổi/tuần. Dấu hiệu phải dừng: đau ngực, chóng mặt, khó thở bất thường, đau nhói khớp. Người có bệnh nền nên hỏi bác sĩ trước khi bắt đầu chương trình mới.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.2 Chế độ ăn lành mạnh theo WHO
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-healthy-diet-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 5, NOW(6), 1,
       'Nguyên tắc chế độ ăn lành mạnh: rau củ, trái cây, đạm đa dạng, giới hạn đường, muối, chất béo trans và đồ uống có cồn.',
       'text/markdown', 'GUIDELINE',
       'Chế độ ăn lành mạnh theo WHO: thành phần nên ăn, giới hạn cần tránh, nhãn dinh dưỡng và cách áp dụng hằng ngày.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-healthy-diet.md', b'1', 'World Health Organization',
       'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', 'APPROVED', CONCAT('seed-who-diet-', UUID()),
       'Chế độ ăn lành mạnh theo WHO - nguyên tắc và giới hạn', NOW(6), @nutrition, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Chế độ ăn lành mạnh theo WHO giúp phòng ngừa suy dinh dưỡng và các bệnh không lây. Nên ăn đa dạng: ngũ cốc nguyên hạt, khoai, rau, trái cây, đậu, đạm từ thịt nạc, cá, trứng, sữa và các loại hạt. Lượng năng lượng cần cân với nhu cầu để duy trì cân nặng hợp lý.' AS content
  UNION ALL SELECT 1, 'Giới hạn muối: dưới 5g/ngày (khoảng 1 thìa cà phê), ưu tiên thực phẩm tươi, xem nhãn để biết natri. Đường tự do dưới 10% năng lượng, tốt hơn là dưới 5% (khoảng 25g/ngày). Chất béo chiếm tối đa 30% năng lượng, ưu tiên dầu thực vật, cá; tránh chất béo trans và thực phẩm siêu chế biến.'
  UNION ALL SELECT 2, 'Trái cây và rau: ít nhất 400g/ngày (khoảng 5 phần), có thể gồm rau luộc, canh, trái cây tươi thay vì nước ép. Ưu tiên nước sạch thay cho đồ uống có đường. Không uống rượu là lựa chọn tốt nhất cho sức khỏe; nếu có uống, hạn chế tối đa.'
  UNION ALL SELECT 3, 'Trẻ em và phụ nữ cần chú ý: sữa mẹ hoàn toàn trong 6 tháng đầu cho trẻ sơ sinh; phụ nữ mang thai cần đủ sắt, acid folic, canxi. Người cao tuổi cần đủ đạm để giữ cơ.'
  UNION ALL SELECT 4, 'Áp dụng thực tế: mỗi bữa 1/2 đĩa rau và trái cây, 1/4 đạm, 1/4 ngũ cốc nguyên hạt; đọc nhãn dinh dưỡng trước khi mua; nấu tại nhà để kiểm soát muối và dầu; đi khám nếu sụt cân hoặc thèm ăn bất thường.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.3 An toàn khi vận động
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-activity-safety-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'An toàn khi vận động: khởi động, tín hiệu phải dừng, người có bệnh nền, phòng té ngã và xử lý chấn thương nhẹ.',
       'text/markdown', 'GUIDELINE',
       'An toàn khi vận động theo hướng dẫn WHO: chuẩn bị, dấu hiệu dừng, nhóm nguy cơ cao và xử lý đau nhẹ.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-activity-safety.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-safety-', UUID()),
       'An toàn khi vận động - khởi động, dấu hiệu dừng và nhóm nguy cơ', NOW(6), @safety, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Trước khi tập: khởi động 5-10 phút (đi bộ nhanh, xoay khớp, động tác nhẹ cho nhóm cơ sắp dùng), uống đủ nước, mang giày phù hợp và chọn nơi an toàn. Người mới nên bắt đầu ở cường độ nhẹ rồi tăng dần, không tăng quá 10% khối lượng mỗi tuần.' AS content
  UNION ALL SELECT 1, 'Phải dừng tập ngay khi: đau ngực, khó thở bất thường, chóng mặt hoa mắt, tim đập không đều, đau nhói ở khớp hoặc lưng, tê tay chân, vã mồ hôi lạnh. Nghỉ ngơi và tìm hỗ trợ y tế nếu các triệu chứng không giảm; đau ngực kéo dài trên 10 phút cần cấp cứu.'
  UNION ALL SELECT 2, 'Người có bệnh nền: bệnh tim mạch, tăng huyết áp chưa kiểm soát, đái tháo đường, hen, bệnh khớp, mang thai, người trên 70 tuổi hoặc mới ốm dậy nên hỏi bác sĩ trước khi bắt đầu chương trình mới. Không tập nặng khi đang sốt, mất nước hoặc vừa uống rượu.'
  UNION ALL SELECT 3, 'Phòng té ngã cho người cao tuổi: tập giữ thăng bằng (đứng một chân có bám), có ghế hoặc tay vịn gần đó, sàn không trơn. Đau cơ nhẹ 24-48 giờ sau tập là bình thường; nghỉ, giãn cơ và giảm cường độ buổi sau. Đau kéo dài trên 1 tuần cần khám bác sĩ.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.4 Vận động với bệnh mạn tính
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-activity-chronic-disease-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Điều chỉnh vận động khi có tăng huyết áp, đái tháo đường, hen, bệnh khớp, thừa cân hoặc trầm cảm.',
       'text/markdown', 'GUIDELINE',
       'Vận động với bệnh mạn tính: nguyên tắc chung, tim mạch và huyết áp, đái tháo đường, khớp và hen.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-activity-chronic-disease.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-chronic-', UUID()),
       'Vận động khi có bệnh mạn tính - điều chỉnh theo tình trạng', NOW(6), @adaptation, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Nguyên tắc chung: người có bệnh mạn tính vẫn được hưởng lợi từ vận động nếu bệnh đang ổn định. Bắt đầu ở cường độ nhẹ, tăng chậm, ưu tiên hoạt động ít tác động khớp như đi bộ, đạp xe, bơi. Ghi lại phản ứng cơ thể sau mỗi buổi để điều chỉnh.' AS content
  UNION ALL SELECT 1, 'Tăng huyết áp: vận động sức bền vừa 30 phút, 5 ngày/tuần giúp hạ huyết áp. Không nín thở gắng sức, không tập nếu huyết áp >= 180/110, dừng khi đau đầu dữ dội hoặc đau ngực. Đái tháo đường: kiểm tra đường huyết trước buổi tập dài, mang đường nhanh phòng hạ đường huyết, chú ý bàn chân và giày.'
  UNION ALL SELECT 2, 'Bệnh khớp: tập nhẹ đều quanh khớp, tránh bật nhảy và squat sâu khi đau, xen kẽ ngày nghỉ. Hen: khởi động kỹ, tập nơi ấm, mang thuốc cắt cơn theo chỉ định; bơi có thể dễ chịu hơn chạy trong không khí lạnh. Thừa cân: chọn đi bộ, bơi để giảm tải khớp gối và cổ chân.'
  UNION ALL SELECT 3, 'Trầm cảm và stress: vận động đều đặn giúp cải thiện khí sắc; mục tiêu nhỏ dễ đạt (10 phút đi bộ mỗi ngày) hiệu quả hơn mục tiêu quá tham vọng. Khi có ý tưởng tự hại, cần liên hệ gấp người thân hoặc cơ sở y tế, không dựa vào tập luyện.'
) s WHERE @doc IS NOT NULL AND NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc);

-- ------------------------------------------------------------
-- 2.5 Xây dựng lộ trình tập tuần
-- ------------------------------------------------------------
SET @sha = SHA2('HealthAssistant who-training-plan-v1', 256);
INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code, active, row_version)
SELECT 4, NOW(6), 1,
       'Mẫu lộ trình tập 7 ngày cho người mới, xen kẽ sức bền và kháng lực, phù hợp khuyến nghị 150 phút/tuần của WHO.',
       'text/markdown', 'GUIDELINE',
       'Lộ trình tập tuần theo WHO: nguyên tắc cấu trúc, mẫu cho người mới, theo dõi tiến độ.',
       @sha, 0, 'CC BY-NC-SA 3.0 IGO (tóm tắt nội bộ)', 'WHO-training-plan.md', b'1', 'World Health Organization',
       'https://www.who.int/publications/i/item/9789240015128', 'APPROVED', CONCAT('seed-who-plan-', UUID()),
       'Lộ trình tập 7 ngày cho người mới theo khuyến nghị WHO', NOW(6), @planning, NULL, b'1', 0
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL);
SET @doc = (SELECT document_id FROM kb_documents WHERE file_sha256 = @sha COLLATE utf8mb4_unicode_ci AND deleted_at IS NULL ORDER BY document_id LIMIT 1);

INSERT INTO kb_chunks (chunk_index, content, document_id) SELECT s.idx, s.content, @doc FROM (
  SELECT 0 AS idx, 'Nguyên tắc cấu trúc tuần tập: tổng 150 phút vận động vừa, 2 buổi kháng lực, 1-2 ngày nghỉ hoặc vận động nhẹ. Không tập hai nhóm cơ lớn liên tiếp ở cường độ nặng trong hai ngày liền. Luôn có 5-10 phút khởi động và 5 phút giãn cơ.' AS content
  UNION ALL SELECT 1, 'Mẫu cho người mới: thứ 2 đi bộ nhanh 30 phút; thứ 3 kháng lực toàn thân 30 phút (squat, đẩy ngực, kéo cáp, plank); thứ 4 đi bộ hoặc đạp xe nhẹ 30 phút; thứ 5 kháng lực 30 phút; thứ 6 vận động yêu thích 30 phút (bơi, nhảy dây nhẹ); chủ nhật nghỉ hoặc giãn cơ 15 phút.'
  UNION ALL SELECT 2, 'Tiến độ 4 tuần: tuần 1-2 giữ nguyên thời lượng để làm quen; tuần 3 thêm 5 phút mỗi buổi sức bền; tuần 4 tăng nhẹ khối lượng kháng lực (thêm 1 hiệp hoặc 2 rep). Ghi lại cảm nhận 1-10 sau mỗi buổi; nếu trên 8 là quá sức, nếu dưới 4 là tăng nhẹ.'
  UNION ALL SELECT 3, 'Theo dõi tiến độ: dùng nhật ký hoặc ứng dụng để ghi số bước, số buổi tập và giấc ngủ. Đặt mục tiêu tuần dễ đạt, thưởng cho sự đều đặn hơn là cường độ. Ngưng lộ trình và hỏi bác sĩ nếu xuất hiện đau ngực, khó thở, chóng mặt hoặc đau khớp kéo dài.'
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
    SHA2('HealthAssistant who-guidelines-physical-activity-v1', 256),
    SHA2('HealthAssistant who-healthy-diet-v1', 256),
    SHA2('HealthAssistant who-activity-safety-v1', 256),
    SHA2('HealthAssistant who-activity-chronic-disease-v1', 256),
    SHA2('HealthAssistant who-training-plan-v1', 256)
  );

SELECT 'Seed hoàn tất: bệnh thật + 5 tài liệu WHO.' AS message;
