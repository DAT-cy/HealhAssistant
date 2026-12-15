# BÁO CÁO KIỂM THỬ – MODULE WORKOUT (BA-02)

> Ngày chạy: 09/12/2026 · Môi trường: Windows local · Không dùng dữ liệu thật
> Chuẩn áp dụng: `TEST.md` (Global QA Standard) + `TEST-PROMT.md`
> Đặc tả nghiệp vụ: `BA-02-WORKOUT-ENGINE.md`

## 1. Test Scope

| Vế | Phạm vi |
|---|---|
| Backend `HealthAssistantProject` | Module `workout` (GymWorkoutService, AdminExerciseController, ExerciseSafety, WorkoutSessionRepository) + regression toàn bộ 43 test suite |
| Frontend `heathreact` | Module Tập luyện Gym mới: `workoutEngine` service, `FitnessHome`, `ActiveWorkout`, `modules.ts` sidebar + regression toàn bộ 24 test suite |
| Không thực hiện | DB thật (MySQL) – không có môi trường DB trong phiên này; API live – cần `ASSISTANT_INTEGRATION_DB_URL` |

## 2. Requirement Analysis (tóm tắt)

Nguồn: BA-02 mục 7 (UC-01…UC-10), mục 8 (BR-001…BR-058), mục 9 (trạng thái), mục 10 (mô hình dữ liệu).

| Use Case | Hiện trạng implementation |
|---|---|
| UC-01 Hồ sơ Fitness | Một phần – dùng hồ sơ sức khỏe/cài đặt cá nhân hiện có, chưa có FitnessProfile riêng |
| UC-02 Tạo kế hoạch | Một phần – AI Roadmap tạo lịch, chưa có Workout Plan + Plan Version riêng |
| UC-03 Lịch & chi tiết buổi tập | Có – `roadmap_plan_slots`, Daily Plan |
| UC-04 Thực hiện buổi tập & ghi kết quả | Có ở mức session (start/finish/history, phân tích ảnh); chưa có bảng Set Result thật trên backend |
| UC-05 Phân tích hiệu suất | Một phần – Progress module hiện có, chưa có volume/PR theo bài tập của BA |
| UC-06 Progressive Overload | Frontend mới có engine cục bộ; backend **chưa** có ProgressionRule/Recommendation |
| UC-07 Phục hồi & sẵn sàng | Frontend mới có check-in cục bộ; backend **chưa** có RecoveryCheckin/SafetyHold |
| UC-08 AI Fitness Coach | Có – Coach chat/giới hạn an toàn (test hiện có) |
| UC-09 Doctor xem & khuyến nghị | Một phần – Doctor portal có, chưa có DoctorRecommendation cho workout |
| UC-10 Quản trị thư viện bài tập | Có – `AdminExerciseController` + phân quyền ADMIN/DOCTOR |

## 3. Requirement Traceability (chính)

| Requirement | Test Cases | Kết quả |
|---|---|---|
| UC-04 start/finish/history, BR-011/013/018/019 | `GymWorkoutSessionFlowTest` | PASS |
| BR-027 / AC-06.4 Safety Hold chặn tăng tải | `workoutEngine.test.ts` | PASS (frontend) |
| BR-021 / AC-06.1 chỉ dùng session Completed | `workoutEngine.test.ts` | PASS (frontend) |
| BR-022/023/030/031 Progressive Overload | `workoutEngine.test.ts` | PASS (frontend) |
| BR-028/029 User quyết định áp dụng, không sửa lịch sử | `ActiveWorkout.test.tsx` | PASS (frontend) |
| BR-033/034/035/036 Check-in phục hồi & báo đau | `FitnessHome.test.tsx` | PASS (frontend) |
| BR-056 kiểm tra quyền sở hữu ở server (IDOR) | `GymWorkoutSessionFlowTest`, `GymWorkoutPhotoLimitTest` | PASS |
| UC-04 E5 giới hạn 10 ảnh + cooldown | `GymWorkoutPhotoLimitTest` | PASS |
| UC-10 phân quyền thư viện bài tập | `AdminExerciseControllerTest`, `SecurityConfig` | PASS (unit) / API live BLOCKED |
| UC-06 backend (entity ProgressionRule, Recommendation) | – | NOT IMPLEMENTED |
| UC-07 backend (RecoveryCheckin, SafetyHold) | – | NOT IMPLEMENTED |
| UC-02 Plan Version, Session Snapshot | – | NOT IMPLEMENTED |
| Set Result table (BR-014) | – | NOT IMPLEMENTED |

## 4. Test Case Summary & Execution Results

