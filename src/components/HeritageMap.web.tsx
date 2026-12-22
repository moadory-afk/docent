import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RADIUS, SHADOW, THEME } from '@/constants/theme';
import { DocentIcon } from './icons';
import { Coordinates, HeritagePoint } from '@/types/heritage';
import { optimizedImageUrl } from '@/utils/imageProxy';
import {
  clampSealZoom,
  courseStartCoords,
  HeritageMapProps,
  SEAL_COURSE_MAX_SIZE,
  sealMarkerSizesForZoom,
  spotMarkerOffsets,
} from './HeritageMap.types';
import { useT } from '@/i18n';
import {
  getWalkingRoute,
  splitRouteAtSpot,
  walkingRouteSignature,
} from '@/services/walkingRoute';

// 네이버 지도 SDK는 핀치·휠 줌 민감도를 조절하는 옵션이 없고
// (pinchZoom/scrollWheel on·off만 제공) 줌 레벨도 정수 단계뿐이라,
// SDK 기본 핀치·휠을 끄고 아래 값으로 직접 제스처를 처리한다.
// - 핀치: 손가락 간격 변화량을 0.78배로 눌러 반영한다. 한 단계
//   확대하려면 기존(간격 1.41배)보다 넓게(1.56배) 벌려야 해서
//   세밀하게 맞출 수 있으면서도 손가락과 지도가 따로 노는
//   느낌은 줄인다. 제스처 중에는 정수 레벨을 확정하지 않고
//   CSS 배율 미리보기만으로 연속 확대하고(타일·마커 교체로 인한
//   팝 방지), 손을 떼면 속도까지 반영해 가장 가까운 정수
//   레벨로 스냅한다.
// - 휠: 누적 220px마다 한 단계씩만 움직인다(트랙패드 핀치 포함).
const PINCH_ZOOM_DAMPING = 0.78;
const WHEEL_PX_PER_ZOOM_LEVEL = 220;
// 제스처 중 미리보기로 허용하는 줌 변화량(레벨). 이 범위를
// 넘을 때만 중간에 한 레벨을 확정하고 기준을 다시 잡는다.
const PINCH_PREVIEW_MAX_DELTA = 2;

interface NaverMapPoint {
  lat: () => number;
  lng: () => number;
}
interface NaverOverlay {
  setMap: (map: unknown | null) => void;
  setPosition?: (position: unknown) => void;
  setIcon?: (icon: unknown) => void;
  setOptions?: (options: Record<string, unknown>) => void;
  setCenter?: (center: unknown) => void;
  setRadius?: (radius: number) => void;
  addListener?: (event: string, callback: (event: { coord?: NaverMapPoint }) => void) => void;
}
interface NaverMapInstance {
  setCenter: (center: unknown) => void;
  setZoom: (zoom: number, effect?: boolean) => void;
  getZoom: () => number;
  getMinZoom?: () => number;
  getMaxZoom?: () => number;
  panTo: (center: unknown) => void;
  panBy: (offset: unknown) => void;
  fitBounds: (bounds: unknown, margin?: { top: number; right: number; bottom: number; left: number }) => void;
  setOptions: (options: Record<string, unknown>) => void;
}
interface NaverMapsApi {
  maps: {
    LatLng: new (lat: number, lng: number) => unknown;
    LatLngBounds: new (sw: unknown, ne: unknown) => unknown;
    Map: new (el: HTMLElement, options: Record<string, unknown>) => NaverMapInstance;
    Polyline: new (options: Record<string, unknown>) => NaverOverlay;
    Circle: new (options: Record<string, unknown>) => NaverOverlay;
    Marker: new (options: Record<string, unknown>) => NaverOverlay;
    Size: new (width: number, height: number) => unknown;
    Point: new (x: number, y: number) => unknown;
    Event: {
      addListener: (target: unknown, event: string, callback: (event: { coord?: NaverMapPoint }) => void) => unknown;
      clearInstanceListeners: (target: unknown) => void;
    };
  };
}

interface LeafletLatLng {
  lat: number;
  lng: number;
}

interface LeafletMap {
  fitBounds?: (
    bounds: [[number, number], [number, number]],
    options?: {
      paddingTopLeft?: [number, number];
      paddingBottomRight?: [number, number];
      maxZoom?: number;
      animate?: boolean;
    }
  ) => void;
  setView: (center: [number, number], zoom?: number, options?: { animate?: boolean }) => void;
  panBy?: (offset: [number, number], options?: { animate?: boolean }) => void;
  setDraggable?: (enabled: boolean) => void;
  dragging?: { enable: () => void; disable: () => void };
  zoomIn: () => void;
  zoomOut: () => void;
  setZoom?: (zoom: number, effect?: boolean) => void;
  getZoom?: () => number;
  getMinZoom?: () => number;
  getMaxZoom?: () => number;
  remove: () => void;
  on: (event: string, fn: (e: { latlng: LeafletLatLng }) => void) => void;
  __nativeMap?: NaverMapInstance;
}

interface LeafletLayer {
  addTo: (map: LeafletMap) => LeafletLayer;
  remove: () => void;
  setLatLng?: (latlng: [number, number]) => void;
  setIcon?: (icon: unknown) => void;
  setStyle?: (style: Record<string, unknown>) => void;
  on?: (event: string, fn: () => void) => void;
}

interface LeafletGlobal {
  map: (el: HTMLElement, options?: Record<string, unknown>) => LeafletMap;
  tileLayer: (url: string, options?: Record<string, unknown>) => LeafletLayer;
  polyline: (latlngs: [number, number][], options?: Record<string, unknown>) => LeafletLayer;
  circle: (latlng: [number, number], options?: Record<string, unknown>) => LeafletLayer;
  marker: (latlng: [number, number], options?: Record<string, unknown>) => LeafletLayer;
  divIcon: (options: Record<string, unknown>) => unknown;
}

declare global {
  interface Window {
    L?: LeafletGlobal;
    naver?: NaverMapsApi;
    __docentSealLoaded?: Set<string>;
    __docentSealFailed?: Set<string>;
  }
}

let leafletPromise: Promise<LeafletGlobal> | null = null;
let naverPromise: Promise<LeafletGlobal> | null = null;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// 도장 안 이미지 폴백: 앱 아이콘 모티프(지붕선 + 테라코타 해 + 발자국).
// 대표 이미지가 없거나 로딩에 실패했을 때만 드러난다. 로딩 중에는
// 모티프를 숨겨 두어 아이콘→사진으로 깜빡이며 바뀌지 않게 한다.
function sealMotifSvg(visible: boolean): string {
  return `<svg viewBox="0 0 1024 1024" style="position:absolute;inset:0;width:100%;height:100%;display:block;opacity:${visible ? 1 : 0};" aria-hidden="true"><rect width="1024" height="1024" fill="#FAF6EE"/><circle cx="716" cy="300" r="86" fill="#9E472A"/><path d="M96 560 Q512 252 928 560" fill="none" stroke="#2E4739" stroke-width="58" stroke-linecap="round"/><ellipse cx="428" cy="726" rx="62" ry="96" fill="#9E472A" transform="rotate(-14 428 726)"/><ellipse cx="606" cy="826" rx="62" ry="96" fill="#2E4739" transform="rotate(-14 606 826)"/></svg>`;
}

// 한 번 로딩된 마커 썸네일은 기억해 둔다. 선택·줌 변경으로 마커 DOM이
// 재생성돼도 사진을 처음부터 투명하게 다시 띄우지 않아 깜빡임이 없다.
function sealLoadedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  window.__docentSealLoaded ??= new Set();
  return window.__docentSealLoaded;
}
function sealFailedSet(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  window.__docentSealFailed ??= new Set();
  return window.__docentSealFailed;
}

// 마커가 그려지기 전에 썸네일을 미리 받아 둔다(프록시 콜드 스타트 포함).
function preloadSealImages(imageUrls: (string | undefined)[]): void {
  if (typeof window === 'undefined') return;
  const loaded = sealLoadedSet();
  const failed = sealFailedSet();
  for (const imageUrl of imageUrls) {
    if (!imageUrl) continue;
    const thumbUrl = optimizedImageUrl(imageUrl, 320);
    if (loaded.has(thumbUrl) || failed.has(thumbUrl)) continue;
    const probe = new Image();
    probe.onload = () => loaded.add(thumbUrl);
    probe.onerror = () => {
      // 프록시 실패 시 원본으로 한 번 더 시도한다.
      if (thumbUrl !== imageUrl && probe.src.indexOf(imageUrl) === -1) {
        probe.src = imageUrl;
      } else {
        failed.add(thumbUrl);
      }
    };
    probe.src = thumbUrl;
  }
}

