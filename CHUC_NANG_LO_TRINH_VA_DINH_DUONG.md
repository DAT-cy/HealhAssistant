# Chức năng 2 menu: Lộ trình sức khỏe & Dinh dưỡng

> Cập nhật 12/12/2026

---

## 1. Menu LỘ TRÌNH SỨC KHỎE

Gồm 3 màn hình: **Lộ trình của tôi**, **Kế hoạch ngày**, **Quét tư thế**.

### Lộ trình của tôi
- Tạo lộ trình bằng wizard 4 bước: đặt tên + bệnh lý → chọn tuần và ngày tập → xếp khung giờ theo sáng/chiều/tối (chạy bộ, gym, đi bộ, sức mạnh, giãn cơ) → xem lại.
- AI tạo **3 phương án** để so sánh: tổng quan, mục tiêu từng tuần, lưu ý an toàn, nguồn tài liệu tham khảo.
- Chọn 1 phương án để kích hoạt; lộ trình được lưu theo **phiên bản**.
- Tự chuyển bác sĩ duyệt khi bệnh lý ngoài danh mục / cần thêm thông tin; theo dõi trạng thái yêu cầu bác sĩ.
- Xem lịch lộ trình theo ngày, theo buổi; đánh dấu **hoàn thành / bỏ qua / hủy** hoạt động.
- Ghi nhận kết quả buổi tập: thời gian, quãng đường, số bước, ảnh, nhận xét AI.
- Đề xuất **giảm tải** dựa trên check-in 7 ngày; đề xuất điều chỉnh kế hoạch (người dùng tự chấp nhận/từ chối).
- Dời lịch (1 buổi / cả ngày / các ngày còn lại / tạo phiên bản mới).
- **Đánh giá cuối ngày bằng AI** (hoạt động chưa hoàn tất, bữa ăn, check-in).
- Xem tổng quan tiến độ từng lộ trình; lịch sử các phiên bản.
- Chat với coach AI về lộ trình.

### Kế hoạch ngày
- Xem bài tập và khung giờ đã xếp theo từng ngày trong tuần.
- Chuyển tuần trước/sau.
- Tạo lại kế hoạch cho một ngày (AI hoặc rule an toàn).

### Quét tư thế
- Quét tư thế bằng camera để đánh giá trước/sau buổi tập.
- Lưu lịch sử các lần quét.

---

## 2. Menu DINH DƯỠNG

Gồm 3 màn hình: **Dinh dưỡng hôm nay**, **Lộ trình của tôi**, **Tiến độ cân nặng**.

### Dinh dưỡng hôm nay (nhật ký bữa ăn)
- Ghi nhận bữa ăn theo 3 buổi: sáng, trưa, tối.
- Tính calo đã nạp, calo còn lại theo mục tiêu cá nhân.
- Tổng hợp **protein / carbohydrate / fat** trong ngày.
- Phân tích món ăn **bằng AI**: nhận diện món, ước lượng dinh dưỡng, đánh giá phù hợp với bệnh lý/dị ứng.
- Gợi ý **công thức và cách chế biến** cho món ăn.

### Lộ trình của tôi (tạo lộ trình dinh dưỡng)
- **Kiểm tra hồ sơ** trước khi tạo (thiếu hồ sơ / mục tiêu / tuổi / chiều cao / đồng ý dữ liệu thì báo bổ sung).
- **Chọn tài liệu dinh dưỡng** đã được Admin/Bác sĩ duyệt để AI làm căn cứ (RAG).
- Chọn loại lộ trình: **trong ngày** hoặc **dài ngày** (1 / 3 / 7 / 14 / 21 / 30 ngày).
- Nhập mục tiêu, sở thích ăn uống, ghi chú chi phí.
- **AI xem trước lộ trình**: tên, tổng quan, các điểm chính, từng ngày, mỗi bữa 3 món kèm công thức – định lượng – calo/macros, nguồn tài liệu, ghi chú giới hạn.
- Lưu lộ trình ở dạng **bản nháp**, sau đó **kích hoạt** bằng cân nặng + ảnh baseline.
- Chỉ **một lộ trình đang chạy** tại một thời điểm; lộ trình cũ tự chuyển sang đã hủy.
- **Lịch tháng**: xem trạng thái từng ngày, chuyển tháng.
- **Chi tiết ngày**: 3 bữa sáng/trưa/tối, chọn món cho từng bữa, xem công thức.
- **Hoàn thành / bỏ qua** từng bữa; **bỏ qua cả ngày** (bữa đã hoàn thành vẫn giữ lịch sử).
- Ngày đã qua / chưa tới thì chỉ xem, không thao tác.
- **Lộ trình ăn uống hôm nay**: nhanh lịch ăn của ngày hiện tại.
- **Kết thúc sớm** lộ trình (có xác nhận, lưu lý do).
- Nhập **endline**: cân nặng + ảnh cuối kỳ.
- **Đánh giá cuối kỳ**: so sánh cân nặng đầu/cuối, tỉ lệ hoàn thành bữa, điểm mạnh, điểm thiếu, giới hạn, khuyến nghị.
- Lưu và xem lại **lịch sử lộ trình** (đang chạy / hoàn thành / kết thúc sớm / đã hủy).
- Ảnh baseline/endline là **riêng tư**, chỉ chủ lộ trình xem được.

### Tiến độ cân nặng
- Số liệu tổng hợp và biểu đồ cân nặng theo thời gian.

---

## 3. Ghi chú nhanh (phần chưa xong)

| Menu | Còn thiếu |
|---|---|
| Lộ trình sức khỏe | Camera tư thế thật (MediaPipe); bản nháp lộ trình chưa bật UI |
| Dinh dưỡng | Đánh giá cuối kỳ hiện chỉ tính theo số liệu (chưa dùng ảnh + AI); chưa đồng bộ bữa đã hoàn thành sang nhật ký ăn; chưa có test backend cho lộ trình |
