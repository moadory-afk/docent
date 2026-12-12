import {
  CourseRegionCategory,
  CourseTheme,
  DocentPersona,
  DocentScript,
  HeritageCourseBundle,
  HeritagePoint,
} from '@/types/heritage';

export const REGION_FILTERS: ('전체' | CourseRegionCategory)[] = [
  '전체',
  '전라',
  '경상',
  '서울·경기',
  '충청',
  '강원·제주',
  '기타',
];

export const THEME_FILTERS: ('전체' | CourseTheme)[] = [
  '전체',
  '산사·불교',
  '고궁·왕실',
  '서원·유교',
  '성곽·마을',
];

export const BUILTIN_COURSES: HeritageCourseBundle[] = [];

export const PERSONA_ORDER: DocentPersona[] = [
  'story',
  'kids',
  'architecture',
  'travelogue',
];

/** 해당 스팟에 실제 해설 본문이 있는지 (DB scripts_json에 키가 없거나 비어 있으면 없음). */
export function hasPersonaScript(
  point: HeritagePoint,
  persona: DocentPersona
): boolean {
  return Boolean(point.scripts?.[persona]?.body?.trim());
}

/**
 * 코스에서 실제로 들을 수 있는 해설 종류.
 * 인트로·스팟 중 한 곳이라도 해당 종류의 해설 본문이 DB에 있어야 사용 가능으로 본다.
 */
export function getAvailablePersonas(
  bundle: HeritageCourseBundle
): DocentPersona[] {
  const points = [bundle.intro, ...bundle.stops];
  return PERSONA_ORDER.filter((persona) =>
    points.some((point) => hasPersonaScript(point, persona))
  );
}

/**
 * 스팟 해설 조회. 해당 종류가 이 스팟에만 없으면 이야기형 등
 * 있는 해설로 폴백해 화면이 깨지지 않게 한다.
 */
export function getPersonaScript(
  point: HeritagePoint,
  persona: DocentPersona
): DocentScript {
  if (hasPersonaScript(point, persona)) return point.scripts[persona];
  for (const fallback of PERSONA_ORDER) {
    if (hasPersonaScript(point, fallback)) return point.scripts[fallback];
  }
  return { title: '해설 준비 중', durationLabel: '', body: '이 장소의 해설은 아직 준비 중입니다.' };
}

export function findHeritageInBundle(
  bundle: HeritageCourseBundle,
  id: string
): HeritagePoint | undefined {
  if (bundle.intro.id === id) {
    return bundle.intro;
  }
  return bundle.stops.find((item) => item.id === id);
}

export function findHeritageAcrossCourses(
  id: string,
  courses: HeritageCourseBundle[]
): { bundle: HeritageCourseBundle; heritage: HeritagePoint } | undefined {
  for (const bundle of courses) {
    const found = findHeritageInBundle(bundle, id);
    if (found) {
      return { bundle, heritage: found };
    }
  }
  return undefined;
}

export function searchStopsWithAlias(
  query: string,
  stops: HeritagePoint[]
): {
  matches: HeritagePoint[];
  aliasHint: string | null;
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { matches: stops, aliasHint: null };
  }

  let aliasHint: string | null = null;
  if (q.includes('승주') && (q.includes('문') || q === '승주문')) {
    aliasHint =
      '참고: 선암사가 있는 행정구역이 "승주읍"이라 "승주문"으로 불리기도 하지만, 실제 문화유산은 진입로의 "승선교"와 사찰 정문 "일주문(조계문)"입니다.';
  }

  const matches = stops.filter((item) => {
    const haystack = [
      item.name,
      item.hanja,
      item.designation,
      item.summary,
      ...item.aliases,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  return { matches, aliasHint };
}
