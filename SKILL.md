# PROMPT: REDESIGN HEALTHASSISTANT MOBILE APP – PREMIUM NUTRITION & HEALTH UI

## 1. ROLE

Bạn là Senior Mobile UI/UX Designer và Senior React Native Engineer, có kinh nghiệm thiết kế các ứng dụng HealthTech, Nutrition Tracking và AI Healthcare đạt tiêu chuẩn sản phẩm thương mại.

Nhiệm vụ của bạn là redesign toàn bộ giao diện ứng dụng **HealthAssistant** theo phong cách Premium iOS Mobile App.

Tôi đã cung cấp hình ảnh tham khảo. Hãy sử dụng hình ảnh đó làm nguồn cảm hứng chính cho toàn bộ hệ thống thiết kế.

**Lưu ý:** Không sao chép máy móc giao diện tham khảo. Hãy phát triển thành một sản phẩm HealthAssistant có bản sắc riêng, hiện đại và chuyên nghiệp hơn.

## 2. OBJECTIVE

Xây dựng giao diện HealthAssistant với định hướng:

- Premium Mobile UI.
- Minimalist & Elegant.
- Health & Nutrition Tracking.
- AI Personalized Healthcare.
- Soft Pastel Color Palette.
- iOS-inspired User Experience.

Ứng dụng phải mang cảm giác của một sản phẩm thực tế có thể phát hành trên App Store, không giống giao diện đồ án sinh viên hoặc template UI có sẵn.

## 3. DESIGN SYSTEM

### Color Palette

Sử dụng bảng màu thống nhất:

| Token | Color | Usage |
|---|---|---|
| Primary | #9E2459 | Button, active tab, progress |
| Background | #F3EFF4 | Main background |
| Surface | #FFFFFF | Cards |
| Secondary | #E9DCE5 | Secondary surfaces |
| AI Accent | #7C3AED | AI features |
| Text Primary | #17151A | Main text |
| Text Secondary | #817A83 | Secondary text |
| Success | #39A56A | Positive status |
| Warning | #E9A23B | Warning |

### UI Guidelines

- Card border radius: 20–28px.
- Button border radius: 16–24px.
- Input border radius: 16px.
- Padding: 16–20px.
- Card spacing: 12–16px.
- Sử dụng soft shadows, không lạm dụng shadow.
- Typography: Inter hoặc SF Pro.
- Icon: Lucide React Native.
- Sử dụng ảnh thực tế cho món ăn, thực phẩm và bài tập.
- Không sử dụng quá nhiều gradient.
- Không sử dụng quá nhiều màu sắc trong cùng một màn hình.
- Không sử dụng emoji làm icon chính.
- Tôn trọng safe area của iPhone và Android.

## 4. MAIN NAVIGATION

Thiết kế Bottom Navigation gồm 5 tab:

1. Home
2. Nutrition
3. AI Coach
4. Plans
5. Profile

Yêu cầu:
- Navigation cố định phía dưới.
- Active tab sử dụng màu Primary.
- Icon và label đồng bộ.
- Có animation chuyển tab nhẹ nhàng.
- Không che nội dung màn hình.
- Tab AI Coach có thể được nhấn mạnh bằng thiết kế riêng nhưng vẫn phải hài hòa.

## 5. SCREEN REQUIREMENTS

### SCREEN 01: HOME DASHBOARD

Đây là màn hình quan trọng nhất.

Thiết kế bố cục:

**Header**
- Greeting: Good morning / Good afternoon.
- Tên người dùng.
- Avatar.
- Notification icon.
- Ngày hiện tại.

**Daily Health Overview**
- Health Score.
- Calories consumed.
- Calories remaining.
- Daily target.
- Circular progress chart.

**Nutrition Summary**
- Protein.
- Carbohydrates.
- Fat.
- Hiển thị tiến độ theo progress bar.

**Today's Meals**
- Breakfast.
- Lunch.
- Dinner.
- Snacks.
- Ảnh món ăn.
- Calories.
- Nút thêm thực phẩm.

**AI Health Recommendation**
- Card nổi bật.
- AI đưa ra đề xuất sức khỏe.
- Nội dung ngắn gọn, dễ hiểu.
- Button View Recommendation.

**Daily Activity**
- Steps.
- Water intake.
- Sleep.
- Workout.

