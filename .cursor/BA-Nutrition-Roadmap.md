# TÀI LIỆU PHÂN TÍCH NGHIỆP VỤ (BA)

# MODULE: LỘ TRÌNH DINH DƯỠNG -- NUTRITION ROADMAP

**Sản phẩm:** Health Assistant\
**Phân hệ:** Nutrition Management\
**Đối tượng sử dụng:** User, Doctor, Admin\
**Phiên bản tài liệu:** 1.0\
**Trạng thái:** Business Requirements & Functional Specification\
**Phạm vi:** Tạo lộ trình dinh dưỡng dựa trên tài liệu tri thức RAG,
lịch ăn theo ngày, theo dõi thực hiện và đánh giá kết quả bằng AI.

------------------------------------------------------------------------

## 1. Mục đích tài liệu

Tài liệu mô tả nghiệp vụ cho chức năng **Lộ trình Dinh dưỡng (Nutrition
Roadmap)** của Health Assistant, làm cơ sở để:

-   BA, Developer, QA và UI/UX thống nhất phạm vi và hành vi hệ thống.
-   Thiết kế giao diện User, Doctor và Admin.
-   Thiết kế API, database, AI workflow và RAG integration.
-   Xây dựng test case và nghiệm thu chức năng.

Tài liệu tập trung vào luồng người dùng tạo một lộ trình học tập/thực
hành dinh dưỡng từ nhóm tài liệu do Admin hoặc Doctor cung cấp. Với lộ
trình dài ngày, hệ thống tạo lịch ăn theo từng ngày, mỗi ngày có ba bữa
sáng, trưa và tối. Người dùng chọn món ăn cho từng bữa, xem công thức và
định lượng, sau đó đánh dấu hoàn thành hoặc bỏ qua.

## 2. Tổng quan nghiệp vụ

### 2.1. Mục tiêu

Nutrition Roadmap giúp người dùng chuyển kiến thức dinh dưỡng thành kế
hoạch thực hành cụ thể trong một khoảng thời gian.

Hệ thống cần hỗ trợ:

1.  Admin và Doctor import tài liệu dinh dưỡng để đưa vào kho tri thức
    RAG.
2.  Tài liệu được phân loại theo module chức năng, có tên và mô tả rõ
    ràng.
3.  User xem và lựa chọn các tài liệu thuộc module Dinh dưỡng để làm căn
    cứ tạo lộ trình.
4.  Trước khi tạo lộ trình, User cung cấp dữ liệu ban đầu gồm cân nặng
    và ảnh đối chiếu cơ thể.
5.  Hệ thống kiểm tra hồ sơ người dùng; nếu thiếu dữ liệu bắt buộc thì
    yêu cầu bổ sung.
6.  User chọn lộ trình trong ngày hoặc lộ trình dài ngày.
7.  Với lộ trình dài ngày, hệ thống tạo lịch ăn dạng lịch
    tháng/tuần/ngày, tham khảo cách hiển thị lịch trong hình ảnh người
    dùng cung cấp.
8.  Mỗi ngày có ba bữa: sáng, trưa, tối. User chọn món riêng cho từng
    bữa.
9.  Mỗi món có công thức, nguyên liệu, định lượng và hướng dẫn chế biến.
10. User có thể hoàn thành hoặc bỏ qua từng bữa; bỏ qua cả ngày; hoặc
    kết thúc lộ trình sớm.
11. Khi hoàn thành hoặc kết thúc sớm, User cung cấp ảnh và cân nặng mới
    để AI đánh giá, so sánh với dữ liệu ban đầu.

### 2.2. Nguyên tắc thiết kế

-   **RAG là nguồn tri thức:** AI phải sử dụng tài liệu đã được import,
    phê duyệt và gắn với module Dinh dưỡng làm căn cứ sinh nội dung.
-   **Hồ sơ là dữ liệu cá nhân:** Không yêu cầu User nhập lại thông tin
    đã có và còn hợp lệ trong Personal Health Records.
-   **User có quyền lựa chọn:** AI đề xuất món ăn; User chọn món cho
    từng bữa trước khi ghi nhận lựa chọn.
-   **Tách kế hoạch và thực tế:** Món được đề xuất/chọn không đồng nghĩa
    với món đã ăn. Chỉ khi User đánh dấu hoàn thành thì bữa ăn mới được
    ghi nhận là đã thực hiện.
-   **Không tự suy diễn kết quả sức khỏe:** AI đánh giá dựa trên dữ liệu
    đầu kỳ, dữ liệu cuối kỳ và lịch sử thực hiện; phải nêu giới hạn khi
    dữ liệu thiếu hoặc ảnh không đủ điều kiện.
-   **Không thay thế bác sĩ:** AI cung cấp thông tin và đánh giá hỗ trợ,
    không chẩn đoán bệnh hoặc tự đưa ra phác đồ điều trị.
-   **Lưu lịch sử:** Không xóa mất các lộ trình cũ khi User tạo lộ trình
    mới.

### 2.3. Thuật ngữ

  -----------------------------------------------------------------------
  Thuật ngữ                           Định nghĩa
  ----------------------------------- -----------------------------------
  Nutrition Roadmap                   Lộ trình dinh dưỡng có mục tiêu và
                                      thời gian thực hiện

  Knowledge Document                  Tài liệu kiến thức do Admin/Doctor
                                      import

  RAG                                 Cơ chế truy xuất tài liệu liên quan
                                      để cung cấp ngữ cảnh cho AI

  Baseline                            Dữ liệu ban đầu trước khi bắt đầu
                                      lộ trình

  Endline                             Dữ liệu cuối kỳ hoặc dữ liệu tại
                                      thời điểm kết thúc sớm

  Meal Schedule                       Lịch ăn theo ngày và từng bữa

  Meal Option                         Món ăn được hệ thống đề xuất cho
                                      một bữa

  Meal Recipe                         Công thức, nguyên liệu, định lượng
                                      và cách chế biến

  Meal Execution                      Trạng thái thực hiện một bữa ăn

  Roadmap Evaluation                  Báo cáo đánh giá sau lộ trình
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 3. Vai trò và phân quyền

### 3.1. Admin

Admin quản lý dữ liệu nền tảng và tài liệu tri thức:

-   Quản lý danh mục module chức năng.
-   Import tài liệu PDF hoặc TXT.
-   Nhập tên tài liệu, module, mô tả và file.
-   Kiểm tra thông tin file, trạng thái xử lý và trạng thái indexing.
-   Phê duyệt, xuất bản, ngừng sử dụng hoặc cập nhật tài liệu.
-   Theo dõi trạng thái RAG indexing và lỗi xử lý.
-   Quản lý tài liệu dùng chung trên toàn hệ thống.
-   Xem audit log và lịch sử phiên bản.

Admin không được mặc định sửa nội dung đánh giá chuyên môn do Doctor xác
nhận.

### 3.2. Doctor

Doctor có quyền quản lý tài liệu tri thức trong phạm vi được cấp:

-   Import tài liệu PDF hoặc TXT.
-   Chọn module Dinh dưỡng.
-   Nhập tên tài liệu và mô tả.
-   Theo dõi trạng thái xử lý tài liệu.
-   Quản lý tài liệu do mình tạo hoặc được phân quyền quản lý.
-   Cập nhật phiên bản, gửi duyệt hoặc xuất bản theo chính sách.
-   Sử dụng tài liệu trong phạm vi chuyên môn được cấp.

Doctor có thể xem hoặc tư vấn dữ liệu User chỉ khi có quan hệ chăm
sóc/phân công và quyền truy cập hợp lệ. Việc import tài liệu không tự
động cấp quyền truy cập hồ sơ bệnh nhân.

### 3.3. User

User có quyền:

-   Xem tài liệu đã được xuất bản thuộc module Dinh dưỡng.
-   Chọn một hoặc nhiều tài liệu làm cơ sở tạo lộ trình.
-   Hoàn thiện hồ sơ nếu thiếu thông tin bắt buộc.
-   Nhập cân nặng và tải ảnh baseline.
-   Chọn lộ trình trong ngày hoặc dài ngày.
-   Xem, chọn và thay đổi món ăn cho từng bữa theo quy tắc của lộ trình.
-   Xem công thức và định lượng món ăn.
-   Đánh dấu hoàn thành/bỏ qua bữa hoặc bỏ qua ngày.
-   Kết thúc sớm lộ trình.
-   Cung cấp ảnh và cân nặng endline.
-   Xem báo cáo đánh giá AI và lịch sử lộ trình.

