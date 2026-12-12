import React, { useEffect, useState } from 'react';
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
  isEmailIdentifier,
  isGoogleAuthEnabled,
  isSupabaseConfigured,
  isValidUsername,
  markWelcomeShown,
  resetPassword,
  signInWithGoogle,
  signInWithIdentifier,
  signUpWithIdentifier,
} from '@/services/auth';
import { DocentIcon } from '@/components/icons';
import { useT } from '@/i18n';

type AuthMode = 'signup' | 'login';

// 회원가입·로그인 화면 — Supabase Auth(이메일/비밀번호) 연동.
// /auth?mode=signup | /auth?mode=login 으로 들어오고 화면 안에서 전환할 수 있다.
export default function AuthScreen() {
  const t = useT();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<AuthMode>(
    params.mode === 'login' ? 'login' : 'signup',
  );
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(
    null,
  );

  const configured = isSupabaseConfigured();
  // 구글 provider가 대시보드에서 켜지기 전에는 「준비 중」 배지를 보인다.
  const [googleReady, setGoogleReady] = useState(false);
  useEffect(() => {
    let alive = true;
    isGoogleAuthEnabled().then((enabled) => {
      if (alive) setGoogleReady(enabled);
    });
    return () => {
      alive = false;
    };
  }, []);
  const isSignup = mode === 'signup';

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
    if (isSignup && !name.trim()) {
      setMessage({ kind: 'error', text: t('이름을 입력해 주세요.') });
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
        ? await signUpWithIdentifier(name, identifier, password)
        : await signInWithIdentifier(identifier, password);
      if (!result.ok) {
        setMessage({ kind: 'error', text: t(result.messageKey) });
        return;
      }
      if (result.needsEmailConfirmation) {
        setMessage({
          kind: 'info',
          text: isEmailIdentifier(identifier)
            ? t('확인 메일을 보냈어요. 메일함에서 확인을 누른 뒤 로그인해 주세요.')
            : t('가입은 됐지만 바로 로그인되지 않았어요. 잠시 뒤 로그인해 보세요.'),
        });
        setMode('login');
        return;
      }
      await enterApp();
    } finally {
      setBusy(false);
    }
  };

  const continueWithGoogle = async () => {
    if (busy) return;
    setMessage(null);
    setBusy(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        setMessage({ kind: 'info', text: t(result.messageKey) });
        setBusy(false);
      }
      // 성공 시 웹에서는 구글 로그인 페이지로 이동하므로 busy를 유지한다.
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
              <Text style={styles.title}>{isSignup ? t('회원가입') : t('로그인')}</Text>
              <Text style={styles.subtitle}>
                {isSignup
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

              {isSignup && (
                <>
                  <Text style={styles.label}>{t('이름')}</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder={t('길동무 이름')}
                    placeholderTextColor={THEME.inkLight}
                    autoComplete="name"
                    style={styles.input}
                  />
                </>
              )}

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
                </Text>
              )}

              <Text style={styles.label}>{t('비밀번호')}</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder={isSignup ? t('6자 이상') : t('비밀번호')}
                placeholderTextColor={THEME.inkLight}
                secureTextEntry
                autoCapitalize="none"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                onSubmitEditing={submit}
                style={styles.input}
              />

              {!isSignup && (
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
                    {isSignup ? t('가입하고 시작하기') : t('로그인')}
                  </Text>
                )}
              </Pressable>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t('또는')}</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* 구글 OAuth — 대시보드에서 provider를 켜기 전에는 준비 중 배지 표시 */}
              <Pressable
                onPress={continueWithGoogle}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={
                  googleReady
                    ? t('구글로 계속하기')
                    : `${t('구글로 계속하기')} · ${t('준비 중')}`
                }
                style={({ pressed }) => [
                  styles.googleButton,
                  (pressed || busy) && styles.buttonDimmed,
                ]}
              >
                <View style={styles.googleMark}>
                  <Text style={styles.googleMarkText}>G</Text>
                </View>
                <Text style={styles.googleButtonText}>{t('구글로 계속하기')}</Text>
                {!googleReady && (
                  <View style={styles.googleBadge}>
                    <Text style={styles.googleBadgeText}>{t('준비 중')}</Text>
                  </View>
                )}
              </Pressable>

              {/* 카카오 OAuth는 대시보드 설정 후 연동 예정 — 지금은 외형만 */}
              <Pressable
                onPress={() =>
                  setMessage({
                    kind: 'info',
                    text: t('카카오 로그인은 준비 중이에요. 아이디나 이메일로 먼저 시작해 주세요.'),
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${t('카카오로 계속하기')} · ${t('준비 중')}`}
                style={({ pressed }) => [
                  styles.kakaoButton,
                  pressed && styles.buttonDimmed,
                ]}
              >
                <DocentIcon
                  name="chat"
                  size={20}
                  color="#191919"
                  accentColor="#191919"
                  filled
                />
                <Text style={styles.kakaoButtonText}>{t('카카오로 계속하기')}</Text>
                <View style={styles.kakaoBadge}>
                  <Text style={styles.kakaoBadgeText}>{t('준비 중')}</Text>
                </View>
              </Pressable>

              <Pressable
                onPress={enterApp}
                accessibilityRole="button"
                style={styles.guestButton}
              >
                <Text style={styles.guestText}>{t('게스트로 둘러보기')}</Text>
              </Pressable>
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchText}>
                {isSignup ? t('이미 계정이 있어요') : t('계정이 없으신가요?')}
              </Text>
              <Pressable
                onPress={() => switchMode(isSignup ? 'login' : 'signup')}
                accessibilityRole="button"
              >
                <Text style={styles.switchLink}>
                  {isSignup ? t('로그인') : t('회원가입')}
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