Không nhồi nhét tất cả thông tin. Phải có hierarchy rõ ràng và khoảng trắng hợp lý.

### SCREEN 02: NUTRITION

Thiết kế màn hình quản lý dinh dưỡng.

Bao gồm:

- Daily calorie consumption.
- Protein / Carbs / Fat.
- Meal breakdown.
- Food diary.
- Search food.
- Add food.
- Food details.

Food Detail cần có:
- Ảnh thực phẩm lớn.
- Tên món ăn.
- Calories.
- Protein.
- Carbs.
- Fat.
- Ingredients.
- Serving size.
- Add to meal button.

Có thể tham khảo cách trình bày trong hình ảnh mẫu: ảnh thực phẩm lớn, danh sách thành phần và card trắng bo góc.

### SCREEN 03: AI HEALTH COACH

Đây là tính năng AI cốt lõi.

Thiết kế giao diện chatbot hiện đại.

Bao gồm:

- AI avatar.
- Welcome message.
- Chat history.
- Message input.
- Quick suggestions.
- Loading animation.
- Typing indicator.

Quick suggestions:
- Analyze my health.
- Create a meal plan.
- Recommend a workout.
- Improve my sleep.
- Check my nutrition.

AI Chat cần có khả năng hiển thị:
- Text response.
- Nutrition recommendation cards.
- Workout recommendation cards.
- Health warning cards.
- Suggested actions.

Thiết kế AI có bản sắc riêng với màu tím #7C3AED, nhưng vẫn đồng bộ với màu Primary.

### SCREEN 04: HEALTH PLANS / JOURNEY

Thiết kế màn hình quản lý hành trình sức khỏe cá nhân.

Bao gồm:

- Current health goal.
- Journey progress.
- Weekly overview.
- Daily activities.
- Meal plan.
- Workout plan.
- Completed tasks.
- Upcoming tasks.

Hỗ trợ hành trình:
- Weight Loss.
- Weight Gain.
- Maintain Weight.
- Improve Fitness.
- Healthy Lifestyle.

Thiết kế timeline theo ngày:
- Day 1.
- Day 2.
- Day 3.
- ...
- Day 7.

Mỗi ngày có:
- Nutrition tasks.
- Workout tasks.
- Health activities.
- AI recommendations.

### SCREEN 05: PROFILE

Thiết kế hồ sơ người dùng.

Bao gồm:

**Personal Information**
- Full name.
- Date of birth.
- Gender.
- Height.
- Weight.

**Health Information**
- BMI.
- Health goals.
- Activity level.
- Medical history.
- Allergies.
- Dietary preferences.

**Settings**
- Notification.
- Language.
- Theme.
- Privacy.
- Account settings.
- Logout.

Không được hiển thị thông tin nhạy cảm một cách không cần thiết.

## 6. ADDITIONAL SCREENS

Nếu dự án hiện tại đã có các màn hình sau, hãy redesign đồng bộ:

- Login.
- Register.
- Onboarding.
- Health Profile Setup.
- Health Assessment.
- Meal Details.
- Workout Details.
- Notification Center.
- Weekly Health Report.
- AI Recommendation Details.

## 7. INTERACTION & ANIMATION

Giao diện không được chỉ là ảnh tĩnh.

Triển khai:
- Smooth screen transitions.
- Card press animation.
- Button feedback.
- Circular progress animation.
- Skeleton loading.
- Empty states.
- Error states.
- Pull to refresh.
- Modal / Bottom Sheet.
- Form validation.

Các animation phải nhẹ nhàng, không gây giật lag.

## 8. TECHNICAL REQUIREMENTS

Trước khi code:

1. Đọc toàn bộ cấu trúc dự án hiện tại.
2. Xác định React Native và Expo version.
3. Kiểm tra Expo Router hoặc React Navigation đang sử dụng.
4. Kiểm tra các thư viện UI hiện tại.
5. Kiểm tra cấu trúc component.
6. Kiểm tra API và Zustand stores.
7. Xác định các màn hình đang hoạt động.

Không tự ý thay đổi kiến trúc backend.

### Coding Requirements

- TypeScript.
- Functional Components.
- Reusable Components.
- Custom Hooks.
- Clean Code.
- Separation of Concerns.
- Responsive Layout.
- Safe Area Support.
- Maintainable Folder Structure.

