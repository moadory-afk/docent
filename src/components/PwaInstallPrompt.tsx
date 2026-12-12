import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT } from '@/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface Window {
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const DISMISS_KEY = 'docent_pwa_prompt_dismissed_v1';

export function PwaInstallPrompt() {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [isIos] = useState(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    return /iPhone|iPad|iPod/i.test(window.navigator.userAgent || '');
  });
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      Boolean(nav.standalone) ||
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches);

    if (isStandalone) return;

    const ua = nav.userAgent || '';
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    if (!isMobile) return;

    try {
      if (window.localStorage.getItem(DISMISS_KEY) === '1') {
        return;
      }
    } catch {
      // Ignore storage errors
    }

    const onReady = () => {
      if (window.__deferredInstallPrompt) {
        setDeferredPrompt(window.__deferredInstallPrompt);
      }
    };

    const onAppInstalled = () => {
      window.__deferredInstallPrompt = null;
      setDeferredPrompt(null);
      setVisible(false);
    };

    window.addEventListener('docent-install-ready', onReady);
    window.addEventListener('appinstalled', onAppInstalled);

    const timer = window.setTimeout(() => {
      if (window.__deferredInstallPrompt) {
        setDeferredPrompt(window.__deferredInstallPrompt);
      }
      setVisible(true);
    }, 8000);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('docent-install-ready', onReady);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (Platform.OS !== 'web' || !visible) return null;

  const dismiss = (remember: boolean) => {
    if (remember && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DISMISS_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
    setVisible(false);
  };

  const handleInstallPress = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        window.__deferredInstallPrompt = null;
        setDeferredPrompt(null);
        setVisible(false);
      }
    } catch {
      // Ignore prompt errors
    }
  };

  // 번역문 안의 {bold}/{bold2} 자리만 굵게 렌더링한다 (언어별 어순 유지).
  const renderGuideStep = (source: string, bold: string, bold2?: string) => {
    const text = t(source, { bold: '\u0001', bold2: '\u0002' });
    return text
      .split(/([\u0001\u0002])/)
      .map((part, i) =>
        part === '\u0001' ? (
          <Text key={i} style={styles.bold}>
            {bold}
          </Text>
        ) : part === '\u0002' ? (
          <Text key={i} style={styles.bold}>
            {bold2}
          </Text>
        ) : (
          part
        ),
      );
  };

  return (
    <View style={styles.bannerWrap} pointerEvents="box-none">
      <View style={styles.banner}>
        <View style={styles.bannerRow}>
          <View style={styles.iconBadge}>
            <Ionicons name="phone-portrait-outline" size={20} color={THEME.primary} />
          </View>
          <View style={styles.bannerTextCol}>
            <Text style={styles.title}>{t('나길동을 홈 화면에 추가해 보세요')}</Text>
            <Text style={styles.desc} numberOfLines={expanded ? undefined : 2}>
              {t('주소창 없이 전체 화면으로, 답사 노트를 바로 펼칠 수 있어요.')}
            </Text>
          </View>
          <Pressable
            onPress={() => dismiss(false)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={t('설치 안내 닫기')}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={18} color={THEME.inkMuted} />
          </Pressable>
        </View>

        {expanded && !deferredPrompt ? (
          <View style={styles.guideBox}>
            {isIos ? (
              <>
                <Text style={styles.guideStep}>
                  {renderGuideStep('1. Safari 아래쪽 {bold}을 눌러 주세요.', t('공유 버튼'))}
                </Text>
                <Text style={styles.guideStep}>
                  {renderGuideStep(
                    '2. 메뉴에서 {bold}를 선택하면 설치가 완료됩니다.',
                    t('‘홈 화면에 추가’'),
                  )}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.guideStep}>
                  {renderGuideStep('1. 브라우저 오른쪽 위 {bold}을 눌러 주세요.', t('메뉴 버튼'))}
                </Text>
                <Text style={styles.guideStep}>
                  {renderGuideStep(
                    '2. {bold} 또는 {bold2}를 선택해 주세요.',
                    t('‘앱 설치’'),
                    t('‘홈 화면에 추가’'),
                  )}
                </Text>
              </>
            )}
          </View>
        ) : null}

        <View style={styles.actionRow}>
          {deferredPrompt ? (
            <Pressable
              onPress={handleInstallPress}
              accessibilityRole="button"
              accessibilityLabel={t('앱 설치하기')}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Ionicons name="download-outline" size={16} color={THEME.onPrimary} />
              <Text style={styles.primaryBtnText}>{t('앱 설치하기')}</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={expanded ? t('설치 방법 접기') : t('설치 방법 보기')}
              accessibilityState={{ expanded }}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
            >
              <Text style={styles.primaryBtnText}>
                {expanded ? t('방법 접기') : t('설치 방법 보기')}
              </Text>
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={THEME.onPrimary}
              />
            </Pressable>
          )}
          <Pressable
            onPress={() => dismiss(true)}
            accessibilityRole="button"
            accessibilityLabel={t('설치 안내 다시 보지 않기')}
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryBtnText}>{t('다시 보지 않기')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  bannerWrap: {
    position: 'absolute',
    left: SPACE.lg,
    right: SPACE.lg,
    bottom: 88, // 하단 탭바 위
    zIndex: 50,
    alignItems: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.md,
    ...SHADOW.floating,
  },
  bannerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.md },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: { flex: 1, gap: 2, paddingTop: 2 },
  title: { ...TYPE.title, fontFamily: FONT.serif, color: THEME.ink },
  desc: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  closeBtn: {
    width: 44,
    height: 44,
    marginTop: -SPACE.sm,
    marginRight: -SPACE.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
  },
  guideBox: {
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.md,
    padding: SPACE.md,
    gap: SPACE.sm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  guideStep: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink },
  bold: { fontWeight: '600', color: THEME.primary },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  primaryBtn: {
    flex: 1,
    minHeight: 44,
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.lg,
  },
  primaryBtnText: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.onPrimary },
  secondaryBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
  },
  secondaryBtnText: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
});
