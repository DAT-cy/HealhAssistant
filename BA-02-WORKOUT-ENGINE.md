# BA – Module 02: Huấn luyện Gym & Tăng tải Lũy tiến
## Workout Engine & Progressive Overload

| Thuộc tính | Giá trị |
|---|---|
| Sản phẩm | HealthAssistant |
| Module | 02 – Workout Engine & Progressive Overload |
| Loại tài liệu | Business Analysis (BA) – Functional Specification |
| Phiên bản | 1.0 |
| Trạng thái | Draft – chờ PO/Chuyên gia Fitness xác nhận các quyết định nghiệp vụ |
| Đối tượng đọc | Product Owner, BA, UI/UX, Backend, Mobile, QA, Fitness/Medical Reviewer |

---

## 1. Mục đích tài liệu

Tài liệu mô tả nghiệp vụ, phạm vi, tác nhân, use case, business rules, luồng ngoại lệ, dữ liệu và tiêu chí nghiệm thu cho module Huấn luyện Gym & Tăng tải Lũy tiến của HealthAssistant.

Module chịu trách nhiệm chuyển mục tiêu tập luyện thành kế hoạch tập có cấu trúc, hỗ trợ người dùng thực hiện từng buổi tập, ghi nhận kết quả thực tế, đánh giá hiệu suất và đề xuất điều chỉnh độ khó theo nguyên tắc Progressive Overload.

**Nguyên tắc tích hợp:** giữ nguyên AI Roadmap hiện có. Workout Engine không thay thế, tái thiết kế hoặc tạo lại AI Roadmap. Module chỉ trao đổi dữ liệu cần thiết với AI Roadmap thông qua các điểm tích hợp đã thống nhất, ví dụ trạng thái hoàn thành nhiệm vụ và tiến độ Fitness.

## 2. Bối cảnh và mục tiêu nghiệp vụ

### 2.1. Vấn đề cần giải quyết

Người tập thường gặp các vấn đề:
- Không biết nên tập bài nào, thứ tự nào, bao nhiêu hiệp và số lần lặp.
- Không theo dõi được mức tạ, số reps và hiệu suất qua từng buổi.
- Tăng tạ quá nhanh hoặc tập mãi một mức tải, dẫn đến nguy cơ quá tải hoặc thiếu tiến bộ.
- Không phân biệt kế hoạch dự kiến với kết quả thực tế.
- Không điều chỉnh lịch tập phù hợp khi mệt mỏi, thiếu ngủ, đau nhức hoặc bỏ lỡ buổi tập.

### 2.2. Mục tiêu

1. Tạo và quản lý kế hoạch tập luyện phù hợp với mục tiêu, kinh nghiệm, thiết bị và lịch cá nhân.
2. Hỗ trợ người dùng thực hiện buổi tập và ghi nhận kết quả theo từng set.
3. Theo dõi tiến bộ dựa trên dữ liệu thực tế.
4. Đề xuất tăng tải, giữ nguyên, giảm tải hoặc thay thế bài tập theo quy tắc an toàn.
5. Quản lý phục hồi và cảnh báo khi dữ liệu ghi nhận có dấu hiệu không phù hợp để tiếp tục tăng tải.
6. Cung cấp dữ liệu tiến độ có thể tích hợp với các module khác của HealthAssistant.

### 2.3. Chỉ số sản phẩm đề xuất

Các chỉ số dưới đây là chỉ số theo dõi sản phẩm, không phải cam kết hiệu quả thể chất:
- Tỷ lệ người dùng hoàn thành buổi tập đã bắt đầu.
- Tỷ lệ set có ghi nhận kết quả thực tế.
- Tỷ lệ người dùng quay lại tập theo lịch.
- Tỷ lệ đề xuất tăng/giữ/giảm tải được người dùng chấp nhận.
- Tỷ lệ buổi tập bị bỏ dở và lý do.
- Tỷ lệ bài tập bị thay thế do thiếu thiết bị, khó thực hiện hoặc không phù hợp.

## 3. Phạm vi

### 3.1. Trong phạm vi

- Hồ sơ Fitness và thiết lập mục tiêu tập luyện.
- Khai báo kinh nghiệm, lịch tập, thời lượng, địa điểm và thiết bị.
- Thư viện bài tập và phân loại nhóm cơ.
- Tạo, xem, cập nhật và quản lý kế hoạch tập luyện.
- Lịch tập theo ngày/tuần.
- Thực hiện buổi tập, ghi nhận set, reps, tải trọng, thời gian nghỉ và cảm nhận gắng sức.
- Ghi nhận kết quả thực tế và trạng thái buổi tập.
- Phân tích tiến bộ theo bài tập, nhóm cơ và thời gian.
- Đề xuất Progressive Overload.
- Quản lý phục hồi cơ bản và cảnh báo an toàn.
- AI Fitness Coach hỗ trợ giải thích và tư vấn trong phạm vi dữ liệu Fitness.
- Quyền xem/đề xuất của Doctor theo phân quyền được người dùng cho phép.
- Quản trị thư viện bài tập và cấu hình nghiệp vụ.
- Tích hợp với Personal Health Records, Healthcare Consultation, Nutrition và AI Roadmap.

### 3.2. Ngoài phạm vi

- Chẩn đoán bệnh, chấn thương hoặc đưa ra kết luận y khoa.
- Thay thế chỉ định điều trị hoặc phác đồ phục hồi chức năng của bác sĩ.
- Điều khiển thiết bị gym hoặc máy tập.
- Đo trực tiếp nhịp tim, huyết áp, SpO2 nếu chưa có tích hợp thiết bị/wearable được phê duyệt.
- Tự động thay đổi thuốc, chế độ điều trị hoặc thực đơn y khoa.
- Xây dựng lại AI Roadmap hiện tại.
- Cam kết tăng cơ, giảm cân hoặc đạt thành tích trong một khoảng thời gian cố định.

### 3.3. Ranh giới với các module liên quan

| Module | Trách nhiệm | Tương tác với Workout Engine |
|---|---|---|
| Personal Health Records | Lưu hồ sơ sức khỏe và thông tin người dùng khai báo | Cung cấp dữ liệu liên quan đến giới hạn/điều kiện tập luyện theo quyền truy cập |
| Healthcare Consultation | Quản lý tư vấn giữa User và Doctor | Có thể cung cấp khuyến nghị/giới hạn tập luyện đã được xác nhận |
| Nutrition | Quản lý dinh dưỡng và mục tiêu ăn uống | Có thể nhận dữ liệu hoạt động/tiến độ Fitness để tham chiếu |
| AI Roadmap | Quản lý lộ trình AI hiện có | Nhận sự kiện hoàn thành/tiến độ cần thiết; không bị thay thế |
| Workout Engine | Quản lý kế hoạch, buổi tập và tiến bộ | Là nguồn dữ liệu nghiệp vụ chính của Fitness Workout |
| AI Fitness Coach | Hỗ trợ giải thích và tư vấn | Đọc dữ liệu được cấp quyền; không tự ý ghi đè kế hoạch hoặc kết quả tập |

## 4. Khái niệm và thuật ngữ

