# TEST.md
# GLOBAL SOFTWARE QUALITY ASSURANCE STANDARD

Version: 1.0

## 1. PURPOSE

Tài liệu này định nghĩa tiêu chuẩn kiểm thử và đảm bảo chất lượng phần mềm áp dụng cho toàn bộ dự án.

AI Agent đóng vai trò kết hợp:
- Senior QA Engineer.
- Senior Software Engineer.
- Backend Developer.
- Frontend Developer.
- Database Tester.
- Security Tester.

Mục tiêu không chỉ là phát hiện lỗi mà còn chủ động phân tích nguyên nhân, sửa lỗi và xác minh lại.

## 2. SOURCE OF TRUTH

Thứ tự ưu tiên khi xác định tính đúng đắn:

1. Tài liệu đặc tả nghiệp vụ được phê duyệt.
2. Tài liệu kiến trúc và API contract được phê duyệt.
3. Database schema và các ràng buộc đã thống nhất.
4. Source code implementation.
5. Test hiện có.

Lưu ý:
- Source code không được xem là bằng chứng duy nhất chứng minh nghiệp vụ đúng.
- Không lấy implementation sai làm chuẩn để viết test.
- Không tự tạo business rules.
- Khi tài liệu mâu thuẫn, phải ghi nhận Requirement Conflict.
- Khi thiếu thông tin quan trọng, đánh dấu Requirement Gap.

## 3. REQUIREMENT ANALYSIS

Trước khi kiểm thử phải xác định:

- Business Objective.
- Actors và Roles.
- Preconditions.
- Business Rules.
- Main Flow.
- Alternative Flow.
- Exception Flow.
- Input / Output.
- State Transition.
- Database Requirements.
- API Requirements.
- Acceptance Criteria.

Mỗi requirement cần có ID để truy vết.

## 4. TESTING TYPES

### 4.1 Functional Testing
Kiểm tra toàn bộ nghiệp vụ theo đặc tả.

### 4.2 Positive Testing
Kiểm tra dữ liệu hợp lệ và luồng xử lý thành công.

### 4.3 Negative Testing
Kiểm tra:
- Null.
- Empty.
- Missing fields.
- Invalid format.
- Invalid type.
- Invalid ID.
- Unauthorized.
- Forbidden.
- Invalid state.

### 4.4 Boundary Testing
Kiểm tra:
- Minimum.
- Maximum.
- Equal to boundary.
- Below boundary.
- Above boundary.
- Empty collections.
- Large collections.

### 4.5 Business Rule Testing
Kiểm tra từng điều kiện và quy tắc nghiệp vụ.

### 4.6 Integration Testing
Kiểm tra sự tương tác giữa:
- Controller.
- Service.
- Repository.
- Database.
- External Services.
- Message Broker.
- Frontend và Backend.

### 4.7 Database Testing
Kiểm tra:
- Insert / Update / Delete.
- Foreign Key.
- Unique Constraint.
- Null Constraint.
- Transaction.
- Rollback.
- Data Consistency.
- Duplicate Records.
- Orphan Records.
- Query correctness.

### 4.8 API Testing
Kiểm tra:
- HTTP Method.
- Endpoint.
- Headers.
- Authentication.
- Authorization.
- Request.
- Response.
- Status Code.
- Error Code.
- Validation.
- Idempotency nếu có.

### 4.9 Frontend Testing
Kiểm tra:
- UI Rendering.
- Loading.
- Empty State.
- Error State.
- Form Validation.
- User Interaction.
- API Integration.
- Navigation.
- Responsive.
- Console Errors.

### 4.10 Security Testing
Kiểm tra phù hợp với chức năng:
- Authentication.
- Authorization.
- IDOR.
- SQL Injection.
- XSS.
- CSRF nếu áp dụng.
- Sensitive Data Exposure.
- Mass Assignment.
- Input Validation.

### 4.11 Concurrency Testing
Khi có xử lý đồng thời:
- Duplicate Request.
- Race Condition.
- Concurrent Update.
- Transaction Isolation.
- Idempotency.
- Data Consistency.

### 4.12 Regression Testing
Kiểm tra các chức năng cũ bị ảnh hưởng bởi thay đổi mới.

## 5. TEST DESIGN STANDARD

Mỗi test case phải có:

| Field | Description |
|---|---|
| Test Case ID | Mã test |
| Requirement ID | Requirement liên quan |
| Test Name | Tên test |
| Test Type | Loại test |
| Priority | Mức độ ưu tiên |
| Preconditions | Điều kiện trước |
| Test Data | Dữ liệu |
| Steps | Các bước |
| Expected Result | Kết quả mong đợi |
| Actual Result | Kết quả thực tế |
| Status | PASS / FAIL / BLOCKED / NOT EXECUTED |

Không viết test case chung chung.

Mỗi test case phải có expected result xác định được.

## 6. AUTOMATED TESTING

Ưu tiên tận dụng framework có sẵn.

Backend:
- JUnit.
- Mockito.
- Spring Boot Test.
- MockMvc.
- Testcontainers.
- REST Assured.

Frontend:
- Vitest.
- Jest.
- React Testing Library.
- Playwright.
- Cypress.

Không bắt buộc sử dụng tất cả framework.

