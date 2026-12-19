import { Platform } from 'react-native';
import { getSupabase, isSupabaseConfigured } from './supabaseClient';
import { removeWebPushSubscription } from './webPush';

export { isSupabaseConfigured };

// 최초 화면(아침 안개 웰컴)은 로그인 여부와 상관없이 앱을 열 때마다 한 번 보여준다.
// 같은 실행 안에서는 홈으로 돌아올 때 다시 띄우지 않도록 메모리 플래그만 쓴다.
let welcomeShownThisSession = false;

export function shouldShowWelcomeOnce(): boolean {
  if (welcomeShownThisSession) return false;
  welcomeShownThisSession = true;
  return true;
}

export function markWelcomeShown(): void {
  welcomeShownThisSession = true;
}

export interface SignedInUser {
  email: string;
  displayName: string;
  username: string;
  isAdmin: boolean;
  avatarUrl: string;
  // 예전에 등록한 프로필 사진들(현재 사진·소셜 사진 포함, 최신순).
  avatarHistory: string[];
}

// 관리자 계정(이메일 기준). 관리자 메뉴는 이 계정으로 로그인했을 때만 보인다.
const ADMIN_EMAILS = ['moadory71@gmail.com', 'moadory@gmail.com', 'kbtl74@naver.com'];

// Supabase Auth는 이메일이 필수라, 아이디 가입은 내부 전용 이메일로 바꿔 저장한다.
// 아이디 -> {아이디}@id.nagildong.app (실제 메일 주소 아님, 로그인 매핑 전용)
const USERNAME_EMAIL_DOMAIN = 'id.nagildong.app';
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,19}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(raw));
}

export function isEmailIdentifier(raw: string): boolean {
  return raw.trim().includes('@');
}

// 아이디 또는 이메일을 Supabase 로그인용 이메일로 바꾼다.
export function identifierToEmail(identifier: string): string {
  const value = identifier.trim().toLowerCase();
  return isEmailIdentifier(value) ? value : `${value}@${USERNAME_EMAIL_DOMAIN}`;
}

function usernameFromEmail(email: string): string {
  const suffix = `@${USERNAME_EMAIL_DOMAIN}`;
  return email.toLowerCase().endsWith(suffix) ? email.slice(0, -suffix.length) : '';
}

// 회원가입(소셜 로그인) 때 가져온 기본 프로필 사진.
// avatar_url은 사용자가 사진을 바꾸면 덮어써지므로, 제공자 identity에 남은
// 원본(avatar_url/picture/profile_image 등)을 따로 챙겨 이력에서 사라지지 않게 한다.
function socialAvatarUrls(user: {
  identities?: { identity_data?: Record<string, unknown> }[] | null;
}): string[] {
  const urls: string[] = [];
  for (const identity of user.identities ?? []) {
    const data = identity.identity_data ?? {};
    for (const key of ['avatar_url', 'picture', 'profile_image', 'profile_image_url', 'thumbnail_image', 'image']) {
      const value = data[key];
      if (typeof value === 'string' && value.trim().length > 0) urls.push(value.trim());
    }
  }
  return [...new Set(urls)];
}

function avatarUrlsFromMeta(meta: Record<string, unknown> | undefined): string[] {
  return [
    meta?.avatar_url,
    ...(Array.isArray(meta?.avatar_history) ? meta.avatar_history : []),
    meta?.picture,
    meta?.profile_image,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
}

export async function getSignedInUser(): Promise<SignedInUser | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const metaName = (
      typeof user.user_metadata?.display_name === 'string'
        ? user.user_metadata.display_name
        : typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name
          : typeof user.user_metadata?.name === 'string'
            ? user.user_metadata.name
            : ''
    ).trim();
    const email = user.email ?? '';
    const username =
      typeof user.user_metadata?.username === 'string'
        ? user.user_metadata.username
        : usernameFromEmail(email);
    // 아이디 가입 계정은 내부 이메일이라 화면에 이메일로 보여주지 않는다
    // 현재 사진·등록 이력 뒤에 소셜 기본 사진을 붙여, 사진을 바꾼 뒤에도
    // 가입 때 가져온 기본 사진을 이력에서 다시 고를 수 있게 한다.
    const avatarHistory = [
      ...new Set([...avatarUrlsFromMeta(user.user_metadata), ...socialAvatarUrls(user)]),
    ];
    return { email: username ? '' : email, displayName: metaName, username, isAdmin: ADMIN_EMAILS.includes(email.toLowerCase()), avatarUrl: avatarHistory[0] || '', avatarHistory };
  } catch {
    return null;
  }
}

