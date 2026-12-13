export type DocentPersona = 'story' | 'kids' | 'architecture' | 'travelogue';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DocentScript {
  title: string;
  durationLabel: string;
  body: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
}

export interface FaqItem {
  keywords: string[];
  question: string;
  answer: string;
}

export interface WalkingInterlude {
  title: string;
  durationLabel: string;
  body: string;
  /** 페르소나별 이동 멘트. 최상위 title/body는 이야기형 미러(하위호환). */
  personas?: Partial<Record<DocentPersona, { title: string; body: string }>>;
}

export type AudioUrlKey = DocentPersona | 'walk' | `walk_${DocentPersona}`;

export interface HeritageRoutePoint {
  id: string;
  label: string;
  note?: string;
  coords: Coordinates;
  insertAfterSpotOrder?: number | null;
}

export interface HeritagePoint {
  id: string;
  order: number;
  name: string;
  hanja: string;
  designation: string;
  era: string;
  coords: Coordinates;
  triggerRadiusMeters: number;
  walkMinutesFromPrev: number;
  summary: string;
  approachCue: string;
  imageUrl: string;
  imageCaption: string;
  aliases: string[];
  scripts: Record<DocentPersona, DocentScript>;
  audioUrls?: Partial<Record<AudioUrlKey, string>>;
  walkingInterlude?: WalkingInterlude;
  checklist: ChecklistItem[];
  faqs: FaqItem[];
  nextId?: string;
}

export type CourseRegionCategory =
  | '전라'
  | '경상'
  | '서울·경기'
  | '충청'
  | '강원·제주'
  | '기타';

export type CourseTheme =
  | '산사·불교'
  | '고궁·왕실'
  | '서원·유교'
  | '성곽·마을';

export interface CourseStamp {
  label: string;
  icon: string;
  color: string;
  /** Optional course-specific stamp artwork URL. */
  imageUrl?: string;
}

export interface CourseInfo {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  regionCategory: CourseRegionCategory;
  theme: CourseTheme;
  difficulty: '가벼운 산책' | '보통 답사' | '심화 코스';
  coverImageUrl: string;
  totalWalkMinutes: number;
  referenceBook: string;
  trailheadName: string;
  trailheadCoords: Coordinates;
  isCustom?: boolean;
  stamp?: CourseStamp;
}

export interface HeritageCourseBundle {
  course: CourseInfo;
  intro: HeritagePoint;
  stops: HeritagePoint[];
  routePoints?: HeritageRoutePoint[];
}
