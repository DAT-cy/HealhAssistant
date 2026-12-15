# Báo cáo tiến độ dự án Health Assistant

> Cập nhật: **07/12/2026** · Nguồn: phân tích mã nguồn `main` @ commit `e9738ce` (03/12/2026)

---

## 1. Tổng quan

| Hạng mục | Thông tin |
|---|---|
| Tên dự án | Health Assistant – AI Virtual PT (quản lý sức khỏe cá nhân + bác sĩ + AI) |
| Repo | `D:\Do An Heath React` (remote: GitHub `DAT-cy/HealhAssistant`) |
| Kiến trúc | Monorepo: backend Spring Boot + frontend React Native (Expo) |
| Lịch sử git | 43 commit, từ 08/10/2026 → 03/12/2026 (~2 tháng) |
| Người tham gia | 3 contributor (`hungtech511` 25 commit, `DAT-cy` 16, `Claude` 2) |
| Branch hiện tại | `main` (còn `feat/add-test-hung-1`, `feat/skip-limit-and-meal-recipe` ở remote) |
| Trạng thái working tree | Có thay đổi mới: sidebar + Dashboard thống kê (frontend) |

### Thư mục

```text
D:\Do An Heath React\
├── HealthAssistantProject/   # Backend Spring Boot (Gradle, MyBatis, MySQL)
├── heathreact/               # Frontend React Native (Expo Router, TypeScript)
├── postman/                  # Collection Postman
├── .github/workflows/        # CI: frontend-ci.yml
├── AGENT.MD                  # Spec tái thiết Admin Mobile App + Design System
└── HUONG_DAN_CHAY_DU_AN.md   # Hướng dẫn cài & chạy từ đầu
```

---

## 2. Backend — `HealthAssistantProject` (Spring Boot)

### Công nghệ
- Spring Boot 3.x + **MyBatis** (không dùng JPA) + Gradle
- MySQL (Docker compose cho local: `localhost:3306/health_assistant`)
- JWT auth, Cloudinary (avatar), Gemini API (AI roadmap/daily plan/coach) **có fallback**
- Port `8084` (compose) / `8080` (bootRun local)

### Quy mô
- **293 file .java** trong `src/main`
- **31 controller** trải trên **18 module** nghiệp vụ
- **41 file test** trong `src/test` (unit + integration)

### Module nghiệp vụ đã hiện thực

| Module | Trạng thái | Ghi chú |
|---|---|---|
| `users` | ✅ Xong | Auth, JWT, profile, phân quyền USER/ADMIN/DOCTOR |
| `profile` | ✅ Xong | Hồ sơ sức khỏe, avatar Cloudinary, consent |
| `doctor` | ✅ Xong | Dashboard bác sĩ, duyệt yêu cầu, xác thực, heartbeat |
| `knowledge` | ✅ Xong | Tài liệu nội bộ theo bệnh, nguồn tham khảo, kiểm duyệt |
| `coach` | ✅ Xong | AI roadmap, preview 3 phương án, activate, chat, workload |
| `dailyplan` | ✅ Xong | Kế hoạch ngày, generate bằng AI, reschedule |
| `workout` | ✅ Xong | Workout engine (track/end), gym workout session, camera premium |
| `posture` | ✅ Xong | Đánh giá tư thế từ landmark, lịch sử quét |
| `progress` | ✅ Xong | Tổng hợp tiến độ, weight log, meal log, activity session |
| `nutrition` | ✅ Xong | Dinh dưỡng theo bệnh lý, ảnh món ăn, gợi ý cách chế biến |
| `goals` | ✅ Xong | Mục tiêu sức khỏe |
| `personalassistant` | ✅ Xong | Trợ lý cá nhân |
| `access` / `availability` / `billing` | ✅ Xong | Gói dịch vụ, tính năng theo plan, slot khám, billing sandbox |
| `ai` | ✅ Xong | Lớp gọi Gemini + fallback |
| `media` | ✅ Xong | Upload media |

### Cơ sở dữ liệu
- `db/init/`: `01_schema.sql`, `02_seed.sql`, `03_health_assistant_domain.sql`
- `db/migrations/`: **17 file** `04` → `20` (email OTP, doctor role, billing, chat, personal assistant, gym camera premium, reschedule preview…)
- File init đã chuyển sang `utf8mb4` để không lỗi font tiếng Việt

