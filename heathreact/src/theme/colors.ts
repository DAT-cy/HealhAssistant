import { Platform } from 'react-native';

/**
 * Bảng màu "Ocean Sport UI" — xanh nước biển thể thao, tương phản cao,
 * nền sáng mát, đường viền xanh dương nhạt. Toàn bộ màn hình dùng bộ token này.
 */
export const colors = {
  // Brand — xanh nước biển đậm, nổi bật trên nền trắng
  primary: '#0B5FA5',
  primaryDark: '#07457A',
  primarySoft: '#E3F0FB',
  primarySofter: '#F2F8FD',

  // AI — xanh dương tươi
  aiAccent: '#2563EB',
  aiAccentSoft: '#EAF1FE',

  // Neutrals — nền sáng, hơi xanh biển
  background: '#F1F7FC',
  surface: '#FFFFFF',
  surfaceRaised: '#F6FAFE',
  secondary: '#E1EEF8',
  secondarySoft: '#EDF5FC',

  // Text — xám xanh đậm, dễ đọc
  textPrimary: '#122B42',
  textSecondary: '#5B7890',
  textTertiary: '#92ABBE',
  textInverse: '#FFFFFF',

  // Status — rõ ràng, không lẫn vào brand
  success: '#16A34A',
  successSoft: '#E8F8EE',
  warning: '#D97706',
  warningSoft: '#FEF5E7',
  error: '#DC2626',
  errorSoft: '#FEECEC',
  info: '#0284C7',
  infoSoft: '#E1F1FC',

  // Lines & overlays
  border: '#E1EEF8',
  borderStrong: '#C3DCEF',
  overlayScrim: 'rgba(13, 36, 56, 0.32)',
  scrimSoft: 'rgba(13, 36, 56, 0.14)',
} as const;

/**
 * Gradient nước biển dùng cho card nổi bật (Ocean Sport UI).
 * Dùng `expo-linear-gradient` để chuyển màu mượt.
 */
export const gradients = {
  /** Card điểm sức khỏe / hero. */
  primary: ['#1485D6', '#0B5FA5', '#07457A'] as const,
  /** Nền nhạt cho card AI. */
  ai: ['#EFF5FF', '#E3EDFE'] as const,
  /** Gradient cho nút AI (đủ tương phản với chữ trắng). */
  aiStrong: ['#3B82F6', '#2563EB', '#1D4ED8'] as const,
  /** Nền nhạt cho card cảnh báo. */
  warning: ['#FFF9EE', '#FEF2DF'] as const,
  /** Nền nhạt cho card thành công. */
  success: ['#F0FBF4', '#E1F6E9'] as const,
  /** Nền nhạt cho card lỗi. */
  error: ['#FFF2F2', '#FDE5E5'] as const,
  /** Nền nhạt cho card thông tin. */
  info: ['#EDF8FE', '#DFF1FB'] as const,
  /** Nền app (dùng cho background của screen). */
  background: ['#F6FAFF', '#EBF4FC'] as const,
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
