# TÀI LIỆU ĐẶC TẢ USE CASE (USE CASE SPECIFICATION)

* **Dự án:** Hệ thống Adaptive Learning & Fitness Coaching
* **Module:** Module 1 - Running & Cardio Tracker (AI Pacing Coach)
* **Nền tảng kỹ thuật:** Mobile iOS - React Native (Expo Framework)
* **Phiên bản:** 2.0 (Tối ưu hóa cho Expo iOS Ecosystem)
* **Người lập:** Senior Business Analyst
* **Ngày cập nhật:** 09/12/2026

---

## 1. TỔNG QUAN NGHIỆP VỤ & KIẾN TRÚC TÍCH HỢP EXPO (iOS)

Module **Running & Cardio Tracker** hoạt động như một **AI Pacing Coach** (Huấn luyện viên điều tốc thông minh), ứng dụng nguyên lý *Adaptive Learning* để cá nhân hóa lộ trình tập luyện dựa trên dữ liệu sinh trắc học và lịch sử 7 ngày gần nhất.

### 1.1. Ma trận Tích hợp Công nghệ (Expo iOS Capabilities Mapping)
Để đảm bảo tính khả thi khi triển khai trên React Native (Expo) cho nền tảng iOS, các tính năng nghiệp vụ được ánh xạ vào các thư viện/API cụ thể như sau:

* **Định vị GPS, Tốc độ & Độ cao:** Sử dụng `expo-location` kết hợp `expo-task-manager` để chạy ngầm (`Background Location Updates`), lấy tọa độ kinh độ/vĩ độ, vận tốc tức thời và độ cao (`altitude`).
* **Đo nhịp chân (Cadence - SPM):** Sử dụng `expo-sensors` (`Pedometer` / `Accelerometer`) kết hợp chip xử lý chuyển động **Apple CoreMotion** trên iPhone để đếm số bước chân mỗi phút mà không cần thiết bị đeo ngoài.
* **Nhịp tim (Heart Rate) & Đồng bộ Dữ liệu Sức khỏe:** Tích hợp **Apple HealthKit** (thông qua thư viện `react-native-health` với Expo Config Plugins / Development Build) để đọc dữ liệu nhịp tim thời gian thực từ Apple Watch và đồng bộ lịch sử chạy 7 ngày. *(Lưu ý: Cần build bản Custom Dev Client thay vì dùng Expo Go thuần túy để sử dụng HealthKit).*
* **Huấn luyện viên Giọng nói (Audio Pacing Coach):** Sử dụng `expo-speech` (Text-to-Speech) cấu hình chế độ `AVAudioSession` (qua `expo-av`) để tự động giảm nhỏ nhạc nền (Audio Ducking) khi phát giọng nói nhắc nhở tốc độ, ngay cả khi màn hình iPhone đang khóa.
* **Lưu trữ Cục bộ & Chống mất dữ liệu:** Sử dụng `expo-sqlite` hoặc `react-native-mmkv` để lưu cache tọa độ GPS mỗi giây phòng trường hợp rớt mạng hoặc sập ứng dụng.

### 1.2. Danh sách Actors (Tác nhân)
* **Primary Actor:** Runner / User (Người dùng sử dụng ứng dụng trên iPhone).
* **Secondary Actors:**
  * **iOS CoreLocation & CoreMotion (`expo-location`, `expo-sensors`):** Cung cấp dữ liệu GPS, độ cao và nhịp chân.
  * **Apple HealthKit & Apple Watch:** Cung cấp nhịp tim (BPM) và dữ liệu lịch sử tập luyện 7 ngày.
  * **iOS Audio Engine (`expo-speech` & `expo-av`):** Phát âm thanh điều tốc theo thời gian thực.
  * **AI Coaching Engine (Backend/Edge AI):** Phân tích dữ liệu, đề xuất chiến thuật và tính toán phục hồi.

---

## 2. CHI TIẾT CÁC USE CASE (DETAILED USE CASES)

### UC-01: Thiết lập Mục tiêu & Nhận Chiến thuật Chạy (AI Pacing Strategy)