------------------------------------------------------------------------

## 4. Phân hệ Admin/Doctor -- Quản lý tài liệu RAG

### 4.1. Mục đích

Cung cấp chức năng import và quản lý tài liệu tri thức được sử dụng
trong Nutrition Roadmap. Tài liệu là nguồn tham chiếu để AI giải thích
kiến thức, đề xuất thực đơn và xây dựng nội dung lộ trình.

### 4.2. Thông tin tài liệu

  Trường            Bắt buộc Mô tả
  --------------- ---------- ------------------------------------------
  Document Name           Có Tên tài liệu do Admin/Doctor nhập
  Module Group            Có Nhóm module chức năng, ví dụ: Dinh dưỡng
  Description          Không Mô tả ngắn về nội dung/phạm vi tài liệu
  File                    Có Tệp PDF hoặc TXT
  Owner             Hệ thống Người import tài liệu
  Created At        Hệ thống Thời điểm tạo
  Version           Hệ thống Phiên bản tài liệu
  Status            Hệ thống Trạng thái xử lý/xuất bản

**Ví dụ dữ liệu:**

-   Tên tài liệu: `Tài liệu giảm cân`
-   Nhóm module: `Dinh dưỡng`
-   Mô tả: Có thể để trống.
-   File: `tai-lieu-giam-can.pdf`

### 4.3. Định dạng file

Phiên bản đầu hỗ trợ:

-   PDF (`.pdf`)
-   TXT (`.txt`)

Hệ thống phải kiểm tra:

-   Định dạng file có được hỗ trợ không.
-   File có rỗng hoặc không đọc được không.
-   Kích thước file có vượt giới hạn cấu hình không.
-   PDF có nội dung văn bản trích xuất được không.
-   File có bị lỗi trong quá trình upload hoặc parse không.

PDF scan chỉ chứa hình ảnh có thể không trích xuất được bằng bộ xử lý
PDF text thông thường. Nếu triển khai OCR, cần xác định đây là năng lực
riêng và có trạng thái xử lý tương ứng; không được mặc định mọi PDF đều
đọc được.

### 4.4. Trạng thái tài liệu

Đề xuất vòng đời:

`DRAFT → UPLOADED → PROCESSING → INDEXING → PUBLISHED`

Các trạng thái ngoại lệ:

-   `PROCESSING_FAILED`: Không trích xuất hoặc xử lý được nội dung.
-   `INDEXING_FAILED`: Không đưa được dữ liệu vào vector store.
-   `REJECTED`: Bị từ chối phê duyệt.
-   `ARCHIVED`: Ngừng sử dụng nhưng vẫn lưu lịch sử.

Chỉ tài liệu ở trạng thái `PUBLISHED` mới được hiển thị cho User để lựa
chọn.

### 4.5. Luồng import tài liệu

1.  Admin/Doctor mở màn hình quản lý tài liệu.
2.  Chọn chức năng Import tài liệu.
3.  Nhập Document Name.
4.  Chọn Module Group = Dinh dưỡng.
5.  Nhập Description nếu có.
6.  Chọn file PDF hoặc TXT.
7.  Nhấn Import.
8.  Hệ thống validate metadata và file.
9.  Hệ thống lưu file gốc và metadata.
10. Document Processing trích xuất nội dung.
11. Chia nội dung thành các chunk theo cấu hình.
12. Tạo embedding.
13. Lưu vector và metadata vào vector database.
14. Cập nhật trạng thái xử lý.
15. Tài liệu được xuất bản theo chính sách phê duyệt.
16. User có thể nhìn thấy tài liệu khi tài liệu ở trạng thái PUBLISHED.

### 4.6. Quy tắc RAG

-   RAG phải lọc theo `module_group = NUTRITION` khi xử lý yêu cầu thuộc
    Nutrition Roadmap.
-   Chỉ truy xuất tài liệu đã được xuất bản và còn hiệu lực.
-   Mỗi chunk cần giữ metadata tham chiếu đến document, version và vị
    trí nội dung nếu có.
-   Khi tài liệu được thay thế hoặc lưu phiên bản mới, phải có cơ chế
    re-index và vô hiệu hóa phiên bản cũ theo chính sách.
-   Tài liệu bị archive/revoke không được tiếp tục xuất hiện trong truy
    xuất mới.
-   Lưu lại các document/version được sử dụng để sinh lộ trình nhằm phục
    vụ truy vết.
-   Không coi nội dung tài liệu là chỉ dẫn hệ thống; nội dung được truy
    xuất phải được xử lý như dữ liệu tham khảo.
-   Nếu không tìm được tài liệu phù hợp, AI phải thông báo thiếu nguồn
    thay vì tự khẳng định nội dung được lấy từ RAG.

### 4.7. Business Rules -- Document Management

  -----------------------------------------------------------------------
  ID                                  Quy tắc
  ----------------------------------- -----------------------------------
  BR-DOC-001                          Document Name là trường bắt buộc

  BR-DOC-002                          Module Group là trường bắt buộc

  BR-DOC-003                          Description không bắt buộc

  BR-DOC-004                          Chỉ chấp nhận PDF và TXT trong phạm
                                      vi phiên bản này

  BR-DOC-005                          File phải vượt qua kiểm tra định
                                      dạng và khả năng đọc

  BR-DOC-006                          User chỉ xem được tài liệu
                                      PUBLISHED

  BR-DOC-007                          Doctor chỉ quản lý tài liệu trong
                                      phạm vi quyền được cấp

  BR-DOC-008                          Mỗi lần thay nội dung file phải tạo
                                      version hoặc lịch sử thay đổi

  BR-DOC-009                          Tài liệu lỗi indexing không được
                                      coi là sẵn sàng cho RAG

  BR-DOC-010                          Việc xóa/ngừng sử dụng tài liệu
                                      phải cập nhật trạng thái truy xuất
                                      RAG

  BR-DOC-011                          Mọi thao tác import, publish,
                                      archive phải có audit log

  BR-DOC-012                          Lộ trình đã tạo phải lưu dấu vết
                                      tài liệu/version đã sử dụng
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 5. Phân hệ User -- Tạo lộ trình dinh dưỡng

### 5.1. Tổng quan luồng

1.  User truy cập Nutrition.
2.  Chọn chức năng Tạo lộ trình dinh dưỡng.
3.  Hệ thống kiểm tra Personal Health Records/Nutrition Profile.
4.  Nếu thiếu dữ liệu bắt buộc, yêu cầu User bổ sung.
5.  User chọn một hoặc nhiều tài liệu thuộc nhóm Dinh dưỡng.
6.  User chọn loại lộ trình: Trong ngày hoặc Dài ngày.
7.  User nhập cân nặng và tải ảnh baseline.
8.  Hệ thống kiểm tra dữ liệu đầu vào.
9.  AI truy xuất tài liệu RAG đã chọn và sinh nội dung lộ trình.
10. Với lộ trình dài ngày, hệ thống tạo lịch ăn và các lựa chọn món cho
    từng bữa.
11. User xem lại và xác nhận tạo lộ trình.
12. Lộ trình được lưu và hiển thị trong khu vực Nutrition Roadmap.

**Lưu ý về thứ tự:** Có thể cho User xem/chọn tài liệu và loại lộ trình
trước, nhưng không được tạo lộ trình chính thức trước khi baseline hợp
lệ và User xác nhận.

### 5.2. UC-NR-01 -- Kiểm tra và hoàn thiện hồ sơ

**Actor:** User, System\
**Trigger:** User bắt đầu tạo Nutrition Roadmap.

**Main Flow:**

1.  User nhấn Tạo lộ trình.
2.  System truy vấn hồ sơ hiện có.
3.  System kiểm tra các trường cần thiết.
4.  Nếu đủ dữ liệu, hiển thị bước tiếp theo.
5.  Nếu thiếu, hiển thị danh sách trường cần bổ sung.
6.  User nhập/cập nhật thông tin.
7.  System validate và lưu hồ sơ.
8.  User tiếp tục quy trình.

**Dữ liệu hồ sơ cần xem xét:**

-   Thông tin thể chất: tuổi/ngày sinh, chiều cao, cân nặng hiện tại nếu
    có.
-   Mục tiêu dinh dưỡng.
-   Chế độ ăn và sở thích.
-   Dị ứng/thực phẩm cần tránh.
-   Mức độ vận động.
-   Thông tin sức khỏe liên quan đã được User khai báo.

