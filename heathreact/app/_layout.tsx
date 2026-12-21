import '@/global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import * as SystemUI from 'expo-system-ui';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from 'sonner-native';
import { useUserStore } from '@/stores/user';
import { clearCacheOnSessionChange } from '@/utils/sessionCache';
import { ensureNotificationPermission } from '@/services/systemNotifications';
import { useReviewChatRealtime } from '@/hooks/useReviewChatRealtime';

// Keep the file-based root route as the only app entry point. The root route
// then decides between auth and the protected area after token restoration.
export const unstable_settings = { initialRouteName: 'index' };

/** Nhận tin nhắn bổ sung thông tin realtime ở mọi trang (dấu đỏ trên biểu tượng nhận tin). */
function RealtimeChatBridge() {
  useReviewChatRealtime();
  return null;
}

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
      mutations: { retry: 0 },
    },
  }));
  const init = useUserStore((state) => state.init);

  // Đổi tài khoản → xoá dữ liệu tạm của tài khoản trước.
  React.useEffect(() => clearCacheOnSessionChange(queryClient), [queryClient]);

  React.useEffect(() => {
    void init();
    void SystemUI.setBackgroundColorAsync('#F6F3F7').catch(() => {});
    // Xin quyền thông báo hệ thống một lần (web/thiết bị không hỗ trợ thì bỏ qua im lặng).
    void ensureNotificationPermission();
  }, [init]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        {/* Nằm trong provider: hook realtime dùng useQueryClient của React Query. */}
        <RealtimeChatBridge />
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" options={{ animation: 'fade' }} />
          <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
          <Stack.Screen name="login" options={{ animation: 'fade' }} />
          <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="(user)" />
          <Stack.Screen name="admin" />
          <Stack.Screen name="doctor" />
          <Stack.Screen name="not-found" options={{ animation: 'fade' }} />
        </Stack>
        {/* Thông báo nổi dùng chung (src/utils/notify.ts) */}
        <Toaster position="top-center" richColors closeButton duration={3500} />
      </QueryClientProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
