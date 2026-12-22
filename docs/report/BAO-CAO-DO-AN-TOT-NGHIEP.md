# BÁO CÁO ĐỒ ÁN TỐT NGHIỆP

## XÂY DỰNG ỨNG DỤNG TRỢ LÝ SỨC KHỎE CÁ NHÂN (HEALTH ASSISTANT) THEO KIẾN TRÚC FRONTEND – BACKEND

> **Nguồn dữ liệu của báo cáo:** toàn bộ nội dung được rút ra trực tiếp từ mã nguồn của dự án tại thời điểm thực hiện:
> - Ứng dụng khách (Frontend): `heathreact` – ứng dụng đa nền tảng viết bằng React Native/Expo.
> - Máy chủ (Backend): `HealthAssistantProject` – dịch vụ REST viết bằng Spring Boot.
> - Cơ sở dữ liệu: MySQL, mô tả bằng các entity JPA (`@Table`) và các script `db/init/*.sql`.
>
> Báo cáo chỉ mô tả những chức năng, luồng xử lý và API thực sự được ứng dụng khách sử dụng. Những phần đã có ở backend nhưng giao diện chưa nối tới được ghi nhận rõ là "chưa nối giao diện", không được trình bày như chức năng chính thức. Mọi tên lớp, endpoint và bảng dữ liệu nêu trong báo cáo đều tồn tại trong mã nguồn.

---

# PHẦN MỞ ĐẦU

## 1. Lý do chọn đề tài

Sức khỏe cá nhân là lĩnh vực người dùng thường phải tự quản lý một khối lượng thông tin rời rạc: hồ sơ bệnh lý, cân nặng, lịch tập luyện, bữa ăn hằng ngày, kết quả khám định kỳ. Các ứng dụng phổ biến thường chỉ giải quyết một mảnh nhỏ (chỉ đếm calo, chỉ ghi buổi tập, chỉ đặt lịch khám), trong khi người dùng cần một nơi duy nhất liên kết được các dữ liệu đó và đưa ra hướng dẫn an toàn, có kiểm soát chuyên môn.

Đề tài **Health Assistant** được chọn vì đáp ứng đúng nhu cầu đó: một ứng dụng đa nền tảng cho phép người dùng khai báo hồ sơ sức khỏe, quét tư thế, nhận lộ trình tập luyện và dinh dưỡng do AI đề xuất, thực hiện và theo dõi từng buổi tập/bữa ăn, và đặc biệt có **cơ chế chuyển lộ trình cho bác sĩ duyệt** khi phát hiện bệnh lý có rủi ro. Điều này biến bài toán từ "ứng dụng ghi chép sức khỏe" thành "hệ thống trợ lý có trách nhiệm chuyên môn", đòi hỏi kiến trúc phân quyền, quy trình duyệt và lưu vết chặt chẽ giữa backend và frontend.

## 2. Mục tiêu của đề tài

1. Xây dựng ứng dụng khách (FE) đa nền tảng (Android, iOS, Web) bằng React Native/Expo với đầy đủ các màn hình cho người dùng, bác sĩ và quản trị viên.
2. Xây dựng máy chủ (BE) bằng Spring Boot cung cấp REST API có xác thực JWT, phân quyền theo vai trò, xử lý nghiệp vụ và truy xuất dữ liệu MySQL.
3. Tích hợp AI (Gemini) có kiểm soát: AI chỉ đề xuất và đọc dữ liệu, các quyết định an toàn (đánh giá rủi ro bệnh lý, xác minh hoàn thành buổi tập, chống chỉ định bài tập) do backend quyết định.
4. Xây dựng quy trình bác sĩ duyệt lộ trình, hội thoại bổ sung thông tin và thông báo thời gian thực.
5. Tổ chức kho tri thức RAG (tài liệu y khoa đã duyệt) để AI trả lời có căn cứ.
6. Đánh giá hệ thống qua bộ kiểm thử tự động ở cả hai phía FE và BE.

## 3. Đối tượng và phạm vi nghiên cứu

**Đối tượng nghiên cứu:** quy trình xử lý nghiệp vụ trợ lý sức khỏe từ giao diện người dùng xuống máy chủ và cơ sở dữ liệu; kiến trúc giao tiếp FE – BE; các cơ chế an toàn khi ứng dụng AI trong lĩnh vực sức khỏe.

**Phạm vi:**
- Ứng dụng khách: toàn bộ màn hình đang được khai báo route trong `heathreact/app` và được triển khai trong `heathreact/src/features`.
- Máy chủ: các controller/service/repository thực sự được các màn hình đó gọi đến.
- Không đi sâu vào hạ tầng triển khai (Docker, CI/CD) ngoài phần mô tả môi trường chạy.

**Đối tượng sử dụng hệ thống:** người dùng cuối (`ROLE_USER`), bác sĩ (`ROLE_DOCTOR`), quản trị viên (`ROLE_ADMIN`).

## 4. Phương pháp thực hiện

1. **Khảo sát hướng tiếp cận từ FE:** lập danh sách route thực tế (`heathreact/app`, `heathreact/src/routes/index.ts`), xác định thao tác người dùng trên từng màn hình.
2. **Truy vết xuống BE:** với mỗi thao tác, xác định hàm service phía FE (`heathreact/src/api/services/*.ts`), lấy HTTP method và đường dẫn, đối chiếu với controller Spring (`@RequestMapping`, `@PostMapping`…), rồi lần theo service, repository và bảng dữ liệu.
3. **Đối chiếu chéo:** chỉ ghi nhận luồng khi cả ba tầng FE – BE – DB đều tồn tại trong mã nguồn.
4. **Đọc logic nghiệp vụ** trong service backend (kiểm tra quyền sở hữu, chuyển trạng thái, giới hạn, xử lý lỗi).
5. **Tổng hợp tài liệu kiểm thử có thật** của dự án (báo cáo trong `docs/testing`).

## 5. Kết cấu báo cáo

- **Phần mở đầu:** lý do, mục tiêu, đối tượng, phạm vi, phương pháp.
- **Chương 1 – Tổng quan đề tài:** bài toán, mục tiêu hệ thống, đối tượng sử dụng, phạm vi chức năng, công nghệ.
- **Chương 2 – Cơ sở lý thuyết và công nghệ:** các công nghệ FE, BE, CSDL, kiến trúc, giao thức FE–BE.
- **Chương 3 – Phân tích và thiết kế hệ thống:** yêu cầu chức năng/phi chức năng, tác nhân, Use Case, Activity, kiến trúc, ERD, thiết kế giao tiếp.
- **Chương 4 – Xây dựng và triển khai hệ thống:** phân tích chi tiết từng module theo luồng FE → BE → DB.
- **Chương 5 – Kiểm thử và đánh giá.**
- **Chương 6 – Kết luận và hướng phát triển.**
- **Tài liệu tham khảo.**

---

# CHƯƠNG 1. TỔNG QUAN ĐỀ TÀI

## 1.1. Giới thiệu bài toán

Người dùng có nhu cầu cải thiện sức khỏe (giảm cân, tăng cơ, duy trì cân nặng, phục hồi sau đau mỏi) nhưng gặp ba khó khăn: (1) không biết nên tập gì, ăn gì phù hợp với tình trạng của mình; (2) không duy trì được kế hoạch vì thiếu phản hồi và điều chỉnh; (3) có bệnh lý nền nhưng không có kênh kết nối với chuyên gia một cách nhanh chóng.

Hệ thống Health Assistant giải quyết bằng một luồng khép kín:

1. Người dùng tạo hồ sơ sức khỏe (chỉ số cơ thể, bệnh lý, dị ứng, mục tiêu, lịch rảnh).
2. Ứng dụng quét tư thế (từ chỉ số khớp hoặc ảnh chụp bằng AI thị giác).
3. AI đề xuất **3 phương án lộ trình**; nếu hồ sơ có bệnh lý rủi ro, phương án được **gửi bác sĩ duyệt** trước khi dùng.
4. Người dùng chọn phương án, nhận lịch chi tiết từng ngày (buổi tập + bữa ăn), kích hoạt.
5. Mỗi buổi tập/bữa ăn được theo dõi: bắt đầu, hoàn thành, bỏ qua, gửi ảnh bằng chứng cho AI xác minh, ghi nhận GPS/bước chân.
6. Lộ trình dinh dưỡng song song với baseline/endline cân nặng và đánh giá cuối kỳ bằng AI.
7. Cuối lộ trình, hệ thống đánh giá kết quả; bác sĩ và quản trị viên có cổng riêng để duyệt và quản lý kho tri thức.

## 1.2. Mục tiêu xây dựng hệ thống

| Mục tiêu | Biểu hiện trong hệ thống |
|---|---|
| Cá nhân hóa hướng dẫn | Hồ sơ sức khỏe + bệnh lý + tư thế được đưa vào prompt AI; lộ trình và dinh dưỡng sinh theo hồ sơ |
| An toàn y tế | Định tuyến rủi ro bệnh lý (`AUTO_ROADMAP` / `DOCTOR_REVIEW_REQUIRED` / `URGENT_MEDICAL_ATTENTION`), chống chỉ định bài tập, bác sĩ duyệt |
| Theo dõi tiến độ | Lịch buổi tập theo khung giờ, check-in, cân nặng, đánh giá cuối kỳ |
| Giao tiếp thời gian thực | WebSocket thông báo và hội thoại bác sĩ – người dùng |
| Quản trị nội dung | Kho tri thức RAG, danh mục bệnh, thư viện bài tập, bộ môn thể thao |

## 1.3. Đối tượng sử dụng

| Tác nhân | Vai trò backend | Phạm vi sử dụng |
|---|---|---|
| Người dùng | `ROLE_USER` | Toàn bộ khu vực `(user)`: hồ sơ, lộ trình, dinh dưỡng, tập luyện, chat, thông báo |
| Bác sĩ | `ROLE_DOCTOR` | Cổng `doctor`: dashboard, duyệt yêu cầu lộ trình, sửa lịch, hội thoại, chính sách bệnh, kho tri thức |
| Quản trị viên | `ROLE_ADMIN` | Cổng `admin`: người dùng, danh mục bệnh, thư viện bài tập, bộ môn, kho tri thức |

## 1.4. Phạm vi và chức năng của hệ thống

Các nhóm chức năng chính (được triển khai chi tiết ở Chương 4):

| Nhóm | Chức năng chính |
|---|---|
| Xác thực | Đăng nhập; đăng ký bằng OTP email; quên/đặt lại mật khẩu bằng OTP; khôi phục phiên; đăng xuất khi 401 |
| Hồ sơ | Tạo/cập nhật hồ sơ sức khỏe, đồng ý dùng dữ liệu, ảnh đại diện, lịch rảnh hằng tuần, mục tiêu sức khỏe, check-in và cân nặng |
| Tư thế | Đánh giá từ chỉ số khớp (landmark), đánh giá từ ảnh bằng AI thị giác |
| Lộ trình tập luyện | Wizard tạo lộ trình, xem trước 3 phương án, sinh lịch từng ngày, định tuyến bác sĩ, kích hoạt, xem lịch, thực hiện buổi tập, xác minh ảnh, theo dõi GPS, đánh giá cuối kỳ |
| Dinh dưỡng | Hồ sơ dinh dưỡng, lộ trình dinh dưỡng AI (xem trước → nháp → kích hoạt), lịch/ngày/bữa ăn, hỏi AI, baseline/endline, đánh giá |
| Tập luyện Gym | Tự tập hoặc theo khung lộ trình, hướng dẫn form từ RAG, phân tích ảnh do AI, lịch sử buổi tập |
| Trợ lý AI | Chat Coach, lịch sử hội thoại, đề xuất đổi lịch, trợ lý cá nhân với tài liệu riêng |
| Thông báo | Chuông thông báo REST + WebSocket |
| Bác sĩ | Dashboard, hàng chờ duyệt, quyết định, chat, chính sách bệnh, heartbeat online |
| Quản trị | Người dùng, bệnh, bài tập, bộ môn, tài liệu tri thức |
| Tiến độ | Tổng hợp số liệu, hồ sơ cá nhân |

## 1.5. Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| Ứng dụng khách | React Native 0.88.1, React 19.3.0, Expo SDK 58, expo-router 58, TypeScript 6, Zustand 5, TanStack React Query 5, Zod 4, react-hook-form, NativeWind/TailwindCSS 3, react-native-svg |
| Máy chủ | Java 17, Spring Boot 3.2.3 (Web, Security, Data JPA, Validation, Mail, WebSocket, WebFlux), MyBatis 3, Lombok, Swagger/OpenAPI (springdoc 2.3.0) |
| Cơ sở dữ liệu | MySQL (driver `mysql-connector-j`), JPA/Hibernate với `ddl-auto: update` |
| Bảo mật | Spring Security + JWT (jjwt 0.11.5), BCrypt cho mật khẩu và OTP |
| Trí tuệ nhân tạo | Google Gemini qua REST (module `ai/service/GeminiClient.java`), embedding cho RAG (`text-embedding-004`) |
| Lưu trữ media | Cloudinary (ảnh đại diện, ảnh bằng chứng) |
| Đọc tài liệu | Apache Tika 3.2.3 (PDF, DOCX, TXT, Markdown…) |
| Kiểm thử | Jest 30 + jest-expo + React Native Testing Library (FE); JUnit 5 + Spring Boot Test (BE) |

## 1.6. Bố cục mã nguồn dự án

Dự án gồm hai kho mã độc lập đặt cạnh nhau trong cùng thư mục làm việc:

```text
Do An Heath React/
├── heathreact/                     # Ứng dụng khách (Frontend)
│   ├── app/                        # Route expo-router (file-based routing)
│   │   ├── (user)/                 # Khu vực người dùng, có layout bảo vệ vai trò
│   │   ├── doctor/                # Cổng bác sĩ
│   │   ├── admin/                 # Cổng quản trị
│   │   └── _layout.tsx, login.tsx, signup.tsx, ...
│   └── src/
│       ├── api/                   # client.ts (fetch wrapper) + services/ (gọi API theo module)
│       ├── features/              # Màn hình và thành phần theo chức năng (Health, Home, Doctor, Admin...)
│       ├── components/            # Thành phần dùng chung (UI kit)
│       ├── stores/                # Zustand store (user, doctorTab, reviewChat)
│       ├── routes/                # Bảng route tập trung + appRouter
│       ├── hooks/, utils/, lib/    # Hook, tiện ích, cấu hình
│       └── theme/                 # Màu sắc, typography, khoảng cách
└── HealthAssistantProject/         # Máy chủ (Backend, Spring Boot, Gradle)
    ├── src/main/java/health_assistant/
    │   ├── config/                # Security, response (DefaultRes), exception, websocket, ai
    │   ├── module/                # Chia theo miền nghiệp vụ
    │   │   ├── users/             # Tài khoản, xác thực, hồ sơ
    │   │   ├── coach/             # Lộ trình tập luyện, lịch, chat coach
    │   │   ├── nutrition/         # Dinh dưỡng, lộ trình dinh dưỡng
    │   │   ├── workout/           # Buổi tập gym, phiên hoạt động GPS
    │   │   ├── posture/           # Đánh giá tư thế
    │   │   ├── doctor/            # Cổng bác sĩ, đánh giá rủi ro bệnh
    │   │   ├── knowledge/         # Kho tri thức RAG
    │   │   ├── ai/                # Gemini client, RAG
    │   │   ├── notification/      # Thông báo
    │   │   ├── personalassistant/ # Trợ lý cá nhân
    │   │   └── dailyplan/          # Kế hoạch ngày
    │   └── utils/                 # SecurityUtils, ClientUtils
    ├── src/main/resources/        # application.yml, mapper XML, db/init/*.sql
    └── src/test/                  # Kiểm thử backend
```

Cách chia theo miền nghiệp vụ (`module/<domain>/{controller,service,repository,entity,dto}`) ở backend cho phép mỗi module có vòng đời dữ liệu độc lập, trong khi FE nhóm theo `features/<Tên>/pages|components` bám theo màn hình người dùng.

---

# CHƯƠNG 2. CƠ SỞ LÝ THUYẾT VÀ CÔNG NGHỆ

## 2.1. Kiến trúc tổng thể ứng dụng

Hệ thống theo mô hình **ứng dụng khách – máy chủ phân tầng** (client – server, layered), tách biệt hoàn toàn giao diện và nghiệp vụ:

- **Tầng trình bày (FE):** ứng dụng React Native/Expo hiển thị màn hình, thu thập thao tác, kiểm tra dữ liệu bằng Zod, quản lý trạng thái bằng Zustand và bộ nhớ đệm truy vấn bằng TanStack Query.
- **Tầng giao tiếp:** REST API trên giao thức HTTPS, dữ liệu JSON, xác thực bằng token JWT đặt trong header `Authorization: Bearer`. Kèm kênh WebSocket cho thông báo và hội thoại thời gian thực.
- **Tầng nghiệp vụ (BE):** Spring Boot chia theo module; mỗi yêu cầu đi qua Controller → Service → Repository.
- **Tầng dữ liệu:** MySQL truy cập qua Spring Data JPA (Hibernate) và MyBatis cho một số truy vấn tùy biến.
- **Dịch vụ ngoài:** Gemini API (AI sinh nội dung, thị giác, embedding), Cloudinary (lưu ảnh), SMTP (gửi OTP).

```mermaid
flowchart TB
    subgraph Client["Ứng dụng khách (heathreact)"]
        UI["Màn hình<br/>(expo-router, features)"]
        ST["Trạng thái<br/>(Zustand, React Query)"]
        API["apiClient<br/>(fetch + JWT + timeout)"]
        UI --> ST --> API
    end
    subgraph Server["Máy chủ (HealthAssistantProject)"]
        SEC["Spring Security<br/>(JWT filter, phân quyền)"]
        CTRL["Controller<br/>(/api/v1/...)"]
        SVC["Service<br/>(nghiệp vụ)"]
        REPO["Repository<br/>(JPA, MyBatis)"]
        SEC --> CTRL --> SVC --> REPO
    end
    DB[("MySQL")]
    AI["Gemini API"]
    CLD["Cloudinary"]
    MAIL["SMTP (OTP)"]
    API -- "HTTPS JSON<br/>Bearer token" --> SEC
    WS["WebSocket /ws/notifications"] -.-> Client
    REPO --> DB
    SVC --> AI
    SVC --> CLD
    SVC --> MAIL
```

## 2.2. Công nghệ phía ứng dụng khách (Frontend)

### 2.2.1. React Native và Expo

React Native cho phép viết giao diện di động bằng JavaScript/TypeScript với các thành phần native (`View`, `Text`, `Pressable`, `ScrollView`…). Expo SDK 58 đóng gói sẵn cấu hình build, module native và công cụ phát triển. Ứng dụng có thể chạy trên Android, iOS và Web (qua `react-dom` 19.3.0 + `react-native-web` 0.21.2).

Các module Expo được dùng trong dự án:

