import { useQuery } from '@tanstack/react-query';
import { sportService, type SportItem } from '@/api/services/sport.service';

/** Bộ môn mặc định khi chưa tải được danh mục từ API (offline / lỗi mạng). */
export const DEFAULT_SPORTS: SportItem[] = [
  { id: 1, code: 'RUNNING', name: 'Chạy bộ', activityType: 'RUNNING', keywords: ['chay bo', 'chay', 'running'], icon: 'walk', sortOrder: 1, active: true },
  { id: 2, code: 'GYM', name: 'Gym', activityType: 'GYM', keywords: ['gym', 'khang luc'], icon: 'barbell', sortOrder: 2, active: true },
  { id: 3, code: 'WALKING', name: 'Đi bộ', activityType: 'WALKING', keywords: ['di bo', 'walking'], icon: 'footsteps', sortOrder: 3, active: true },
  { id: 4, code: 'STRENGTH', name: 'Sức mạnh', activityType: 'STRENGTH', keywords: ['suc manh', 'strength'], icon: 'fitness', sortOrder: 4, active: true },
  { id: 5, code: 'MOBILITY', name: 'Giãn cơ / Yoga', activityType: 'MOBILITY', keywords: ['gian co', 'yoga', 'stretch'], icon: 'body', sortOrder: 5, active: true },
  { id: 6, code: 'SWIMMING', name: 'Bơi lội', activityType: 'OTHER', keywords: ['boi loi', 'swim'], icon: 'water', sortOrder: 6, active: true },
  { id: 7, code: 'JUMP_ROPE', name: 'Nhảy dây', activityType: 'OTHER', keywords: ['nhay day', 'jump rope'], icon: 'infinite', sortOrder: 7, active: true },
];

const FIVE_MINUTES = 5 * 60 * 1000;

/**
 * Danh sách bộ môn đang dùng (Admin quản lý).
 * Lỗi mạng thì trả danh sách mặc định để bước 5 vẫn dùng được.
 */
export function useSports() {
  const query = useQuery({
    queryKey: ['sports'],
    queryFn: sportService.list,
    staleTime: FIVE_MINUTES,
    retry: 1,
  });
  const sports = (query.data ?? []).filter((sport) => sport.active);
  return {
    ...query,
    sports: sports.length ? sports : DEFAULT_SPORTS,
    /** true khi đang dùng danh sách mặc định vì API lỗi/rỗng. */
    usingFallback: !query.isLoading && !sports.length,
  };
}