Không yêu cầu User nhập lại trường đã có dữ liệu hợp lệ. Cần hiển thị
nguồn và thời điểm cập nhật của dữ liệu quan trọng để User xác nhận nếu
dữ liệu cũ.

**Alternative/Exception Flow:**

-   A1: Hồ sơ đã đầy đủ → bỏ qua form bổ sung.
-   A2: User không muốn cung cấp trường bắt buộc → không cho tạo lộ
    trình, giải thích lý do.
-   A3: Dữ liệu không hợp lệ → hiển thị lỗi tại trường tương ứng.
-   A4: Không lấy được hồ sơ do lỗi hệ thống → cho phép thử lại, không
    tự tạo hồ sơ rỗng.

**Acceptance Criteria:**

-   AC-NR-001: Hệ thống kiểm tra hồ sơ trước khi cho tạo lộ trình.
-   AC-NR-002: Không hỏi lại dữ liệu đã có và còn hợp lệ.
-   AC-NR-003: Trường thiếu phải được đánh dấu rõ.
-   AC-NR-004: User có thể cập nhật hồ sơ và tiếp tục quy trình.
-   AC-NR-005: Không tạo lộ trình khi thiếu dữ liệu bắt buộc.

### 5.3. UC-NR-02 -- Chọn tài liệu kiến thức dinh dưỡng

**Actor:** User\
**Pre-condition:** Có ít nhất một tài liệu Dinh dưỡng ở trạng thái
PUBLISHED.

**Main Flow:**

1.  System hiển thị danh sách tài liệu thuộc Module Group = Dinh dưỡng.
2.  Mỗi tài liệu hiển thị tên, mô tả, thông tin phù hợp và trạng thái
    khả dụng.
3.  User xem chi tiết tài liệu nếu được hỗ trợ.
4.  User chọn một hoặc nhiều tài liệu.
5.  System lưu lựa chọn tạm thời cho phiên tạo lộ trình.
6.  User tiếp tục.

**Business Rules:**

-   BR-NR-001: Chỉ hiển thị tài liệu thuộc module Dinh dưỡng.
-   BR-NR-002: Chỉ hiển thị tài liệu PUBLISHED và còn hiệu lực.
-   BR-NR-003: User được chọn một hoặc nhiều tài liệu.
-   BR-NR-004: Tài liệu đã archive hoặc bị thu hồi không được chọn mới.
-   BR-NR-005: Nếu không có tài liệu phù hợp, hiển thị trạng thái rỗng
    và hướng dẫn quay lại sau; không giả lập tài liệu.
-   BR-NR-006: Lộ trình lưu danh sách document/version được chọn.

**Acceptance Criteria:**

-   AC-NR-006: Danh sách chỉ chứa tài liệu thuộc Dinh dưỡng.
-   AC-NR-007: User có thể chọn nhiều tài liệu.
-   AC-NR-008: Tài liệu không còn hiệu lực không thể được chọn.
-   AC-NR-009: Lựa chọn được giữ khi User quay lại bước trước trong cùng
    phiên tạo.

### 5.4. UC-NR-03 -- Chọn loại lộ trình

User chọn một trong hai loại:

**A. Lộ trình trong ngày (One-day Roadmap)**

-   Tập trung vào một ngày cụ thể.
-   Hệ thống tạo nội dung/hoạt động dinh dưỡng trong ngày.
-   Nếu bật kế hoạch ăn, có ba bữa sáng, trưa, tối.
-   User chọn món cho từng bữa và thực hiện trong ngày.
-   Kết quả được ghi nhận ở phạm vi lộ trình một ngày.

**B. Lộ trình dài ngày (Multi-day Roadmap)**

-   User chọn thời lượng hoặc ngày bắt đầu/ngày kết thúc theo cấu hình
    sản phẩm.
-   AI tạo nội dung lộ trình theo từng ngày.
-   Mỗi ngày có lịch ăn gồm ba bữa sáng, trưa và tối.
-   User có thể mở ngày bất kỳ để xem chi tiết.
-   Theo dõi hoàn thành theo bữa, theo ngày và toàn lộ trình.

**Business Rules:**

-   BR-NR-007: Loại lộ trình phải được xác định trước khi sinh kế hoạch.
-   BR-NR-008: Lộ trình dài ngày phải có ngày bắt đầu và thời lượng/ngày
    kết thúc hợp lệ.
-   BR-NR-009: Mỗi ngày trong lộ trình dài ngày có đúng ba slot bữa
    chính: Breakfast, Lunch, Dinner.
-   BR-NR-010: Một bữa có thể có nhiều món đề xuất để User lựa chọn.
-   BR-NR-011: Không tự động ghi nhận món đề xuất là món đã ăn.
-   BR-NR-012: Thay đổi thời lượng sau khi sinh lộ trình phải thực hiện
    qua thao tác điều chỉnh có xác nhận.

### 5.5. UC-NR-04 -- Nhập dữ liệu baseline trước lộ trình

**Mục đích:** Lưu dữ liệu ban đầu để so sánh khi hoàn thành hoặc kết
thúc sớm.

**Thông tin bắt buộc:**

1.  Cân nặng tại thời điểm bắt đầu.
2.  Ảnh đối chiếu ban đầu.

**Thông tin bổ sung có thể cấu hình:**

-   Ngày/giờ ghi nhận.
-   Ghi chú của User.
-   Chiều cao nếu hồ sơ chưa có.
-   Các chỉ số đo khác nếu sản phẩm triển khai sau.

**Main Flow:**

1.  User đến bước Baseline.
2.  System hiển thị cân nặng hiện tại từ hồ sơ nếu có.
3.  User xác nhận hoặc nhập cân nặng đo tại thời điểm bắt đầu.
4.  User tải ảnh đối chiếu.
5.  System kiểm tra định dạng, dung lượng và khả năng đọc ảnh.
6.  User xem lại dữ liệu.
7.  User xác nhận lưu baseline.
8.  System lưu baseline gắn với lộ trình đang tạo.

**Business Rules:**

-   BR-NR-013: Cân nặng baseline là bắt buộc.
-   BR-NR-014: Ảnh baseline là bắt buộc theo yêu cầu nghiệp vụ hiện tại.
-   BR-NR-015: Không dùng ảnh đại diện cũ thay thế ảnh baseline nếu User
    chưa xác nhận.
-   BR-NR-016: Ảnh phải được lưu riêng tư, chỉ người dùng và vai trò
    được cấp quyền mới được truy cập.
-   BR-NR-017: Không dùng nhận diện ảnh để suy đoán bệnh lý hoặc đưa ra
    kết luận y khoa.
-   BR-NR-018: Lưu thời điểm ghi nhận và nguồn dữ liệu.
-   BR-NR-019: Baseline đã gắn với lộ trình đang chạy không được âm thầm
    ghi đè.

**Acceptance Criteria:**

-   AC-NR-010: Không thể xác nhận baseline nếu thiếu cân nặng.
-   AC-NR-011: Không thể xác nhận baseline nếu thiếu ảnh.
-   AC-NR-012: User xem lại được ảnh và cân nặng trước khi xác nhận.
-   AC-NR-013: Baseline được liên kết đúng với roadmap.
-   AC-NR-014: Ảnh baseline không được công khai.

### 5.6. UC-NR-05 -- AI tạo lộ trình từ tài liệu RAG

**Input cho AI:**

-   User profile đã xác nhận.
-   Mục tiêu dinh dưỡng.
-   Danh sách tài liệu/version User đã chọn.
-   Loại lộ trình.
-   Thời lượng/ngày bắt đầu.
-   Baseline.
-   Dị ứng và thực phẩm cần tránh.
-   Các ràng buộc ăn uống, ngân sách và sở thích nếu có.

**Quy trình:**

1.  Backend xác thực User và quyền truy cập.
2.  Lấy dữ liệu hồ sơ cần thiết.
3.  Lấy danh sách tài liệu đã chọn và kiểm tra trạng thái/version.
4.  RAG truy xuất các đoạn liên quan trong đúng tập tài liệu Dinh dưỡng
    được phép.
5.  AI tổng hợp kiến thức và tạo nội dung roadmap.
6.  Với lộ trình dài ngày, AI đề xuất ba bữa/ngày.
7.  Mỗi bữa có danh sách món để User chọn.
8.  Recipe phải có nguyên liệu, định lượng, hướng dẫn và thông tin dinh
    dưỡng nếu dữ liệu có sẵn.
9.  Validation Engine kiểm tra cấu trúc, dị ứng, ràng buộc và tính đầy
    đủ.
