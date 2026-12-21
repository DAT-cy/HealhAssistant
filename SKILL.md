# NÂNG CẤP WORKOUT ENGINE – PHÂN BỔ THỜI GIAN, CƯỜNG ĐỘ, QUÃNG ĐƯỜNG VÀ THỜI GIAN NGHỈ

Hãy kiểm tra và hoàn thiện cơ chế AI tạo kế hoạch tập luyện cho tất cả môn thể thao.

## 1. Phân bổ thời gian theo %

- Tổng thời gian người dùng lựa chọn tương ứng 100%.
- AI tự xác định tỷ lệ khởi động, vận động chính, nghỉ/phục hồi và thả lỏng theo từng môn.
- Tính thời lượng thực tế từ tỷ lệ phần trăm.
- Không hard-code số phút theo các mốc thời gian.
- Cho phép điều chỉnh tỷ lệ dựa trên mục tiêu, thể trạng và trình độ.

## 2. Bắt buộc sinh thông số vận động cụ thể

Mỗi hoạt động phải có thông số thực hiện tương ứng với đặc thù môn thể thao.

**Gym:**
- Tên bài tập, nhóm cơ.
- Số hiệp (Sets).
- Số lần lặp (Reps).
- Thời gian thực hiện mỗi hiệp.
- Thời gian nghỉ giữa hiệp (Rest).
- Mức tạ phù hợp nếu đủ dữ liệu.
- Thời gian chuyển bài.

**Chạy bộ:**
- Quãng đường mục tiêu (km).
- Pace mục tiêu.
- Tốc độ dự kiến.
- Thời gian chạy.
- Số chặng chạy.
- Quãng đường hoặc thời gian mỗi chặng.
- Thời gian đi bộ phục hồi giữa các chặng.

**Đi bộ:**
- Quãng đường mục tiêu.
- Số bước mục tiêu.
- Tốc độ đi bộ.
- Thời gian vận động.
- Thời gian nghỉ nếu cần.

**Bơi:**
- Tổng quãng đường.
- Số lượt bơi.
- Quãng đường mỗi lượt.
- Kiểu bơi.
- Thời gian mỗi lượt.
- Thời gian nghỉ giữa lượt.

**Đạp xe:**
- Quãng đường mục tiêu.
- Tốc độ trung bình dự kiến.
- Số chặng.
- Thời gian mỗi chặng.
- Cường độ vận động.
- Thời gian phục hồi.

**Các môn thể thao khác:**
Tự xác định thông số phù hợp như số hiệp, số vòng, thời gian mỗi hiệp, số lần thực hiện, cự ly, thời gian nghỉ giữa hiệp hoặc vòng.

## 3. Quy tắc nghỉ và phục hồi

AI phải xác định cụ thể:
- Được nghỉ bao nhiêu giây/phút giữa các hiệp.
- Nghỉ bao lâu giữa các lượt hoặc vòng.
- Có cần phục hồi chủ động hay nghỉ hoàn toàn.
- Khi nào chuyển sang bài tập tiếp theo.

Không áp dụng thời gian nghỉ cố định cho mọi bài tập hoặc môn thể thao.

Thời gian nghỉ phải phù hợp với cường độ, mục tiêu và khả năng phục hồi.

## 4. Tính toán và kiểm soát thời gian

- Tổng thời gian các thành phần phải được kiểm soát.
- Thời gian nghỉ giữa hiệp phải được tính vào thời gian bài tập.
- Không cộng trùng thời gian nghỉ.
- Thời gian thực hiện phải phù hợp với số lần lặp và cự ly.
- Quãng đường phải phù hợp với tốc độ và thời lượng vận động.
- Nếu không thể đạt đồng thời thời gian và quãng đường mục tiêu, AI phải điều chỉnh mục tiêu và giải thích rõ, không tạo số liệu thiếu thực tế.

## 5. Cá nhân hóa và an toàn

Dựa vào:
- Mục tiêu tập luyện.
- Thể trạng.
- Trình độ.
- Lịch sử tập luyện nếu có.
- Khả năng vận động.
- Dụng cụ và điều kiện tập luyện.

Không tăng số hiệp, quãng đường hoặc cường độ chỉ vì người dùng có nhiều thời gian hơn.

Không ép người dùng phải vận động liên tục toàn bộ thời gian đăng ký nếu cần thời gian phục hồi hoặc thời lượng đó không phù hợp.

## 6. Giao diện

Mỗi hoạt động hiển thị rõ:
- Tên hoạt động.
- Thời lượng.
- Số hiệp/lượt/vòng.
- Số lần hoặc quãng đường.
- Thời gian thực hiện.
- Thời gian nghỉ cụ thể.
- Mục tiêu hoàn thành.

Người dùng phải hiểu chính xác cần tập gì, tập bao lâu, nghỉ bao lâu và đạt kết quả như thế nào.

Giữ nguyên cơ chế xác nhận kết quả chạy bộ/đi bộ hiện có, bao gồm liên kết ứng dụng bên ngoài, tải ảnh kết quả và khu vực theo dõi GPS.

## 7. Yêu cầu kỹ thuật

- Kiểm tra kiến trúc hiện tại trước khi sửa.
- Tái sử dụng Workout Engine hiện có.
- Phân tách chiến lược tính toán theo từng môn thể thao.
- Không hard-code lịch tập theo số phút.
- Đồng bộ Backend, Database, API và Frontend nếu cần.
- Không dùng mock data.
- Không chỉ sửa UI.
- Không refactor lan rộng.

## 8. Kiểm thử

Kiểm thử nhiều thời lượng như 30, 45, 60, 90, 120 phút và nhiều môn thể thao.

Kiểm tra tính chính xác của:
- Tỷ lệ phân bổ.
- Tổng thời gian.
- Thời gian nghỉ.
- Số hiệp và số lần lặp.
- Quãng đường và tốc độ.
- Khả năng hoàn thành thực tế.

KẾT QUẢ: AI phải tạo được kế hoạch thể thao chi tiết, định lượng và khả thi. Mọi hoạt động đều phải có thông số vận động và nghỉ phù hợp, thay vì chỉ trả về danh sách bài tập hoặc thời lượng ước lượng chung.