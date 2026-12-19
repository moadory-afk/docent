import { Platform, Vibration } from 'react-native';

// 햅틱(진동) 공용 진입점.
//
// 웹/PWA는 navigator.vibrate를 쓰는 브라우저(주로 안드로이드 크롬)에서만
// 패턴 진동이 동작한다. iOS 사파리/PWA는 진동 API가 없어, 네이티브
// 스위치(<input type="checkbox" switch>, iOS 17.4+)를 토글할 때 나는
// 시스템 틱을 우회로 쓴다. iOS 26.5부터는 스크립트 클릭 틱이 막혀
// 실제 손가락 탭이 스위치/라벨에 닿을 때만 울리므로, 도착·안내 같은
// 비탭 사건은 iOS 최신 버전에서 배너·음성·알림이 대신한다.
// 네이티브 앱은 Vibration을 쓴다.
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

export function isHapticsEnabled() {
  return hapticsEnabled;
}

// 실제 탭 오버레이(HapticTapOverlay)가 틱을 낸 직후에는 스크립트
// 클릭 틱을 건너뛴다(구버전 iOS에서 두 번 울리는 것 방지).
let lastIosTapHapticAt = 0;
export function markIosTapHaptic() {
  lastIosTapHapticAt = Date.now();
}

// iOS 스위치 틱 우회: 숨긴 라벨+스위치를 만들어 라벨을 클릭하면
// 스위치가 토글되며 시스템 햅틱 틱이 난다(iOS 17.4~26.4).
// 패턴은 틱 간격으로 흉내 낸다. 강도 조절은 불가능하다.
let iosSwitchLabel: HTMLLabelElement | null = null;

function iosSwitchTick() {
  if (typeof document === 'undefined') return;
  if (!iosSwitchLabel) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText =
      'position:fixed;left:-100px;top:-100px;width:1px;height:1px;opacity:0;pointer-events:none;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitchLabel = label;
  }
  iosSwitchLabel.click();
}

function triggerIosTicks(kind: HapticKind) {
  if (Date.now() - lastIosTapHapticAt < 400) return;
  const ticks = kind === 'light' ? 1 : kind === 'arrival' ? 3 : 2;
  for (let i = 0; i < ticks; i += 1) {
    if (i === 0) iosSwitchTick();
    else setTimeout(iosSwitchTick, i * 140);
  }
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
      if (nav && typeof nav.vibrate === 'function') nav.vibrate(pattern);
      else triggerIosTicks(kind);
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
