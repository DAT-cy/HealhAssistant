# Báo cáo tiến độ – Menu Dinh dưỡng & Tạo lộ trình

> Cập nhật: **12/12/2026** · Nguồn: quét mã nguồn trực tiếp (`main` @ `e9738ce` + thay đổi chưa commit)

---

## 1. Tổng quan

Có **2 loại "lộ trình"** trong dự án, cần phân biệt rõ:

| Loại | Nơi hiển thị | Trạng thái |
|---|---|---|
| **A. Lộ trình sức khỏe** (tập luyện / sinh hoạt, AI tạo 3 phương án, bác sĩ duyệt) | Menu **Lộ trình** | ✅ Chạy được, ~90% |
| **B. Lộ trình dinh dưỡng** (lịch ăn theo ngày, chọn món, đánh giá cuối kỳ) | Menu **Dinh dưỡng** | 🟡 Full-stack đã xong, **chưa commit**, ~85% |

Menu **Dinh dưỡng** hiện có 3 mục con:
- `Dinh dưỡng hôm nay` → nhật ký bữa ăn + calo/macros + phân tích ảnh món ăn
- `Lộ trình của tôi` → danh sách lộ trình, lịch sử, mở lịch/đánh giá
- `Tiến độ cân nặng` → biểu đồ cân nặng

Trong sidebar, cả 7 năng lực của module Dinh dưỡng đều đang được khai báo **`done`**.

---

## 2. Menu Dinh dưỡng – nhật ký & phân tích (đã ổn định)

| Hạng mục | Trạng thái | Chi tiết |
|---|---|---|
| Nhật ký bữa ăn theo 3 buổi (sáng/trưa/tối) | ✅ | `Nutrition.tsx` (326 dòng), đang được sửa lớn (**+358 dòng**) |
| Mục tiêu calo + protein/carb/fat từ hồ sơ | ✅ | `dailyCalorieTarget`, `summarizeMeals` |
| Phân tích món ăn bằng AI + knowledge RAG | ✅ | Backend `MealAnalysisService` (439 dòng), `NutritionMealService` (187), `MealLogController` |
| Gợi ý cách chế biến / công thức | ✅ | `MealRecipe`, đã làm từ 03/12 |
| Test | 🟡 | Có `NutritionMealServiceTest`, `MealAnalysisServiceTest`; **chưa có test cho `Nutrition.tsx`** |

---

## 3. Tạo lộ trình dinh dưỡng (mới – toàn bộ chưa commit)

### 3.1. Backend

- **31 file · 1.842 dòng**, gói `module/nutrition/roadmap`: 1 controller, 10 DTO, 8 entity, 8 repository, 4 service.
- Controller có **19 endpoint**, mọi endpoint lấy `userId` từ token (không tin `user_id` client gửi).
- Service chính `NutritionRoadmapService` **679 dòng**, AI `NutritionRoadmapAiService` **311 dòng** (Gemini, prompt `NUTRITION_ROADMAP_V1`, sinh **3 món/bữa**, gọi theo lô **7 ngày/lần**, lỗi thì fallback `RAG_FALLBACK`).
- DB: migration `21_nutrition_roadmap.sql` tạo **8 bảng** (roadmaps, documents, baselines, endlines, days, meals, meal_options, evaluations).

**Chức năng đã có:**

| Nhóm | Nội dung | Trạng thái |
|---|---|---|
| Kiểm tra hồ sơ | Thiếu hồ sơ/mục tiêu/tuổi/chiều cao/consent → trả danh sách field thiếu | ✅ |
| Chọn tài liệu | Chỉ lấy tài liệu module `NUTRITION` đã `APPROVED` | ✅ |
| Xem trước AI | **Không lưu DB**, giữ nguyên nguồn tài liệu + `limitationNote` | ✅ |
| Tạo bản nháp | Sinh lại nội dung từ input server-side (không tin nội dung AI client gửi) | ✅ |
| Kích hoạt | Bắt buộc cân nặng + ảnh baseline; baseline **không được ghi đè**; lộ trình ACTIVE cũ tự chuyển `CANCELLED` | ✅ |
| Danh sách / chi tiết | Tiến độ % theo bữa, nguồn tài liệu | ✅ |
| Lịch tháng | `calendar?month&year`, trạng thái từng ngày | ✅ |
| Chi tiết ngày | 3 bữa, cờ `editable` chặn sửa ngày quá khứ/tương lai | ✅ |
| Chọn / hoàn thành / bỏ qua bữa | Chặn đổi món khi bữa đã `COMPLETED` | ✅ |
| Bỏ qua cả ngày | Bữa đã hoàn thành **giữ nguyên lịch sử** | ✅ |
| Kết thúc sớm | Lưu lý do, giữ nguyên ngày chưa thực hiện | ✅ |
| Endline + đánh giá | So sánh cân nặng baseline/endline, mức độ tuân thủ, điểm mạnh/thiếu, giới hạn | 🟡 dùng **`RULE_BASED_V1`** (rule, chưa gọi AI, **chưa dùng ảnh**) |
| Ảnh riêng tư | Chỉ chủ lộ trình tải qua endpoint có auth, `Cache-Control: private, no-store` | ✅ |
| Thời lượng | Chỉ nhận **1 / 3 / 7 / 14 / 21 / 30 ngày** | ✅ |