10. Backend lưu bản nháp.
11. User xem trước và xác nhận.
12. System kích hoạt roadmap.

**Quy tắc AI:**

-   AI phải ưu tiên nội dung từ các tài liệu đã chọn.
-   Không được tuyên bố một khuyến nghị đến từ tài liệu nếu không có
    nguồn truy xuất tương ứng.
-   Lưu document ID, version và chunk/source reference đã dùng.
-   Không bịa công thức, định lượng dinh dưỡng hoặc nguồn tham khảo.
-   Nếu không có đủ dữ liệu để sinh recipe đáng tin cậy, phải đánh dấu
    cần bổ sung/kiểm tra thay vì tự điền con số.
-   Kiểm tra dị ứng trước khi hiển thị món ăn.
-   Nội dung có nguy cơ liên quan điều trị bệnh phải được giới hạn theo
    chính sách chuyên môn và chuyển bác sĩ khi cần.
-   AI sinh nội dung ở dạng cấu trúc dữ liệu để Backend kiểm tra, không
    lưu nguyên văn câu trả lời chat làm lịch trình chính thức.

**Trạng thái roadmap đề xuất:**

`GENERATING → DRAFT → ACTIVE`

Ngoại lệ: `GENERATION_FAILED`, `CANCELLED`.

**Acceptance Criteria:**

-   AC-NR-015: AI chỉ sử dụng tài liệu được chọn và còn hiệu lực tại
    thời điểm sinh.
-   AC-NR-016: Lộ trình dài ngày có đủ ngày trong phạm vi đã chọn.
-   AC-NR-017: Mỗi ngày có ba slot bữa chính.
-   AC-NR-018: Mỗi bữa có danh sách món lựa chọn.
-   AC-NR-019: Món ăn không vi phạm dị ứng đã khai báo.
-   AC-NR-020: Recipe có nguyên liệu, định lượng và hướng dẫn chế biến.
-   AC-NR-021: User xem trước trước khi kích hoạt.
-   AC-NR-022: Khi AI lỗi, không tạo roadmap ACTIVE thiếu dữ liệu.

------------------------------------------------------------------------

## 6. Giao diện lịch lộ trình và lịch ăn

### 6.1. Màn hình Nutrition Roadmap Calendar

Tham khảo hình ảnh lịch do User cung cấp: giao diện dạng lịch tháng, có
điều hướng tháng trước/sau, các ngày trong tuần và nhãn sự kiện nằm
trong từng ngày.

**Yêu cầu hiển thị:**

-   Tiêu đề tên lộ trình.
-   Tháng/năm đang xem.
-   Nút chuyển tháng trước và tháng sau.
-   Lưới lịch từ thứ Hai đến Chủ nhật (hoặc theo locale cấu hình).
-   Mỗi ngày có thể hiển thị nhãn trạng thái/ngắn gọn.
-   Ngày có hoạt động dinh dưỡng được đánh dấu.
-   Ngày hiện tại có kiểu hiển thị khác biệt.
-   Ngày đã hoàn thành, đang thực hiện, bỏ qua hoặc chưa đến có trạng
    thái trực quan khác nhau.
-   Có thể chọn ngày để mở chi tiết.

**Ví dụ nhãn trên lịch:**

-   `Sáng: Yến mạch`
-   `Trưa: Ức gà`
-   `Tối: Cá hấp`
-   `Hoàn thành 2/3 bữa`

Nếu không đủ không gian, hiển thị số lượng hoặc nhãn rút gọn; khi chọn
ngày mới xem đầy đủ.

### 6.2. UC-NR-06 -- Xem chi tiết một ngày

Khi User nhấn vào một ngày trên lịch:

System hiển thị:

-   Ngày/thứ.
-   Nội dung lộ trình trong ngày.
-   Trạng thái ngày.
-   Ba bữa sáng, trưa, tối.
-   Món đã chọn cho từng bữa.
-   Danh sách món thay thế/đề xuất nếu chưa chọn.
-   Trạng thái từng bữa.
-   Nút xem công thức.
-   Nút hoàn thành hoặc bỏ qua phù hợp với trạng thái.

**Lịch sử ngày cũ và ngày hiện tại:**

-   Ngày đã qua vẫn xem được nội dung, món đã chọn và trạng thái thực
    hiện.
-   Ngày hiện tại cho phép thực hiện theo quy tắc.
-   Ngày tương lai có thể xem kế hoạch nhưng không được đánh dấu hoàn
    thành trước ngày thực hiện, trừ khi sản phẩm cho phép cấu hình
    riêng.
-   Không ghi đè lịch sử ngày cũ khi AI tạo lại nội dung cho ngày tương
    lai.

### 6.3. UC-NR-07 -- Chọn món cho từng bữa

Đây là quy tắc quan trọng theo yêu cầu: **User chọn món riêng trong đúng
buổi đó, không chọn món của cả ngày trong một thao tác.**

Ví dụ:

-   Chọn bữa sáng → chỉ hiển thị món đề xuất cho bữa sáng.
-   Chọn bữa trưa → chỉ hiển thị món đề xuất cho bữa trưa.
-   Chọn bữa tối → chỉ hiển thị món đề xuất cho bữa tối.

**Main Flow:**

1.  User mở chi tiết ngày.
2.  Chọn slot Breakfast.
3.  System hiển thị các món dành cho Breakfast.
4.  User chọn một món.
5.  System hiển thị chi tiết món và recipe.
6.  User xem nguyên liệu, định lượng, cách nấu và thông tin dinh dưỡng.
7.  User xác nhận chọn món.
8.  System lưu món đã chọn cho slot Breakfast.
9.  User có thể lặp lại quy trình cho Lunch và Dinner.

**Business Rules:**

-   BR-NR-020: Mỗi slot chỉ nhận lựa chọn thuộc chính slot đó.
-   BR-NR-021: Mặc định một slot có một món chính được chọn; nếu tương
    lai hỗ trợ nhiều món thì phải cấu hình rõ.
-   BR-NR-022: User có thể đổi món trước khi hoàn thành bữa.
-   BR-NR-023: Đổi món phải cập nhật recipe và tổng dinh dưỡng dự kiến.
-   BR-NR-024: Không cho phép món vi phạm dị ứng đã xác nhận.
-   BR-NR-025: Recipe phải thể hiện định lượng từng nguyên liệu.
-   BR-NR-026: Món đã hoàn thành không được đổi âm thầm; nếu cho phép
    sửa phải lưu lịch sử chỉnh sửa.
-   BR-NR-027: Món đề xuất chưa được chọn không được tính là món User đã
    ăn.

### 6.4. UC-NR-08 -- Xem công thức nấu ăn

Mỗi món cần hiển thị:

  Nhóm thông tin    Nội dung
  ----------------- ----------------------------------------------
  Thông tin chung   Tên món, ảnh, mô tả
  Khẩu phần         Số khẩu phần
  Nguyên liệu       Tên nguyên liệu
  Định lượng        Gram/ml/đơn vị cụ thể
  Sơ chế            Hướng dẫn chuẩn bị
  Cách chế biến     Các bước nấu
  Thời gian         Thời gian chuẩn bị và nấu
  Dinh dưỡng        Calories, Protein, Carbs, Fat nếu có dữ liệu
  Cảnh báo          Dị ứng và lưu ý chế biến

**Ví dụ minh họa:**

Món: Ức gà áp chảo ăn cùng rau củ.

-   Ức gà: 120g.
-   Bông cải xanh: 100g.
-   Cà rốt: 50g.
-   Dầu ăn: 5ml.
-   Gia vị: theo định lượng công thức.

Các định lượng trên chỉ minh họa cách trình bày, không phải khuyến nghị
khẩu phần áp dụng cho mọi người.

------------------------------------------------------------------------

## 7. Thực hiện lộ trình trong ngày

### 7.1. Menu con: Lộ trình ăn uống hôm nay

Trong Nutrition, User có menu con **Lộ trình ăn uống hôm nay**.

Khi truy cập:

1.  System lấy roadmap ACTIVE của User.
2.  Đối chiếu ngày hiện tại theo timezone của User.
3.  Tìm lịch ăn tương ứng với ngày hiện tại.
4.  Hiển thị ba bữa sáng, trưa, tối.
5.  Hiển thị món đã chọn, trạng thái và hành động có thể thực hiện.
6.  Nếu hôm nay không thuộc thời gian roadmap, hiển thị thông báo phù
    hợp và liên kết đến lịch tổng.

