USE health_assistant;

-- Hướng dẫn WHO 2020 (Physical activity guidelines) chia theo từng bộ môn trong sport_catalog.
-- Mỗi bộ môn một tài liệu đã duyệt, gắn sport_code để AI chỉ dùng đúng tài liệu cho môn đó.
-- Chạy an toàn nhiều lần: chỉ chèn khi chưa có tài liệu cùng tiêu đề.

SET @cat := (SELECT category_id FROM kb_categories WHERE code = 'EXERCISE');
SET @now := NOW(6);

-- 1) CHẠY BỘ -----------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người chạy bộ',
       'Khuyến nghị WHO 2020 về thời lượng, cường độ và cách áp dụng khi chạy bộ.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-chay-bo.md', 'text/markdown', 2200,
       'who2020running00000000000000000000000000000000000000000000000000', 'who-2020/chay-bo.md',
       'WHO 2020: người lớn cần 150-300 phút vận động trung bình hoặc 75-150 phút mạnh mỗi tuần. Chạy bộ là vận động mạnh, tính thời gian chạy vào nhóm mạnh. Người mới bắt đầu nên đi bộ xen chạy.',
       2, 1, @now, @now, 1, @now, b'1', 'RUNNING'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người chạy bộ' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người chạy bộ' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'Mức khuyến nghị của WHO 2020 cho người lớn (18-64 tuổi): mỗi tuần 150-300 phút vận động trung bình, hoặc 75-150 phút vận động mạnh, hoặc kết hợp cả hai. Có thể chia nhỏ trong tuần, mỗi buổi không cần dài. Chạy bộ là vận động mạnh: 1 phút chạy được tính tương đương 2 phút vận động trung bình, nên khoảng 75-150 phút chạy mỗi tuần đã đủ mức khuyến nghị. Người lớn cũng cần tập sức mạnh cho cơ và xương thêm ít nhất 2 ngày mỗi tuần, vì chạy không thay thế được phần này.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng khi chạy: người mới nên khởi đầu bằng đi bộ xen chạy 1-2 phút, tăng dần, tránh tăng tổng thời gian chạy quá nhanh trong vài tuần đầu. Khởi động và thả lỏng nhẹ trước và sau buổi chạy. Chọn giày phù hợp, chạy trên mặt đường bằng phẳng lúc đầu. Dừng và đi bộ nếu đau ngực, khó thở bất thường, chóng mặt hoặc đau khớp tăng dần. Người có bệnh mạn tính nên hỏi bác sĩ trước khi bắt đầu hoặc tăng cường độ. Hạn chế thời gian ngồi lâu, chia nhỏ vận động nhẹ trong ngày.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 2) GYM ---------------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người tập Gym',
       'Khuyến nghị WHO 2020 về tăng cường cơ, xương và tim mạch khi tập gym.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-gym.md', 'text/markdown', 2100,
       'who2020gym000000000000000000000000000000000000000000000000000000', 'who-2020/gym.md',
       'WHO 2020: người lớn cần tăng cường cơ và xương ít nhất 2 ngày mỗi tuần, kèm 150-300 phút vận động trung bình hoặc 75-150 phút mạnh. Tập gym với tạ vừa sức đáp ứng phần tăng cường cơ.',
       2, 1, @now, @now, 1, @now, b'1', 'GYM'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập Gym' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập Gym' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'WHO 2020 khuyến nghị người lớn tập các hoạt động tăng cường cơ và xương với cường độ trung bình hoặc mạnh ít nhất 2 ngày mỗi tuần, vì đây là phần riêng, không thay bằng vận động tim mạch. Tổng vận động mỗi tuần vẫn là 150-300 phút trung bình hoặc 75-150 phút mạnh. Với người từ 65 tuổi, WHO khuyến nghị thêm bài tập đa thành phần (thăng bằng, sức mạnh) ít nhất 3 ngày mỗi tuần để phòng ngã.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng trong buổi gym: khởi động và làm nóng khớp trước khi nâng tạ, chọn mức tạ còn nói chuyện được ở hiệp đầu, tăng dần khối lượng. Xen kẽ ngày tập và ngày nghỉ cho cùng nhóm cơ, giữ kỹ thuật đúng trước khi tăng tạ. Nghỉ đủ giữa các hiệp. Ngưng tập và hỏi nhân viên y tế nếu đau nhói, chóng mặt, tê tay chân. Người có bệnh tim mạch, tăng huyết áp hoặc đau lưng cần được tư vấn trước khi tập tạ nặng.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 3) ĐI BỘ -------------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người đi bộ',
       'Khuyến nghị WHO 2020 và cách áp dụng khi đi bộ.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-di-bo.md', 'text/markdown', 2000,
       'who2020walking00000000000000000000000000000000000000000000000000', 'who-2020/di-bo.md',
       'WHO 2020: người lớn cần 150-300 phút vận động trung bình mỗi tuần. Đi bộ nhanh là vận động trung bình, khoảng 20-60 phút mỗi ngày đáp ứng mức khuyến nghị.',
       2, 1, @now, @now, 1, @now, b'1', 'WALKING'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người đi bộ' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người đi bộ' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'Đi bộ nhanh (nhanh như khi đang vội nhưng vẫn nói chuyện được) thuộc nhóm vận động trung bình. WHO 2020 khuyến nghị 150-300 phút trung bình mỗi tuần cho người lớn, tức khoảng 20-40 phút đi bộ nhanh mỗi ngày là mức phù hợp. Vận động có thể chia thành nhiều đoạn ngắn 5-10 phút trong ngày và vẫn có giá trị như một buổi dài. Người cao tuổi nên thêm bài thăng bằng và sức mạnh 3 ngày mỗi tuần để phòng ngã.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng: chọn lúc trời mát, mang giày êm chân, giữ tư thế đầu thẳng, vai thả lỏng. Tăng tốc độ trước khi tăng thời gian. Đi bộ cũng là lựa chọn an toàn cho người mới tập, người đang kiểm soát bệnh mạn tính hoặc cần phục hồi. Nếu chưa quen, bắt đầu 10 phút mỗi ngày rồi tăng dần 5 phút mỗi tuần. Nghỉ nếu chóng mặt, đau ngực hoặc khó thở quá mức. Giảm thời gian ngồi liên tục bằng cách đứng dậy đi lại vài phút mỗi giờ.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 4) SỨC MẠNH ----------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người tập sức mạnh',
       'Khuyến nghị WHO 2020 về tăng cường cơ, xương và an toàn khi tập sức mạnh.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-suc-manh.md', 'text/markdown', 2100,
       'who2020strength0000000000000000000000000000000000000000000000000', 'who-2020/suc-manh.md',
       'WHO 2020: tăng cường cơ và xương ít nhất 2 ngày mỗi tuần, cường độ trung bình hoặc mạnh, kèm vận động tim mạch 150-300 phút trung bình.',
       2, 1, @now, @now, 1, @now, b'1', 'STRENGTH'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập sức mạnh' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập sức mạnh' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'Tăng cường cơ và xương theo WHO 2020: ít nhất 2 ngày mỗi tuần, cường độ trung bình hoặc mạnh, cho các nhóm cơ lớn (chân, hông, lưng, ngực, vai, bụng). Với người 65 tuổi trở lên, thêm bài đa thành phần nhấn thăng bằng và sức mạnh ít nhất 3 ngày mỗi tuần để phòng ngã. Tập sức mạnh chỉ là phần bổ sung: vẫn cần đủ vận động tim mạch trong tuần.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng an toàn: bắt đầu với tạ nhẹ hoặc trọng lượng cơ thể, 1-3 hiệp mỗi bài, 8-15 lần mỗi hiệp, nghỉ 1-2 phút. Tăng dần theo tuần thay vì nhảy cóc. Thở đều, không nín thở; thở ra khi dùng lực. Ngưng khi đau nhói hoặc chóng mặt. Người tăng huyết áp nên tránh nín thở và tạ quá nặng. Người có bệnh tim, bệnh khớp hoặc đang mang thai cần được tư vấn trước khi tập nặng.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 5) GIÃN CƠ / YOGA -----------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người tập giãn cơ / Yoga',
       'Khuyến nghị WHO 2020 về thăng bằng, linh hoạt và mức vận động khi tập yoga.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-gian-co-yoga.md', 'text/markdown', 2000,
       'who2020mobility0000000000000000000000000000000000000000000000000', 'who-2020/gian-co-yoga.md',
       'WHO 2020: giãn cơ hỗ trợ linh hoạt nhưng không thay được 150-300 phút vận động trung bình mỗi tuần. Yoga mạnh hoặc vinyasa có thể tính một phần là vận động trung bình.',
       2, 1, @now, @now, 1, @now, b'1', 'MOBILITY'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập giãn cơ / Yoga' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người tập giãn cơ / Yoga' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'WHO 2020 không đặt mức riêng cho giãn cơ; bài giãn cơ giúp linh hoạt và thư giãn nhưng không thay thế vận động tim mạch 150-300 phút trung bình mỗi tuần. Yoga có thể vừa mang lại lợi ích thăng bằng, vừa tính là vận động trung bình nếu buổi tập đủ nhịp, liên tục (ví dụ vinyasa, flow mạnh). Yoga nhẹ, thở và giữ tư thế được xem là phần bổ trợ. Người 65 tuổi trở lên nên thêm bài thăng bằng 3 ngày mỗi tuần, mà nhiều tư thế yoga đáp ứng tốt.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng: giãn sau khi cơ đã ấm, giữ mỗi tư thế 20-30 giây và thở đều, không nẩy giật. Với người mới, chọn lớp cơ bản, dùng gối/dây hỗ trợ. Tránh tư thế dồn áp lực lên cổ hoặc cúi gập quá sâu nếu có bệnh huyết áp, bệnh đĩa đệm hoặc đang mang thai muộn; hỏi giáo viên có kinh nghiệm hoặc bác sĩ. Nếu thấy tê, đau nhói hoặc chóng mặt khi đứng dậy, dừng lại và ngồi nghỉ.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 6) BƠI LỘI -----------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người bơi lội',
       'Khuyến nghị WHO 2020 và an toàn khi bơi lội.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-boi-loi.md', 'text/markdown', 2000,
       'who2020swimming0000000000000000000000000000000000000000000000000', 'who-2020/boi-loi.md',
       'WHO 2020: bơi là vận động trung bình đến mạnh, ít áp lực khớp. Chỉ tính vào mức khuyến nghị khi bơi liên tục đủ lâu, kèm tăng cường cơ 2 ngày mỗi tuần.',
       2, 1, @now, @now, 1, @now, b'1', 'SWIMMING'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người bơi lội' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người bơi lội' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'Bơi lội là vận động nhóm lớn, ít áp lực lên khớp nên phù hợp người thừa cân, người đau khớp hoặc đang phục hồi. Tùy kiểu bơi và tốc độ, bơi thuộc mức trung bình đến mạnh. WHO 2020 khuyến nghị người lớn 150-300 phút trung bình hoặc 75-150 phút mạnh mỗi tuần: bơi 30-45 phút, 3-4 buổi mỗi tuần thường đủ mức này. Bơi vẫn cần bù phần tăng cường cơ và xương (2 ngày mỗi tuần), vì dưới nước ít chịu lực nên không tăng mật độ xương như chạy hay tập tạ.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng an toàn: khởi động và làm quen nước trước, bơi theo từng đoạn nghỉ ngắn nếu mới bắt đầu. Không bơi một mình ở nơi nước lạ, sâu hoặc không có người cứu hộ; trẻ em cần người lớn giám sát. Ra khỏi nước ngay nếu chuột rút, chóng mặt, khó thở hoặc lạnh run. Người có bệnh tim, động kinh hoặc vừa khỏi bệnh nên hỏi bác sĩ. Uống đủ nước và bảo vệ da, mắt khi bơi ngoài trời.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);

