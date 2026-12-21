import { apiClient } from '../client';
import { apiVersion } from '@/config/api.config';

export type SportActivityType = 'RUNNING' | 'GYM' | 'WALKING' | 'STRENGTH' | 'MOBILITY' | 'OTHER';

/** Bộ môn/hoạt động thể thao (backend: SportCatalogResponse). */
export interface SportItem {
  id: number;
  code: string;
  name: string;
  /** Loại gửi lên khung giờ lộ trình (RoadmapSlotRequest.activityType). */
  activityType: SportActivityType;
  /** Từ khoá nhận diện bộ môn trong tên hoạt động (đã bỏ dấu, chữ thường). */
  keywords: string[];
  icon: string | null;
  sortOrder: number;
  active: boolean;
}

/** Mã đặc biệt: tài liệu áp dụng cho mọi bộ môn. */
export const ALL_SPORTS_CODE = 'ALL';
export const ALL_SPORTS_LABEL = 'Tất cả bộ môn';

const path = `${apiVersion}/sports`;

export const sportService = {
  /** Danh sách bộ môn đang dùng (app: bước 5 tạo lộ trình, chọn bộ môn cho tài liệu). */
  list: () => apiClient.request<SportItem[]>(path),
};
