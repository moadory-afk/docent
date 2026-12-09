import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { THEME } from '@/constants/theme';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { DocentProvider } from '@/context/DocentContext';

export default function RootLayout() {
  const content = (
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
          <Stack.Screen name="course-start" options={{ headerShown: false }} />
          <Stack.Screen name="course-edit" options={{ headerShown: false }} />
          <Stack.Screen
            name="explore"
            options={{
              title: '코스 탐색',
              headerBackTitle: '뒤로',
            }}
          />
          <Stack.Screen
            name="nearby"
            options={{
              title: '지금 당신 곁에 문화유산',
              headerBackTitle: '뒤로',
            }}
          />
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

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webOuter}>
        <View style={styles.webMobileFrame}>{content}</View>
      </View>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  webOuter: {
    flex: 1,
    backgroundColor: '#E5DFD3',
    alignItems: 'center',
  },
  webMobileFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 440,
    backgroundColor: THEME.bg,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 4 },
    overflow: 'hidden',
  },
});
