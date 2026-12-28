import { Platform } from 'react-native';

/**
 * Shadow mềm kiểu "Ocean Sport UI": rất nhẹ, tông xanh thể thao,
 * tạo cảm giác nổi nhẹ trên nền sáng.
 */
export const shadows = {
  none: Platform.select({ ios: { shadowColor: 'transparent', shadowOpacity: 0 }, android: { elevation: 0 } }),
  /** Card thường — rất nhẹ. */
  card: Platform.select({
    ios: { shadowColor: '#07457A', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 1 },
  }),
  /** Card nổi bật / nút. */
  raised: Platform.select({
    ios: { shadowColor: '#0B5FA5', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 4 },
  }),
  /** Bottom sheet / modal. */
  modal: Platform.select({
    ios: { shadowColor: '#122B42', shadowOpacity: 0.14, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } },
    android: { elevation: 10 },
  }),
  /** Tab bar nổi. */
  float: Platform.select({
    ios: { shadowColor: '#07457A', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 8 },
  }),
} as const;