| Loại | Trước khi bổ sung | Sau khi bổ sung | PASS | FAIL | BLOCKED |
|---|---:|---:|---:|---:|---:|
| Backend (JUnit) | 154 (2 skipped) | **176** (2 skipped) | 176 | 0 | 0 |
| Frontend (Jest) | 177 | **204** | 204 | 0 | 0 |
| TypeScript typecheck | PASS | PASS | – | – | – |
| ESLint (file đã sửa) | 0 | 0 | – | – | – |
| API/DB integration live | – | **2** | 2 | 0 | 0 (MySQL 8 thật qua Docker, DB riêng `health_assistant_qa`) |

Lệnh đã chạy (bằng chứng):
- `cd HealthAssistantProject && .\gradlew.bat cleanTest test` → `BUILD SUCCESSFUL`, 43 suite, 176 test, 0 fail, 2 skip.
- `cd HealthAssistantProject && $env:ASSISTANT_INTEGRATION_DB_URL="jdbc:mysql://localhost:3306/health_assistant_qa?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true"; .\gradlew.bat test --tests "health_assistant.integration.BackendApiSmokeIT"` → `BUILD SUCCESSFUL`, 2/2 integration test PASS trên MySQL thật (Docker `health-assistant-mysql`), không đụng DB `health_assistant` đang dùng.
- `npx tsc --noEmit` → không lỗi.
- `npx eslint` trên các file đã sửa → không lỗi.

Test đã bổ sung:
- Backend: `GymWorkoutSessionFlowTest` (14 case: start idempotent, slot đã xong/sai loại, bài inactive, chống chỉ định bệnh, IDOR roadmap/slot/session, finish COMPLETED/CANCELLED khi báo đau/idempotent, history).
- Backend: `GymWorkoutPhotoLimitTest` (7 case: session đóng, camera sai, giới hạn 10 ảnh, cooldown, AI chưa cấu hình, premium trước validate, IDOR).
- Frontend: `workoutEngine.test.ts` (17 case), `ActiveWorkout.test.tsx` (7 case), `FitnessHome.test.tsx` (4 case).
- Chi tiết test case: `docs/testing/test-cases/WORKOUT-TEST-CASES.md`.

## 5. Bugs Found

| ID | Mức độ | Vị trí | Mô tả |
|---|---|---|---|
| BUG-01 | MEDIUM | `src/components/ui/ProgressBar.tsx`, `CircularProgress.tsx`, `Skeleton.tsx`, `TypingIndicator.tsx` | Truy cập `ref.current` ngay trong thân render (vi phạm React Compiler rule) – có thể gây render sai dưới React 19 + compiler. |
| BUG-02 | MEDIUM | `src/hooks/useDebounce.ts`, `src/utils/performance.ts` | `useCallback(debounceFn(...))` vi phạm hooks rule; `debounce` không hủy timer khi unmount → gọi callback sau khi component đã unmount (rò rỉ timer, cảnh báo "worker failed to exit"). |
| BUG-03 | LOW | `src/components/ui/CircularProgress.tsx` | `setProgress` đồng bộ trong effect khi `animate=false` – cascading render. |
| BUG-04 | LOW | `src/components/ui/Skeleton.tsx` | Import thừa và khai báo `styles` không dùng. |
| BUG-05 | -- | Test mới của QA | 2 test mới fail lần đầu do chính test viết sai (dynamic import không hỗ trợ trong Jest; seed thiếu check-in cũ nên nút là "Check-in" chứ không phải "Check-in lại"). Đã sửa test, không phải bug sản phẩm. |
| BUG-06 | HIGH | `module/users/repository/OtpRateLimitBucketRepository.java` (`createIfMissing`) | Phát hiện khi chạy backend thật: `INSERT IGNORE` không gán cột `@Version row_version` → Hibernate update với `where row_version = null` không khớp dòng → `RollbackException: Error while committing the transaction` → signup/forgot-password trả **500** thay vì 202. Đã sửa: thêm `row_version = 0` vào câu insert. |
| BUG-07 | LOW | `integration/BackendApiSmokeIT` | Test kỳ vọng `GET /personal-assistant/profile` trả 403 cho gói FREE, nhưng theo thiết kế endpoint này mở cho mọi tài khoản (bước bắt buộc trước khi tạo lộ trình); chỉ `/chat` và tài liệu mới cần Premium. Đã sửa test để kiểm tra `/chat` trả 403. |

## 6. Root Cause Analysis

- BUG-01/03: Animated.Value giữ trong `useRef` và đọc trong render; pattern cũ trước khi React Compiler rule được bật.
- BUG-02: memo hóa hàm debounce bằng `useCallback` trực tiếp trên hàm trả về, và không có hàm `cancel()` để dọn timer.
- BUG-04: Dọn dẹp component khi port sang UI kit, chưa xóa phần thừa.

## 7. Bugs Fixed

