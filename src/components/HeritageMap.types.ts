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