| Thuộc tính | Mô tả chi tiết |
| :--- | :--- |
| **Mã Use Case** | UC-01 |
| **Tên Use Case** | Thiết lập Mục tiêu & Nhận Chiến thuật Chạy (AI Pacing Strategy) |
| **Tác nhân** | Runner (Chính), Apple HealthKit, AI Coaching Engine (Phụ) |
| **Mô tả** | Hệ thống đồng bộ dữ liệu vận động 7 ngày từ Apple HealthKit/Database, kết hợp với mục tiêu người dùng để tạo ra chiến thuật chạy cá nhân hóa cho buổi tập hiện tại. |
| **Điều kiện tiên quyết (Pre-conditions)** | - Người dùng đã đăng nhập và nhập chỉ số cơ bản (Tuổi, Cân nặng, Giới tính, Nhịp tim nghỉ - Resting HR nếu có).<br>- Ứng dụng đã được cấp quyền truy cập `Apple HealthKit` (đọc dữ liệu Workout & Heart Rate). |
| **Hậu điều kiện (Post-conditions)** | - Một kế hoạch chạy (Workout Plan) được khởi tạo với các thông số mục tiêu (Loại bài tập, Tổng thời gian/quãng đường, Vùng nhịp tim mục tiêu, Target Pace). |

#### Luồng sự kiện chính (Basic Flow):
1. Người dùng mở tab **Running & Cardio** trên ứng dụng iOS.
2. Hệ thống tự động gọi API đồng bộ dữ liệu các buổi chạy/vận động trong **7 ngày gần nhất** từ nội bộ ứng dụng và **Apple HealthKit** (để lấy cả các buổi chạy bằng app mặc định của Apple Watch nếu có).
3. Người dùng chọn **Mục tiêu luyện tập** (nếu chưa thiết lập): *Giảm mỡ (Fat Burn)*, *Chinh phục 5K*, *Chinh phục 10K*, hoặc *Duy trì sức bền*.
4. Hệ thống gửi dữ liệu (Mục tiêu + Lịch sử tải vận động 7 ngày + Chỉ số phục hồi từ buổi trước) tới **AI Coaching Engine**.
5. **AI Coaching Engine** phân tích và trả về **Chiến thuật chạy hôm nay** (ví dụ: *Chạy Zone 2 phục hồi 30 phút* hoặc *Chạy Interval 4x400m*).
6. Hệ thống hiển thị chi tiết chiến thuật trên màn hình: Các chặng (Warm-up, Main Set, Cool-down), Target Pace ($\text{phút/km}$), Target HR Zone ($\text{BPM}$), và lý do AI đề xuất bài tập này.
7. Người dùng nhấn nút **"Bắt đầu tập luyện" (Start Workout)**, chuyển sang **UC-02**.

#### Luồng ngoại lệ & Xử lý lỗi (Exception Flows):
* **EX-01.1 (Người dùng mới - Cold Start):** Nếu chưa có dữ liệu 7 ngày và Apple HealthKit trống, hệ thống đề xuất bài chạy đánh giá năng lực đầu vào (*Baseline Assessment Run - 15 phút chạy tự do*) để AI thu thập dữ liệu gốc.
* **EX-01.2 (Từ chối quyền HealthKit):** Nếu người dùng từ chối cấp quyền đọc HealthKit, hệ thống vẫn hoạt động bình thường nhưng chỉ dựa trên dữ liệu ghi nhận trực tiếp từ ứng dụng và hiển thị banner nhắc nhở đồng bộ.
* **EX-01.3 (Mất kết nối Internet):** Nếu không gọi được AI Engine trên Cloud, ứng dụng sử dụng bộ quy tắc dự phòng cục bộ (Offline Rule-based Engine) để đề xuất bài chạy Zone 2 an toàn.

---

### UC-02: Theo dõi & Điều tốc Chạy bộ Thời gian thực (Real-time Tracking & Audio Pacing)

| Thuộc tính | Mô tả chi tiết |
| :--- | :--- |
| **Mã Use Case** | UC-02 |
| **Tên Use Case** | Theo dõi & Điều tốc Chạy bộ Thời gian thực (Real-time Tracking & Audio Pacing) |
| **Tác nhân** | Runner (Chính), iOS CoreLocation, CoreMotion, HealthKit, Audio Engine (Phụ) |
| **Mô tả** | Ghi nhận liên tục các chỉ số vận động qua cảm biến iPhone/Apple Watch ở chế độ nền (Background) và phát giọng nói nhắc nhở điều chỉnh tốc độ theo chiến thuật AI. |
| **Điều kiện tiên quyết (Pre-conditions)** | - Chiến thuật chạy từ **UC-01** đã được kích hoạt.<br>- Người dùng đã cấp quyền Vị trí **"Luôn cho phép" (Always Allow)** và **Precise Location** trên iOS.<br>- Người dùng đã cấp quyền **Motion & Fitness** trên iOS. |
| **Hậu điều kiện (Post-conditions)** | - Toàn bộ dữ liệu chuỗi thời gian (Time-series data: tọa độ, pace, cadence, HR, độ cao) được lưu trữ an toàn vào SQLite cục bộ. |

