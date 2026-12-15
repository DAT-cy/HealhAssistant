import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Không hardcode host production: đọc từ EXPO_PUBLIC_API_BASE_URL hoặc Expo extra.
const defaultBaseURL = Platform.OS === 'android' ? 'http://10.0.2.2:8084' : 'http://localhost:8084';

/**
 * Chọn base URL theo nền tảng.
 * - iOS/Android: dùng `EXPO_PUBLIC_API_BASE_URL` (IP LAN trong file `.env`) để thiết bị thật gọi được backend.
 * - Web: nếu host trong `.env` là IP LAN, trình duyệt trên máy dev gọi localhost nhanh và ổn định hơn.
 */
function resolveBaseURL() {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL ?? Constants.expoConfig?.extra?.apiBaseUrl;
  if (!configured) return defaultBaseURL;
  if (Platform.OS !== 'web') return configured;
  // Web: thay IP LAN bằng localhost để tránh phụ thuộc địa chỉ IP động của máy dev.
  return configured.replace(/^https?:\/\/(?:\d{1,3}\.){3}\d{1,3}/, 'http://localhost');
}

export const baseURL = resolveBaseURL();
export const apiVersion = '/api/v1';
