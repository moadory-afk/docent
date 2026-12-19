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
import { consumeAuthRedirectError, shouldShowWelcomeOnce } from '@/services/auth';

function useWebFonts() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('field-note-fonts')) return;
    const dokdo = document.createElement('link');
    dokdo.rel = 'stylesheet';
    dokdo.href = 'https://fonts.googleapis.com/css2?family=East+Sea+Dokdo&display=swap';
    document.head.appendChild(dokdo);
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
    const urls = [...(FONT_CSS[CURRENT_FONT.id] ?? FONT_CSS.pretendard), 'https://fonts.googleapis.com/css2?family=East+Sea+Dokdo&display=swap'];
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
  // 최초 화면 게이트: 로그인 정보가 있어도 앱을 열면 아침 안개 웰컴을 먼저 보여준다.
  // 같은 실행에서 홈으로 돌아올 때는 다시 띄우지 않고, 딥링크 진입은 건드리지 않는다.
  const gateDoneRef = useRef(false);
  const [gatePending, setGatePending] = useState(true);
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setGatePending(false);
  }

  useEffect(() => {
    if (pathname !== '/') {
      gateDoneRef.current = true;
      return;
    }
    if (gateDoneRef.current) return;
    gateDoneRef.current = true;
    // 소셜 로그인 실패는 홈('/')으로 돌아오는데, 오류를 읽어 로그인
    // 화면에서 이유를 보여준다. 안 그러면 조용히 게스트 홈으로 떨어진다.
    const authError = consumeAuthRedirectError();
    if (authError) {
      router.replace({
        pathname: '/auth',
        params: { mode: 'login', authError },
      } as never);
      return;
    }
    if (shouldShowWelcomeOnce()) {
      router.replace('/welcome');
    }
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
          <Stack.Screen name="exhibition" options={{ headerShown: false }} />
          <Stack.Screen
            name="nearby"
            options={{
              title: t('지금 나의 주변'),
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