| Module | Vai trò trong dự án |
|---|---|
| `expo-router` | Điều hướng theo cấu trúc file trong `app/` |
| `expo-secure-store` | Lưu token JWT an toàn trên thiết bị |
| `expo-camera` | Chụp ảnh tư thế, ảnh bằng chứng buổi tập, ảnh bữa ăn |
| `expo-location`, `expo-sensors` (Pedometer) | Theo dõi GPS và số bước chân khi chạy/đi bộ |
| `expo-speech` | Đọc chính tả thông tin khi chạy bộ (TTS) |
| `expo-notifications` | Thông báo đẩy cục bộ |
| `expo-haptics` | Phản hồi rung khi thao tác |
| `expo-image-picker`, `expo-file-system` | Chọn và xử lý tệp ảnh |

### 2.2.2. expo-router – điều hướng theo cấu trúc thư mục

Mỗi tệp trong `app/` là một route. Các nhóm `(user)`, `doctor`, `admin` là **nhóm route có layout riêng**, cho phép áp dụng chặn quyền tại `_layout.tsx`:

- `app/(user)/_layout.tsx`: nếu chưa đăng nhập chuyển về `/login`; nếu vai trò là `ROLE_ADMIN` chuyển sang `/admin`; `ROLE_DOCTOR` chuyển sang `/doctor`.
- `app/doctor/...` và `app/admin/...`: layout tương ứng bảo vệ cổng theo vai trò.

Toàn bộ tên route tập trung trong `heathreact/src/routes/index.ts` (kiểu `AppRoute`) và hàm điều hướng `appRouter.ts`, tránh việc gõ sai chuỗi đường dẫn rải rác.

### 2.2.3. TypeScript 6

Toàn bộ mã nguồn FE được viết bằng TypeScript ở chế độ kiểm tra kiểu nghiêm ngặt. Kiểu dữ liệu của API được khai báo trong `heathreact/src/api/types.ts` (ví dụ `Profile`, `RoadmapResponse`, `PlanSlot`, `NutritionRoadmapDay`, `DoctorReviewRequest`), giúp phát hiện sai lệch dữ liệu ngay khi biên dịch.

### 2.2.4. Zustand – quản lý trạng thái toàn cục

Zustand là thư viện store tối giản dựa trên hook. Dự án dùng ba store:

- `src/stores/user.ts`: trạng thái phiên đăng nhập (`token`, `username`, `role`, `initialized`, `profileComplete`), hàm `init` khôi phục phiên từ bộ nhớ thiết bị khi mở ứng dụng, `completeLogin`, `logout`, và gắn handler xử lý 401.
- `src/stores/doctorTab.ts`: tab đang chọn ở cổng bác sĩ.
- `src/stores/reviewChat.ts`: trạng thái hội thoại duyệt lộ trình.

### 2.2.5. TanStack React Query – bộ nhớ đệm dữ liệu máy chủ

React Query quản lý vòng đời truy vấn (loading, error, refetch, cache theo `queryKey`, invalidate sau thao tác ghi). Các màn hình dùng `useQuery` để đọc dữ liệu và `useMutation` để gửi thay đổi; khi mutation thành công, query liên quan được `invalidateQueries` để giao diện cập nhật.

### 2.2.6. Zod + react-hook-form – kiểm tra dữ liệu nhập

Schema Zod định nghĩa điều kiện hợp lệ của form (bắt buộc, độ dài, định dạng email/mật khẩu), kết hợp `react-hook-form` để hiển thị lỗi ngay tại trường nhập, giảm số yêu cầu không hợp lệ gửi lên máy chủ.

### 2.2.7. NativeWind/TailwindCSS

NativeWind đưa cú pháp lớp tiện ích của Tailwind vào React Native, giúp giao diện thống nhất thông qua `tailwind.config.js` và bộ màu trong `src/theme`.

### 2.2.8. Lớp giao tiếp `apiClient`

Trái tim giao tiếp FE–BE là `heathreact/src/api/client.ts`. Đặc điểm:

- Địa chỉ gốc lấy từ biến môi trường `EXPO_PUBLIC_API_BASE_URL`; mọi đường dẫn có tiền tố `/api/v1`.
- Token JWT được đặt trong header `Authorization: Bearer <token>` qua `apiClient.setToken`.
- **Timeout hai mức:** 10 giây mặc định cho API thường; 240 giây khi yêu cầu đánh dấu `ai: true` vì các tác vụ Gemini (sinh lộ trình, phân tích ảnh) có thể mất 1–2 phút.
- **Hủy yêu cầu đang chạy:** mỗi yêu cầu có thể truyền `abortKey`; gọi `apiClient.abort(key)` để hủy (ví dụ khi người dùng bấm "Hủy" lúc AI đang sinh lịch).
- **Phân tích envelope:** phản hồi có dạng `{statusCode, responseCode, responseMessage, data}`; client trả về `data` khi thành công, ném lỗi có thông điệp khi thất bại.
- **Xử lý 401:** khi máy chủ trả 401, handler đăng ký từ store user được gọi → phiên bị xóa và chuyển về màn đăng nhập.

## 2.3. Công nghệ phía máy chủ (Backend)

### 2.3.1. Spring Boot 3.2.3 và Java 17

Spring Boot cung cấp container IoC, cấu hình tự động và các starter. Dự án dùng Java 17 (record, switch expression, pattern matching). Các starter chính (theo `build.gradle`): `spring-boot-starter-web`, `-security`, `-data-jpa`, `-validation`, `-mail`, `-websocket`, `-webflux` (dùng `WebClient` gọi Gemini), `springdoc-openapi-starter-webmvc-ui` 2.3.0, `mysql-connector-j`, `mybatis-spring-boot-starter` 3.0.3, `tika-core`/`tika-parsers-standard-package` 3.2.3, `cloudinary-http5` 2.5.0, `jjwt-api/impl/jackson` 0.11.5.

### 2.3.2. Spring MVC và mô hình Controller – Service – Repository

- **Controller** (`@RestController`) nhận HTTP, kiểm tra tham số bằng `@Valid`, lấy danh tính người dùng từ `SecurityUtils.getCurrentUserId()`, gọi service và bọc kết quả vào `DefaultRes`.
- **Service** chứa toàn bộ quy tắc nghiệp vụ, giao dịch (`@Transactional`), kiểm tra quyền sở hữu dữ liệu và gọi AI/storage.
- **Repository** kế thừa `JpaRepository` hoặc là mapper MyBatis truy vấn bảng người dùng.

### 2.3.3. Spring Security + JWT

- Cấu hình tại `config/app/SecurityConfig.java`: phiên **stateless** (`SessionCreationPolicy.STATELESS`), tắt CSRF, cấu hình CORS, whitelist các endpoint công khai (đăng nhập, đăng ký, OTP, quên/đặt lại mật khẩu, Swagger, `/ws/**`), phân quyền theo tiền tố đường dẫn (`/api/v1/doctor/**` chỉ `ROLE_DOCTOR`, `/api/v1/admin/users/**` và `/api/v1/admin/sports/**` chỉ `ROLE_ADMIN`, `/api/v1/admin/knowledge/**`, `/api/v1/admin/exercises/**`, `/api/v1/admin/diseases/**` cho `ROLE_ADMIN` và `ROLE_DOCTOR`, còn `/api/v1/**` chung cho cả ba vai trò).
- Bộ lọc JWT đọc token từ header, xác minh chữ ký và hạn dùng (jjwt), nạp quyền của người dùng vào `SecurityContext`. Token có claim `auth_version` để vô hiệu hóa token cũ khi người dùng đổi mật khẩu hoặc quyền.
- Mật khẩu và OTP được băm bằng `BCryptPasswordEncoder`.

### 2.3.4. Spring Data JPA + Hibernate + MyBatis

- Các entity JPA (`@Entity`, `@Table(name=...)`) ánh xạ bảng MySQL; Hibernate cấu hình `ddl-auto: update` nên schema được đồng bộ theo entity khi chạy.
- MyBatis dùng cho truy vấn người dùng trong `UserMapper.xml` (join, đếm thống kê, lọc theo vai trò/trạng thái cho màn quản trị) – phù hợp khi cần SQL tùy biến thay vì derived query của JPA.

### 2.3.5. Xử lý lỗi tập trung

`GlobalExceptionHandler` (`@RestControllerAdvice`) chuyển các exception thành envelope thống nhất:

| Exception | Mã HTTP | Ý nghĩa |
|---|---|---|
| `MethodArgumentNotValidException` | 400 | Dữ liệu không hợp lệ, trả map `field → message` |
| `AccessDeniedException` | 403 | Không đủ quyền truy cập chức năng |
| `CoachChatRateLimitException`, `OtpRateLimitException` | 429 | Gửi quá nhiều yêu cầu |
| `OtpEmailDeliveryException` | 503 | Không gửi được email OTP |
| `GeminiException` | 503 / 502 | Lỗi AI, mã lỗi riêng (`AI-ERR-QUOTA`, `AI-ERR-TIMEOUT`…) |
| `WaitForDoctorException` | (riêng) | Lộ trình phải chờ bác sĩ duyệt trước khi kích hoạt |

Phản hồi thành công dùng `DefaultRes<T>` gồm `statusCode`, `responseCode`, `responseMessage`, `data` và các hằng số thông điệp trong `ResponseMessage`.

### 2.3.6. WebSocket thời gian thực

`/ws/notifications` dùng `NotificationSocketHandler` (`extends TextWebSocketHandler`) của Spring WebSocket; bắt tay (handshake) xác thực JWT truyền qua query parameter. Máy chủ đẩy sự kiện (yêu cầu bác sĩ mới, tin nhắn mới, trạng thái duyệt) tới đúng phiên của người dùng/bác sĩ.

## 2.4. Cơ sở dữ liệu MySQL

Dữ liệu quan hệ (người dùng, hồ sơ, lộ trình, buổi tập, bữa ăn, tài liệu) được lưu trên MySQL 8. Truy vấn đi qua JPA/Hibernate hoặc MyBatis. Các trường dạng vector cho RAG được lưu ở dạng văn bản/JSON và so khớp cosine ở tầng ứng dụng (xem 2.6).

## 2.5. Tích hợp trí tuệ nhân tạo Gemini

`GeminiClient` (`module/ai/service`) là cổng duy nhất gọi Google Gemini qua `WebClient`:

- **Sinh văn bản có cấu trúc:** yêu cầu trả về JSON theo schema định trước (ví dụ danh sách bài tập, bữa ăn), sau đó backend parse và kiểm tra hợp lệ trước khi dùng.
- **Thị giác:** gửi ảnh (base64, multipart) kèm prompt để đánh giá tư thế, tư thế tập gym, bữa ăn.
- **Embedding:** sinh vector cho đoạn tài liệu tri thức phục vụ tìm kiếm ngữ nghĩa.
- **Kiểm soát lỗi:** phân loại lỗi (`CONFIGURATION`, `AUTHENTICATION`, `QUOTA`, `TIMEOUT`, `NETWORK`, `INVALID_RESPONSE`, `SERVER`), có timeout và được `GlobalExceptionHandler` chuyển thành phản hồi lỗi thân thiện.

Nguyên tắc thiết kế: AI **không** được giao quyết định an toàn cuối cùng. Việc đánh giá rủi ro bệnh lý, chống chỉ định bài tập và xác minh hoàn thành buổi tập đều nằm ở logic backend.

## 2.6. RAG – Sinh có tăng cường truy xuất

RAG (Retrieval-Augmented Generation) cho phép mô hình trả lời dựa trên tài liệu đã duyệt thay vì trí nhớ huấn luyện:

1. **Nạp tài liệu:** quản trị viên/bác sĩ tải PDF/DOCX/TXT/MD; Apache Tika trích văn bản.
2. **Chia đoạn (chunking):** tách theo ngữ nghĩa khoảng 1200 ký tự, chồng lấn 150 ký tự.
3. **Nhúng vector:** mỗi đoạn được Gemini sinh embedding và lưu kèm metadata (module, bệnh lý, bộ môn).
4. **Truy xuất:** khi người dùng tạo lộ trình hoặc hỏi, câu hỏi được nhúng vector và so khớp cosine với các đoạn trong kho tương ứng để lấy các đoạn liên quan nhất.
5. **Sinh câu trả lời:** các đoạn lấy ra được chèn vào prompt, kèm yêu cầu trích nguồn.

Kho tri thức được tổ chức theo module (mỗi module một kho riêng: dinh dưỡng, tập luyện, bệnh lý…) và có trạng thái duyệt (`PENDING` → `APPROVED`/`REJECTED`), do đó AI chỉ dùng tài liệu đã được phê duyệt.

## 2.7. Môi trường phát triển và các lệnh chạy

- **FE:** `npm install`, sau đó `npx expo start` (hoặc `npm run android|ios|web`); kiểm thử `npm test`; kiểm tra kiểu `npx tsc --noEmit`; lint `npm run lint`.
- **BE:** `./gradlew bootRun` (hoặc `gradlew.bat bootRun` trên Windows); kiểm thử `./gradlew test`.
- Cấu hình FE qua `.env` (`EXPO_PUBLIC_API_BASE_URL`); cấu hình BE qua `application.yml`/biến môi trường (kết nối MySQL, JWT secret, Gemini, Cloudinary, SMTP).

---

# CHƯƠNG 3. PHÂN TÍCH VÀ THIẾT KẾ HỆ THỐNG

## 3.1. Yêu cầu chức năng

Yêu cầu chức năng được tổ chức theo tác nhân và theo nhóm màn hình thực tế của ứng dụng khách.

### 3.1.1. Người dùng (`ROLE_USER`)

| Mã | Chức năng | Màn hình / điểm vào |
|---|---|---|
| F-U-01 | Đăng nhập bằng tên đăng nhập và mật khẩu | `login.tsx` |
| F-U-02 | Đăng ký tài khoản bằng OTP gửi email | `signup.tsx` |
| F-U-03 | Quên và đặt lại mật khẩu bằng OTP | Màn hình khôi phục mật khẩu |
| F-U-04 | Khôi phục phiên đăng nhập khi mở lại ứng dụng | `src/stores/user.ts` (`init`) |
| F-U-05 | Tạo/cập nhật hồ sơ sức khỏe, đồng ý dữ liệu, ảnh đại diện | `Profile`, `HealthRecord`, `Onboarding` |
| F-U-06 | Quản lý lịch rảnh, mục tiêu, thói quen, thiết bị | `PersonalSettings` |
| F-U-07 | Quét tư thế từ landmark hoặc từ ảnh | `PostureStep`, `Scan` |
| F-U-08 | Tạo lộ trình tập luyện AI (wizard nhiều bước) | `RoadmapWizardModal` |
| F-U-09 | Xem, kích hoạt, lịch sử lộ trình | `Roadmap`, `RoadmapDetail` |
| F-U-10 | Xem lịch hôm nay, lịch theo ngày/khung giờ, tiến độ | `RoadmapToday`, `RoadmapDayDetail`, `RoadmapMonthCalendar` |
| F-U-11 | Bắt đầu/hoàn thành/tự xác nhận/bỏ qua/hủy buổi tập | `RoadmapToday`, `SlotActionList` |
| F-U-12 | Gửi ảnh bằng chứng cho AI xác minh buổi tập | `RunEvidencePanel`, `running-evidence` |
| F-U-13 | Theo dõi hoạt động GPS (chạy/đi bộ) | `RunningCardio`, `ActivityTrackerModal`, `runningTracker` |
| F-U-14 | Tập gym tự do hoặc theo khung lộ trình | `GymFreestyle`, `workout-session`, `ActiveWorkout` |
| F-U-15 | Xem hướng dẫn form bài tập (RAG) và phân tích ảnh tư thế tập | `GymCoachModal`, `WorkoutAiChatModal` |
| F-U-16 | Quản lý hồ sơ dinh dưỡng | `NutritionProfile` |
| F-U-17 | Tạo và quản lý lộ trình dinh dưỡng AI | `NutritionCreate`, `NutritionRoadmaps` |
| F-U-18 | Xem ngày ăn, chọn món, hoàn thành/bỏ qua bữa, bỏ qua ngày, hỏi AI | `NutritionDay`, `NutritionRoadmaps`, `NutritionCalendar`, `NutritionAiChatModal` |
| F-U-19 | Nhập baseline/endline (cân nặng + ảnh) và xem đánh giá | `NutritionRoadmaps`, `NutritionEvaluation` |
| F-U-20 | Trò chuyện với Coach AI và trợ lý cá nhân | `Coach`, `Assistant` |
| F-U-21 | Nhận và đánh dấu đã đọc thông báo | `NotificationBell` |
| F-U-22 | Trả lời yêu cầu bổ sung thông tin của bác sĩ | `DoctorRequestStatusCard`, `DoctorChatThread` |
| F-U-23 | Xem tiến độ tổng hợp và hồ sơ cá nhân | `Progress`, `Profile` |
| F-U-24 | Đăng xuất | `Profile` |

### 3.1.2. Bác sĩ (`ROLE_DOCTOR`)

| Mã | Chức năng |
|---|---|
| F-D-01 | Xem dashboard (số yêu cầu chờ, đang xử lý, đã xong, trạng thái online) |
| F-D-02 | Nhận/bắt đầu xử lý yêu cầu duyệt lộ trình |
| F-D-03 | Xem chi tiết yêu cầu: hồ sơ, bệnh lý, 3 phương án, lịch từng ngày |
| F-D-04 | Đưa quyết định: phê duyệt / từ chối / yêu cầu bổ sung / yêu cầu chỉnh sửa |
| F-D-05 | Trao đổi tin nhắn với người dùng trong yêu cầu |
| F-D-06 | Chỉnh sửa tay lịch tập/món ăn hoặc nhờ AI điều chỉnh |
| F-D-07 | Xem/cập nhật chính sách bệnh và lịch sử thay đổi |
| F-D-08 | Quản lý kho tri thức (tải lên, duyệt, gắn bệnh/bộ môn, xóa) |
| F-D-09 | Gửi heartbeat để nhận yêu cầu đang chờ phân công |

### 3.1.3. Quản trị viên (`ROLE_ADMIN`)

| Mã | Chức năng |
|---|---|
| F-A-01 | Xem dashboard tổng hợp hệ thống |
| F-A-02 | Tìm/lọc người dùng theo từ khóa, vai trò, trạng thái |
| F-A-03 | Khóa/mở khóa tài khoản, đổi vai trò |
| F-A-04 | Quản lý danh mục bệnh |
| F-A-05 | Quản lý thư viện bài tập |
| F-A-06 | Quản lý danh mục bộ môn thể thao |
| F-A-07 | Quản lý kho tri thức RAG |

## 3.2. Yêu cầu phi chức năng