| ID | Cách sửa | File |
|---|---|---|
| BUG-01 | `useRef(...).current` → `useState(() => new Animated.Value(...))` (giữ ổn định giữa render, không truy cập ref trong render) | `ProgressBar.tsx`, `CircularProgress.tsx`, `Skeleton.tsx`, `TypingIndicator.tsx` |
| BUG-02 | `debounce` trả về hàm có `.cancel()`; `useDebounce` dùng `useMemo` và hủy timer khi unmount/đổi phụ thuộc | `utils/performance.ts`, `hooks/useDebounce.ts` |
| BUG-03 | Khi `animate=false` tính trực tiếp từ `value`, chỉ setState qua listener khi có animation | `CircularProgress.tsx` |
| BUG-04 | Xóa import/khai báo không dùng | `Skeleton.tsx` |

## 8. Files Changed

Đã sửa:
- `heathreact/src/components/ui/ProgressBar.tsx`
- `heathreact/src/components/ui/CircularProgress.tsx`
- `heathreact/src/components/ui/Skeleton.tsx`
- `heathreact/src/components/ui/TypingIndicator.tsx`
- `heathreact/src/hooks/useDebounce.ts`
- `heathreact/src/utils/performance.ts`

Đã thêm (từ task trước + QA):
- `heathreact/src/features/Health/services/workoutEngine.ts` (+ `.test.ts`)
- `heathreact/src/features/Health/pages/FitnessHome.tsx` (+ `.test.tsx`)
- `heathreact/src/features/Health/pages/ActiveWorkout.tsx` (+ `.test.tsx`)
- `heathreact/app/(user)/fitness-home.tsx`, `heathreact/app/(user)/active-workout.tsx`
- `HealthAssistantProject/src/test/java/health_assistant/module/workout/service/GymWorkoutSessionFlowTest.java`
- `HealthAssistantProject/src/test/java/health_assistant/module/workout/service/GymWorkoutPhotoLimitTest.java`

## 9. Build Results

| Vế | Kết quả |
|---|---|
| Backend `gradlew test` | BUILD SUCCESSFUL |
| Frontend `tsc --noEmit` | PASS |
| Frontend `jest` | PASS |

## 10. Regression Results

- Backend: chạy lại toàn bộ 43 suite sau khi thêm test → không fail, không error.
- Frontend: chạy lại toàn bộ 24 suite sau khi sửa các component UI → 204/204 PASS (các màn dùng ProgressBar/CircularProgress/Skeleton/TypingIndicator không bị ảnh hưởng).

## 11. Remaining Issues / Chưa đáp ứng BA

Các hạng mục dưới đây chưa có implementation (hoặc chỉ có bản offline ở frontend) – cần quyết định PO/Fitness Reviewer trước khi triển khai:

1. Backend chưa có: `ProgressionRule`, `ProgressionRecommendation`, `SafetyHold`, `RecoveryCheckin`, `WorkoutPlanVersion`, `SetResult`, `OutboxEvent`, `DoctorRecommendation` cho workout.
2. Đề xuất tăng tải hiện chỉ lưu trên thiết bị (SecureStore/localStorage), chưa đồng bộ server; ngưỡng tăng tải là giá trị minh họa chờ phê duyệt (BR-058).
3. Chưa có Session Snapshot (BR-007) – plan đổi trong lúc tập có thể ảnh hưởng buổi đang chạy.
4. Chưa có đồng bộ offline pending set lên server (NFR-03/04) và idempotency key cho set/event.
5. Chưa có màn Workout Summary, Progression Review, Exercise Library (user), Doctor Recommendation.
6. `GymWorkoutService` lưu kết quả set dạng chuỗi AI feedback + reps tổng, chưa lưu từng set reps/load/RPE (BR-014).
7. ESLint còn vi phạm ở `RunningCardio.tsx` (đọc ref khi render, dòng 51/56/183) – là code có sẵn, không thuộc phạm vi module workout lần này; vá lại cần refactor lớn logic GPS/đếm bước nên ghi nhận thay vì sửa rủi ro.
8. Các shadcn wrapper `.js` (accordion/card/dialog…) báo lỗi import `*.vue` – template cũ không dùng ở app, không ảnh hưởng runtime.

## 12. Limitations

- MySQL 8 + backend Spring Boot chạy thật trong phiên: API/DB integration đã PASS (`BackendApiSmokeIT`). E2E thật trên thiết bị di động vẫn chưa chạy.
- Không kiểm thử trên thiết bị thật (iOS/Android); UI được kiểm bằng React Native Testing Library.

## 13. Final Verdict

**PASS WITH WARNINGS** cho phạm vi đã thực thi (frontend workout module + backend workout module unit test + regression toàn dự án):
- 400 test thực thi (backend 188, 2 skip; frontend 212), 0 FAIL.
- Không còn lỗi Critical/High trong phạm vi đã sửa.
- Nhiều Use Case của BA-02 (Progressive Overload backend, Recovery/Safety Hold, Plan Version, Set Result) chưa được triển khai → chưa thể nghiệm thu đầy đủ module theo mục 17 của BA.
- API/DB live: **PASS** (2/2 trên MySQL thật). E2E trên thiết bị thật: chưa chạy.