| Thuật ngữ | Giải thích |
|---|---|
| Workout Plan | Kế hoạch tập luyện trong một giai đoạn |
| Plan Version | Phiên bản của kế hoạch; thay đổi quan trọng phải tạo phiên bản mới |
| Workout Day | Một ngày/buổi tập trong kế hoạch |
| Exercise | Bài tập, ví dụ Squat, Bench Press |
| Set | Một hiệp của bài tập |
| Rep | Một lần lặp động tác |
| Load | Mức tải, thường là trọng lượng; đơn vị phải được xác định |
| RPE | Rating of Perceived Exertion – mức gắng sức người tập tự đánh giá |
| RIR | Reps In Reserve – số reps ước tính còn có thể thực hiện |
| Volume | Khối lượng tập; có thể tính gần đúng bằng tổng reps × load đối với bài có tải |
| Progressive Overload | Nguyên tắc tăng dần kích thích tập luyện theo khả năng thích nghi |
| Deload | Giai đoạn giảm tải có chủ đích |
| PR | Personal Record – thành tích cá nhân theo tiêu chí được định nghĩa |
| Session Snapshot | Bản chụp kế hoạch tại thời điểm bắt đầu buổi tập, bảo đảm lịch sử không bị thay đổi khi plan được chỉnh sửa |
| Actual Result | Kết quả thực tế người dùng ghi nhận |
| Recommendation | Đề xuất của hệ thống, chưa đồng nghĩa đã được áp dụng |

**Lưu ý:** RPE, RIR, ngưỡng tăng tải, số buổi xác nhận và mức tăng tải cụ thể cần được Fitness Reviewer/PO phê duyệt. Không coi các giá trị ví dụ trong tài liệu là khuyến nghị y khoa hoặc quy tắc phù hợp với mọi người.

## 5. Tác nhân và phân quyền

### 5.1. Tác nhân

- **User:** người tạo hồ sơ, nhận kế hoạch, thực hiện buổi tập và xác nhận kết quả.
- **Doctor:** xem dữ liệu được cấp quyền và đưa ra khuyến nghị/giới hạn tập luyện trong phạm vi chuyên môn.
- **Admin:** quản lý thư viện bài tập, cấu hình và nội dung hướng dẫn.
- **Workout Engine:** xử lý quy tắc kế hoạch, lịch tập, ghi nhận và đề xuất tăng tải.
- **AI Fitness Coach:** diễn giải dữ liệu và hỗ trợ hội thoại dựa trên dữ liệu được phép truy cập.

### 5.2. Ma trận quyền đề xuất

| Chức năng | User | Doctor | Admin | Hệ thống |
|---|---:|---:|---:|---:|
| Tạo/cập nhật hồ sơ Fitness cá nhân | Có | Không | Hỗ trợ theo quyền quản trị | Không |
| Tạo kế hoạch cá nhân | Có/yêu cầu hệ thống | Đề xuất nếu được cấp quyền | Quản trị mẫu | Có |
| Bắt đầu/kết thúc buổi tập | Có | Không | Không | Ghi nhận trạng thái |
| Ghi kết quả set | Có | Không | Không | Lưu và kiểm tra |
| Xem tiến độ cá nhân | Có | Có nếu được chia sẻ | Theo quyền hỗ trợ | Có |
| Chấp nhận/từ chối đề xuất tăng tải | Có | Không thay User quyết định | Không | Đề xuất |
| Quản lý thư viện bài tập | Không | Không | Có | Đọc dữ liệu |
| Đưa ra khuyến nghị chuyên môn | Không | Có trong phạm vi được phép | Không | Không tự nhận là chỉ định y khoa |

Mọi quyền truy cập dữ liệu sức khỏe của Doctor phải dựa trên cơ chế đồng ý/chia sẻ và chính sách phân quyền của HealthAssistant.

## 6. Quy trình nghiệp vụ tổng thể

1. User hoàn thiện hồ sơ Fitness.
2. User chọn mục tiêu, số ngày tập, thời lượng, địa điểm và thiết bị.
3. Hệ thống kiểm tra thông tin hồ sơ và các giới hạn tập luyện đã được ghi nhận.
4. Workout Engine tạo kế hoạch hoặc đề xuất kế hoạch.
5. User xem trước, chỉnh sửa trong phạm vi cho phép và xác nhận kích hoạt.
6. Đến ngày tập, User mở buổi tập.
7. Hệ thống tạo Session Snapshot từ phiên bản kế hoạch hiện hành.
8. User ghi nhận kết quả từng set; có thể sửa trước khi hoàn tất.
9. User kết thúc buổi tập và xác nhận dữ liệu.
10. Hệ thống cập nhật lịch sử, thống kê và trạng thái hoàn thành.
11. Progressive Overload Engine phân tích dữ liệu hợp lệ, trạng thái phục hồi và giới hạn an toàn.
12. Hệ thống đưa ra đề xuất tăng tải/giữ tải/giảm tải/thay thế/đánh giá lại.
13. User xem và quyết định áp dụng hoặc từ chối đề xuất.
14. Hệ thống lưu quyết định và tạo phiên bản kế hoạch mới nếu có thay đổi.
15. Các sự kiện tiến độ cần thiết được gửi sang AI Roadmap mà không thay đổi logic hiện có của AI Roadmap.

## 7. Use Case chi tiết

### UC-01 – Thiết lập hồ sơ Fitness

**Mục tiêu:** Thu thập dữ liệu cần thiết để cá nhân hóa kế hoạch tập luyện.

**Tác nhân chính:** User.

**Tiền điều kiện:**
- User đã đăng nhập.
- User có quyền truy cập module Fitness.

**Dữ liệu đầu vào:**
- Mục tiêu: tăng cơ, tăng sức mạnh, cải thiện thể lực, duy trì vận động hoặc mục tiêu khác được hỗ trợ.
- Kinh nghiệm: mới bắt đầu, cơ bản, trung cấp, nâng cao.
- Số ngày có thể tập mỗi tuần.
- Thời lượng tối đa mỗi buổi.
- Địa điểm: phòng gym, tại nhà hoặc địa điểm khác.
- Thiết bị sẵn có.
- Bài tập yêu thích/không muốn thực hiện.
- Thông tin hạn chế vận động, đau hoặc khuyến nghị đã được khai báo.
- Mức độ ưu tiên và lịch sinh hoạt.

**Luồng chính:**
1. User mở Fitness Profile.
2. Hệ thống hiển thị hồ sơ hiện tại hoặc form khởi tạo.
3. User nhập/chọn thông tin.
4. Hệ thống kiểm tra dữ liệu bắt buộc và tính hợp lệ.
5. Hệ thống hiển thị bản xem trước.
6. User xác nhận lưu.
7. Hệ thống lưu hồ sơ và ghi nhận thời điểm cập nhật.
8. Hệ thống cho phép tạo kế hoạch dựa trên hồ sơ mới nhất.

**Luồng ngoại lệ:**
- E1: Thiếu trường bắt buộc → hiển thị lỗi tại trường tương ứng.
- E2: Dữ liệu không hợp lệ → không lưu và chỉ rõ nguyên nhân.
- E3: User khai báo đau/giới hạn vận động → đánh dấu cần xem xét; không tự kết luận bệnh.
- E4: Lỗi mạng → giữ dữ liệu nháp cục bộ nếu nền tảng hỗ trợ; thông báo trạng thái đồng bộ.
- E5: Dữ liệu sức khỏe từ PHR không khả dụng → cho phép tiếp tục với dữ liệu người dùng xác nhận, đồng thời hiển thị nguồn dữ liệu.

**Hậu điều kiện:** Hồ sơ Fitness được lưu và có thể được sử dụng để tạo/cập nhật kế hoạch.

**Acceptance Criteria:**
- AC-01.1: User có thể tạo và cập nhật hồ sơ Fitness.
- AC-01.2: Trường bắt buộc được kiểm tra trước khi lưu.
- AC-01.3: Hệ thống lưu thời điểm và nguồn cập nhật.
- AC-01.4: Thông tin đau/giới hạn vận động không bị diễn giải thành chẩn đoán.
- AC-01.5: Dữ liệu từ PHR chỉ được sử dụng theo quyền truy cập đã cấp.

