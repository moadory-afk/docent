import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { FONT, RADIUS, SHADOW, SPACE, THEME } from '@/constants/theme';
import { MorningMistBackground } from '@/components/MorningMist';
import { getSignedInUser, markWelcomeShown, signOutAccount, type SignedInUser } from '@/services/auth';
import { LANGUAGE_OPTIONS, useLanguage, useT } from '@/i18n';

// 최초 접속 화면 — 5번 '아침 안개' 안.
// 연한 그린 그라데이션 위에 앱 아이콘(지붕선·해·발자국)을 크게 얹는다.
export default function WelcomeScreen() {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const [entering, setEntering] = useState(false);
  // 로그인 정보가 있으면 화면을 잠시만 보여주고 시작하기 없이 바로 홈으로 넘어간다.
  const [checkingSession, setCheckingSession] = useState(true);
  const [signedInUser, setSignedInUser] = useState<SignedInUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSignedInUser().then((user) => {
      if (cancelled) return;
      setSignedInUser(user);
      setCheckingSession(false);
      if (user) {
        // 로그인된 상태: 잠시 보여준 뒤 자동으로 홈으로
        setTimeout(() => { if (!cancelled) enterHome(); }, 900);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const enterHome = () => {
    if (entering) return;
    setEntering(true);
    markWelcomeShown();
    router.replace('/');
  };

  const handleStart = () => {
    if (checkingSession) return;
    if (signedInUser) {
      enterHome();
    } else {
      router.push('/auth?mode=signup');
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const result = await signOutAccount();
    setSigningOut(false);
    if (result.ok) setSignedInUser(null);
  };

  return (
    <View style={styles.root}>
      <MorningMistBackground />
      <SafeAreaView style={styles.safe}>
        <View style={styles.hero}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.appIcon}
            accessibilityLabel={t('나길동 앱 아이콘')}
          />
          <Text style={styles.title}>나길동</Text>
          <Text style={styles.subtitle}>{t('길동무가 들려주는 여행 이야기')}</Text>
          <Text style={styles.webNote}>
            {t('설치 없이 링크 하나로 바로 시작해요. 홈 화면에 추가하면 앱처럼 열리고, 새 코스·개선도 바로 반영돼요.')}
          </Text>
        </View>

        <View style={styles.actions}>
          {signedInUser ? (
            <Text style={styles.signedInText}>
              {t('{name}님으로 로그인되어 있어요', {
                name: signedInUser.displayName || signedInUser.username || signedInUser.email,
              })}
            </Text>
          ) : null}
          {signedInUser ? null : (
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                (pressed || checkingSession) && styles.pressed,
              ]}
              onPress={handleStart}
              disabled={checkingSession}
              accessibilityRole="button"
              accessibilityState={{ disabled: checkingSession }}
            >
              <Text style={styles.primaryButtonText}>{t('시작하기')}</Text>
            </Pressable>
          )}
          {signedInUser ? null : (
            <>
              <Pressable
                style={({ pressed }) => [styles.loginButton, pressed && styles.pressed]}
                onPress={() => router.push('/auth?mode=login')}
                accessibilityRole="button"
              >
                <Text style={styles.loginButtonText}>
                  {t('이미 계정이 있어요')} · {t('로그인')}
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.guestButton, pressed && styles.pressed]}
                onPress={enterHome}
                accessibilityRole="button"
              >
                <Text style={styles.guestButtonText}>{t('게스트로 둘러보기')}</Text>
              </Pressable>
            </>
          )}

          <View style={styles.languageRow}>
            {LANGUAGE_OPTIONS.map((option) => {
              const active = option.code === language;
              return (
                <Pressable
                  key={option.code}
                  onPress={() => setLanguage(option.code)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.languageChip, active && styles.languageChipActive]}
                >
                  <Text
                    style={[styles.languageText, active && styles.languageTextActive]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  safe: {
    flex: 1,
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.xl,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIcon: {
    width: 172,
    height: 172,
    borderRadius: 40,
    ...SHADOW.floating,
  },
  title: {
    marginTop: SPACE.xl,
    fontSize: 44,
    lineHeight: 54,
    fontWeight: '800',
    fontFamily: FONT.serif,
    color: THEME.primary,
    letterSpacing: -1,
  },
  subtitle: {
    marginTop: SPACE.sm,
    fontSize: 16,
    lineHeight: 25,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
  },
  webNote: {
    marginTop: SPACE.md,
    maxWidth: 340,
    fontSize: 13,
    lineHeight: 20,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
  },
  actions: {
    gap: SPACE.sm,
  },
  signedInText: {
    textAlign: 'center',
    fontSize: 14,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    marginBottom: SPACE.xs,
  },
  primaryButton: {
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.pill,
    paddingVertical: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: THEME.onPrimary,
    fontSize: 17,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  loginButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  loginButtonText: {
    color: THEME.primary,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: FONT.sans,
  },
  guestButton: {
    paddingVertical: 6,
    alignItems: 'center',
  },
  guestButtonText: {
    color: THEME.inkMuted,
    fontSize: 14,
    fontFamily: FONT.sans,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.75,
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginTop: SPACE.md,
  },
  languageChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: 'rgba(255, 253, 248, 0.7)',
  },
  languageChipActive: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
  },
  languageText: {
    fontSize: 12,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
  },
  languageTextActive: {
    color: THEME.primary,
    fontWeight: '700',
  },
});