### 3.2. Frontend

- **8 màn hình + 1 service (279 dòng)**, tổng ~1.600 dòng; đã đăng ký đủ route trong `app/(user)/_layout.tsx` và `routes/index.ts`.

| Màn hình | Dòng | Nội dung |
|---|---|---|
| `NutritionCreate` | 391 | **4 bước**: hồ sơ → chọn tài liệu → loại/thời lượng → AI xem trước → lưu nháp → kích hoạt (cân nặng + ảnh) |
| `NutritionRoadmaps` | 122 | Lọc Tất cả / Đang chạy / Đã kết thúc; nút Lịch, Hôm nay, Kết thúc sớm, Đánh giá |
| `NutritionCalendar` | 159 | Lưới tháng, chuyển tháng, màu theo trạng thái, mở chi tiết ngày |
| `NutritionDay` | 140 | 3 bữa, chọn món, hoàn thành/bỏ qua bữa, bỏ qua cả ngày + lý do |
| `NutritionToday` | 132 | Lịch ăn hôm nay của lộ trình ACTIVE, xử lý 3 trạng thái rỗng |
| `NutritionEvaluation` | 239 | Nhập endline (cân nặng + ảnh), xem báo cáo, kết thúc sớm có xác nhận |
| `Nutrition.tsx` | 326 | Nhật ký bữa ăn (menu chính) |
| Component | 114 + 158 | `MealRecipeCard`, `NutritionMealSlot` |

- **Test: rất mỏng.** Chỉ có `NutritionCreate.test.tsx` (4 case: thiếu hồ sơ, đủ hồ sơ, không có tài liệu, tự chọn tài liệu đầu).
  **Chưa có** test nào cho calendar, day, meal action, evaluation, privacy ảnh — và **backend chưa có test nào** cho module này.

---

## 4. Tạo lộ trình sức khỏe (menu Lộ trình) – để so sánh

| Hạng mục | Trạng thái | Chi tiết |
|---|---|---|
| Wizard 6 bước → hiển thị 4 bước | ✅ | `RoadmapWizardModal` (257 dòng) + `roadmapWizard.utils` (105 dòng) |
| AI tạo **3 phương án** so sánh | ✅ | Backend `RoadmapPreviewService` bắt buộc đúng 3 (`OPTION_COUNT = 3`) |
| Chuyển bác sĩ duyệt (routing 4 nhánh) | ✅ | `AUTO_ROADMAP` / `DOCTOR_REVIEW_REQUIRED` / `NEED_MORE_INFORMATION` / `URGENT` |
| Kích hoạt, lưu phiên bản, draft CRUD | ✅ | `RoadmapLifecycleService` (340), `GeminiCoachController` 19 endpoint |
| Lịch theo ngày + sáng/chiều/tối | ✅ | `RoadmapPlanSlotService` (275), `RoadmapScheduleController` 10 endpoint |
| Dời lịch, điều chỉnh kế hoạch, đánh giá cuối ngày | ✅ | `PlanRescheduleService` (416), `PlanAdjustmentService`, `DailyAiReviewService` (435) |
| Màn hình | ✅ | `Roadmap.tsx` (745), `RoadmapDetail` (217), `RoadmapOverview` (134) |
| Test | ✅ khá đầy | Backend: Lifecycle, PlanSlot, Preview, ScheduleValidator, DoctorRevision, Reschedule… Frontend: `Roadmap.test`, `roadmapWizard.utils.test` |

