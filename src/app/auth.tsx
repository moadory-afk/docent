import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { FONT, RADIUS, SHADOW, SPACE, THEME } from '@/constants/theme';
import { MorningMistBackground } from '@/components/MorningMist';
import {
  type AuthResult,
  consumeAuthRedirectError,
  hasPasswordRecoveryRedirect,
  isEmailIdentifier,
  isSupabaseConfigured,
  isValidUsername,
  markWelcomeShown,
  resetPassword,
  signInWithGoogle,
  signInWithKakao,
  signInWithIdentifier,
  signUpWithIdentifier,
  updatePassword,
} from '@/services/auth';
import { DocentIcon } from '@/components/icons';
import { useT } from '@/i18n';

type AuthMode = 'signup' | 'login' | 'reset';

// 구글 G·카카오 말풍선 실제 브랜드 아이콘
function GoogleIcon({ size = 20 }: { size?: number }) {
  if (Platform.OS !== 'web') {
    return <Text style={{ fontSize: size - 2, fontWeight: '700', color: '#4285F4' }}>G</Text>;
  }
  const paths: [string, string][] = [
    ['#4285F4', 'M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z'],
    ['#34A853', 'M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z'],
    ['#FBBC05', 'M5.27 14.29A7.2 7.2 0 0 1 4.89 12c0-.8.14-1.57.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z'],
    ['#EA4335', 'M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 11.99 11.99 0 0 0 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z'],
  ];
  return React.createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
    ...paths.map(([fill, d], i) => React.createElement('path', { key: i, fill, d })),
  );
}

function KakaoIcon({ size = 20 }: { size?: number }) {
  if (Platform.OS !== 'web') {
    return (
      <DocentIcon name="chat" size={size} color="#191919" accentColor="#191919" filled />
    );
  }
  return React.createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, style: { display: 'block', flexShrink: 0 } },
    React.createElement('path', {
      fill: '#191919',
      d: 'M12 3C6.48 3 2 6.58 2 11c0 2.83 1.87 5.31 4.68 6.72-.2.74-.73 2.67-.83 3.08-.13.5.18.5.38.36.16-.11 2.6-1.77 3.02-2.05.87.13 1.79.2 2.75.2 5.52 0 10-3.58 10-8S17.52 3 12 3z',
    }),
  );
}



