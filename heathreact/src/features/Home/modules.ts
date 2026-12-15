import type { Ionicons } from '@expo/vector-icons';
import type { AppRoute } from '@/routes';

/** Trạng thái của một chức năng trong module. */
export type ModuleCapabilityStatus = 'done' | 'partial' | 'planned';

export interface ModuleCapability {
  /** Tên chức năng (tiếng Việt, ngắn gọn). */
  label: string;
  status: ModuleCapabilityStatus;
}

/** Một màn hình con nằm trong submenu của module. */
export interface UserModuleItem {
  key: string;
  /** Tên route trong nhóm (user) để so khớp với useSegments(). */
  routeName: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Route điều hướng khi bấm. */
  route?: AppRoute;
  /** Mô tả ngắn một dòng. */
  summary: string;
}

/** Một nhóm submenu bên trong module. */
export interface UserModuleSection {
  label: string;
  items: UserModuleItem[];
}

export interface UserModule {
  /** Khoá duy nhất, dùng để đánh dấu module đang mở. */
  key: string;
  /** Tên route trong nhóm (user) để so khớp với useSegments(). */
  routeName: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Nhóm hiển thị trên sidebar. */
  group: string;
  /** Điểm đến khi bấm "Mở màn hình" (bỏ trắng = mục thông tin). */
  route?: AppRoute;
  /** Mô tả ngắn về module. */
  summary: string;
  /** Các chức năng hiện có của module (dùng để theo dõi tiến độ). */
  capabilities: ModuleCapability[];
  /** Submenu chia nhóm bên trong module. */
  sections: UserModuleSection[];
}

const done = (label: string): ModuleCapability => ({ label, status: 'done' });
const partial = (label: string): ModuleCapability => ({ label, status: 'partial' });
const planned = (label: string): ModuleCapability => ({ label, status: 'planned' });

/**
 * Danh sách module của khu vực người dùng. Mỗi module gom các màn hình con
 * vào submenu chia nhóm; sidebar chỉ hiện module -> nhóm -> màn hình để menu
 * gọn và người dùng mở đúng một nhánh là thấy toàn bộ chức năng.
 * "Tập luyện Gym" bám theo BA-02-WORKOUT-ENGINE.md (Workout Engine &
 * Progressive Overload) và dùng lại các màn hình workout hiện có.
 */