Ưu tiên sử dụng các thư viện phù hợp với Expo hiện tại.

Không cài đặt thư viện trùng chức năng nếu dự án đã có thư viện tương đương.

## 9. COMPONENT ARCHITECTURE

Tổ chức component có khả năng tái sử dụng.

Ví dụ:

components/
- common/
  - AppHeader
  - AppButton
  - AppCard
  - AppInput
  - Avatar
  - ProgressBar
  - CircularProgress
  - BottomSheet
- home/
  - HealthScoreCard
  - CalorieSummary
  - NutritionProgress
  - MealCard
  - ActivityCard
  - AIRecommendationCard
- nutrition/
  - FoodCard
  - FoodDetail
  - MacroNutrients
  - MealSection
- ai/
  - ChatMessage
  - ChatInput
  - SuggestionCard
- journey/
  - JourneyTimeline
  - JourneyDayCard
  - TaskCard

Đây là cấu trúc gợi ý. Hãy điều chỉnh theo kiến trúc thực tế hiện tại.

## 10. IMPORTANT RULES

TUYỆT ĐỐI KHÔNG:

- Xóa chức năng đang hoạt động.
- Xóa API integrations.
- Thay đổi backend contract.
- Thay đổi authentication flow.
- Thay đổi logic nghiệp vụ chỉ để phù hợp UI.
- Tạo dữ liệu giả rồi sử dụng thay cho API thật trong production.
- Viết toàn bộ ứng dụng trong một file.
- Tạo các component không có khả năng tái sử dụng.
- Sử dụng hình ảnh placeholder thiếu chuyên nghiệp.
- Bỏ qua loading, error và empty states.

Nếu API chưa có, chỉ sử dụng mock data ở development/demo và tách biệt rõ ràng với dữ liệu production.

## 11. EXECUTION PLAN

Thực hiện theo từng giai đoạn:

**Phase 1 – Project Analysis**
- Phân tích cấu trúc dự án.
- Kiểm tra màn hình hiện tại.
- Xác định các chức năng đang hoạt động.
- Đề xuất cấu trúc UI mới.

**Phase 2 – Design System**
- Xây dựng color tokens.
- Typography.
- Spacing.
- Border radius.
- Shadow.
- Shared components.

**Phase 3 – Core Screens**
Ưu tiên triển khai:
1. Home.
2. Nutrition.
3. AI Coach.
4. Plans.
5. Profile.

**Phase 4 – Additional Screens**
- Onboarding.
- Health Assessment.
- Food Details.
- Workout Details.
- Reports.

**Phase 5 – Integration**
- Kết nối API hiện tại.
- Giữ nguyên Zustand stores.
- Kiểm tra dữ liệu.
- Xử lý loading/error.

**Phase 6 – Testing**
- Kiểm tra navigation.
- Kiểm tra các button.
- Kiểm tra form.
- Kiểm tra responsive.
- Kiểm tra iOS và Android.
- Xử lý lỗi UI.
- Đảm bảo không có màn hình bị vỡ layout.

## 12. FINAL EXPECTATION

Tôi muốn nhận được một ứng dụng HealthAssistant có chất lượng giao diện tương đương một ứng dụng Health & Nutrition thương mại.

Ưu tiên cao nhất:

1. UI đẹp và nhất quán.
2. UX trực quan, dễ sử dụng.
3. Hình ảnh thực phẩm chất lượng cao.
4. Card layout hiện đại.
5. Animation mượt.
6. Component architecture rõ ràng.
7. Không làm hỏng nghiệp vụ hiện tại.

Hãy bắt đầu bằng việc phân tích dự án, sau đó triển khai trực tiếp vào source code.

Không chỉ đưa ra hướng dẫn hoặc ví dụ minh họa. Hãy thực sự chỉnh sửa code và hoàn thành từng màn hình.

Sau khi hoàn thành, hãy báo cáo:
- Các màn hình đã triển khai.
- Các component đã tạo.
- Các file đã thay đổi.
- Các thư viện đã cài đặt.
- Các chức năng đã kết nối API.
- Những phần còn thiếu hoặc cần xử lý.
- Kết quả kiểm tra iOS và Android.