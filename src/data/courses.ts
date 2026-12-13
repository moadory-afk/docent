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

/**
 * DB/캐시에서 온 번들 정규화. TTS 스튜디오가 저장한 intro_json은
 * id/name/scripts만 있는 경우가 있어 coords·checklist 등이 undefined다.
 * 그대로 렌더하면 첫 스팟에서 이전 페이지(intro) 거리 계산 시
 * 예외가 나 앱 전체가 흰 화면이 된다. 모든 출처(원격·캐시·커스텀)에
 * 적용해 HeritagePoint 형태를 보장한다.
 */
export function normalizeBundle(
  bundle: HeritageCourseBundle
): HeritageCourseBundle {
  const fallbackCoords =
    bundle.course?.trailheadCoords ?? bundle.stops?.[0]?.coords ?? {
      latitude: 35.1886,
      longitude: 129.2226,
    };
  const normalizePoint = (
    point: Partial<HeritagePoint> | undefined,
    fallbackId: string,
    fallbackName: string
  ): HeritagePoint => ({
    id: point?.id ?? fallbackId,
    order: point?.order ?? 0,
    name: point?.name ?? fallbackName,
    address: point?.address ?? '',
    hanja: point?.hanja ?? '',
    designation: point?.designation ?? '',
    era: point?.era ?? '',
    coords:
      point?.coords &&
      Number.isFinite(point.coords.latitude) &&
      Number.isFinite(point.coords.longitude)
        ? point.coords
        : fallbackCoords,
    triggerRadiusMeters: point?.triggerRadiusMeters ?? 40,
    walkMinutesFromPrev: point?.walkMinutesFromPrev ?? 0,
    summary: point?.summary ?? '',
    approachCue: point?.approachCue ?? '',
    imageUrl: point?.imageUrl ?? bundle.course?.coverImageUrl ?? '',
    imageCaption: point?.imageCaption ?? '',
    aliases: Array.isArray(point?.aliases) ? point.aliases : [],
    scripts: (point?.scripts ?? {}) as HeritagePoint['scripts'],
    audioUrls: point?.audioUrls,
    walkingInterlude: point?.walkingInterlude,
    checklist: Array.isArray(point?.checklist) ? point.checklist : [],
    faqs: Array.isArray(point?.faqs) ? point.faqs : [],
    nextId: point?.nextId,
    translations: point?.translations,
  });
  return {
    ...bundle,
    intro: normalizePoint(
      bundle.intro,
      `${bundle.course?.id ?? 'course'}-intro`,
      bundle.course?.trailheadName || '답사 출발점'
    ),
    stops: (bundle.stops ?? []).map((stop, index) =>
      normalizePoint(stop, `stop-${index + 1}`, `스팟 ${index + 1}`)
    ),
  };
}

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

/**
 * 페르소나별 이동 멘트 조회. 해당 페르소나 멘트가 없으면 이야기형(최상위)으로 폴백한다.
 */
export function getPersonaWalk(
  point: HeritagePoint,
  persona: DocentPersona
): { title: string; body: string } | undefined {
  const walk = point.walkingInterlude;
  if (!walk) return undefined;
  const personaWalk = walk.personas?.[persona];
  if (personaWalk?.body?.trim()) return personaWalk;
  if (walk.body?.trim()) return { title: walk.title, body: walk.body };
  return personaWalk;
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
