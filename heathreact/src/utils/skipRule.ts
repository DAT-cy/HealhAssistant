import type { RoadmapPlanSlot } from '@/api/services/coach.service';

/** Bỏ qua tới số lần này trong cùng một ngày thì backend khóa lộ trình và bắt lập lộ trình mới. */
export const MAX_SKIPS_PER_DAY = 2;

/** Số hoạt động đã bỏ qua trong ngày, không tính khung đang xét. */
export function skippedCountExcluding(slots: RoadmapPlanSlot[] | undefined, slotId: number) {
  return (slots ?? []).filter((item) => item.id !== slotId && item.status === 'SKIPPED').length;
}