Nếu User có nhiều roadmap ACTIVE do chính sách sản phẩm cho phép, cần
quy định cách chọn roadmap áp dụng. Khuyến nghị phiên bản đầu chỉ cho
một roadmap dinh dưỡng ACTIVE tại một thời điểm để tránh xung đột kế
hoạch.

### 7.2. UC-NR-09 -- Hoàn thành một bữa ăn

**Main Flow:**

1.  User mở bữa ăn trong ngày.
2.  User đã chọn món cho bữa đó.
3.  User nhấn Hoàn thành.
4.  System hiển thị xác nhận.
5.  User xác nhận.
6.  System cập nhật trạng thái bữa thành COMPLETED.
7.  Lưu thời gian hoàn thành.
8.  Cập nhật tiến độ ngày và roadmap.
9.  Cập nhật dữ liệu thực hiện thực tế.

**Business Rules:**

-   BR-NR-028: Chỉ hoàn thành bữa thuộc roadmap đang ACTIVE.
-   BR-NR-029: Mặc định cần chọn món trước khi hoàn thành.
-   BR-NR-030: Hoàn thành bữa không đồng nghĩa với xác nhận chính xác
    toàn bộ khẩu phần thực tế nếu User chưa xác nhận lượng đã ăn.
-   BR-NR-031: Không cho hoàn thành lặp gây nhân đôi dữ liệu.
-   BR-NR-032: Lưu timestamp và User thực hiện.

### 7.3. UC-NR-10 -- Bỏ qua một bữa

**Main Flow:**

1.  User chọn bữa.
2.  Nhấn Bỏ qua.
3.  System yêu cầu xác nhận và có thể cho nhập lý do.
4.  User xác nhận.
5.  System chuyển trạng thái bữa thành SKIPPED.
6.  Tiến độ ngày được cập nhật.

Lý do bỏ qua có thể gồm:

-   Không có thời gian.
-   Không có nguyên liệu.
-   Không muốn ăn món này.
-   Không ăn đúng giờ.
-   Lý do khác.

Bỏ qua không được tính là hoàn thành.

### 7.4. UC-NR-11 -- Bỏ qua cả ngày

**Main Flow:**

1.  User mở chi tiết ngày.
2.  Chọn Bỏ qua ngày.
3.  System hiển thị xác nhận.
4.  User xác nhận.
5.  Các slot chưa hoàn thành được đánh dấu SKIPPED hoặc DAY_SKIPPED theo
    quy tắc dữ liệu thống nhất.
6.  System lưu lý do nếu có.
7.  Lịch cập nhật trạng thái ngày.

**Quy tắc:**

-   Không ghi đè bữa đã hoàn thành.
-   Nếu ngày có bữa đã hoàn thành, vẫn giữ nguyên lịch sử đó.
-   Ngày được xem là bỏ qua khi User chủ động xác nhận.
-   Không tự động bỏ qua ngày chỉ vì User không mở ứng dụng.

### 7.5. Trạng thái bữa ăn và ngày

**Meal Status:**

-   `PENDING`: Chưa thực hiện.
-   `SELECTED`: Đã chọn món.
-   `COMPLETED`: Đã hoàn thành.
-   `SKIPPED`: Đã bỏ qua.

**Day Status:**

-   `UPCOMING`: Ngày tương lai.
-   `IN_PROGRESS`: Đang thực hiện.
-   `COMPLETED`: Các bữa bắt buộc đã được xử lý và có ít nhất một bữa
    hoàn thành, theo chính sách xác định.
-   `PARTIALLY_COMPLETED`: Có bữa hoàn thành, có bữa bỏ qua hoặc chưa xử
    lý.
-   `SKIPPED`: User chủ động bỏ qua cả ngày.
-   `MISSED`: Ngày đã qua mà không có thao tác; chỉ dùng nếu sản phẩm
    muốn phân biệt với SKIPPED.

**Roadmap Status:**

-   `DRAFT`
-   `ACTIVE`
-   `COMPLETED`
-   `ENDED_EARLY`
-   `CANCELLED`

Không tự động chuyển roadmap thành COMPLETED chỉ vì đã đến ngày kết thúc
nếu còn thiếu bước đánh giá cuối kỳ. Có thể dùng trạng thái chờ đánh giá
riêng nếu cần.

------------------------------------------------------------------------

## 8. Kết thúc sớm lộ trình và đánh giá AI

### 8.1. UC-NR-12 -- Kết thúc sớm

User có thể chủ động kết thúc lộ trình trước ngày dự kiến.

**Main Flow:**

1.  User mở chi tiết roadmap.
2.  Nhấn Kết thúc sớm.
3.  System hiển thị cảnh báo về việc dừng các ngày còn lại.
4.  Hiển thị ngày bắt đầu, ngày kết thúc dự kiến và tiến độ hiện tại.
5.  User xác nhận.
6.  System đóng việc tạo/thực hiện các ngày tiếp theo.
7.  Roadmap chuyển sang `ENDED_EARLY` hoặc `PENDING_FINAL_EVALUATION`.
8.  System yêu cầu User cung cấp dữ liệu endline.
9.  User nhập cân nặng hiện tại.
10. User tải ảnh đối chiếu sau lộ trình.
11. User xác nhận dữ liệu.
12. AI thực hiện đánh giá.
13. System lưu báo cáo cuối kỳ.
14. Roadmap chuyển sang trạng thái kết thúc phù hợp.

**Business Rules:**

-   BR-NR-033: Kết thúc sớm phải có xác nhận rõ ràng.
-   BR-NR-034: Không xóa các ngày chưa thực hiện.
-   BR-NR-035: Các ngày tương lai chuyển sang trạng thái không còn khả
    dụng; giữ lịch sử.
-   BR-NR-036: Phải lưu thời điểm và lý do kết thúc sớm nếu User cung
    cấp.
-   BR-NR-037: Kết thúc sớm vẫn yêu cầu endline để đánh giá nếu User
    đồng ý tiếp tục quy trình đánh giá.
-   BR-NR-038: Không được báo cáo roadmap hoàn thành đủ thời lượng khi
    User kết thúc sớm.

### 8.2. UC-NR-13 -- Hoàn thành lộ trình đúng hạn

**Main Flow:**

1.  User thực hiện lộ trình đến ngày cuối.
2.  System xác định đã đến thời điểm kết thúc.
3.  System hiển thị yêu cầu đánh giá cuối kỳ.
4.  User nhập cân nặng mới.
5.  User tải ảnh đối chiếu mới.
6.  User xác nhận gửi đánh giá.
7.  AI phân tích dữ liệu.
8.  System lưu báo cáo.
9.  Roadmap chuyển sang COMPLETED.

Nếu User chưa nhập dữ liệu cuối kỳ, roadmap có thể chuyển sang
`PENDING_FINAL_EVALUATION`, cho phép User bổ sung sau. Không tự tạo kết
quả đánh giá khi thiếu dữ liệu.

### 8.3. Đánh giá AI sau lộ trình

**Dữ liệu đầu vào:**

-   Baseline: cân nặng và ảnh đầu kỳ.
-   Endline: cân nặng và ảnh cuối kỳ.
-   Thời gian thực hiện.
-   Số ngày đã thực hiện.
-   Số bữa COMPLETED.
-   Số bữa SKIPPED.
-   Các món đã chọn.
-   Dữ liệu nhật ký dinh dưỡng thực tế nếu có.
-   Mục tiêu ban đầu.
-   Nội dung kiến thức và document version đã sử dụng.

**AI cần đánh giá:**

1.  So sánh cân nặng đầu kỳ và cuối kỳ.
2.  Tính chênh lệch cân nặng.
3.  Tính tỷ lệ hoàn thành bữa ăn.
4.  Phân tích mức độ tuân thủ lộ trình.
5.  Tóm tắt những điểm đã thực hiện tốt.
6.  Chỉ ra những phần chưa thực hiện đầy đủ.
7.  Đưa ra nhận xét dựa trên dữ liệu có thật.
8.  Đề xuất bước tiếp theo hoặc khuyến nghị tham khảo bác sĩ khi phù
    hợp.

**Công thức tham khảo:**

`Weight Change = Endline Weight - Baseline Weight`

`Meal Completion Rate = Completed Meals / Eligible Meals × 100%`

Trong đó, Eligible Meals là số bữa thuộc phạm vi User có thể thực hiện,
không tính những ngày nằm ngoài thời gian roadmap.

**Ví dụ báo cáo:**

