# Hướng dẫn tải bộ tài liệu tri thức theo bộ môn lên Kho tri thức

Tài liệu này dành cho Admin. Bộ file Markdown trong thư mục `docs/knowledge/` là tài liệu tham chiếu cho AI khi lập lộ trình. Cần tải lên Kho tri thức và gắn đúng bộ môn để AI lấy đúng tài liệu thay vì tìm link Internet.

## 1. Bảng file và bộ môn cần gắn

| File | Gắn bộ môn (sport_code) | Danh mục gợi ý |
|------|-------------------------|----------------|
| `Running-Training-Guide.md` | RUNNING | EXERCISE |
| `Gym-Training-Guide.md` | GYM | EXERCISE |
| `Walking-Training-Guide.md` | WALKING | EXERCISE |
| `Strength-Training-Guide.md` | STRENGTH | EXERCISE |
| `Mobility-Yoga-Guide.md` | MOBILITY | EXERCISE |
| `Swimming-Training-Guide.md` | SWIMMING | EXERCISE |
| `Jump-Rope-Training-Guide.md` | JUMP_ROPE | EXERCISE |
| `General-Activity-Guide.md` | ALL (Tất cả bộ môn) | EXERCISE (có thể thêm bản SAFETY nếu muốn) |

## 2. Các bước tải lên

1. Đăng nhập bằng tài khoản Admin, mở màn Kho tri thức.
2. Chọn tải tài liệu, chọn từng file `.md` (hoặc `.txt` nếu cần).
3. Chọn danh mục `EXERCISE` (hoặc `SAFETY` cho tài liệu về dấu hiệu nguy hiểm).
4. Gắn bộ môn đúng theo bảng trên. Với tài liệu chung, chọn `Tất cả bộ môn` (ALL).
5. Duyệt tài liệu. Sau khi duyệt, hệ thống chia đoạn (~1200 ký tự/đoạn) và tạo embedding để AI tìm được.
6. Lặp lại cho từng file.

## 3. Lưu ý

- Gắn sai bộ môn thì AI sẽ không lấy đúng tài liệu cho lịch tập có môn đó.
- Tài liệu chỉ có hiệu lực khi đã ở trạng thái duyệt (approved).
- Bổ sung tài liệu mới không thay thế các tài liệu WHO đã có; AI vẫn ưu tiên tài liệu nội bộ trước khi tìm link Internet.
- Các tài liệu này là hướng dẫn chung để tham khảo, không thay thế bác sĩ hay huấn luyện viên.
- Nếu một bộ môn chưa có tài liệu nội bộ, AI sẽ dùng tìm kiếm Internet cho môn đó. Vì vậy nên tải đủ cả 7 bộ môn và tài liệu ALL.