export type AuthResult =
  | { ok: true; needsEmailConfirmation?: boolean }
  | { ok: false; messageKey: string };

// Supabase 에러 원문을 화면 문구(한국어 원문 키)로 바꾼다. 번역은 i18n 사전이 맡는다.
function mapAuthError(message: string, identifierKind: 'id' | 'email' = 'email'): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) {
    return '아이디(이메일) 또는 비밀번호가 맞지 않아요.';
  }
  if (m.includes('already registered') || m.includes('already exists')) {
    return identifierKind === 'id'
      ? '이미 사용 중인 아이디예요. 다른 아이디를 정해 주세요.'
      : '이미 가입된 이메일이에요. 로그인해 주세요.';
  }
  if (m.includes('password') && (m.includes('at least') || m.includes('weak') || m.includes('short'))) {
    return '비밀번호는 6자 이상으로 정해 주세요.';
  }
  if (m.includes('invalid email') || m.includes('unable to validate email')) {
    return '이메일 형식을 확인해 주세요.';
  }
  if (m.includes('email not confirmed')) {
    // 아이디 계정은 확인할 메일함이 없다. 자동확인 트리거(마이그레이션
    // 20261219) 적용 전 계정이면 메일 안내 대신 다른 가입 방법을 알린다.
    return identifierKind === 'id'
      ? '이 아이디는 아직 활성화되지 않았어요. 이메일이나 구글·카카오로 가입해 주세요.'
      : '메일함에서 확인 메일을 먼저 눌러 주세요.';
  }
  if (m.includes('same password') || m.includes('different from the old')) {
    return '이전과 다른 비밀번호로 정해 주세요.';
  }
  if (m.includes('session') && (m.includes('missing') || m.includes('expired') || m.includes('invalid'))) {
    return '링크가 만료됐어요. 비밀번호 재설정을 다시 요청해 주세요.';
  }
  if (m.includes('rate limit') || m.includes('too many')) {
    return '요청이 많아요. 잠시 뒤 다시 시도해 주세요.';
  }
  if (m.includes('fetch') || m.includes('network')) {
    return '네트워크 연결을 확인해 주세요.';
  }
  return '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
}

function webOrigin(): string | undefined {
  return Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.origin
    ? window.location.origin
    : undefined;
}

// identifier는 아이디 또는 이메일. 아이디면 내부 이메일로 매핑해 가입한다.
// 이름은 받지 않는다 — 표시는 아이디/이메일, 구글 등 외부 계정은 제공자 이름을 쓴다.
export async function signUpWithIdentifier(
  identifier: string,
  password: string,
): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const isEmail = isEmailIdentifier(identifier);
  const username = isEmail ? '' : normalizeUsername(identifier);
  const origin = webOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: identifierToEmail(identifier),
    password,
    options: {
      data: { ...(username ? { username } : {}) },
      // 이메일 가입 확인 메일이 앱 로그인 화면으로 돌아오게 한다.
      // (대시보드 Redirect URLs에 {origin}/auth 등록 필요)
      ...(isEmail && origin ? { emailRedirectTo: `${origin}/auth?mode=login` } : null),
    },
  });
  if (error) {
    return { ok: false, messageKey: mapAuthError(error.message, isEmail ? 'email' : 'id') };
  }
  // 이메일 확인이 켜진 프로젝트는 세션 없이 가입만 된다. 아이디 가입은
  // 자동확인 트리거(마이그레이션 20261219)가 적용되면 세션이 바로 생기고,
  // 적용 전이면 세션이 없어 화면이 다른 가입 방법을 안내한다.
  return { ok: true, needsEmailConfirmation: !data.session };
}

export const signUpWithEmail = signUpWithIdentifier;

// identifier는 아이디 또는 이메일 모두 받는다.
export async function signInWithIdentifier(
  identifier: string,
  password: string,
): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { error } = await supabase.auth.signInWithPassword({
    email: identifierToEmail(identifier),
    password,
  });
  if (error) {
    return {
      ok: false,
      messageKey: mapAuthError(error.message, isEmailIdentifier(identifier) ? 'email' : 'id'),
    };
  }
  return { ok: true };
}