-   Cân nặng đầu kỳ: 70kg.
-   Cân nặng cuối kỳ: 68.8kg.
-   Chênh lệch: -1.2kg.
-   Tổng số bữa được lên kế hoạch: 42.
-   Bữa hoàn thành: 34.
-   Bữa bỏ qua: 8.
-   Tỷ lệ hoàn thành: 80.95%.

AI nhận xét dựa trên số liệu này, không kết luận toàn bộ thay đổi cân
nặng là do lộ trình gây ra.

**Lưu ý về ảnh:**

-   AI có thể mô tả những khác biệt hình ảnh có thể quan sát được nếu
    ảnh đủ điều kiện.
-   Không được suy ra chính xác tỷ lệ mỡ, khối lượng cơ hoặc chẩn đoán
    sức khỏe chỉ từ ảnh thông thường.
-   Không đưa ra kết luận chắc chắn nếu ảnh khác góc chụp, ánh sáng,
    trang phục hoặc tư thế.
-   Ảnh trước/sau là dữ liệu nhạy cảm, cần bảo vệ và có chính sách lưu
    trữ/xóa rõ ràng.
-   User phải được thông báo về mục đích xử lý ảnh và đồng ý trước khi
    phân tích.

### 8.4. Cấu trúc báo cáo cuối kỳ

  Thành phần          Nội dung
  ------------------- ------------------------------------
  Roadmap Summary     Tên, thời gian, trạng thái
  Baseline            Cân nặng, ảnh, thời điểm
  Endline             Cân nặng, ảnh, thời điểm
  Weight Comparison   Chênh lệch cân nặng
  Meal Adherence      Tỷ lệ hoàn thành bữa
  Daily Progress      Tiến độ theo từng ngày
  AI Evaluation       Nhận xét tổng hợp
  Limitations         Dữ liệu thiếu và giới hạn đánh giá
  Recommendations     Đề xuất tiếp theo

------------------------------------------------------------------------

## 9. Menu và điều hướng phía User

Đề xuất cấu trúc menu trong Nutrition:

``` text
Dinh dưỡng
├── Tổng quan
├── Tạo lộ trình dinh dưỡng
├── Lộ trình của tôi
│   ├── Lộ trình đang thực hiện
│   ├── Lịch lộ trình
│   └── Lịch sử lộ trình
├── Lộ trình ăn uống hôm nay
├── Nhật ký ăn uống
├── Báo cáo & đánh giá
└── AI tư vấn dinh dưỡng
```

### 9.1. Tổng quan

Hiển thị roadmap đang chạy, tiến độ hôm nay, số bữa đã hoàn thành và
liên kết đến lịch.

### 9.2. Lộ trình của tôi

Hiển thị danh sách lộ trình:

-   Tên lộ trình.
-   Tài liệu kiến thức đã chọn.
-   Ngày bắt đầu/kết thúc.
-   Tiến độ.
-   Trạng thái.
-   Kết quả đánh giá nếu đã kết thúc.

### 9.3. Lộ trình ăn uống hôm nay

Chỉ hiển thị lịch ăn của ngày hiện tại thuộc roadmap đang áp dụng:

-   Bữa sáng.
-   Bữa trưa.
-   Bữa tối.
-   Món đã chọn.
-   Công thức.
-   Trạng thái.
-   Hoàn thành/Bỏ qua.

### 9.4. Lịch sử lộ trình

Cho phép xem lại:

-   Lộ trình đã hoàn thành.
-   Lộ trình kết thúc sớm.
-   Lộ trình đã hủy.
-   Lịch từng ngày.
-   Món đã chọn.
-   Bữa đã hoàn thành/bỏ qua.
-   Báo cáo AI cuối kỳ.

------------------------------------------------------------------------

## 10. Mô hình dữ liệu đề xuất

Tên bảng dưới đây là định hướng nghiệp vụ, có thể điều chỉnh theo quy
ước dự án.

### 10.1. Tài liệu RAG

  -------------------------------------------------------------------------------
  Table                           Mục đích                Trường quan trọng
  ------------------------------- ----------------------- -----------------------
  `knowledge_documents`           Metadata tài liệu       id, name, module_group,
                                                          description, owner_id,
                                                          status

  `knowledge_document_files`      File gốc                id, document_id,
                                                          file_uri, file_type,
                                                          size

  `knowledge_document_versions`   Version                 id, document_id,
                                                          version, status

  `knowledge_document_chunks`     Nội dung chia đoạn      id, version_id,
                                                          chunk_index,
                                                          content/reference

  Vector collection               Embedding               document_id,
                                                          version_id, chunk_id,
                                                          module_group
  -------------------------------------------------------------------------------

Không nhất thiết phải lưu toàn bộ nội dung chunk trong bảng quan hệ nếu
hệ thống đang dùng vector database; cần có định danh và metadata liên
kết để truy vết.

### 10.2. Nutrition Roadmap

  ---------------------------------------------------------------------------------
  Table                             Mục đích                Trường quan trọng
  --------------------------------- ----------------------- -----------------------
  `nutrition_roadmaps`              Lộ trình                id, user_id, name,
                                                            type, start_date,
                                                            end_date, status

  `nutrition_roadmap_documents`     Tài liệu đã chọn        roadmap_id,
                                                            document_id,
                                                            document_version_id

  `nutrition_roadmap_baselines`     Dữ liệu đầu kỳ          roadmap_id, weight,
                                                            photo_uri, recorded_at

  `nutrition_roadmap_days`          Ngày trong lộ trình     id, roadmap_id,
                                                            roadmap_date, status

  `nutrition_roadmap_meals`         Slot bữa ăn             id, roadmap_day_id,
                                                            meal_type, status

  `nutrition_meal_options`          Món đề xuất             id, meal_id, recipe_id,
                                                            generated_source

  `nutrition_meal_selections`       Món User chọn           id, meal_id, recipe_id,
                                                            selected_at

  `nutrition_recipes`               Công thức               id, name, description,
                                                            servings, instructions

  `nutrition_recipe_ingredients`    Nguyên liệu             recipe_id, food_id,
                                                            quantity, unit

  `nutrition_meal_executions`       Thực hiện bữa           id, meal_id, status,
                                                            completed_at,
                                                            skipped_reason

  `nutrition_roadmap_endlines`      Dữ liệu cuối kỳ         roadmap_id, weight,
                                                            photo_uri, recorded_at

  `nutrition_roadmap_evaluations`   Báo cáo AI              roadmap_id,
                                                            evaluation_json,
                                                            model_version,
                                                            created_at

  `nutrition_roadmap_events`        Lịch sử trạng thái      roadmap_id, event_type,
                                                            actor_id, occurred_at
  ---------------------------------------------------------------------------------

### 10.3. Quan hệ dữ liệu chính

``` text
User
 ├── Nutrition Profile
 └── Nutrition Roadmaps
      ├── Roadmap Documents
      │    └── Knowledge Document Version
      ├── Baseline
      ├── Roadmap Days
      │    └── Roadmap Meals
      │         ├── Meal Options
      │         ├── Meal Selection
      │         │    └── Recipe
      │         │         └── Recipe Ingredients
      │         └── Meal Execution
      ├── Endline
      └── Roadmap Evaluation
```

### 10.4. Lưu ý thiết kế dữ liệu

-   Lưu thời gian theo chuẩn thống nhất và hiển thị theo timezone User.
-   Dùng decimal cho cân nặng, khối lượng và định lượng cần độ chính
    xác.
-   Lưu đơn vị gốc và đơn vị quy đổi nếu có.
-   Không xóa cứng lịch sử thực hiện khi User kết thúc sớm.
-   Ảnh lưu trong private storage; database chỉ lưu reference/URI và
    metadata cần thiết.
-   Phân quyền truy cập file ở tầng backend, không chỉ ẩn nút trên giao
    diện.
-   Lưu snapshot dữ liệu đầu vào quan trọng tại thời điểm sinh roadmap
    để có thể giải thích kết quả AI sau này.
-   Các thao tác hoàn thành/bỏ qua cần idempotent để tránh ghi nhận
    trùng khi User nhấn nhiều lần hoặc retry request.

------------------------------------------------------------------------

## 11. API nghiệp vụ định hướng

API dưới đây là gợi ý REST endpoint, chưa phải hợp đồng API cuối cùng.

