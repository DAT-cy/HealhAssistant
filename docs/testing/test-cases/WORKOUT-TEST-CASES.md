# WORKOUT MODULE – TEST CASES

> Nguồn: `BA-02-WORKOUT-ENGINE.md` · Chuẩn: `TEST.md`
> Ký hiệu: ✅ PASS · ❌ FAIL · ⛔ BLOCKED · ⬜ NOT EXECUTED
> Các test dưới đây đã được thực thi thật bằng `gradlew test` (backend) và `jest` (frontend).

## 1. Backend – `GymWorkoutSessionFlowTest` (Unit/Service)

| ID | Requirement | Test | Type | Data | Expected | Actual | Status |
|---|---|---|---|---|---|---|---|
| BE-01 | UC-04 main | startCreatesInProgressSessionAndMarksSlot | Positive | Slot UPCOMING, bài BENCH_PRESS | Session IN_PROGRESS, reps 0, NOT_MEASURED, slot IN_PROGRESS | Đúng | ✅ |
| BE-02 | BR-017/idempotent | startIsIdempotentWhileASessionIsAlreadyInProgress | Boundary | Đã có session IN_PROGRESS | Trả session cũ, không tạo mới | Đúng | ✅ |
| BE-03 | UC-04 E / trạng thái | startRejectsSlotThatAlreadyFinished | Negative | Slot COMPLETED | IllegalArgumentException "đã kết thúc" | Đúng | ✅ |
| BE-04 | BR-008 | startRejectsNonGymSlotType | Negative | activityType NUTRITION | IllegalArgumentException | Đúng | ✅ |
| BE-05 | BR-008 | startRejectsInactiveExercise | Negative | Exercise inactive | EntityNotFoundException | Đúng | ✅ |
| BE-06 | UC-04 E3 / BR-009 | startBlocksContraindicatedExerciseForUserDisease | Negative | Bệnh KNEE_OA chống chỉ định | IllegalArgumentException, không tạo session | Đúng | ✅ |
| BE-07 | BR-056 | startRejectsRoadmapOfAnotherUser | Security/IDOR | Roadmap của user khác | EntityNotFoundException | Đúng | ✅ |
| BE-08 | BR-001 | startRejectsInactiveRoadmap | Negative | Roadmap PAUSED | IllegalArgumentException | Đúng | ✅ |
| BE-09 | BR-013 | finishCompletedStoresActualResultSeparatelyFromPlan | Positive | 30 reps, RPE rating 4, notes | COMPLETED, USER_ENTRY, notes trim, slot COMPLETED | Đúng | ✅ |
| BE-10 | BR-013 | finishWithoutRepetitionsKeepsSourceNotMeasured | Boundary | repetitions null | reps 0, NOT_MEASURED | Đúng | ✅ |
| BE-11 | BR-018 / BR-035 | finishWithReportedPainCancelsAndSkipsSlot | Exception/Safety | reportedPain=true | CANCELLED, reps 0, slot SKIPPED + lý do | Đúng | ✅ |
| BE-12 | UC-04 A5 | finishIsIdempotentForCompletedSession | Boundary | Session đã COMPLETED | Không ghi đè, không cập nhật slot | Đúng | ✅ |
| BE-13 | BR-056 | finishRejectsSessionOfAnotherUser | Security/IDOR | Session của user khác | EntityNotFoundException | Đúng | ✅ |
| BE-14 | BR-056 / history | historyRejectsSlotOfAnotherUser | Security/IDOR | Slot của user khác | EntityNotFoundException | Đúng | ✅ |
| BE-15 | UC-03 | historyReturnsRecentSessionsOfOwnSlot | Positive | 1 session cũ | Trả đúng id | Đúng | ✅ |
| BE-23 | BR-011 | startRejectsSlotWithoutRoadmap | Negative | slotId có, roadmapId null | IllegalArgumentException, không tạo session | Đúng | ✅ |
| BE-24 | BR-011 | startRejectsRoadmapWithoutSlot | Negative | roadmapId có, slotId null | IllegalArgumentException, không tạo session | Đúng | ✅ |
| BE-25 | UC-04 tự tập | startAllowsFreestyleSessionWithoutRoadmapOrSlot | Positive | roadmapId/slotId null | Tạo session IN_PROGRESS, không đụng slot | Đúng | ✅ |
| BE-26 | BR-015 | GymSessionRequestValidationTest – reps âm / rating ngoài 1–5 / notes > 500 | Negative/Boundary | DTO không hợp lệ | Vi phạm validation | Đúng | ✅ |

## 2. Backend – `GymWorkoutPhotoLimitTest` (Unit/Service)

| ID | Requirement | Test | Type | Expected | Status |
|---|---|---|---|---|---|
| BE-16 | UC-08 giới hạn | rejectsPhotoWhenSessionIsNoLongerInProgress | Negative | IllegalArgumentException, không gọi AI | ✅ |
| BE-17 | Input validation | rejectsInvalidCameraFacing | Negative | IllegalArgumentException | ✅ |
| BE-18 | UC-04 E5 | rejectsEleventhPhotoInTheSameSession | Boundary (10 → 11) | Chặn, không validate ảnh, không gọi AI | ✅ |
| BE-19 | UC-04 E5 | rejectsPhotoDuringCooldownWindow | Boundary | Chặn khi < 5 giây | ✅ |
| BE-20 | EX-15 | rejectsWhenAiIsNotConfiguredAfterValidation | Exception | IllegalStateException sau khi validate ảnh | ✅ |
| BE-21 | AC-08.1 | requiresPremiumBeforeAnyImageValidation | Security | AccessDeniedException, không validate/gọi AI | ✅ |
| BE-22 | BR-056 | rejectsSessionOfAnotherUser | Security/IDOR | EntityNotFoundException | ✅ |

