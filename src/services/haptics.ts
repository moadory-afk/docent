import { Platform, Vibration } from 'react-native';

// 햅틱(진동) 공용 진입점.
//
// 웹/PWA는 navigator.vibrate를 쓰는 브라우저(주로 안드로이드 크롬)에서만
// 동작한다. iOS 사파리/PWA는 진동 API가 없어 아무 일도 일어나지 않으며,
// 그 경우 화면 배너·음성 안내가 대신한다. 네이티브 앱은 Vibration을 쓴다.
// 끄기 설정은 DocentContext가 setHapticsEnabled로 동기화한다.

export type HapticKind =
  | 'light' // 스와이프 넘김, 해설 재생 시작
  | 'success' // 담기 완료, 수동 스탬프
  | 'guidance' // 따라가기 방향·이탈·복귀 안내
  | 'arrival'; // 스팟 도착(GPS 자동 스탬프) — 가장 강하게

const PATTERNS: Record<HapticKind, number[]> = {
  light: [15],
  success: [35, 40, 35],
  guidance: [45, 60, 45],
  arrival: [140, 70, 140, 70, 220],
};

let hapticsEnabled = true;
// 50m 도착 안내와 GPS 스탬프가 몇 초 간격으로 겹쳐 강한 진동이
// 두 번 울리지 않게, arrival 패턴은 20초에 한 번만 울린다.
let lastArrivalAt = 0;

export function setHapticsEnabled(enabled: boolean) {
  hapticsEnabled = enabled;
}

export function triggerHaptic(kind: HapticKind) {
  if (!hapticsEnabled) return;
  if (kind === 'arrival') {
    const now = Date.now();
    if (now - lastArrivalAt < 20000) return;
    lastArrivalAt = now;
  }
  const pattern = PATTERNS[kind];
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      nav?.vibrate?.(pattern);
    } else {
      // 네이티브 패턴은 첫 값이 대기 시간이라 0을 앞에 붙인다.
      Vibration.vibrate([0, ...pattern]);
    }
  } catch {
    // 진동 미지원 기기는 배너·음성 안내만으로 충분하다.
  }
}

/**
 * 화면이 꺼져 있거나 다른 앱을 보는 동안(페이지가 살아 있을 때) 도착을
 * 기기 알림으로도 띄운다. 알림 권한이 이미 허용된 경우에만 동작하고,
 * 권한을 새로 요청하지는 않는다(요청은 반값 알림 버튼 같은 사용자
 * 동작에서만 한다).
 *
 * 한계: 앱을 완전히 종료하면 웹/PWA는 위치를 감지할 수 없다.
 * 서비스워커는 GPS에 접근할 수 없고, 웹푸시는 서버가 보낼 때만
 * 도착하므로 위치 기반 도착 알림은 앱이 열려 있을 때만 가능하다.
 * (네이티브 앱을 만들면 백그라운드 위치로 확장할 수 있다.)
 */
export function notifyArrivalWhileHidden(title: string, body: string) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (!document.hidden) return;
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (!('serviceWorker' in navigator)) return;
  void navigator.serviceWorker.ready
    .then((registration) =>
      registration.showNotification(title, {
        body,
        tag: 'nagildong-arrival',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        // 안드로이드 알림 진동. 햅틱을 끈 사용자에게는 울리지 않는다.
        ...(hapticsEnabled ? { vibrate: PATTERNS.arrival } : {}),
        data: { url: '/live' },
      } as NotificationOptions)
    )
    .catch(() => {});
}