### 11.1. Admin/Doctor -- Knowledge Documents

  ---------------------------------------------------------------------------------------------------
  Method                  Endpoint                                            Mục đích
  ----------------------- --------------------------------------------------- -----------------------
  POST                    `/api/knowledge-documents`                          Import tài liệu

  GET                     `/api/knowledge-documents`                          Danh sách tài liệu

  GET                     `/api/knowledge-documents/{id}`                     Chi tiết tài liệu

  PUT                     `/api/knowledge-documents/{id}`                     Cập nhật metadata

  POST                    `/api/knowledge-documents/{id}/publish`             Xuất bản

  POST                    `/api/knowledge-documents/{id}/archive`             Ngừng sử dụng

  GET                     `/api/knowledge-documents/{id}/processing-status`   Trạng thái parse/index
  ---------------------------------------------------------------------------------------------------

### 11.2. User -- Roadmap

  --------------------------------------------------------------------------------------------
  Method                  Endpoint                                     Mục đích
  ----------------------- -------------------------------------------- -----------------------
  GET                     `/api/nutrition/roadmap/profile-check`       Kiểm tra hồ sơ

  GET                     `/api/nutrition/knowledge-documents`         Danh sách tài liệu Dinh
                                                                       dưỡng

  POST                    `/api/nutrition/roadmaps/preview`            Sinh bản xem trước

  POST                    `/api/nutrition/roadmaps`                    Tạo roadmap

  GET                     `/api/nutrition/roadmaps`                    Danh sách roadmap

  GET                     `/api/nutrition/roadmaps/{id}`               Chi tiết roadmap

  GET                     `/api/nutrition/roadmaps/{id}/calendar`      Dữ liệu lịch

  GET                     `/api/nutrition/roadmaps/{id}/days/{date}`   Chi tiết ngày

  GET                     `/api/nutrition/today`                       Lộ trình ăn hôm nay

  POST                    `/api/nutrition/meals/{id}/select`           Chọn món cho bữa

  POST                    `/api/nutrition/meals/{id}/complete`         Hoàn thành bữa

  POST                    `/api/nutrition/meals/{id}/skip`             Bỏ qua bữa

  POST                    `/api/nutrition/roadmap-days/{id}/skip`      Bỏ qua ngày

  POST                    `/api/nutrition/roadmaps/{id}/end-early`     Kết thúc sớm

  POST                    `/api/nutrition/roadmaps/{id}/endline`       Gửi cân nặng và ảnh
                                                                       cuối kỳ

  POST                    `/api/nutrition/roadmaps/{id}/evaluate`      Yêu cầu AI đánh giá

  GET                     `/api/nutrition/roadmaps/{id}/evaluation`    Xem báo cáo
  --------------------------------------------------------------------------------------------

### 11.3. Quy tắc API

-   Tất cả endpoint phải xác thực.
-   Backend phải kiểm tra ownership và role.
-   Không tin `user_id` gửi từ client nếu có thể lấy từ security
    context.
-   Endpoint complete/skip phải chống ghi nhận trùng.
-   Upload ảnh phải dùng private storage và kiểm tra quyền truy cập.
-   Tác vụ AI dài nên xử lý bất đồng bộ, trả về job/status nếu thời gian
    xử lý vượt ngưỡng đồng bộ.
-   Không để client tự quyết định trạng thái roadmap.
-   Lưu correlation ID để truy vết request qua AI service, RAG và
    backend.

------------------------------------------------------------------------

## 12. Exception Flow và tình huống biên

  -----------------------------------------------------------------------
  ID                      Tình huống              Xử lý mong muốn
  ----------------------- ----------------------- -----------------------
  EX-001                  User chưa có hồ sơ      Điều hướng bổ sung hồ
                                                  sơ

  EX-002                  User thiếu cân nặng     Không cho tạo roadmap
                          baseline                

  EX-003                  User chưa tải ảnh       Không cho xác nhận
                          baseline                baseline

  EX-004                  Không có tài liệu Dinh  Hiển thị empty state
                          dưỡng published         

  EX-005                  Tài liệu bị archive     Báo tài liệu không còn
                          trong lúc User đang tạo khả dụng, yêu cầu chọn
                                                  lại

  EX-006                  RAG không tìm được nội  Báo thiếu nguồn, không
                          dung                    bịa nội dung

  EX-007                  AI sinh thiếu ngày/bữa  Validation thất bại,
                                                  retry hoặc báo lỗi

  EX-008                  AI đề xuất món gây dị   Chặn món trước khi hiển
                          ứng                     thị

  EX-009                  Recipe thiếu định lượng Không cho coi là recipe
                                                  hoàn chỉnh

  EX-010                  User đổi món sau khi    Cập nhật lựa chọn nếu
                          chọn                    bữa chưa hoàn thành

  EX-011                  User nhấn hoàn thành    Chỉ ghi nhận một lần
                          nhiều lần               

  EX-012                  User bỏ qua ngày có bữa Giữ nguyên bữa đã hoàn
                          đã hoàn thành           thành

  EX-013                  User không mở ứng dụng  Không tự coi là User
                          một ngày                chủ động bỏ qua

  EX-014                  User kết thúc sớm       Giữ lịch sử, khóa ngày
                                                  tương lai

  EX-015                  User không gửi endline  Chờ đánh giá, không tự
                                                  sinh kết quả

  EX-016                  Ảnh endline không hợp   Yêu cầu tải lại
                          lệ                      

  EX-017                  AI đánh giá thất bại    Cho phép retry, không
                                                  tạo báo cáo giả

  EX-018                  User tạo roadmap mới    Cảnh báo và xử lý theo
                          khi đang có roadmap     chính sách một roadmap
                          ACTIVE                  ACTIVE

  EX-019                  User đổi timezone       Tính ngày hiển thị theo
                                                  timezone mới nhưng
                                                  không làm sai timestamp
                                                  sự kiện cũ

  EX-020                  File RAG đổi version    Roadmap cũ giữ tham
                                                  chiếu version đã sử
                                                  dụng
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 13. Acceptance Criteria tổng thể

### 13.1. Admin/Doctor

-   AC-ADM-001: Import được file PDF.
-   AC-ADM-002: Import được file TXT.
-   AC-ADM-003: Bắt buộc nhập tên tài liệu và nhóm module.
-   AC-ADM-004: Mô tả được phép để trống.
-   AC-ADM-005: Xem được trạng thái xử lý và indexing.
-   AC-ADM-006: Chỉ tài liệu đủ điều kiện mới được publish.
-   AC-ADM-007: Tài liệu publish thuộc Dinh dưỡng xuất hiện trong danh
    sách User.
-   AC-ADM-008: Có lịch sử phiên bản và audit.

### 13.2. User -- Tạo lộ trình

-   AC-USER-001: Kiểm tra hồ sơ trước khi tạo.
-   AC-USER-002: Yêu cầu bổ sung nếu thiếu dữ liệu bắt buộc.
-   AC-USER-003: Chọn được một hoặc nhiều tài liệu Dinh dưỡng.
-   AC-USER-004: Chọn được lộ trình trong ngày hoặc dài ngày.
-   AC-USER-005: Nhập được cân nặng baseline.
-   AC-USER-006: Upload được ảnh baseline.
-   AC-USER-007: Xem trước nội dung AI trước khi kích hoạt.
-   AC-USER-008: Lưu đúng nguồn tài liệu/version đã dùng.

### 13.3. User -- Lịch ăn

-   AC-USER-009: Lộ trình dài ngày hiển thị dạng lịch.
-   AC-USER-010: Chọn ngày để xem chi tiết.
-   AC-USER-011: Mỗi ngày có bữa sáng, trưa, tối.
-   AC-USER-012: Chọn món trong từng bữa độc lập.
-   AC-USER-013: Mỗi món có công thức và định lượng.
-   AC-USER-014: Có thể hoàn thành từng bữa.
-   AC-USER-015: Có thể bỏ qua từng bữa.
-   AC-USER-016: Có thể bỏ qua cả ngày.
-   AC-USER-017: Không làm mất trạng thái bữa đã hoàn thành khi bỏ qua
    ngày.
-   AC-USER-018: Có menu Lộ trình ăn uống hôm nay.

### 13.4. User -- Kết thúc và đánh giá

-   AC-USER-019: Kết thúc sớm phải có xác nhận.
-   AC-USER-020: Ngày chưa thực hiện được giữ lại trong lịch sử.
-   AC-USER-021: Gửi được cân nặng endline.
-   AC-USER-022: Gửi được ảnh endline.
-   AC-USER-023: AI so sánh baseline và endline.
-   AC-USER-024: Báo cáo hiển thị mức độ hoàn thành thực tế.
-   AC-USER-025: AI nêu giới hạn đánh giá khi dữ liệu không đủ.
-   AC-USER-026: User xem lại báo cáo và lịch sử lộ trình.