-- 7) NHẢY DÂY ----------------------------------------------------------------
INSERT INTO kb_documents (category_id, title, description, document_type, source_organization, source_url,
                          license_name, rights_confirmed, status, original_filename, detected_mime, file_size_bytes,
                          file_sha256, storage_key, extracted_text, chunk_count, created_by, created_at, updated_at,
                          reviewed_by, reviewed_at, active, sport_code)
SELECT @cat, 'WHO 2020 - Vận động cho người nhảy dây',
       'Khuyến nghị WHO 2020 và cách chia nhỏ khi nhảy dây cường độ cao.',
       'GUIDELINE', 'World Health Organization', 'https://www.who.int/publications/i/item/9789240015128',
       'CC BY-NC-SA 3.0 IGO', b'1', 'APPROVED', 'who-2020-nhay-day.md', 'text/markdown', 2000,
       'who2020jumprope0000000000000000000000000000000000000000000000000', 'who-2020/nhay-day.md',
       'WHO 2020: nhảy dây là vận động mạnh, tính 1 phút tương đương 2 phút trung bình. Chia hiệp ngắn, nghỉ giữa hiệp, kèm tăng cường cơ 2 ngày mỗi tuần.',
       2, 1, @now, @now, 1, @now, b'1', 'JUMP_ROPE'