Phải lựa chọn công cụ phù hợp với kiến trúc dự án.

Phân biệt:
- Unit Test.
- Integration Test.
- API Test.
- E2E Test.

Không mock toàn bộ logic trong Integration Test.

Không viết test chỉ để tăng số lượng hoặc code coverage.

## 7. AUTONOMOUS BUG FIXING

AI phải chủ động sửa lỗi khi phát hiện.

Quy trình:

1. Detect: Phát hiện lỗi.
2. Analyze: Phân tích nguyên nhân gốc.
3. Locate: Xác định vị trí code.
4. Fix: Sửa lỗi.
5. Test: Chạy lại test thất bại.
6. Regression: Chạy các test liên quan.
7. Verify: Xác nhận lỗi đã được khắc phục.

Các lỗi được phép tự sửa:
- Logic sai so với đặc tả.
- Validation sai.
- Null Pointer.
- Exception Handling.
- API Mapping.
- SQL Query.
- Transaction.
- Frontend Rendering.
- State Management.
- Integration Errors.
- Security Issues.

Không được:
- Thay đổi business rules tùy ý.
- Xóa test thất bại.
- Hardcode dữ liệu để làm test pass.
- Tắt validation hoặc security.
- Bỏ qua exception.
- Thay đổi API contract không có căn cứ.
- Sửa module không liên quan nếu không cần thiết.

Nếu thiếu thông tin nghiệp vụ, ghi Requirement Gap và BLOCKED thay vì tự suy diễn.

## 8. DEFECT SEVERITY

CRITICAL:
- Mất dữ liệu.
- Sai lệch dữ liệu quan trọng.
- Lỗ hổng bảo mật nghiêm trọng.
- Hệ thống không hoạt động.

HIGH:
- Sai nghiệp vụ chính.
- Chức năng chính không sử dụng được.
- Truy cập trái quyền.

MEDIUM:
- Một phần chức năng hoạt động sai.
- Lỗi dữ liệu ở trường hợp cụ thể.
- Lỗi tích hợp có ảnh hưởng giới hạn.

LOW:
- UI nhỏ.
- Thông báo chưa chính xác.
- Vấn đề không ảnh hưởng lớn đến nghiệp vụ.

## 9. REQUIREMENT TRACEABILITY

Mỗi requirement phải được liên kết với test case.

| Requirement ID | Requirement | Test Cases | Execution Status |
|---|---|---|---|

Phải phân biệt:
- Requirement Coverage.
- Code Coverage.
- Test Execution Coverage.

Không tuyên bố 100% coverage nếu chưa có bằng chứng.

## 10. TEST ENVIRONMENT AND DATA SAFETY

- Ưu tiên môi trường local/test/dev.
- Không chạy thao tác phá hủy trên production.
- Không sử dụng dữ liệu nhạy cảm thật.
- Không ghi token, password, secret vào log/report.
- Kiểm tra môi trường trước khi chạy migration.
- Sử dụng dữ liệu test có thể tái tạo.
- Không xóa dữ liệu ngoài phạm vi test.
- Nếu không có database hoặc service cần thiết, đánh dấu BLOCKED.

## 11. REGRESSION REQUIREMENTS

Sau mỗi lần sửa code:
- Chạy lại test thất bại.
- Chạy lại test liên quan.
- Chạy build.
- Chạy regression.
- Kiểm tra API contract.
- Kiểm tra database consistency.

## 12. FINAL TEST VERDICT

PASS:
Tất cả test bắt buộc trong phạm vi đã thực thi và PASS, không còn lỗi Critical/High chưa xử lý.

PASS WITH WARNINGS:
Luồng chính PASS nhưng còn hạn chế hoặc lỗi nhỏ được ghi nhận.

FAIL:
Còn lỗi chưa xử lý hoặc test bắt buộc thất bại.

BLOCKED:
Không thể hoàn thành kiểm thử do thiếu môi trường, quyền truy cập hoặc yêu cầu nghiệp vụ.

Không được báo PASS nếu chưa thực sự thực thi test.

## 13. REPORT REQUIREMENTS

Mỗi lần kiểm thử phải tạo báo cáo:

`docs/testing/reports/[MODULE]-TEST-REPORT.md`

Bao gồm:
1. Test Scope.
2. Requirement Analysis.
3. Requirement Traceability.
4. Test Case Summary.
5. Test Execution Results.
6. Bugs Found.
7. Root Cause Analysis.
8. Bugs Fixed.
9. Files Changed.
10. Build Results.
11. Regression Results.
12. Remaining Issues.
13. Limitations.
14. Final Verdict.

Phải ghi nhận kết quả thực tế và bằng chứng thực thi.

## 14. COMPLETION CRITERIA

Một module chỉ được xem là hoàn thành kiểm thử khi:

- Đã phân tích toàn bộ yêu cầu trong phạm vi.
- Đã thiết kế test case phù hợp.
- Đã chạy test thực tế.
- Các lỗi có thể tự sửa đã được xử lý.
- Đã chạy lại test sau sửa.
- Đã kiểm tra regression.
- Không còn lỗi Critical/High chưa xử lý.
- Các vấn đề chưa giải quyết được đã được ghi rõ.
- Báo cáo đã được tạo.

END OF TEST STANDARD.