---

## 3. Frontend — `heathreact` (React Native / Expo)

### Công nghệ
- **Expo SDK 58**, React Native 0.88.1, React 19.3, TypeScript 6.0.3
- **Expo Router** (file-based routing) + role guard `ROLE_USER / ROLE_ADMIN / ROLE_DOCTOR`
- **TanStack Query** (server state), **Zustand** (token/session), React Hook Form + Zod
- Tailwind CSS + NativeWind, `expo-secure-store` cho JWT
- Node pinned `22.13.0` (`.nvmrc`)

### Quy mô
- **183 file** trong `src/` + **32 route** trong `app/`
- **21 file test** frontend (`src/**/*.test.tsx`, `__tests__/`)
- CI: `.github/workflows/frontend-ci.yml` chạy typecheck + test mỗi lần push/PR

### Cấu trúc route (`app/`)

```text
app/
├── _layout.tsx, index.tsx, login.tsx, welcome.tsx, forgot-password.tsx, not-found.tsx
├── (user)/       # 15 màn hình người dùng
│   ├── index (Dashboard thống kê), home (Trang chủ), onboarding, health-record,
│   │   roadmap, daily-plan, workout, workout-session, progress, nutrition,
│   │   scan, coach, daily-check-in, personal-settings, subscription
├── admin/        # 5 màn hình
│   ├── index (Dashboard), diseases, exercises, knowledge, design-system
└── doctor/       # 3 màn hình
    ├── index (Dashboard), knowledge, exercises
```

### Feature layer (`src/features/`)
- **Admin**: `Dashboard`, `Diseases`, `ExerciseLibrary`, `KnowledgeBase`
- **Doctor**: `Dashboard`, `ReviewDetail`, `ReviewDecisionModal`
- **Health**: `RoadmapWizard(+Modal, utils)`, `RoadmapSetupCard`, `ApprovedPlanModal`, `DoctorRequestStatusCard`, `GymCoachModal`, `ActivityTrackerModal`, `MealRecipeSection`, `ReschedulePlanner`, `MealScheduleCard`, + 15 page
- **Home**: `HomeHeader`, `HomeTabBar`, `modules.ts` (danh mục 14 module + checklist chức năng), `pages/Dashboard.tsx` (bảng điều khiển thống kê), `pages/Home.tsx`
- **Auth**: `Login`, `ForgotPassword`
- **InappropriatePath**: `NotFound`

### Điều hướng & Sidebar (cập nhật 07/12/2026)
- **Màn hình đầu tiên sau đăng nhập**: `/(user)/index` → **Dashboard thống kê** (`src/features/Home/pages/Dashboard.tsx`), không còn vào Home.
- **Trang chủ** chuyển sang `/(user)/home`.
- **Sidebar module** (`src/components/ui/AppSidebar.tsx`): drawer trượt (Modal + Animated), chia theo 5 nhóm, **liệt kê toàn bộ chức năng của từng module kèm trạng thái (Đã có / Một phần / Đang xây)**, có ô tìm kiếm, đánh dấu module đang mở, thẻ tài khoản + đăng xuất.
- Nút hamburger được gắn vào `src/components/ui/Screen.tsx` (mọi màn hình dùng chung shell) và `HomeHeader.tsx`.
- Route mới trong `src/routes/index.ts`: `Dashboard: '/(user)'`, `Home: '/(user)/home'`.

### Design System (đã theo spec `AGENT.MD`)
- Token: `src/theme/` → `colors.ts`, `spacing.ts`, `radius.ts`, `typography.ts`, `shadows.ts`, `tokens.ts`
- Shared components: `src/components/common/` → `AppButton`, `AppCard`, `AppInput`, `AppModal` (+`AppBottomSheet`), `AppHeader`, `AppBadge`, `AppAvatar`, `AppDivider`, `AppEmptyState`, `AppLoading`, `RoadmapReferences`
- UI kit bổ sung: `src/components/ui/` (button, card, dialog, input, select, tabs, toast, form, accordion, dropdown-menu, tooltip, navigation-menu, resizable — dạng shadcn)
- Showcase: `app/admin/design-system.tsx`
- API client: `src/api/` + **21 service file** (`admin`, `auth`, `billing`, `chat`, `coach`, `daily-plan`, `disease`, `doctor-request`, `doctor`, `exercise-admin`, `gym-workout`, `health-tracking`, `knowledge-admin`, `knowledge`, `nutrition`, `personal-assistant`, `posture`, `profile`, `progress`, `workout`)

