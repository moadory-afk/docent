import { Platform } from 'react-native';
import { getSupabase } from './supabaseClient';
import type { SupportReminder } from './supportReminder';

// 웹푸시(PWA) 구독 + 서버 발송용 예약 동기화.
//
// 준비 상태: 서버(Vercel)에 VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY가 없거나
// DB 마이그레이션(20261216_web_push.sql)이 아직 적용되지 않았으면
// 조용히 건너뛴다. 그 경우에도 기존 기기 내 알림(앱 열 때 표시)은
// 그대로 동작하므로, 서버 준비 전후로 코드 교체가 필요 없다.
//
// iOS는 홈 화면에 설치한 PWA(iOS 16.4+)에서만 웹푸시가 되고,
// 권한 요청은 사용자 동작(알림 버튼 누르기) 안에서 해야 한다.

export type WebPushStatus =
  | 'subscribed' // 구독 완료 + 서버에 저장됨
  | 'unsupported' // 웹이 아니거나 PushManager 없음(미설치 iOS 사파리 등)
  | 'denied' // 알림 권한 거부
  | 'unconfigured' // 서버 VAPID 키 미설정
  | 'no-user' // 로그인 안 돼 있어 구독을 서버에 연결 못 함
  | 'not-subscribed' // 권한 미요청/미구독 (예약 버튼을 누르면 구독 시도)
  | 'error';

// 푸시 상태를 화면 문구(한국어 원문 키)로 바꾼다. 번역은 i18n 사전이 맡는다.
// 어떤 상태든 기기 예약 자체는 저장되므로, 앱을 열면 배너·기기 알림은 뜬다.
// 그 차이를 사용자가 알 수 있게 상태별로 다르게 안내한다.
export function webPushStatusMessageKey(status: WebPushStatus): string {
  switch (status) {
    case 'subscribed':
      return '알림 예약됨 — 앱을 열지 않아도 푸시로 알려드려요.';
    case 'denied':
      return '알림 예약됨 — 알림 권한이 꺼져 있어 앱을 열 때만 보여요. 기기 설정에서 알림을 허용해 주세요.';
    case 'unconfigured':
      return '알림 예약됨 — 서버 푸시가 아직 준비 중이라 앱을 열 때만 알려드려요.';
    case 'no-user':
      return '알림 예약됨 — 게스트라 이 기기에만 저장됐어요. 로그인하면 앱을 열지 않아도 알려드려요.';
    case 'unsupported':
      return '알림 예약됨 — 이 기기는 푸시를 지원하지 않아 앱을 열 때만 알려드려요.';
    case 'not-subscribed':
      return '알림 예약됨 — 앱을 열 때 알려드려요.';
    default:
      return '알림 예약됨 — 푸시 연결에 실패해 앱을 열 때만 알려드려요.';
  }
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isWebPushSupported(): boolean {
  return (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

// 알림 권한 요청. iOS 사파리는 Promise를 안 돌려줄 수 있어 형태를 가리지 않는다.
export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    const result = Notification.requestPermission() as unknown as
      | Promise<NotificationPermission>
      | undefined;
    if (result && typeof result.then === 'function') return await result;
  } catch {
    // 아래에서 현재 권한 상태로 판단한다.
  }
  return Notification.permission;
}

async function fetchVapidPublicKey(): Promise<string> {
  // 빌드에 박힌 키가 있으면 그걸, 없으면 서버 설정을 물어본다.
  // 서버가 단일 출처라 키 교체 때 앱 재배포가 필요 없는 쪽이 기본이다.
  const baked = (process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ?? '').trim();
  if (baked) return baked;
  try {
    const res = await fetch('/api/push/config', { cache: 'no-store' });
    if (!res.ok) return '';
    const data = (await res.json()) as { publicKey?: string };
    return (data.publicKey || '').trim();
  } catch {
    return '';
  }
}

// 권한을 새로 묻지 않고 지금 상태만 확인한다(예약된 버튼 옆 상태 표시용).
// 판정 순서: 미지원 > 권한 거부 > 서버 미설정 > 게스트 > 구독 여부.
export async function getWebPushStatus(): Promise<WebPushStatus> {
  if (!isWebPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const publicKey = await fetchVapidPublicKey();
  if (!publicKey) return 'unconfigured';
  const supabase = getSupabase();
  if (!supabase) return 'unconfigured';
  const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
  if (!data.session?.user.id) return 'no-user';
  if (Notification.permission !== 'granted') return 'not-subscribed';
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    return subscription ? 'subscribed' : 'not-subscribed';
  } catch {
    return 'error';
  }
}

// 로그아웃·계정 삭제 때 이 기기 구독을 서버에서 떼어낸다.
// 안 떼면 다음 계정이 로그인하기 전까지 옛 계정 알림이 이 기기로 올 수 있다.
export async function removeWebPushSubscription(): Promise<void> {
  if (!isWebPushSupported()) return;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    const supabase = getSupabase();
    if (supabase) {
      await supabase
        .from('push_subscriptions')
        .delete()
        .eq('endpoint', subscription.endpoint)
        .then(() => undefined, () => undefined);
    }
    await subscription.unsubscribe().catch(() => false);
  } catch {
    // best-effort: 실패해도 로그아웃 자체는 막지 않는다.
  }
}

