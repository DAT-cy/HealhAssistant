export interface DebouncedFunction<T extends (...args: any[]) => any> {
  (...args: Parameters<T>): void;
  /** Hủy lần gọi đang chờ (dùng khi unmount để không rò rỉ timer). */
  cancel: () => void;
}

export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number,
): DebouncedFunction<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const debounced = (...args: Parameters<T>) => {
    if (timeout !== undefined) clearTimeout(timeout);
    timeout = setTimeout(() => {
      timeout = undefined;
      fn(...args);
    }, delay);
  };
  debounced.cancel = () => {
    if (timeout !== undefined) clearTimeout(timeout);
    timeout = undefined;
  };
  return debounced;
}

export function stringConcatenation(...args: string[]): string {
  return args.join('');
}
