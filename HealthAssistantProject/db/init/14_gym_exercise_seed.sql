USE health_assistant;

-- Bộ bài tập Gym mẫu (an toàn cho người không có bệnh lý đặc biệt).
-- Nội dung biên soạn theo nguyên tắc phổ biến của ACSM/NSCA. Không thay thế hướng dẫn của HLV.
INSERT IGNORE INTO exercise_catalog
  (is_active, code, difficulty, equipment, instructions, muscle_group, name, safety_notes, common_mistakes,
   contraindications, reps, rest_seconds, set_count, contraindicated_disease_codes)
VALUES
  (b'1', 'LAT_PULLDOWN', 'BEGINNER', 'Máy kéo cáp',
   'Ngồi chắc, chêm đùi. Nắm thanh rộng hơn vai. Hạ vai và siết bả vai, kéo thanh xuống ngang xương ức, rồi trả lên chậm.',
   'Lưng', 'Lat Pulldown',
   'Không kéo thanh ra sau gáy. Giảm tạ nếu đau vai.',
   'Ngả người quá nhiều, dùng đà, vai so lên tai.', 'Chấn thương vai cấp', '8-12', 90, 3, ''),
  (b'1', 'SEATED_ROW', 'BEGINNER', 'Máy kéo cáp',
   'Ngồi thẳng, chân chống chắc, không gù lưng. Kéo tay nắm về sát bụng và siết bả vai, trả ra chậm.',
   'Lưng', 'Seated Row',
   'Giữ đầu trung lập, không giật cáp.',
   'Gù lưng, nhún người, kéo bằng tay thay vì bả vai.', 'Đau lưng cấp', '10-12', 75, 3, ''),
  (b'1', 'BICEPS_CURL', 'BEGINNER', 'Tạ đơn',
   'Đứng thẳng, khuỷu tay sát thân. Cuốn tạ lên bằng khuỷu, siết bắp tay trên rồi hạ chậm.',
   'Tay', 'Biceps Curl',
   'Đau cổ tay thì dùng tay nắm trung tính.',
   'Đung đưa thân người, khuỷu ra trước, hạ quá nhanh.', 'Đau khớp khuỷu cấp', '10-15', 60, 3, ''),
  (b'1', 'SQUAT', 'INTERMEDIATE', 'Tạ đơn / thanh tạ',
   'Chân rộng bằng vai, mũi chân hơi xoay ra. Hạ hông ra sau và xuống, gối theo hướng mũi chân, ngực mở. Đứng lên đẩy qua gót chân.',
   'Chân', 'Squat',
   'Giảm độ sâu nếu đau lưng/gối. Dùng thanh an toàn khi tập nặng.',
   'Gối chụm vào trong, gót nhấc, lưng tròn ở đáy.', 'Thoát vị đĩa đệm, chấn thương gối', '8-12', 120, 3, ''),
  (b'1', 'DEADLIFT', 'ADVANCED', 'Thanh tạ',
   'Thanh sát ống chân, hông thấp hơn vai, lưng trung lập. Đẩy chân xuống sàn, giữ thanh sát chân, đứng lên siết mông, hạ có kiểm soát.',
   'Toàn thân', 'Deadlift',
   'Không tập nặng khi lưng đau. Tập thanh nhẹ trước.',
   'Gù lưng dưới, thanh xa chân, kéo bằng lưng.', 'Thoát vị đĩa đệm, tăng huyết áp chưa kiểm soát', '5-8', 150, 3, ''),
  (b'1', 'PUSH_UP', 'BEGINNER', 'Trọng lượng cơ thể',
   'Thân thẳng từ đầu đến gót, vai hạ xuống, khuỷu hơi vào. Hạ ngực có kiểm soát rồi đẩy lên.',
   'Ngực', 'Push-up',
   'Ngừng nếu đau cổ tay/vai.',
   'Hông võng, khuỷu xoè 90 độ, nín thở.', 'Chấn thương cổ tay/vai cấp', '8-15', 60, 3, ''),
  (b'1', 'SHOULDER_PRESS', 'INTERMEDIATE', 'Tạ đơn',
   'Ngồi hoặc đứng, tạ ngang vai. Đẩy tạ lên trên đầu, siết bụng, hạ có kiểm soát về ngang vai.',
   'Vai', 'Shoulder Press',
   'Không ưỡn lưng quá mức khi đẩy nặng.',
   'Ưỡn lưng, khuỷu xoè quá rộng, đẩy không hết biên độ an toàn.', 'Chấn thương vai cấp', '8-12', 90, 3, '');
