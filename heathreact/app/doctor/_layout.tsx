import { Stack, router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AdminNavBar, NavBarPresenceProvider } from '@/components/ui/AdminNavBar';
import { useDoctorTab } from '@/stores/doctorTab';
import { useUserStore } from '@/stores/user';

export default function DoctorLayout() {
  const token = useUserStore((state) => state.token);
  const role = useUserStore((state) => state.role);
  const initialized = useUserStore((state) => state.initialized);
  const tab = useDoctorTab((state) => state.tab);
  React.useEffect(() => { if (!initialized) return; if (!token) router.replace('/login'); else if (role !== 'ROLE_DOCTOR') router.replace('/(user)'); }, [initialized, role, token]);
  if (!initialized || !token || role !== 'ROLE_DOCTOR') return <View style={styles.loading}><ActivityIndicator color="#635BFF" /></View>;

  // Menu cố định gắn một lần cho cả khu vực Bác sĩ: chuyển trang chỉ đổi nội dung phía trên.
  return (
    <NavBarPresenceProvider>
    <View style={styles.shell}>
      <Stack
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
      >
        {/* Menu cố định của bác sĩ: đổi mục không nên có slide trang, giống 5 tab bên user. */}
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="knowledge" options={{ animation: 'none' }} />
        <Stack.Screen name="exercises" options={{ animation: 'none' }} />
      </Stack>
      <AdminNavBar isDoctor tab={tab} />
    </View>
    </NavBarPresenceProvider>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