export const userModules: UserModule[] = [
  {
    key: 'gym-workout',
    routeName: 'fitness-home',
    label: 'Tập luyện Gym',
    icon: 'barbell-outline',
    group: 'Sức khỏe',
    route: 'FitnessHome',
    summary: 'Kế hoạch tập, ghi nhận từng set và tăng tải lũy tiến theo dữ liệu thực tế.',
    capabilities: [
      done('Tổng quan buổi tập hôm nay và tiến độ tuần'),
      done('Check-in phục hồi, cờ an toàn khi báo đau'),
      done('Ghi nhận set: reps, tải, RPE và nghỉ giữa set'),
      done('Đề xuất tăng/giữ/giảm tải, người dùng quyết định áp dụng'),
      partial('Lưu buổi tập offline trên thiết bị'),
      planned('Đồng bộ backend và snapshot phiên bản kế hoạch'),
    ],
    sections: [
      {
        label: 'Tập luyện',
        items: [
          { key: 'gym-freestyle', routeName: 'gym-freestyle', label: 'Gym tự lập', icon: 'videocam-outline', route: 'GymFreestyle', summary: 'Tự chọn bài, tập trước camera và nhận góp ý tư thế từ tài liệu đã duyệt (RAG) – không cần Lộ trình.' },
          { key: 'workout-plan', routeName: 'daily-plan', label: 'Lịch tập tuần', icon: 'calendar-outline', route: 'DailyPlan', summary: 'Các buổi tập đã xếp theo ngày trong tuần.' },
          { key: 'workout-coach', routeName: 'coach', label: 'AI fitness coach', icon: 'sparkles-outline', route: 'Coach', summary: 'Giải thích kế hoạch, tiến độ và đề xuất tăng tải.' },
          { key: 'workout-cardio', routeName: 'running-cardio', label: 'Running và Cardio', icon: 'walk-outline', route: 'RunningCardio', summary: 'Chạy bộ, cardio và điều tốc bằng giọng nói.' },
        ],
      },
    ],
  },
  {
    key: 'roadmap',
    routeName: 'roadmap',
    label: 'Lộ trình sức khỏe',
    icon: 'map-outline',
    group: 'Lộ trình',
    route: 'Roadmap',
    summary: 'Tạo lộ trình sức khỏe bằng AI và theo dõi toàn bộ hành trình của bạn.',
    capabilities: [
      done('Wizard AI tạo 3 phương án so sánh'),
      done('Kích hoạt 1 phương án, lưu phiên bản'),
      done('Lịch theo ngày và theo buổi sáng/chiều/tối'),
      done('Ghi nhận hoàn thành / bỏ qua / hủy hoạt động'),
      done('Đề xuất giảm tải từ check-in 7 ngày'),
      done('Đánh giá cuối ngày bằng AI'),
      done('Theo dõi yêu cầu bác sĩ duyệt'),
      done('Điều chỉnh lịch theo yêu cầu của bạn'),
      planned('Bản nháp lộ trình (chưa bật giao diện)'),
    ],
    sections: [
      {
        label: 'Lộ trình sức khỏe',
        items: [
          { key: 'roadmap', routeName: 'roadmap', label: 'Lộ trình của tôi', icon: 'map-outline', route: 'Roadmap', summary: 'Chi tiết lộ trình đang chạy, so sánh phương án và tạo lộ trình mới.' },
          { key: 'daily-plan', routeName: 'daily-plan', label: 'Kế hoạch ngày', icon: 'calendar-outline', route: 'DailyPlan', summary: 'Bài tập và giờ đã xếp cho từng ngày trong tuần.' },
          { key: 'scan', routeName: 'scan', label: 'Quét tư thế', icon: 'scan-outline', route: 'Scan', summary: 'Đánh giá tư thế trước và sau buổi tập.' },
        ],
      },
    ],
  },
  {
    key: 'nutrition',
    routeName: 'nutrition',
    label: 'Dinh dưỡng',
    icon: 'restaurant-outline',
    group: 'Sức khỏe',
    route: 'Nutrition',
    summary: 'Theo dõi bữa ăn, calo và thành phần dinh dưỡng mỗi ngày.',
    capabilities: [
      done('Nhật ký bữa ăn và phân tích dinh dưỡng bằng AI'),
      done('Hồ sơ dinh dưỡng: list thông tin đã có, chọn mục tiêu và ước tính calo'),
      done('Mục tiêu calo, protein, carbohydrate và fat'),
      done('Theo dõi cân nặng và tiến độ cơ thể'),
      done('Lộ trình dinh dưỡng: AI tạo từ tài liệu RAG đã duyệt'),
      done('Lịch ăn theo ngày, chọn món, công thức và hoàn thành/bỏ qua bữa'),
      done('Baseline/endline cân nặng, ảnh riêng tư và đánh giá AI cuối kỳ'),
      done('Kết thúc sớm và lưu lịch sử lộ trình'),
    ],
    sections: [
      {
        label: 'Dinh dưỡng',
        items: [
          { key: 'nutrition', routeName: 'nutrition', label: 'Dinh dưỡng hôm nay', icon: 'restaurant-outline', route: 'Nutrition', summary: 'Nhật ký bữa ăn và phân tích dinh dưỡng bằng AI.' },
          { key: 'nutrition-profile', routeName: 'nutrition-profile', label: 'Hồ sơ dinh dưỡng', icon: 'person-circle-outline', route: 'NutritionProfile', summary: 'Thông tin cơ thể đã có, mục tiêu dinh dưỡng và nhu cầu calo mỗi ngày.' },
          { key: 'nutrition-roadmaps', routeName: 'nutrition-roadmaps', label: 'Lộ trình của tôi', icon: 'list-outline', route: 'NutritionRoadmaps', summary: 'Danh sách lộ trình, lịch sử và mở lịch/đánh giá.' },
          { key: 'progress', routeName: 'progress', label: 'Tiến độ cân nặng', icon: 'stats-chart-outline', route: 'Progress', summary: 'Số liệu tổng hợp và biểu đồ cân nặng.' },
        ],
      },
    ],
  },
  {
    key: 'beauty',
    routeName: 'beauty',
    label: 'Sắc đẹp',
    icon: 'flower-outline',
    group: 'Sức khỏe',
    route: 'Beauty',
    summary: 'Chăm sóc da và thói quen làm đẹp mỗi ngày.',
    capabilities: [
      done('Quy trình chăm sóc da sáng/tối theo loại da'),
      done('Cảnh báo dị ứng từ hồ sơ sức khỏe'),
      done('Theo dõi uống nước và điểm chăm sóc da mỗi ngày'),
      planned('Gợi ý mỹ phẩm theo thành phần và dị ứng'),
    ],
    sections: [
      {
        label: 'Sắc đẹp',
        items: [
          { key: 'beauty', routeName: 'beauty', label: 'Chăm sóc da', icon: 'flower-outline', route: 'Beauty', summary: 'Quy trình dưỡng da sáng/tối, loại da và mẹo chăm sóc.' },
        ],
      },
    ],
  },
  {
    key: 'account',
    routeName: 'profile',
    label: 'Tài khoản',
    icon: 'person-circle-outline',
    group: 'Tài khoản',
    route: 'Profile',
    summary: 'Hồ sơ cá nhân, hồ sơ sức khỏe và cài đặt.',
    capabilities: [
      done('Hồ sơ người dùng và chỉ số cơ thể'),
      done('Hồ sơ sức khỏe, bệnh lý và dị ứng'),
      done('Cài đặt mục tiêu, thời gian rảnh, thói quen'),
      done('Gói dịch vụ và lịch sử giao dịch'),
    ],
    sections: [
      {
        label: 'Hồ sơ & cài đặt',
        items: [
          { key: 'profile', routeName: 'profile', label: 'Hồ sơ người dùng', icon: 'person-circle-outline', route: 'Profile', summary: 'Thông tin cá nhân, chỉ số cơ thể và cài đặt.' },
          { key: 'health-record', routeName: 'health-record', label: 'Hồ sơ sức khỏe', icon: 'medkit-outline', route: 'HealthRecord', summary: 'Chỉ số cơ thể, bệnh lý và thông tin cần lưu ý.' },
          { key: 'checkin', routeName: 'daily-check-in', label: 'Nhật ký sức khỏe', icon: 'journal-outline', route: 'DailyCheckin', summary: 'Check-in hằng ngày: cân nặng, năng lượng, giấc ngủ.' },
          { key: 'settings', routeName: 'personal-settings', label: 'Cài đặt cá nhân', icon: 'options-outline', route: 'PersonalSettings', summary: 'Mục tiêu, thời gian rảnh, thiết bị và thói quen.' },
          { key: 'subscription', routeName: 'subscription', label: 'Gói dịch vụ', icon: 'card-outline', route: 'Subscription', summary: 'Gói Free/Premium, nâng cấp và lịch sử giao dịch.' },
        ],
      },
    ],
  },
];

/** Nhóm module theo thứ tự hiển thị trên sidebar. */
export const userModuleGroups: string[] = ['Sức khỏe', 'Lộ trình', 'Tài khoản'];

/**
 * Tìm module theo tên route (dùng để đánh dấu module đang mở).
 * Kiểm tra cả route của module lẫn route của các màn trong submenu.
 */
export function findUserModuleByRoute(routeName: string | undefined): UserModule | undefined {
  if (!routeName) return undefined;
  const direct = userModules.find((module) => module.routeName === routeName);
  if (direct) return direct;
  return userModules.find((module) => module.sections.some((section) => section.items.some((item) => item.routeName === routeName)));
}

/** Tìm màn con trong submenu theo tên route. */
export function findUserModuleItemByRoute(routeName: string | undefined): UserModuleItem | undefined {
  if (!routeName) return undefined;
  for (const module of userModules) {
    for (const section of module.sections) {
      const hit = section.items.find((item) => item.routeName === routeName);
      if (hit) return hit;
    }
  }
  return undefined;
}
