import React from 'react';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';

/**
 * 답사 노트 아이콘 시스템
 *
 * 디자인 규칙
 * - 24px 그리드, stroke 1.8, round cap/join, 모서리 radius 2 안팎으로 통일
 * - 선은 currentColor(color prop), 낙관 포인트는 accentColor(기본 테라코타 THEME.accent)
 * - 제목 아이콘(A-1): color=테라코타, accentColor=딥그린(THEME.primary)으로 반전
 * - filled=true면 면에 color 16% 채움(활성 상태), 낙관 점은 테라코타로 또렷하게
 * - 모티프: 기와지붕 곡선(홈), 헤드폰(투어 플레이), 점선 루트+핀(답사 코스),
 *   노트+낙관(내 산책)
 *
 * 구현 방식
 * - react-native-svg가 설치돼 있지 않고 node_modules를 병렬 작업과 공유 중이라
 *   의존성을 추가하지 않았다. 웹(PWA 본령)에서는 inline SVG로 벡터 렌더링하고,
 *   네이티브에서는 같은 의미의 Ionicons 글리프로 폴백한다.
 * - 추후 react-native-svg를 추가하면 아래 ICON_PATHS 데이터를 그대로
 *   <Svg><Path/></Svg>로 옮길 수 있다(데이터와 렌더러 분리).
 */

export type IconName =
  | 'home'
  | 'tour'
  | 'route'
  | 'notebook'
  | 'settings'
  | 'search'
  | 'gps'
  | 'here'
  | 'compass'
  | 'play'
  | 'pause'
  | 'prev'
  | 'next'
  | 'share'
  | 'bookmark'
  | 'camera'
  | 'check'
  | 'close'
  | 'back'
  | 'forward'
  | 'drag'
  | 'trash'
  | 'save'
  | 'seal'
  | 'map'
  | 'list'
  | 'volume'
  | 'pin'
  | 'clock'
  | 'refresh'
  | 'add'
  | 'alert'
  | 'eye'
  | 'chat'
  | 'receipt'
  | 'bulb'
  | 'landscape'
  | 'stroll';

type FillKind = 'none' | 'color' | 'accent' | 'soft';

type IconElement =
  | {
      t: 'path';
      d: string;
      fill?: FillKind;
      dash?: string;
      width?: number;
      /** 채움 도형(발자국 등)은 stroke를 끈다 */
      stroke?: 'none';
      transform?: string;
    }
  | { t: 'circle'; cx: number; cy: number; r: number; fill?: FillKind; stroke?: 'none' }
  | { t: 'rect'; x: number; y: number; w: number; h: number; rx?: number; fill?: FillKind };