export const signInWithEmail = signInWithIdentifier;

export async function resetPassword(email: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const origin = webOrigin();
  // 재설정 메일 링크가 새 비밀번호 입력 화면(/auth?mode=reset)으로 돌아오게 한다.
  // 대시보드 Redirect URLs에 {origin}/auth 가 없으면 Site URL로만 돌아온다.
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    ...(origin ? { redirectTo: `${origin}/auth?mode=reset` } : null),
  });
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  return { ok: true };
}

// 재설정 링크로 들어온 세션에서 새 비밀번호를 정한다.
export async function updatePassword(password: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { data } = await supabase.auth.getSession();
  if (!data.session) {
    return { ok: false, messageKey: '링크가 만료됐어요. 비밀번호 재설정을 다시 요청해 주세요.' };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  return { ok: true };
}

// 계정 삭제. anon 키로는 auth.users를 지울 수 없어 서버 RPC
// (마이그레이션 20261219의 delete_own_account)를 부른다.
// RPC가 아직 없으면 성공한 척하지 않고 준비 중으로 안내한다.
export async function deleteOwnAccount(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const { data } = await supabase.auth.getSession();
  if (!data.session) return { ok: false, messageKey: '로그인이 필요해요.' };
  const { error } = await supabase.rpc('delete_own_account');
  if (error) {
    const m = `${error.code ?? ''} ${error.message}`.toLowerCase();
    if (
      m.includes('pgrst202') ||
      m.includes('could not find the function') ||
      m.includes('does not exist')
    ) {
      return {
        ok: false,
        messageKey: '계정 삭제는 아직 준비 중이에요. 관리자에게 삭제를 요청해 주세요.',
      };
    }
    return { ok: false, messageKey: '계정 삭제에 실패했어요. 잠시 뒤 다시 시도해 주세요.' };
  }
  // 계정이 사라졌으니 이 기기 푸시 구독도 떼고 세션을 정리한다.
  await removeWebPushSubscription().catch(() => {});
  await supabase.auth.signOut().catch(() => {});
  return { ok: true };
}

// OAuth/메일 링크 복귀 URL에 실린 오류를 읽고 주소에서 지운다.
// 실패하면 지금까지는 조용히 게스트 홈으로 떨어져 이유를 알 수 없었다.
// 오류가 있으면 화면 문구 키를, 없으면 null을 돌려준다.
export function consumeAuthRedirectError(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    const pick = (key: string) => url.searchParams.get(key) || hashParams.get(key) || '';
    const error = pick('error');
    const description = pick('error_description');
    if (!error && !description) return null;
    // 새로고침·뒤로가기에서 같은 오류가 다시 뜨지 않게 주소에서 제거한다.
    for (const key of ['error', 'error_code', 'error_description']) {
      url.searchParams.delete(key);
      hashParams.delete(key);
    }
    const restHash = hashParams.toString();
    window.history.replaceState(
      null,
      '',
      `${url.pathname}${url.search}${restHash ? `#${restHash}` : ''}`,
    );
    const text = `${error} ${description}`.toLowerCase();
    if (text.includes('access_denied') || text.includes('user cancelled') || text.includes('canceled')) {
      return '로그인이 취소됐어요. 다시 시도해 주세요.';
    }
    if (text.includes('expired') || text.includes('otp_expired')) {
      return '링크가 만료됐어요. 비밀번호 재설정을 다시 요청해 주세요.';
    }
    if (text.includes('provider') && (text.includes('disabled') || text.includes('not enabled'))) {
      return '이 로그인 방법은 아직 준비 중이에요. 아이디나 이메일로 먼저 시작해 주세요.';
    }
    return '로그인에 실패했어요. 잠시 뒤 다시 시도해 주세요.';
  } catch {
    return null;
  }
}

// 재설정 링크 복귀인지 주소에서 확인한다. detectSessionInUrl이 해시를
// 소비하기 전에 화면이 먼저 읽을 수 있게, 지우지 않고 여부만 본다.
export function hasPasswordRecoveryRedirect(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    return (
      url.searchParams.get('type') === 'recovery' ||
      hashParams.get('type') === 'recovery' ||
      url.searchParams.get('mode') === 'reset'
    );
  } catch {
    return false;
  }
}

