import { Coordinates, HeritagePoint, HeritageRoutePoint } from '@/types/heritage';

export interface CourseMapMarker {
  id: string;
  title: string;
  coords: Coordinates;
  radiusMeters?: number;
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
  showMapControls?: boolean;
  fitAllMarkers?: boolean;
  courseMarkers?: CourseMapMarker[];
  onSelectCourseMarker?: (courseId: string) => void;
  onSelectHeritage: (heritage: HeritagePoint) => void;
  onSimMoveToCoords?: (coords: Coordinates) => void;
}
