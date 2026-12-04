import {
  CourseRegionCategory,
  CourseTheme,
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