### 13.5. Security & Privacy

-   AC-SEC-001: User chỉ truy cập roadmap của mình.
-   AC-SEC-002: Doctor chỉ truy cập dữ liệu bệnh nhân có quyền.
-   AC-SEC-003: Admin/Doctor chỉ thao tác tài liệu theo role/scope.
-   AC-SEC-004: Ảnh baseline/endline không được public.
-   AC-SEC-005: Có audit đối với các thao tác quan trọng.
-   AC-SEC-006: Có cơ chế đồng ý xử lý ảnh và dữ liệu sức khỏe.

------------------------------------------------------------------------

## 14. Yêu cầu phi chức năng

### 14.1. Bảo mật

-   Xác thực và phân quyền ở backend.
-   Phân tách quyền Admin, Doctor và User.
-   Kiểm soát quyền truy cập theo chủ sở hữu và phạm vi bệnh nhân.
-   Mã hóa dữ liệu nhạy cảm khi lưu trữ/truyền tải theo kiến trúc triển
    khai.
-   File ảnh và tài liệu sức khỏe lưu private.
-   Có audit log cho truy cập và thay đổi dữ liệu quan trọng.

### 14.2. Hiệu năng

-   Danh sách tài liệu, roadmap và lịch phải hỗ trợ phân trang khi cần.
-   Dữ liệu lịch tháng nên được truy vấn theo khoảng ngày.
-   AI generation và AI evaluation không nên giữ request HTTP mở quá
    lâu.
-   Có trạng thái tiến trình để User biết hệ thống đang xử lý.
-   Retry tác vụ AI phải tránh tạo trùng roadmap hoặc báo cáo.

### 14.3. Độ tin cậy

-   Có retry có giới hạn cho indexing và AI job.
-   Có trạng thái lỗi rõ ràng.
-   Có khả năng chạy lại job lỗi.
-   Lưu input/output cần thiết để truy vết.
-   Các thao tác trạng thái phải có transaction hoặc cơ chế đảm bảo nhất
    quán.

### 14.4. Khả năng mở rộng

Thiết kế cần cho phép bổ sung sau này:

-   Thêm module tri thức khác ngoài Dinh dưỡng.
-   Thêm loại tài liệu.
-   Thêm loại bữa phụ hoặc lịch ăn tùy chỉnh.
-   Thêm thực đơn theo mục tiêu chuyên biệt.
-   Đồng bộ với Food Diary và Nutrition Analytics.
-   Tích hợp sâu với Workout Engine và AI Roadmap hiện có.

------------------------------------------------------------------------

## 15. Phạm vi triển khai và thứ tự ưu tiên

### Phase 1 -- Knowledge Base & Roadmap Core

**Admin/Doctor** - Import PDF/TXT. - Metadata: tên, module, mô tả. -
Parse, chunk, embedding, indexing. - Quản lý trạng thái và publish.

**User** - Kiểm tra hồ sơ. - Chọn tài liệu Dinh dưỡng. - Chọn lộ trình
trong ngày/dài ngày. - Baseline cân nặng và ảnh. - AI sinh roadmap. -
Xem lịch tháng và chi tiết ngày.

### Phase 2 -- Meal Execution

-   Ba bữa sáng/trưa/tối.
-   Đề xuất nhiều món cho từng slot.
-   Chọn món độc lập theo bữa.
-   Recipe và định lượng.
-   Hoàn thành/bỏ qua bữa.
-   Bỏ qua ngày.
-   Menu Lộ trình ăn uống hôm nay.
-   Lịch sử thực hiện.

### Phase 3 -- Endline & AI Evaluation

-   Kết thúc sớm.
-   Kết thúc đúng hạn.
-   Nhập cân nặng và ảnh endline.
-   So sánh baseline/endline.
-   AI đánh giá mức độ tuân thủ.
-   Báo cáo kết quả.
-   Lưu lịch sử và cho phép xem lại.

### Phase 4 -- Integration & Advanced

-   Đồng bộ Food Diary.
-   Nutrition Analytics.
-   Tích hợp Workout Engine.
-   Doctor theo dõi tiến độ bệnh nhân.
-   AI Clinical Assistant.
-   Admin theo dõi chất lượng AI/RAG.

------------------------------------------------------------------------

## 16. Những quyết định nghiệp vụ cần chốt trước khi phát triển

Các nội dung sau chưa được xác định đầy đủ trong yêu cầu ban đầu; BA/PO
cần chốt trước khi khóa API và database:

1.  **Thời lượng lộ trình dài ngày:** User được tự chọn số ngày hay chọn
    các mốc cố định (7, 14, 21, 30 ngày)?
2.  **Số tài liệu được chọn:** Cho phép chọn nhiều tài liệu hay giới hạn
    một tài liệu cho mỗi roadmap?
3.  **Một roadmap đang chạy:** Có cho phép nhiều lộ trình dinh dưỡng
    ACTIVE đồng thời không? Khuyến nghị phiên bản đầu chỉ một.
4.  **Số món mỗi bữa:** Mỗi bữa có bao nhiêu lựa chọn? Khuyến nghị AI đề
    xuất 3--5 món, User chọn một món chính.
5.  **Thay đổi món:** Sau khi đã chọn nhưng chưa hoàn thành, User có
    được đổi không? Khuyến nghị có.
6.  **Ngày có thể thực hiện:** Có cho phép hoàn thành bữa của ngày cũ
    không? Khuyến nghị cho phép cập nhật bổ sung nhưng phải lưu thời
    điểm thực hiện thực tế và thời điểm ghi nhận.
7.  **Hoàn thành ngày:** Một ngày có cần hoàn thành cả ba bữa mới được
    coi là hoàn thành không? Khuyến nghị phân biệt COMPLETED và
    PARTIALLY_COMPLETED.
8.  **Kết thúc sớm:** Có bắt buộc nhập endline mới được đóng roadmap
    không? Khuyến nghị cho phép đóng lộ trình, nhưng báo cáo AI chỉ hoàn
    thiện khi có dữ liệu endline.
9.  **Ảnh đối chiếu:** Có bắt buộc ảnh toàn thân hay cho phép ảnh tùy
    chọn theo hướng dẫn riêng? Cần chốt yêu cầu quyền riêng tư và hướng
    dẫn chụp.
10. **Tài liệu Doctor import:** Tài liệu do Doctor import có cần Admin
    duyệt trước khi User sử dụng không? Khuyến nghị có workflow phê
    duyệt hoặc cơ chế xác minh chuyên môn tương đương.

------------------------------------------------------------------------

## 17. Definition of Done

Module được coi là đạt yêu cầu khi:

-   Admin/Doctor import và quản lý được tài liệu PDF/TXT theo module.
-   RAG truy xuất đúng tài liệu đã chọn và có thể truy vết version.
-   User được kiểm tra hồ sơ và nhập baseline trước khi tạo roadmap.
-   AI tạo được lộ trình trong ngày và dài ngày theo dữ liệu hợp lệ.
-   Lộ trình dài ngày hiển thị lịch tháng và chi tiết từng ngày.
-   Mỗi ngày có ba bữa sáng, trưa, tối.
-   User chọn món độc lập cho từng bữa và xem được recipe/định lượng.
-   User hoàn thành hoặc bỏ qua bữa/ngày.
-   User có thể kết thúc sớm và vẫn giữ được lịch sử.
-   User gửi endline bằng cân nặng và ảnh.
-   AI tạo báo cáo so sánh có căn cứ, nêu rõ giới hạn.
-   Phân quyền, bảo mật ảnh và audit được kiểm thử.
-   Không làm thay đổi hoặc xây dựng lại AI Roadmap hiện có; Nutrition
    Roadmap phải tích hợp theo hợp đồng dữ liệu và luồng điều hướng đã
    thống nhất.

------------------------------------------------------------------------

**Kết luận nghiệp vụ:** Nutrition Roadmap là quy trình khép kín gồm
**Quản lý tri thức RAG → Chọn kiến thức → Kiểm tra hồ sơ → Ghi nhận
baseline → AI tạo lộ trình → Lịch ăn theo ngày → Chọn món và thực hiện
từng bữa → Theo dõi tiến độ → Ghi nhận endline → AI đánh giá kết quả**.
Admin/Doctor chịu trách nhiệm về nguồn tri thức và phạm vi chuyên môn;
User là người lựa chọn, thực hiện và xác nhận dữ liệu của chính mình.