### UC-02 – Tạo kế hoạch tập luyện

**Mục tiêu:** Tạo kế hoạch có cấu trúc dựa trên hồ sơ và mục tiêu của User.

**Tác nhân chính:** User, Workout Engine.

**Tiền điều kiện:**
- Hồ sơ Fitness có đủ thông tin tối thiểu.
- Thư viện bài tập có dữ liệu phù hợp.
- Không có giới hạn an toàn đang chặn toàn bộ hoạt động tạo kế hoạch.

**Luồng chính:**
1. User chọn “Tạo kế hoạch”.
2. Hệ thống hiển thị mục tiêu, lịch, thời lượng và thiết bị hiện tại.
3. User xác nhận hoặc điều chỉnh đầu vào.
4. Workout Engine chọn cấu trúc lịch tập phù hợp.
5. Engine chọn bài tập từ thư viện dựa trên nhóm cơ, thiết bị, mức độ và ràng buộc.
6. Engine đề xuất set, rep range, thời gian nghỉ và hướng dẫn.
7. Hệ thống kiểm tra trùng lặp, phân bổ nhóm cơ và các ràng buộc.
8. Hệ thống hiển thị kế hoạch xem trước.
9. User xác nhận kích hoạt.
10. Hệ thống tạo Workout Plan và Plan Version đầu tiên.
11. Lịch tập được hiển thị trên Calendar/Fitness Home.

**Luồng thay thế:**
- A1: User tự tạo thủ công → hệ thống cung cấp công cụ chọn ngày và bài tập.
- A2: User yêu cầu thay bài → hệ thống tìm bài thay thế cùng mục tiêu/nhóm cơ/thiết bị tương thích.
- A3: User thay đổi lịch → hệ thống kiểm tra xung đột và cập nhật phiên bản kế hoạch.

**Luồng ngoại lệ:**
- E1: Không đủ dữ liệu → yêu cầu bổ sung thông tin cần thiết.
- E2: Không có bài tập phù hợp → thông báo và cho phép thay đổi thiết bị/mục tiêu/lịch.
- E3: Có giới hạn tập luyện xung đột với bài đề xuất → loại bài hoặc yêu cầu xác nhận chuyên môn theo cấu hình.
- E4: Engine không tạo được kế hoạch → không tạo plan rỗng; hiển thị lỗi và cho phép thử lại.
- E5: User thoát trước khi xác nhận → lưu bản nháp nếu được hỗ trợ; không kích hoạt plan.

**Hậu điều kiện:** Có một kế hoạch ở trạng thái Draft hoặc Active; chỉ kế hoạch được User xác nhận mới được kích hoạt.

**Acceptance Criteria:**
- AC-02.1: Kế hoạch phản ánh số ngày và thời lượng User khai báo.
- AC-02.2: Không đề xuất bài tập yêu cầu thiết bị User không có, trừ khi có phương án thay thế được hiển thị.
- AC-02.3: Kế hoạch có cấu trúc ngày tập, bài tập, set, rep range và thời gian nghỉ.
- AC-02.4: User phải xác nhận trước khi kế hoạch chuyển sang Active.
- AC-02.5: Mọi lần chỉnh sửa quan trọng tạo Plan Version mới.
- AC-02.6: AI Roadmap hiện có không bị tạo lại hoặc ghi đè.

### UC-03 – Xem lịch và chi tiết buổi tập

**Mục tiêu:** Giúp User biết buổi tập dự kiến và nội dung cần thực hiện.

**Luồng chính:**
1. User mở Fitness Home hoặc Calendar.
2. Hệ thống hiển thị các buổi tập theo ngày.
3. User chọn một buổi.
4. Hệ thống hiển thị danh sách bài tập, nhóm cơ, set/rep mục tiêu, nghỉ giữa set và hướng dẫn.
5. User có thể xem lịch sử gần nhất của từng bài tập.
6. User chọn bắt đầu buổi tập.

**Ngoại lệ:**
- Buổi tập đã bị hủy/đổi lịch → hiển thị trạng thái và kế hoạch mới.
- Plan đã được cập nhật → hiển thị phiên bản hiện hành; buổi đang thực hiện vẫn dùng snapshot cũ.
- Bài tập bị vô hiệu hóa → không cho bắt đầu với bài đó; đề xuất thay thế.

### UC-04 – Thực hiện buổi tập và ghi nhận kết quả

**Mục tiêu:** Ghi nhận dữ liệu thực tế theo từng bài và từng set.

**Tiền điều kiện:**
- Có buổi tập hợp lệ.
- User xác nhận bắt đầu.

**Luồng chính:**
1. User mở buổi tập và nhấn “Bắt đầu”.
2. Hệ thống tạo Workout Session và Session Snapshot.
3. Hệ thống hiển thị bài tập đầu tiên.
4. User nhập reps, load, thời gian hoặc thông số phù hợp với loại bài.
5. User đánh dấu set hoàn thành.
6. Hệ thống lưu kết quả set.
7. User chuyển sang set/bài tiếp theo.
8. User có thể ghi RPE/RIR, ghi chú hoặc cảm nhận.
9. User chọn “Kết thúc buổi tập”.
10. Hệ thống hiển thị tổng kết.
11. User xác nhận hoàn tất.
12. Hệ thống chuyển session sang Completed và cập nhật thống kê.

**Luồng thay thế:**
- A1: User bỏ qua bài → yêu cầu chọn lý do nếu được cấu hình; bài được ghi nhận Skipped.
- A2: User thay bài → ghi nhận bài gốc và bài thay thế, không xóa dấu vết.
- A3: User tạm dừng → session chuyển Paused; có thể tiếp tục.
- A4: User chỉnh sửa set trước khi hoàn tất → lưu phiên bản dữ liệu mới và audit thông tin thay đổi.
- A5: User kết thúc sớm → session chuyển CompletedEarly hoặc Interrupted theo trạng thái nghiệp vụ đã chốt.

**Luồng ngoại lệ:**
- E1: Mất mạng → lưu local pending; đồng bộ khi có mạng.
- E2: Đồng bộ lặp → dùng idempotency key để tránh tạo set/session trùng.
- E3: App bị đóng → khôi phục session đang thực hiện nếu dữ liệu local còn hợp lệ.
- E4: Dữ liệu load/reps âm hoặc sai định dạng → từ chối và hiển thị lỗi.
- E5: User báo đau hoặc chóng mặt → hiển thị hướng dẫn dừng hoạt động và không đề xuất tăng tải cho bài/nhóm cơ liên quan; không chẩn đoán.
- E6: Session đã hoàn tất → không cho sửa trực tiếp nếu không qua luồng điều chỉnh có audit.

**Acceptance Criteria:**
- AC-04.1: Mỗi session có snapshot của plan tại thời điểm bắt đầu.
- AC-04.2: User ghi được kết quả theo từng set.
- AC-04.3: Plan thay đổi trong lúc session đang chạy không làm thay đổi snapshot.
- AC-04.4: Mất mạng không làm mất dữ liệu đã ghi cục bộ trong phạm vi hỗ trợ.
- AC-04.5: Đồng bộ lại không tạo dữ liệu trùng.
- AC-04.6: User có thể kết thúc sớm và hệ thống lưu đúng trạng thái.
- AC-04.7: Báo cáo đau/triệu chứng kích hoạt quy tắc an toàn tương ứng.

