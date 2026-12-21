import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PlannedActivityType } from '@/api/services/coach.service';
import { favoriteActivitiesStore } from '@/features/Health/services/favoriteActivities';

const KEY = ['health', 'favorite-activities'] as const;

/**
 * Bộ môn yêu thích dùng chung cho bước 5 của wizard và Cài đặt cá nhân:
 * cùng một queryKey nên thêm/sửa/xoá ở chỗ này hiện ngay ở chỗ kia.
 */
export function useFavoriteActivities() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: favoriteActivitiesStore.list, staleTime: Infinity });
  const refresh = (items: unknown) => queryClient.setQueryData(KEY, items);
  const add = useMutation({
    mutationFn: ({ label, activityType }: { label: string; activityType?: PlannedActivityType }) =>
      favoriteActivitiesStore.add(label, activityType).then(() => favoriteActivitiesStore.list()),
    onSuccess: refresh,
  });
  const rename = useMutation({
    mutationFn: ({ id, label }: { id: string; label: string }) => favoriteActivitiesStore.rename(id, label),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => favoriteActivitiesStore.remove(id),
    onSuccess: refresh,
  });
  return { items: query.data ?? [], loading: query.isPending, add, rename, remove };
}