---

## 4. Luồng nghiệp vụ đã chạy thông

```text
Đăng ký/Đăng nhập (OTP email) → Dashboard thống kê (tổng hợp chỉ số)
  → Hồ sơ sức khỏe + consent
  → AI tạo preview 3 lựa chọn lộ trình
  → Bác sĩ duyệt (nếu bệnh ngoài danh mục / chế độ yêu cầu duyệt)
  → Người dùng chọn & kích hoạt
  → Daily Plan → Workout → Progress
(Sidebar drawer luôn mở được: mỗi module có 1 việc riêng + checklist chức năng)
```

Các nhánh phụ đã có: quét tư thế (scan), gym workout có camera, dinh dưỡng theo bệnh lý, meal log, coach chat, đăng ký lịch, billing/subscription, quản lý tài liệu/bài tập cho Admin & Bác sĩ.

---

## 5. Đối chiếu với spec `AGENT.MD` (Admin Mobile App)

| Màn hình Admin theo spec | Trạng thái |
|---|---|
| Dashboard | ✅ Đã có |
| Quản lý bệnh lý | ✅ `Diseases` |
| Quản lý bài tập | ✅ `ExerciseLibrary` + `exerciseForm` |
| Quản lý bác sĩ | ⚠️ Mới chỉ có trong Dashboard bác sĩ, **chưa có màn hình Admin riêng** |
| Quản lý người dùng | ⚠️ Mới chỉ có danh sách user trong Dashboard Admin, **chưa tách màn hình chi tiết** |
| Quản lý lộ trình | ❌ Chưa có màn hình Admin theo dõi lộ trình |

**Phase theo `AGENT.MD`**: PHASE 1 (audit) ✅ · PHASE 2 (design system) ✅ · PHASE 3 (admin navigation) ✅ · PHASE 4 (build screens) 🟡 đang dở · PHASE 5 (testing) 🟡 mới có 21 test file.

---

## 6. Roadmap kỹ thuật (`phases/`) — trạng thái

| Phase | Nội dung | Trạng thái |
|---|---|---|
| Phase 1 – Foundation | Chuẩn hoá landmark contract, đánh giá tư thế tĩnh, OpenAPI | ✅ Xong |
| Phase 2 – Profile & Roadmap Planning | Hồ sơ, consent, preview 3 phương án, activation transaction, schema versioned | ✅ Xong |
| Phase 3 – Real-time Training | One Euro Filter, FSM squat/bridge/curl, rule lỗi kỹ thuật, TTS cooldown | 🟡 Mới có rule backend, chưa có camera pipeline thật |
| Phase 4 – Productization | Persist profile/scan/plan/workout, Home empty state, demo script, báo cáo AI | 🟡 Đã lưu dữ liệu; **còn thiếu** bộ dataset + metric ML thật |

---

## 7. Việc đã làm gần đây (tháng 11–12/2026)

| Ngày | Nội dung |
|---|---|
| 26/11 | Fix font tiếng Việt trong file init DB (utf8mb4) |
| 26/11 | Gym lọc bài tập theo chống chỉ định bệnh; AI ưu tiên thư viện bài tập nội bộ; dinh dưỡng theo bệnh lý |
| 26/11 | Bác sĩ tải tài liệu; thư viện bài tập cho Admin/Bác sĩ với chống chỉ định theo bệnh |
| 26/11 | Tài liệu gắn theo bệnh; AI dùng tài liệu nội bộ và ghi **nguồn tham khảo**; modal xem trước nguồn |
| 03/12 | Bắt lập lộ trình mới khi bỏ qua 2 hoạt động/ngày; AI gợi ý cách chế biến món ăn |
| 03/12 | **Fix security**: mọi vai trò gọi được `/auth/profile`; Admin/Bác sĩ không còn 403; đăng xuất khi mở lại app |
| 07/12 | **Sidebar module** cho khu vực người dùng (14 module, checklist chức năng, tìm kiếm) |
| 07/12 | **Dashboard thống kê** là màn hình đầu tiên sau đăng nhập (KPI, tiến độ lộ trình, check-in 30 ngày, BMI, cân nặng, hành động nhanh) |
| 07/12 | **Hỗ trợ chạy web song song với iOS**: thêm `npm run start:web` (port 8082), `react-native-web` đã cài, fallback `localStorage` cho web, base URL tự quy về `localhost` trên web |