### UC-05 – Phân tích hiệu suất và tiến bộ

**Mục tiêu:** Cung cấp cái nhìn về sự thay đổi hiệu suất qua thời gian.

**Dữ liệu phân tích:**
- Load, reps, sets theo bài tập.
- Tổng volume theo bài/nhóm cơ/buổi/tuần.
- Số buổi hoàn thành.
- Tần suất tập.
- PR theo tiêu chí cụ thể.
- RPE/RIR nếu User có ghi nhận.
- Tỷ lệ hoàn thành kế hoạch.

**Luồng chính:**
1. User mở Progress.
2. Chọn khoảng thời gian hoặc bài tập.
3. Hệ thống truy vấn các session hợp lệ.
4. Hệ thống loại trừ dữ liệu nháp, bị hủy hoặc không hợp lệ theo quy tắc.
5. Hệ thống tính toán chỉ số.
6. Hệ thống hiển thị biểu đồ và diễn giải.
7. User có thể mở chi tiết một buổi để đối chiếu dữ liệu.

**Acceptance Criteria:**
- AC-05.1: Chỉ dữ liệu session đủ điều kiện mới được tính vào thống kê.
- AC-05.2: Phân biệt rõ kế hoạch và kết quả thực tế.
- AC-05.3: Đơn vị load được hiển thị nhất quán.
- AC-05.4: Biểu đồ không nối các điểm dữ liệu không cùng tiêu chí.
- AC-05.5: Người dùng có thể truy ngược từ chỉ số về session nguồn.

### UC-06 – Đề xuất Progressive Overload

**Mục tiêu:** Đề xuất điều chỉnh tải dựa trên kết quả tập thực tế và trạng thái an toàn.

**Tác nhân:** Workout Engine, User.

**Tiền điều kiện:**
- Có lịch sử tập hợp lệ cho bài tập.
- Bài tập có cấu hình progression.
- Không có safety hold đang chặn đề xuất tăng tải.

**Luồng chính:**
1. Sau khi session hoàn tất, Engine lấy dữ liệu set thực tế.
2. Engine kiểm tra tính hợp lệ và độ đầy đủ của dữ liệu.
3. Engine so sánh kết quả với mục tiêu hiện tại.
4. Engine đánh giá xu hướng qua các buổi theo cấu hình đã được phê duyệt.
5. Engine kiểm tra RPE/RIR, ghi nhận đau, phục hồi và giới hạn được khai báo.
6. Engine tạo một trong các đề xuất: Increase, Maintain, Reduce, DeloadReview, Substitute hoặc NoRecommendation.
7. Hệ thống giải thích lý do và dữ liệu tham chiếu.
8. User chấp nhận, từ chối hoặc để sau.
9. Nếu chấp nhận, hệ thống tạo Plan Version mới và lưu nguồn gốc đề xuất.
10. Lần tập tiếp theo sử dụng phiên bản mới theo lịch áp dụng.

**Các phương pháp progression có thể hỗ trợ:**

1. **Double Progression:** giữ mức tải, tăng reps trong khoảng mục tiêu; khi đạt điều kiện đã cấu hình, đề xuất tăng tải và đưa reps về vùng thấp hơn.
2. **Load Progression:** tăng tải khi có đủ bằng chứng về khả năng hoàn thành.
3. **Volume Progression:** điều chỉnh số set/volume trong giới hạn cấu hình.
4. **Maintain:** giữ nguyên khi dữ liệu chưa đủ hoặc hiệu suất chưa ổn định.
5. **Reduce/Deload Review:** xem xét giảm tải khi có tín hiệu cần phục hồi.
6. **Substitution:** thay bài nếu thiết bị, kỹ thuật, đau hoặc điều kiện thực hiện không phù hợp.

**Lưu ý nghiệp vụ:** Engine đưa ra đề xuất, không tự động ép User tăng tải. Ngưỡng, bước tăng và số buổi xác nhận phải được Fitness Reviewer phê duyệt theo loại bài, mức độ người tập và thiết bị. Không dùng một mức tăng cố định cho mọi bài tập.

**Acceptance Criteria:**
- AC-06.1: Engine chỉ phân tích session đã hoàn tất và dữ liệu hợp lệ.
- AC-06.2: Đề xuất phải có lý do và dữ liệu tham chiếu.
- AC-06.3: Có thể trả về Maintain/NoRecommendation khi dữ liệu chưa đủ.
- AC-06.4: Không đề xuất tăng tải khi có safety hold.
- AC-06.5: User có quyền chấp nhận/từ chối.
- AC-06.6: Chấp nhận đề xuất tạo Plan Version mới; không sửa lịch sử session.
- AC-06.7: Từ chối đề xuất được lưu để tránh hiển thị lặp không cần thiết.
- AC-06.8: Mọi ngưỡng progression đều có version cấu hình và người phê duyệt.

### UC-07 – Quản lý phục hồi và trạng thái sẵn sàng

**Mục tiêu:** Thu thập tín hiệu tự báo cáo để hỗ trợ điều chỉnh kế hoạch.

**Thông tin có thể ghi nhận:**
- Mức năng lượng/cảm giác sẵn sàng.
- Chất lượng giấc ngủ tự đánh giá.
- Mức mỏi cơ.
- Cảm giác đau hoặc khó chịu.
- Ghi chú tự do.

**Luồng chính:**
1. User mở Recovery Check-in.
2. Hệ thống hiển thị câu hỏi ngắn.
3. User nhập trạng thái.
4. Hệ thống lưu check-in cùng thời điểm và nguồn.
5. Engine áp dụng quy tắc đã cấu hình.
6. Nếu có tín hiệu cần thận trọng, hệ thống đề xuất giữ/giảm tải hoặc nghỉ; không kết luận y khoa.

**Ngoại lệ:**
- User bỏ qua check-in → không tự suy diễn là trạng thái phục hồi tốt.
- User báo đau/triệu chứng đáng lo → hiển thị hướng dẫn dừng hoạt động phù hợp và khuyến nghị liên hệ chuyên gia y tế khi cần.
- Dữ liệu wearable không khả dụng → không chặn check-in thủ công.
- Dữ liệu xung đột → ưu tiên hiển thị nguồn và thời điểm; không tự hợp nhất thành kết luận.

**Acceptance Criteria:**
- AC-07.1: Check-in là dữ liệu tự báo cáo, không phải chẩn đoán.
- AC-07.2: Không có check-in không đồng nghĩa User đã hồi phục.
- AC-07.3: Tín hiệu đau/triệu chứng không được dùng làm căn cứ tăng tải.
- AC-07.4: User có thể xem và sửa check-in theo chính sách lưu trữ/audit.

### UC-08 – AI Fitness Coach

**Mục tiêu:** Giải thích kế hoạch, tiến độ và đề xuất bằng ngôn ngữ tự nhiên.

**Phạm vi hỗ trợ:**
- Giải thích vì sao một bài tập xuất hiện trong kế hoạch.
- Giải thích lịch sử và xu hướng tập.
- Giải thích đề xuất tăng/giữ/giảm tải.
- Hướng dẫn cách ghi nhận dữ liệu.
- Đề xuất thay thế từ thư viện bài tập đã được duyệt.
- Trả lời câu hỏi chung về tập luyện trong phạm vi nội dung được kiểm duyệt.