## 14. Đợt kiểm thử bổ sung – 10/12/2026

Chạy lại theo TEST.md/TEST-PROMT.md đối chiếu BA-02; cả hai suite nền đều PASS trước khi bổ sung, sau đó rà soát mã nguồn để tìm lỗ hổng và bổ sung test.

### Bugs Found & Fixed

| ID | Mức độ | Vị trí | Mô tả | Cách sửa |
|---|---|---|---|---|
| BUG-08 | MEDIUM | `workoutEngine.ts` `sessionsThisWeek` | Đếm cả session CompletedEarly/Interrupted và dữ liệu của tuần khác/ngày không hợp lệ → tiến độ tuần sai (BR-012) | Chỉ đếm `Completed`, giới hạn [Thứ hai, Chủ nhật), bỏ ngày không hợp lệ |
| BUG-09 | MEDIUM | `workoutEngine.ts` `validSessionsFor`/`sessionVolume` | Set âm hoặc NaN vẫn được dùng để phân tích tăng tải, volume trả NaN (BR-014/BR-015) | Thêm `isValidSet`, loại buổi/set không hợp lệ |
| BUG-10 | LOW | `workoutEngine.ts` `roundToStep` | Sai số số thực của phép nhân; bước tạ 0/NaN cho kết quả rác | Làm tròn 2 chữ số, chặn bước ≤ 0/không hữu hạn |
| BUG-11 | LOW | `workoutEngine.ts` `loadWorkoutEngineState` | `appliedLoads` dạng mảng và `safetyHold` thiếu trường vẫn được nhận → lỗi khi dùng (test FE-33 phát hiện thêm mảng) | Chuẩn hóa kiểu dữ liệu đọc từ storage |
| BUG-12 | HIGH | `GymWorkoutService.start` | Truyền thiếu một trong hai `roadmapId`/`slotId` → tra khung tập với roadmap null hoặc bỏ qua kiểm tra khung tập → lỗi 500/không kiểm tra quyền sở hữu (BR-011/BR-056) | Bắt buộc có cả hai hoặc không có cả hai |
| BUG-13 | MEDIUM | `ActiveWorkout.tsx` | RPE chỉ một giá trị cho mọi set; set âm/NaN vẫn được lưu; quyết định đề xuất có thể bị ghi trùng (BR-026/BR-015/BR-030) | RPE theo từng set, chặn set không hợp lệ, chống ghi trùng quyết định |
| BUG-14 | LOW | `FitnessHome.tsx` | Không cảnh báo khi phục hồi kém dù BA-02 UC-07/BR-031 yêu cầu xét tín hiệu phục hồi | Thêm gợi ý giữ/giảm tải (không kết luận y khoa) |

### Files Changed
- `heathreact/src/features/Health/services/workoutEngine.ts` (+ `.test.ts`)
- `heathreact/src/features/Health/pages/ActiveWorkout.tsx` (+ `.test.tsx`)
- `heathreact/src/features/Health/pages/FitnessHome.tsx` (+ `.test.tsx`)
- `HealthAssistantProject/src/main/java/health_assistant/module/workout/service/GymWorkoutService.java`
- `HealthAssistantProject/src/test/java/health_assistant/module/workout/service/GymWorkoutSessionFlowTest.java`
- `HealthAssistantProject/src/test/java/health_assistant/module/workout/dto/GymSessionRequestValidationTest.java` (mới)

### Kết quả sau sửa (bằng chứng)

- `cd HealthAssistantProject && .\gradlew.bat cleanTest test` → `BUILD SUCCESSFUL`, 45 suite, **188 test**, 0 fail, 2 skip.
- `cd heathreact && npm test -- --ci` → **212/212 PASS** (24 suite).
- `npx tsc --noEmit` → không lỗi.
- `npx eslint` trên các file đã sửa → không lỗi.

### Regression
- Toàn bộ suite backend và frontend chạy lại sau khi sửa → không phát sinh lỗi mới.
- API contract: không đổi endpoint/DTO; chỉ thêm kiểm tra đầu vào ở service.

### Còn tồn tại (giữ nguyên từ mục 11)
- Backend chưa có `ProgressionRule`, `SetResult`, `SafetyHold`, `RecoveryCheckin`, `PlanVersion` → Progressive Overload/Recovery mới chạy ở frontend offline. Cần PO/Fitness Reviewer chốt trước khi triển khai (BR-058).
- Chưa chạy E2E trên thiết bị thật (không có emulator trong phiên).