const ICON_PATHS: Record<IconName, IconElement[]> = {
  // 앱 아이콘(assets/icon-roof.svg)과 동일 구성: 지붕선 + 지붕 위 테라코타 해
  // + 발자국 두 개(왼쪽 테라코타, 오른쪽 딥그린). 색은 color=딥그린,
  // accentColor=테라코타일 때 앱 아이콘 그대로 재현된다.
  home: [
    { t: 'circle', cx: 16.8, cy: 6, r: 2.1, fill: 'accent', stroke: 'none' },
    { t: 'path', d: 'M2.4 12.6 Q12 5.2 21.6 12.6' },
    {
      t: 'path',
      d: 'M0 -2.7 C1.5 -2.7 2.3 -1.2 2.3 0.4 C2.3 1.9 1.3 2.7 0 2.7 C-1.3 2.7 -2.3 1.9 -2.3 0.4 C-2.3 -1.2 -1.5 -2.7 0 -2.7 Z',
      fill: 'accent',
      stroke: 'none',
      transform: 'translate(9.6 17) rotate(-14)',
    },
    {
      t: 'path',
      d: 'M0 -2.7 C1.5 -2.7 2.3 -1.2 2.3 0.4 C2.3 1.9 1.3 2.7 0 2.7 C-1.3 2.7 -2.3 1.9 -2.3 0.4 C-2.3 -1.2 -1.5 -2.7 0 -2.7 Z',
      fill: 'color',
      stroke: 'none',
      transform: 'translate(15.2 19.6) rotate(-14)',
    },
  ],
  // 헤드폰 (투어 플레이)
  tour: [
    { t: 'path', d: 'M4.6 15.2 V12.6 a7.4 7.4 0 0 1 14.8 0 V15.2' },
    { t: 'rect', x: 3.4, y: 13.8, w: 3.6, h: 5.8, rx: 1.8, fill: 'soft' },
    { t: 'rect', x: 17, y: 13.8, w: 3.6, h: 5.8, rx: 1.8, fill: 'soft' },
    { t: 'path', d: 'M18.8 19.6 a3.2 3.2 0 0 1 -3.2 1.9 H13' },
    { t: 'circle', cx: 11.4, cy: 21.5, r: 0.9, fill: 'accent' },
  ],
  // 점선 루트 + 도착 핀 (답사 코스)
  route: [
    { t: 'path', d: 'M6.2 18.6 C6.2 13.4 17.8 15.6 17.8 9.4', dash: '0.1 3.4', width: 2.2 },
    { t: 'circle', cx: 6.2, cy: 19.4, r: 1.7, fill: 'accent' },
    { t: 'path', d: 'M17.8 3.4 a3.4 3.4 0 0 1 3.4 3.4 c0 2.5 -3.4 5.4 -3.4 5.4 s-3.4 -2.9 -3.4 -5.4 a3.4 3.4 0 0 1 3.4 -3.4 Z', fill: 'soft' },
    { t: 'circle', cx: 17.8, cy: 6.8, r: 1.25, fill: 'accent' },
  ],
  // 노트 + 낙관 (내 산책)
  notebook: [
    { t: 'rect', x: 5.6, y: 3.4, w: 13.2, h: 17.2, rx: 2.2, fill: 'soft' },
    { t: 'path', d: 'M9.4 3.4 V20.6' },
    { t: 'path', d: 'M12.2 8 H16.2 M12.2 11.2 H16.2' },
    { t: 'rect', x: 13.4, y: 14.6, w: 3.4, h: 3.4, rx: 1, fill: 'accent' },
  ],
  settings: [
    { t: 'path', d: 'M4 7 H20 M4 12 H20 M4 17 H20' },
    { t: 'circle', cx: 9, cy: 7, r: 2.1, fill: 'soft' },
    { t: 'circle', cx: 15, cy: 12, r: 2.1, fill: 'soft' },
    { t: 'circle', cx: 7.5, cy: 17, r: 2.1, fill: 'soft' },
  ],
  search: [
    { t: 'circle', cx: 10.8, cy: 10.8, r: 6.4, fill: 'soft' },
    { t: 'path', d: 'M15.6 15.6 L20.4 20.4' },
  ],
  gps: [
    { t: 'circle', cx: 12, cy: 12, r: 6.2, fill: 'soft' },
    { t: 'circle', cx: 12, cy: 12, r: 1.9, fill: 'accent' },
    { t: 'path', d: 'M12 2.8 V5.4 M12 18.6 V21.2 M2.8 12 H5.4 M18.6 12 H21.2' },
  ],
  // 지금 여기: 점선 링 안에 핀 — 내 위치로 중앙 이동
  here: [
    { t: 'path', d: 'M12 3.4 a8.6 8.6 0 1 1 -0.01 0', dash: '0.1 3.3', width: 2.2 },
    { t: 'path', d: 'M12 18.2 S7.6 14.1 7.6 10.7 a4.4 4.4 0 0 1 8.8 0 C16.4 14.1 12 18.2 12 18.2 Z', fill: 'soft' },
    { t: 'circle', cx: 12, cy: 10.7, r: 1.7, fill: 'accent' },
  ],
  compass: [
    { t: 'circle', cx: 12, cy: 12, r: 8.6, fill: 'soft' },
    { t: 'path', d: 'M15.6 8.4 L13.2 13.2 L8.4 15.6 L10.8 10.8 Z', fill: 'soft' },
    { t: 'circle', cx: 12, cy: 12, r: 0.9, fill: 'accent' },
  ],
  play: [{ t: 'path', d: 'M8 5.4 V18.6 L18.6 12 Z', fill: 'color' }],
  pause: [
    { t: 'rect', x: 6.6, y: 5.2, w: 3.6, h: 13.6, rx: 1.2, fill: 'color' },
    { t: 'rect', x: 13.8, y: 5.2, w: 3.6, h: 13.6, rx: 1.2, fill: 'color' },
  ],
  prev: [
    { t: 'path', d: 'M17.4 5.6 V18.4 L8.6 12 Z', fill: 'color' },
    { t: 'path', d: 'M5.8 5.6 V18.4' },
  ],
  next: [
    { t: 'path', d: 'M6.6 5.6 V18.4 L15.4 12 Z', fill: 'color' },
    { t: 'path', d: 'M18.2 5.6 V18.4' },
  ],
  share: [
    { t: 'path', d: 'M12 15.4 V4.2 M8.2 7.4 L12 3.8 L15.8 7.4' },
    { t: 'path', d: 'M5 12.6 V19 a1.8 1.8 0 0 0 1.8 1.8 H17.2 A1.8 1.8 0 0 0 19 19 V12.6', fill: 'soft' },
  ],
  bookmark: [
    { t: 'path', d: 'M6.8 3.8 H17.2 V20.4 L12 16.2 L6.8 20.4 Z', fill: 'soft' },
  ],
  camera: [
    { t: 'rect', x: 3.4, y: 7, w: 17.2, h: 12.4, rx: 2.4, fill: 'soft' },
    { t: 'path', d: 'M8.6 7 L10.2 4.6 H13.8 L15.4 7' },
    { t: 'circle', cx: 12, cy: 13.2, r: 3.4 },
    { t: 'circle', cx: 17.6, cy: 10.2, r: 0.9, fill: 'accent' },
  ],
  check: [{ t: 'path', d: 'M4.6 12.6 L9.6 17.4 L19.4 6.8' }],
  close: [{ t: 'path', d: 'M6 6 L18 18 M18 6 L6 18' }],
  back: [{ t: 'path', d: 'M14.6 5 L8 12 L14.6 19' }],
  forward: [{ t: 'path', d: 'M9.4 5 L16 12 L9.4 19' }],
  drag: [
    { t: 'circle', cx: 9, cy: 6, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 15, cy: 6, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 9, cy: 12, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 15, cy: 12, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 9, cy: 18, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 15, cy: 18, r: 1.15, fill: 'color' },
  ],
  trash: [
    { t: 'path', d: 'M4.4 6.4 H19.6 M9.4 6.4 V4.6 a1.4 1.4 0 0 1 1.4 -1.4 H13.2 a1.4 1.4 0 0 1 1.4 1.4 V6.4' },
    { t: 'path', d: 'M6.2 6.4 L7.2 19 a1.8 1.8 0 0 0 1.8 1.6 H15 a1.8 1.8 0 0 0 1.8 -1.6 L17.8 6.4', fill: 'soft' },
    { t: 'path', d: 'M10 10.4 V16.6 M14 10.4 V16.6' },
  ],
  // 저장 = 낙관 찍기
  save: [
    { t: 'rect', x: 4.6, y: 4.6, w: 14.8, h: 14.8, rx: 3.4, fill: 'soft' },
    { t: 'path', d: 'M8.4 12.4 L11 15 L15.8 9.4' },
  ],
  // 낙관 그 자체
  seal: [
    { t: 'rect', x: 4.6, y: 4.6, w: 14.8, h: 14.8, rx: 3.4, fill: 'accent' },
    { t: 'path', d: 'M8.6 9.4 H15.4 M12 9.4 V15.6 M9.2 15.6 H14.8', width: 1.7 },
  ],
  map: [
    { t: 'path', d: 'M8.8 4.4 L3.8 6.2 V19.6 L8.8 17.8 L15.2 19.6 L20.2 17.8 V4.4 L15.2 6.2 Z', fill: 'soft' },
    { t: 'path', d: 'M8.8 4.4 V17.8 M15.2 6.2 V19.6' },
  ],
  list: [
    { t: 'path', d: 'M9.4 6.4 H20 M9.4 12 H20 M9.4 17.6 H20' },
    { t: 'circle', cx: 5.2, cy: 6.4, r: 1.15, fill: 'accent' },
    { t: 'circle', cx: 5.2, cy: 12, r: 1.15, fill: 'color' },
    { t: 'circle', cx: 5.2, cy: 17.6, r: 1.15, fill: 'color' },
  ],
  volume: [
    { t: 'path', d: 'M4.4 9.6 V14.4 H8 L13.6 18.8 V5.2 L8 9.6 Z', fill: 'soft' },
    { t: 'path', d: 'M16.4 9.4 a3.8 3.8 0 0 1 0 5.2 M18.8 7 a7.2 7.2 0 0 1 0 10' },
  ],
  pin: [
    { t: 'path', d: 'M12 21.2 S5.6 15.6 5.6 10.2 a6.4 6.4 0 0 1 12.8 0 C18.4 15.6 12 21.2 12 21.2 Z', fill: 'soft' },
    { t: 'circle', cx: 12, cy: 10.2, r: 2.3, fill: 'accent' },
  ],
  clock: [
    { t: 'circle', cx: 12, cy: 12, r: 8.4, fill: 'soft' },
    { t: 'path', d: 'M12 7.4 V12 L15.4 14' },
  ],
  refresh: [
    { t: 'path', d: 'M19.4 12 a7.4 7.4 0 1 1 -2.2 -5.2' },
    { t: 'path', d: 'M19.6 3.8 V8 H15.4' },
  ],
  add: [{ t: 'path', d: 'M12 5 V19 M5 12 H19' }],
  alert: [
    { t: 'circle', cx: 12, cy: 12, r: 8.4, fill: 'soft' },
    { t: 'path', d: 'M12 7.6 V13.4' },
    { t: 'circle', cx: 12, cy: 16.6, r: 1.05, fill: 'accent' },
  ],
  eye: [
    { t: 'path', d: 'M2.8 12 C5.6 6.8 9 5 12 5 C15 5 18.4 6.8 21.2 12 C18.4 17.2 15 19 12 19 C9 19 5.6 17.2 2.8 12 Z', fill: 'soft' },
    { t: 'circle', cx: 12, cy: 12, r: 3, fill: 'accent' },
  ],
  chat: [
    { t: 'path', d: 'M4.8 4.8 H19.2 a1.8 1.8 0 0 1 1.8 1.8 V15 a1.8 1.8 0 0 1 -1.8 1.8 H9.6 L4.8 20.6 Z', fill: 'soft' },
    { t: 'path', d: 'M8 10 H16 M8 13.2 H13.4' },
    { t: 'circle', cx: 16.2, cy: 13.2, r: 1.05, fill: 'accent' },
  ],
  receipt: [
    { t: 'path', d: 'M6 3.6 H18 V20.4 L15.6 18.8 L13.2 20.4 L10.8 18.8 L8.4 20.4 L6 18.8 Z', fill: 'soft' },
    { t: 'path', d: 'M9.2 8.4 H14.8 M9.2 12 H14.8' },
  ],
  bulb: [
    { t: 'path', d: 'M12 3.6 a6 6 0 0 1 3.4 10.9 c-0.7 0.5 -1 1.1 -1 1.9 H9.6 c0 -0.8 -0.3 -1.4 -1 -1.9 A6 6 0 0 1 12 3.6 Z', fill: 'soft' },
    { t: 'path', d: 'M9.8 19.6 H14.2 M10.6 21.8 H13.4' },
  ],
  // 산 능선 + 해 (눈여겨볼 풍경)
  landscape: [
    { t: 'path', d: 'M3 19 L8.5 11 L12.5 16 L15.5 12.5 L21 19 Z', fill: 'soft' },
    { t: 'circle', cx: 17.5, cy: 6, r: 2, fill: 'accent' },
  ],
  // 발자국 + 음표 (걸어가며 듣는 이야기)
  stroll: [
    { t: 'path', d: 'M6.4 12.6 c1.5 0 2.5 1.7 2.5 3.8 c0 1.9 -1 3.2 -2.5 3.2 S3.9 18.3 3.9 16.4 c0 -2.1 1 -3.8 2.5 -3.8 Z', fill: 'soft' },
    { t: 'path', d: 'M11.8 5.4 c1.3 0 2.2 1.5 2.2 3.3 c0 1.7 -0.9 2.8 -2.2 2.8 S9.6 10.4 9.6 8.7 c0 -1.8 0.9 -3.3 2.2 -3.3 Z', fill: 'soft' },
    { t: 'path', d: 'M19.6 4.2 V13.4 M19.6 4.2 c1.6 0.3 2.4 1.2 2.6 2.8' },
    { t: 'circle', cx: 17.7, cy: 13.8, r: 1.9, fill: 'accent' },
  ],
};