**Giới hạn:**
- Không chẩn đoán bệnh/chấn thương.
- Không tự sửa kết quả thực tế.
- Không tự kích hoạt plan hoặc áp dụng tăng tải nếu chưa có xác nhận theo workflow.
- Không vượt qua safety hold.
- Không đưa ra hướng dẫn trái với giới hạn đã được Doctor/nguồn chuyên môn xác nhận.
- Câu trả lời phải phân biệt dữ liệu người dùng khai báo, dữ liệu hệ thống tính và nội dung AI suy luận.

**Acceptance Criteria:**
- AC-08.1: AI chỉ truy cập dữ liệu được cấp quyền.
- AC-08.2: AI không tự ghi đè Workout Plan hoặc Workout Session.
- AC-08.3: Đề xuất có tác động đến kế hoạch phải đi qua workflow xác nhận.
- AC-08.4: AI nêu rõ khi không đủ dữ liệu.
- AC-08.5: Nội dung có dấu hiệu y tế được xử lý theo chính sách an toàn.

### UC-09 – Doctor xem và đưa khuyến nghị

**Mục tiêu:** Cho phép Doctor xem dữ liệu Fitness được User chia sẻ và đưa ra khuyến nghị phù hợp.

**Luồng chính:**
1. User cấp quyền chia sẻ dữ liệu Fitness cho Doctor hoặc quan hệ tư vấn đã có quyền hợp lệ.
2. Doctor mở hồ sơ Fitness.
3. Hệ thống kiểm tra quyền và phạm vi dữ liệu.
4. Doctor xem kế hoạch, lịch sử và thông tin User đã chia sẻ.
5. Doctor tạo khuyến nghị/giới hạn tập luyện.
6. Hệ thống lưu người tạo, thời điểm, nội dung, thời hạn hiệu lực và trạng thái.
7. User nhận thông báo và xem khuyến nghị.
8. Workout Engine áp dụng giới hạn đã được xác nhận theo quy tắc tích hợp.

**Ngoại lệ:**
- Không có quyền chia sẻ → từ chối truy cập.
- Quyền đã hết hạn/thu hồi → ngừng truy cập.
- Khuyến nghị mơ hồ hoặc thiếu thông tin → yêu cầu Doctor bổ sung.
- Khuyến nghị hết hạn → không tiếp tục coi là ràng buộc hiện hành nếu nghiệp vụ đã quy định thời hạn.

**Acceptance Criteria:**
- AC-09.1: Doctor chỉ xem dữ liệu có quyền.
- AC-09.2: Mọi khuyến nghị có nguồn, người tạo và thời điểm.
- AC-09.3: User có thể xem nội dung được chia sẻ.
- AC-09.4: Khuyến nghị không tự biến thành chẩn đoán hoặc chỉ định ngoài phạm vi.
- AC-09.5: Thu hồi quyền có hiệu lực theo chính sách truy cập.

### UC-10 – Quản trị thư viện bài tập

**Mục tiêu:** Cho phép Admin quản lý dữ liệu bài tập chuẩn hóa.

**Thông tin bài tập:**
- Tên và mô tả.
- Nhóm cơ chính/phụ.
- Dụng cụ.
- Mức độ.
- Loại bài: strength, cardio, mobility hoặc loại được cấu hình.
- Hướng dẫn thực hiện.
- Media minh họa.
- Lỗi kỹ thuật thường gặp và lưu ý an toàn đã được duyệt.
- Biến thể/thay thế.
- Trạng thái Active/Inactive.
- Tags và metadata phục vụ tìm kiếm.

**Luồng chính:**
1. Admin mở Exercise Library.
2. Tạo mới hoặc chọn bài tập.
3. Nhập/chỉnh sửa thông tin.
4. Hệ thống kiểm tra trường bắt buộc và tính duy nhất theo quy tắc.
5. Admin lưu.
6. Hệ thống ghi audit log.
7. Bài tập Active có thể được Workout Engine sử dụng.

**Acceptance Criteria:**
- AC-10.1: Chỉ Admin có quyền mới được thay đổi thư viện.
- AC-10.2: Bài tập đã được dùng trong lịch sử không bị xóa vật lý tùy tiện.
- AC-10.3: Vô hiệu hóa bài tập không làm mất lịch sử.
- AC-10.4: Thay đổi nội dung có audit log.
- AC-10.5: Bài thay thế phải có metadata đủ để đánh giá tương thích.

## 8. Business Rules

### 8.1. Hồ sơ và kế hoạch

| ID | Quy tắc |
|---|---|
| BR-001 | User phải đăng nhập mới sử dụng dữ liệu Fitness cá nhân. |
| BR-002 | Hồ sơ Fitness phải có dữ liệu tối thiểu trước khi tạo kế hoạch. |
| BR-003 | Kế hoạch phải căn cứ vào mục tiêu, kinh nghiệm, lịch, thời lượng và thiết bị. |
| BR-004 | Kế hoạch mới ở trạng thái Draft cho đến khi User xác nhận. |
| BR-005 | Mỗi kế hoạch có một hoặc nhiều Plan Version. |
| BR-006 | Thay đổi ảnh hưởng đến lịch, bài tập, set/rep hoặc tải mục tiêu phải tạo version mới. |
| BR-007 | Session đang thực hiện sử dụng Session Snapshot, không bị thay đổi khi plan được cập nhật. |
| BR-008 | Kế hoạch không được chứa bài tập Inactive tại thời điểm kích hoạt, trừ khi có cơ chế xử lý được phê duyệt. |
| BR-009 | Bài tập phải tương thích với thiết bị và ràng buộc đã khai báo hoặc có phương án thay thế. |
| BR-010 | Không tự động diễn giải dữ liệu sức khỏe thành chẩn đoán. |

### 8.2. Session và dữ liệu thực tế

| ID | Quy tắc |
|---|---|
| BR-011 | Một Workout Session phải tham chiếu User và Plan Version/Snapshot tương ứng. |
| BR-012 | Chỉ session ở trạng thái hợp lệ mới được tính vào thống kê. |
| BR-013 | Kết quả thực tế phải được lưu tách biệt với mục tiêu kế hoạch. |
| BR-014 | Set phải lưu thứ tự, bài tập, reps/load và đơn vị tương ứng nếu áp dụng. |
| BR-015 | Giá trị số không hợp lệ phải bị từ chối ở cả client và server. |
| BR-016 | Session đã Completed không được sửa âm thầm; thay đổi phải có audit trail. |
| BR-017 | Thao tác đồng bộ có thể gửi lặp nhưng không được tạo bản ghi nghiệp vụ trùng. |
| BR-018 | Session bị Interrupted/Cancelled không được coi tương đương Completed. |
| BR-019 | User có thể ghi nhận bài bị Skip và lý do theo cấu hình. |
| BR-020 | Mọi dữ liệu có nguồn phải lưu source và timestamp phù hợp. |

### 8.3. Progressive Overload

| ID | Quy tắc |
|---|---|
| BR-021 | Chỉ dữ liệu thực tế hợp lệ mới được dùng để phân tích progression. |
| BR-022 | Engine phải kiểm tra đủ dữ liệu trước khi đề xuất tăng tải. |
| BR-023 | Engine có thể đề xuất Maintain hoặc NoRecommendation khi dữ liệu chưa đủ. |
| BR-024 | Không áp dụng một ngưỡng tăng tải cố định cho mọi bài tập. |
| BR-025 | Cấu hình progression phải xét loại bài, thiết bị, mức độ và phạm vi tải phù hợp. |
| BR-026 | RPE/RIR là dữ liệu tự đánh giá; không bắt buộc nếu cấu hình bài tập không yêu cầu. |
| BR-027 | Khi có safety hold, Engine không được đề xuất tăng tải cho phạm vi bị ảnh hưởng. |
| BR-028 | User là người xác nhận áp dụng đề xuất, trừ khi PO phê duyệt một workflow tự động riêng có kiểm soát. |
| BR-029 | Chấp nhận đề xuất tạo Plan Version mới; không sửa dữ liệu lịch sử. |
| BR-030 | Từ chối đề xuất phải được lưu để tránh lặp lại cùng đề xuất không cần thiết. |
| BR-031 | Deload là đề xuất/điều chỉnh có chủ đích theo cấu hình được duyệt, không tự động kích hoạt chỉ từ một chỉ số đơn lẻ. |
| BR-032 | Mọi đề xuất phải lưu rule/config version đã sử dụng. |

