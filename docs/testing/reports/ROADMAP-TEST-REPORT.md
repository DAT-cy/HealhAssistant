# Lộ trình (roadmap) – Báo cáo kiểm thử

Ngày: 2026-12-20 · Phạm vi: luồng tạo lộ trình mới, nhánh lộ trình con, nút kích hoạt, trạng thái lộ trình.

## 1. Phạm vi kiểm thử
- Backend: `RoadmapLifecycleService` (tạo lộ trình, kích hoạt, "tạo lộ trình tiếp theo"), `GeminiCoachController` (activate / approved activate), lịch sử lộ trình.
- Frontend: màn "Lộ trình của bạn" (`Roadmap.tsx`), chi tiết lộ trình (`RoadmapDetail.tsx`), tổng quan (`RoadmapOverview.tsx`), wizard (`RoadmapWizardModal.tsx`).

## 2. Phân tích yêu cầu
| ID | Yêu cầu |
|---|---|
| R1 | Tạo lộ trình mới luôn tạo BẢN GHI MỚI, không ghi đè/lưu trữ bản cũ. |
| R2 | Chỉ một lộ trình hoạt động; lộ trình đang chạy trước đó chuyển `PAUSED` (không phải `COMPLETED`/`ARCHIVED`). |
| R3 | "Tạo lộ trình tiếp theo" chỉ từ lộ trình đã `COMPLETED`, sinh BẢN GHI MỚI là con của A (`previous_roadmap_id = A.id`), không ghép vào A. |
| R4 | Không có trạng thái `ARCHIVED`. |
| R5 | Màn "Lộ trình của bạn" hiện tất cả lộ trình; có nhánh/không nhánh rõ ràng. |
| R6 | Nút kích hoạt có ở mọi lộ trình trừ lộ trình `COMPLETED` và đang chờ bác sĩ. |

## 3. Truy vết yêu cầu
| Requirement | Test case | Kết quả |
|---|---|---|
| R1 | BE: `activationCreatesBrandNewRecordAndPausesPreviousPlan` | PASS |
| R2 | BE: `activationCreatesBrandNewRecordAndPausesPreviousPlan`, E2E kích hoạt qua UI | PASS |
| R3 | BE: `nextRoadmapFromCompletedParentCreatesChildRecordInsteadOfMerging`, `nextRoadmapRequiresCompletedParent`, `nextRoadmapRejectedWhenParentAlreadyHasChild` | PASS |
| R4 | Grep toàn bộ `src` BE/FE: không còn tham chiếu `ARCHIVED` trong lộ trình | PASS |
| R5 | UI: màn Lộ trình hiển thị A (#8) gốc, A.1 (#9) thụt vào trong nhánh của A; C (#10) đứng riêng | PASS |
| R6 | FE: `lộ trình đã hoàn thành không có nút kích hoạt, lộ trình đang chờ bác sĩ cũng không`; UI: #8 không có nút, #9 (đang hoạt động) không có, #10 có nút | PASS |

## 4. Tóm tắt test case
- Backend unit: 7 test trong `RoadmapLifecycleServiceTest` (gồm 3 test mới cho nhánh lộ trình con).
- Backend toàn bộ: `gradlew test` → PASS.
- Frontend: `npm run check` (typecheck + jest) → 40 suite / 310 test PASS.

## 5. Kết quả thực thi
| Hạng mục | Kết quả |
|---|---|
| Backend build (`gradlew build -x test`) | PASS |
| Backend test (`gradlew test`) | PASS |
| Frontend typecheck + test | PASS |
| Docker backend rebuild | PASS (Started in ~15s) |
| Expo web chạy tại :8082 | PASS |

## 6. Lỗi phát hiện & đã sửa
1. **HIGH** – "Tạo lộ trình tiếp theo" ghép buổi tập vào chính lộ trình cha thay vì tạo lộ trình con.
   - Nguyên nhân gốc: `mergeNext`/`mergeInto` sửa trực tiếp bản ghi cha.
   - Sửa: `RoadmapLifecycleService.activate(..., parentRoadmapId)` tạo bản ghi mới `previousRoadmapId = cha`; controller (`/roadmap/activate`, `/roadmap/approved/{id}/activate`) dùng hàm này; xóa `mergeNext`/`mergeNextForUser`/`mergeInto`.
2. **HIGH** – Tạo lộ trình mới gắn `previousRoadmapId` như bản thay thế.
   - Sửa: `createVersion` nhận `previousRoadmapId` tường minh; tạo mới thường truyền `null`.
3. **MEDIUM** – Lộ trình nháp bị đặt `ARCHIVED`; `history()` lọc theo `ARCHIVED`.
   - Sửa: nháp đã dùng thì xóa; `history()` bỏ lọc `ARCHIVED`; FE bỏ mục `ARCHIVED` khỏi bảng trạng thái.
4. **MEDIUM** – Nút kích hoạt hiện cả với lộ trình đang chờ bác sĩ.
   - Sửa: `canActivate = !isActive && !waiting && item.status !== 'COMPLETED'`.
5. **LOW** – Thông báo/label còn nói "ghép vào lộ trình hiện tại".
   - Sửa: "Đã tạo lộ trình tiếp theo" / "Tạo lộ trình tiếp theo".

## 7. File đã chỉnh sửa
- `HealthAssistantProject/.../coach/service/RoadmapLifecycleService.java`
- `HealthAssistantProject/.../coach/controller/GeminiCoachController.java`
- `HealthAssistantProject/src/test/.../RoadmapLifecycleServiceTest.java`
- `heathreact/src/features/Health/pages/Roadmap.tsx`, `Roadmap.test.tsx`, `RoadmapOverview.tsx`, `RoadmapDetail.tsx`
- `heathreact/src/features/Health/components/RoadmapWizardModal.tsx`

## 8. Dữ liệu kiểm thử
- Đã xóa toàn bộ dữ liệu lộ trình/yêu cầu bác sĩ/daily plan của user test (#2): `roadmaps`, `roadmap_plan_slots`, `roadmap_evaluations`, `roadmap_evidences`, `roadmap_previews`, `doctor_review_requests`, `review_messages`, `doctor_reviews`, `daily_plans`, `activity_sessions`.

## 9. Hạn chế
- Wizard "Tạo lộ trình mới" trên web yêu cầu bước quét ảnh tư thế; trình duyệt automation không chọn được tệp ảnh nên chưa chạy hết wizard qua UI. Phần tạo/kích hoạt/nhánh đã được kiểm chứng bằng unit test backend, test frontend và dữ liệu thực trên UI.
- Luồng duyệt bác sĩ cho lộ trình con (`/roadmap/approved/{id}/activate`) được kiểm bằng code + unit test, chưa chạy E2E vì tài khoản bác sĩ seed không đăng nhập được trong môi trường Docker hiện tại (401).

## 10. Kết luận
**PASS WITH WARNINGS** – các luồng chính đạt yêu cầu; hạn chế còn lại là phạm vi kiểm thử E2E qua UI (bước ảnh tư thế) và luồng duyệt bác sĩ.