// 마커 안쪽(사진) HTML. 사진이 테두리 안쪽까지 여백 없이 꽉 차며,
// 로딩 중에는 배경을 비워 하얀 공백이 보이지 않게 한다. 실패했을 때만
// 모티프가 드러나고, 이미 로딩된 사진은 처음부터 불투명하게 그려
// 재생성 시에도 깜빡이지 않는다.
// radius: 코스 마커는 원형('50%'), 스팟 마커는 둥근 사각(px 값).
function sealPhotoHtml(
  imageUrl: string | undefined,
  radius: string
): string {
  // 마커는 최대 232px까지 커지므로 320px 썸네일을 쓴다. 프록시 실패 시
  // 원본으로 한 번 더 시도하고, 그래도 실패하면 모티프만 남긴다.
  const thumbUrl = imageUrl ? optimizedImageUrl(imageUrl, 320) : '';
  const knownLoaded = thumbUrl !== '' && sealLoadedSet().has(thumbUrl);
  const knownFailed = thumbUrl !== '' && sealFailedSet().has(thumbUrl);
  const img = imageUrl && !knownFailed
    ? `<img src="${escapeHtml(thumbUrl)}" data-thumb="${escapeHtml(thumbUrl)}" data-original="${escapeHtml(imageUrl)}" alt="" loading="eager" decoding="async" draggable="false" onload="(window.__docentSealLoaded??=new Set()).add(this.dataset.thumb);this.style.opacity='1'" onerror="if(this.dataset.original&&this.src.indexOf(this.dataset.original)===-1){this.src=this.dataset.original}else{(window.__docentSealFailed??=new Set()).add(this.dataset.thumb);this.style.display='none';if(this.previousElementSibling)this.previousElementSibling.style.opacity='1'}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none;opacity:${knownLoaded ? 1 : 0};transition:opacity 0.25s ease;"/>`
    : '';
  const motifVisible = !imageUrl || knownFailed;
  return `<div style="position:relative;width:100%;height:100%;border-radius:${radius};overflow:hidden;background:transparent;">${sealMotifSvg(motifVisible)}${img}</div>`;
}

function isDomesticMapCoords(coords: { latitude: number; longitude: number }): boolean {
  return coords.latitude >= 33 && coords.latitude <= 39.8 &&
    coords.longitude >= 124 && coords.longitude <= 132;
}

