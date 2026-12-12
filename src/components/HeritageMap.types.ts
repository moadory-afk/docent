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
}