### 8.4. Phục hồi và an toàn

| ID | Quy tắc |
|---|---|
| BR-033 | Check-in phục hồi là dữ liệu tự báo cáo, không phải kết luận y khoa. |
| BR-034 | Không có check-in không đồng nghĩa trạng thái phục hồi tốt. |
| BR-035 | Báo đau/khó chịu phải kích hoạt quy tắc an toàn tương ứng. |
| BR-036 | Khi User báo triệu chứng đáng lo, ưu tiên hướng dẫn dừng hoạt động và tìm hỗ trợ phù hợp thay vì tiếp tục tăng tải. |
| BR-037 | Không được tự xóa giới hạn do Doctor/nguồn có thẩm quyền ghi nhận. |
| BR-038 | Khuyến nghị của Doctor phải có nguồn, thời điểm, trạng thái và phạm vi hiệu lực. |
| BR-039 | Khi quyền chia sẻ bị thu hồi, Doctor không được tiếp tục truy cập dữ liệu thuộc phạm vi đã thu hồi. |
| BR-040 | Không dùng AI để đưa ra chẩn đoán hoặc thay thế đánh giá chuyên môn. |

### 8.5. Phân tích và tích hợp

| ID | Quy tắc |
|---|---|
| BR-041 | Thống kê phải phân biệt dữ liệu kế hoạch và dữ liệu thực tế. |
| BR-042 | Chỉ so sánh dữ liệu cùng bài tập/biến thể/đơn vị hoặc có quy tắc quy đổi được phê duyệt. |
| BR-043 | PR phải nêu rõ tiêu chí tính toán. |
| BR-044 | Mọi biểu đồ phải cho phép truy ngược dữ liệu nguồn. |
| BR-045 | AI Fitness Coach chỉ truy cập dữ liệu theo quyền của User. |
| BR-046 | AI không được tự ghi đè session hoặc tự áp dụng thay đổi kế hoạch. |
| BR-047 | Tích hợp AI Roadmap chỉ gửi/nhận các sự kiện đã thống nhất. |
| BR-048 | Không được tạo lại hoặc thay thế logic AI Roadmap hiện tại. |
| BR-049 | Sự kiện tích hợp phải có định danh để xử lý retry/idempotency. |
| BR-050 | Lỗi tích hợp không được làm mất dữ liệu Workout đã lưu thành công. |

### 8.6. Quản trị và audit

| ID | Quy tắc |
|---|---|
| BR-051 | Chỉ Admin được quản lý thư viện bài tập và cấu hình hệ thống. |
| BR-052 | Bài tập đã được tham chiếu bởi lịch sử không bị xóa vật lý nếu làm mất tính toàn vẹn dữ liệu. |
| BR-053 | Thay đổi cấu hình progression phải có version và người phê duyệt. |
| BR-054 | Mọi thay đổi quan trọng của plan, session và cấu hình phải có audit log. |
| BR-055 | Dữ liệu cá nhân phải được bảo vệ theo chính sách bảo mật của HealthAssistant. |
| BR-056 | API phải kiểm tra quyền ở server; không chỉ dựa vào ẩn/hiện UI. |
| BR-057 | Dữ liệu đồng bộ phải xử lý xung đột có quy tắc rõ ràng. |
| BR-058 | Các ngưỡng tập luyện minh họa trong tài liệu không được đưa thẳng vào production nếu chưa được Fitness Reviewer/PO phê duyệt. |

## 9. Trạng thái nghiệp vụ

### 9.1. Workout Plan

- Draft
- Active
- Paused
- Completed
- Archived

### 9.2. Workout Session

- Planned
- InProgress
- Paused
- Completed
- CompletedEarly
- Interrupted
- Cancelled

### 9.3. Set Result

- Pending
- Completed
- Skipped
- Invalidated

### 9.4. Progression Recommendation

- Pending
- Accepted
- Rejected
- Deferred
- Expired
- Superseded

### 9.5. Safety Hold

- Active
- Reviewed
- Cleared
- Expired

Chuyển trạng thái phải được kiểm soát ở backend. Không cho phép client tự gửi một trạng thái bất kỳ mà không kiểm tra transition hợp lệ.

## 10. Mô hình dữ liệu nghiệp vụ đề xuất

Đây là mô hình logic ở mức BA, chưa phải physical database schema cuối cùng.

| Entity | Mục đích | Thuộc tính chính |
|---|---|---|
| FitnessProfile | Hồ sơ tập luyện | id, user_id, goal, experience_level, days_per_week, session_duration, location, equipment, updated_at |
| Exercise | Thư viện bài tập | id, name, category, muscle_groups, equipment, difficulty, instructions, status |
| ExerciseVariant | Biến thể bài tập | id, exercise_id, name, equipment, metadata |
| WorkoutPlan | Kế hoạch | id, user_id, name, status, current_version_id |
| WorkoutPlanVersion | Phiên bản kế hoạch | id, plan_id, version_no, config_snapshot, created_at, created_by, change_reason |
| WorkoutDay | Buổi/ngày trong version | id, plan_version_id, day_order, scheduled_date, title |
| PlannedExercise | Bài tập dự kiến | id, workout_day_id, exercise_id, order_no, target_sets, rep_min, rep_max, rest_seconds, target_load |
| WorkoutSession | Buổi tập thực tế | id, user_id, plan_version_id, status, started_at, ended_at, snapshot |
| SessionExercise | Bài tập thực hiện | id, session_id, planned_exercise_id, exercise_id, order_no, completion_status |
| SetResult | Kết quả từng set | id, session_exercise_id, set_no, reps, load_value, load_unit, rpe, rir, status, recorded_at |
| RecoveryCheckin | Check-in phục hồi | id, user_id, energy, sleep_quality, soreness, pain_flag, note, recorded_at |
| ProgressionRule | Cấu hình quy tắc | id, exercise_category, method, config_json, version, status, approved_by |
| ProgressionRecommendation | Đề xuất | id, user_id, exercise_id, source_session_id, recommendation_type, reason, payload, rule_version, status |
| SafetyHold | Cờ an toàn | id, user_id, scope, reason_code, source, status, created_at, expires_at |
| DoctorRecommendation | Khuyến nghị Doctor | id, user_id, doctor_id, scope, content, status, effective_from, effective_to |
| ExerciseSubstitution | Quan hệ thay thế | id, source_exercise_id, target_exercise_id, compatibility, notes |
| AuditLog | Nhật ký thay đổi | id, actor_id, entity_type, entity_id, action, before_data, after_data, created_at |
| OutboxEvent | Sự kiện tích hợp | id, aggregate_id, event_type, payload, status, retry_count, created_at |

### 10.1. Quan hệ chính

