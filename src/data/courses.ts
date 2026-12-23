import {
  CourseRegionCategory,
  CourseTheme,
  DocentPersona,
  DocentScript,
  HeritageCourseBundle,
  HeritagePoint,
} from '@/types/heritage';
import { supportRegionName } from '@/data/supportRegions';

export const REGION_FILTERS: ('전체' | CourseRegionCategory)[] = [
  '전체',
  '전라',
  '경상',
  '서울·경기',
  '충청',
  '강원·제주',
  '해외',
  '기타',
];

// 코스찾기 구분은 지역(국내)·테마·해외 세 가지다.
// '해외'는 지역 목록 안에 섞지 않고 별도 구분으로 빼고,
// 지역 목록은 국내 권역만 보여준다.
export const DOMESTIC_REGION_FILTERS: ('전체' | CourseRegionCategory)[] =
  REGION_FILTERS.filter((region) => region !== '해외');

export type OverseasPlace =
  | '프랑스·파리'
  | '일본·오사카'
  | '일본·교토'
  | '태국·방콕'
  | '베트남·푸꾸옥';

export const OVERSEAS_FILTERS: ('해외 전체' | OverseasPlace)[] = [
  '해외 전체',
  '프랑스·파리',
  '일본·오사카',
  '일본·교토',
  '태국·방콕',
  '베트남·푸꾸옥',
];

// 코스검색 해외 메뉴의 선택값. '일본 전체'는 오사카+교토를 함께 보는
// 나라 단위 선택이라 홈 해외 타일 목록(OVERSEAS_FILTERS)에는 넣지 않는다.
export type OverseasFilter =
  | '해외 전체'
  | '일본 전체'
  | '프랑스 전체'
  | '태국 전체'
  | '베트남 전체'
  | OverseasPlace;

const OVERSEAS_PLACE_KEYWORDS: [OverseasPlace, string[]][] = [
  ['프랑스·파리', ['프랑스', '파리', '루브르', 'france', 'paris', 'louvre']],
  ['일본·오사카', ['오사카', 'osaka']],
  ['일본·교토', ['교토', 'kyoto']],
  ['태국·방콕', ['태국', '방콕', '아유타야', '빠툼타니', 'thailand', 'bangkok', 'ayutthaya']],
  ['베트남·푸꾸옥', ['베트남', '푸꾸옥', 'vietnam', 'phu quoc', 'phuquoc']],
];

/** 해외 구분 판정. 새 해외 도시가 생기면 위 키워드 표에 한 줄 추가한다. */
export function matchesOverseasPlace(
  course: { id?: string; title?: string; region?: string; regionCategory?: string },
  place: OverseasFilter
): boolean {
  if (
    normalizeRegionCategory(course.regionCategory, course.region, course.title) !==
    '해외'
  ) {
    return false;
  }
  if (place === '해외 전체') return true;
  if (place === '일본 전체') {
    return (
      matchesOverseasPlace(course, '일본·오사카') ||
      matchesOverseasPlace(course, '일본·교토')
    );
  }
  // 도시가 하나인 나라는 나라 전체 선택이 그 도시와 같다.
  if (place === '프랑스 전체') return matchesOverseasPlace(course, '프랑스·파리');
  if (place === '태국 전체') return matchesOverseasPlace(course, '태국·방콕');
  if (place === '베트남 전체') return matchesOverseasPlace(course, '베트남·푸꾸옥');
  const haystack = `${course.id ?? ''} ${course.title ?? ''} ${course.region ?? ''}`.toLowerCase();
  const keywords =
    OVERSEAS_PLACE_KEYWORDS.find(([name]) => name === place)?.[1] ?? [];
  return keywords.some((keyword) => haystack.includes(keyword));
}

// 코스검색 장소 메뉴의 한국 세분화. 권역은 코스 많은 순으로 두고,
// 주요 도시는 한국 펼침 맨 위에 따로 보여준다(코스가 늘면 여기에 추가).
export const KOREA_REGION_FILTERS: CourseRegionCategory[] = [
  '경상',
  '전라',
  '강원·제주',
  '충청',
  '서울·경기',
  '기타',
];

export const MAJOR_KOREA_CITIES: string[] = ['부산', '서울'];

// DB region 값의 첫 토큰이 도(道) 이름이면 두 번째 토큰이 도시다.
// 예: '경남 합천군' → 합천, '전남 순천시' → 순천.
const KOREA_PROVINCE_TOKENS = new Set([
  '경남', '경북', '전남', '전북', '충남', '충북', '강원', '경기', '제주',
]);

