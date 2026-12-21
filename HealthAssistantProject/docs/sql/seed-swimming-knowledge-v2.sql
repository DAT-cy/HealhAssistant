-- Hướng dẫn bơi lội nội bộ (bản tóm tắt chia đoạn cho kho RAG).
-- Nguồn đầy đủ: docs/knowledge/Swimming-Training-Guide.md
-- Tài liệu nội bộ (INTERNAL) đã duyệt sẵn, thuộc danh mục Bài tập (EXERCISE) và kho TRAINING.
SET NAMES utf8mb4;

INSERT INTO kb_documents
    (chunk_count, created_at, created_by, description, detected_mime, document_type, extracted_text,
     file_sha256, file_size_bytes, license_name, original_filename, rights_confirmed, source_organization,
     source_url, status, storage_key, title, updated_at, category_id, disease_code)
VALUES
    (6, NOW(6), 3,
     'Kỹ thuật bơi ếch, bơi sải, thở đúng, an toàn trước khi xuống nước và cách tăng khối lượng tập. Biên soạn theo CDC, American Red Cross và WHO.',
     'text/markdown', 'GUIDELINE',
     'Hướng dẫn bơi lội an toàn cho người mới và người đã biết bơi. Nội dung đầy đủ ở docs/knowledge/Swimming-Training-Guide.md.',
     SHA2('HealthAssistant swimming guide v3', 256), 0, 'Internal - bien soan noi bo',
     'Swimming-Training-Guide.md', b'1', 'Health Assistant (biên soạn theo CDC, American Red Cross, WHO)',
     NULL, 'APPROVED', CONCAT('seed-swimming-', UUID()),
     'Hướng dẫn bơi lội an toàn (kỹ thuật, an toàn, tiến tới)',
     NOW(6), 3, NULL);

SET @doc = (SELECT MAX(document_id) FROM kb_documents);

INSERT INTO kb_chunks (chunk_index, content, document_id) VALUES
(0,
 'An toàn trước khi xuống nước: chỉ bơi ở nơi có cứu hộ, không bơi một mình ở sông, biển, hồ khi chưa rõ dòng chảy. Người mới nên đứng ở mức nước ngực và bám thành bể. Khởi động 5-10 phút (xoay vai, cổ tay, giãn ngực và lưng dưới, đá chân nhẹ), tạt nước lên ngực và mặt trước khi vào. Không bơi ngay sau khi ăn quá no (chờ khoảng 1 giờ), khi sốt, đau ngực, chóng mặt hoặc vừa uống rượu. Dừng ngay nếu lạnh run, chuột rút, khó thở hoặc đuối sức: nổi ngửa thả lỏng và gọi hỗ trợ.',
 @doc),
(1,
 'Thở đúng khi bơi: thở ra dưới nước bằng mũi/miệng, hít vào nhanh khi quay mặt lên hoặc sang bên. Không nín thở quá lâu; nhịp thở đều quan trọng hơn quãng bơi. Lỗi thường gặp: hít vào quá lâu, thở ra hết khi mặt còn dưới nước gây hụt hơi.',
 @doc),
(2,
 'Bơi ếch phù hợp người mới: thân nằm ngang, tay duỗi trước, đầu nhìn xuống đáy bể; kéo tay về phía ngực đồng thời co chân, hít vào khi ngực nâng lên; duỗi tay ra trước rồi đá chân theo vòng tròn và khép lại, thở ra dưới nước. Lỗi thường gặp: đá chân quá rộng, gối gập nhiều gây đau lưng dưới, hít thở muộn. Người có vấn đề cổ, vai, lưng dưới nên bắt đầu nhẹ với biên độ nhỏ.',
 @doc),
(3,
 'Bơi sải (freestyle) để nâng thể lực: thân xoay nhẹ quanh trục dọc, đầu trung lập nhìn xuống; tay vào nước luân phiên, kéo dài dưới thân rồi đẩy ra sau cạnh hông; quay mặt sang bên thở mỗi 3-5 nhịp tay; đá chân nhỏ, đều từ hông. Lỗi thường gặp: ngẩng đầu để thở, tay qua chéo đường giữa, đá chân từ gối. Đau vai thì giảm số kéo hoặc dùng phao kẹp chân để tập riêng tay. Bơi ngửa (backstroke) hỗ trợ hồi phục: nằm ngửa, thở đều, hông nổi gần mặt nước, bàn tay vào nước ngón út trước.',
 @doc),
(4,
 'Tăng khối lượng tập: tuần 1-2 bơi 15-20 phút/buổi, 2 buổi/tuần, nghỉ 30-60 giây giữa các quãng 25-50 m; tuần 3-4 bơi 25-30 phút, 3 buổi/tuần, xen 1 quãng nhanh sau mỗi 3 quãng nhẹ; sau 4 tuần khỏe thì 30-45 phút/buổi, cường độ vừa đủ để còn nói ngắn được (tương ứng khuyến nghị WHO 150 phút vận động vừa mỗi tuần). Luôn khởi động nhẹ đầu buổi và thả lỏng cuối buổi bằng 1-3 quãng bơi chậm rồi giãn cơ.',
 @doc),
(5,
 'Lợi ích và lưu ý sức khỏe: bơi là vận động sức bền toàn thân ít tác động lên khớp, tốt cho tim mạch, hô hấp và hồi phục. Người có bệnh tim mạch, tăng huyết áp, hen suyễn nên hỏi bác sĩ trước, bơi nhẹ và để thuốc hít cạnh bể nếu có. Đau vai, cổ, lưng dưới: giảm biên độ, tập ít hơn, dừng khi đau tăng. Uống đủ nước và dùng kem chống nắng nếu bơi ngoài trời.',
 @doc);

UPDATE kb_documents SET file_size_bytes = (
    SELECT COALESCE(SUM(CHAR_LENGTH(content)), 0) FROM kb_chunks WHERE document_id = @doc
) WHERE document_id = @doc;
