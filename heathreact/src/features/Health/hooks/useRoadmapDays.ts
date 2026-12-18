import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { coachService, type RoadmapDayDetail } from '@/api/services/coach.service';

/** Lịch chi tiết đã lưu của một lộ trình; dùng chung cache giữa các màn hình để không tải lại mỗi lần mở. */
export function useRoadmapDays(roadmapId: number | null | undefined) {
  const enabled = Boolean(roadmapId && Number.isFinite(roadmapId) && roadmapId > 0);
  return useQuery({
    queryKey: ['roadmap', 'days', roadmapId],
    queryFn: () => coachService.roadmapDays(roadmapId!),
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
}

/** Lịch chi tiết đã sinh của bản xem trước (không gọi AI) – lịch đã sinh không đổi trừ khi lịch đăng ký đổi. */
export function usePreviewDays(previewId: string | null | undefined, optionIndex?: number | null) {
  return useQuery({
    queryKey: ['roadmap', 'preview-days', previewId, optionIndex ?? null],
    queryFn: () => coachService.previewDays(previewId!, optionIndex ?? undefined),
    enabled: Boolean(previewId),
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
  });
}

/** Lọc mục của đúng một ngày: mục đã có ngày cụ thể (bữa ăn, lịch từng ngày) khớp theo ngày, mục theo tuần khớp theo thứ. */
export function useDaySessions(details: RoadmapDayDetail[] | undefined, dayOfWeek: number | null, dateIso?: string | null) {
  return useMemo(
    () => (details ?? []).filter((item) => (item.date && dateIso ? item.date === dateIso : item.dayOfWeek === dayOfWeek)),
    [details, dayOfWeek, dateIso],
  );
}