/** 네이티브 폴백용 Ionicons 매핑 (filled일 때 채움 글리프) */
const NATIVE_FALLBACK: Record<IconName, [string, string]> = {
  home: ['home-outline', 'home'],
  tour: ['headset-outline', 'headset'],
  route: ['navigate-outline', 'navigate'],
  notebook: ['journal-outline', 'journal'],
  settings: ['options-outline', 'options'],
  search: ['search-outline', 'search'],
  gps: ['locate-outline', 'locate'],
  here: ['location-outline', 'location'],
  compass: ['compass-outline', 'compass'],
  play: ['play', 'play'],
  pause: ['pause', 'pause'],
  prev: ['play-skip-back', 'play-skip-back'],
  next: ['play-skip-forward', 'play-skip-forward'],
  share: ['share-outline', 'share'],
  bookmark: ['bookmark-outline', 'bookmark'],
  camera: ['camera-outline', 'camera'],
  check: ['checkmark', 'checkmark'],
  close: ['close', 'close'],
  back: ['chevron-back', 'chevron-back'],
  forward: ['chevron-forward', 'chevron-forward'],
  drag: ['reorder-three-outline', 'reorder-three'],
  trash: ['trash-outline', 'trash'],
  save: ['checkmark-circle-outline', 'checkmark-circle'],
  seal: ['ribbon-outline', 'ribbon'],
  map: ['map-outline', 'map'],
  list: ['list-outline', 'list'],
  volume: ['volume-medium-outline', 'volume-medium'],
  pin: ['location-outline', 'location'],
  clock: ['time-outline', 'time'],
  refresh: ['refresh-outline', 'refresh'],
  add: ['add', 'add'],
  alert: ['alert-circle-outline', 'alert-circle'],
  eye: ['eye-outline', 'eye'],
  chat: ['chatbubbles-outline', 'chatbubbles'],
  receipt: ['receipt-outline', 'receipt'],
  bulb: ['bulb-outline', 'bulb'],
  landscape: ['image-outline', 'image'],
  stroll: ['footsteps-outline', 'footsteps'],
};