| Mã | Yêu cầu | Cách đáp ứng trong hệ thống |
|---|---|---|
| NF-01 | Bảo mật | JWT stateless, BCrypt, phân quyền theo vai trò ở cả FE (layout guard) và BE (`SecurityConfig`), kiểm tra quyền sở hữu dữ liệu ở service |
| NF-02 | Toàn vẹn dữ liệu | Khóa ngoại logic `user_id` ở mọi bảng dữ liệu người dùng, `@Version` chống ghi đè đồng thời, `@Transactional` cho thao tác đa bảng |
| NF-03 | Hiệu năng | Phân trang/bộ lọc ở server, index trên cột truy vấn thường dùng (`user_id,created_at`…), React Query cache ở FE |
| NF-04 | Khả dụng khi AI chậm | Timeout 240 s cho tác vụ AI, nút hủy yêu cầu, thông báo lỗi thân thiện |
| NF-05 | Đa nền tảng | React Native/Expo chạy Android, iOS, Web |
| NF-06 | Khả năng bảo trì | Chia module theo miền nghiệp vụ, TypeScript strict, DTO cho mọi phản hồi |
| NF-07 | An toàn y tế | Chống chỉ định bài tập, định tuyến rủi ro bệnh, bắt buộc bác sĩ duyệt với trường hợp rủi ro |
| NF-08 | Khả năng kiểm thử | Jest + React Native Testing Library cho FE, JUnit cho BE |
| NF-09 | Riêng tư | Ảnh baseline/endline chỉ chủ sở hữu tải được qua endpoint có xác thực, header `Cache-Control: private, no-store` |
| NF-10 | Ngôn ngữ giao diện | Toàn bộ giao diện và thông điệp lỗi bằng tiếng Việt |

## 3.3. Tác nhân (Actor)

```mermaid
flowchart LR
    U["Người dùng<br/>ROLE_USER"]
    D["Bác sĩ<br/>ROLE_DOCTOR"]
    A["Quản trị viên<br/>ROLE_ADMIN"]
    G["Gemini API<br/>(hệ thống ngoài)"]
    C["Cloudinary<br/>(hệ thống ngoài)"]
    M["SMTP<br/>(hệ thống ngoài)"]
    S(("Hệ thống<br/>Health Assistant"))
    U --> S
    D --> S
    A --> S
    S --> G
    S --> C
    S --> M
```

## 3.4. Biểu đồ Use Case tổng quát

```mermaid
flowchart LR
    U["Người dùng"] --> UC1["Xác thực<br/>đăng nhập/đăng ký/OTP"]
    U --> UC2["Quản lý hồ sơ sức khỏe"]
    U --> UC3["Quét tư thế"]
    U --> UC4["Tạo & kích hoạt lộ trình tập luyện"]
    U --> UC5["Thực hiện buổi tập<br/>(xác minh ảnh, GPS)"]
    U --> UC6["Lộ trình dinh dưỡng"]
    U --> UC7["Tập Gym & hướng dẫn RAG"]
    U --> UC8["Chat Coach / Trợ lý cá nhân"]
    U --> UC9["Xem thông báo"]
    U --> UC10["Trả lời yêu cầu bác sĩ"]

    D["Bác sĩ"] --> UC11["Duyệt yêu cầu lộ trình"]
    D --> UC12["Chat với người dùng"]
    D --> UC13["Quản lý chính sách bệnh"]
    D --> UC14["Quản lý kho tri thức"]

    A["Quản trị viên"] --> UC15["Quản lý người dùng"]
    A --> UC16["Quản lý bài tập / bộ môn"]
    A --> UC17["Xem dashboard hệ thống"]

    UC4 -.->|"include khi bệnh lý rủi ro"| UC11
    UC11 -.->|"có thể yêu cầu"| UC12
    UC5 -.->|"include"| UC18["AI xác minh bằng chứng"]
    UC6 -.->|"extend"| UC19["Đánh giá cuối kỳ AI"]
    UC7 -.->|"include"| UC20["Truy xuất RAG"]
```

## 3.5. Đặc tả Use Case tiêu biểu

### UC-04: Tạo và kích hoạt lộ trình tập luyện

| Mục | Nội dung |
|---|---|
| Tác nhân | Người dùng, (tham gia) Bác sĩ, Gemini API |
| Mục đích | Sinh lộ trình tập luyện cá nhân hóa và kích hoạt lịch thực hiện |
| Tiền điều kiện | Đã đăng nhập và có hồ sơ sức khỏe |
| Luồng chính | (1) Mở wizard, đặt tên lộ trình. (2) Quét tư thế (hoặc bỏ qua). (3) Chọn số tuần và các ngày tập. (4) Tùy chọn chế độ dinh dưỡng. (5) Tạo khung giờ tập cho từng ngày. (6) Nhập mục tiêu. (7) AI sinh 3 phương án. (8) Xem chi tiết phương án, đồng ý điều khoản. (9) AI sinh lịch chi tiết từng ngày. (10) Xác nhận lịch. |
| Luồng rẽ nhánh | Nếu hồ sơ có bệnh lý cần bác sĩ → hệ thống tạo yêu cầu duyệt và thông báo chờ duyệt thay vì kích hoạt. Nếu bệnh lý nghiêm trọng → cảnh báo cần đi khám, không cho tạo lộ trình. |
| Hậu điều kiện | Lộ trình `ACTIVE` (hoặc yêu cầu `PENDING` chờ bác sĩ), lịch buổi tập được lưu, lộ trình trước đó chuyển `PAUSED` nếu có. |
| Ngoại lệ | AI lỗi/timeout → thông báo và cho phép thử lại; người dùng hủy giữa chừng → xóa bản xem trước tạm. |

### UC-05: Thực hiện buổi tập trong lộ trình

| Mục | Nội dung |
|---|---|
| Tác nhân | Người dùng, AI xác minh |
| Tiền điều kiện | Có lộ trình `ACTIVE`, buổi tập đang `UPCOMING` trong khung giờ |
| Luồng chính | (1) Mở buổi tập hôm nay. (2) Bấm bắt đầu → buổi chuyển `IN_PROGRESS`. (3) Tập, có thể chạy/đi bộ theo GPS. (4) Gửi ảnh bằng chứng (hoặc tự xác nhận với bài không cần ảnh). (5) AI đánh giá ảnh, backend chuyển `COMPLETED`. |
| Luồng rẽ nhánh | Bài chạy bộ/đi bộ bắt buộc có bằng chứng AI, không cho tự xác nhận. Bỏ qua quá 2 lần/ngày → lộ trình cần tạo lại (`REBUILD_REQUIRED`). |
| Hậu điều kiện | Buổi tập `COMPLETED`/`SKIPPED`/`CANCELLED`, tiến độ lộ trình cập nhật. |

### UC-11: Bác sĩ duyệt yêu cầu lộ trình

| Mục | Nội dung |
|---|---|
| Tác nhân | Bác sĩ, (gián tiếp) Người dùng |
| Tiền điều kiện | Yêu cầu ở trạng thái `PENDING`/`IN_REVIEW` và được phân công cho bác sĩ |
| Luồng chính | (1) Bác sĩ xem hàng chờ. (2) Bấm bắt đầu xử lý. (3) Xem hồ sơ, bệnh lý, phương án, lịch ngày. (4) Có thể sửa lịch hoặc nhờ AI điều chỉnh. (5) Gửi tin nhắn bổ sung thông tin nếu cần. (6) Đưa quyết định phê duyệt. |
| Hậu điều kiện | Người dùng nhận thông báo, được kích hoạt lộ trình đã duyệt (`/roadmap/approved/{requestId}/activate`). |

## 3.6. Biểu đồ hoạt động

### 3.6.1. Hoạt động đăng nhập và khôi phục phiên

```mermaid
flowchart TD
    A([Mở ứng dụng]) --> B{Token có trong<br/>bộ nhớ thiết bị?}
    B -- Không --> L[Màn hình đăng nhập]
    B -- Có --> C[apiClient.setToken]
    C --> D[Gọi GET /auth/profile]
    D --> E{HTTP 200?}
    E -- Có --> F[Ghi username, role vào store]
    F --> G{Vai trò?}
    G -- ROLE_ADMIN --> H([Chuyển /admin])
    G -- ROLE_DOCTOR --> I([Chuyển /doctor])
    G -- ROLE_USER --> J([Chuyển /(user)])
    E -- 401 --> K[Xóa token, đăng xuất]
    K --> L
    L --> M[Nhập tên đăng nhập + mật khẩu]
    M --> N[POST /auth/login]
    N --> O{Thành công?}
    O -- Có --> P[Lưu token và thông tin người dùng]
    P --> G
    O -- Không --> Q[Hiển thị lỗi]
    Q --> M
```

### 3.6.2. Hoạt động tạo lộ trình tập luyện (rút gọn)

```mermaid
flowchart TD
    A([Mở RoadmapWizardModal]) --> B[Bước 1: đặt tên + chọn bệnh lý]
    B --> C[Bước 2: quét tư thế]
    C --> D[Bước 3: số tuần + ngày tập]
    D --> E[Bước 4: dinh dưỡng kèm theo<br/>hoặc bỏ qua]
    E --> F[Bước 5: khung giờ tập]
    F --> G[Bước 6: mục tiêu quá trình]
    G --> H[POST /coach/roadmap/preview]
    H --> I{AI trả 3 phương án?}
    I -- Không --> J[Thông báo lỗi, cho thử lại] --> H
    I -- Có --> K[Bước 7-8: so sánh 3 phương án]
    K --> L[POST /roadmap/preview/&#123;id&#125;/days]
    L --> M[Bước 9: xem lịch từng ngày]
    M --> N[POST /roadmap/preview/&#123;id&#125;/confirm]
    N --> O[POST /roadmap/activate]
    O --> P{Đánh giá rủi ro<br/>bệnh lý?}
    P -- AUTO_ROADMAP --> Q[Kích hoạt: roadmaps ACTIVE<br/>+ roadmap_plan_slots]
    P -- DOCTOR_REVIEW_REQUIRED --> R[Tạo doctor_review_requests PENDING<br/>+ thông báo bác sĩ]
    P -- URGENT --> S[Cảnh báo đi khám ngay]
    Q --> T([Hoàn tất])
    R --> T
    S --> T
```

## 3.7. Kiến trúc hệ thống

### 3.7.1. Kiến trúc tổng thể

```mermaid
flowchart TB
    subgraph FE["heathreact (Expo/React Native)"]
        direction TB
        R["app/ routes<br/>expo-router"] --> F1["features/<br/>pages + components"]
        F1 --> S1["api/services/*.service.ts"]
        S1 --> CL["api/client.ts<br/>fetch + JWT + timeout"]
        F1 --> Z["stores/ (Zustand)"]
        F1 --> Q["React Query cache"]
    end
    subgraph BE["HealthAssistantProject (Spring Boot)"]
        direction TB
        SEC["SecurityConfig<br/>JWT filter"]
        subgraph MOD["module/&lt;domain&gt;"]
            CT["Controller"] --> SV["Service"] --> RP["Repository / Mapper"]
        end
        SEC --> CT
        EX["GlobalExceptionHandler"]
        WS["WebSocket handler"]
    end
    DB[("MySQL")]
    GEM["Gemini API"]
    CLD["Cloudinary"]
    MAIL["SMTP"]
    CL -- "HTTPS /api/v1/* JSON" --> SEC
    RP --> DB
    SV --> GEM
    SV --> CLD
    SV --> MAIL
    WS -. "push sự kiện" .-> FE
```

### 3.7.2. Kiến trúc phân lớp backend

```mermaid
flowchart LR
    A["HTTP request"] --> B["JWT filter<br/>(xác thực)"]
    B --> C["Authorization<br/>(phân quyền route)"]
    C --> D["Controller<br/>@Valid, lấy userId"]
    D --> E["Service<br/>nghiệp vụ + @Transactional"]
    E --> F["Repository JPA"]
    E --> G["Mapper MyBatis"]
    E --> H["GeminiClient / Cloudinary / Mail"]
    F --> I[("MySQL")]
    G --> I
    E --> J["DefaultRes&lt;T&gt;"]
    J --> K["HTTP response<br/>statusCode, responseCode,<br/>responseMessage, data"]
    E -. lỗi .-> L["GlobalExceptionHandler"]
    L --> K
```

## 3.8. Thiết kế cơ sở dữ liệu

### 3.8.1. Nguyên tắc

- Tên bảng lấy đúng từ `@Table(name=...)` của entity JPA; schema do Hibernate đồng bộ (`ddl-auto: update`) nên các cột khai báo bằng `@Column(name=...)` là nguồn mô tả chính xác.
- Liên kết giữa các bảng chủ yếu là **khóa ngoại logic** (`user_id`, `roadmap_id`, `day_id`…) dạng `Long` thay vì `@ManyToOne`, giúp tránh N+1 và giữ ranh giới module độc lập; tính toàn vẹn được đảm bảo ở tầng service.
- Các bảng có cột `row_version` (`@Version`) dùng khóa lạc quan.

### 3.8.2. Các nhóm bảng chính

| Nhóm | Bảng | Vai trò |
|---|---|---|
| Tài khoản | `tbl_users`, `otp_challenges`, `otp_rate_limit_buckets`, `password_reset_grants` | Người dùng, OTP, chống spam OTP, quyền đặt lại mật khẩu |
| Hồ sơ | `user_profiles`, `availability_slots`, `health_goals`, `daily_checkins`, `weight_logs` | Hồ sơ sức khỏe, lịch rảnh, mục tiêu, check-in, cân nặng |
| Tư thế | `posture_reports` | Kết quả quét tư thế |
| Lộ trình tập | `roadmaps`, `roadmap_previews`, `roadmap_plan_slots`, `roadmap_evidences`, `roadmap_evaluations` | Lộ trình, bản xem trước AI, buổi tập, bằng chứng ảnh, đánh giá |
| Lịch & điều chỉnh | `plan_reschedule_previews`, `plan_adjustments`, `daily_ai_reviews` | Đề xuất đổi lịch, điều chỉnh, nhận xét AI trong ngày |
| Bác sĩ | `doctor_profiles`, `doctor_review_requests`, `doctor_reviews`, `review_messages`, `doctor_diseases`, `disease_policy_audits` | Hồ sơ bác sĩ, yêu cầu duyệt, quyết định, hội thoại, danh mục bệnh, lịch sử chính sách |
| Dinh dưỡng | `nutrition_roadmaps`, `nutrition_roadmap_days`, `nutrition_roadmap_meals`, `nutrition_meal_options`, `nutrition_roadmap_baselines`, `nutrition_roadmap_endlines`, `nutrition_roadmap_evaluations`, `nutrition_roadmap_documents`, `meal_logs`, `meal_log_items`, `food_catalog` | Lộ trình dinh dưỡng và nhật ký bữa ăn |
| Tập luyện | `workout_sessions`, `activity_sessions`, `exercise_catalog`, `sport_catalog` | Buổi tập gym, phiên hoạt động GPS, thư viện bài tập, bộ môn |
| Tri thức | `kb_documents`, `kb_chunks`, `kb_chunk_embeddings`, `kb_categories`, `kb_audit_logs` | Kho RAG và lịch sử thao tác |
| Trợ lý | `coach_chat_messages`, `personal_assistant_profiles`, `personal_assistant_messages`, `personal_knowledge_documents`, `personal_knowledge_chunks` | Hội thoại Coach, trợ lý cá nhân, tài liệu riêng |
| Thông báo | `app_notifications` | Chuông thông báo |
| Kế hoạch ngày | `daily_plans` | Kế hoạch ngày tổng hợp |

### 3.8.3. ERD các bảng cốt lõi

```mermaid
erDiagram
    tbl_users ||--o| user_profiles : "user_id"
    tbl_users ||--o{ otp_challenges : "email"
    tbl_users ||--o| doctor_profiles : "user_id"
    tbl_users ||--o{ roadmaps : "user_id"
    tbl_users ||--o{ nutrition_roadmaps : "user_id"
    tbl_users ||--o{ app_notifications : "user_id"
    tbl_users ||--o{ coach_chat_messages : "user_id"

    roadmaps ||--o{ roadmap_plan_slots : "roadmap_id"
    roadmaps ||--o{ roadmap_evaluations : "roadmap_id"
    roadmap_plan_slots ||--o{ roadmap_evidences : "slot_id"
    roadmap_plan_slots ||--o{ activity_sessions : "plan_slot_id"
    roadmap_previews ||--o{ doctor_review_requests : "review_request_id"

    doctor_profiles ||--o{ doctor_review_requests : "assigned_doctor_id"
    doctor_review_requests ||--o{ review_messages : "request_id"
    doctor_review_requests ||--o{ doctor_reviews : "request_id"
    doctor_diseases ||--o{ disease_policy_audits : "disease_id"

    nutrition_roadmaps ||--o{ nutrition_roadmap_days : "roadmap_id"
    nutrition_roadmap_days ||--o{ nutrition_roadmap_meals : "day_id"
    nutrition_roadmap_meals ||--o{ nutrition_meal_options : "meal_id"
    nutrition_roadmaps ||--o| nutrition_roadmap_baselines : "roadmap_id"
    nutrition_roadmaps ||--o| nutrition_roadmap_endlines : "roadmap_id"
    nutrition_roadmaps ||--o{ nutrition_roadmap_evaluations : "roadmap_id"

    kb_categories ||--o{ kb_documents : "category_id"
    kb_documents ||--o{ kb_chunks : "document_id"
    kb_chunks ||--o| kb_chunk_embeddings : "chunk_id"

    tbl_users {
        bigint user_id PK
        varchar username
        varchar email
        varchar password_hash
        enum role
        boolean enable
        boolean email_verified
    }
    user_profiles {
        bigint id PK
        bigint user_id FK
        varchar disease_codes
        varchar nutrition_goal
        double target_weight_kg
        varchar avatar_url
        text health_metrics
    }
    roadmaps {
        bigint id PK
        bigint user_id FK
        varchar status
        int duration_weeks
        int version_number
        bigint previous_roadmap_id
        longtext day_details_json
    }
    roadmap_plan_slots {
        bigint id PK
        bigint roadmap_id FK
        int day_index
        varchar session_period
        time start_time
        time end_time
        varchar activity_type
        varchar status
        varchar verification_status
    }
    doctor_review_requests {
        bigint id PK
        bigint user_id FK
        bigint roadmap_id
        bigint assigned_doctor_id
        varchar status
        longtext ai_plan_json
        longtext schedule_json
        longtext day_details_json
        bigint row_version
    }
    nutrition_roadmaps {
        bigint id PK
        bigint user_id FK
        varchar status
        date start_date
        date end_date
    }
    kb_documents {
        bigint document_id PK
        bigint category_id FK
        varchar title
        varchar status
        varchar module
        varchar disease_code
        longtext extracted_text
    }
```

## 3.9. Thiết kế giao tiếp FE – BE

### 3.9.1. Quy ước chung

- **Base URL:** `EXPO_PUBLIC_API_BASE_URL` + `/api/v1` (hằng `ClientUtils.VERSION` phía BE).
- **Định dạng:** JSON (trừ upload ảnh `multipart/form-data` và tải tệp nhị phân).
- **Xác thực:** `Authorization: Bearer <jwt>`; endpoint công khai chỉ gồm đăng nhập/đăng ký/OTP/quên mật khẩu.
- **Envelope thành công:**
  ```json
  {
    "statusCode": 200,
    "responseCode": "SUCCESS",
    "responseMessage": "Thành công",
    "data": { }
  }
  ```
