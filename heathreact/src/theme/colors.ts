import { Platform } from 'react-native';

/**
 * Bảng màu "Soft Light UI" — pastel, sáng, nhẹ nhàng.
 * Màu chủ đạo là hồng phấn mềm (soft rose) thay cho berry đậm,
 * nền sáng hơn, đường viền nhạt và gradient chuyển màu dịu.
 * Toàn bộ màn hình người dùng dùng bộ token này.
 */
export const colors = {
  // Brand — hồng phấn mềm
  primary: '#B25C8D',
  primaryDark: '#8E4468',
  primarySoft: '#FBE9F2',
  primarySofter: '#FEF5F9',

  // AI — tím lavender nhạt
  aiAccent: '#9578DE',
  aiAccentSoft: '#F2EEFC',

  // Neutrals — nền sáng
  background: '#F6F3F7',
  surface: '#FFFFFF',
  surfaceRaised: '#FAF7FA',
  secondary: '#EFE6EC',
  secondarySoft: '#F8F4F7',

  // Text — dịu hơn, không quá đen
  textPrimary: '#2A2429',
  textSecondary: '#8B8189',
  textTertiary: '#B4ABB2',
  textInverse: '#FFFFFF',

  // Status — pastel
  success: '#5EB187',
  successSoft: '#EDF8F2',
  warning: '#E7AC5E',
  warningSoft: '#FDF5E9',
  error: '#DB7683',
  errorSoft: '#FCEDEF',
  info: '#5F9CCC',
  infoSoft: '#EDF4FA',

  // Lines & overlays
  border: '#F1EAF1',
  borderStrong: '#E4D8E2',
  overlayScrim: 'rgba(42, 36, 41, 0.32)',
  scrimSoft: 'rgba(42, 36, 41, 0.14)',
} as const;

/**
 * Gradient mềm dùng cho card nổi bật (Soft Light UI).
 * Dùng `expo-linear-gradient` để chuyển màu mượt.
 */
export const gradients = {
  /** Card điểm sức khỏe / hero. */
  primary: ['#C87BA6', '#B25C8D', '#A4507F'] as const,
  /** Nền nhạt cho card AI. */
  ai: ['#F5F1FE', '#EDE7FB'] as const,
  /** Gradient cho nút AI (đủ tương phản với chữ trắng). */
  aiStrong: ['#A88CE8', '#9578DE', '#8568D2'] as const,
  /** Nền nhạt cho card cảnh báo. */
  warning: ['#FEF7EC', '#FBF0DF'] as const,
  /** Nền nhạt cho card thành công. */
  success: ['#F0FAF5', '#E4F5EC'] as const,
  /** Nền nhạt cho card lỗi. */
  error: ['#FDF0F2', '#FAE5E8'] as const,
  /** Nền nhạt cho card thông tin. */
  info: ['#F0F7FC', '#E6F0F8'] as const,
  /** Nền app (dùng cho background của screen). */
  background: ['#F8F6FA', '#F4F1F6'] as const,
} as const;

/**
 * Alias giữ lại tên cũ để các màn hình sẵn có (admin, bác sĩ, module khác)
 * không bị vỡ khi đổi bảng màu.
 */
export const palette = {
  ...colors,
  bg: colors.background,
  text: colors.textPrimary,
  textMuted: colors.textSecondary,
  accent: colors.aiAccent,
  accentSoft: colors.aiAccentSoft,
  danger: colors.error,
  dangerLight: colors.errorSoft,
  landmark: colors.info,
  landmarkProblem: colors.error,
} as const;

/**
 * Font: ưu tiên SF Pro trên iOS (system font) và Roboto trên Android.
 * Không cần tải file font nên không ảnh hưởng build native.
 */
export const fonts = {
  regular: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' })!,
  medium: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' })!,
  semibold: Platform.select({ ios: 'System', android: 'sans-serif-medium', default: 'System' })!,
  bold: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' })!,
} as const;