#### Luồng sự kiện chính (Basic Flow):
1. Hệ thống kiểm tra trạng thái tín hiệu GPS (`Accuracy < 20m`). Khi đạt chuẩn, đếm ngược $3 - 2 - 1$ và bắt đầu phiên chạy.
2. Hệ thống kích hoạt `Background Location Task` (`expo-task-manager`) để đảm bảo ứng dụng vẫn ghi nhận GPS khi người dùng khóa màn hình iPhone.
3. Mỗi **1 giây**, hệ thống thu thập và lưu vào SQLite cục bộ:
   * **GPS (`expo-location`):** Tọa độ, Quãng đường tích lũy ($\text{km}$), Tốc độ tức thời / Pace ($\text{phút/km}$), Độ cao đạt được ($\text{Elevation Gain - m}$).
   * **Nhịp chân (`expo-sensors` Pedometer):** Số bước chân mỗi phút ($\text{SPM}$).
   * **Nhịp tim (HealthKit / BLE):** Nhịp tim hiện tại ($\text{BPM}$) nếu có kết nối Apple Watch hoặc dây đeo nhịp tim Bluetooth.
   * **Năng lượng (Calories):** Tính toán liên tục dựa trên cân nặng, vận tốc và nhịp tim.
4. **Cơ chế AI Pacing Coach (Điều tốc giọng nói):**
   * Hệ thống liên tục đối chiếu Pace/Nhịp tim thực tế với ngưỡng mục tiêu của chặng hiện tại.
   * Nếu người dùng chạy quá nhanh hoặc quá chậm vượt ngưỡng cho phép trong **15 giây liên tục**, hệ thống kích hoạt `expo-av` (giảm 50% âm lượng nhạc đang phát trên iPhone) và dùng `expo-speech` phát thông báo: *"Bạn đang chạy nhanh hơn mục tiêu, hãy giảm tốc độ về mức 6 phút 15 giây mỗi km để giữ nhịp tim ở Zone 2"*.
   * Khi chuyển chặng (ví dụ từ Warm-up sang Main Set) hoặc hoàn thành mỗi $1\text{ km}$, hệ thống tự động đọc tóm tắt chỉ số (Lap Summary).
5. Người dùng có thể nhấn **Tạm dừng (Pause)**, **Tiếp tục (Resume)**, hoặc nhấn giữ nút **Kết thúc (Finish)** để hoàn tất buổi chạy và chuyển sang **UC-03**.

#### Luồng ngoại lệ & Xử lý lỗi (Exception Flows):
* **EX-02.1 (Mất tín hiệu GPS tạm thời - Chui hầm/Nhà cao tầng):** Khi `horizontalAccuracy > 50m` hoặc mất tín hiệu, hệ thống tạm ngưng cộng dồn quãng đường từ GPS, chuyển sang ước tính quãng đường dựa trên **Nhịp chân (`Pedometer`) $\times$ Chiều dài sải chân trung bình**, đồng thời gắn cờ `low_gps_accuracy` cho đoạn dữ liệu đó để làm mượt (smoothing) bản đồ sau khi chạy.
* **EX-02.2 (Không có thiết bị đo nhịp tim - Apple Watch):** Nếu người dùng chỉ cầm iPhone chạy bộ, hệ thống tự động ẩn chỉ số HR, chuyển thuật toán **AI Pacing Coach** sang điều tốc 100% dựa trên **Target Pace** và **Cadence (Nhịp chân)**.
* **EX-02.3 (Sập ứng dụng / Hết pin đột ngột):** Vì dữ liệu được ghi vào SQLite mỗi giây, khi người dùng mở lại ứng dụng, hệ thống phát hiện phiên chạy chưa đóng (`status = IN_PROGRESS`) và hiển thị popup cho phép **Khôi phục buổi chạy** hoặc **Lưu kết quả tính đến thời điểm tắt nguồn**.
* **EX-02.4 (Người dùng chỉ cấp quyền GPS "When In Use"):** Hệ thống hiển thị cảnh báo hướng dẫn người dùng vào *Cài đặt iOS (Settings)* bật quyền *"Luôn luôn" (Always)* để tránh việc iOS ngắt tiến trình theo dõi sau 3 phút tắt màn hình.