- **Envelope lỗi:** cùng cấu trúc, `data` thường là `{ "message": "..." }` (hoặc map trường lỗi khi validate), HTTP status 400/401/403/404/429/502/503.
- **Timeout:** 10 s (mặc định), 240 s với `ai: true`.
- **Hủy:** mỗi request có thể gắn `abortKey` để người dùng hủy thao tác AI đang chạy.

### 3.9.2. Bảng ánh xạ nhóm endpoint

| Nhóm | Tiền tố endpoint | Controller phía BE |
|---|---|---|
| Xác thực | `/api/v1/auth/**` | `AuthController` |
| Hồ sơ | `/api/v1/profiles/**` | `ProfileController` |
| Tư thế | `/api/v1/posture/**` | `PostureController` |
| Lộ trình & coach | `/api/v1/coach/**` | `GeminiCoachController`, `RoadmapScheduleController`, `PlanRescheduleController`, `WorkoutEngineController` |
| Dinh dưỡng | `/api/v1/nutrition/**` | `NutritionRoadmapController`, `MealLogController` |
| Gym & hoạt động | `/api/v1/workout/**`, `/api/v1/activity-sessions/**` | `GymWorkoutController`, `ActivitySessionController` |
| Trợ lý | `/api/v1/personal-assistant/**` | `PersonalAssistantController` |
| Bác sĩ | `/api/v1/doctor/**` | `DoctorController` |
| Quản trị | `/api/v1/admin/**` | `AdminController`, `AdminExerciseController`, `AdminSportController`, `AdminKnowledgeController`, `AdminDiseaseController` |
| Thông báo | `/api/v1/notifications/**` | `NotificationController` |
| Tiến độ | `/api/v1/progress/**` | `ProgressController` |
| Kế hoạch ngày | `/api/v1/daily-plans/**` | `DailyPlanController` |

### 3.9.3. Trình tự một yêu cầu điển hình

```mermaid
sequenceDiagram
    participant UI as Màn hình FE
    participant SVC as api/services
    participant CL as apiClient
    participant SEC as JWT Filter
    participant CT as Controller
    participant SV as Service
    participant DB as MySQL
    UI->>SVC: gọi hàm (vd. coachService.active())
    SVC->>CL: request('/coach/roadmaps/active', {method:'GET'})
    CL->>SEC: GET /api/v1/coach/roadmaps/active<br/>Authorization: Bearer ...
    SEC->>SEC: xác thực token, nạp quyền
    SEC->>CT: chuyển tiếp (đã xác thực)
    CT->>CT: SecurityUtils.getCurrentUserId()
    CT->>SV: active()
    SV->>DB: SELECT ... WHERE user_id = ?
    DB-->>SV: bản ghi
    SV-->>CT: DTO
    CT-->>CL: DefaultRes{statusCode,responseCode,responseMessage,data}
    CL-->>SVC: data
    SVC-->>UI: dữ liệu đã định kiểu
```

---


# CHƯƠNG 4. XÂY DỰNG VÀ TRIỂN KHAI HỆ THỐNG

Chương này phân tích 14 module theo đúng thứ tự sử dụng thực tế. Mỗi module được trình bày theo cấu trúc: mục đích → giao diện/thao tác → luồng xử lý FE → API → luồng xử lý BE → logic nghiệp vụ → truy xuất/lưu trữ → kết quả trả về → biểu đồ tuần tự. Các màn hình chỉ xử lý cục bộ (không gọi backend) được đánh dấu rõ **"CHỈ XỬ LÝ CỤC BỘ"**.

## 4.1. Tổng quan các module

| # | Module | Vai trò sử dụng | Điểm vào chính | Có gọi backend? |
|---|---|---|---|---|
| 1 | Xác thực & khôi phục phiên | Cả ba | `login.tsx`, `signup.tsx`, `src/stores/user.ts` | Có |
| 2 | Onboarding & hồ sơ sức khỏe | User | `Profile`, `HealthRecord`, `Onboarding`, `PersonalSettings` | Có |
| 3 | Quét tư thế | User | `PostureStep`, `Scan` | Có (một màn dùng dữ liệu mẫu) |
| 4 | Tạo lộ trình tập luyện AI | User | `RoadmapWizardModal` | Có |
| 5 | Vòng đời & xem lộ trình | User | `Roadmap`, `RoadmapDetail`, `RoadmapToday` | Có |
| 6 | Thực hiện buổi tập | User | `RoadmapToday`, `SlotActionList`, `RunEvidencePanel` | Có |
| 7 | Tập luyện Gym | User | `GymFreestyle`, `workout-session`, `ActiveWorkout` | Có (một số màn cục bộ) |
| 8 | Chạy bộ | User | `RunningCardio` | **Không – cục bộ** |
| 9 | Dinh dưỡng | User | `NutritionProfile`, `NutritionCreate`, `NutritionDay`, `NutritionRoadmaps` | Có |
| 10 | Trợ lý AI & Coach chat | User | `Coach`, `Assistant` | Có |
| 11 | Chuông thông báo | User, Bác sĩ | `NotificationBell` | Có (REST + WebSocket) |
| 12 | Cổng bác sĩ | Bác sĩ | `app/doctor/**` | Có |
| 13 | Cổng quản trị | Admin | `app/admin/**` | Có |
| 14 | Tiến độ & hồ sơ cá nhân | User | `Progress`, `Profile` | Có |

---

## 4.2. Module 1 – Xác thực và khôi phục phiên

### 4.2.1. Mục đích

Cho phép người dùng đăng nhập, đăng ký bằng OTP email, khôi phục mật khẩu, và tự động khôi phục/đăng xuất phiên khi mở ứng dụng.

### 4.2.2. Giao diện và thao tác người dùng

- **Đăng nhập** (`login.tsx`): nhập tên đăng nhập + mật khẩu, bấm Đăng nhập.
- **Đăng ký** (`signup.tsx`): nhập email + mật khẩu → nhận OTP qua email → nhập OTP → tài khoản được tạo và đăng nhập ngay.
- **Quên mật khẩu:** nhập email → nhận OTP → xác minh → nhận `resetToken` → nhập mật khẩu mới.

### 4.2.3. Luồng xử lý phía FE

- `authService.login(username, password)` → `POST /auth/login`.
- `authService.signUp(email, password)` → `POST /auth/signup` (trả thử thách OTP).
- `authService.verifyOtp(email, purpose, code)` → `POST /auth/otp/verify`.
- `authService.resendOtp(email, purpose)` → `POST /auth/otp/resend`.
- `authService.sendPasswordResetOtp(email)` → `POST /auth/forgot-password`.
- `authService.resetPassword(email, resetToken, newPassword)` → `POST /auth/reset-password`.
- Lưu token bằng `appStorage` (SecureStore/AsyncStorage, khóa `auth_token`), sau đó `apiClient.setToken(token)`.
- Khi mở ứng dụng, `useUserStore.init()` đọc token, gọi `authService.profile()`; nếu thất bại thì xóa token.
- `apiClient.setUnauthorizedHandler(...)` gắn với `logout()` nên mọi phản hồi 401 đều đưa về màn đăng nhập.

### 4.2.4. API được sử dụng

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/auth/login` | Đăng nhập, trả JWT |
| POST | `/api/v1/auth/signup` | Bắt đầu đăng ký, gửi OTP |
| POST | `/api/v1/auth/otp/verify` | Xác minh OTP |
| POST | `/api/v1/auth/otp/resend` | Gửi lại OTP |
| POST | `/api/v1/auth/forgot-password` | Gửi OTP khôi phục |
| POST | `/api/v1/auth/reset-password` | Đặt lại mật khẩu bằng resetToken |
| GET | `/api/v1/auth/profile` | Lấy thông tin tài khoản hiện tại |

### 4.2.5. Request / Response tiêu biểu

Đăng nhập:

```json
// POST /api/v1/auth/login
{ "username": "nguoidung01", "password": "********" }

// 200 OK
{
  "statusCode": 200,
  "responseCode": "SUCCESS",
  "responseMessage": "Thành công",
  "data": { "token": "<jwt>", "username": "nguoidung01", "role": "ROLE_USER" }
}
```

Đăng ký (202 Accepted):

```json
// POST /api/v1/auth/signup
{ "email": "a@example.com", "password": "********" }

// 202 Accepted
{ "statusCode": 202, "responseCode": "SUCCESS", "responseMessage": "Thành công",
  "data": { "message": "OTP đã được gửi", "expiresInSeconds": 300, "resendAfterSeconds": 60 } }
```

### 4.2.6. Luồng xử lý phía BE

`AuthController` → `UserService.login(...)` hoặc `OtpService`:

1. `login`: tìm người dùng theo tên đăng nhập, kiểm tra mật khẩu bằng BCrypt, kiểm tra `enable` và `email_verified`, phát JWT chứa claim vai trò và `auth_version`.
2. `beginRegistration`: kiểm tra email chưa tồn tại, tạo `otp_challenges` (ghi mã đã băm, hạn dùng, mục đích), kiểm tra `otp_rate_limit_buckets` chống spam, gửi email SMTP.
3. `verify`: so khớp OTP còn hạn, đếm số lần sai; khi đúng: tạo `tbl_users` (đăng ký) hoặc phát `resetToken`/`password_reset_grants` (khôi phục), đăng nhập ngay cho trường hợp đăng ký.
4. `resetPassword`: xác minh grant còn hạn, cập nhật mật khẩu băm mới và tăng `auth_version` để vô hiệu token cũ.

### 4.2.7. Logic nghiệp vụ

- Mật khẩu không lưu dạng thô, luôn băm BCrypt.
- OTP có hạn dùng, giới hạn gửi lại và giới hạn theo IP (`servletRequest.getRemoteAddr()`), chống dò mã.
- `auth_version` cho phép thu hồi toàn bộ token cũ khi đổi mật khẩu/quyền.
- Token được gắn vào mọi yêu cầu sau đó qua header `Authorization`.

### 4.2.8. Truy xuất / lưu trữ

- Bảng: `tbl_users`, `otp_challenges`, `otp_rate_limit_buckets`, `password_reset_grants`.
- Repository: `UserMapper` (MyBatis) / `UserRepository`, `OtpChallengeRepository`, `OtpRateLimitBucketRepository`, `PasswordResetGrantRepository`.

### 4.2.9. Kết quả trả về

Người dùng nhận JWT, được điều hướng theo vai trò: `ROLE_USER` → khu vực người dùng, `ROLE_DOCTOR` → cổng bác sĩ, `ROLE_ADMIN` → cổng quản trị.

### 4.2.10. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as login.tsx
    participant ST as useUserStore
    participant CL as apiClient
    participant AC as AuthController
    participant US as UserService
    participant DB as tbl_users
    U->>FE: nhập username, password
    FE->>ST: login(username, password)
    ST->>CL: POST /auth/login
    CL->>AC: login(LoginRequest)
    AC->>US: login(request)
    US->>DB: findByUsername(...)
    DB-->>US: user (password_hash, role, enable)
    US->>US: bcrypt.matches(...) + phát JWT
    US-->>AC: LoginResponse{token, role}
    AC-->>CL: DefaultRes{200, data}
    CL-->>ST: LoginResponse
    ST->>ST: appStorage.setItem('auth_token', token)
    ST->>CL: setToken(token)
    ST-->>FE: role -> điều hướng
```

---

## 4.3. Module 2 – Onboarding và hồ sơ sức khỏe

### 4.3.1. Mục đích

Thu thập dữ liệu nền cho mọi chức năng AI: chỉ số cơ thể, bệnh lý, dị ứng, chế độ sinh hoạt, mục tiêu, lịch rảnh hằng tuần.

### 4.3.2. Giao diện và thao tác

- `Onboarding` / `Profile`: khai báo thông tin cá nhân và chỉ số cơ thể.
- `HealthRecord`: bệnh lý, dị ứng, tiền sử, ghi chú lối sống, giờ ngủ.
- `PersonalSettings`: mục tiêu sức khỏe, thời gian rảnh, thói quen, thiết bị.
- Thao tác: xem hồ sơ hiện có → chỉnh sửa → lưu; đổi ảnh đại diện; đồng ý cho phép dùng dữ liệu; check-in hằng ngày và ghi cân nặng.

### 4.3.3. Luồng FE

- `profileService.getMe()` → `GET /profiles/me`.
- `profileService.save(payload)` → `POST /profiles`.
- `profileService.updateConsent(consent)` → `PATCH /profiles/me/consent`.
- `profileService.updateNutrition(payload)` → `PATCH /profiles/me/nutrition`.
- `profileService.uploadAvatar(file)` → `POST /profiles/me/avatar` (multipart).
- Lịch rảnh qua `availability` service → `/availability/**`; mục tiêu qua `/goals/**`; check-in/cân nặng qua `/progress/**`.

### 4.3.4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/v1/profiles/me` | Hồ sơ của người dùng hiện tại |
| POST | `/api/v1/profiles` | Tạo/cập nhật hồ sơ |
| PATCH | `/api/v1/profiles/me/consent` | Cập nhật đồng ý dữ liệu |
| PATCH | `/api/v1/profiles/me/nutrition` | Cập nhật phần dinh dưỡng |
| POST | `/api/v1/profiles/me/avatar` | Tải ảnh đại diện |
| CRUD | `/api/v1/availability/**` | Lịch rảnh |
| CRUD | `/api/v1/goals/**` | Mục tiêu sức khỏe |

### 4.3.5. Luồng BE

`ProfileController` → `ProfileService`:
- Đọc: truy vấn `user_profiles` theo `user_id`.
- Ghi: kiểm tra dữ liệu, chuẩn hóa các trường văn bản (bệnh lý lưu dạng chuỗi mã CSV trong `disease_codes`), lưu entity.
- Avatar: nhận multipart, tải lên Cloudinary, lưu `avatar_url` + `avatar_public_id`; ảnh cũ được xóa trên Cloudinary.

### 4.3.6. Logic nghiệp vụ

- Mỗi người dùng chỉ có một hồ sơ (ràng buộc duy nhất `uk_profile_user` trên `user_id`).
- Hồ sơ là đầu vào bắt buộc cho wizard lộ trình và dinh dưỡng; các màn hình kiểm tra độ đầy đủ trước khi cho tạo lộ trình.
- Ảnh đại diện lưu trên Cloudinary, CSDL chỉ lưu URL và `public_id`.

### 4.3.7. Truy xuất / lưu trữ

Bảng `user_profiles` (cột tiêu biểu theo entity: `user_id`, `activity_level`, `pain_areas`, `disease_codes`, `medical_history`, `family_history`, `lifestyle_notes`, `sleep_hours`, `health_metrics`, `target_weight_kg`, `nutrition_goal`, `food_preferences`, `dietary_restrictions`, `avatar_url`, `avatar_public_id`), `availability_slots`, `health_goals`, `daily_checkins`, `weight_logs`.

### 4.3.8. Kết quả trả về

Hồ sơ đã lưu, hiển thị lại trên màn hình; các module sau đọc hồ sơ này khi sinh lộ trình.

### 4.3.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as HealthRecord
    participant SVC as profileService
    participant CL as apiClient
    participant CT as ProfileController
    participant SV as ProfileService
    participant DB as user_profiles
    U->>FE: sửa bệnh lý, dị ứng, chỉ số
    FE->>SVC: save(payload)
    SVC->>CL: POST /profiles
    CL->>CT: save(payload)
    CT->>CT: lấy userId từ JWT
    CT->>SV: save(userId, payload)
    SV->>DB: upsert theo user_id
    DB-->>SV: bản ghi
    SV-->>CT: ProfileResponse
    CT-->>CL: DefaultRes{200, data}
    CL-->>FE: cập nhật UI
```

---

## 4.4. Module 3 – Quét tư thế

### 4.4.1. Mục đích

Thu nhận đánh giá tư thế để làm ngữ cảnh cho AI khi lập lộ trình (hạn chế lệch dáng, chọn bài tập phù hợp).

### 4.4.2. Giao diện và thao tác

- `PostureStep` (bước 2 của wizard): người dùng chụp/chọn ảnh chính diện và hai bên, bấm "Đánh giá", chờ AI trả kết quả tóm tắt tư thế; đánh giá xong mới đi tiếp được.
- `Scan`: màn quét tư thế độc lập.

### 4.4.3. Luồng FE

- `postureService.assess(landmarks)` → `POST /posture/assess` (gửi danh sách điểm khớp kèm độ hiển thị).
- `postureService.assessImage(file)` → `POST /posture/assess-image` (multipart ảnh, timeout AI 240 s).
- Kết quả tóm tắt được giữ trong state `postureSummary` của wizard và gửi kèm yêu cầu sinh lộ trình.

> **Ghi chú thực tế:** màn `Scan` gửi bộ điểm khớp mẫu (hardcode) để minh họa luồng, không phải dữ liệu camera trực tiếp; phần này được ghi nhận là hạn chế ở Chương 6.

### 4.4.4. API

| Method | Endpoint | Body |
|---|---|---|
| POST | `/api/v1/posture/assess` | Danh sách landmark `{name, x, y, z, visibility}` |
| POST | `/api/v1/posture/assess-image` | `multipart/form-data` ảnh |

### 4.4.5. Luồng BE

`PostureController` → `PostureAssessmentService`:
- `assess`: kiểm tra độ hiển thị của từng điểm ≥ 0,5; chỉ đánh giá khi dữ liệu đủ tin cậy; tính góc/độ lệch vai, hông, cột sống.
- `assessImage`: gửi ảnh cho `GeminiClient` (chế độ thị giác) với prompt mô tả các góc cần đo; parse JSON kết quả, lưu `posture_reports`.

### 4.4.6. Logic nghiệp vụ

- Điểm khớp có `visibility < 0.5` bị loại, tránh đánh giá sai khi người dùng đứng khuất.
- Kết quả là văn bản tóm tắt + số liệu; không phải chẩn đoán y khoa.

### 4.4.7. Truy xuất / lưu trữ

Bảng `posture_reports`.

### 4.4.8. Kết quả trả về

Tóm tắt tư thế được hiển thị và chuyển sang bước tiếp theo.

### 4.4.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as PostureStep
    participant SVC as postureService
    participant CT as PostureController
    participant SV as PostureAssessmentService
    participant AI as GeminiClient
    participant DB as posture_reports
    U->>FE: chọn ảnh, bấm Đánh giá
    FE->>SVC: assessImage(file)
    SVC->>CT: POST /posture/assess-image
    CT->>SV: assessImage(file)
    SV->>AI: gửi ảnh + prompt
    AI-->>SV: JSON kết quả
    SV->>DB: save(report)
    SV-->>CT: summary
    CT-->>FE: DefaultRes{200, summary}
    FE->>FE: lưu postureSummary
```

---

## 4.5. Module 4 – Tạo lộ trình tập luyện bằng AI

### 4.5.1. Mục đích

Sinh lộ trình tập luyện cá nhân hóa từ dữ liệu hồ sơ, tư thế, ngày tập và khung giờ, cho người dùng so sánh 3 phương án, xem lịch từng ngày, rồi kích hoạt (hoặc gửi bác sĩ duyệt).