// 알림 버튼을 눌렀을 때 호출한다. 권한 -> 구독 -> 서버 저장까지 한 번에.
// 이미 구독돼 있으면 서버 저장만 다시 확인한다(계정 전환·기기 재등록 대비).
export async function ensureWebPushSubscription(): Promise<WebPushStatus> {
  if (!isWebPushSupported()) return 'unsupported';
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'unsupported';

  const publicKey = await fetchVapidPublicKey();
  if (!publicKey) return 'unconfigured';

  // 게스트면 구독을 만들지 않는다. 서버에 연결 못 한 구독만 남으면
  // 상태 표시가 '구독됨'으로 잘못 보이고, 로그인 후 재등록도 꼬인다.
  const supabaseEarly = getSupabase();
  if (!supabaseEarly) return 'unconfigured';
  const { data: earlySession } = await supabaseEarly.auth.getSession();
  if (!earlySession.session?.user.id) return 'no-user';

  try {
    const registration =
      (await navigator.serviceWorker.getRegistration()) ||
      (await navigator.serviceWorker.register('/sw.js'));
    await navigator.serviceWorker.ready;

    const applicationServerKey = urlBase64ToUint8Array(publicKey);
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      // 서버 키가 바뀌었으면 옛 구독으로는 발송이 안 되므로 다시 구독한다.
      const currentKey = arrayBufferToBase64Url(
        subscription.options.applicationServerKey as ArrayBuffer | null,
      );
      if (currentKey && currentKey !== publicKey) {
        await subscription.unsubscribe().catch(() => false);
        subscription = null;
      }
    }
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        // TS DOM 타입의 BufferSource와 Uint8Array<ArrayBufferLike> 불일치 회피
        applicationServerKey: applicationServerKey as BufferSource,
      });
    }

    const supabase = getSupabase();
    if (!supabase) return 'unconfigured';
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return 'no-user';

    const json = subscription.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: json.keys?.p256dh || '',
        auth: json.keys?.auth || '',
        user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'endpoint' },
    );
    // 테이블이 아직 없으면(마이그레이션 전) 구독 자체는 유지하고 넘어간다.
    if (error) return 'error';
    return 'subscribed';
  } catch {
    return 'error';
  }
}

// --- 서버 발송용 예약 동기화 (전부 best-effort) ---
// 로그인 안 했거나 테이블이 없으면 조용히 실패하고 기기 내 알림만 동작한다.

async function currentUserId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

function reminderRow(userId: string, r: SupportReminder) {
  return {
    user_id: userId,
    course_id: r.courseId,
    kind: r.kind || 'apply',
    course_title: r.courseTitle,
    region: r.region,
    apply_date: r.applyDate || null,
    updated_at: new Date().toISOString(),
  };
}

export async function syncSupportReminderToServer(r: SupportReminder): Promise<void> {
  const supabase = getSupabase();
  const userId = await currentUserId();
  if (!supabase || !userId) return;
  // last_notified_on은 넣지 않는다. 서버가 오늘 이미 보냈으면 그 표시가
  // 유지돼야 같은 날 중복 발송이 안 된다.
  await supabase
    .from('support_push_reminders')
    .upsert(reminderRow(userId, r), { onConflict: 'user_id,course_id,kind' })
    .then(() => undefined, () => undefined);
}

export async function removeSupportReminderFromServer(
  courseId: string,
  kind: 'apply' | 'settle',
): Promise<void> {
  const supabase = getSupabase();
  const userId = await currentUserId();
  if (!supabase || !userId) return;
  await supabase
    .from('support_push_reminders')
    .delete()
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .eq('kind', kind)
    .then(() => undefined, () => undefined);
}

export function serverNotifiedKey(r: Pick<SupportReminder, 'courseId' | 'kind' | 'applyDate'>): string {
  return `${r.courseId}|${r.kind || 'apply'}|${r.applyDate}`;
}

// 서버 크론이 오늘 이미 보낸 예약 목록. 앱을 열 때 기기 알림이
// 같은 내용을 또 띄우지 않게 거르는 데 쓴다.
export async function fetchServerNotifiedToday(todayStr: string): Promise<Set<string>> {
  const supabase = getSupabase();
  const userId = await currentUserId();
  if (!supabase || !userId) return new Set();
  try {
    const { data, error } = await supabase
      .from('support_push_reminders')
      .select('course_id,kind,apply_date')
      .eq('user_id', userId)
      .eq('last_notified_on', todayStr);
    if (error || !data) return new Set();
    return new Set(
      data.map((row) =>
        serverNotifiedKey({
          courseId: row.course_id as string,
          kind: row.kind as 'apply' | 'settle',
          applyDate: (row.apply_date as string) || '',
        }),
      ),
    );
  } catch {
    return new Set();
  }
}

// 기기에서 먼저 띄운 경우 서버에도 표시해, 크론이 같은 날 또 보내지 않게 한다.
export async function markServerNotified(reminders: SupportReminder[], todayStr: string): Promise<void> {
  const supabase = getSupabase();
  const userId = await currentUserId();
  if (!supabase || !userId || reminders.length === 0) return;
  await Promise.allSettled(
    reminders.map((r) =>
      supabase
        .from('support_push_reminders')
        .upsert(
          { ...reminderRow(userId, r), last_notified_on: todayStr },
          { onConflict: 'user_id,course_id,kind' },
        )
        .then(() => undefined, () => undefined),
    ),
  );
}