---

### UC-03: Phân tích Hiệu suất & Đề xuất Phục hồi Sau buổi chạy (Post-run Analysis & Adaptive Feedback)

| Thuộc tính | Mô tả chi tiết |
| :--- | :--- |
| **Mã Use Case** | UC-03 |
| **Tên Use Case** | Phân tích Hiệu suất & Đề xuất Phục hồi Sau buổi chạy |
| **Tác nhân** | Runner (Chính), AI Coaching Engine, Apple HealthKit (Phụ) |
| **Mô tả** | Tổng hợp dữ liệu buổi chạy, thu thập mức độ nỗ lực cảm nhận (RPE) từ người dùng để AI tính toán chỉ số VO2 Max ước tính, thời gian phục hồi và điều chỉnh lộ trình cho ngày tiếp theo. |
| **Điều kiện tiên quyết (Pre-conditions)** | - Người dùng đã kết thúc buổi chạy ở **UC-02** với quãng đường tối thiểu $\ge 0.2\text{ km}$ hoặc thời gian $\ge 2\text{ phút}$. |
| **Hậu điều kiện (Post-conditions)** | - Báo cáo tổng kết buổi chạy được lưu trữ.<br>- Dữ liệu buổi chạy được ghi ngược lại vào **Apple HealthKit** (tùy chọn).<br>- Mô hình Adaptive Learning cập nhật trạng thái thể lực mới của người dùng. |

#### Luồng sự kiện chính (Basic Flow):
1. Ngay khi người dùng nhấn **Kết thúc**, hệ thống hiển thị màn hình **Đánh giá Mức độ Nỗ lực (RPE - Rate of Perceived Exertion)** trên thang điểm từ $1$ (Rất nhẹ) đến $10$ (Tối đa/Kiệt sức) kèm mô tả trực quan.
2. Người dùng chọn điểm RPE và nhấn **Xem phân tích**.
3. Hệ thống đồng bộ toàn bộ dữ liệu buổi chạy + điểm RPE lên **AI Coaching Engine**.
4. **AI Coaching Engine** thực hiện tính toán và trả về bảng phân tích hậu kỳ:
   * **Bản đồ lộ trình (Route Map):** Vẽ bằng `react-native-maps` (Apple Maps) với dải màu biến thiên theo tốc độ (Pace Heatmap).
   * **Chỉ số tổng hợp:** Tổng quãng đường, Thời gian, Pace trung bình/tốt nhất, Cadence trung bình, Độ cao tích lũy, Năng lượng tiêu hao ($\text{kcal}$), Biểu đồ phân bổ Vùng nhịp tim (HR Zones).
   * **Ước tính $\text{VO}_2\text{ Max}$:** Tính toán chỉ số sức bền tim mạch ước tính dựa trên tương quan giữa Tốc độ chạy và Nhịp tim (hoặc tốc độ tối đa duy trì).
   * **Đánh giá Tuân thủ Chiến thuật (Pacing Compliance Score):** Chấm điểm ($0 - 100\%$) mức độ bám sát giáo án của AI.
   * **Đề xuất Thời gian Phục hồi (Recovery Time):** Khuyến nghị số giờ nghỉ ngơi trước buổi tập cường độ cao tiếp theo (ví dụ: *24 giờ phục hồi*).
5. Hệ thống tự động lưu bản ghi buổi tập vào **Apple HealthKit** (nếu người dùng bật tính năng đồng bộ hai chiều).
6. Người dùng xem báo cáo và nhấn **Hoàn tất** để quay về màn hình chính.

#### Luồng ngoại lệ & Xử lý lỗi (Exception Flows):
* **EX-03.1 (Buổi chạy quá ngắn):** Nếu quãng đường $< 0.2\text{ km}$ và thời gian $< 2\text{ phút}$, hệ thống thông báo *"Buổi tập quá ngắn để ghi nhận dữ liệu phân tích"* và hỏi người dùng muốn **Tiếp tục chạy** hay **Hủy bỏ buổi tập**.
* **EX-03.2 (Người dùng bỏ qua nhập RPE):** Nếu người dùng tắt popup RPE, hệ thống tự động ước tính điểm RPE dựa trên tỷ lệ thời gian chạy ở vùng nhịp tim cao (Zone 4 - Zone 5) để không làm gián đoạn thuật toán AI.

