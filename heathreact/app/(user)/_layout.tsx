import { useUserStore } from '@/stores/user';
import { Stack, router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { colors } from '@/theme/tokens';

export default function UserLayout() {
  const token = useUserStore((state) => state.token);
  const role = useUserStore((state) => state.role);
  const initialized = useUserStore((state) => state.initialized);

  React.useEffect(() => {
    if (!initialized) return;
    if (!token) router.replace('/login');
    else if (role === 'ROLE_ADMIN') router.replace('/admin');
    else if (role === 'ROLE_DOCTOR') router.replace('/doctor');
  }, [initialized, role, token]);

  if (!initialized || !token || role !== 'ROLE_USER') {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}><ActivityIndicator color={colors.primary} /></View>;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* 5 tab chinh: khong animation de chuyen tab nhanh gap nhu iOS */}
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="nutrition" options={{ animation: 'none' }} />
      <Stack.Screen name="nutrition-profile" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-create" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-roadmaps" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-calendar" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-day" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-today" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="nutrition-evaluation" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="beauty" options={{ animation: 'none' }} />
      <Stack.Screen name="coach" options={{ animation: 'none' }} />
      <Stack.Screen name="roadmap" options={{ animation: 'none' }} />
      <Stack.Screen name="roadmap-overview" options={{ animation: 'none' }} />
      <Stack.Screen name="roadmap-detail" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="roadmap-day" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="roadmap-day-detail" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="running-evidence" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="running-cardio" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="profile" options={{ animation: 'none' }} />
      <Stack.Screen name="home" options={{ animation: 'none' }} />
      <Stack.Screen name="workout" options={{ animation: 'none' }} />
      <Stack.Screen name="fitness-home" options={{ animation: 'none' }} />
      <Stack.Screen name="active-workout" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="progress" options={{ animation: 'none' }} />
    </Stack>
  );
}