export type DocentIconProps = {
  name: IconName;
  size?: number;
  color?: string;
  /** 활성 상태: 면 채움(16%) + 낙관 포인트 강조 */
  filled?: boolean;
  /** 포인트 색. 기본 테라코타. 제목 아이콘(A-1)은 딥그린으로 반전 */
  accentColor?: string;
  strokeWidth?: number;
};

function fillValue(
  kind: FillKind | undefined,
  color: string,
  filled: boolean,
  accentColor: string,
): string {
  switch (kind) {
    case 'color':
      return color;
    case 'accent':
      return accentColor;
    case 'soft':
      return filled ? color : 'none';
    default:
      return 'none';
  }
}

export function DocentIcon({
  name,
  size = 24,
  color = THEME.ink,
  filled = false,
  accentColor = THEME.accent,
  strokeWidth = 1.8,
}: DocentIconProps) {
  if (Platform.OS !== 'web') {
    const glyph = NATIVE_FALLBACK[name][filled ? 1 : 0];
    return (
      <Ionicons
        name={glyph as keyof typeof Ionicons.glyphMap}
        size={size}
        color={color}
      />
    );
  }

  const children = ICON_PATHS[name].map((el, i) => {
    const fill = fillValue(el.fill, color, filled, accentColor);
    const fillOpacity = el.fill === 'soft' && filled ? 0.16 : 1;
    // 낙관(seal) 내부 획은 테라코타 바탕 위 흰 선
    const stroke =
      (el.t === 'path' || el.t === 'circle') && el.stroke === 'none'
        ? 'none'
        : name === 'seal' && el.t === 'path'
          ? '#FFFDF8'
          : color;
    const common = {
      key: i,
      fill,
      fillOpacity,
      stroke,
      strokeWidth: el.t === 'path' && el.width ? el.width : strokeWidth,
      strokeLinecap: 'round' as const,
      strokeLinejoin: 'round' as const,
    };
    if (el.t === 'path') {
      return React.createElement('path', {
        ...common,
        d: el.d,
        strokeDasharray: el.dash,
        transform: el.transform,
      });
    }
    if (el.t === 'circle') {
      return React.createElement('circle', { ...common, cx: el.cx, cy: el.cy, r: el.r });
    }
    return React.createElement('rect', {
      ...common,
      x: el.x,
      y: el.y,
      width: el.w,
      height: el.h,
      rx: el.rx ?? 0,
    });
  });

  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': true,
      style: { display: 'block', flexShrink: 0 },
    },
    ...children,
  );
}

export default DocentIcon;
