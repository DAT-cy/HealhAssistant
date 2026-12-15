# Báo cáo tiến độ – Health Assistant

> Cập nhật: **12/12/2026** · `main` @ `e9738ce` + thay đổi chưa commit · Nguồn: quét mã nguồn trực tiếp

---

## 1. Tóm tắt nhanh

| Chỉ số | Giá trị |
|---|---|
| Backend | **347** file Java · **33** controller · **18** module · **176** test JUnit PASS |
| Frontend | **238** file trong `src/` · **47** route · **204** test Jest PASS · typecheck PASS |
| Database | 3 file init + **21** migration (`04` → `21`) |
| Tiến độ tổng thể | Backend nghiệp vụ lõi **~90%** · App người dùng **~70–75%** |
| Còn tồn đọng | **~160 mục thay đổi chưa commit** (94 file sửa, +3.278 / −1.499 dòng) |

---

## 2. Tiến độ theo từng mảng chức năng

| # | Mảng chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| 1 | Nền tảng: đăng nhập OTP, hồ sơ, consent, phân quyền 3 vai trò, Design System | ✅ Xong | Chạy ổn trên cả app người dùng / Admin / Bác sĩ |
| 2 | Lộ trình sức khỏe AI (preview 3 phương án → bác sĩ duyệt → kích hoạt) | ✅ Xong | Có lưu lịch sử, schema versioned |
| 3 | Kế hoạch ngày, dời lịch, check-in | ✅ Xong | `dailyplan` + `progress` |
| 4 | Quét tư thế (posture) | 🟡 Một phần | Có backend đánh giá landmark, nhưng camera thật (MediaPipe) chưa nối |
| 5 | Gym / Workout | 🟡 Đang phát triển mạnh | UI mới: `FitnessHome` (17KB), `ActiveWorkout` (25KB), `GymFreestyle` (24KB). Backend có session start/finish/lịch sử; **chưa có** Progressive Overload, Recovery Check-in, Set Result ở backend |
| 6 | Running & Cardio (AI Pacing Coach) | 🟠 Mới bắt đầu | Spec `USECASE1.md` (09/12) + UI `RunningCardio.tsx` (33KB); dùng chung `ActivitySession` backend |
| 7 | Lộ trình dinh dưỡng (Nutrition Roadmap) | 🟠 Đang xây | Backend: 4 service, 8 entity, 7 repository, ~10 DTO + migration `21`. Frontend: 8 màn hình mới. **Tất cả chưa commit** |
| 8 | Dinh dưỡng, phân tích ảnh món ăn, gợi ý chế biến | ✅ Xong | `nutrition` + `MealAnalysisService` |
| 9 | Coach chat, trợ lý cá nhân | ✅ Xong | Có giới hạn an toàn |
| 10 | Lịch khám, billing/subscription | ✅ Xong | Sandbox |
| 11 | Cổng Bác sĩ (duyệt yêu cầu, tài liệu, bài tập) | ✅ Xong | |
| 12 | Cổng Admin | 🟡 Một phần | Đã có Dashboard, Bệnh lý, Bài tập, Knowledge Base; **thiếu** Quản lý bác sĩ, Người dùng (chi tiết), Lộ trình |
| 13 | Kiểm thử & CI | 🟡 Một phần | 380 test PASS cả 2 vế; **CI chỉ có cho frontend** |

**Chú giải:** ✅ Xong · 🟡 Một phần · 🟠 Đang xây mới

---

## 3. Vòng đời người dùng đã chạy thông

```text
Đăng nhập (OTP email) → Dashboard thống kê → Hồ sơ sức khỏe + consent
  → AI preview 3 lộ trình → Bác sĩ duyệt → Kích hoạt
  → Kế hoạch ngày → Tập luyện → Theo dõi tiến độ
```

---

## 4. Những gì đang làm trong tuần này (10–12/12)

- **Lộ trình dinh dưỡng:** làm full-stack theo tài liệu BA `.cursor/BA-Nutrition-Roadmap.md` (lịch ăn theo ngày, chọn món, đánh dấu hoàn thành/bỏ qua, đánh giá đầu kỳ – cuối kỳ bằng AI).
- **Running & Cardio:** dựng UI theo use case `.cursor/USECASE1.md`.
- **Gym:** mở rộng workout engine, form guide, giới hạn ảnh.
- **Knowledge base:** thêm phạm vi tài liệu theo module (`KnowledgeModule`).

---

## 5. Việc nên làm tiếp (theo thứ tự ưu tiên)

1. **Chia nhỏ và commit khối thay đổi lớn** theo chủ đề (nutrition-roadmap / gym / knowledge / UI kit) rồi chạy lại `npm run check` + `./gradlew test`.
2. Hoàn thiện **3 màn hình Admin** còn thiếu theo `AGENT.MD`.
3. Thêm **CI backend** (`./gradlew test`).
4. Hoàn tất backend cho **Gym Phase 2** (Progressive Overload, Recovery, Set Result) và **Running**.
5. Nối **camera pose thật** + chuẩn bị dataset/đánh giá ML.
6. Bổ sung test cho các màn hình còn mỏng (nutrition, workout, scan, progress, coach).
7. Cập nhật `README.md` backend cho khớp code hiện tại.

---

## 6. Một dòng kết luận

> Bạn đã đi được **hết vòng đời cốt lõi** (đăng nhập → hồ sơ → lộ trình → bác sĩ → kế hoạch ngày → tập luyện → tiến độ) với **380 test PASS**; hiện đang mở rộng sang **dinh dưỡng theo lộ trình**, **chạy bộ** và **gym nâng cao** – phần này còn dở và đang nằm trong khối thay đổi chưa commit.
