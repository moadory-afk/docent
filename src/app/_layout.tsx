import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CURRENT_FONT, FONT, THEME } from '@/constants/theme';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { DocentProvider } from '@/context/DocentContext';
import { LanguageProvider, useT } from '@/i18n';
import { MorningMistBackground } from '@/components/MorningMist';
import { shouldSkipWelcome, shouldSkipWelcomeSync } from '@/services/auth';

function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('field-note-fonts')) return;
    const style = document.createElement('style');
    style.id = 'field-note-fonts';
    // 선택된 글꼴만 로드한다. 7종 전부 @import하면 직렬 로딩으로
    // 첫 화면 폰트 적용이 늦어진다. 설정 미리보기용 전체 로드는
    // 내 산책 설정 화면에서 따로 주입한다.
    const FONT_CSS: Record<string, string[]> = {
      pretendard: [
        'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
      ],
      suit: [
        'https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css',
      ],
      plex: [
        'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap',
      ],
      'noto-serif': [
        'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
        'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;700;900&display=swap',
      ],
      'gowun-batang': [
        'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
        'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap',
      ],
      'nanum-myeongjo': [
        'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
        'https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&display=swap',
      ],
      maruburi: [
        'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
        'https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css',
      ],
    };
    const urls = FONT_CSS[CURRENT_FONT.id] ?? FONT_CSS.pretendard;
    // index.html 주입 스크립트가 이미 글꼴 CSS를 <link>로 받았으면
    // @import로 다시 받지 않는다(순차 체인·FOUT 방지).
    const alreadyLinked = document.querySelector('link[data-docent-font]');
    style.textContent = `
      ${alreadyLinked ? '' : urls.map((u) => `@import url('${u}');`).join('\n      ')}
      body, input, textarea, button { font-family: ${FONT.sans}; letter-spacing: -0.01em; -webkit-font-smoothing: antialiased; }
    `;
    document.head.appendChild(style);
  }, []);
}

export default function RootLayout() {
  useWebFonts();
  return (
    <LanguageProvider>
      <RootContent />
    </LanguageProvider>
  );
}

function RootContent() {
  const t = useT();
  const pathname = usePathname();
  // 최초 접속 게이트: 홈('/')으로 처음 들어온 새 사용자만 웰컴 화면으로 보낸다.
  // 기존 사용자(앱 상태·로그인 세션 있음)와 딥링크 진입은 건드리지 않는다.
  const gateDoneRef = useRef(false);
  const [gatePending, setGatePending] = useState(
    () => shouldSkipWelcomeSync() !== true,
  );

  useEffect(() => {
    if (gateDoneRef.current) return;
    if (pathname !== '/') {
      // 딥링크 진입은 게이트를 적용하지 않는다(스플래시는 홈에서만 보인다)
      gateDoneRef.current = true;
      return;
    }
    let cancelled = false;
    shouldSkipWelcome().then((skip) => {
      if (cancelled) return;
      gateDoneRef.current = true;
      setGatePending(false);
      if (!skip) router.replace('/welcome');
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);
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
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="auth" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="course-start" options={{ headerShown: false }} />
          <Stack.Screen name="explore" options={{ headerShown: false }} />
          <Stack.Screen
            name="nearby"
            options={{
              title: t('지금 당신 곁에 문화유산'),
              headerBackTitle: t('뒤로'),
            }}
          />
          <Stack.Screen
            name="heritage/[id]"
            options={{
              title: '나길동',
              headerBackTitle: t('뒤로'),
            }}
          />
          <Stack.Screen name="admin/add-course" options={{ headerShown: false }} />
        </Stack>
        <PwaInstallPrompt />
        {gatePending && pathname === '/' && (
          <View style={styles.gateSplash} pointerEvents="none">
            <MorningMistBackground />
          </View>
        )}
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
  gateSplash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: THEME.bg,
  },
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