function loadNaverMaps(): Promise<LeafletGlobal> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.naver?.maps) return Promise.resolve(createNaverAdapter(window.naver));
  if (naverPromise) return naverPromise;

  const keyId = (process.env.EXPO_PUBLIC_NAVER_MAP_CLIENT_ID ?? '').trim();
  if (!keyId) return loadLeaflet();

  naverPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('naver-maps-js') as HTMLScriptElement | null;
    const finish = () => {
      if (window.naver?.maps) resolve(createNaverAdapter(window.naver));
      else reject(new Error('NAVER Maps failed to load'));
    };
    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      if (window.naver?.maps) finish();
      return;
    }
    const script = document.createElement('script');
    script.id = 'naver-maps-js';
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(keyId)}`;
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error('NAVER Maps script error'));
    document.head.appendChild(script);
  });
  return naverPromise;
}

function createNaverAdapter(api: NaverMapsApi): LeafletGlobal {
  const maps = api.maps;
  const point = ([lat, lng]: [number, number]) => new maps.LatLng(lat, lng);
  const toNaverIcon = (value: unknown) => {
    const icon = value as { html?: string; iconSize?: [number, number]; iconAnchor?: [number, number] } | undefined;
    if (!icon?.html) return value;
    const width = icon.iconSize?.[0] ?? 0;
    const height = icon.iconSize?.[1] ?? 0;
    // Leaflet divIcons use [0, 0] with CSS transforms, but NAVER markers
    // need a real hitbox or the content is not painted at all.
    const renderedWidth = width > 0 ? width : 120;
    const renderedHeight = height > 0 ? height : 80;
    const anchorX = icon.iconAnchor?.[0] ?? (width > 0 ? width / 2 : renderedWidth / 2);
    const anchorY = icon.iconAnchor?.[1] ?? (height > 0 ? height / 2 : renderedHeight / 2);
    return {
      content: icon.html,
      size: new maps.Size(renderedWidth, renderedHeight),
      anchor: new maps.Point(anchorX, anchorY),
    };
  };
  const wrapOverlay = (overlay: NaverOverlay, map?: NaverMapInstance): LeafletLayer => ({
    addTo: (target) => {
      // Naver overlays are attached by the adapter's current map instance.
      const targetMap = map ?? (target as LeafletMap).__nativeMap ?? (target as unknown as NaverMapInstance);
      overlay.setMap(targetMap);
      return wrapOverlay(overlay, targetMap);
    },
    remove: () => overlay.setMap(null),
    setLatLng: (latlng) => { overlay.setCenter?.(point(latlng)); overlay.setPosition?.(point(latlng)); },
    setIcon: (icon) => overlay.setIcon?.(toNaverIcon(icon)),
    setStyle: (style) => overlay.setOptions?.({
      strokeColor: style.color,
      fillColor: style.fillColor,
    }),
    on: (event, callback) => {
      maps.Event.addListener(overlay, event, () => callback());
    },
  });
  return {
    map: (el, options) => {
      const center = options?.center as [number, number] | undefined;
      const instance = new maps.Map(el, {
        center: point(center ?? [37.5665, 126.978]),
        zoom: Number(options?.zoom ?? 16),
        zoomControl: false,
        scaleControl: false,
        logoControl: true,
        mapDataControl: false,
        // 핀치·휠은 민감도를 세밀하게 조절하려고 컴포넌트에서 직접
        // 처리한다(PINCH_ZOOM_DAMPING 등). 더블 탭 확대/두 손가락
        // 탭 축소는 의도적인 동작이라 SDK 기본값을 유지한다.
        pinchZoom: false,
        scrollWheel: false,
      });
      const wrappedMap: LeafletMap = {
        __nativeMap: instance,
        setView: (coords, zoom, opts) => {
          const centerPoint = point(coords);
          if (opts?.animate) instance.panTo(centerPoint);
          else instance.setCenter(centerPoint);
          if (typeof zoom === 'number') instance.setZoom(zoom);
        },
        panBy: ([x, y]) => instance.panBy(new maps.Point(x, y)),
        fitBounds: (bounds, options) => {
          const [[south, west], [north, east]] = bounds;
          instance.fitBounds(
            new maps.LatLngBounds(point([south, west]), point([north, east])),
            {
              top: options?.paddingTopLeft?.[1] ?? 48,
              left: options?.paddingTopLeft?.[0] ?? 48,
              bottom: options?.paddingBottomRight?.[1] ?? 48,
              right: options?.paddingBottomRight?.[0] ?? 48,
            }
          );
          // 네이버 fitBounds는 maxZoom 옵션이 없어, 좁은 코스에서
          // 과하게 확대되면 상한으로 되돌린다.
          const maxZoom = options?.maxZoom;
          if (typeof maxZoom === 'number' && instance.getZoom() > maxZoom) {
            instance.setZoom(maxZoom);
          }
        },
        setDraggable: (enabled) => instance.setOptions({ draggable: enabled }),
        zoomIn: () => instance.setZoom(instance.getZoom() + 1, true),
        zoomOut: () => instance.setZoom(instance.getZoom() - 1, true),
        setZoom: (zoom, effect) => instance.setZoom(zoom, effect ?? true),
        getZoom: () => instance.getZoom(),
        getMinZoom: () => instance.getMinZoom?.() ?? 6,
        getMaxZoom: () => instance.getMaxZoom?.() ?? 21,
        remove: () => {
          maps.Event.clearInstanceListeners(instance);
          el.replaceChildren();
        },
        on: (event, callback) => {
          // Leaflet식 이벤트명을 네이버 지도 이벤트명으로 옮긴다.
          const naverEvent = event === 'zoomend' ? 'zoom_changed' : event;
          maps.Event.addListener(instance, naverEvent, (e) => {
            const coord = e.coord;
            if (coord) callback({ latlng: { lat: coord.lat(), lng: coord.lng() } });
            else callback({ latlng: { lat: 0, lng: 0 } });
          });
        },
      };
      return wrappedMap;
    },
    tileLayer: () => {
      const noTiles: LeafletLayer = { addTo: () => noTiles, remove: () => {} };
      return noTiles;
    },
    polyline: (coords, options) => ({
      ...wrapOverlay(new maps.Polyline({
        path: coords.map(point),
        strokeColor: options?.color,
        strokeWeight: options?.weight,
        strokeOpacity: options?.opacity,
      })),
    }),
    circle: (coords, options) => wrapOverlay(new maps.Circle({
      center: point(coords),
      radius: Number(options?.radius ?? 0),
      strokeColor: options?.color,
      strokeWeight: options?.weight,
      strokeOpacity: 0.8,
      fillColor: options?.fillColor,
      fillOpacity: options?.fillOpacity,
    })),
    marker: (coords, options) => {
      const icon = options?.icon as { html?: string; iconSize?: [number, number]; iconAnchor?: [number, number]; className?: string } | undefined;
      const markerOptions: Record<string, unknown> = { position: point(coords) };
      if (icon?.className === 'docent-user-pin') markerOptions.zIndex = 1000;
      if (icon?.className === 'docent-endpoint-pin') markerOptions.zIndex = 600;
      if (icon?.html) {
        markerOptions.icon = toNaverIcon(icon);
      }
      return wrapOverlay(new maps.Marker(markerOptions));
    },
    divIcon: (options) => options,
  };
}

function loadLeaflet(): Promise<LeafletGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existingScript = document.getElementById('leaflet-js') as HTMLScriptElement | null;
    if (existingScript && window.L) {
      resolve(window.L);
      return;
    }

    const script = existingScript ?? document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error('Leaflet failed to load'));
    };
    script.onerror = () => reject(new Error('Leaflet script error'));
    if (!existingScript) {
      document.head.appendChild(script);
    }
  });

  return leafletPromise;
}

export function HeritageMap({
  items,
  routePoints = [],
  trailheadCoords,
  currentCoords,
  activeId,
  stamps,
  isSimMode,
  fullScreen = false,
  userHeading = null,
  showUserLocation = true,
  followUserLocation = false,
  showMapControls = true,
  controlsTopInset = 10,
  fitAllMarkers = false,
  courseMarkers,
  activeCourseMarkerId,
  onSelectCourseMarker,
  onSelectHeritage,
  onSimMoveToCoords,
  onRequestLocationMode,
}: HeritageMapProps) {
  const t = useT();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const userMarkerRef = useRef<LeafletLayer | null>(null);
  const stopLayersRef = useRef<LeafletLayer[]>([]);
  const routeLayerRef = useRef<LeafletLayer | null>(null);
  const routePastLayerRef = useRef<LeafletLayer | null>(null);
  // 조회 완료된 도보 경로 좌표. 스팟이 바뀌면 지나온/남은 구간만 다시 나눈다.
  const walkingCoordsRef = useRef<{
    signature: string;
    coords: Coordinates[];
  } | null>(null);
  const routeSignatureRef = useRef('');
  // 실제 도보 경로를 이미 그려 둔 코스의 서명. 실패한 조회는 여기에
  // 남기지 않아, 스팟을 넘기는 등 effect가 다시 돌 때 재시도된다.
  const routeResolvedRef = useRef('');
  const onSelectRef = useRef(onSelectHeritage);
  const onSelectCourseRef = useRef(onSelectCourseMarker);
  const onSimMoveRef = useRef(onSimMoveToCoords);
  const isSimRef = useRef(isSimMode);
  const [mapReady, setMapReady] = useState(false);
  // 스탬프 마커 크기용 줌. 14~18로 눌러 두어 크기가 실제로 변하는
  // 정수 줌 단계에서만 상태가 바뀌고 마커가 다시 그려진다.
  const [sealZoom, setSealZoom] = useState(16);
  const [followUser, setFollowUser] = useState(true);
  // '지금 여기' 버튼을 누른 시점의 fitAllMarkers 값을 기억한다.
  // 코스 전체 보기(가상 모드) 중에도 내 위치 중앙 이동이 되돌아가지
  // 않고, 모드가 바뀌면(fitAllMarkers 변화) 자동으로 해제된다.
  const [centerOverride, setCenterOverride] = useState<boolean | null>(null);
  const centerOnUser = centerOverride !== null && centerOverride === fitAllMarkers;
  const hasCenteredOnUserRef = useRef(false);
  // 가상 모드 전체 보기(fitBounds)를 마지막으로 적용한 코스 좌표 서명.
  // 같은 코스에서는 다시 맞추지 않아 사용자가 확대/이동한 화면을 방해하지 않는다.
  const lastFitSignatureRef = useRef('');
  const wasFollowingGpsRef = useRef(false);
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [rotateMap, setRotateMap] = useState(false);
  const [smoothMapHeading, setSmoothMapHeading] = useState(0);
  const mapHeadingRef = useRef<number | null>(null);
  const mapLibraryRef = useRef<LeafletGlobal | null>(null);
  const activePointersRef = useRef<Set<number>>(new Set());
  // 커스텀 핀치 줌(네이버 지도 전용) 상태. 포인터 위치를 들고 있다가
  // 두 손가락이 되면 감쇠된 배율을 CSS transform으로 미리 보여 준다.
  const pointerPositionsRef = useRef<Map<number, { x: number; y: number }>>(
    new Map()
  );
  const pinchRef = useRef<{
    pointerIds: [number, number];
    startDistance: number;
    startZoom: number;
    appliedZoom: number;
    lastMidX: number;
    lastMidY: number;
    lastEffectiveScale: number;
    lastTotalDelta: number;
    lastMoveAt: number;
    lastEventAt: number;
    velocity: number; // 레벨/초. 손을 뗄 때 스냅 방향 판단용
  } | null>(null);
  // 미리보기 배율은 React 상태가 아니라 전용 레이어의 transform을
  // 직접 바꿔 반영한다. 손가락 이동마다 리렌더하면 마커까지 다시
  // 그려져 끊긴다. 회전 레이어와 분리해 두어 스냅 종료 시
  // 회전용 트랜지션이 배율까지 애니메이션하는 드리프트도 막는다.
  const pinchLayerRef = useRef<HTMLDivElement | null>(null);
  const pinchPreviewScaleRef = useRef(1);
  const pinchFrameRef = useRef<number | null>(null);
  const [pinchActive, setPinchActive] = useState(false);
  const pinchSnapRef = useRef<{ raf: number; finish: () => void } | null>(
    null
  );
  const wheelAccumRef = useRef({ delta: 0, lastAt: 0 });

  const normalizedMapHeading = ((smoothMapHeading % 360) + 360) % 360;
  // 가상 모드에서는 실제 방위가 의미가 없어 방향 회전을 해제하고
  // 북쪽 고정으로 보여준다. GPS로 돌아오면 기존 설정을 그대로 쓴다.
  const effectiveRotateMap = rotateMap && !isSimMode;
  const isMapRotationActive =
    effectiveRotateMap && normalizedMapHeading > 1 && normalizedMapHeading < 359;

  const suppressMapClickBriefly = () => {
    suppressMapClickUntilRef.current = Date.now() + 350;
  };

  const clampZoomLevel = (map: LeafletMap, zoom: number): number => {
    const min = map.getMinZoom?.() ?? 6;
    const max = map.getMaxZoom?.() ?? 21;
    return Math.min(max, Math.max(min, zoom));
  };

  const applyPinchPreviewScale = (scale: number) => {
    if (scale !== 1 && Math.abs(scale - pinchPreviewScaleRef.current) < 0.0005) return;
    pinchPreviewScaleRef.current = scale;
    const layer = pinchLayerRef.current;
    if (layer) layer.style.transform = `scale(${scale})`;
  };

  // 스냅 애니메이션 중에도 핀치 중심 아래 지점이 고정되도록
  // 배율 변화만큼 지도를 함께 민다.
  const panForScaleChange = (
    anchorX: number,
    anchorY: number,
    fromScale: number,
    toScale: number
  ) => {
    const map = mapRef.current;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!map?.panBy || !rect || fromScale === toScale) return;
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const ratio = toScale / fromScale;
    const contentMoveX = -(anchorX - centerX) * (ratio - 1);
    const contentMoveY = -(anchorY - centerY) * (ratio - 1);
    const headingRad = ((effectiveRotateMap ? smoothMapHeading : 0) * Math.PI) / 180;
    const cos = Math.cos(headingRad);
    const sin = Math.sin(headingRad);
    const totalScale = (isMapRotationActive ? 1.32 : 1) * toScale;
    const localDx = (cos * contentMoveX - sin * contentMoveY) / totalScale;
    const localDy = (sin * contentMoveX + cos * contentMoveY) / totalScale;
    if (localDx !== 0 || localDy !== 0) {
      map.panBy([-localDx, -localDy], { animate: false });
    }
  };

  // 진행 중인 스냅 애니메이션을 최종 상태로 즉시 확정한다.
  const flushPinchSnap = () => {
    const snap = pinchSnapRef.current;
    if (!snap) return;
    pinchSnapRef.current = null;
    cancelAnimationFrame(snap.raf);
    snap.finish();
  };

  // 손을 뗀 뒤 미리보기 배율을 최종 배율까지 애니메이션하고,
  // 끝나는 순간 정수 줌 레벨을 적용해 화면이 튀지 않게 한다.
  // 거리(레벨)에 비례해 시간을 잡아 짧은 스냅은 빠르게,
  // 먼 스냅은 부드럽게 움직인다.
  const animatePinchSnap = (
    toScale: number,
    onDone: () => void,
    anchor?: { x: number; y: number }
  ) => {
    flushPinchSnap();
    const fromScale = pinchPreviewScaleRef.current;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || Math.abs(toScale - fromScale) < 0.001) {
      if (anchor) panForScaleChange(anchor.x, anchor.y, fromScale, toScale);
      applyPinchPreviewScale(toScale);
      onDone();
      return;
    }
    const distanceLevels = Math.abs(Math.log2(toScale / fromScale));
    const durationMs = Math.min(320, Math.max(160, 140 + distanceLevels * 220));
    const startedAt = performance.now();
    let lastScale = fromScale;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (anchor) panForScaleChange(anchor.x, anchor.y, lastScale, toScale);
      applyPinchPreviewScale(toScale);
      onDone();
    };
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      // 배율은 로그 공간에서 보간해야 일정한 속도로 느껴진다.
      const scale = fromScale * (toScale / fromScale) ** eased;
      if (anchor) panForScaleChange(anchor.x, anchor.y, lastScale, scale);
      lastScale = scale;
      applyPinchPreviewScale(scale);
      if (progress < 1) {
        const raf = requestAnimationFrame(tick);
        pinchSnapRef.current = { raf, finish };
      } else {
        pinchSnapRef.current = null;
        finish();
      }
    };
    const raf = requestAnimationFrame(tick);
    pinchSnapRef.current = { raf, finish };
  };

  const finishPinch = (commit: boolean, endedAt: number) => {
    const pinch = pinchRef.current;
    if (!pinch) return;
    // 프레임 대기 중인 마지막 이동까지 반영한 뒤 확정한다.
    if (pinchFrameRef.current !== null) {
      cancelAnimationFrame(pinchFrameRef.current);
      pinchFrameRef.current = null;
      handlePinchMove();
    }
    pinchRef.current = null;
    // 멈춰 있다가 놓은 경우 옛 속도로 스냅 방향이 틀어지지 않게 한다.
    if (endedAt - pinch.lastMoveAt > 120) pinch.velocity = 0;
    setPinchActive(false);
    const map = mapRef.current;
    map?.setDraggable?.(!isMapRotationActive);
    // 핀치 종료 직후 클릭으로 가상 위치가 튀지 않게 막는다.
    suppressMapClickBriefly();
    const anchor = { x: pinch.lastMidX, y: pinch.lastMidY };
    if (!map || !commit) {
      // 취소 시에는 제스처 시작 레벨로 되돌린다.
      const backStep = pinch.startZoom - pinch.appliedZoom;
      animatePinchSnap(2 ** backStep, () => {
        if (backStep !== 0) map?.setZoom?.(pinch.startZoom, false);
        applyPinchPreviewScale(1);
      }, anchor);
      return;
    }
    const totalDelta =
      pinch.appliedZoom -
      pinch.startZoom +
      Math.log2(pinchPreviewScaleRef.current);
    // 손을 떼는 순간의 속도를 조금 투영해, 빠르게 벌리다 놓으면
    // 다음 레벨로, 천천히 놓으면 가장 가까운 레벨로 붙는다.
    const projected =
      totalDelta +
      Math.max(-0.35, Math.min(0.35, pinch.velocity * 0.12));
    const step = Math.round(projected);
    const targetZoom = clampZoomLevel(map, pinch.startZoom + step);
    const effectiveStep = targetZoom - pinch.appliedZoom;
    animatePinchSnap(2 ** effectiveStep, () => {
      if (effectiveStep !== 0) map.setZoom?.(targetZoom, false);
      applyPinchPreviewScale(1);
    }, anchor);
  };
  const rotatedDragRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressMapClickUntilRef = useRef(0);
  const domesticMap = isDomesticMapCoords(trailheadCoords);

  // 지도 라이브러리(국내/해외)가 바뀌면 지도를 다시 초기화하므로 준비
  // 상태를 내린다. effect 대신 렌더 중 상태 조정으로 처리한다.
  const [prevDomesticMap, setPrevDomesticMap] = useState(domesticMap);
  if (prevDomesticMap !== domesticMap) {
    setPrevDomesticMap(domesticMap);
    setMapReady(false);
  }

  // 지도 초기화 시점의 중심 좌표만 필요하므로 ref로 최신 값을 읽는다.
  // 좌표를 effect 의존성에 넣으면 이동할 때마다 지도가 재생성된다.
  const currentCoordsRef = useRef(currentCoords);
  useEffect(() => {
    currentCoordsRef.current = currentCoords;
  }, [currentCoords]);

  // 마커 썸네일을 지도 준비와 병렬로 미리 받아, 마커가 뜰 때
  // 아이콘 모티프에서 사진으로 바뀌는 깜빡임을 줄인다.
  useEffect(() => {
    preloadSealImages([
      ...(courseMarkers ?? []).map((cm) => cm.imageUrl),
    ]);
  }, [items, courseMarkers]);

  // Listen to device compass orientation on web so arrow rotates even when standing still.
  // 가상 모드에서는 방향 표시를 쓰지 않으므로 나침반 수신도 끈다.
  useEffect(() => {
    if (typeof window === 'undefined' || isSimMode) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const ev = event as DeviceOrientationEvent & {
        webkitCompassHeading?: number;
      };
      if (
        typeof ev.webkitCompassHeading === 'number' &&
        !Number.isNaN(ev.webkitCompassHeading)
      ) {
        setCompassHeading(ev.webkitCompassHeading);
      } else if (typeof ev.alpha === 'number' && !Number.isNaN(ev.alpha)) {
        setCompassHeading((360 - ev.alpha) % 360);
      }
    };

    window.addEventListener(
      'deviceorientationabsolute' as keyof WindowEventMap,
      handleOrientation as EventListener
    );
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      window.removeEventListener(
        'deviceorientationabsolute' as keyof WindowEventMap,
        handleOrientation as EventListener
      );
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isSimMode]);

  useEffect(() => {
    onSelectRef.current = onSelectHeritage;
  }, [onSelectHeritage]);

  useEffect(() => {
    const rawHeading = compassHeading ?? userHeading;
    if (typeof rawHeading !== 'number' || Number.isNaN(rawHeading)) return;

    const normalized = ((rawHeading % 360) + 360) % 360;
    const previous = mapHeadingRef.current;
    if (previous === null) {
      mapHeadingRef.current = normalized;
      setSmoothMapHeading(normalized);
      return;
    }

    // Unwrap the angle so 359° -> 0° takes the short 1° path, not a full turn.
    let delta = normalized - (previous % 360);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nextHeading = previous + delta;
    mapHeadingRef.current = nextHeading;
    setSmoothMapHeading(nextHeading);
  }, [compassHeading, userHeading]);


  useEffect(() => {
    onSelectCourseRef.current = onSelectCourseMarker;
  }, [onSelectCourseMarker]);

  useEffect(() => {
    onSimMoveRef.current = onSimMoveToCoords;
  }, [onSimMoveToCoords]);

  useEffect(() => {
    isSimRef.current = isSimMode;
  }, [isSimMode]);

  // Initialize NAVER Maps for domestic courses and Leaflet for overseas courses.
  useEffect(() => {
    mapLibraryRef.current = null;
    let cancelled = false;
    const pointerPositions = pointerPositionsRef.current;
    const activePointers = activePointersRef.current;

    (domesticMap ? loadNaverMaps().catch(() => loadLeaflet()) : loadLeaflet())
      .then((L) => {
        if (cancelled || !containerRef.current || mapRef.current) return;

        mapLibraryRef.current = L;
        const map = L.map(containerRef.current, {
          center: [
            currentCoordsRef.current.latitude,
            currentCoordsRef.current.longitude,
          ],
          zoom: 16,
          zoomControl: false,
          attributionControl: false,
          touchZoom: true,
          dragging: true,
          scrollWheelZoom: true,
          // 해외 지도(Leaflet 폴백)도 같은 감각으로: 0.25단계씩
          // 세밀하게 멈추고, 휠은 더 굴려야 한 단계 움직인다.
          // 네이버 어댑터는 이 옵션들을 무시한다.
          zoomSnap: 0.25,
          zoomDelta: 0.5,
          wheelPxPerZoomLevel: WHEEL_PX_PER_ZOOM_LEVEL,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
        }).addTo(map);

        map.on('click', (e) => {
          if (Date.now() < suppressMapClickUntilRef.current) return;
          if (isSimRef.current && onSimMoveRef.current) {
            onSimMoveRef.current({
              latitude: e.latlng.lat,
              longitude: e.latlng.lng,
            });
          }
        });

        // 드래그로 둘러보기 시작하면 따라가기를 멈춘다. 줌은 중앙을
        // 유지한 채 확대/축소하는 동작이라 따라가기를 끄지 않는다.
        // (줌 이벤트로 끄면 내 위치 버튼의 setView(zoom 포함)가 스스로
        // 따라가기를 해제해 버리는 문제도 있었다.)
        map.on('dragstart', () => {
          setFollowUser(false);
          setCenterOverride(null);
        });

        // 확대하면 스탬프 마커도 커지게(최대 크기 제한) 줌을 추적한다.
        // 핀치 중 연속 이벤트가 아니라 줌 종료 시점에만 갱신한다.
        const syncSealZoom = () => {
          const zoom = map.getZoom?.();
          if (typeof zoom !== 'number') return;
          const next = clampSealZoom(zoom);
          setSealZoom((prev) => (prev === next ? prev : next));
        };
        map.on('zoomend', syncSealZoom);
        syncSealZoom();

        mapRef.current = map;
        setMapReady(true);
      })
      .catch(() => {
        // Fallback handled by container background
      });

    return () => {
      cancelled = true;
      if (pinchSnapRef.current) {
        cancelAnimationFrame(pinchSnapRef.current.raf);
        pinchSnapRef.current = null;
      }
      pinchRef.current = null;
      if (pinchFrameRef.current !== null) {
        cancelAnimationFrame(pinchFrameRef.current);
        pinchFrameRef.current = null;
      }
      pointerPositions.clear();
      activePointers.clear();
      applyPinchPreviewScale(1);
      // 국내(네이버)↔해외(Leaflet) 전환 시 옛 엔진의 오버레이 참조가
      // 남으면, 새 지도에서 옛 마커에 setLatLng/setIcon/remove를 호출해
      // 렌더 예외(오류 경계 화면)가 날 수 있다. 전부 비우고 시작한다.
      for (const layer of stopLayersRef.current) {
        try { layer.remove(); } catch { /* 이미 제거된 오버레이 */ }
      }
      stopLayersRef.current = [];
      try { userMarkerRef.current?.remove(); } catch { /* 무시 */ }
      userMarkerRef.current = null;
      try { routeLayerRef.current?.remove(); } catch { /* 무시 */ }
      try { routePastLayerRef.current?.remove(); } catch { /* 무시 */ }
      if (mapRef.current) {
        try { mapRef.current.remove(); } catch { /* 무시 */ }
        mapRef.current = null;
      }
      routeLayerRef.current = null;
      routePastLayerRef.current = null;
      walkingCoordsRef.current = null;
      routeSignatureRef.current = '';
      routeResolvedRef.current = '';
      mapLibraryRef.current = null;
    };
  }, [domesticMap]);

  // Render course route & stop markers
  useEffect(() => {
    const L = mapLibraryRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    // 줌 연동 스탬프 크기. 선택 강조 배율까지 포함해 최대 크기를 넘지 않는다.
    const sealSizes = sealMarkerSizesForZoom(sealZoom);

    for (const layer of stopLayersRef.current) {
      try { layer.remove(); } catch { /* 옛 엔진 오버레이 등 */ }
    }
    stopLayersRef.current = [];

    // Overview mode: 코스마다 원형 사진 마커만 표시한다(넓은 반경 음영
    // 원은 그리지 않는다). 마커 안에는 글자가 아니라 코스 대표 이미지를
    // 넣고(없으면 지붕선+발자국 모티프), 마커를 눌러 강조된 코스만
    // 위에 코스명을 표시한다.
    if (courseMarkers && courseMarkers.length > 0 && items.length === 0) {
      routeSignatureRef.current = '';
      routeResolvedRef.current = '';
      courseMarkers.forEach((cm) => {
        const isActiveCourse = cm.id === activeCourseMarkerId;
        const courseSize = sealSizes.course;
        const courseWrap = courseSize + 16;
        const courseLabelBottom = Math.round(courseWrap / 2 + courseSize / 2 + 8);
        const courseScale = isActiveCourse
          ? Math.min(1.12, SEAL_COURSE_MAX_SIZE / courseSize)
          : 1;
        const courseNameLabel = isActiveCourse
          ? `<div style="position:absolute;left:50%;bottom:${courseLabelBottom}px;transform:translateX(-50%);width:max-content;max-width:min(230px,72vw);background:rgba(31,36,33,0.94);color:#FFFFFF;font-size:12px;font-weight:800;line-height:1.3;padding:6px 10px;border-radius:8px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,0.26);pointer-events:none;"><div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all;">${escapeHtml(cm.title)}</div><div style="font-size:10px;font-weight:600;opacity:0.75;white-space:nowrap;">${escapeHtml(t('한 번 더 누르면 스팟 보기'))}</div></div>`
          : '';
        const courseIcon = L.divIcon({
          className: 'docent-course-pin',
          html: `<div style="position:relative;width:${courseWrap}px;height:${courseWrap}px;transform:translate(-50%,-50%);cursor:pointer;">
            ${courseNameLabel}
            <div style="position:absolute;left:50%;top:50%;width:${courseSize}px;height:${courseSize}px;border-radius:50%;background:transparent;border:3px solid ${isActiveCourse ? THEME.primary : THEME.accent};padding:0;box-sizing:border-box;box-shadow:0 2px 8px rgba(0,0,0,0.26)${isActiveCourse ? `,0 0 0 3px ${THEME.accent}` : ''};transform:translate(-50%,-50%) scale(${courseScale});">
              ${sealPhotoHtml(cm.imageUrl, '50%')}
            </div>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([cm.coords.latitude, cm.coords.longitude], {
          icon: courseIcon,
        }).addTo(map);
        marker.on?.('click', () => onSelectCourseRef.current?.(cm.id));
        stopLayersRef.current.push(marker);
      });
      return;
    }

    if (items.length === 0) {
      routeSignatureRef.current = '';
      routeResolvedRef.current = '';
      try { routeLayerRef.current?.remove(); } catch { /* 무시 */ }
      routeLayerRef.current = null;
      try { routePastLayerRef.current?.remove(); } catch { /* 무시 */ }
      routePastLayerRef.current = null;
      return;
    }

    const startCoords = courseStartCoords(trailheadCoords, items);
    const routeCoords: [number, number][] = [
      [startCoords.latitude, startCoords.longitude],
      ...items.flatMap((item): [number, number][] => [
        [item.coords.latitude, item.coords.longitude],
        ...routePoints
          .filter((point) => point.insertAfterSpotOrder === item.order)
          .map((point): [number, number] => [
            point.coords.latitude,
            point.coords.longitude,
          ]),
      ]),
      ...routePoints
        .filter((point) => point.insertAfterSpotOrder == null)
        .map((point): [number, number] => [
          point.coords.latitude,
          point.coords.longitude,
        ]),
    ];

    const routeSignature = walkingRouteSignature(
      routeCoords.map(([latitude, longitude]) => ({ latitude, longitude }))
    );
    const activeSpotCoords =
      items.find((item) => item.id === activeId)?.coords ?? null;
    // 동선은 실선으로, 현재 스팟 기준 지나온 구간은 옅게·남은 구간은
    // 진하게 그린다. 직선 폴백도 같은 규칙을 따른다.
    const drawRoute = (coords: Coordinates[]) => {
      // 비동기 경로 응답이 지도 엔진 전환 뒤에 도착하면 옛 지도에
      // 그리지 않는다(서명 대조와 함께 이중 방어).
      if (!mapRef.current || mapRef.current !== map) return;
      try { routeLayerRef.current?.remove(); } catch { /* 무시 */ }
      routeLayerRef.current = null;
      try { routePastLayerRef.current?.remove(); } catch { /* 무시 */ }
      routePastLayerRef.current = null;
      const { past, remaining } = splitRouteAtSpot(coords, activeSpotCoords);
      if (past.length >= 2) {
        routePastLayerRef.current = L.polyline(
          past.map((c): [number, number] => [c.latitude, c.longitude]),
          { color: THEME.primary, weight: 4, opacity: 0.3 }
        ).addTo(map);
      }
      if (remaining.length >= 2) {
        routeLayerRef.current = L.polyline(
          remaining.map((c): [number, number] => [c.latitude, c.longitude]),
          { color: THEME.primary, weight: 4, opacity: 0.95 }
        ).addTo(map);
      }
    };

    routeSignatureRef.current = routeSignature;
    // 조회 완료된 도보 경로가 있으면 그걸로, 없으면 직선 폴백으로 그린다.
    // 스팟이 바뀌면 이 effect가 다시 돌아 구간 구분만 갱신된다.
    if (walkingCoordsRef.current?.signature === routeSignature) {
      drawRoute(walkingCoordsRef.current.coords);
    } else {
      drawRoute(
        routeCoords.map(([latitude, longitude]) => ({ latitude, longitude }))
      );
    }
    // 실제 도보 경로 조회. 예전에는 effect cleanup이 진행 중인 응답을
    // 취소하는데 '이미 요청함' 서명은 먼저 찍혀 있어, 스와이프로 스팟을
    // 넘기면 응답이 버려지고 재요청도 막혀 직선이 영구히 남았다.
    // 이제는 응답을 취소하지 않고, 도착 시점에 서명이 여전히 같은
    // 코스일 때만 그린다. 실패하면 resolved 서명을 남기지 않아 다음
    // effect 실행(스팟 이동 등)에서 재시도된다. 성공한 경로는
    // walkingRoute 서비스가 캐시하므로 재호출 비용이 없다.
    if (routeCoords.length >= 2 && routeResolvedRef.current !== routeSignature) {
      void getWalkingRoute(
        routeCoords.map(([latitude, longitude]) => ({ latitude, longitude }))
      ).then((walkingCoords) => {
        if (!walkingCoords || walkingCoords.length < 2) return;
        if (routeSignatureRef.current !== routeSignature) return;
        routeResolvedRef.current = routeSignature;
        walkingCoordsRef.current = { signature: routeSignature, coords: walkingCoords };
        drawRoute(walkingCoords);
      });
    }

    // 출발·도착은 같은 모양의 알약 표시로 통일한다(색만 구분).
    // 스팟 번호를 가리지 않게 지점 위쪽에 띄우고 짧은 줄로 잇는다.
    const endpointIcon = (label: string, background: string) =>
      L.divIcon({
        className: 'docent-endpoint-pin',
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:none;"><div style="background:${background};color:#fff;font-size:10px;font-weight:800;line-height:1;padding:4px 8px;border-radius:999px;border:1.5px solid #fff;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,0.3);">${escapeHtml(label)}</div><div style="width:2px;height:7px;background:${background};"></div></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
    const startMarker = L.marker(
      [startCoords.latitude, startCoords.longitude],
      { icon: endpointIcon(t('출발'), THEME.primary), zIndexOffset: 600 }
    ).addTo(map);
    stopLayersRef.current.push(startMarker);
    const lastItem = items[items.length - 1];
    if (lastItem) {
      const finishMarker = L.marker(
        [lastItem.coords.latitude, lastItem.coords.longitude],
        { icon: endpointIcon(t('도착'), THEME.accent), zIndexOffset: 600 }
      ).addTo(map);
      stopLayersRef.current.push(finishMarker);
    }

    // 겹치는 스팟 마커는 실제 좌표를 바꾸지 않고 화면에서만 벌린다.
    const markerButtonSize = Math.round(
      Math.min(52, Math.max(34, sealSizes.spot * 0.5))
    );
    const markerOffsets = spotMarkerOffsets(items, sealZoom, markerButtonSize);

    items.forEach((item: HeritagePoint) => {
      const isActive = item.id === activeId;
      const isStamped = Boolean(stamps[item.id]);
      // 스팟 마커는 사진 없이 원형 번호 버튼만 표시한다. 찍은 스팟은
      // 딥그린 채움+✓ 배지, 선택된 스팟은 테라코타 채움+링+스팟명 라벨.
      const buttonSize = markerButtonSize;
      const markerOffset = markerOffsets.get(item.id) ?? { x: 0, y: 0 };
      const buttonWrap = buttonSize + 16;
      const numberFont = Math.round(buttonSize * 0.44);
      const checkSize = Math.max(16, Math.round(buttonSize * 0.42));
      const buttonBg = isActive
        ? (isSimMode ? THEME.danger : THEME.accent)
        : isStamped
          ? THEME.primary
          : '#FFFFFF';
      const buttonColor = isActive || isStamped ? '#FFFFFF' : THEME.ink;
      const buttonBorder = isActive
        ? (isSimMode ? THEME.danger : THEME.accent)
        : isStamped
          ? THEME.primary
          : THEME.accent;
      const stampedBadge = isStamped
        ? `<div style="position:absolute;right:-${Math.round(checkSize * 0.3)}px;top:-${Math.round(checkSize * 0.3)}px;width:${checkSize}px;height:${checkSize}px;border-radius:50%;background:${THEME.accent};color:#FFFFFF;border:1.5px solid #FFFFFF;font-size:${Math.round(checkSize * 0.62)}px;font-weight:900;line-height:${checkSize - 3}px;text-align:center;pointer-events:none;">✓</div>`
        : '';
      const spotLabelBottom = Math.round(buttonWrap / 2 + buttonSize / 2 + 8);
      const activeNameLabel = isActive
        ? `<div style="position:absolute;left:50%;bottom:${spotLabelBottom}px;transform:translateX(-50%);width:max-content;max-width:min(210px,66vw);background:rgba(31,36,33,0.92);color:#FFFFFF;font-size:11px;font-weight:800;line-height:1.25;padding:4px 8px;border-radius:7px;text-align:center;box-shadow:0 2px 7px rgba(0,0,0,0.24);pointer-events:none;"><div style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all;">${escapeHtml(item.name)}</div></div>`
        : '';

      const icon = L.divIcon({
        className: 'docent-stop-pin',
        html: `<div style="position:relative;width:${buttonWrap}px;height:${buttonWrap}px;transform:translate(calc(-50% + ${markerOffset.x}px),calc(-50% + ${markerOffset.y}px));cursor:pointer;">
          ${activeNameLabel}
          <div style="position:absolute;left:50%;top:50%;width:${buttonSize}px;height:${buttonSize}px;border-radius:50%;background:${buttonBg};color:${buttonColor};border:2.5px solid ${buttonBorder};box-sizing:border-box;box-shadow:0 2px 7px rgba(0,0,0,0.26)${isActive ? `,0 0 0 3px ${THEME.primary}` : ''};transform:translate(-50%,-50%)${isActive ? ' scale(1.12)' : ''};font-size:${numberFont}px;font-weight:900;line-height:${buttonSize - 5}px;text-align:center;">
            ${item.order}
            ${stampedBadge}
          </div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([item.coords.latitude, item.coords.longitude], {
        icon,
      }).addTo(map);
      marker.on?.('click', () => {
        if (Date.now() < suppressMapClickUntilRef.current) return;
        onSelectRef.current(item);
      });
      stopLayersRef.current.push(marker);
    });

    routePoints.forEach((point, index) => {
      const routeIcon = L.divIcon({
        className: 'docent-route-pin',
        html: `<div style="width:24px;height:24px;border-radius:12px;background:#2E4739;color:#FFFFFF;border:2px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,0.28);transform:translate(-50%,-50%);">P${index + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const routeMarker = L.marker(
        [point.coords.latitude, point.coords.longitude],
        { icon: routeIcon }
      ).addTo(map);
      stopLayersRef.current.push(routeMarker);
    });

    // 경로 조회 응답은 여기서 취소하지 않는다. 도착 시 서명 대조로
    // 다른 코스의 경로가 그려지는 것만 막는다(위 조회 부분 참고).
  }, [mapReady, sealZoom, items, routePoints, trailheadCoords, activeId, stamps, courseMarkers, activeCourseMarkerId, isSimMode, t]);

  // 가상 모드: 코스 스팟 전체가 화면 안에 들어오는 범위에서
  // fitBounds로 최대한 확대해 보여준다. 진입 시와 코스가 바뀔 때만
  // 적용하고, 이후 사용자가 확대/이동하면 다시 맞추지 않는다.
  useEffect(() => {
    if (!fitAllMarkers) {
      lastFitSignatureRef.current = '';
      return;
    }
    const map = mapRef.current;
    if (!mapReady || centerOnUser || !map || items.length === 0) return;
    const coords = [
      trailheadCoords,
      ...items.map((item) => item.coords),
      ...routePoints.map((point) => point.coords),
    ].filter(
      (coord) =>
        Number.isFinite(coord.latitude) && Number.isFinite(coord.longitude)
    );
    if (coords.length === 0) return;
    const signature = coords
      .map((coord) => `${coord.latitude.toFixed(6)},${coord.longitude.toFixed(6)}`)
      .join('|');
    if (signature === lastFitSignatureRef.current) return;
    lastFitSignatureRef.current = signature;
    const lats = coords.map((coord) => coord.latitude);
    const lngs = coords.map((coord) => coord.longitude);
    const bounds: [[number, number], [number, number]] = [
      [Math.min(...lats), Math.min(...lngs)],
      [Math.max(...lats), Math.max(...lngs)],
    ];
    if (map.fitBounds) {
      map.fitBounds(bounds, {
        // 상단 설정 버튼·우측 지도 컨트롤·하단 스팟 카드에
        // 마커가 가리지 않을 만큼만 여백을 둔다.
        paddingTopLeft: [48, 120],
        paddingBottomRight: [72, 150],
        maxZoom: 18,
        animate: false,
      });
    } else {
      map.setView(
        [
          (bounds[0][0] + bounds[1][0]) / 2,
          (bounds[0][1] + bounds[1][1]) / 2,
        ],
        16,
        { animate: false }
      );
    }
  }, [fitAllMarkers, centerOnUser, items, routePoints, mapReady, trailheadCoords]);

  // Update real-time user location marker (반경 음영 원은 그리지 않는다)
  useEffect(() => {
    const L = mapLibraryRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;
    if (!showUserLocation) {
      try { userMarkerRef.current?.remove(); } catch { /* 무시 */ }
      userMarkerRef.current = null;
      return;
    }

    const latlng: [number, number] = [
      currentCoords.latitude,
      currentCoords.longitude,
    ];
    const color = isSimMode ? THEME.accent : THEME.primary;

    const effectiveHeading = compassHeading ?? userHeading;
    const headingDeg =
      typeof effectiveHeading === 'number' && !Number.isNaN(effectiveHeading)
        ? Math.round(effectiveHeading)
        : 0;

    const directionMarkup = isSimMode ? '' : `<svg width="22" height="22" viewBox="0 0 24 24" style="transform:rotate(${headingDeg}deg);filter:drop-shadow(0 1px 2px rgba(0,0,0,0.35));">
            <path d="M12 2L19.5 20.5L12 16.5L4.5 20.5L12 2Z" fill="${color}" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
          </svg>`;

    const userIcon = L.divIcon({
      className: 'docent-user-pin',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
        <div style="width:32px;height:32px;border-radius:16px;background:${isSimMode ? 'rgba(158,71,42,0.18)' : 'rgba(0,122,255,0.20)'};display:flex;align-items:center;justify-content:center;">
          ${directionMarkup}
        </div>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(latlng, { icon: userIcon }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng?.(latlng);
      userMarkerRef.current.setIcon?.(userIcon);
    }

  }, [
    mapReady,
    currentCoords.latitude,
    currentCoords.longitude,
    isSimMode,
    userHeading,
    compassHeading,
    showUserLocation,
  ]);

  // GPS 위치를 처음 받거나 GPS 모드로 돌아오면 따라가기를 다시 켠다.
  // (currentCoords는 수신 전에는 가상 좌표로 폴백되므로, 실제 수신
  // 여부는 followUserLocation prop으로 구분한다.)
  useEffect(() => {
    if (followUserLocation && !wasFollowingGpsRef.current) {
      hasCenteredOnUserRef.current = false;
      setFollowUser(true);
    }
    wasFollowingGpsRef.current = followUserLocation;
  }, [followUserLocation]);

  // 내 위치를 지도 중앙에 유지한다. 마커/방향 갱신과 분리해 나침반
  // 이벤트마다 지도를 다시 움직이지 않게 한다.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !followUser) return;
    // 코스 전체 보기 중에는 따라가지 않되, '지금 여기' 버튼을 누른
    // 뒤에는 내 위치를 지도 중앙에 유지한다.
    if (fitAllMarkers && !centerOnUser) return;
    // GPS 모드에서는 실제 위치를 받은 뒤에만, 가상 모드에서는 기존처럼
    // 가상 위치를 따라간다. 버튼을 누른 뒤에는 수신 전이라도 현재
    // 좌표로 중앙 이동하고, 실제 좌표가 오면 그 위치로 다시 맞춘다.
    if (!isSimMode && !followUserLocation && !centerOnUser) return;

    const isFirstCenter = followUserLocation && !hasCenteredOnUserRef.current;
    map.setView(
      [currentCoords.latitude, currentCoords.longitude],
      isFirstCenter ? 16 : undefined,
      { animate: true }
    );
    if (followUserLocation) {
      hasCenteredOnUserRef.current = true;
    }
  }, [
    mapReady,
    currentCoords.latitude,
    currentCoords.longitude,
    followUser,
    followUserLocation,
    fitAllMarkers,
    centerOnUser,
    isSimMode,
  ]);

  // 지도 컨테이너를 CSS로 회전시키면 지도 SDK는 화면 좌표 이동량을
  // 회전되지 않은 지도 좌표로 해석해, 남쪽을 볼 때 드래그가 정반대로
  // 느껴진다. 회전 중에는 SDK 기본 드래그를 끄고 아래 포인터 핸들러가
  // 이동량을 회전각만큼 역변환해 전달한다.
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (map.setDraggable) {
      map.setDraggable(!isMapRotationActive);
    } else if (isMapRotationActive) {
      map.dragging?.disable();
    } else {
      map.dragging?.enable();
    }
  }, [isMapRotationActive, mapReady]);

  // 휠·트랙패드 핀치는 누적량이 임계값을 넘을 때만 한 단계씩
  // 움직여, 살짝 굴리는 것만으로 줌이 튀지 않게 한다(네이버 전용.
  // Leaflet 폴백은 wheelPxPerZoomLevel 옵션으로 같은 감각을 낸다).
  useEffect(() => {
    const el = containerRef.current;
    if (!mapReady || !el) return;
    const onWheel = (event: WheelEvent) => {
      const map = mapRef.current;
      if (!map?.__nativeMap) return;
      event.preventDefault();
      const unit =
        event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
      const delta = event.deltaY * unit;
      if (delta === 0) return;
      const now = Date.now();
      const accum = wheelAccumRef.current;
      if (now - accum.lastAt > 250 || Math.sign(delta) !== Math.sign(accum.delta)) {
        accum.delta = 0;
      }
      accum.lastAt = now;
      accum.delta += delta;
      while (Math.abs(accum.delta) >= WHEEL_PX_PER_ZOOM_LEVEL) {
        const step = accum.delta > 0 ? -1 : 1;
        accum.delta -= Math.sign(accum.delta) * WHEEL_PX_PER_ZOOM_LEVEL;
        const currentZoom = map.getZoom?.() ?? 16;
        const targetZoom = clampZoomLevel(map, currentZoom + step);
        if (targetZoom === currentZoom) {
          accum.delta = 0;
          break;
        }
        flushPinchSnap();
        map.setZoom?.(targetZoom, true);
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [mapReady]);

  const handleMapPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    activePointersRef.current.add(event.pointerId);
    pointerPositionsRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (activePointersRef.current.size > 1) {
      // 두 손가락이 되면 한 손가락 패닝을 취소하고 커스텀 핀치를
      // 시작한다(네이버 지도만. Leaflet 폴백은 자체 핀치를 쓴다).
      rotatedDragRef.current = null;
      const map = mapRef.current;
      if (
        map?.__nativeMap &&
        !pinchRef.current &&
        pointerPositionsRef.current.size === 2
      ) {
        flushPinchSnap();
        const entries = [...pointerPositionsRef.current.entries()];
        const [first, second] = entries;
        const distance = Math.hypot(
          second[1].x - first[1].x,
          second[1].y - first[1].y
        );
        const startZoom = map.getZoom?.() ?? 16;
        pinchRef.current = {
          pointerIds: [first[0], second[0]],
          startDistance: Math.max(distance, 1),
          startZoom,
          appliedZoom: startZoom,
          lastMidX: (first[1].x + second[1].x) / 2,
          lastMidY: (first[1].y + second[1].y) / 2,
          lastEffectiveScale: 1,
          lastTotalDelta: 0,
          lastMoveAt: event.timeStamp,
          lastEventAt: event.timeStamp,
          velocity: 0,
        };
        applyPinchPreviewScale(1);
        setPinchActive(true);
        // SDK 드래그가 핀치와 싸우지 않게 제스처 동안만 끈다.
        map.setDraggable?.(false);
      }
      return;
    }
    // 스냅 애니메이션 중 다시 만지면 최종 상태로 확정하고 시작한다.
    flushPinchSnap();
    if (!isMapRotationActive) return;
    rotatedDragRef.current = {
      pointerId: event.pointerId,
      lastX: event.clientX,
      lastY: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
  };

  const handlePinchMove = () => {
    const pinch = pinchRef.current;
    const map = mapRef.current;
    if (!pinch || !map) return;
    const first = pointerPositionsRef.current.get(pinch.pointerIds[0]);
    const second = pointerPositionsRef.current.get(pinch.pointerIds[1]);
    if (!first || !second) return;
    const distance = Math.max(
      Math.hypot(second.x - first.x, second.y - first.y),
      1
    );
    const midX = (first.x + second.x) / 2;
    const midY = (first.y + second.y) / 2;

    // 손가락 간격 변화량을 감쇠해 반영한다. 미리보기 범위 안에서는
    // 정수 레벨을 확정하지 않아 타일·마커 교체 팝 없이 연속으로
    // 확대·축소된다.
    let dampedDelta =
      Math.log2(distance / pinch.startDistance) * PINCH_ZOOM_DAMPING;
    while (
      dampedDelta >= PINCH_PREVIEW_MAX_DELTA ||
      dampedDelta <= -PINCH_PREVIEW_MAX_DELTA
    ) {
      const step = dampedDelta > 0 ? 1 : -1;
      const targetZoom = clampZoomLevel(map, pinch.appliedZoom + step);
      if (targetZoom === pinch.appliedZoom) break;
      map.setZoom?.(targetZoom, false);
      pinch.appliedZoom = targetZoom;
      dampedDelta -= step;
      pinch.startDistance =
        distance / 2 ** (dampedDelta / PINCH_ZOOM_DAMPING);
    }
    // 줌 한계에서는 고무줄처럼 조금만 미리 보여 준다.
    const minZoom = map.getMinZoom?.() ?? 6;
    const maxZoom = map.getMaxZoom?.() ?? 21;
    const totalDelta = pinch.appliedZoom - pinch.startZoom + dampedDelta;
    const maxTotal = maxZoom - pinch.startZoom + 0.35;
    const minTotal = minZoom - pinch.startZoom - 0.35;
    const clampedTotal = Math.min(maxTotal, Math.max(minTotal, totalDelta));
    dampedDelta += clampedTotal - totalDelta;
    const previewScale = 2 ** dampedDelta;
    const effectiveScale = 2 ** clampedTotal;

    // 속도 추적(레벨/초, 지수 이동평균).
    const now = pinch.lastEventAt;
    const dt = (now - pinch.lastMoveAt) / 1000;
    if (dt > 0.001) {
      const instant = (clampedTotal - pinch.lastTotalDelta) / dt;
      pinch.velocity = pinch.velocity * 0.5 + instant * 0.5;
      pinch.lastTotalDelta = clampedTotal;
      pinch.lastMoveAt = now;
    }

    // 핀치 중심 아래 지점이 손가락을 따라가도록 지도를 함께 민다.
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect && map.panBy) {
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const scaleRatio = effectiveScale / pinch.lastEffectiveScale;
      const contentMoveX =
        midX - pinch.lastMidX - (midX - centerX) * (scaleRatio - 1);
      const contentMoveY =
        midY - pinch.lastMidY - (midY - centerY) * (scaleRatio - 1);
      const headingRad = ((effectiveRotateMap ? smoothMapHeading : 0) * Math.PI) / 180;
      const cos = Math.cos(headingRad);
      const sin = Math.sin(headingRad);
      const totalScale = (isMapRotationActive ? 1.32 : 1) * previewScale;
      const localDx = (cos * contentMoveX - sin * contentMoveY) / totalScale;
      const localDy = (sin * contentMoveX + cos * contentMoveY) / totalScale;
      if (localDx !== 0 || localDy !== 0) {
        map.panBy([-localDx, -localDy], { animate: false });
      }
    }
    pinch.lastMidX = midX;
    pinch.lastMidY = midY;
    pinch.lastEffectiveScale = effectiveScale;
    applyPinchPreviewScale(previewScale);
  };

  const handleMapPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerPositionsRef.current.has(event.pointerId)) {
      pointerPositionsRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    }
    const pinch = pinchRef.current;
    if (pinch && pinch.pointerIds.includes(event.pointerId)) {
      pinch.lastEventAt = event.timeStamp;
      // 포인터 이벤트가 프레임보다 자주 와도 화면 갱신은 프레임당
      // 한 번으로 합쳐 끊김을 줄인다.
      if (pinchFrameRef.current === null) {
        pinchFrameRef.current = requestAnimationFrame(() => {
          pinchFrameRef.current = null;
          handlePinchMove();
        });
      }
      return;
    }
    const drag = rotatedDragRef.current;
    const map = mapRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !map?.panBy) return;
    if (!isMapRotationActive || activePointersRef.current.size !== 1) {
      rotatedDragRef.current = null;
      return;
    }

    const screenDx = event.clientX - drag.lastX;
    const screenDy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (
      Math.abs(event.clientX - drag.startX) > 4 ||
      Math.abs(event.clientY - drag.startY) > 4
    ) {
      if (!drag.moved) {
        setFollowUser(false);
        setCenterOverride(null);
      }
      drag.moved = true;
    }
    if (screenDx === 0 && screenDy === 0) return;

    // 화면 이동량을 회전·확대된 지도 내부 좌표로 역변환한다.
    // panBy는 지도 중심을 이동시키므로, 내용이 손가락을 따라가려면
    // 중심 이동량은 내용 이동량의 반대 부호여야 한다.
    const headingRad = (smoothMapHeading * Math.PI) / 180;
    const cos = Math.cos(headingRad);
    const sin = Math.sin(headingRad);
    const mapScale = 1.32;
    const localDx = (cos * screenDx - sin * screenDy) / mapScale;
    const localDy = (sin * screenDx + cos * screenDy) / mapScale;
    map.panBy([-localDx, -localDy], { animate: false });
  };

  const finishMapPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(event.pointerId);
    pointerPositionsRef.current.delete(event.pointerId);
    const pinch = pinchRef.current;
    if (pinch && pinch.pointerIds.includes(event.pointerId)) {
      finishPinch(event.type === 'pointerup', event.timeStamp);
    }
    const drag = rotatedDragRef.current;
    if (drag?.pointerId === event.pointerId) {
      if (drag.moved) {
        // 드래그 종료 직후 발생하는 클릭으로 가상 위치가 튀지 않게 막는다.
        suppressMapClickBriefly();
      }
      rotatedDragRef.current = null;
    }
  };

  // 나침반 순환: 기본 가상 → 1번 GPS(따라가기) → 2번 방향(지도 회전) → 3번 가상
  const compassPhase: 'sim' | 'gps' | 'heading' = isSimMode
    ? 'sim'
    : rotateMap
      ? 'heading'
      : 'gps';
  const handleCompassCycle = () => {
    flushPinchSnap();
    if (compassPhase === 'sim') {
      setRotateMap(false);
      setFollowUser(true);
      onRequestLocationMode?.('gps');
      const DevOrient = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DevOrient?.requestPermission === 'function') {
        void DevOrient.requestPermission().catch(() => {});
      }
    } else if (compassPhase === 'gps') {
      setRotateMap(true);
    } else {
      setRotateMap(false);
      onRequestLocationMode?.('sim');
    }
  };

  const handleCenterOnUser = () => {
    flushPinchSnap();
    setFollowUser(true);
    setCenterOverride(fitAllMarkers);
    mapRef.current?.setView(
      [currentCoords.latitude, currentCoords.longitude],
      16,
      { animate: true }
    );
    // Request iOS 13+ compass permission on user gesture if needed
    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DevOrient?.requestPermission === 'function') {
      void DevOrient.requestPermission().catch(() => {});
    }
  };

  const mapRotateDeg = effectiveRotateMap ? smoothMapHeading : 0;

  return (
    <View style={[styles.container, fullScreen && styles.containerFull]}>
      {/* 회전 레이어와 핀치 배율 레이어를 분리한다. 한 레이어에서
          같이 처리하면 스냅이 끝나는 순간 회전용 트랜지션이 다시
          켜지면서 배율까지 0.7초 동안 되돌아가 부자연스러웠다. */}
      <div
        onPointerDown={handleMapPointerDown}
        onPointerMove={handleMapPointerMove}
        onPointerUp={finishMapPointer}
        onPointerCancel={finishMapPointer}
        style={{
          width: '100%',
          height: '100%',
          touchAction: 'none',
          transition: pinchActive ? 'none' : 'transform 0.7s ease-out',
          transform:
            mapRotateDeg !== 0
              ? `rotate(${-mapRotateDeg}deg) scale(1.32)`
              : 'none',
        }}
      >
        <div
          ref={pinchLayerRef}
          style={{
            width: '100%',
            height: '100%',
            transformOrigin: 'center center',
            willChange: 'transform',
          }}
        >
          <div
            ref={containerRef}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      </div>

      {showMapControls ? <View style={[styles.zoomControls, { top: controlsTopInset }]}>
        <Pressable
          onPress={() => {
            flushPinchSnap();
            mapRef.current?.zoomIn();
          }}
          style={styles.zoomBtn}
          hitSlop={8}
          accessibilityLabel={t('지도 확대')}
        >
          <Ionicons name="add" size={18} color={THEME.ink} />
        </Pressable>
        <Pressable
          onPress={() => {
            flushPinchSnap();
            mapRef.current?.zoomOut();
          }}
          style={styles.zoomBtn}
          hitSlop={8}
          accessibilityLabel={t('지도 축소')}
        >
          <Ionicons name="remove" size={18} color={THEME.ink} />
        </Pressable>
        {/* 나침반: 가상 → GPS → 방향 → 가상 순환 */}
        <Pressable
          onPress={handleCompassCycle}
          style={[
            styles.zoomBtn,
            compassPhase === 'gps' && styles.zoomBtnActive,
            compassPhase === 'heading' && styles.zoomBtnHeading,
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t(
            compassPhase === 'sim'
              ? '가상 모드, 눌러서 GPS로 전환'
              : compassPhase === 'gps'
                ? 'GPS 모드, 눌러서 방향 회전'
                : '방향 회전 중, 눌러서 가상 모드로 복귀'
          )}
          accessibilityState={{ selected: compassPhase !== 'sim' }}
        >
          <Ionicons
            name="compass-outline"
            size={24}
            color={compassPhase === 'sim' ? THEME.primary : '#FFFFFF'}
          />
          <Text
            style={[
              styles.compassLabel,
              compassPhase !== 'sim' && styles.compassLabelActive,
            ]}
          >
            {t(
              compassPhase === 'sim'
                ? '가상'
                : compassPhase === 'gps'
                  ? 'GPS'
                  : '방향'
            )}
          </Text>
        </Pressable>
        <Pressable
          onPress={handleCenterOnUser}
          style={({ pressed }) => [
            styles.zoomBtn,
            followUser && styles.zoomBtnActive,
            pressed && styles.zoomBtnPressed,
          ]}
          accessibilityRole="button"
          hitSlop={10}
          accessibilityLabel={t('내 위치로 이동하고 따라가기')}
          accessibilityState={{ selected: followUser }}
        >
          <DocentIcon
            name="here"
            size={24}
            filled={followUser}
            color={followUser ? THEME.onPrimary : THEME.primary}
            accentColor={followUser ? THEME.accentSoft : THEME.accent}
          />
        </Pressable>
      </View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 270,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.cardWarm,
  },
  containerFull: {
    flex: 1,
    height: '100%',
    borderRadius: 0,
    borderWidth: 0,
  },
  zoomControls: {
    position: 'absolute',
    right: 12,
    gap: 8,
    zIndex: 1000,
  },
  zoomBtn: {
    width: 50,
    height: 50,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
  zoomBtnPressed: { opacity: 0.82, transform: [{ scale: 0.96 }] },
  zoomBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  zoomBtnHeading: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  compassLabel: {
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '800',
    color: THEME.primary,
  },
  compassLabelActive: { color: '#FFFFFF' },
  legendBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    zIndex: 1000,
    backgroundColor: 'rgba(31, 36, 33, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  legendText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '600',
  },
});
