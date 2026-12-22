import { Coordinates, HeritagePoint, HeritageRoutePoint } from '@/types/heritage';

export interface CourseMapMarker {
  id: string;
  title: string;
  coords: Coordinates;
  radiusMeters?: number;
  /**
   * 낙관 도장 안에 넣을 대표 이미지 URL (스탬프 이미지 → 코스 커버 순).
   * 없거나 로딩에 실패하면 지붕선+발자국 모티프 그래픽으로 폴백한다.
   */
  imageUrl?: string;
}

/**
 * 줌 레벨에 따른 스탬프 마커 크기(px).
 * 기본 줌 16 크기는 그대로 두고, 확대할 때마다 두 배씩 커져
 * 줌 18 이상에서 기존 최대 크기의 두 배에 도달한다.
 * - 코스 마커(원형): 기본 58px → 줌 17에서 116px → 줌 18 이상 232px
 * - 스팟 마커(사각 도장): 기본 48px → 줌 17에서 96px → 줌 18 이상 192px
 * 기본 줌보다 축소해도 기본 크기 아래로는 줄지 않는다.
 * 정수 줌 단계로만 크기가 바뀌므로, 호출 쪽은 줌을 14~18로 눌러
 * 상태로 들고 있으면 크기가 실제로 변할 때만 마커를 다시 그리게 된다.
 */
export const SEAL_COURSE_MAX_SIZE = 232;
export const SEAL_SPOT_MAX_SIZE = 192;

export function clampSealZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 16;
  return Math.min(18, Math.max(14, Math.round(zoom)));
}

export function sealMarkerSizesForZoom(zoom: number): {
  course: number;
  spot: number;
} {
  const stepsAboveDefault = Math.max(0, clampSealZoom(zoom) - 16);
  const scale = 2 ** stepsAboveDefault;
  return {
    course: Math.min(SEAL_COURSE_MAX_SIZE, 58 * scale),
    spot: Math.min(SEAL_SPOT_MAX_SIZE, 48 * scale),
  };
}

export interface HeritageMapProps {
  items: HeritagePoint[];
  routePoints?: HeritageRoutePoint[];
  trailheadCoords: Coordinates;
  currentCoords: Coordinates;
  activeId?: string;
  stamps: Record<string, string>;
  notifyRadiusMeters: number;
  isSimMode: boolean;
  fullScreen?: boolean;
  userHeading?: number | null;
  showUserLocation?: boolean;
  /**
   * GPS 모드에서 실제 위치를 받은 상태. true가 되는 순간 내 위치를 지도
   * 중앙으로 가져오고 이후 이동을 따라간다. 사용자가 지도를 드래그하면
   * 따라가기가 멈추고, 내 위치 버튼을 누르면 다시 시작된다.
   * 가상 모드/위치 미수신 상태에서는 false로 넘겨 기존 동작을 유지한다.
   */
  followUserLocation?: boolean;
  showMapControls?: boolean;
  /** 지도 컨트롤(줌·내 위치) 상단 오프셋. 전체화면 지도에서 플로팅 UI 아래로 내릴 때 사용 */
  controlsTopInset?: number;
  fitAllMarkers?: boolean;
  courseMarkers?: CourseMapMarker[];
  /** 도장을 눌러 코스명을 표시 중인 코스. 도장이 딥그린으로 강조된다. */
  activeCourseMarkerId?: string | null;
  onSelectCourseMarker?: (courseId: string) => void;
  onSelectHeritage: (heritage: HeritagePoint) => void;
  onSimMoveToCoords?: (coords: Coordinates) => void;
  /** 나침반 순환(가상→GPS→방향→가상)에서 위치 모드 전환 요청 */
  onRequestLocationMode?: (mode: 'sim' | 'gps') => void;
}

/** 두 좌표 사이 직선거리(m). */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * 출발 표시 좌표. 출발지가 1번 스팟에서 150m 넘게 떨어져 있으면
 * (둥근 대표 좌표 등 데이터 오차) 출발 표시와 동선 시작을 1번 스팟에
 * 붙인다. 가까운 실제 입구·매표소는 그대로 출발지로 쓴다.
 */
export function courseStartCoords(
  trailheadCoords: Coordinates,
  items: HeritagePoint[]
): Coordinates {
  const first = items[0];
  if (!first) return trailheadCoords;
  return distanceMeters(trailheadCoords, first.coords) > 150
    ? first.coords
    : trailheadCoords;
}

/**
 * 겹치는 스팟 마커의 화면 오프셋(px). 실제 좌표는 바꾸지 않고,
 * 현재 줌에서 마커 지름보다 가깝게 붙은 스팟들만 무리 중심에서
 * 바깥쪽으로 살짝 벌려 번호가 서로 가려지지 않게 한다.
 * 확대하면 거리 기준이 줄어 오프셋이 자연히 사라진다.
 */
export function spotMarkerOffsets(
  items: HeritagePoint[],
  zoom: number,
  markerSizePx: number
): Map<string, { x: number; y: number }> {
  const offsets = new Map<string, { x: number; y: number }>();
  if (items.length < 2) return offsets;
  const latRad = (items[0].coords.latitude * Math.PI) / 180;
  const metersPerPixel =
    (156543.03392 * Math.cos(latRad)) / 2 ** clampSealZoom(zoom);
  const threshold = markerSizePx * metersPerPixel * 0.92;
  // union-find로 가까운 스팟끼리 무리를 만든다.
  const parent = items.map((_, i) => i);
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (distanceMeters(items[i].coords, items[j].coords) < threshold) {
        parent[find(i)] = find(j);
      }
    }
  }
  const clusters = new Map<number, number[]>();
  items.forEach((_, i) => {
    const root = find(i);
    clusters.set(root, [...(clusters.get(root) ?? []), i]);
  });
  for (const members of clusters.values()) {
    if (members.length < 2) continue;
    const centerLat =
      members.reduce((sum, i) => sum + items[i].coords.latitude, 0) / members.length;
    const centerLng =
      members.reduce((sum, i) => sum + items[i].coords.longitude, 0) / members.length;
    const magnitude = markerSizePx * (members.length > 2 ? 0.62 : 0.52);
    members.forEach((itemIndex, memberIndex) => {
      const item = items[itemIndex];
      // 무리 중심에서 이 스팟 방향(화면 좌표: 동쪽 +x, 북쪽 -y).
      let dx = (item.coords.longitude - centerLng) * 111320 * Math.cos(latRad);
      let dy = -(item.coords.latitude - centerLat) * 110540;
      const length = Math.hypot(dx, dy);
      if (length < 1) {
        // 좌표가 사실상 같은 스팟은 원형으로 고르게 벌린다.
        const angle = (memberIndex / members.length) * Math.PI * 2 - Math.PI / 2;
        dx = Math.cos(angle);
        dy = Math.sin(angle);
      } else {
        dx /= length;
        dy /= length;
      }
      offsets.set(item.id, {
        x: Math.round(dx * magnitude),
        y: Math.round(dy * magnitude),
      });
    });
  }
  return offsets;
}