> Nhìn chung **tạo lộ trình sức khỏe đã chín hơn** tạo lộ trình dinh dưỡng: có đủ test 2 vế, có luồng bác sĩ duyệt, có audit.

---

## 5. Đối chiếu Acceptance Criteria của BA dinh dưỡng (`.cursor/BA-Nutrition-Roadmap.md`)

| Nhóm AC | Đạt | Ghi chú |
|---|---|---|
| User tạo lộ trình (AC-USER-001 → 008) | ✅ 8/8 | Gồm kiểm hồ sơ, chọn nhiều tài liệu, ONE_DAY/MULTI_DAY, baseline cân nặng + ảnh, preview trước khi lưu |
| Lịch ăn (AC-USER-009 → 018) | ✅ 10/10 | Có lịch tháng, chọn ngày, 3 bữa, chọn món độc lập, công thức, hoàn thành/bỏ qua bữa & ngày, giữ lịch sử, menu hôm nay |
| Kết thúc & đánh giá (AC-USER-019 → 026) | 🟡 6/8 | Đã có xác nhận kết thúc sớm, endline, so sánh baseline, báo cáo giới hạn. **Thiếu**: AI thực sự đánh giá **ảnh** (hiện chỉ rule số liệu) |
| Security (AC-SEC-001 → 006) | 🟡 5/6 | Có IDOR check, ảnh riêng tư, audit tài liệu. **Thiếu**: Doctor chưa có màn theo dõi lộ trình bệnh nhân |
| Admin/Doctor (AC-ADM) | 🟡 | Import PDF/TXT, module, publish, audit log đã có; doctor chỉ dùng chung kho tài liệu |

---

## 6. Việc còn thiếu / rủi ro

1. **Toàn bộ module lộ trình dinh dưỡng chưa commit** (~25 file backend + 8 màn hình frontend + migration `21`) — rủi ro mất việc / xung đột.
2. **Không có test backend** cho `NutritionRoadmapService` (679 dòng, 19 endpoint) — vùng rủi ro cao nhất hiện tại.
3. **"Đánh giá AI" thực chất là rule-based**: chưa gửi ảnh baseline/endline vào model, nên chưa đạt tinh thần AC-USER-023/025.
4. **Chưa có màn "Tổng quan" riêng** trong menu Dinh dưỡng (BA mục 9.1) và **chưa có mục "AI tư vấn dinh dưỡng"** riêng (9) — hiện dùng coach chat chung.
5. **Bác sĩ/Admin chưa theo dõi được lộ trình dinh dưỡng của người dùng** (BA Phase 4).
6. **Chưa đồng bộ Food Diary** (nhật ký bữa ăn) với bữa đã hoàn thành trong lộ trình — hai nguồn dữ liệu đang tách rời.
7. Sidebar đang báo **"done" cho cả 7 năng lực** dù mục 3–5 ở trên chưa xong → dễ hiểu sai tiến độ.

---

## 7. Đề xuất thứ tự làm tiếp

| # | Việc | Mức độ |
|---|---|---|
| 1 | Commit module dinh dưỡng theo chủ đề (entity+repo → service → controller → migration → frontend) | Cao |
| 2 | Viết test backend: preview validation, activate (1 ACTIVE), select/complete/skip, quyền truy cập ảnh | Cao |
| 3 | Nâng đánh giá endline: gửi ảnh + số liệu vào Gemini, lưu `modelVersion` thật | Cao |
| 4 | Test frontend cho Calendar / Day / Evaluation | Trung bình |
| 5 | Thêm màn "Tổng quan dinh dưỡng" + mục "AI tư vấn dinh dưỡng" | Trung bình |
| 6 | Đồng bộ bữa đã hoàn thành → nhật ký ăn uống | Trung bình |
| 7 | Sửa cờ `done` trong sidebar cho khớp thực tế | Thấp |

---

## 8. Một dòng kết luận

> **Menu Dinh dưỡng** đã ổn định ở phần nhật ký bữa ăn + phân tích AI; **tạo lộ trình dinh dưỡng** đã hoàn thành gần đủ full-stack (19 API, 8 bảng, 8 màn hình) theo tài liệu BA, nhưng **chưa commit và chưa có test**; **tạo lộ trình sức khỏe** thì đã chín hơn với đủ luồng bác sĩ duyệt và test. Phần yếu nhất hiện tại là **đánh giá cuối kỳ bằng AI thật** và **kiểm thử**.