---

## 3. QUY TẮC NGHIỆP VỤ CỐT LÕI (BUSINESS RULES FOR AI ENGINE)

Các quy tắc này là nền tảng để đội ngũ Backend/AI và Mobile lập trình logic xử lý:

* **BR-01 (Công thức tính Vùng Nhịp tim - Heart Rate Zones):**
  * Nhịp tim tối đa ước tính: $\text{HR}_{\max} = 220 - \text{Tuổi}$ (hoặc lấy giá trị $\text{HR}_{\max}$ thực tế cao nhất ghi nhận được trong lịch sử).
  * **Zone 1 (Khởi động/Phục hồi):** $50\% - 60\% \text{ HR}_{\max}$
  * **Zone 2 (Đốt mỡ & Xây dựng nền tảng sức bền):** $60\% - 70\% \text{ HR}_{\max}$
  * **Zone 3 (Aerobic / Nhịp độ trung bình):** $70\% - 80\% \text{ HR}_{\max}$
  * **Zone 4 (Ngưỡng kỵ khí / Tốc độ cao):** $80\% - 90\% \text{ HR}_{\max}$
  * **Zone 5 (Tối đa / Nước rút):** $90\% - 100\% \text{ HR}_{\max}$
* **BR-02 (Quy tắc Chống Chấn thương 10% - Adaptive Load):**
  * Tổng khối lượng vận động (quãng đường hoặc tải trọng tập luyện) mà AI đề xuất trong tuần hiện tại không được vượt quá **$10\%$** so với tổng khối lượng thực tế của 7 ngày liền kề trước đó.
* **BR-03 (Cơ chế Điều chỉnh Thích ứng dựa trên RPE):**
  * Nếu buổi chạy trước người dùng hoàn thành đúng Target Pace nhưng báo cáo $\text{RPE} \ge 8$ (quá sức) hoặc nhịp tim trung bình vượt ngưỡng Zone mục tiêu $> 10\text{ BPM}$: AI tự động giảm độ khó của buổi tiếp theo (chuyển sang chạy phục hồi Zone 1-2 và tăng thời gian nghỉ ngơi đề xuất thêm $12 - 24\text{ giờ}$).
  * Ngược lại, nếu $\text{RPE} \le 4$ trong 2 buổi liên tiếp ở cùng mức Pace: AI tự động tăng độ khó (tăng Target Pace thêm $5 - 10\text{ giây/km}$ hoặc tăng thời gian chạy).
* **BR-04 (Tần suất Giọng nói Điều tốc - Anti-Spam Audio):**
  * Để tránh làm phiền người dùng, hệ thống giới hạn tối đa **1 thông báo nhắc nhở điều tốc mỗi 45 giây** (trừ các thông báo chuyển chặng bắt buộc).

---

## 4. YÊU CẦU PHI CHỨC NĂNG ĐẶC THÙ TRÊN iOS (NON-FUNCTIONAL REQUIREMENTS)

1. **Tiết kiệm Pin (Battery Optimization):** Thuật toán lấy mẫu GPS phải tối ưu mức tiêu hao pin dưới **$8\% - 10\%$/giờ** khi chạy nền tắt màn hình trên iPhone (sử dụng `distanceFilter: 5` mét của `expo-location` thay vì cập nhật liên tục khi đứng yên).
2. **Độ trễ Âm thanh (Audio Latency):** Thời gian từ lúc phát hiện sai lệch tốc độ đến khi giọng nói `expo-speech` phát ra không quá **$1.5\text{ giây}$**.
3. **Bảo mật Dữ liệu Sức khỏe (Apple App Store Compliance):** Tuân thủ nghiêm ngặt chính sách **Apple HealthKit Guidelines** (không được sử dụng dữ liệu từ HealthKit cho mục đích quảng cáo hoặc chia sẻ cho bên thứ ba nếu không có sự đồng ý rõ ràng; phải giải thích rõ mục đích sử dụng trong `NSHealthShareUsageDescription` và `NSLocationAlwaysAndWhenInUseUsageDescription` trong file `app.json`).