export type DocentPersona = 'story' | 'kids' | 'architecture' | 'travelogue';

/** DB에 저장되는 콘텐츠 번역 언어(한국어 원문 제외). UI 언어 코드와 동일하다. */
export type ContentLanguage = 'en' | 'ja' | 'zh' | 'fr';

export interface SpotTranslation {
  name?: string;
  address?: string;
  designation?: string;
  era?: string;
  summary?: string;
  approachCue?: string;
  imageCaption?: string;
  aliases?: string[];
  checklist?: string[];
  faqs?: { question: string; answer: string }[];
  scriptTitles?: Partial<Record<DocentPersona, string>>;
  /** 해설 대본 본문 번역(표시용). 음성 생성은 한국어 원문 body를 쓴다. */
  scriptBodies?: Partial<Record<DocentPersona, string>>;
  walkingTitle?: string;
  walkingBodies?: Partial<Record<DocentPersona, string>>;
}

export interface CourseTranslation {
  title?: string;
  address?: string;
  subtitle?: string;
  region?: string;
  regionCategory?: string;
  theme?: string;
  difficulty?: string;
  referenceBook?: string;
  trailheadName?: string;
  stampLabel?: string;
}

export type SpotTranslations = Partial<Record<ContentLanguage, SpotTranslation>>;
export type CourseTranslations = Partial<Record<ContentLanguage, CourseTranslation>>;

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

export type AudioUrlKey =
  | DocentPersona
  | 'walk'
  | `walk_${DocentPersona}`
  | `${DocentPersona}_${ContentLanguage}`
  | `walk_${DocentPersona}_${ContentLanguage}`;

export interface HeritageRoutePoint {
  id: string;
  label: string;
  note?: string;
  translations?: Partial<Record<ContentLanguage, { label?: string; note?: string }>>;
  coords: Coordinates;
  insertAfterSpotOrder?: number | null;
}

export interface HeritagePoint {
  id: string;
  order: number;
  name: string;
  address?: string;
  hanja: string;
  designation: string;
  era: string;
  coords: Coordinates;
  triggerRadiusMeters: number;
  /**
   * 좌표 검증 상태(DB coord_status). 마이그레이션 전/미기록이면 undefined이며,
   * 그 경우 검증 완료로 표시하지 않는다.
   */
  coordStatus?: 'verified' | 'representative' | 'unverified';
  /** 좌표 출처(DB coord_source). 화면에 그대로 노출하지 않는다. */
  coordSource?: string;
  /** 좌표 검증일(DB coord_verified_at, ISO 문자열). */
  coordVerifiedAt?: string;
  walkMinutesFromPrev: number;
  summary: string;
  approachCue: string;
  imageUrl: string;
  pocketImageUrl?: string;
  searchImageUrl?: string;
  imageCaption: string;
  aliases: string[];
  scripts: Record<DocentPersona, DocentScript>;
  audioUrls?: Partial<Record<AudioUrlKey, string>>;
  walkingInterlude?: WalkingInterlude;
  checklist: ChecklistItem[];
  faqs: FaqItem[];
  nextId?: string;
  /** 언어별 표시 문구 번역(DB translations_json / intro_json.translations). */
  translations?: SpotTranslations;
  /** 설정 언어 해설 본문(표시 전용, localizePoint가 채운다). */
  displayScriptBodies?: Partial<Record<DocentPersona, string>>;
  displayWalkingBodies?: Partial<Record<DocentPersona, string>>;
}

export type CourseRegionCategory =
  | '전라'
  | '경상'
  | '서울·경기'
  | '충청'
  | '강원·제주'
  | '해외'
  | '기타';

export type CourseTheme =
  | '사찰·신앙'
  | '역사·유적'
  | '항구·바다'
  | '마을·골목'
  | '자연·산책'
  | '근대·도시'
  | '시장·먹거리'
  | '야경·전망';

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
  /** 대표(첫 번째) 테마. 표시·하위 호환용이며 전체 목록은 themes에 있다. */
  theme: CourseTheme;
  /**
   * 지정된 전체 테마(중복 지정 가능). DB courses.theme에는
   * 쉼표 구분 문자열(예: '사찰·신앙,자연·산책')로 저장한다.
   */
  themes?: CourseTheme[];
  difficulty: '가벼운 산책' | '보통 답사' | '심화 코스';
  coverImageUrl: string;
  /** 하위호환용 전체 소요시간. 새 표시는 walkingMinutes/totalMinutes를 쓴다. */
  totalWalkMinutes: number;
  /** 순수 도보 구간 합계(분). 미마이그레이션·옛 캐시면 undefined. */
  walkingMinutes?: number;
  /** 걷기+이동+해설+체류 전체 소요시간(분). */
  totalMinutes?: number;
  referenceBook: string;
  trailheadName: string;
  address?: string;
  trailheadCoords: Coordinates;
  isCustom?: boolean;
  stamp?: CourseStamp;
  /** 언어별 표시 문구 번역(DB courses.translations_json). */
  translations?: CourseTranslations;
  /**
   * 반값여행 대상 지역(한국어 지역명). 한국어 원본 제목·지역으로
   * normalizeBundle이 판정해 넣는다. 외국어 표시 번들은 title/region이
   * 번역돼 한국어 지역명이 사라지므로, 반값 판정은 이 값을 쓴다.
   */
  supportRegion?: string;
}

export interface HeritageCourseBundle {
  course: CourseInfo;
  intro: HeritagePoint;
  stops: HeritagePoint[];
  routePoints?: HeritageRoutePoint[];
}