### 4.5.2. Giao diện và thao tác

`RoadmapWizardModal` gồm các bước hiển thị (nhãn "BƯỚC x / N"): 1) đặt tên + chọn bệnh lý; 2) quét tư thế; 3) thời lượng + chọn ngày tập; 4) dinh dưỡng kèm theo (có thể bỏ qua); 5) khung giờ tập cho từng ngày; 6) mục tiêu quá trình; 7–8) duyệt 3 phương án và chi tiết; 9) lịch chi tiết từng ngày + xác nhận.

### 4.5.3. Luồng FE

- `coachService.preview(...)` → `POST /coach/roadmap/preview`.
- `coachService.previewDays(previewId, optionIndex)` → `POST /coach/roadmap/preview/{previewId}/days`.
- `coachService.confirmDays(previewId)` → `POST /coach/roadmap/preview/{previewId}/confirm`.
- `coachService.activate({previewId, optionIndex, title, draftId, startDate, mergeIntoRoadmapId})` → `POST /coach/roadmap/activate`.
- Yêu cầu AI có `ai: true` (timeout 240 s), có nút hủy dùng `abortKey`.
- Wizard giữ state các bước trong component; khi đổi ngày tập, cấu hình dinh dưỡng và khung giờ được đồng bộ lại (`applyMealTimesToAll`, `datesToSchedule`).

### 4.5.4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/coach/roadmap/preview` | AI sinh 3 phương án |
| POST | `/api/v1/coach/roadmap/preview/{previewId}/days` | AI sinh lịch từng ngày cho 1 phương án |
| GET | `/api/v1/coach/roadmap/preview/{previewId}/days` | Đọc lại lịch đã sinh (cache) |
| POST | `/api/v1/coach/roadmap/preview/{previewId}/confirm` | Chốt lịch ngày |
| POST | `/api/v1/coach/roadmap/activate` | Kích hoạt hoặc gửi bác sĩ |
| POST | `/api/v1/coach/roadmap/approved/{requestId}/activate` | Kích hoạt phương án đã được bác sĩ duyệt |

### 4.5.5. Luồng BE

`GeminiCoachController` → `RoadmapPreviewService`, `RoadmapDayPlanService`, `RoadmapLifecycleService`, `DiseaseRiskAssessmentService`:
- `preview`: dựng context từ hồ sơ, bệnh lý, tư thế, ngày/khung giờ, mục tiêu; gọi Gemini trả JSON 3 phương án; lưu `roadmap_previews` (thời hạn dùng, chưa tiêu thụ).
- `days`: gọi AI sinh chi tiết buổi tập/bữa ăn cho từng ngày của phương án; cache vào `day_details_json` của preview theo `day_details_option_index`.
- `confirm`: lưu lịch ngày, nếu có yêu cầu bác sĩ đang chờ thì gắn vào (`attachToRequest`), trả về `requestId` nếu có.
- `activate`: xác thực preview thuộc người dùng, còn hạn; đánh giá rủi ro bệnh; nếu cần bác sĩ mà chưa được duyệt → tạo `doctor_review_requests`, đánh dấu preview đã dùng (`consume`), ném `WaitForDoctorException`; nếu an toàn → `RoadmapLifecycleService.activate(...)` tạo `roadmaps` + `roadmap_plan_slots` từ lịch đã xác nhận.

### 4.5.6. Logic nghiệp vụ

- **Định tuyến rủi ro** (`DiseaseRiskAssessmentService`): dựa trên bệnh lý trong hồ sơ và mã bệnh chọn ở wizard → `AUTO_ROADMAP` (tự động), `DOCTOR_REVIEW_REQUIRED` (bệnh nặng, bệnh chưa có trong danh mục `CUSTOM:`, nhiều bệnh mức trung bình, hoặc bệnh có cờ yêu cầu bác sĩ), `URGENT_MEDICAL_ATTENTION` (mức nghiêm trọng `CRITICAL` → khuyên đi khám ngay).
- Preview chỉ dùng một lần và có hạn, tránh kích hoạt lại bản xem trước cũ.
- Khi có `mergeIntoRoadmapId` ("Tạo lộ trình tiếp theo"), lộ trình mới là con của lộ trình trước (`previous_roadmap_id`, tăng `version_number`).
- Lịch từng ngày phải khớp khung giờ đã chọn ở bước 5 (`validatePreview`); nếu lệch ký hiệu `scheduleMismatch`, nút xác nhận bị chặn.

### 4.5.7. Truy xuất / lưu trữ

Bảng: `roadmap_previews`, `roadmaps`, `roadmap_plan_slots`, `doctor_review_requests` (khi cần duyệt).

### 4.5.8. Kết quả trả về

- Kích hoạt thành công: `RoadmapResponse` (id, tiêu đề, trạng thái `ACTIVE`, ngày bắt đầu, số tuần).
- Cần bác sĩ: phản hồi thông báo chờ duyệt kèm `requestId`.

### 4.5.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant W as RoadmapWizardModal
    participant SVC as coachService
    participant GC as GeminiCoachController
    participant PV as RoadmapPreviewService
    participant DP as RoadmapDayPlanService
    participant RS as DiseaseRiskAssessmentService
    participant LC as RoadmapLifecycleService
    participant AI as GeminiClient
    participant DB as MySQL
    U->>W: nhập mục tiêu, bấm Tạo phương án
    W->>SVC: preview(context)
    SVC->>GC: POST /coach/roadmap/preview
    GC->>PV: generate(userId, context)
    PV->>AI: prompt + schema JSON
    AI-->>PV: 3 phương án
    PV->>DB: insert roadmap_previews
    PV-->>W: previewId + 3 options
    U->>W: chọn phương án, tạo lịch ngày
    W->>SVC: previewDays(previewId, optionIndex)
    SVC->>GC: POST /roadmap/preview/{id}/days
    GC->>DP: details(...)
    DP->>AI: sinh lịch từng ngày
    DP->>DB: update day_details_json
    DP-->>W: danh sách ngày
    U->>W: xác nhận, kích hoạt
    W->>SVC: confirmDays + activate
    SVC->>GC: POST /roadmap/preview/{id}/confirm<br/>POST /roadmap/activate
    GC->>RS: assess(diseaseCodes)
    alt AUTO_ROADMAP
        GC->>LC: activate(previewId, optionIndex, ...)
        LC->>DB: roadmaps ACTIVE + roadmap_plan_slots
        LC-->>W: RoadmapResponse
    else DOCTOR_REVIEW_REQUIRED
        GC->>DB: insert doctor_review_requests PENDING
        GC-->>W: WaitForDoctor (requestId)
    end
```

---

## 4.6. Module 5 – Vòng đời và xem lộ trình

### 4.6.1. Mục đích

Quản lý danh sách lộ trình của người dùng, xem chi tiết, lịch theo ngày/khung giờ, tiến độ, lịch sử và chuyển đổi lộ trình đang dùng.

### 4.6.2. Giao diện và thao tác

- `Roadmap`: danh sách lộ trình, tạo mới, kích hoạt lại, tạo lộ trình tiếp theo.
- `RoadmapDetail`: xem tổng quan, lịch, đánh giá.
- `RoadmapToday`: lịch của ngày hiện tại.

### 4.6.3. Luồng FE

- `coachService.active()` → `GET /coach/roadmaps/active`.
- `coachService.history()` → `GET /coach/roadmaps/me`.
- `coachService.detail(id)` → `GET /coach/roadmaps/{id}`.
- `coachService.schedule(roadmapId, from, to)` → `GET /coach/roadmaps/{roadmapId}/schedule`.
- `coachService.day(roadmapId, date)` → `GET /coach/roadmaps/{roadmapId}/schedule/day`.
- `coachService.progress(roadmapId)` → `GET /coach/roadmaps/{roadmapId}/progress`.
- `coachService.activateExisting(id)` → `POST /coach/roadmaps/{id}/activate`.

### 4.6.4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/v1/coach/roadmaps/active` | Lộ trình đang dùng |
| GET | `/api/v1/coach/roadmaps/me` | Danh sách chính |
| GET | `/api/v1/coach/roadmaps/history` | Toàn bộ kể cả nháp/lưu trữ |
| GET | `/api/v1/coach/roadmaps/{id}` | Chi tiết |
| GET | `/api/v1/coach/roadmaps/{id}/schedule` | Lịch buổi tập (lọc `from`, `to`) |
| GET | `/api/v1/coach/roadmaps/{id}/schedule/day` | Lịch một ngày |
| GET | `/api/v1/coach/roadmaps/{id}/schedule/history` | Các buổi đã kết thúc |
| GET | `/api/v1/coach/roadmaps/{id}/progress` | Tiến độ |
| GET | `/api/v1/coach/roadmaps/{id}/days` | Chi tiết ngày đã lưu |
| POST | `/api/v1/coach/roadmaps/{id}/activate` | Chuyển thành lộ trình đang dùng |
| POST/PATCH/DELETE | `/api/v1/coach/roadmaps/draft[/{id}]` | Tạo/đổi tên/xóa bản nháp |

### 4.6.5. Luồng BE

`GeminiCoachController` → `RoadmapLifecycleService` (đọc/ghi `roadmaps`), `RoadmapPlanSlotService` (lịch, tiến độ trong `roadmap_plan_slots`):
- `active()`: tìm lộ trình `ACTIVE` của người dùng; nếu không có thì có thể trả lộ trình gần nhất còn dùng được kèm cờ dự phòng.
- `activateExisting(id)`: kiểm tra quyền sở hữu và trạng thái (không cho nháp/`ARCHIVED`), tạm dừng lộ trình đang `ACTIVE` (`PAUSED`), chuyển lộ trình chọn sang `ACTIVE`.
- `progress()`: đếm số buổi `COMPLETED`, `SKIPPED`, tổng, phần trăm hoàn thành theo tuần/ngày.

### 4.6.6. Logic nghiệp vụ

- Mọi truy vấn đều ràng buộc `user_id` từ token, không nhận `userId` từ client (chống IDOR).
- Chỉ một lộ trình `ACTIVE` cho mỗi người tại một thời điểm; kích hoạt lộ trình mới sẽ tạm dừng lộ trình cũ.
- Lộ trình `ARCHIVED` không thể kích hoạt lại.

### 4.6.7. Truy xuất / lưu trữ

`roadmaps`, `roadmap_plan_slots`.

### 4.6.8. Kết quả trả về

Danh sách/chi tiết lộ trình, lịch buổi tập (ngày, khung giờ sáng/chiều/tối, loại hoạt động, trạng thái), tiến độ phần trăm.

### 4.6.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as RoadmapDetail
    participant SVC as coachService
    participant CT as RoadmapScheduleController
    participant SV as RoadmapPlanSlotService
    participant DB as roadmap_plan_slots
    U->>FE: mở lộ trình, chọn khoảng ngày
    FE->>SVC: schedule(roadmapId, from, to)
    SVC->>CT: GET /coach/roadmaps/{id}/schedule?from&to
    CT->>SV: listRange(roadmapId, from, to)
    SV->>SV: kiểm tra quyền sở hữu
    SV->>DB: SELECT theo roadmap_id, ngày
    DB-->>SV: danh sách buổi tập
    SV-->>FE: PlanSlot[]
    FE->>FE: hiển thị theo ngày/khung giờ
```

---

## 4.7. Module 6 – Thực hiện buổi tập trong lộ trình

### 4.7.1. Mục đích

Ghi nhận vòng đời một buổi tập: bắt đầu, hoàn thành (kèm bằng chứng), tự xác nhận, bỏ qua, hủy; xác minh bằng ảnh do AI; theo dõi hoạt động GPS và đánh giá cuối lộ trình.

### 4.7.2. Giao diện và thao tác

- `RoadmapToday` + `SlotActionList` (danh sách thao tác của buổi tập): nút Bắt đầu, Hoàn thành, Tự xác nhận, Bỏ qua, Hủy.
- `RunEvidencePanel` (màn `running-evidence`): chụp/gửi ảnh bằng chứng cho bài tập (chạy bộ, đi bộ, squat…).
- Phiên GPS: bắt đầu/tạm dừng/tiếp tục/kết thúc.
- Đánh giá cuối lộ trình: nhập cân nặng + ảnh, nhận đánh giá AI.

### 4.7.3. Luồng FE

- `coachService.startSlot(roadmapId, slotId)` → `POST /coach/roadmaps/{roadmapId}/schedule/{slotId}/start`.
- `coachService.completeSlot(...)` → `POST .../complete` (kèm ảnh nếu cần).
- `coachService.confirmSlot(...)` → `POST .../confirm`.
- `coachService.skipSlot(..., reason)` → `POST .../skip`.
- `coachService.cancelSlot(...)` → `POST .../cancel`.
- `activityService.start/pause/resume/finish/cancel` → `/activity-sessions`.
- `coachService.evaluateRoadmap(...)` → đánh giá cuối kỳ.

### 4.7.4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | `/api/v1/coach/roadmaps/{roadmapId}/schedule/{slotId}/start` | Bắt đầu buổi |
| POST | `/api/v1/coach/roadmaps/{roadmapId}/schedule/{slotId}/complete` | Hoàn thành (có thể kèm bằng chứng) |
| POST | `/api/v1/coach/roadmaps/{roadmapId}/schedule/{slotId}/confirm` | Tự xác nhận (không áp dụng cho chạy/đi bộ) |
| POST | `/api/v1/coach/roadmaps/{roadmapId}/schedule/{slotId}/skip` | Bỏ qua |
| POST | `/api/v1/coach/roadmaps/{roadmapId}/schedule/{slotId}/cancel` | Hủy |
| POST | `/api/v1/activity-sessions` | Bắt đầu phiên GPS |
| POST | `/api/v1/activity-sessions/{id}/pause` \| `/resume` \| `/finish` \| `/cancel` | Điều khiển phiên |
| GET | `/api/v1/activity-sessions/history?roadmapId&planSlotId` | Lịch sử phiên |
| GET | `/api/v1/activity-sessions/{id}/review` | Nhận xét phiên |

### 4.7.5. Luồng BE

`RoadmapScheduleController` → `RoadmapPlanSlotService`; `ActivitySessionController` → `ActivitySessionService`, `ActivitySessionReviewService`:
- `start`: kiểm tra buổi thuộc người dùng, trạng thái `UPCOMING`, chuyển `IN_PROGRESS` và ghi `started_at`.
- `complete`: nhận bằng chứng, gọi AI xác minh (nếu bài yêu cầu), cập nhật `completion_method`, `verification_status`, `verified_metrics_json`, chuyển `COMPLETED`.
- `confirmByUser`: từ chối với loại hoạt động chạy bộ/đi bộ (bắt buộc bằng chứng AI).
- `skip`: tăng bộ đếm bỏ qua trong ngày; quá giới hạn → đánh dấu lộ trình cần tạo lại.
- Phiên GPS: lưu quãng đường, thời gian, tốc độ, số bước trong `activity_sessions`; khi finish có thể sinh nhận xét.

### 4.7.6. Logic nghiệp vụ

- Vòng đời trạng thái buổi: `UPCOMING` → `IN_PROGRESS` → `COMPLETED` | `SKIPPED` | `CANCELLED`.
- Giới hạn `MAX_SKIPS_PER_DAY = 2`: bỏ qua quá giới hạn khiến lộ trình chuyển `REBUILD_REQUIRED` (người dùng phải tạo lại).
- Không thể "tự xác nhận" bài chạy/đi bộ – phải có bằng chứng; chống gian lận điểm danh.
- Mọi thao tác kiểm tra buổi tập thuộc đúng người dùng trước khi cập nhật.

### 4.7.7. Truy xuất / lưu trữ

`roadmap_plan_slots`, `roadmap_evidences`, `activity_sessions`, `roadmap_evaluations`.

### 4.7.8. Kết quả trả về

Buổi tập với trạng thái mới, kèm nhận xét AI nếu có; tiến độ cập nhật.

### 4.7.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as RoadmapToday
    participant SVC as coachService
    participant CT as RoadmapScheduleController
    participant SV as RoadmapPlanSlotService
    participant AI as GeminiClient
    participant DB as roadmap_plan_slots
    U->>FE: bấm Bắt đầu
    FE->>SVC: startSlot(roadmapId, slotId)
    SVC->>CT: POST .../start
    CT->>SV: start(roadmapId, slotId)
    SV->>DB: status = IN_PROGRESS, started_at
    SV-->>FE: PlanSlot
    U->>FE: gửi ảnh bằng chứng
    FE->>SVC: completeSlot(..., evidence)
    SVC->>CT: POST .../complete
    CT->>SV: complete(...)
    SV->>AI: xác minh ảnh
    AI-->>SV: metrics + nhận xét
    SV->>DB: status = COMPLETED, verification_status
    SV-->>FE: PlanSlot đã hoàn thành
```

---

## 4.8. Module 7 – Tập luyện Gym

### 4.8.1. Mục đích

Cho người dùng tập gym tự do hoặc theo khung buổi tập của lộ trình, với thư viện bài tập đã lọc chống chỉ định, hướng dẫn form từ kho RAG và phân tích ảnh tư thế bằng AI. Ngoài ra có các màn chạy hoàn toàn cục bộ để hỗ trợ tập offline.

### 4.8.2. Giao diện và thao tác

- `GymFreestyle` / `workout-session`: chọn bài tập, xem danh sách bị ẩn vì chống chỉ định, bắt đầu phiên.
- `GymCoachModal` / `WorkoutAiChatModal`: chụp ảnh tư thế để AI nhận xét, xem hướng dẫn form, kết thúc phiên.
- `FitnessHome` và `ActiveWorkout`: **CHỈ XỬ LÝ CỤC BỘ** – chạy bằng `workoutEngine.ts`, trạng thái lưu trong `appStorage` khóa `workout_engine_state_v1`, không gọi API, không lưu DB.
- `Workout.tsx`: màn tập theo camera gửi điểm khớp mẫu (hạn chế), trong khi backend `ExerciseRepService` chỉ hỗ trợ đếm rep cho bài `squat`.

### 4.8.3. Luồng FE

- `gymWorkoutService.exerciseOptions()` → `GET /workout/gym/exercises/options`.
- `gymWorkoutService.start({roadmapId, planSlotId, exerciseCode, goal})` → `POST /workout/gym/sessions`.
- `gymWorkoutService.analyzePhoto(sessionId, file, cameraFacing)` → `POST /workout/gym/sessions/{sessionId}/analyze-photo`.
- `gymWorkoutService.formGuide(code)` → `GET /workout/gym/exercises/{code}/form-guide`.
- `gymWorkoutService.finish(sessionId, payload)` → `POST /workout/gym/sessions/{sessionId}/finish`.
- `gymWorkoutService.history(planSlotId)` → `GET /workout/gym/sessions/history?planSlotId=`.

### 4.8.4. API