```mermaid
erDiagram
    FITNESS_PROFILE ||--o{ WORKOUT_PLAN : owns
    WORKOUT_PLAN ||--|{ WORKOUT_PLAN_VERSION : has
    WORKOUT_PLAN_VERSION ||--o{ WORKOUT_DAY : contains
    WORKOUT_DAY ||--o{ PLANNED_EXERCISE : contains
    EXERCISE ||--o{ PLANNED_EXERCISE : referenced_by
    WORKOUT_PLAN_VERSION ||--o{ WORKOUT_SESSION : snapshots
    WORKOUT_SESSION ||--o{ SESSION_EXERCISE : contains
    SESSION_EXERCISE ||--o{ SET_RESULT : records
    EXERCISE ||--o{ SESSION_EXERCISE : performed_as
    FITNESS_PROFILE ||--o{ RECOVERY_CHECKIN : records
    EXERCISE ||--o{ PROGRESSION_RECOMMENDATION : evaluated_for
    WORKOUT_SESSION ||--o{ PROGRESSION_RECOMMENDATION : source_of
    FITNESS_PROFILE ||--o{ SAFETY_HOLD : may_have
    FITNESS_PROFILE ||--o{ DOCTOR_RECOMMENDATION : receives
```

### 10.2. Ràng buộc dữ liệu đề xuất

- `WorkoutPlanVersion`: unique `(plan_id, version_no)`.
- `WorkoutSession`: index `(user_id, started_at)` và `(plan_version_id, status)`.
- `SetResult`: unique `(session_exercise_id, set_no)` nếu mỗi set chỉ có một bản ghi hiện hành.
- `ProgressionRecommendation`: index `(user_id, exercise_id, status, created_at)`.
- `OutboxEvent`: unique event key/idempotency key.
- Mọi bảng dữ liệu cá nhân cần có chiến lược phân quyền theo `user_id`.
- Không hard-delete dữ liệu lịch sử tập luyện nếu gây mất khả năng audit hoặc thống kê.

## 11. Luồng ngoại lệ tổng hợp

| ID | Tình huống | Xử lý mong muốn |
|---|---|---|
| EX-01 | Hồ sơ Fitness thiếu dữ liệu | Yêu cầu bổ sung trường cần thiết |
| EX-02 | Không tìm được bài tập phù hợp | Cho phép đổi thiết bị/mục tiêu hoặc tạo thủ công |
| EX-03 | Kế hoạch chứa bài Inactive | Chặn kích hoạt hoặc yêu cầu thay thế |
| EX-04 | User không xác nhận kế hoạch | Giữ Draft |
| EX-05 | Plan thay đổi khi session đang chạy | Session tiếp tục theo snapshot |
| EX-06 | Mất mạng khi ghi set | Lưu pending local và đồng bộ sau |
| EX-07 | Retry gửi dữ liệu session | Idempotency, không tạo trùng |
| EX-08 | User đóng app giữa buổi | Khôi phục session nếu có dữ liệu hợp lệ |
| EX-09 | User kết thúc sớm | Lưu CompletedEarly/Interrupted theo lựa chọn |
| EX-10 | Dữ liệu set sai định dạng | Từ chối và yêu cầu nhập lại |
| EX-11 | Không đủ dữ liệu progression | Maintain/NoRecommendation |
| EX-12 | Có safety hold | Không đề xuất tăng tải trong phạm vi bị ảnh hưởng |
| EX-13 | User báo đau/triệu chứng | Dừng/điều chỉnh theo chính sách an toàn; không chẩn đoán |
| EX-14 | Doctor không có quyền | Từ chối truy cập và ghi log phù hợp |
| EX-15 | AI Service lỗi | Cho phép dùng các chức năng Workout cốt lõi không phụ thuộc AI |
| EX-16 | Tích hợp AI Roadmap lỗi | Lưu Workout thành công; retry sự kiện qua outbox |

## 12. Yêu cầu phi chức năng

| ID | Nhóm | Yêu cầu |
|---|---|---|
| NFR-01 | Performance | Màn hình lịch và chi tiết buổi tập cần tải trong ngưỡng hiệu năng do PO/Tech Lead thống nhất. |
| NFR-02 | Reliability | Ghi nhận set phải tránh mất dữ liệu khi app chuyển nền hoặc mạng không ổn định trong phạm vi hỗ trợ. |
| NFR-03 | Offline | Có cơ chế lưu cục bộ và đồng bộ lại cho luồng thực hiện workout nếu được xác nhận trong thiết kế kỹ thuật. |
| NFR-04 | Idempotency | API ghi session/set và event tích hợp phải xử lý retry an toàn. |
| NFR-05 | Security | Backend kiểm tra quyền sở hữu dữ liệu và quyền Doctor/Admin. |
| NFR-06 | Privacy | Dữ liệu sức khỏe/Fitness chỉ được chia sẻ theo chính sách đồng ý và phân quyền. |
| NFR-07 | Auditability | Các thay đổi quan trọng có người thực hiện, thời điểm và nội dung thay đổi. |
| NFR-08 | Maintainability | Quy tắc progression được cấu hình/version hóa, tránh hard-code rải rác. |
| NFR-09 | Observability | Có log/metric cho lỗi tạo plan, ghi session, đồng bộ và tính progression. |
| NFR-10 | Compatibility | Giao diện phù hợp trải nghiệm mobile iOS-first và Expo/React Native hiện tại. |
| NFR-11 | AI Safety | AI không được vượt qua quyền truy cập hoặc safety hold. |
| NFR-12 | Data Integrity | Lịch sử session phải giữ được snapshot và nguồn dữ liệu. |

## 13. Tích hợp hệ thống

### 13.1. Personal Health Records

- Đọc thông tin được phép sử dụng cho cá nhân hóa và kiểm tra ràng buộc.
- Lưu nguồn dữ liệu và thời điểm cập nhật.
- Không sao chép tràn lan dữ liệu PHR sang Fitness nếu chỉ cần tham chiếu.
- Khi dữ liệu PHR thay đổi, đánh giá ảnh hưởng tới kế hoạch tương lai; không sửa ngược session lịch sử.

### 13.2. Healthcare Consultation

- Nhận khuyến nghị/giới hạn tập luyện đã được xác nhận và có phạm vi hiệu lực.
- Có thể gửi tóm tắt tiến độ cho Doctor nếu User cấp quyền.
- Doctor không được sửa kết quả tập thực tế của User.
- Thu hồi quyền chia sẻ phải được thực thi ở backend.

### 13.3. Nutrition

- Có thể chia sẻ dữ liệu hoạt động và tiến độ cần thiết.
- Không tự động thay đổi mục tiêu dinh dưỡng từ một buổi tập đơn lẻ.
- Tránh coi ước tính calo tiêu hao là số đo chính xác nếu không có nguồn đo phù hợp.

### 13.4. AI Roadmap hiện có

- Giữ nguyên cấu trúc, thuật toán và luồng AI Roadmap.
- Workout Engine phát sự kiện khi workout được hoàn thành hoặc tiến độ Fitness thay đổi theo mapping đã thống nhất.
- Không tạo một AI Roadmap mới trong module Fitness.
- Nếu tích hợp lỗi, Workout Engine vẫn phải lưu session và tiến độ cục bộ.
- Dùng Outbox/Retry/Idempotency hoặc cơ chế tương đương để tránh mất/lặp sự kiện.

### 13.5. AI Service / Gemini

- Chỉ gửi context cần thiết và đã được phân quyền.
- Tách dữ liệu có cấu trúc khỏi câu trả lời ngôn ngữ tự nhiên.
- Không để AI tự quyết định cập nhật dữ liệu quan trọng.
- Có fallback khi AI Service không khả dụng.

## 14. Đề xuất màn hình Mobile

