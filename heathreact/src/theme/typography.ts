import { fonts } from './colors';

/**
 * Typography theo phong cách iOS: tiêu đề lớn, chữ hơi rộng, trọng lượng rõ ràng.
 * Dùng font hệ thống (SF Pro trên iOS, Roboto trên Android) để không cần asset font.
 */
export const typography = {
  /** Tiêu đề màn hình lớn (iOS large title). */
  largeTitle: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.6 },
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 40, fontWeight: '700' as const, letterSpacing: -0.8 },
  heading1: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, fontWeight: '700' as const, letterSpacing: -0.4 },
  heading2: { fontFamily: fonts.semibold, fontSize: 19, lineHeight: 25, fontWeight: '600' as const, letterSpacing: -0.2 },
  heading3: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, fontWeight: '600' as const, letterSpacing: -0.1 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22, fontWeight: '500' as const },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, fontWeight: '400' as const },
  captionBold: { fontFamily: fonts.semibold, fontSize: 12, lineHeight: 17, fontWeight: '600' as const },
  micro: { fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 14, fontWeight: '600' as const, letterSpacing: 0.2 },
  button: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
  /** Nhãn viết hoa nhỏ dùng cho eyebrow / section label. */
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15, fontWeight: '600' as const, letterSpacing: 0.8 },
} as const;