| Method | Endpoint |
|---|---|
| GET | `/api/v1/workout/gym/exercises` |
| GET | `/api/v1/workout/gym/exercises/options` |
| POST | `/api/v1/workout/gym/sessions` |
| POST | `/api/v1/workout/gym/sessions/{sessionId}/analyze-photo` |
| GET | `/api/v1/workout/gym/exercises/{exerciseCode}/form-guide` |
| POST | `/api/v1/workout/gym/sessions/{sessionId}/finish` |
| GET | `/api/v1/workout/gym/sessions/history?planSlotId=` |

### 4.8.5. Luồng BE

`GymWorkoutController` → `GymWorkoutService`:
- `exerciseOptions`: đọc `exercise_catalog` đang hoạt động, loại bài bị chống chỉ định theo bệnh lý trong hồ sơ; trả cả danh sách bài bị ẩn kèm lý do.
- `start`: nếu truyền `roadmapId` thì bắt buộc phải truyền `planSlotId` (và ngược lại) – nếu không sẽ lỗi; kiểm tra buổi tập thuộc người dùng; tạo `workout_sessions`.
- `analyzePhoto`: gửi ảnh cho `GeminiClient` thị giác, trả nhận xét form + số liệu.
- `formGuide`: truy xuất RAG các tài liệu đã duyệt liên quan bài tập, tổng hợp hướng dẫn kèm nguồn.
- `finish`: ghi số rep/thời gian/ghi chú, đóng phiên, có thể cập nhật buổi tập lộ trình.

### 4.8.6. Logic nghiệp vụ

- Chống chỉ định: bài tập có mã bệnh chống chỉ định trong metadata không xuất hiện trong danh sách chọn.
- Bảo vệ dữ liệu: phiên tập phải thuộc người dùng hiện tại.
- Hướng dẫn form chỉ từ tài liệu tri thức đã `APPROVED`.

### 4.8.7. Truy xuất / lưu trữ

`exercise_catalog`, `workout_sessions`, `kb_documents`/`kb_chunks` (RAG), `roadmap_plan_slots` (khi gắn lộ trình).

### 4.8.8. Kết quả trả về

Danh sách bài tập phù hợp + bị ẩn; phiên tập (id, bài, trạng thái); phản hồi AI sau ảnh; hướng dẫn form có trích nguồn.

### 4.8.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as GymFreestyle
    participant SVC as gymWorkoutService
    participant CT as GymWorkoutController
    participant SV as GymWorkoutService
    participant AI as GeminiClient
    participant RAG as KnowledgeRag
    participant DB as MySQL
    U->>FE: mở danh sách bài tập
    FE->>SVC: exerciseOptions()
    SVC->>CT: GET /workout/gym/exercises/options
    CT->>SV: exerciseOptions(userId)
    SV->>DB: exercise_catalog + user_profiles(disease_codes)
    SV-->>FE: exercises + hidden(contraindicated)
    U->>FE: chọn bài, bắt đầu
    FE->>SVC: start({exerciseCode})
    SVC->>CT: POST /workout/gym/sessions
    CT->>SV: start(...)
    SV->>DB: insert workout_sessions
    SV-->>FE: sessionId
    U->>FE: chụp ảnh tư thế
    FE->>SVC: analyzePhoto(sessionId, file)
    SVC->>CT: POST /sessions/{id}/analyze-photo
    CT->>SV: analyzePhoto(...)
    SV->>AI: ảnh + prompt
    AI-->>SV: nhận xét
    SV-->>FE: feedback
    U->>FE: xem hướng dẫn form
    FE->>SVC: formGuide(code)
    SVC->>CT: GET /exercises/{code}/form-guide
    CT->>SV: formGuide(code)
    SV->>RAG: truy xuất tài liệu đã duyệt
    RAG-->>SV: đoạn liên quan
    SV-->>FE: hướng dẫn + nguồn
```

---

## 4.9. Module 8 – Chạy bộ (RunningCardio)

### 4.9.1. Mục đích

Hỗ trợ chạy/đi bộ với GPS, đếm bước chân và đọc thông tin bằng giọng nói (TTS).

### 4.9.2. Đánh dấu: CHỈ XỬ LÝ CỤC BỘ

Màn `RunningCardio` và module `runningTracker` chạy hoàn toàn trên thiết bị:

- Lấy vị trí bằng `expo-location`, đếm bước bằng `expo-sensors` (Pedometer).
- Kế hoạch chạy lưu cục bộ bằng `AsyncStorage` khóa `running-tracker:plan`.
- Đọc trạng thái bằng `expo-speech`.
- **Không gọi API nào**: không gửi quãng đường/bước chân lên `activity_sessions`. Khi cần ghi nhận phiên GPS chính thức với backend, người dùng dùng luồng phiên hoạt động ở Module 6.

Đây là hạn chế được ghi nhận: dữ liệu chạy bộ cục bộ chưa đồng bộ với máy chủ.

---

## 4.10. Module 9 – Dinh dưỡng

### 4.10.1. Mục đích

Quản lý hồ sơ dinh dưỡng, tạo lộ trình ăn uống do AI sinh từ tài liệu RAG đã duyệt, theo dõi từng bữa ăn, ghi baseline/endline cân nặng và đánh giá cuối kỳ.

### 4.10.2. Giao diện và thao tác

- `NutritionProfile`: nhập thông tin cơ thể và mục tiêu dinh dưỡng.
- `NutritionCreate` (4 bước): 1) Hồ sơ của bạn; 2) Thiết lập mục tiêu dinh dưỡng (lấy sẵn từ hồ sơ); 3) Thời gian & nguồn tham khảo; 4) AI xem trước → lưu nháp → kích hoạt (nhập cân nặng + ảnh baseline).
- `NutritionDay` (`/nutrition/today`): các bữa của ngày, chọn 1 trong các món gợi ý, hoàn thành/bỏ qua bữa, hỏi AI, bỏ qua ngày.
- `NutritionRoadmaps`: danh sách lộ trình, lịch tháng, chi tiết ngày, kết thúc sớm, endline, xem đánh giá.
- Nhật ký bữa ăn (`meal_logs`): UI `MealScheduleCard` tồn tại nhưng **chưa được render** ở đâu – ghi nhận là "chưa nối giao diện".

### 4.10.3. Luồng FE

- `nutritionRoadmapService.profileCheck()` → `GET /nutrition/roadmap/profile-check`.
- `knowledgeDocuments()` → `GET /nutrition/knowledge-documents`.
- `preview(payload)` → `POST /nutrition/roadmaps/preview`.
- `create(payload)` → `POST /nutrition/roadmaps`.
- `list()` / `detail(id)` / `calendar(id, month, year)` / `day(id, date)` / `today()`.
- `activate(id, {weightKg, photo, note})` → `POST /nutrition/roadmaps/{id}/activate` (multipart).
- `selectMeal(mealId, optionId)` → `POST /nutrition/meals/{id}/select?optionId=`.
- `completeMeal(mealId)` → `POST /nutrition/meals/{id}/complete`.
- `skipMeal(mealId, reason)` → `POST /nutrition/meals/{id}/skip`.
- `skipDay(dayId, reason)` → `POST /nutrition/roadmap-days/{id}/skip`.
- `askMeal(mealId, question)` → `POST /nutrition/meals/{id}/ask`.
- `endline(id, {weightKg, photo, note})` → `POST /nutrition/roadmaps/{id}/endline`.
- `evaluate(id)` → `POST /nutrition/roadmaps/{id}/evaluate`.

### 4.10.4. API

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/v1/nutrition/roadmap/profile-check` | Kiểm tra hồ sơ đủ điều kiện |
| GET | `/api/v1/nutrition/knowledge-documents` | Tài liệu dinh dưỡng đã duyệt |
| POST | `/api/v1/nutrition/roadmaps/preview` | AI sinh bản xem trước |
| POST | `/api/v1/nutrition/roadmaps` | Tạo lộ trình nháp |
| GET | `/api/v1/nutrition/roadmaps` | Danh sách |
| GET | `/api/v1/nutrition/roadmaps/{id}` | Chi tiết |
| GET | `/api/v1/nutrition/roadmaps/{id}/calendar?month&year` | Lịch tháng |
| GET | `/api/v1/nutrition/roadmaps/{id}/days/{date}` | Ngày cụ thể |
| GET | `/api/v1/nutrition/today` | Ngày hôm nay của lộ trình đang dùng |
| POST | `/api/v1/nutrition/roadmaps/{id}/activate` | Kích hoạt (cân nặng + ảnh baseline) |
| POST | `/api/v1/nutrition/meals/{id}/select?optionId=` | Chọn món |
| POST | `/api/v1/nutrition/meals/{id}/complete` | Hoàn thành bữa |
| POST | `/api/v1/nutrition/meals/{id}/skip?reason=` | Bỏ qua bữa |
| POST | `/api/v1/nutrition/roadmap-days/{id}/skip?reason=` | Bỏ qua ngày |
| POST | `/api/v1/nutrition/meals/{id}/ask` | Hỏi AI về bữa |
| POST | `/api/v1/nutrition/meal-options/{id}/ask` | Hỏi AI về món |
| POST | `/api/v1/nutrition/roadmaps/{id}/end-early?reason=` | Kết thúc sớm |
| POST | `/api/v1/nutrition/roadmaps/{id}/endline` | Nộp cân nặng + ảnh cuối kỳ |
| POST | `/api/v1/nutrition/roadmaps/{id}/evaluate` | Sinh đánh giá AI |
| GET | `/api/v1/nutrition/roadmaps/{id}/evaluation` | Xem đánh giá đã lưu |
| GET | `/api/v1/nutrition/roadmaps/{id}/{baseline\|endline}-photo` | Tải ảnh riêng tư |

### 4.10.5. Luồng BE

`NutritionRoadmapController` → `NutritionRoadmapService`:
- `profileCheck`: kiểm tra hồ sơ có đủ trường (chiều cao, cân nặng, tuổi, giới, mục tiêu) và trả danh sách trường thiếu.
- `previewAndRemember`: dựng prompt có ngữ cảnh hồ sơ + tài liệu RAG dinh dưỡng đã duyệt + số ngày; gọi Gemini; lưu tạm (nháp đã nhớ) để bước `create` dùng lại.
- `create`: lưu cây lộ trình: `nutrition_roadmaps` → `nutrition_roadmap_days` → `nutrition_roadmap_meals` → `nutrition_meal_options`.
- `activate`: yêu cầu cân nặng + ảnh; lưu `nutrition_roadmap_baselines`, chuyển trạng thái `ACTIVE`; lộ trình ACTIVE trước đó bị đóng.
- `day`/`calendar`/`today`: đọc lịch; `today` tự tìm ngày theo ngày hệ thống trong lộ trình `ACTIVE`.
- `selectMeal`: kiểm tra món thuộc bữa của người dùng, lưu `selected_option_id`.
- `completeMeal`/`skipMeal`/`skipDay`: cập nhật dấu thời gian/buổi lý do; hoàn thành tính vào đánh giá.
- `askMeal`/`askOption`: RAG trên tài liệu dinh dưỡng + nội dung món, trả calo/đạm/béo/carb và gợi ý.
- `submitEndline`: lưu `nutrition_roadmap_endlines` (cân nặng + ảnh + ghi chú).
- `evaluate`: tổng hợp baseline/endline, phần trăm hoàn thành, món đã chọn, sinh JSON đánh giá lưu `nutrition_roadmap_evaluations`.
- Ảnh baseline/endline lưu trên đĩa/Cloudinary và chỉ phục vụ qua endpoint có xác thực.

### 4.10.6. Logic nghiệp vụ

- Ảnh cân nặng là dữ liệu riêng tư: kiểm tra chủ sở hữu, `Cache-Control: private, no-store`.
- Không cho kích hoạt hai lộ trình dinh dưỡng cùng lúc; lộ trình cũ được đóng khi kích hoạt lộ trình mới.
- Với chế độ "hôm nay tự động", khi bỏ qua ngày mà UI không có id ngày cụ thể, ứng dụng gửi `dayId = 0` (hạn chế được ghi nhận ở Chương 6).
- AI chỉ tư vấn dựa trên tài liệu đã duyệt; kết quả đánh giá là tham khảo, không thay thế bác sĩ.

### 4.10.7. Truy xuất / lưu trữ

`nutrition_roadmaps`, `nutrition_roadmap_days`, `nutrition_roadmap_meals`, `nutrition_meal_options`, `nutrition_roadmap_baselines`, `nutrition_roadmap_endlines`, `nutrition_roadmap_evaluations`, `nutrition_roadmap_documents`, `kb_documents`/`kb_chunks` (nguồn RAG), `user_profiles` (hồ sơ dinh dưỡng).

### 4.10.8. Kết quả trả về

- `profileCheck`: `{ready, missingFields[]}`.
- `preview`: cấu trúc ngày/bữa/món gợi ý + thông tin calo.
- `today`/`day`: danh sách bữa với món đang chọn, trạng thái hoàn thành/bỏ qua.
- `evaluate`: JSON đánh giá (nhận xét, thay đổi cân nặng, phần trăm tuân thủ, gợi ý).

### 4.10.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as NutritionCreate
    participant SVC as nutritionRoadmapService
    participant CT as NutritionRoadmapController
    participant SV as NutritionRoadmapService
    participant RAG as KnowledgeRag
    participant AI as GeminiClient
    participant DB as MySQL
    U->>FE: mở tạo lộ trình
    FE->>SVC: profileCheck()
    SVC->>CT: GET /nutrition/roadmap/profile-check
    CT->>SV: profileCheck(userId)
    SV-->>FE: ready + missingFields
    U->>FE: chọn thời lượng, tài liệu, bấm xem trước
    FE->>SVC: preview(payload)
    SVC->>CT: POST /nutrition/roadmaps/preview
    CT->>SV: previewAndRemember(userId, payload)
    SV->>RAG: truy xuất tài liệu dinh dưỡng đã duyệt
    RAG-->>SV: các đoạn liên quan
    SV->>AI: prompt có ngữ cảnh
    AI-->>SV: JSON lộ trình
    SV-->>FE: preview
    U->>FE: lưu nháp, kích hoạt (cân nặng + ảnh)
    FE->>SVC: create() + activate(id, weight, photo)
    SVC->>CT: POST /roadmaps; POST /roadmaps/{id}/activate
    CT->>SV: create + activate
    SV->>DB: nutrition_roadmaps ACTIVE, days, meals, options, baseline
    SV-->>FE: chi tiết lộ trình đã kích hoạt
```

---

## 4.11. Module 10 – Trợ lý AI và Coach chat

### 4.11.1. Mục đích

Cung cấp hội thoại AI có ngữ cảnh (Coach tư vấn tập luyện/dinh dưỡng) và trợ lý cá nhân có thể đọc tài liệu riêng của người dùng (PDF/văn bản).

### 4.11.2. Giao diện và thao tác

- `Coach`: khung chat, danh sách chủ đề (thread), lịch sử, đề xuất đổi lịch (xác nhận/từ chối).
- `Assistant`: chat với trợ lý cá nhân; tải lên tài liệu riêng, chỉnh sửa văn bản, xem nội dung, thử lại khi lỗi xử lý, xóa tài liệu.

### 4.11.3. Luồng FE

- Coach: `coachService.chat(message)` → `POST /coach/chat`; `chatThreads()` → `GET /coach/chat/threads`; `chatHistory(threadId)` → `GET /coach/chat/{threadId}`; xóa thread → `DELETE /coach/chat/{threadId}`.
- Đổi lịch: `POST /coach/reschedules/preview`, `POST /coach/reschedules/{previewId}/confirm`, `POST /coach/reschedules/{previewId}/reject`, `GET /coach/reschedules/history`.
- Trợ lý cá nhân: `GET/PUT /personal-assistant/profile`, `GET/POST /personal-assistant/documents[/pdf|/text]`, `GET/PUT /personal-assistant/documents/{id}/content`, `PATCH /personal-assistant/documents/{id}`, `POST /personal-assistant/documents/{id}/retry`, `DELETE /personal-assistant/documents/{id}`, `POST /personal-assistant/chat`, `GET/DELETE /personal-assistant/threads/{threadId}`.

### 4.11.4. API

| Method | Endpoint |
|---|---|
| POST | `/api/v1/coach/chat` |
| GET | `/api/v1/coach/chat/threads` |
| GET | `/api/v1/coach/chat/{threadId}` |
| DELETE | `/api/v1/coach/chat/{threadId}` |
| POST | `/api/v1/coach/reschedules/preview` |
| POST | `/api/v1/coach/reschedules/{previewId}/confirm` |
| POST | `/api/v1/coach/reschedules/{previewId}/reject` |
| GET | `/api/v1/coach/reschedules/history?roadmapId=` |
| GET/PUT | `/api/v1/personal-assistant/profile` |
| GET/POST | `/api/v1/personal-assistant/documents`, `/documents/pdf`, `/documents/text` |
| GET/PUT/PATCH/DELETE | `/api/v1/personal-assistant/documents/{id}`… |
| POST | `/api/v1/personal-assistant/chat` |
| GET/DELETE | `/api/v1/personal-assistant/threads/{threadId}` |

### 4.11.5. Luồng BE

- `GeminiCoachController` → `ConversationService`: lưu tin nhắn `coach_chat_messages`, dựng ngữ cảnh từ hồ sơ/lộ trình đang dùng, gọi Gemini, ghi trả lời. Có giới hạn tần suất (`CoachChatRateLimitException` → 429).
- `PlanRescheduleController` → `PlanRescheduleService`: AI đề xuất đổi lịch, lưu `plan_reschedule_previews`; confirm áp dụng thay đổi vào `roadmap_plan_slots`; reject đánh dấu từ chối.
- `PersonalAssistantController` → `PersonalAssistantService`, `PersonalKnowledgeDocumentService`: lưu profile, nạp tài liệu (Tika trích văn bản, chia đoạn, lưu `personal_knowledge_documents`/`personal_knowledge_chunks`), RAG khi chat, lưu `personal_assistant_messages`.

### 4.11.6. Logic nghiệp vụ

- Mọi thread/tài liệu đều thuộc người dùng hiện tại; kiểm tra chủ sở hữu trước khi đọc/xóa.
- Tài liệu cá nhân xử lý bất đồng bộ (trạng thái xử lý), có `retry` khi thất bại.
- Chat bị giới hạn tần suất để tránh lạm dụng chi phí AI.
- Đề xuất đổi lịch chỉ có hiệu lực khi người dùng xác nhận.

### 4.11.7. Truy xuất / lưu trữ

`coach_chat_messages`, `plan_reschedule_previews`, `personal_assistant_profiles`, `personal_assistant_messages`, `personal_knowledge_documents`, `personal_knowledge_chunks`.

### 4.11.8. Kết quả trả về

Câu trả lời AI kèm threadId; danh sách thread; đề xuất đổi lịch kèm diff giờ/ngày; danh sách tài liệu cá nhân và trạng thái xử lý.

### 4.11.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as Coach
    participant SVC as coachService
    participant CT as GeminiCoachController
    participant CV as ConversationService
    participant AI as GeminiClient
    participant DB as coach_chat_messages
    U->>FE: nhập câu hỏi
    FE->>SVC: chat(message)
    SVC->>CT: POST /coach/chat
    CT->>CV: reply(userId, request)
    CV->>CV: kiểm tra giới hạn tần suất
    CV->>DB: insert tin nhắn người dùng
    CV->>AI: ngữ cảnh hồ sơ + lộ trình + lịch sử
    AI-->>CV: câu trả lời
    CV->>DB: insert tin nhắn trả lời
    CV-->>FE: CoachChatResponse
    FE->>FE: hiển thị trong thread
```

