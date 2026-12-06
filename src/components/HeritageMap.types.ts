import { Coordinates, HeritagePoint } from '@/types/heritage';

export interface HeritageMapProps {
  items: HeritagePoint[];
  trailheadCoords: Coordinates;
  currentCoords: Coordinates;
  activeId?: string;
  stamps: Record<string, string>;
  notifyRadiusMeters: number;
  isSimMode: boolean;
  fullScreen?: boolean;
  userHeading?: number | null;
  onSelectHeritage: (heritage: HeritagePoint) => void;
  onSimMoveToCoords?: (coords: Coordinates) => void;
}
