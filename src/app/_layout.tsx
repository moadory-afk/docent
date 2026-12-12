import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CURRENT_FONT, FONT, THEME } from '@/constants/theme';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { DocentProvider } from '@/context/DocentContext';

function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('field-note-fonts')) return;
    const style = document.createElement('style');
    style.id = 'field-note-fonts';
    style.textContent = `
      @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css');
      @import url('https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css');
      @import url('https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css');
      @import url('https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=Nanum+Myeongjo:wght@400;700;800&family=Noto+Serif+KR:wght@400;600;700;900&display=swap');
      body, input, textarea, button { font-family: ${FONT.sans}; letter-spacing: -0.01em; -webkit-font-smoothing: antialiased; }
    `;
    document.head.appendChild(style);
  }, []);
}

export default function RootLayout() {
  useWebFonts();
  const content = (
    <SafeAreaProvider>
      <DocentProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: THEME.bg },
            headerTintColor: THEME.ink,
            headerTitleStyle: { fontWeight: CURRENT_FONT.headingWeight, fontFamily: FONT.serif, color: THEME.ink },
            contentStyle: { backgroundColor: THEME.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="course-start" options={{ headerShown: false }} />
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
    backgroundColor: '#E9E1CF',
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