---

## 4.12. Module 11 – Chuông thông báo

### 4.12.1. Mục đích

Thông báo cho người dùng và bác sĩ các sự kiện quan trọng (yêu cầu duyệt mới, tin nhắn mới, trạng thái lộ trình) qua REST và WebSocket.

### 4.12.2. Giao diện và thao tác

`NotificationBell`: hiển thị số chưa đọc, danh sách thông báo, đánh dấu đã đọc từng cái hoặc tất cả, bấm vào để mở màn hình liên quan.

### 4.12.3. Luồng FE

- `GET /notifications` (danh sách), `GET /notifications/unread-count`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`.
- Kết nối WebSocket tới `/ws/notifications?token=<jwt>` để nhận sự kiện đẩy; khi có sự kiện, danh sách được refetch.

### 4.12.4. API

| Method | Endpoint |
|---|---|
| GET | `/api/v1/notifications` |
| GET | `/api/v1/notifications/unread-count` |
| PATCH | `/api/v1/notifications/{id}/read` |
| POST | `/api/v1/notifications/read-all` |
| WS | `/ws/notifications` |

### 4.12.5. Luồng BE

`NotificationController` → `NotificationService` ghi/đọc `app_notifications` theo `user_id`; khi service nghiệp vụ tạo sự kiện (ví dụ `DiseaseRiskAssessmentService.submit` tạo yêu cầu bác sĩ), `NotificationService` lưu bản ghi và `NotificationSocketHandler` (`extends TextWebSocketHandler`) gửi tới phiên đang mở.

### 4.12.6. Logic nghiệp vụ

- Chỉ chủ sở hữu thông báo được đánh dấu đã đọc.
- Link trong thông báo gồm `link_type` + `link_id` để FE mở đúng màn hình.
- WebSocket xác thực bằng JWT trong query khi bắt tay.

### 4.12.7. Truy xuất / lưu trữ

`app_notifications` (cột: `user_id`, nội dung, `link_type`, `link_id`, `read_at`, `created_at`).

### 4.12.8. Kết quả trả về

Danh sách thông báo kèm trạng thái đã đọc; số chưa đọc.

### 4.12.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    participant FE as NotificationBell
    participant CT as NotificationController
    participant SV as NotificationService
    participant WS as NotificationSocketHandler
    participant DB as app_notifications
    participant EV as DiseaseRiskAssessmentService
    FE->>CT: GET /notifications/unread-count
    CT->>SV: unreadCount(userId)
    SV->>DB: count where read_at is null
    SV-->>FE: số chưa đọc
    EV->>SV: push(userId, "Yêu cầu bác sĩ mới", linkId)
    SV->>DB: insert notification
    SV->>WS: send đến phiên đang mở
    WS-->>FE: sự kiện JSON
    FE->>CT: GET /notifications (refetch)
    CT->>SV: list(userId)
    SV->>DB: select ...
    SV-->>FE: danh sách
```

---

## 4.13. Module 12 – Cổng bác sĩ

### 4.13.1. Mục đích

Cho bác sĩ xử lý các yêu cầu duyệt lộ trình được chuyển tới, trao đổi với người dùng, điều chỉnh lịch, cập nhật chính sách bệnh và quản lý kho tri thức.

### 4.13.2. Giao diện và thao tác

- `app/doctor/dashboard`: thống kê số yêu cầu chờ/đang xử lý/đã xong, trạng thái online.
- `app/doctor/reviews`: hàng chờ, lọc theo trạng thái; mở chi tiết yêu cầu: hồ sơ, bệnh lý, 3 phương án, lịch ngày.
- Trong chi tiết: bấm Bắt đầu, xem/sửa lịch (tay hoặc nhờ AI), nhắn tin với người dùng, đưa quyết định.
- `app/doctor/diseases`: danh mục bệnh, chỉnh chính sách (mức nghiêm trọng, có cần bác sĩ), xem lịch sử thay đổi.
- `app/doctor/knowledge`: kho tri thức.

### 4.13.3. Luồng FE

- `doctorService.dashboard()` → `GET /doctor/dashboard`.
- `doctorService.reviews(status)` → `GET /doctor/reviews?status=`.
- `doctorService.startReview(id)` → `POST /doctor/reviews/{id}/start`.
- `doctorService.decide(id, payload)` → `POST /doctor/reviews/{id}/decision`.
- `doctorService.sendMessage(id, message)` → `POST /doctor/reviews/{id}/messages`.
- `doctorService.roadmapDays(requestId)` → `GET /coach/roadmap/request/{requestId}/days/doctor`.
- `doctorService.editDays(requestId, days)` → `PUT /coach/roadmap/request/{requestId}/days/doctor`.
- `doctorService.aiReviseDays(requestId, instruction)` → `POST /coach/roadmap/request/{requestId}/days/doctor/ai`.
- `doctorService.diseases(q, severity, doctorRequired)` → `GET /doctor/diseases`.
- `doctorService.updatePolicy(id, payload)` → `PATCH /doctor/diseases/{id}/policy`.
- `doctorService.policyHistory(id)` → `GET /doctor/diseases/{id}/policy-history`.
- `doctorService.heartbeat()` → `POST /doctor/heartbeat`.

### 4.13.4. API

| Method | Endpoint |
|---|---|
| GET | `/api/v1/doctor/dashboard` |
| GET | `/api/v1/doctor/reviews?status=` |
| POST | `/api/v1/doctor/reviews/{id}/start` |
| POST | `/api/v1/doctor/reviews/{id}/decision` |
| POST | `/api/v1/doctor/reviews/{id}/messages` |
| GET/PUT | `/api/v1/coach/roadmap/request/{requestId}/days/doctor` |
| POST | `/api/v1/coach/roadmap/request/{requestId}/days/doctor/ai` |
| GET | `/api/v1/doctor/diseases`, `/diseases/{id}/policy-history` |
| PATCH | `/api/v1/doctor/diseases/{id}/policy` |
| POST | `/api/v1/doctor/heartbeat` |

### 4.13.5. Luồng BE

`DoctorController` → `DoctorPortalService`, `DiseaseRiskAssessmentService`:
- `dashboard`: đếm yêu cầu theo trạng thái được gán cho bác sĩ, số bác sĩ online.
- `requests`: lọc `doctor_review_requests` theo `assigned_doctor_id` và trạng thái.
- `startReview`: chuyển `PENDING` → `IN_REVIEW`, ghi `assigned_at`/thời điểm bắt đầu.
- `decide`: cập nhật trạng thái (`APPROVED`/`REJECTED`/`NEED_MORE_INFO`/`REVISION`), lưu `doctor_reviews` (ghi chú có cấu trúc/không), gửi thông báo cho người dùng; phê duyệt cho phép người dùng kích hoạt qua `/roadmap/approved/{requestId}/activate`.
- `sendMessage`: lưu `review_messages` (vai trò gửi), thông báo bên kia.
- Sửa lịch: backend giữ nguyên giờ/thứ/ngày/số phút người dùng đã chọn, chỉ cho phép đổi nội dung bài tập/món ăn.
- `heartbeat`: cập nhật thời điểm online của bác sĩ, sau đó gán các yêu cầu đang chờ cho bác sĩ vừa online.

### 4.13.6. Logic nghiệp vụ

- Chỉ bác sĩ được phân công mới xử lý yêu cầu.
- Bác sĩ không thể thay đổi khung giờ người dùng đã chọn.
- Mọi thay đổi chính sách bệnh đều được lưu vết vào `disease_policy_audits`.

### 4.13.7. Truy xuất / lưu trữ

`doctor_profiles`, `doctor_review_requests`, `doctor_reviews`, `review_messages`, `doctor_diseases`, `disease_policy_audits`, `roadmap_plan_slots` (sửa lịch), `app_notifications`.

### 4.13.8. Kết quả trả về

Dashboard số liệu; danh sách yêu cầu kèm thông tin người dùng, bệnh lý, trạng thái; quyết định đã lưu; tin nhắn mới.

### 4.13.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor D as Bác sĩ
    participant FE as doctor/reviews
    participant SVC as doctorService
    participant CT as DoctorController
    participant PS as DoctorPortalService
    participant RS as DiseaseRiskAssessmentService
    participant DB as MySQL
    participant WS as WebSocket
    D->>FE: mở hàng chờ
    FE->>SVC: reviews('PENDING')
    SVC->>CT: GET /doctor/reviews?status=PENDING
    CT->>PS: requests(doctorId, 'PENDING')
    PS->>DB: select doctor_review_requests
    PS-->>FE: danh sách
    D->>FE: bấm Bắt đầu
    FE->>SVC: startReview(id)
    SVC->>CT: POST /doctor/reviews/{id}/start
    CT->>PS: startReview(id, doctorId)
    PS->>DB: status = IN_REVIEW
    D->>FE: nhắn tin bổ sung
    FE->>SVC: sendMessage(id, msg)
    SVC->>CT: POST /doctor/reviews/{id}/messages
    CT->>PS: sendMessage(...)
    PS->>DB: insert review_messages
    PS->>WS: thông báo cho người dùng
    D->>FE: bấm Phê duyệt
    FE->>SVC: decide(id, APPROVED)
    SVC->>CT: POST /doctor/reviews/{id}/decision
    CT->>PS: decide(...)
    PS->>DB: status = APPROVED + doctor_reviews
    PS->>WS: thông báo kết quả
