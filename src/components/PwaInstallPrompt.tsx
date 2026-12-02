import React, { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';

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
  const [visible, setVisible] = useState(false);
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
    }, 600);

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

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => dismiss(false)}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.iconBadge}>
            <Ionicons name="phone-portrait-outline" size={26} color={THEME.primary} />
          </View>

          <Text style={styles.title}>앱으로 설치해 전체 화면으로 보기</Text>
          <Text style={styles.desc}>
            홈 화면에 앱을 추가하면 브라우저 위·아래 주소창 없이 실제 모바일
            앱처럼 넓고 쾌적하게 문화유산 도슨트를 이용할 수 있습니다.
          </Text>

          {deferredPrompt ? (
            <>
              <Pressable onPress={handleInstallPress} style={styles.primaryBtn}>
                <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>동의하고 앱 설치하기</Text>
              </Pressable>
              <Pressable
                onPress={() => dismiss(true)}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>
                  지금은 웹으로 볼게요
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.guideBox}>
                {isIos ? (
                  <>
                    <Text style={styles.guideStep}>
                      1. Safari 화면 아래 <Text style={styles.bold}>공유 버튼(□↑)</Text>을
                      눌러 주세요.
                    </Text>
                    <Text style={styles.guideStep}>
                      2. 메뉴에서{' '}
                      <Text style={styles.bold}>“홈 화면에 추가”</Text>를 선택하면
                      설치가 완료됩니다.
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.guideStep}>
                      1. 브라우저 오른쪽 위 <Text style={styles.bold}>메뉴(⋮)</Text>를
                      눌러 주세요.
                    </Text>
                    <Text style={styles.guideStep}>
                      2. <Text style={styles.bold}>“앱 설치”</Text> 또는{' '}
                      <Text style={styles.bold}>“홈 화면에 추가”</Text>를 선택해
                      주세요.
                    </Text>
                  </>
                )}
              </View>
              <Pressable
                onPress={() => dismiss(true)}
                style={styles.primaryBtn}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  확인했어요 (다시 보지 않기)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => dismiss(false)}
                style={styles.secondaryBtn}
              >
                <Text style={styles.secondaryBtnText}>나중에</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 24, 21, 0.55)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#E9F2EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.ink,
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    color: THEME.inkMuted,
  },
  guideBox: {
    backgroundColor: THEME.bg,
    borderRadius: 14,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  guideStep: {
    fontSize: 13.5,
    lineHeight: 20,
    color: THEME.ink,
  },
  bold: {
    fontWeight: '800',
    color: THEME.primary,
  },
  primaryBtn: {
    marginTop: 4,
    backgroundColor: THEME.primary,
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: THEME.inkMuted,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
