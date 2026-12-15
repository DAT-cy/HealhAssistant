import * as ExpoRouter from 'expo-router';

/**
 * Lấy các segment của route hiện tại một cách "an toàn": trong môi trường test,
 * `expo-router` thường bị mock một phần nên `useSegments` có thể không tồn tại.
 * Khi đó trả về mảng rỗng thay vì làm vớ toàn bộ màn hình.
 */
export function useOptionalSegments(): string[] {
  try {
    return ExpoRouter.useSegments() ?? [];
  } catch {
    return [];
  }
}

/**
 * Chuyển danh sách segment thành tên route mà sidebar dùng để đánh dấu module đang mở.
 * Ví dụ: ['(user)', 'roadmap'] -> 'roadmap', ['(user)'] -> 'index'.
 */
export function routeNameFromSegments(segments: string[]): string | undefined {
  const groupIndex = segments.findIndex((segment) => segment === '(user)');
  const candidates = groupIndex >= 0 ? segments.slice(groupIndex + 1) : segments;
  if (!candidates.length) return groupIndex >= 0 ? 'index' : undefined;
  return candidates[candidates.length - 1];
}