export async function updateDisplayName(name: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '로그인이 필요해요.' };
  const { error } = await supabase.auth.updateUser({ data: { display_name: name.trim() } });
  if (error) return { ok: false, messageKey: '닉네임 저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.' };
  return { ok: true };
}

export async function updateAvatarUrl(avatarUrl: string): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '로그인이 필요해요.' };
  // 이전 사진을 지우지 않고 이력에 남겨, 프로필에서 다시 골라 쓸 수 있게 한다.
  // 업로드 사진은 data URL이라 메타데이터가 커지므로 최근 8장까지만 보관한다.
  const { data } = await supabase.auth.getSession();
  const sessionUser = data.session?.user;
  const previous = avatarUrlsFromMeta(sessionUser?.user_metadata);
  const social = sessionUser ? socialAvatarUrls(sessionUser) : [];
  // 최근 8장까지만 보관하되, 소셜 기본 사진은 개수 제한에 밀려 사라지지 않게 남긴다.
  const recent = [...new Set([avatarUrl, ...previous])].filter((v) => !social.includes(v));
  const avatarHistory = [...recent.slice(0, Math.max(0, 8 - social.length)), ...social];
  const { error } = await supabase.auth.updateUser({
    data: { avatar_url: avatarUrl, avatar_history: avatarHistory },
  });
  if (error) return { ok: false, messageKey: '프로필 사진 저장에 실패했어요.' };
  return { ok: true };
}

export async function signOutAccount(): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: true };
  // 세션이 살아 있을 때 이 기기 푸시 구독을 서버에서 떼어낸다.
  // 기기 기록(스탬프 등) 분리는 DocentContext가 인증 상태 변화를 보고 처리한다.
  await removeWebPushSubscription().catch(() => {});
  const { error } = await supabase.auth.signOut();
  if (error) return { ok: false, messageKey: '로그아웃에 실패했어요. 잠시 뒤 다시 시도해 주세요.' };
  return { ok: true };
}

// 소셜 OAuth(구글·카카오): Supabase 대시보드에서 provider를 켜기 전에는 준비 중으로 안내한다.
// /auth/v1/settings의 external 값으로 활성화 여부를 확인한다.
export type SocialProvider = 'google' | 'kakao';

const SOCIAL_LABELS: Record<SocialProvider, string> = {
  google: '구글',
  kakao: '카카오',
};

export async function isSocialAuthEnabled(provider: SocialProvider): Promise<boolean> {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();
  if (!url || !anonKey) return false;
  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: anonKey },
    });
    if (!res.ok) return false;
    const settings = (await res.json()) as {
      external?: Partial<Record<SocialProvider, boolean>>;
    };
    return settings.external?.[provider] === true;
  } catch {
    return false;
  }
}

export async function signInWithSocial(provider: SocialProvider): Promise<AuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  const label = SOCIAL_LABELS[provider];
  if (!(await isSocialAuthEnabled(provider))) {
    return {
      ok: false,
      messageKey: `${label} 로그인은 준비 중이에요. 아이디나 이메일로 먼저 시작해 주세요.`,
    };
  }
  if (Platform.OS !== 'web') {
    // 네이티브는 딥링크 세션 교환이 필요해 아직 준비 중으로 안내한다.
    return {
      ok: false,
      messageKey: `${label} 로그인은 준비 중이에요. 아이디나 이메일로 먼저 시작해 주세요.`,
    };
  }
  const origin = webOrigin();
  const redirectTo = origin ? `${origin}/` : undefined;
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      // 카카오는 이메일 동의항목이 비즈앱 전용이라 닉네임·프로필 사진만 요청한다.
      ...(provider === 'kakao' ? { scopes: 'profile_nickname profile_image' } : null),
    },
  });
  if (error) return { ok: false, messageKey: mapAuthError(error.message) };
  // 웹에서는 소셜 로그인 페이지로 이동하므로 여기 도달하면 리다이렉트 중이다.
  return { ok: true };
}

export const isGoogleAuthEnabled = () => isSocialAuthEnabled('google');
export const signInWithGoogle = () => signInWithSocial('google');
export const isKakaoAuthEnabled = () => isSocialAuthEnabled('kakao');
export const signInWithKakao = () => signInWithSocial('kakao');