/**
 * 한국 코스의 도시 판정. DB region 값 기준이다.
 * '부산 동래구'·'부산 해운대·달맞이' → 부산, '서울 종로구' → 서울,
 * '경남 합천군' → 합천, '안동' → 안동. 해외 코스면 null.
 * 외국어 표시 번들은 region이 번역되므로, 판정은 한국어 원본이
 * 남아 있는 regionCategory·제목과 함께 본다.
 */
export function koreaCityOf(course: {
  title?: string;
  region?: string;
  regionCategory?: string;
}): string | null {
  if (
    normalizeRegionCategory(course.regionCategory, course.region, course.title) ===
    '해외'
  ) {
    return null;
  }
  const tokens = (course.region ?? '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const cityToken = KOREA_PROVINCE_TOKENS.has(tokens[0])
    ? tokens[1]
    : tokens[0];
  if (!cityToken) return null;
  // '합천군'·'통영시' 같은 행정 접미사를 떼어 도시명으로 맞춘다.
  return cityToken.replace(/(시|군)$/, '');
}

export const THEME_FILTERS: ('전체' | CourseTheme)[] = [
  '전체',
  '사찰·신앙',
  '역사·유적',
  '항구·바다',
  '마을·골목',
  '자연·산책',
  '근대·도시',
  '시장·먹거리',
  '야경·전망',
];

/**
 * 옛 테마·자유 형식 테마 → 새 테마 매핑.
 * DB 코스 theme에는 '산사·불교' 같은 옛 분류와 '마을·시장' 같은
 * 자유 형식 값이 섞여 있어, 표시·필터 전에 새 분류로 맞춘다.
 */
const LEGACY_THEME_MAP: Record<string, CourseTheme> = {
  // 옛 분류
  '산사·불교': '사찰·신앙',
  '고궁·왕실': '역사·유적',
  '서원·유교': '역사·유적',
  '성곽·마을': '마을·골목',
  // 기존 코스의 자유 형식 값
  '사찰·문화유산': '사찰·신앙',
  '사찰·숲길·문화유산': '사찰·신앙',
  '역사·문화유산': '역사·유적',
  '역사·성곽·강변 산책': '역사·유적',
  '읍성·온천': '역사·유적',
  '바다·마을': '항구·바다',
  '바다·노을·마을': '항구·바다',
  '역사·항구·벽화마을': '마을·골목',
  '역사·마을·바다': '마을·골목',
  '근대·항구': '근대·도시',
  '마을·시장': '시장·먹거리',
  '운하·야경·해변': '야경·전망',
};

const THEME_KEYWORDS: [CourseTheme, string[]][] = [
  ['사찰·신앙', ['사찰', '산사', '불교', '신앙', '암자', '성당', '교회']],
  ['야경·전망', ['야경', '노을', '전망', '일몰', '일출']],
  ['시장·먹거리', ['시장', '먹거리', '맛집', '음식']],
  ['근대·도시', ['근대', '도시', '개항', '산업']],
  ['항구·바다', ['항구', '바다', '해변', '해안', '포구', '해수욕장']],
  ['마을·골목', ['마을', '골목', '벽화']],
  [
    '역사·유적',
    ['역사', '유적', '고궁', '왕실', '서원', '유교', '성곽', '읍성', '산성', '문화유산', '고분', '왕릉'],
  ],
  ['자연·산책', ['자연', '산책', '숲길', '계곡', '강변', '공원', '온천']],
];

/**
 * 단일 테마 값 정규화. 새 분류면 그대로, 옛/자유 형식이면 매핑표,
 * 그다음 테마 문자열에서 가장 먼저 나오는 키워드, 마지막으로 제목 키워드 순.
 */
function normalizeSingleTheme(
  rawTheme: string,
  title?: string
): CourseTheme | null {
  const theme = rawTheme.trim();
  if ((THEME_FILTERS as string[]).includes(theme)) return theme as CourseTheme;
  if (LEGACY_THEME_MAP[theme]) return LEGACY_THEME_MAP[theme];
  for (const haystack of [theme, title ?? '']) {
    if (!haystack) continue;
    let best: { theme: CourseTheme; index: number } | null = null;
    for (const [canonical, keywords] of THEME_KEYWORDS) {
      for (const keyword of keywords) {
        const index = haystack.indexOf(keyword);
        if (index >= 0 && (!best || index < best.index)) {
          best = { theme: canonical, index };
        }
      }
    }
    if (best) return best.theme;
  }
  return null;
}

/**
 * 테마 목록 정규화. 코스는 테마를 여러 개 지정할 수 있고,
 * DB courses.theme에는 쉼표 구분 문자열로 저장한다
 * (예: '사찰·신앙,자연·산책'). '/'·'|'·' + ' 구분도 받아들인다.
 * 테마명 안의 '·'는 구분자가 아니므로 나누지 않는다.
 * 옛 단일 값('마을·시장' 등)은 기존 매핑으로 한 개가 된다.
 */
export function normalizeCourseThemes(
  rawTheme: string | string[] | undefined,
  title?: string
): CourseTheme[] {
  const parts = (Array.isArray(rawTheme) ? rawTheme : [rawTheme ?? ''])
    .flatMap((value) => String(value).split(/\s*[,/|]\s*|\s+\+\s+/))
    .map((part) => part.trim())
    .filter(Boolean);
  const themes: CourseTheme[] = [];
  for (const part of parts) {
    // 복수 지정에서는 제목 키워드로 각 항목을 추정하지 않는다.
    const normalized = normalizeSingleTheme(
      part,
      parts.length === 1 ? title : undefined
    );
    if (normalized && !themes.includes(normalized)) themes.push(normalized);
  }
  if (themes.length > 0) return themes;
  return [normalizeSingleTheme('', title) ?? '역사·유적'];
}

/** 대표(첫 번째) 테마 정규화. 표시·하위 호환용. */
export function normalizeCourseTheme(
  rawTheme: string | string[] | undefined,
  title?: string
): CourseTheme {
  return normalizeCourseThemes(rawTheme, title)[0];
}

/** 코스에 지정된 전체 테마 목록. themes가 없으면 theme 문자열에서 읽는다. */
export function getCourseThemes(course: {
  theme?: string;
  themes?: string[];
  title?: string;
}): CourseTheme[] {
  if (course.themes && course.themes.length > 0) {
    return normalizeCourseThemes(course.themes, course.title);
  }
  return normalizeCourseThemes(course.theme, course.title);
}

const REGION_ALIASES: [CourseRegionCategory, string[]][] = [
  [
    '해외',
    [
      '해외', '푸꾸옥', '베트남', 'phu quoc', 'phuquoc', 'vietnam',
      '일본', '도쿄', '교토', '오사카', '대만', '타이베이',
      '중국', '베이징', '상하이', '태국', '방콕', '아유타야', '빠툼타니',
      '프랑스', '파리', '루브르', 'france', 'paris', 'japan', 'osaka',
      'thailand', 'bangkok', 'ayutthaya',
    ],
  ],
  [
    '경상',
    [
      '경상', '부산', '경주', '대구', '울산', '경북', '경남', '신라',
      '안동', '포항', '진주', '통영', '합천', '영주', '김해', '밀양',
    ],
  ],
  ['서울·경기', ['서울', '경기', '인천', '수원', '강화', '파주', '남양주', '성남']],
  [
    '전라',
    ['전라', '호남', '광주', '전남', '전북', '순천', '전주', '해남', '담양', '보성', '승주', '익산'],
  ],
  ['충청', ['충청', '대전', '세종', '충남', '충북', '공주', '부여', '청주', '보은']],
  ['강원·제주', ['강원', '제주', '강릉', '속초', '춘천', '원주']],
];

/**
 * 지역 분류 정규화.
 * regionCategory에는 '부산·경상'·'경주·신라'·'호남' 같은 비표준 값이나
 * '기타'가 들어 있어, 표준 분류가 아니면 region·제목의 지명으로 추정한다.
 * 푸꾸옥 등 해외 코스는 '해외'로 잡힌다.
 */
export function normalizeRegionCategory(
  rawCategory: string | undefined,
  rawRegion?: string,
  title?: string
): CourseRegionCategory {
  const category = (rawCategory ?? '').trim();
  if (
    category !== '기타' &&
    (REGION_FILTERS as string[]).includes(category)
  ) {
    return category as CourseRegionCategory;
  }
  const haystack =
    `${category} ${rawRegion ?? ''} ${title ?? ''}`.toLowerCase();
  for (const [canonical, aliases] of REGION_ALIASES) {
    if (aliases.some((alias) => haystack.includes(alias))) return canonical;
  }
  return '기타';
}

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
    course: {
      ...bundle.course,
      // 옛 테마·비표준 지역 분류를 새 분류로 맞춰 표시·필터가 어긋나지 않게 한다.
      // theme은 대표(첫) 테마, themes는 중복 지정된 전체 목록이다.
      ...(() => {
        const themes = getCourseThemes(bundle.course ?? {});
        return { theme: themes[0], themes };
      })(),
      regionCategory: normalizeRegionCategory(
        bundle.course?.regionCategory,
        bundle.course?.region,
        bundle.course?.title
      ),
      // 반값 지역은 한국어 원본인 이 시점에 판정해 고정한다. 외국어
      // 표시 번들은 제목·지역이 번역돼 한국어 지역명이 사라진다.
      supportRegion:
        bundle.course?.supportRegion ||
        supportRegionName({
          id: bundle.course?.id ?? '',
          title: bundle.course?.title ?? '',
          region: bundle.course?.region ?? '',
        }) ||
        undefined,
    },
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
