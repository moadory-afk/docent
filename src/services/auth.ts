import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabase, isSupabaseConfigured } from './supabaseClient';

// 최초 접속 화면(웰컴)을 이미 봤는지 여부. 게스트 진입·로그인·가입 성공 시 기록한다.
export const ONBOARDED_STORAGE_KEY = 'docent-onboarded-v1';
// 기존 사용 판정용 — 이미 앱을 쓰던 사용자는 웰컴 화면을 건너뛴다.
const APP_STATE_STORAGE_KEY = 'docent_app_state_v1';

export { isSupabaseConfigured };

export async function markOnboarded(): Promise<void> {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ONBOARDED_STORAGE_KEY, '1');
    }
  } catch {
    // 저장 실패해도 진입은 막지 않는다
  }
  await AsyncStorage.setItem(ONBOARDED_STORAGE_KEY, '1').catch(() => {});
}

// 웹에서는 동기적으로 판정해 홈이 잠깐 보였다가 웰컴으로 튀는 것을 막는다.
// true = 웰컴을 건너뛰어도 됨, false = 웰컴 표시, null = 비동기 확인 필요(네이티브)
export function shouldSkipWelcomeSync(): boolean | null {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const ls = window.localStorage;
      if (ls.getItem(ONBOARDED_STORAGE_KEY)) return true;
      // 기존 사용자: 앱 상태(스탬프·내 코스 등)가 이미 있으면 건너뛴다
      if (ls.getItem(APP_STATE_STORAGE_KEY)) return true;
      // Supabase 로그인 세션이 남아 있으면 건너뛴다
      for (let i = 0; i < ls.length; i += 1) {
        const key = ls.key(i);
        if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) return true;
      }
      return false;
    }
  } catch {
    return true; // 접근 불가 환경에서는 기존 흐름을 막지 않는다
  }
  return null;
}

export async function shouldSkipWelcome(): Promise<boolean> {
  const sync = shouldSkipWelcomeSync();
  if (sync !== null) return sync;
  try {
    const [onboarded, appState] = await Promise.all([
      AsyncStorage.getItem(ONBOARDED_STORAGE_KEY),
      AsyncStorage.getItem(APP_STATE_STORAGE_KEY),
    ]);
    if (onboarded || appState) return true;
    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      if (data.session) return true;
    }
  } catch {
    return true;
  }
  return false;
}

export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; messageKey: string };

// Supabase 에러 원문을 화면 문구(한국어 원문 키)로 바꾼다. 번역은 i18n 사전이 맡는다.
function mapAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) {
    return '이메일 또는 비밀번호가 맞지 않아요.';
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return '이미 가입된 이메일이에요. 로그인해 주세요.';
  }
  if (m.includes('password') && (m.includes('at least') || m.includes('weak') || m.includes('short'))) {
    return '비밀번호는 6자 이상으로 정해 주세요.';
  }
  if (m.includes('invalid email') || m.includes('unable to validate email')) {
    return '이메일 형식을 확인해 주세요.';
  }
  if (m.includes('email not confirmed')) {
    return '메일함에서 확인 메일을 먼저 눌러 주세요.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return '요청이 많아요. 잠시 뒤 다시 시도해 주세요.';
  }
  if (m.includes('fetch') || m.includes('network')) {
    return '네트워크 연결을 확인해 주세요.';
  }
  return '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: name.trim() } },
  });
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  // 이메일 확인이 켜진 프로젝트는 세션 없이 가입만 된다
  return { ok: true, needsEmailConfirmation: !data.session };
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  return { ok: true };
}

export async function resetPassword(email: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  return { ok: true };
}
