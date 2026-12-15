import { useEffect, useMemo } from 'react';
import { debounce as debounceFn } from '@/utils/performance';

/**
 * Trả về một hàm debounce theo `fn` và `delay`.
 * Khi `fn`/`delay` đổi (hoặc component unmount), lần gọi đang chờ bị hủy
 * để không chạy nhầm callback cũ và không rò rỉ timer.
 */
export function useDebounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  const debounced = useMemo(() => debounceFn(fn, delay), [fn, delay]);
  useEffect(() => () => debounced.cancel(), [debounced]);
  return debounced;
}