// 회원가입·로그인 화면 — Supabase Auth(이메일/비밀번호) 연동.
// /auth?mode=signup | /auth?mode=login 으로 들어오고 화면 안에서 전환할 수 있다.
export default function AuthScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ mode?: string; authError?: string }>();
  const [mode, setMode] = useState<AuthMode>(() =>
    params.mode === 'reset' || hasPasswordRecoveryRedirect()
      ? 'reset'
      : params.mode === 'login'
        ? 'login'
        : 'signup',
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  // 소셜 로그인·메일 링크 오류를 첫 화면부터 보여준다.
  // 오류는 홈에서 넘어온 파라미터(authError)나 이 화면 주소에 실린 값을 읽는다.
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(
    () => {
      const key = params.authError || consumeAuthRedirectError();
      return key ? { kind: 'error', text: t(key) } : null;
    },
  );

  const configured = isSupabaseConfigured();
  const isSignup = mode === 'signup';
  const isReset = mode === 'reset';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setMessage(null);
  };

  const enterApp = async () => {
    markWelcomeShown();
    router.replace('/');
  };

  const submit = async () => {
    if (busy) return;
    setMessage(null);
    if (isReset) {
      if (password.length < 6) {
        setMessage({ kind: 'error', text: t('비밀번호는 6자 이상으로 정해 주세요.') });
        return;
      }
      if (password !== passwordConfirm) {
        setMessage({ kind: 'error', text: t('비밀번호가 서로 달라요. 다시 입력해 주세요.') });
        return;
      }
      setBusy(true);
      try {
        const result = await updatePassword(password);
        if (!result.ok) {
          setMessage({ kind: 'error', text: t(result.messageKey) });
          return;
        }
        await enterApp();
      } finally {
        setBusy(false);
      }
      return;
    }
    if (isEmailIdentifier(identifier)) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
        setMessage({ kind: 'error', text: t('이메일 형식을 확인해 주세요.') });
        return;
      }
    } else if (!isValidUsername(identifier)) {
      setMessage({
        kind: 'error',
        text: t('아이디는 영문 소문자·숫자 3~20자로 정해 주세요.'),
      });
      return;
    }
    if (password.length < 6) {
      setMessage({ kind: 'error', text: t('비밀번호는 6자 이상으로 정해 주세요.') });
      return;
    }
    setBusy(true);
    try {
      const result = isSignup
        ? await signUpWithIdentifier(identifier, password)
        : await signInWithIdentifier(identifier, password);
      if (!result.ok) {
        setMessage({ kind: 'error', text: t(result.messageKey) });
        return;
      }
      if (result.needsEmailConfirmation) {
        // 아이디 가입은 확인할 메일함이 없어, 세션이 안 생겼으면
        // 자동확인 설정 전 상태다. 기다리라고 하지 말고 다른 방법을 안내한다.
        setMessage({
          kind: isEmailIdentifier(identifier) ? 'info' : 'error',
          text: isEmailIdentifier(identifier)
            ? t('확인 메일을 보냈어요. 메일함에서 확인을 누른 뒤 로그인해 주세요.')
            : t('아이디 가입이 아직 활성화되지 않았어요. 이메일이나 구글·카카오로 가입해 주세요.'),
        });
        if (isEmailIdentifier(identifier)) setMode('login');
        return;
      }
      await enterApp();
    } finally {
      setBusy(false);
    }
  };

  const continueWithSocial = async (signIn: () => Promise<AuthResult>) => {
    if (busy) return;
    setMessage(null);
    setBusy(true);
    try {
      const result = await signIn();
      if (!result.ok) {
        setMessage({ kind: 'info', text: t(result.messageKey) });
        setBusy(false);
      }
      // 성공 시 웹에서는 소셜 로그인 페이지로 이동하므로 busy를 유지한다.
    } catch {
      setMessage({
        kind: 'error',
        text: t('문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.'),
      });
      setBusy(false);
    }
  };

  const forgotPassword = async () => {
    if (busy) return;
    if (!isEmailIdentifier(identifier) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier.trim())) {
      setMessage({
        kind: 'error',
        text: t('비밀번호 재설정은 이메일로 가입한 계정만 가능해요. 이메일을 입력해 주세요.'),
      });
      return;
    }
    setBusy(true);
    try {
      const result = await resetPassword(identifier);
      setMessage(
        result.ok
          ? { kind: 'info', text: t('비밀번호 재설정 메일을 보냈어요.') }
          : { kind: 'error', text: t(result.messageKey) },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <MorningMistBackground />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={t('뒤로')}
              style={styles.backButton}
            >
              <Text style={styles.backText}>‹ {t('뒤로')}</Text>
            </Pressable>

            <View style={styles.header}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.appIcon}
                accessibilityLabel={t('나길동 앱 아이콘')}
              />
              <Text style={styles.title}>
                {isReset ? t('새 비밀번호 정하기') : isSignup ? t('회원가입') : t('로그인')}
              </Text>
              <Text style={styles.subtitle}>
                {isReset
                  ? t('새 비밀번호를 입력하면 바로 로그인돼요')
                  : isSignup
                    ? t('스탬프와 내 코스를 안전하게 보관해요')
                    : t('다시 오셨네요, 길동무님')}
              </Text>
            </View>

            <View style={styles.card}>
              {!configured && (
                <Text style={styles.notice}>
                  {t('아직 로그인 서버가 연결되지 않았어요. 게스트로 먼저 둘러보실 수 있어요.')}
                </Text>
              )}

              {!isReset && (
                <>
              <Text style={styles.label}>{t('아이디 또는 이메일')}</Text>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                placeholder={t('아이디 또는 name@example.com')}
                placeholderTextColor={THEME.inkLight}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="username"
                style={styles.input}
              />
              {isSignup && (
                <Text style={styles.hint}>
                  {t('아이디는 영문 소문자·숫자 3~20자예요. 이메일로 가입해도 돼요.')}
                  {'\n'}
                  {t('아이디로 가입하면 비밀번호를 잊었을 때 재설정 메일을 받을 수 없어요.')}
                </Text>
              )}
                </>
              )}

              <Text style={styles.label}>{isReset ? t('새 비밀번호') : t('비밀번호')}</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={isSignup || isReset ? t('6자 이상') : t('비밀번호')}
                placeholderTextColor={THEME.inkLight}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignup || isReset ? 'new-password' : 'current-password'}
                onSubmitEditing={isReset ? undefined : submit}
                style={styles.input}
              />
              {isReset && (
                <>
                  <Text style={styles.label}>{t('새 비밀번호 확인')}</Text>
                  <TextInput
                    value={passwordConfirm}
                    onChangeText={setPasswordConfirm}
                    placeholder={t('한 번 더 입력해 주세요')}
                    placeholderTextColor={THEME.inkLight}
                    secureTextEntry
                    autoCapitalize="none"
                    autoComplete="new-password"
                    onSubmitEditing={submit}
                    style={styles.input}
                  />
                </>
              )}

              {mode === 'login' && (
                <Pressable
                  onPress={forgotPassword}
                  accessibilityRole="button"
                  style={styles.forgotButton}
                >
                  <Text style={styles.forgotText}>{t('비밀번호를 잊으셨나요?')}</Text>
                </Pressable>
              )}

              {message && (
                <Text
                  style={[
                    styles.message,
                    message.kind === 'error' ? styles.messageError : styles.messageInfo,
                  ]}
                >
                  {message.text}
                </Text>
              )}

              <Pressable
                onPress={submit}
                disabled={busy || !configured}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || busy || !configured) && styles.buttonDimmed,
                ]}
              >
                {busy ? (
                  <ActivityIndicator color={THEME.onPrimary} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {isReset
                      ? t('새 비밀번호로 시작하기')
                      : isSignup
                        ? t('가입하고 시작하기')
                        : t('로그인')}
                  </Text>
                )}
              </Pressable>

              {!isReset && (
                <>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('또는')}</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* 구글 OAuth */}
              <Pressable
                onPress={() => continueWithSocial(signInWithGoogle)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t('구글로 계속하기')}
                style={({ pressed }) => [
                  styles.googleButton,
                  (pressed || busy) && styles.buttonDimmed,
                ]}
              >
                <GoogleIcon size={20} />
                <Text style={styles.googleButtonText}>{t('구글로 계속하기')}</Text>
              </Pressable>

              {/* 카카오 OAuth */}
              <Pressable
                onPress={() => continueWithSocial(signInWithKakao)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t('카카오로 계속하기')}
                style={({ pressed }) => [
                  styles.kakaoButton,
                  (pressed || busy) && styles.buttonDimmed,
                ]}
              >
                <KakaoIcon size={20} />
                <Text style={styles.kakaoButtonText}>{t('카카오로 계속하기')}</Text>
              </Pressable>

              <Pressable
                onPress={enterApp}
                accessibilityRole="button"
                style={styles.guestButton}
              >
                <Text style={styles.guestText}>{t('게스트로 둘러보기')}</Text>
              </Pressable>
                </>
              )}
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchText}>
                {isReset
                  ? t('링크가 만료됐나요?')
                  : isSignup
                    ? t('이미 계정이 있어요')
                    : t('계정이 없으신가요?')}
              </Text>
              <Pressable
                onPress={() => switchMode(isReset || isSignup ? 'login' : 'signup')}
                accessibilityRole="button"
              >
                <Text style={styles.switchLink}>
                  {isReset || isSignup ? t('로그인') : t('회원가입')}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  },
  flex: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.xxl,
  },
  backButton: {
    paddingVertical: SPACE.md,
    alignSelf: 'flex-start',
  },
  backText: {
    fontSize: 15,
    color: THEME.primary,
    fontWeight: '600',
    fontFamily: FONT.sans,
  },
  header: {
    alignItems: 'center',
    marginBottom: SPACE.xl,
  },
  appIcon: {
    width: 84,
    height: 84,
    borderRadius: 20,
    ...SHADOW.card,
  },
  title: {
    marginTop: SPACE.lg,
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    fontFamily: FONT.serif,
    color: THEME.primary,
  },
  subtitle: {
    marginTop: SPACE.xs,
    fontSize: 14,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    textAlign: 'center',
  },
  card: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.lg,
    padding: SPACE.xl,
    ...SHADOW.card,
  },
  notice: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.accent,
    fontFamily: FONT.sans,
    marginBottom: SPACE.lg,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.ink,
    fontFamily: FONT.sans,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.bg,
    paddingHorizontal: SPACE.lg,
    paddingVertical: 13,
    fontSize: 16,
    color: THEME.ink,
    fontFamily: FONT.sans,
    marginBottom: SPACE.lg,
  },
  forgotButton: {
    alignSelf: 'flex-end',
    marginTop: -SPACE.sm,
    marginBottom: SPACE.lg,
  },
  forgotText: {
    fontSize: 13,
    color: THEME.accent,
    fontFamily: FONT.sans,
  },
  hint: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    marginTop: -SPACE.sm,
    marginBottom: SPACE.lg,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FONT.sans,
    marginBottom: SPACE.lg,
  },
  messageError: {
    color: THEME.danger,
  },
  messageInfo: {
    color: THEME.primary,
  },
  primaryButton: {
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.pill,
    paddingVertical: 15,
    alignItems: 'center',
    minHeight: 52,
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: THEME.onPrimary,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  buttonDimmed: {
    opacity: 0.6,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    marginVertical: SPACE.lg,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: THEME.border,
  },
  dividerText: {
    fontSize: 13,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
  },
  googleButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.pill,
    paddingVertical: 15,
    paddingHorizontal: SPACE.lg,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    marginBottom: SPACE.md,
  },
  googleMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#E7DFCE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleMarkText: {
    color: '#4285F4',
    fontSize: 14,
    fontWeight: '800',
    fontFamily: FONT.sans,
  },
  googleButtonText: {
    color: THEME.ink,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  googleBadge: {
    backgroundColor: THEME.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  googleBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  kakaoButton: {
    backgroundColor: '#FEE500',
    borderRadius: RADIUS.pill,
    paddingVertical: 15,
    paddingHorizontal: SPACE.lg,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  kakaoButtonText: {
    color: 'rgba(0, 0, 0, 0.85)',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  kakaoBadge: {
    backgroundColor: '#191919',
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  kakaoBadgeText: {
    color: '#FEE500',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: FONT.sans,
  },
  guestButton: {
    paddingTop: SPACE.lg,
    alignItems: 'center',
  },
  guestText: {
    fontSize: 14,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
    textDecorationLine: 'underline',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACE.sm,
    marginTop: SPACE.xl,
  },
  switchText: {
    fontSize: 14,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
  },
  switchLink: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.accent,
    fontFamily: FONT.sans,
  },
});
