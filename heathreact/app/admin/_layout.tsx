import { useUserStore } from '@/stores/user';
import { Stack, router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AdminNavBar } from '@/components/ui/AdminNavBar';

export default function AdminLayout() {
  const token = useUserStore((state) => state.token);
  const role = useUserStore((state) => state.role);
  const initialized = useUserStore((state) => state.initialized);

  React.useEffect(() => {
    if (!initialized) return;
    if (!token) router.replace('/login');
    else if (role !== 'ROLE_ADMIN') router.replace('/(user)');
  }, [initialized, role, token]);

  if (!initialized || !token || role !== 'ROLE_ADMIN') {
    return <View style={styles.loading}><ActivityIndicator color="#B25C8D" /></View>;
  }

  // Menu cố định gắn một lần cho cả khu vực Admin: chuyển trang chỉ đổi nội dung phía trên.
  return (
    <View style={styles.shell}>
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
      <AdminNavBar isDoctor={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F3F7' },
});