```

---

## 4.14. Module 13 – Cổng quản trị

### 4.14.1. Mục đích

Quản lý người dùng, danh mục bệnh, thư viện bài tập, bộ môn thể thao và kho tri thức RAG.

### 4.14.2. Giao diện và thao tác

- `admin/dashboard`: tổng số người dùng, bác sĩ online, số tài liệu, lộ trình đang chạy.
- `admin/users`: tìm kiếm, lọc vai trò/trạng thái, khóa/mở khóa, đổi vai trò.
- `admin/diseases`: danh mục bệnh (thêm/sửa/xóa, bật/tắt).
- `admin/exercises`: thư viện bài tập.
- `admin/sports`: danh mục bộ môn.
- `admin/knowledge`: tải lên tài liệu, duyệt/từ chối, gắn bệnh/bộ môn, xem thống kê, tải file gốc.

### 4.14.3. Luồng FE

- `adminService.users(q, role, enabled)` → `GET /admin/users`.
- `adminService.dashboard()` → `GET /admin/users/dashboard`.
- `adminService.updateStatus(id, enabled)` → `PATCH /admin/users/{id}/status?enabled=`.
- `adminService.updateRole(id, role)` → `PATCH /admin/users/{id}/role?role=`.
- `exerciseAdminService` → `/admin/exercises/**`; `sportAdminService` → `/admin/sports/**`; `knowledgeAdminService` → `/admin/knowledge/**`.

### 4.14.4. API

| Method | Endpoint |
|---|---|
| GET | `/api/v1/admin/users?q&role&enabled` |
| GET | `/api/v1/admin/users/dashboard` |
| PATCH | `/api/v1/admin/users/{id}/status?enabled=` |
| PATCH | `/api/v1/admin/users/{id}/role?role=` |
| CRUD | `/api/v1/admin/exercises/**` |
| CRUD | `/api/v1/admin/sports/**` |
| CRUD | `/api/v1/admin/diseases/**` |
| GET/POST/DELETE | `/api/v1/admin/knowledge/**` |

### 4.14.5. Luồng BE

- `AdminController` → `UserMapper` (MyBatis truy vấn `tbl_users`), `DoctorProfileRepository`, `KnowledgeDocumentRepository`, `RoadmapRecordRepository` cho dashboard.
- `AdminKnowledgeController` → `KnowledgeBaseService`: upload tài liệu (multipart), trích văn bản bằng Tika, chia đoạn, sinh embedding, lưu `kb_documents`, `kb_chunks`, `kb_chunk_embeddings`, ghi `kb_audit_logs`; duyệt/từ chối; gắn bệnh/bộ môn; archive/xóa vĩnh viễn.
- `AdminExerciseController`, `AdminSportController`, `AdminDiseaseController`: CRUD `exercise_catalog`, `sport_catalog`, `doctor_diseases`.

### 4.14.6. Logic nghiệp vụ

- Không thể khóa tài khoản quản trị viên.
- Đổi vai trò sang `ROLE_DOCTOR` tự tạo `doctor_profiles` tương ứng.
- Tài liệu tri thức phải có xác nhận bản quyền (`rightsConfirmed`) trước khi lưu.
- Tài liệu chỉ dùng được cho AI khi đã `APPROVED` và đang `active`.

### 4.14.7. Truy xuất / lưu trữ

`tbl_users`, `doctor_profiles`, `doctor_diseases`, `exercise_catalog`, `sport_catalog`, `kb_documents`, `kb_chunks`, `kb_chunk_embeddings`, `kb_categories`, `kb_audit_logs`, `roadmaps`.

### 4.14.8. Kết quả trả về

Danh sách người dùng đã lọc; số liệu dashboard; tài liệu tri thức kèm trạng thái xử lý/duyệt.

### 4.14.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor A as Quản trị viên
    participant FE as admin/users
    participant SVC as adminService
    participant CT as AdminController
    participant MP as UserMapper
    participant DB as tbl_users
    A->>FE: nhập từ khóa, chọn vai trò
    FE->>SVC: users(q, role, enabled)
    SVC->>CT: GET /admin/users?q&role&enabled
    CT->>MP: findAdminUsers(q, role, enabled)
    MP->>DB: SELECT ... WHERE ...
    DB-->>MP: rows
    MP-->>CT: danh sách
    CT-->>FE: DefaultRes{200, data}
    A->>FE: bấm khóa tài khoản
    FE->>SVC: updateStatus(id, false)
    SVC->>CT: PATCH /admin/users/{id}/status?enabled=false
    CT->>MP: updateEnabled(id, false)
    MP->>DB: UPDATE tbl_users SET enable = ...
```

---

## 4.15. Module 14 – Tiến độ và hồ sơ cá nhân

### 4.15.1. Mục đích

Tổng hợp số liệu tiến độ (cân nặng, hoàn thành lộ trình) và quản lý hồ sơ/cài đặt cá nhân.

### 4.15.2. Giao diện và thao tác

- `Progress`: biểu đồ cân nặng, số buổi đã hoàn thành, phần trăm lộ trình.
- `Profile`: thông tin tài khoản, chỉ số cơ thể, liên kết tới các cài đặt, đăng xuất.
- `PersonalSettings`: mục tiêu, lịch rảnh, thiết bị, thói quen.

### 4.15.3. Luồng FE

- `progressService.summary()` → `GET /progress/summary`.
- `progressService.checkin(...)` / `weight(...)` → `/progress/**`.
- `profileService.getMe()` → `GET /profiles/me`.
- Đăng xuất: `useUserStore.logout()` (xóa token cục bộ, `navigationService.replace('Login')`).

### 4.15.4. API

| Method | Endpoint |
|---|---|
| GET | `/api/v1/progress/summary` |
| POST/GET | `/api/v1/progress/**` (check-in, cân nặng) |
| GET | `/api/v1/profiles/me` |

### 4.15.5. Luồng BE

`ProgressController` → `ProgressService` tổng hợp từ `weight_logs`, `daily_checkins`, `roadmap_plan_slots`; `ProfileController` → `ProfileService` đọc `user_profiles`.

### 4.15.6. Logic nghiệp vụ

- Số liệu chỉ của người dùng hiện tại.
- Mỗi ngày một check-in (ràng buộc duy nhất theo ngày), cân nặng ghi theo mốc thời gian.

### 4.15.7. Truy xuất / lưu trữ

`weight_logs`, `daily_checkins`, `roadmap_plan_slots`, `user_profiles`.

### 4.15.8. Kết quả trả về

Tóm tắt tiến độ (cân nặng hiện tại, chênh lệch, số buổi hoàn thành, phần trăm) và hồ sơ cá nhân.

### 4.15.9. Biểu đồ tuần tự

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant FE as Progress
    participant SVC as progressService
    participant CT as ProgressController
    participant SV as ProgressService
    participant DB as MySQL
    U->>FE: mở màn tiến độ
    FE->>SVC: summary()
    SVC->>CT: GET /progress/summary
    CT->>SV: summary(userId)
    SV->>DB: weight_logs, daily_checkins, roadmap_plan_slots
    DB-->>SV: số liệu
    SV-->>FE: {currentWeight, delta, completedSlots, percent}
    FE->>FE: vẽ biểu đồ
```

---

## 4.16. Tổng hợp các phần "chưa nối giao diện" (chỉ ghi nhận, không phải chức năng chính)

| Thành phần | Trạng thái thực tế |
|---|---|
| `ReschedulePlanner.tsx` | Có mã nhưng không được import/render; đổi lịch thực tế được thực hiện qua chat Coach |
| `MealScheduleCard.tsx`, `MealRecipeSection.tsx` | Dựng cho ghi nhật ký bữa ăn bằng ảnh nhưng không hiển thị ở màn nào |
| `coachService.evaluateDay`, `dailyReviewHistory`, `acceptDailyReview`, `rejectDailyReview` | Đã khai báo API và backend có `daily_ai_reviews`, nhưng chưa có màn hình gọi |
| `RunningCardio` | Chạy hoàn toàn cục bộ, không đồng bộ backend |
| `FitnessHome`, `ActiveWorkout` + `workoutEngine` | Chạy offline, lưu `workout_engine_state_v1` trong AsyncStorage |
| `Scan.tsx`, `Workout.tsx` | Gửi bộ điểm khớp mẫu; backend chỉ hỗ trợ đếm rep bài `squat` |
| `/daily-plans/**`, `/daily-plans/today/meals/analyze` | Backend có, FE chưa nối màn phân tích bữa ăn |

---


# CHƯƠNG 5. KIỂM THỬ VÀ ĐÁNH GIÁ

## 5.1. Mục tiêu và phạm vi kiểm thử

Kiểm thử nhằm chứng minh ba tầng của hệ thống hoạt động đúng và phối hợp đúng: (1) thành phần giao diện FE render và phản ứng đúng với thao tác; (2) service FE gọi đúng API và xử lý đúng dữ liệu; (3) service/controller BE thực thi đúng quy tắc nghiệp vụ và truy vấn dữ liệu. Phạm vi gồm kiểm thử đơn vị (unit), kiểm thử thành phần giao diện (component), kiểm thử tích hợp API – DB, cùng các kiểm tra tĩnh (TypeScript, ESLint).

## 5.2. Môi trường và công cụ

| Vế | Công cụ | Ghi chú |
|---|---|---|
| FE | Jest 30, `jest-expo`, React Native Testing Library | Chạy `npm test`, có thể kèm `--ci` |
| FE tĩnh | `tsc --noEmit`, ESLint | `npm run check` gộp typecheck + test |
| BE | JUnit 5, Spring Boot Test, Mockito, Gradle | Chạy `gradlew test`, `cleanTest test` |
| Tích hợp | `BackendApiSmokeIT` với MySQL 8 thật (Docker, DB riêng `health_assistant_qa`) | Biến `ASSISTANT_INTEGRATION_DB_URL` |

## 5.3. Chiến lược kiểm thử

```mermaid
flowchart BT
    E2E["E2E trên thiết bị thật<br/>(chưa chạy)"]
    INT["Tích hợp API + MySQL<br/>BackendApiSmokeIT"]
    COMP["Component test<br/>React Native Testing Library"]
    UNIT["Unit test<br/>service BE, utils FE"]
    STATIC["Kiểm tra tĩnh<br/>tsc, ESLint"]
    STATIC --> UNIT --> COMP --> INT --> E2E
```

Chiến lược chọn theo mức độ rủi ro: quy tắc nghiệp vụ an toàn (định tuyến bệnh, chống chỉ định, giới hạn ảnh, quyền sở hữu) được ưu tiên test đơn vị BE; luồng giao diện phức tạp (wizard, màn buổi tập, hội thoại bác sĩ) được test thành phần FE; kết nối thật API–DB được xác minh bằng smoke test tích hợp.

## 5.4. Bộ kiểm thử của dự án

### 5.4.1. Phía Frontend

Mã nguồn có 45 tệp kiểm thử (`.test.ts`/`.test.tsx`) trải rộng các module, tiêu biểu:

| Nhóm | Tệp kiểm thử |
|---|---|
| Giao tiếp API | `src/api/client.test.ts`, `src/api/services/services.test.ts` |
| Phiên đăng nhập | `src/stores/user.test.ts`, `src/features/Auth/pages/Login.test.tsx`, `__tests__/role-routing.test.tsx` |
| Hồ sơ & tiện ích | `src/utils/profileCompletion.test.ts`, `src/features/Health/utils/nutritionProfile.test.ts`, `src/utils/roadmapReadiness.test.ts` |
| Lộ trình | `Roadmap.test.tsx`, `RoadmapDetail.test.tsx`, `RoadmapToday.test.tsx`, `RoadmapDayDetail.test.tsx`, `RoadmapDaySchedule.test.tsx`, `roadmapWizard.utils.test.ts` |
| Buổi tập | `SlotActionList.test.tsx`, `SlotActivitySummary.test.tsx`, `RunEvidencePanel.test.tsx`, `ApprovedPlanModal.test.tsx` |
| Dinh dưỡng | `NutritionCreate.test.tsx`, `NutritionProfile.test.tsx`, `NutritionAiChatModal.test.tsx`, `MealRecipeSection.test.tsx` |
| Gym/Workout | `workoutEngine.test.ts`, `FitnessHome.test.tsx`, `ActiveWorkout.test.tsx`, `GymCoachModal.test.tsx` |
| Bác sĩ | `Dashboard.test.tsx`, `ReviewDetail.test.tsx`, `DoctorChatThread.test.tsx`, `DoctorRequestStatusCard.test.tsx`, `doctorReview.test.ts` |
| Quản trị | `Diseases.test.tsx`, `Sports.test.tsx`, `ExerciseLibrary.test.tsx`, `Dashboard.test.tsx`, `AdminNavBar.test.tsx` |
| Thông báo/khác | `NotificationBell.test.tsx`, `useSports.test.tsx`, `sessionCache.test.ts`, `formFile.test.ts` |

### 5.4.2. Phía Backend

Mã nguồn có hơn 50 tệp kiểm thử JUnit, tiêu biểu theo module:

| Module | Tệp kiểm thử |
|---|---|
| Lộ trình | `RoadmapLifecycleServiceTest`, `RoadmapPreviewServiceTest`, `RoadmapPlanSlotServiceTest`, `RoadmapDayPlanServiceTest`, `RoadmapVerificationServiceTest`, `RoadmapEvaluationServiceTest`, `RoadmapKnowledgeServiceTest`, `WorkoutStrategyTest` |
| Bác sĩ | `DiseaseRiskAssessmentServiceTest`, `DoctorPortalServiceTest`, `ReviewChatServiceTest`, `DoctorRevisionServiceTest` |
| Gym/Workout | `GymWorkoutSessionFlowTest`, `GymWorkoutPhotoLimitTest`, `GymExerciseSafetyTest`, `GymSessionRequestValidationTest`, `WorkoutSessionRepositoryQueryTest` |
| Hoạt động GPS | `ActivitySessionServiceTest` |
| Dinh dưỡng | `NutritionRoadmapAiServiceAskTest`, `DiseaseFoodGuardTest`, `NutritionMealServiceTest` |
| Trợ lý AI | `GeminiClientTest`, `CoachChatServiceTest`, `CoachChatConversationServiceTest`, `PersonalAssistantServiceTest`, `PlanRescheduleServiceTest` |
| Tư thế | `PostureAssessmentServiceTest`, `PostureImageAssessmentTest` |
| Tài khoản | `UserServiceImplTest`, `OtpServiceTest`, `OtpRateLimitServiceTest` |
| Tri thức | `KnowledgeModuleScopeTest`, `KnowledgeReferenceServiceTest`, `KnowledgeBaseServiceSportTest` |
| Tích hợp | `BackendApiSmokeIT` |

## 5.5. Kết quả kiểm thử (theo báo cáo có thật của dự án)

Các số liệu dưới đây được trích nguyên từ báo cáo kiểm thử trong `docs/testing`:

| Nguồn | Thời điểm | Backend | Frontend | Kết luận |
|---|---|---|---|---|
| `TEST-REPORT.md` (đợt 1) | 09/12/2026 | 176 test, 0 fail, 2 skip (43 suite) | 204/204 PASS (24 suite) | PASS WITH WARNINGS |
| `TEST-REPORT.md` (đợt bổ sung) | 10/12/2026 | 188 test, 0 fail, 2 skip (45 suite) | 212/212 PASS (24 suite) | PASS WITH WARNINGS |
| Tích hợp API–DB | 09/12/2026 | `BackendApiSmokeIT`: 2/2 PASS trên MySQL 8 thật (Docker) | – | PASS |
| `reports/ROADMAP-TEST-REPORT.md` | 20/12/2026 | `gradlew test` PASS; 7 test trong `RoadmapLifecycleServiceTest` | 310 test PASS (40 suite) | PASS WITH WARNINGS |

Lệnh đã chạy (trích từ báo cáo):
- `cd HealthAssistantProject && .\gradlew.bat cleanTest test` → `BUILD SUCCESSFUL`.
- `$env:ASSISTANT_INTEGRATION_DB_URL="jdbc:mysql://localhost:3306/health_assistant_qa?..."; .\gradlew.bat test --tests "health_assistant.integration.BackendApiSmokeIT"` → `BUILD SUCCESSFUL`.
- `cd heathreact && npm test -- --ci` → PASS.
- `npx tsc --noEmit` → không lỗi.

## 5.6. Truy vết yêu cầu tiêu biểu

| Yêu cầu / quy tắc | Kiểm thử | Kết quả |
|---|---|---|
| Lộ trình mới tạo bản ghi mới, lộ trình cũ `PAUSED` | `RoadmapLifecycleServiceTest.activationCreatesBrandNewRecordAndPausesPreviousPlan` | PASS |
| "Tạo lộ trình tiếp theo" tạo con của lộ trình đã hoàn thành | `nextRoadmapFromCompletedParentCreatesChildRecordInsteadOfMerging`, `nextRoadmapRequiresCompletedParent`, `nextRoadmapRejectedWhenParentAlreadyHasChild` | PASS |
| Không còn trạng thái `ARCHIVED` | Grep toàn bộ `src` BE/FE | PASS |
| Nút kích hoạt không hiện với lộ trình hoàn thành/đang chờ bác sĩ | FE test `Roadmap.test.tsx` | PASS |
| Quyền sở hữu buổi tập (chống IDOR) | `GymWorkoutSessionFlowTest`, `GymWorkoutPhotoLimitTest` | PASS |
| Giới hạn 10 ảnh + cooldown | `GymWorkoutPhotoLimitTest` | PASS |
| Định tuyến rủi ro bệnh lý | `DiseaseRiskAssessmentServiceTest` | PASS |
| Bắt buộc `roadmapId` và `planSlotId` cùng có hoặc cùng không | `GymSessionRequestValidationTest` | PASS |
| Vòng đời buổi tập, giới hạn bỏ qua | `RoadmapPlanSlotServiceTest` | PASS |

## 5.7. Lỗi đã phát hiện và khắc phục

| ID | Mức | Vị trí | Mô tả & cách sửa |
|---|---|---|---|
| BUG-01 | MEDIUM | `ProgressBar.tsx`, `CircularProgress.tsx`, `Skeleton.tsx`, `TypingIndicator.tsx` | Đọc `ref.current` trong render; sửa bằng `useState(() => new Animated.Value(...))` |
| BUG-02 | MEDIUM | `useDebounce.ts`, `performance.ts` | Debounce không hủy timer khi unmount; sửa bằng `.cancel()` + `useMemo` dọn dẹp |
| BUG-06 | HIGH | `OtpRateLimitBucketRepository.createIfMissing` | Thiếu `row_version = 0` khi insert → optimistic lock thất bại → signup/forgot-password trả 500; đã thêm giá trị mặc định |
| BUG-08 | MEDIUM | `workoutEngine.sessionsThisWeek` | Đếm cả buổi chưa hoàn thành/thuộc tuần khác; sửa chỉ đếm `Completed` trong tuần hiện tại |
| BUG-09 | MEDIUM | `workoutEngine.validSessionsFor` | Set âm/NaN lọt vào phân tích tăng tải; sửa bằng `isValidSet` |
| BUG-12 | HIGH | `GymWorkoutService.start` | Truyền thiếu một trong `roadmapId`/`slotId` gây null hoặc bỏ qua kiểm tra quyền; sửa bắt buộc cả hai hoặc không có |
| BUG-13 | MEDIUM | `ActiveWorkout.tsx` | RPE dùng chung cho mọi set, cho phép set không hợp lệ; sửa RPE theo từng set |

Lỗi HIGH về "Tạo lộ trình tiếp theo" ghép vào lộ trình cha (thay vì tạo con) và lỗi lộ trình nháp bị `ARCHIVED` trong `ROADMAP-TEST-REPORT.md` cũng đã được sửa bằng cách tạo bản ghi mới với `previousRoadmapId = cha` trong `RoadmapLifecycleService.activate(...)`.

## 5.8. Đánh giá

**Ưu điểm**
- Tầng nghiệp vụ BE có độ phủ kiểm thử tốt ở các quy tắc an toàn (bệnh lý, chống chỉ định, quyền sở hữu, giới hạn).
- FE có 45 tệp test phủ hầu hết màn hình quan trọng, kể cả routing theo vai trò và lớp giao tiếp API.
- Có smoke test tích hợp chạy trên MySQL thật, kiểm chứng cả chuỗi FE–BE–DB ở mức API.
- Các lỗi nghiêm trọng được phát hiện và sửa có bằng chứng (BUG-06, BUG-12, lỗi nhánh lộ trình).

**Hạn chế**
- Chưa có kiểm thử E2E tự động trên thiết bị thật (Android/iOS) hay trình duyệt thật do môi trường không có emulator và bước chọn ảnh tư thế trong wizard chưa automation được.
- Luồng duyệt bác sĩ cho lộ trình con chưa chạy E2E vì tài khoản bác sĩ seed không đăng nhập được trong môi trường Docker của đợt kiểm thử.
- Một số module workout mới (Progressive Overload backend, Recovery/Safety Hold, Plan Version, Set Result) chưa được triển khai ở BE nên chưa thể nghiệm thu đầy đủ.
- ESLint còn vi phạm ở `RunningCardio.tsx` (đọc ref khi render) – code có sẵn, cần refactor lớn nên được ghi nhận thay vì sửa gấp.

**Kết luận kiểm thử:** đạt cho phạm vi đã thực thi (PASS WITH WARNINGS), các luồng chính hoạt động đúng, còn các hạn chế đã liệt kê cần được xử lý trước khi nghiệm thu toàn hệ thống.

---

# CHƯƠNG 6. KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

## 6.1. Kết quả đạt được

1. **Hệ thống hoàn chỉnh hai phía:** ứng dụng khách đa nền tảng (Android/iOS/Web) bằng Expo/React Native và máy chủ REST bằng Spring Boot được xây dựng, kết nối qua lớp `apiClient` có xác thực JWT, timeout hai mức và xử lý 401.
2. **Quy trình AI có kiểm soát:** AI (Gemini) được dùng để sinh lộ trình, lịch ngày, đánh giá tư thế, phân tích ảnh, huy động RAG; mọi quyết định an toàn (rủi ro bệnh lý, chống chỉ định, xác minh buổi tập) đều do backend quyết định.
3. **Quy trình bác sĩ duyệt:** lộ trình rủi ro được chuyển thành yêu cầu duyệt, bác sĩ xử lý trên cổng riêng, có hội thoại hai chiều và thông báo thời gian thực.
4. **Kho tri thức RAG:** tài liệu được duyệt trước khi AI dùng, có phân quyền và lưu vết.
5. **Ba vai trò tách biệt rõ ràng:** người dùng, bác sĩ, quản trị viên đều có layout guard ở FE và quy tắc phân quyền ở BE.
6. **Chất lượng được kiểm chứng:** hơn 50 tệp test BE và 45 tệp test FE, kèm smoke test tích hợp trên MySQL thật.

## 6.2. Hạn chế của hệ thống

- Chưa có kiểm thử E2E trên thiết bị thật; một số màn chỉ được kiểm bằng Testing Library.
- Chạy bộ (`RunningCardio`) và các màn tập offline (`FitnessHome`, `ActiveWorkout`) chưa đồng bộ máy chủ; dữ liệu nằm trong `AsyncStorage`.
- `Scan.tsx`/`Workout.tsx` gửi bộ điểm khớp mẫu thay vì dữ liệu camera trực tiếp; đếm rep ở BE chỉ hỗ trợ bài `squat`.
- `MealScheduleCard`, `MealRecipeSection`, `ReschedulePlanner` và các hàm đánh giá ngày (`evaluateDay`, `dailyReviewHistory`…) chưa được nối vào màn hình.
- Bỏ qua ngày ở chế độ "hôm nay tự động" gửi `dayId = 0` khi giao diện không có id ngày cụ thể.
- Một số hạng mục workout theo đặc tả BA chưa có backend (`ProgressionRule`, `SafetyHold`, `RecoveryCheckin`, `PlanVersion`, `SetResult`).

## 6.3. Hướng phát triển

1. **Đồng bộ dữ liệu thiết bị:** gửi quãng đường/bước chân của `RunningCardio` và kết quả tập offline lên `activity_sessions`/`workout_sessions` khi có mạng (hàng đợi offline).
2. **Nâng cấp thị giác thời gian thực:** thay điểm khớp mẫu bằng luồng camera + mô hình landmark thực tế, mở rộng đếm rep cho nhiều bài tập.
3. **Hoàn thiện module workout nâng cao:** Progressive Overload, kiểm tra phục hồi, tạm ngưng an toàn, lưu từng set kết quả.
4. **Nối các thành phần còn treo:** nhật ký bữa ăn bằng ảnh, đánh giá ngày bằng AI, đề xuất đổi lịch dạng chuyên biệt.
5. **Kiểm thử tự động E2E:** dùng Detox/Maestro cho thiết bị di động và Playwright cho bản Web nhằm kiểm tra toàn bộ luồng người dùng.
6. **Tăng cường an toàn AI:** thêm bộ đánh giá chất lượng câu trả lời AI có nguồn trích dẫn, ghi nhật ký prompt/phiên bản mô hình để tái lập.
7. **Mở rộng đa ngôn ngữ và khả năng tiếp cận**, thêm chế độ dùng ngoại tuyến có bộ nhớ đệm.
8. **Bổ sung phân quyền chi tiết** (ví dụ bác sĩ theo chuyên khoa) và lưu vết thao tác quản trị đầy đủ hơn.

## 6.4. Kết luận

Đồ án đã xây dựng thành công một hệ thống trợ lý sức khỏe hai tầng FE–BE có tính ứng dụng thực tế: từ hồ sơ sức khỏe, quét tư thế, sinh lộ trình bằng AI, theo dõi buổi tập/bữa ăn, đến quy trình bác sĩ duyệt và kho tri thức RAG có kiểm soát. Kiến trúc tách biệt trách nhiệm (giao diện – nghiệp vụ – dữ liệu), cơ chế xác thực/phân quyền hai lớp và nguyên tắc "AI đề xuất, backend quyết định an toàn" là những điểm thiết kế quan trọng. Kết quả kiểm thử cho thấy các luồng chính hoạt động đúng; các hạn chế còn lại đã được liệt kê rõ ràng và có lộ trình phát triển tiếp theo.

---

# TÀI LIỆU THAM KHẢO

1. React Native – Documentation. https://reactnative.dev/docs
2. Expo Documentation (SDK 58). https://docs.expo.dev
3. Expo Router – File-based routing. https://docs.expo.dev/router/introduction
4. TypeScript Documentation. https://www.typescriptlang.org/docs
5. Zustand Documentation. https://zustand.docs.pmnd.rs
6. TanStack Query Documentation. https://tanstack.com/query/latest
7. Zod Documentation. https://zod.dev
8. React Hook Form Documentation. https://react-hook-form.com
9. Tailwind CSS / NativeWind Documentation. https://www.nativewind.dev
10. Spring Boot Reference Documentation 3.2.x. https://docs.spring.io/spring-boot/docs/3.2.x/reference/html
11. Spring Security Reference. https://docs.spring.io/spring-security/reference
12. Spring Data JPA Reference. https://docs.spring.io/spring-data/jpa/reference
13. MyBatis Documentation. https://mybatis.org/mybatis-3
14. MySQL 8.0 Reference Manual. https://dev.mysql.com/doc/refman/8.0/en
15. JSON Web Token (JWT) – RFC 7519. https://www.rfc-editor.org/rfc/rfc7519
16. JJWT (Java JWT) Documentation. https://github.com/jwtk/jjwt
17. Google Gemini API Documentation. https://ai.google.dev/gemini-api/docs
18. Apache Tika Documentation. https://tika.apache.org
19. Cloudinary Documentation. https://cloudinary.com/documentation
20. Jest Documentation. https://jestjs.io/docs/getting-started
21. Testing Library – React Native. https://callstack.github.io/react-native-testing-library
22. JUnit 5 User Guide. https://junit.org/junit5/docs/current/user-guide
23. Lewis, P., et al. (2020). *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks*. NeurIPS 2020. https://arxiv.org/abs/2005.11401
24. Mermaid Documentation. https://mermaid.js.org/intro
25. OWASP Top 10 (2021) – Application Security Risks. https://owasp.org/Top10

