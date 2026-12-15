import { Platform } from 'react-native';

/**
 * Shadow mềm kiểu "Soft Light UI": rất nhẹ, tông hồng phấn thay vì đen,
 * tạo cảm giác nổi nhẹ trên nền sáng thay vì nặng nề.
 */
export const shadows = {
  none: Platform.select({ ios: { shadowColor: 'transparent', shadowOpacity: 0 }, android: { elevation: 0 } }),
  /** Card thường — rất nhẹ. */
  card: Platform.select({
    ios: { shadowColor: '#8E4468', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
    android: { elevation: 1 },
  }),
  /** Card nổi bật / nút. */
  raised: Platform.select({
    ios: { shadowColor: '#B25C8D', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 4 },
  }),
  /** Bottom sheet / modal. */
  modal: Platform.select({
    ios: { shadowColor: '#2A2429', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } },
    android: { elevation: 10 },
  }),
  /** Tab bar nổi. */
  float: Platform.select({
    ios: { shadowColor: '#8E4468', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
    android: { elevation: 8 },
  }),
} as const;