1. **Fitness Home:** lịch tập hôm nay, tiến độ tuần, nút bắt đầu buổi tập, trạng thái phục hồi.
2. **Fitness Profile:** mục tiêu, kinh nghiệm, lịch, thiết bị và ràng buộc.
3. **Workout Plan:** lịch tuần, ngày tập, bài tập và phiên bản kế hoạch.
4. **Workout Detail:** hướng dẫn bài, set/rep mục tiêu, lịch sử gần nhất.
5. **Active Workout:** set hiện tại, nhập reps/load, nghỉ giữa set, hoàn thành/bỏ qua bài.
6. **Workout Summary:** tổng kết buổi, bài đã hoàn thành, ghi chú và xác nhận.
7. **Progress:** biểu đồ load/reps/volume, PR và lịch sử.
8. **Progression Review:** đề xuất, lý do, dữ liệu tham chiếu, chấp nhận/từ chối.
9. **Recovery Check-in:** năng lượng, ngủ, mỏi cơ, đau/khó chịu.
10. **Exercise Library:** tìm kiếm, lọc theo nhóm cơ/thiết bị/mức độ.
11. **Doctor Recommendation:** khuyến nghị và giới hạn được chia sẻ.
12. **AI Fitness Coach:** hội thoại có context Fitness và các giới hạn an toàn.

## 15. Phân rã triển khai đề xuất

### Phase 1 – Workout Core
- Fitness Profile.
- Exercise Library cơ bản.
- Workout Plan và Plan Version.
- Calendar/Workout Detail.
- Workout Session và Set Result.
- Workout Summary.
- Lịch sử tập cơ bản.

### Phase 2 – Progression
- Progress Analytics.
- Progression Rule configuration.
- Recommendation Engine.
- Chấp nhận/từ chối đề xuất.
- Plan Versioning khi áp dụng đề xuất.

### Phase 3 – Recovery & Safety
- Recovery Check-in.
- Safety Hold.
- Doctor Recommendation integration.
- Quy tắc chặn tăng tải và luồng cảnh báo.

### Phase 4 – AI & Ecosystem
- AI Fitness Coach.
- Tích hợp PHR/Consultation/Nutrition.
- Sự kiện tiến độ sang AI Roadmap hiện tại.
- Mở rộng wearable nếu được phê duyệt.

## 16. Các quyết định cần PO xác nhận

Các nội dung sau cần được chốt trước khi khóa đặc tả và thiết kế API/database:

1. **Cách tạo kế hoạch**
   - A. Engine/AI đề xuất, User xác nhận.
   - B. User tự tạo thủ công.
   - C. Hybrid: hỗ trợ cả đề xuất và tạo thủ công. *(Khuyến nghị)*

2. **Chiến lược Progressive Overload**
   - A. Chỉ Double Progression.
   - B. Nhiều phương pháp theo loại bài tập. *(Khuyến nghị)*
   - C. AI tự chọn phương pháp, nhưng vẫn phải qua rule/safety và User confirmation.

3. **Chế độ tập**
   - A. Chỉ tập theo kế hoạch.
   - B. Có cả tập theo kế hoạch và Free Workout. *(Khuyến nghị)*

4. **Quản lý phục hồi**
   - A. Check-in tự báo cáo cơ bản.
   - B. Nâng cao, có tích hợp dữ liệu thiết bị khi được cấp quyền. *(Có thể triển khai theo giai đoạn)*

5. **Quyền Doctor**
   - A. Chỉ xem và khuyến nghị.
   - B. Khuyến nghị/điều chỉnh đề xuất; User xác nhận trước khi áp dụng. *(Khuyến nghị)*

6. **Mức độ tự động của progression**
   - A. Chỉ đề xuất, User luôn xác nhận.
   - B. Tự áp dụng một số thay đổi trong phạm vi đã cấu hình và có thể hoàn tác.
   - C. Kết hợp: chỉ tự áp dụng thay đổi nhỏ được PO/Fitness Reviewer phê duyệt; các thay đổi tải/độ khó quan trọng cần User xác nhận. *(Khuyến nghị an toàn)*

7. **Free Workout**
   - Có cho phép tạo buổi tập không gắn với Workout Plan không?
   - Nếu có, dữ liệu Free Workout có được dùng trong Progress Analytics và Progressive Overload không? Khuyến nghị: được dùng nếu bài tập và dữ liệu đạt điều kiện hợp lệ; không tự sửa kế hoạch đang Active.

## 17. Điều kiện nghiệm thu tổng thể

Module được xem là đủ điều kiện nghiệm thu khi:
- User tạo và cập nhật được Fitness Profile.
- User tạo/xem/xác nhận được Workout Plan.
- Plan có version và session có snapshot.
- User thực hiện được session và ghi nhận kết quả từng set.
- Dữ liệu thực tế không bị trộn với dữ liệu mục tiêu.
- User xem được lịch sử và phân tích tiến độ.
- Engine đưa ra được các trạng thái đề xuất phù hợp, bao gồm cả trường hợp không đủ dữ liệu.
- Safety Hold ngăn được đề xuất tăng tải không phù hợp.
- User kiểm soát việc chấp nhận/từ chối đề xuất.
- Doctor/Admin bị giới hạn đúng quyền.
- AI không tự ghi đè dữ liệu hoặc vượt qua quy tắc an toàn.
- Tích hợp lỗi không làm mất dữ liệu Workout.
- AI Roadmap hiện tại được giữ nguyên, chỉ nhận các sự kiện tích hợp đã thống nhất.
- Có audit log cho các thay đổi nghiệp vụ quan trọng.
- QA hoàn thành test happy path, negative path, boundary, offline/retry và permission.

## 18. Ghi chú BA và rủi ro cần kiểm soát

1. Không chốt các ngưỡng tăng tải hoặc số buổi xác nhận chỉ dựa trên giả định BA; cần Fitness Reviewer phê duyệt.
2. Dữ liệu RPE/RIR là subjective input, cần giải thích rõ cho User và không nên bắt buộc ở mọi đối tượng.
3. Không suy luận User khỏe hoặc đã hồi phục chỉ vì không khai báo đau.
4. Không dùng AI như nguồn duy nhất để đánh giá an toàn hoặc điều chỉnh tải.
5. Cần có cơ chế xử lý dữ liệu cũ khi Exercise Library hoặc Progression Rule thay đổi.
6. Cần thống nhất đơn vị tải (kg/lb), quy tắc đổi đơn vị và cách xử lý bài tập bodyweight.
7. Cần xác định rõ trạng thái khi User bỏ buổi, tập một phần, đổi bài hoặc tập ngoài kế hoạch.
8. Cần thiết kế offline-first phù hợp thao tác ghi set trên mobile; tránh mất dữ liệu khi app bị đóng.
9. Cần có chính sách retention, export và deletion cho dữ liệu Fitness theo chính sách dữ liệu chung.
10. Các chỉ số volume/PR cần định nghĩa theo loại bài; không so sánh trực tiếp các bài khác nhau nếu không có phương pháp chuẩn hóa được phê duyệt.

---

**Kết thúc tài liệu – BA Module 02: Workout Engine & Progressive Overload**

Tài liệu này là đặc tả nghiệp vụ nền tảng. Sau khi PO và Fitness Reviewer xác nhận các quyết định tại Mục 16, có thể tách thành các tài liệu triển khai chi tiết: `BR-02-WORKOUT-RULES.md`, `ERD-02-WORKOUT.md`, `API-02-WORKOUT.md`, `UI-02-WORKOUT.md` và `TEST-02-WORKOUT.md`.
