import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { THEME } from '@/constants/theme';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { DocentProvider } from '@/context/DocentContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DocentProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: THEME.bg },
            headerTintColor: THEME.ink,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: THEME.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="heritage/[id]"
            options={{
              title: '문화유산 도슨트',
              headerBackTitle: '뒤로',
            }}
          />
          <Stack.Screen
            name="admin/add-course"
            options={{
              title: '관리자 · 코스 등록',
              headerBackTitle: '뒤로',
            }}
          />
        </Stack>
        <PwaInstallPrompt />
      </DocentProvider>
    </SafeAreaProvider>
  );
}