WHERE NOT EXISTS (SELECT 1 FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người nhảy dây' AND deleted_at IS NULL);
SET @doc := (SELECT document_id FROM kb_documents WHERE title = 'WHO 2020 - Vận động cho người nhảy dây' AND deleted_at IS NULL ORDER BY document_id LIMIT 1);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 0, 'Nhảy dây là vận động mạnh (khoảng 8-12 MET tùy tốc độ). Theo WHO 2020, 1 phút vận động mạnh tương đương 2 phút trung bình, nên 10 phút nhảy dây được tính khoảng 20 phút trung bình. Người lớn cần 150-300 phút trung bình mỗi tuần (tương đương khoảng 75-150 phút nhảy dây) hoặc kết hợp. Nhảy dây cũng rèn sức bền cơ chân, nhưng vẫn cần bài tăng cường cơ thân trên ít nhất 2 ngày mỗi tuần.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 0);
INSERT INTO kb_chunks (document_id, chunk_index, content)
SELECT @doc, 1, 'Cách áp dụng: chọn dây đúng chiều dài, giày có đệm, sàn phẳng và không trơn. Khởi động cổ chân, gối, vai. Người mới nhảy 30-60 giây, nghỉ 30-60 giây, 5-10 hiệp; tăng dần khi đã quen. Tiếp đất bằng nửa trước bàn chân, gối hơi chùng. Ngưng nếu đau gối, cổ chân, đau ngực hoặc khó thở. Người thừa cân nhiều, đau khớp, bệnh tim hoặc tăng huyết áp chưa kiểm soát nên chọn môn ít chấn động và hỏi bác sĩ trước.'
WHERE NOT EXISTS (SELECT 1 FROM kb_chunks WHERE document_id = @doc AND chunk_index = 1);
