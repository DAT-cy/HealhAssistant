import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'auth_token';

/**
 * Web không có SecureStore (native module), nên dùng localStorage làm nơi lưu tạm.
 * Điều này CHỈ áp dụng cho web, iOS/Android vẫn dùng SecureStore như cũ.
 */
const isWeb = Platform.OS === 'web';

function webStorage(): Storage | null {
  if (!isWeb) return null;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Bộ tiện ích lưu trữ an toàn cho Android/iOS.
 * Trên web dùng localStorage (SecureStore không hỗ trợ nền tảng web).
 */
export const appStorage = {
  async getItem(key: string): Promise<string | null> {
    const web = webStorage();
    if (web) {
      try {
        return web.getItem(key);
      } catch (e) {
        console.warn(`[appStorage] getItem failed for key "${key}":`, e);
        return null;
      }
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch (e) {
      console.warn(`[appStorage] getItem failed for key "${key}":`, e);
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const web = webStorage();
    if (web) {
      try {
        web.setItem(key, value);
      } catch (e) {
        console.warn(`[appStorage] setItem failed for key "${key}":`, e);
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch (e) {
      console.warn(`[appStorage] setItem failed for key "${key}":`, e);
    }
  },

  async removeItem(key: string): Promise<void> {
    const web = webStorage();
    if (web) {
      try {
        web.removeItem(key);
      } catch (e) {
        console.warn(`[appStorage] removeItem failed for key "${key}":`, e);
      }
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch (e) {
      console.warn(`[appStorage] removeItem failed for key "${key}":`, e);
    }
  },
};

export async function getToken(): Promise<string | null> {
  return appStorage.getItem(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  return appStorage.setItem(TOKEN_KEY, token);
}

export async function removeToken(): Promise<void> {
  return appStorage.removeItem(TOKEN_KEY);
}