## 3. Frontend – `workoutEngine.test.ts` (Unit)

| ID | Requirement | Test | Type | Expected | Status |
|---|---|---|---|---|---|
| FE-01 | BR-023 | không có buổi tập hợp lệ → NoRecommendation | Boundary (empty) | NoRecommendation, load null | ✅ |
| FE-02 | BR-022 | chỉ có 1 buổi → Maintain | Boundary (1 < min) | Maintain | ✅ |
| FE-03 | UC-06 / Double Progression | đủ 2 buổi đạt max reps → Increase +2.5kg | Positive | Increase, +1 bước | ✅ |
| FE-04 | BR-021 | chưa đạt max reps/thiếu set → Maintain | Negative | Maintain | ✅ |
| FE-05 | BR-031 | RPE ≥ 9 → DeloadReview, giảm tải | Boundary | DeloadReview, load giảm | ✅ |
| FE-06 | BR-026 | RPE ≤ 8 → vẫn Increase | Boundary | Increase | ✅ |
| FE-07 | BR-027 / AC-06.4 | Safety Hold → Reduce, không tăng | Negative | Reduce, lý do chứa "Đau vai" | ✅ |
| FE-08 | BR-035/036 | báo đau → Reduce | Negative | Reduce | ✅ |
| FE-09 | BR-021 / AC-06.1 | chỉ dùng session Completed | Negative | Loại CompletedEarly/Interrupted/set rỗng | ✅ |
| FE-10 | BR-030 | id đề xuất ổn định để tránh lặp | Boundary | 2 lần tạo cùng id | ✅ |
| FE-11 | – | roundToStep theo bước tạ, không âm | Boundary | 41.2→40, 43.8→45, -5→0 | ✅ |
| FE-12 | BR-029 | currentLoadFor ưu tiên tải đã chấp nhận | Positive | 47.5 | ✅ |
| FE-13 | UC-03 | workoutDayFor đúng thứ, Chủ nhật = nghỉ | Boundary | Thứ 2 → upper-a, CN → null | ✅ |
| FE-14 | – | sessionsThisWeek chỉ đếm từ Thứ 2 | Boundary | 2 | ✅ |
| FE-15 | NFR-03 | lưu/đọc lại state offline | Positive | State bằng nhau | ✅ |
| FE-16 | NFR-03 | dữ liệu hỏng → state rỗng, không crash | Exception | State rỗng | ✅ |
| FE-29 | BR-012 | sessionsThisWeek bỏ buổi chưa hoàn tất và buổi tuần sau | Negative/Boundary | Chỉ đếm Completed trong tuần | ✅ |
| FE-30 | BR-014/015 | validSessionsFor loại buổi có set âm hoặc NaN | Negative | Chỉ giữ buổi hợp lệ | ✅ |
| FE-31 | BR-014 | sessionVolume bỏ qua set không hợp lệ thay vì NaN | Exception | 400 | ✅ |
| FE-32 | – | roundToStep tránh sai số số thực, bước 0/NaN | Boundary | 30, 41.25, 0, 0 | ✅ |
| FE-33 | NFR-03 | dữ liệu lưu sai kiểu → chuẩn hóa an toàn | Exception | State rỗng | ✅ |

## 4. Frontend – `ActiveWorkout.test.tsx` (Component)

| ID | Requirement | Test | Type | Status |
|---|---|---|---|---|
| FE-17 | UC-03 | hiện mục tiêu set × rep từ kế hoạch | Positive | ✅ |
| FE-18 | BR-014 | chưa có set → không cho kết thúc | Boundary | ✅ |
| FE-19 | UC-04 | hoàn thành set → đếm đúng, chạy nghỉ | Positive | ✅ |
| FE-20 | UC-04 | kết thúc → lưu session Completed | Positive | ✅ |
| FE-21 | BR-028/029 | áp dụng → lưu decision Accepted, không sửa lịch sử | Business Rule | ✅ |
| FE-22 | BR-030 | bỏ qua → lưu decision Rejected | Business Rule | ✅ |
| FE-23 | Navigation | chọn bài khác → về danh sách | Positive | ✅ |
| FE-34 | BR-026 | RPE từng set được lưu cùng set | Positive | ✅ |
| FE-35 | BR-030 | quyết định không bị ghi trùng cho cùng đề xuất | Business Rule | ✅ |

## 5. Frontend – `FitnessHome.test.tsx` (Component)

| ID | Requirement | Test | Type | Status |
|---|---|---|---|---|
| FE-24 | UC-07 | chưa có dữ liệu → mời check-in | Boundary | ✅ |
| FE-25 | BR-035 | báo đau → Safety Hold active | Business Rule | ✅ |
| FE-26 | BR-033 | không đau → lưu check-in, không Safety Hold | Positive | ✅ |
| FE-27 | BR-034 | check-in sau không đau → gỡ Safety Hold | Regression | ✅ |
| FE-28 | BR-031 | phục hồi kém → gợi ý giữ/giảm tải, không kết luận y khoa | Business Rule | ✅ |

## 6. Các test case chưa thực thi được

| ID | Lý do | Trạng thái |
|---|---|---|
| API-01…: API thật cho start/finish/analyze-photo, phân quyền 401/403 | Thiếu backend + MySQL chạy trong phiên | ⛔ BLOCKED |
| DB-01…: ràng buộc FK/unique workout_sessions, snapshot, set_result | Chưa có bảng trong schema; thiếu DB | ⛔ BLOCKED |
| E2E-01…: luồng tạo lộ trình → tập → đề xuất tăng tải trên thiết bị | Chưa có thiết bị/emulator; nhiều màn hình BA chưa triển khai | ⛔ BLOCKED |