---

## 8. Đánh giá & việc cần làm tiếp

### Điểm mạnh
- Backend đã phủ gần hết nghiệp vụ cốt lõi (18 module, 31 controller), có AI + fallback.
- Frontend có Design System + shared components đúng chuẩn `AGENT.MD`, có role guard 3 vai trò.
- Đã có test cả 2 vế (41 file backend, 21 file frontend) + CI cho frontend.
- DB có lộ trình migration rõ ràng (17 file), không lệch schema.

### Điểm yếu / nợ kỹ thuật
1. **Admin app chưa hoàn tất theo spec**: thiếu màn hình Quản lý bác sĩ, Quản lý người dùng (chi tiết), Quản lý lộ trình.
2. **Backend chưa có CI** — chỉ frontend có workflow GitHub Actions.
3. **Camera pose pipeline chưa thật** — scan/workout vẫn dùng landmark demo, chưa nối MediaPipe thật.
4. **Chưa có dataset/đánh giá ML** — Phase 4 yêu cầu metric nhưng chưa có lần chạy đo thật.
5. **Test coverage còn mỏng ở tầng service/UI**: nhiều màn hình chưa có test (nutrition, workout, scan, progress, coach…).
6. **Backend README lệch thực tế**: mô tả module `pose` không tồn tại, thiếu ~25 module mới, port lệch 8080 vs 8084.
7. **Tài liệu pha** (`phases/`) không được cập nhật theo tiến độ thực tế sau 26/11.

### Ưu tiên đề xuất
| # | Việc | Mức độ |
|---|---|---|
| 1 | Hoàn thiện 3 màn hình Admin còn thiếu (Bác sĩ, Người dùng, Lộ trình) theo `AGENT.MD` | Cao |
| 2 | Thêm CI cho backend (`./gradlew test`) + coverage report | Cao |
| 3 | Viết test cho các màn hình chưa có (nutrition, workout, progress, scan) | Trung bình |
| 4 | Cập nhật `README.md` backend cho khớp code hiện tại | Trung bình |
| 5 | Nối camera pose pipeline thật (MediaPipe) + benchmark rule-based vs ML | Trung bình |
| 6 | Chuẩn bị dataset posture/workout, chạy và ghi kết quả metric | Thấp |
| 7 | Commit rule `.cursor/rules/language.mdc` vào git | Thấp |

---

## 9. Cách chạy nhanh

```powershell
# Backend + MySQL
docker compose -f HealthAssistantProject\docker-compose.yml up -d --build mysql backend
# API: http://localhost:8084/api/v1  |  Swagger: http://localhost:8084/swagger-ui/index.html

# Frontend
cd heathreact
npm ci
npm start            # Expo Go (iOS/Android) - port 8081
npm run start:web   # Web (react-native-web) - port 8082, chạy SONG SONG với iOS
npm run check        # typecheck + test (chạy trước khi commit)
```

> **Chạy song song iOS + Web**: `npm start` giữ port 8081 cho iOS, `npm run start:web` dùng port 8082 cho trình duyệt.
> Trên web, `expo-secure-store` không có nên `appStorage` tự fallback sang `localStorage`; base URL cũng tự quy về `localhost:8084` khi `.env` trỏ IP LAN — **iOS/Android không bị đổi**.

Tài khoản seed: `admin / admin`, `user / user` (có thêm tài khoản bác sĩ qua `20_seed_doctor_account.sql`).

---

## 10. Tóm tắt một dòng

> Dự án đã ở trạng thái **feature-complete ở tầng nghiệp vụ lõi và backend (~90%)**, **hoàn thiện khoảng 70–75% ở tầng app**; phần còn thiếu tập trung ở **3 màn hình Admin cuối cùng**, **CI cho backend**, và **camera/ML pipeline thật**.
