import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import SupportBadge from '@/components/SupportBadge';
import { StaggerCard } from '@/components/BouncyMotion';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState, PageTitle } from '@/components/ui';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import {
  getCourseThemes,
  KOREA_REGION_FILTERS,
  koreaCityOf,
  MAJOR_KOREA_CITIES,
  matchesOverseasPlace,
  normalizeCourseTheme,
  normalizeRegionCategory,
  OVERSEAS_FILTERS,
  THEME_FILTERS,
  type OverseasFilter,
  type OverseasPlace,
} from '@/data/courses';
import { useT } from '@/i18n';
import { courseDurationLabel } from '@/utils/courseDuration';
import { isSupportCourse, supportPeriodFor, supportProgramFor, supportRegionName } from '@/data/supportRegions';
import type {
  CourseInfo,
  CourseRegionCategory,
  CourseTheme,
} from '@/types/heritage';

type CourseStatusFilter =
  | 'saved'
  | 'planned'
  | 'in_progress'
  | 'completed';
// 기존 '컨셉' 칩은 코스 데이터에 대응 필드가 없어 실제로 거르지 못했다.
// 실제 필드인 difficulty(걷는 강도)로 바꿔 목록을 거르게 연결한다.
type DifficultyFilter = '전체' | CourseInfo['difficulty'];

const DIFFICULTY_FILTERS: DifficultyFilter[] = [
  '전체',
  '가벼운 산책',
  '보통 답사',
  '심화 코스',
];

// 세부 메뉴가 있는 구분. 반값은 세부 메뉴가 아니라 켜고 끄는 토글이라 제외한다.
type FilterMenuKey = 'place' | 'theme' | 'difficulty';

// 장소 메뉴는 나라 기준이다(국내/해외 구분 없음). 나라 행은 펼침 전용이고,
// 한국은 지역, 다른 나라는 도시가 펼쳐진다. 도시가 여럿인 일본만
// '일본 전체'(나라 단위 선택) 행을 따로 둔다.
type OverseasCountry = '프랑스' | '일본' | '태국' | '베트남';
type PlaceCountry = '한국' | OverseasCountry;
const OVERSEAS_COUNTRIES: {
  country: OverseasCountry;
  cities: { label: string; value: OverseasPlace }[];
  allValue?: OverseasFilter;
  allLabel?: string;
}[] = [
  {
    country: '일본',
    allValue: '일본 전체',
    allLabel: '일본 전체',
    cities: [
      { label: '오사카', value: '일본·오사카' },
      { label: '교토', value: '일본·교토' },
    ],
  },
  {
    country: '프랑스',
    cities: [{ label: '파리', value: '프랑스·파리' }],
  },
  {
    country: '태국',
    cities: [{ label: '방콕', value: '태국·방콕' }],
  },
  {
    country: '베트남',
    cities: [{ label: '푸꾸옥', value: '베트남·푸꾸옥' }],
  },
];

/** 현재 해외 선택값이 속한 나라. 메뉴를 열 때 그 나라를 펼쳐 둔다. */
function overseasCountryOf(
  filter: OverseasFilter | null
): OverseasCountry | null {
  if (!filter || filter === '해외 전체') return null;
  return (
    OVERSEAS_COUNTRIES.find(
      (entry) =>
        entry.allValue === filter ||
        entry.cities.some((city) => city.value === filter)
    )?.country ?? null
  );
}

type SupportPeriod = 'all' | 'open' | 'nextMonth' | 'preparing';
const SUPPORT_PERIODS: { value: SupportPeriod; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'open', label: '신청중' },
  { value: 'nextMonth', label: '다음달 신청' },
  { value: 'preparing', label: '준비중' },
];

// '나의 코스' 필터는 담기(저장)된 코스만 대상으로 한다.
// 구분은 담긴 코스·예정·진행 중·완료만 두고, 아무것도 고르지 않은
// 상태(null)에서는 전체 코스를 보여준다.
const STATUS_FILTERS: { value: CourseStatusFilter; label: string }[] = [
  { value: 'planned', label: '예정' },
  { value: 'in_progress', label: '진행 중' },
  { value: 'completed', label: '완료' },
];

/**
 * 나의 코스 대상 판정: 담기(예정·완료로 저장)된 코스만.
 * 상태는 스탬프북과 같은 기준으로 완료 → 진행 중 → 예정 순으로 나누고,
 * 담기지 않은 코스는 null이라 나의 코스 필터에서 빠진다.
 */
function myCourseStatus(
  manual: string | undefined,
  stampedCount: number,
  totalStops: number
): 'planned' | 'in_progress' | 'completed' | null {
  if (manual !== 'planned' && manual !== 'completed') return null;
  if (manual === 'completed' || (totalStops > 0 && stampedCount >= totalStops)) {
    return 'completed';
  }
  return stampedCount > 0 ? 'in_progress' : 'planned';
}

/** 홈에서 넘어오는 지역 파라미터('부산·경상', '경주·신라' 등)도 표준 분류로 맞춘다. */
function normalizeRegionParam(
  param: string | undefined
): '전체' | CourseRegionCategory {
  if (!param || param === '전체') return '전체';
  return normalizeRegionCategory(param, param);
}

/** 홈에서 넘어오는 테마 파라미터(옛 테마 포함)도 새 분류로 맞춘다. */
function normalizeThemeParam(param: string | undefined): '전체' | CourseTheme {
  if (!param || param === '전체') return '전체';
  return normalizeCourseTheme(param);
}

function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') {
    return React.createElement('input', {
      type: 'date',
      value,
      className: 'nagildong-date-field',
      onClick: (e: any) => { try { e.currentTarget.showPicker(); } catch {} },
      onChange: (e: any) => onChange(e.target.value),
      style: {
        flex: 1, minWidth: 0, border: '1px solid #d8cfc0', borderRadius: 10,
        padding: '8px 10px', fontSize: 14, background: '#fff', color: '#2b2620',
      },
    });
  }
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder="2026-12-20"
      placeholderTextColor={THEME.inkMuted}
      style={styles.dateInput}
    />
  );
}

if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('nagildong-date-style')) {
  const styleEl = document.createElement('style');
  styleEl.id = 'nagildong-date-style';
  styleEl.textContent =
    '.nagildong-date-field::-webkit-calendar-picker-indicator{opacity:0;position:absolute;right:0;width:100%;height:100%;cursor:pointer}' +
    '.nagildong-date-field{position:relative;cursor:pointer}';
  document.head.appendChild(styleEl);
}

export default function ExploreCoursesScreen() {
  const t = useT();
  const {
    allCourses,
    activeBundle,
    selectCourse,
    stamps,
    coursePlans,
    toggleCoursePlanned,
  } = useDocent();

  const params = useLocalSearchParams<{
    region?: string;
    overseas?: string;
    theme?: string;
    status?: string;
    support?: string;
    period?: string;
  }>();

  const paramKey = `${params.region ?? ''}|${params.overseas ?? ''}|${params.theme ?? ''}|${params.status ?? ''}|${params.support ?? ''}|${params.period ?? ''}`;
  const [lastParamKey, setLastParamKey] = useState('');

  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter | null>(null);
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('전체');
  const [regionFilter, setRegionFilter] = useState<
    '전체' | CourseRegionCategory
  >('전체');
  const [themeFilter, setThemeFilter] = useState<'전체' | CourseTheme>('전체');
  // 해외는 지역과 별도 구분이다. null이면 해외 구분을 고르지 않은 상태.
  const [overseasFilter, setOverseasFilter] =
    useState<OverseasFilter | null>(null);
  // '한국 전체' 선택. 지역 전체+해외 없음은 모든 나라를 뜻하므로 따로 둔다.
  const [koreaOnly, setKoreaOnly] = useState(false);
  // 한국 도시 선택(부산·서울 등). 권역 선택과 겹치지 않게 하나만 둔다.
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const [supportOnly, setSupportOnly] = useState(false);
  const [supportPeriod, setSupportPeriod] = useState<SupportPeriod>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<React.ElementRef<typeof TextInput>>(null);

  // 검색 버튼으로 입력창을 열면 커서를 바로 옮기고, 모바일에서는 키보드가 뜨게 한다.
  useEffect(() => {
    if (!searchOpen) return;
    const timer = setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [searchOpen]);
  const [travelFrom, setTravelFrom] = useState('');
  const [travelTo, setTravelTo] = useState('');
  const [applyFrom, setApplyFrom] = useState('');
  const [applyTo, setApplyTo] = useState('');
  const [query, setQuery] = useState('');
  const [openFilter, setOpenFilter] = useState<FilterMenuKey | null>(null);
  // 닫힘 애니메이션 동안에도 메뉴 내용을 유지한다. openFilter는 목표 상태,
  // renderedFilter는 실제로 그려지는 메뉴다.
  const [renderedFilter, setRenderedFilter] =
    useState<FilterMenuKey | null>(null);
  const [menuClosing, setMenuClosing] = useState(false);
  const [menuAnim] = useState(() => new Animated.Value(0));
  // 장소 메뉴에서 펼쳐 둔 나라. 한 번에 하나만 펼친다.
  const [expandedCountry, setExpandedCountry] =
    useState<PlaceCountry | null>('한국');
  // 한국 권역 펼침. 나라·권역 통틀어 한 번에 하나만 펼친다.
  const [expandedKoreaRegion, setExpandedKoreaRegion] =
    useState<CourseRegionCategory | null>(null);
  const { width: windowWidth } = useWindowDimensions();

  // 필터 유무와 관계없이 항상 2열 그리드로 보여준다.
  const innerWidth = Math.min(windowWidth - SPACE.lg * 2, 640);
  const gridGap = SPACE.md;
  const gridCardWidth = (innerWidth - gridGap) / 2;
  const menuWidth = Math.min(300, Math.round(windowWidth * 0.82));

  if (paramKey !== lastParamKey) {
    setLastParamKey(paramKey);
    if (params.region || params.overseas || params.theme || params.status || params.support) {
      setSupportOnly(params.support === '1');
      if (params.period === 'open' || params.period === 'nextMonth' || params.period === 'preparing' || params.period === 'all') setSupportPeriod(params.period);
      setStatusFilter(
        params.status === 'saved' ||
          params.status === 'planned' ||
          params.status === 'in_progress' ||
          params.status === 'completed'
          ? params.status
          : null
      );
      // 홈 해외 타일 등 옛 링크(region=해외)도 새 해외 구분으로 받는다.
      const overseasParam: OverseasFilter | null =
        params.overseas === '1' || params.region === '해외'
          ? '해외 전체'
          : params.overseas === '일본 전체' ||
              (OVERSEAS_FILTERS as string[]).includes(params.overseas ?? '')
            ? (params.overseas as OverseasFilter)
            : null;
      setOverseasFilter(overseasParam);
      setKoreaOnly(
        !overseasParam &&
          (params.region === '한국' || params.region === '한국 전체')
      );
      // region=부산처럼 도시명이 오면 도시 선택으로 받는다.
      const cityParam =
        !overseasParam && params.region && MAJOR_KOREA_CITIES.includes(params.region)
          ? params.region
          : null;
      setCityFilter(cityParam);
      setRegionFilter(
        overseasParam || cityParam
          ? '전체'
          : normalizeRegionParam(params.region)
      );
      setThemeFilter(normalizeThemeParam(params.theme));
    }
  }

  const statusCounts = useMemo(() => {
    let saved = 0;
    let planned = 0;
    let inProgress = 0;
    let completed = 0;
    for (const { course, stops } of allCourses) {
      const stampedCount = stops.filter((s) => stamps[s.id]).length;
      const status = myCourseStatus(
        coursePlans[course.id],
        stampedCount,
        stops.length
      );
      if (!status) continue;
      saved += 1;
      if (status === 'completed') completed += 1;
      else if (status === 'in_progress') inProgress += 1;
      else planned += 1;
    }
    return {
      saved,
      planned,
      in_progress: inProgress,
      completed,
    };
  }, [allCourses, coursePlans, stamps]);

  // 검색 색인: 코스 제목뿐 아니라 스팟명·별칭·주소(번역 포함)로도 찾게 한다.
  // 스팟 957개를 입력할 때마다 다시 잇지 않도록 코스 목록이 바뀔 때만 만든다.
  const searchIndex = useMemo(() => {
    const index = new Map<string, string>();
    for (const { course, stops } of allCourses) {
      const parts: string[] = [
        course.title,
        course.subtitle,
        course.region,
        getCourseThemes(course).join(' '),
        course.difficulty,
        JSON.stringify(course.translations ?? {}),
      ];
      for (const stop of stops) {
        parts.push(stop.name, stop.address ?? '', stop.hanja, ...(stop.aliases ?? []));
        for (const tr of Object.values(stop.translations ?? {})) {
          if (!tr) continue;
          parts.push(tr.name ?? '', tr.address ?? '', ...(tr.aliases ?? []));
        }
      }
      index.set(course.id, parts.join(' ').toLowerCase());
    }
    return index;
  }, [allCourses]);

  // 목록 필터와 메뉴 개수가 어긋나지 않도록 같은 판정을 공유한다.
  // 메뉴 숫자는 "그 항목을 골랐을 때"의 결과 수다. 같은 구분의 현재
  // 선택은 교체하고, 다른 구분(테마·강도·검색어·나의 코스·반값 기간 등)은
  // 그대로 적용한다. 지역↔해외, 반값↔해외 상호 해제도 선택 동작과 같게
  // 호출 쪽에서 상태 조합으로 넘긴다.
  type CourseFilterState = {
    region: '전체' | CourseRegionCategory;
    theme: '전체' | CourseTheme;
    overseas: OverseasFilter | null;
    koreaOnly: boolean;
    city: string | null;
    difficulty: DifficultyFilter;
    supportOnly: boolean;
    supportPeriod: SupportPeriod;
  };

  const currentFilterState: CourseFilterState = {
    region: regionFilter,
    theme: themeFilter,
    overseas: overseasFilter,
    koreaOnly,
    city: cityFilter,
    difficulty: difficultyFilter,
    supportOnly,
    supportPeriod,
  };

  const matchesCourseFilters = (
    bundle: (typeof allCourses)[number],
    state: CourseFilterState
  ) => {
    const { course, stops } = bundle;
    const q = query.trim().toLowerCase();
    const stampedCount = stops.filter((s) => stamps[s.id]).length;
    // 나의 코스(담긴 코스·예정·진행 중·완료)는 담긴 코스만 대상으로 한다.
    if (statusFilter) {
      const status = myCourseStatus(
        coursePlans[course.id],
        stampedCount,
        stops.length
      );
      if (!status) return false;
      if (statusFilter !== 'saved' && status !== statusFilter) return false;
    }

    if (
      state.region !== '전체' &&
      normalizeRegionCategory(
        course.regionCategory,
        course.region,
        course.title
      ) !== state.region
    ) {
      return false;
    }
    if (
      state.theme !== '전체' &&
      !getCourseThemes(course).includes(state.theme)
    ) {
      return false;
    }
    if (state.overseas && !matchesOverseasPlace(course, state.overseas)) {
      return false;
    }
    if (state.koreaOnly && matchesOverseasPlace(course, '해외 전체')) {
      return false;
    }
    if (state.city && koreaCityOf(course) !== state.city) {
      return false;
    }
    if (state.supportOnly && !isSupportCourse(course)) return false;
    if (state.supportOnly) {
      const program = supportProgramFor(supportRegionName(course));
      if (
        state.supportPeriod !== 'all' &&
        supportPeriodFor(supportRegionName(course)) !== state.supportPeriod
      ) {
        return false;
      }
      const overlaps = (a?: string, b?: string, from?: string, to?: string) => {
        if (!from && !to) return true;
        if (!a || !b) return false;
        if (from && b < from) return false;
        if (to && a > to) return false;
        return true;
      };
      if (!overlaps(program?.travelStart, program?.travelEnd, travelFrom, travelTo)) return false;
      if (!overlaps(program?.openDate || '2000-01-01', program?.closeDate, applyFrom, applyTo)) return false;
    }
    if (
      state.difficulty !== '전체' &&
      course.difficulty !== state.difficulty
    ) {
      return false;
    }
    if (!q) return true;
    return (searchIndex.get(course.id) ?? '').includes(q);
  };

  const filtered = useMemo(
    () =>
      allCourses.filter((bundle) =>
        matchesCourseFilters(bundle, currentFilterState)
      ),
    // matchesCourseFilters가 읽는 값들을 모두 의존성에 둔다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      allCourses,
      coursePlans,
      difficultyFilter,
      overseasFilter,
      koreaOnly,
      cityFilter,
      query,
      regionFilter,
      stamps,
      statusFilter,
      supportOnly,
      supportPeriod,
      travelFrom,
      travelTo,
      applyFrom,
      applyTo,
      themeFilter,
      searchIndex,
    ]
  );

  /** 메뉴 항목을 골랐을 때의 결과 수. 현재 상태에 교체분만 덮어쓴다. */
  const countForFilter = (overrides: Partial<CourseFilterState>) => {
    const state = { ...currentFilterState, ...overrides };
    let count = 0;
    for (const bundle of allCourses) {
      if (matchesCourseFilters(bundle, state)) count += 1;
    }
    return count;
  };

  const handleSelectCourse = (courseId: string) => {
    selectCourse(courseId);
    router.push({ pathname: '/live', params: { mode: 'pocket', courseId } });
  };

  const resetFilters = () => {
    setStatusFilter(null);
    setDifficultyFilter('전체');
    setRegionFilter('전체');
    setThemeFilter('전체');
    setOverseasFilter(null);
    setKoreaOnly(false);
    setCityFilter(null);
    setSupportOnly(false);
    setSupportPeriod('all');
    setQuery('');
    // 날짜 필터가 남아 있으면 초기화해도 목록이 비어 보인다.
    setTravelFrom('');
    setTravelTo('');
    setApplyFrom('');
    setApplyTo('');
  };

  // 한 줄 필터 칩: 미선택이면 이름만, 선택되면 값만 보여준다(개수 없음).
  const supportPeriodLabel =
    supportPeriod === 'open'
      ? '신청중'
      : supportPeriod === 'nextMonth'
        ? '다음달 신청'
        : supportPeriod === 'preparing'
          ? '준비중'
          : '반값 전체';

  // 좌측 메뉴 슬라이딩: 열릴 때 왼쪽 밖에서 들어오고, 닫힐 때 왼쪽으로
  // 나간 뒤에야 언마운트한다. 다른 구분으로 바꿀 때는 열린 위치를 유지해
  // 깜빡이지 않는다. 닫히는 도중 다시 열면 현재 위치에서 되돌아온다.
  const animateMenu = (toValue: 0 | 1, onDone?: () => void) => {
    // 같은 값에 새 애니메이션을 시작하면 이전 것은 중단되고
    // 그 콜백은 finished=false로 와서 닫힘 후처리가 실행되지 않는다.
    Animated.timing(menuAnim, {
      toValue,
      duration: 250,
      easing:
        toValue === 1 ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDone?.();
    });
  };

  const closeFilterMenu = () => {
    if (!renderedFilter && !openFilter) return;
    setOpenFilter(null);
    setMenuClosing(true);
    animateMenu(0, () => {
      setRenderedFilter(null);
      setMenuClosing(false);
    });
  };

  const openFilterMenu = (key: FilterMenuKey) => {
    if (key === 'place') {
      // 현재 선택이 있는 나라를 펼치고, 선택이 없으면 한국을 펼친다.
      setExpandedCountry(
        overseasFilter ? overseasCountryOf(overseasFilter) : '한국'
      );
      // 도시·권역이 선택돼 있으면 그 권역까지 펼쳐 둔다.
      const selectedCityRegion = cityFilter
        ? allCourses.find(({ course }) => koreaCityOf(course) === cityFilter)
            ?.course
        : undefined;
      setExpandedKoreaRegion(
        overseasFilter
          ? null
          : cityFilter
            ? selectedCityRegion
              ? normalizeRegionCategory(
                  selectedCityRegion.regionCategory,
                  selectedCityRegion.region,
                  selectedCityRegion.title
                )
              : null
            : regionFilter !== '전체'
              ? regionFilter
              : null
      );
    }
    setOpenFilter(key);
    setRenderedFilter(key);
    setMenuClosing(false);
    animateMenu(1);
  };

  useEffect(
    () => () => {
      menuAnim.stopAnimation();
    },
    [menuAnim]
  );

  // 반값은 국내 전용 토글이다. 켜면 해외 선택을 해제하고,
  // 해외를 고르면 반값을 해제한다(마지막에 고른 쪽이 이긴다).
  const toggleSupport = () => {
    closeFilterMenu();
    if (supportOnly) {
      setSupportOnly(false);
      setSupportPeriod('all');
    } else {
      setSupportOnly(true);
      setOverseasFilter(null);
    }
  };

  const toggleFilterMenu = (key: FilterMenuKey) => {
    if (openFilter === key) {
      closeFilterMenu();
      return;
    }
    openFilterMenu(key);
  };

  const filterChips: {
    key: 'support' | FilterMenuKey;
    label: string;
    selected: boolean;
    value: string;
    onPress: () => void;
  }[] = [
    {
      key: 'support',
      label: '반값',
      selected: supportOnly,
      value: supportPeriodLabel,
      onPress: toggleSupport,
    },
    {
      key: 'place',
      label: '장소',
      selected:
        regionFilter !== '전체' ||
        overseasFilter !== null ||
        koreaOnly ||
        cityFilter !== null,
      value:
        overseasFilter ??
        cityFilter ??
        (koreaOnly ? '한국 전체' : regionFilter),
      onPress: () => toggleFilterMenu('place'),
    },
    {
      key: 'theme',
      label: '테마',
      selected: themeFilter !== '전체',
      value: themeFilter,
      onPress: () => toggleFilterMenu('theme'),
    },
    {
      key: 'difficulty',
      label: '강도',
      selected: difficultyFilter !== '전체',
      value: difficultyFilter,
      onPress: () => toggleFilterMenu('difficulty'),
    },
  ];

  type FilterMenuItem = {
    key: string;
    label: string;
    count?: number;
    selected?: boolean;
    expanded?: boolean;
    indent?: boolean;
    section?: boolean;
    header?: boolean;
    extraIndent?: boolean;
    onPress: () => void;
  };

  const selectRegion = (region: '전체' | CourseRegionCategory) => {
    setRegionFilter(region);
    // 한국 지역과 다른 나라는 겹쳐 고르면 빈 목록이 되므로 서로 해제한다.
    // '전체'는 장소 구분 초기화라 나라 선택도 함께 푼다.
    setOverseasFilter(null);
    setKoreaOnly(false);
    setCityFilter(null);
    closeFilterMenu();
  };

  const selectKoreaAll = () => {
    setRegionFilter('전체');
    setOverseasFilter(null);
    setKoreaOnly(true);
    setCityFilter(null);
    closeFilterMenu();
  };

  // 도시 선택은 한국 안 선택이라 반값과 공존한다.
  const selectCity = (city: string) => {
    setCityFilter(city);
    setRegionFilter('전체');
    setOverseasFilter(null);
    setKoreaOnly(false);
    closeFilterMenu();
  };

  const selectOverseas = (place: OverseasFilter) => {
    setOverseasFilter(place);
    setRegionFilter('전체');
    setKoreaOnly(false);
    setCityFilter(null);
    // 반값여행은 국내 지역 대상이라 해외와 겹치면 빈 목록이 된다.
    setSupportOnly(false);
    setSupportPeriod('all');
    closeFilterMenu();
  };

  const koreaPlaceCount = KOREA_REGION_FILTERS.reduce(
    (sum, region) =>
      sum +
      countForFilter({ region, overseas: null, koreaOnly: false, city: null }),
    0
  );

  // 권역별 도시 목록. 전체 코스에서 뽑아 개수순으로 두고,
  // 메뉴 숫자는 다른 조건을 반영한 countForFilter로 따로 센다.
  const koreaCitiesByRegion = useMemo(() => {
    const byRegion = new Map<CourseRegionCategory, Map<string, number>>();
    for (const { course } of allCourses) {
      const city = koreaCityOf(course);
      if (!city) continue;
      const region = normalizeRegionCategory(
        course.regionCategory,
        course.region,
        course.title
      );
      if (!byRegion.has(region)) byRegion.set(region, new Map());
      const cities = byRegion.get(region)!;
      cities.set(city, (cities.get(city) ?? 0) + 1);
    }
    const result = new Map<CourseRegionCategory, string[]>();
    for (const [region, cities] of byRegion) {
      result.set(
        region,
        [...cities.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'))
          .map(([city]) => city)
      );
    }
    return result;
  }, [allCourses]);

  const cityCountFor = (city: string) =>
    countForFilter({
      city,
      region: '전체',
      overseas: null,
      koreaOnly: false,
    });

  const cityMenuItem = (city: string, keyPrefix: string): FilterMenuItem => ({
    key: `${keyPrefix}-${city}`,
    label: city,
    count: cityCountFor(city),
    selected: cityFilter === city,
    indent: true,
    onPress: () => selectCity(city),
  });

  // 다른 나라를 고르면 한국 지역·반값이 해제되므로 개수에도 반영한다.
  const overseasCountFor = (place: OverseasFilter) =>
    countForFilter({
      overseas: place,
      region: '전체',
      koreaOnly: false,
      city: null,
      supportOnly: false,
      supportPeriod: 'all',
    });

  const filterMenu: { title: string; subtitle?: string; items: FilterMenuItem[] } | null =
    renderedFilter === 'place'
      ? {
          title: '장소',
          subtitle: '나라를 누르면 도시가 펼쳐져요',
          items: [
            {
              key: 'place-all',
              label: '전체',
              count: countForFilter({
                region: '전체',
                overseas: null,
                koreaOnly: false,
                city: null,
              }),
              selected:
                regionFilter === '전체' &&
                overseasFilter === null &&
                !koreaOnly &&
                cityFilter === null,
              onPress: () => selectRegion('전체'),
            },
            {
              key: '한국',
              label: '한국',
              count: koreaPlaceCount,
              expanded: expandedCountry === '한국',
              section: true,
              onPress: () => {
                setExpandedCountry(
                  expandedCountry === '한국' ? null : '한국'
                );
                setExpandedKoreaRegion(null);
              },
            },
            ...(expandedCountry === '한국'
              ? [
                  {
                    key: '한국 전체',
                    label: '한국 전체',
                    count: countForFilter({
                      region: '전체',
                      overseas: null,
                      koreaOnly: true,
                      city: null,
                    }),
                    selected: koreaOnly,
                    indent: true,
                    onPress: selectKoreaAll,
                  },
                  {
                    key: '주요 도시',
                    label: '주요 도시',
                    header: true,
                    onPress: () => {},
                  },
                  ...MAJOR_KOREA_CITIES.map((city) =>
                    cityMenuItem(city, 'major')
                  ),
                  {
                    key: '권역',
                    label: '권역',
                    header: true,
                    onPress: () => {},
                  },
                  ...KOREA_REGION_FILTERS.filter(
                    (region) =>
                      region !== '기타' ||
                      (koreaCitiesByRegion.get(region)?.length ?? 0) > 0
                  ).flatMap((region) => {
                    const expanded = expandedKoreaRegion === region;
                    const items: FilterMenuItem[] = [
                      {
                        key: `korea-${region}`,
                        label: region,
                        count: countForFilter({
                          region,
                          overseas: null,
                          koreaOnly: false,
                          city: null,
                        }),
                        expanded,
                        indent: true,
                        onPress: () =>
                          setExpandedKoreaRegion(expanded ? null : region),
                      },
                    ];
                    if (expanded) {
                      items.push({
                        key: `korea-${region}-all`,
                        label: `${region} 전체`,
                        count: countForFilter({
                          region,
                          overseas: null,
                          koreaOnly: false,
                          city: null,
                        }),
                        selected:
                          regionFilter === region && overseasFilter === null,
                        extraIndent: true,
                        onPress: () => selectRegion(region),
                      });
                      for (const city of koreaCitiesByRegion.get(region) ??
                        []) {
                        items.push({
                          ...cityMenuItem(city, `korea-${region}`),
                          indent: false,
                          extraIndent: true,
                        });
                      }
                    }
                    return items;
                  }),
                ]
              : []),
            ...OVERSEAS_COUNTRIES.flatMap((entry) => {
              const expanded = expandedCountry === entry.country;
              const countryCount = entry.cities.reduce(
                (sum, city) => sum + overseasCountFor(city.value),
                0
              );
              const items: FilterMenuItem[] = [
                {
                  key: entry.country,
                  label: entry.country,
                  count: countryCount,
                  expanded,
                  section: true,
                  // 나라 행은 펼침 전용이라 선택 상태로 칠하지 않는다.
                  onPress: () => {
                    setExpandedCountry(expanded ? null : entry.country);
                    setExpandedKoreaRegion(null);
                  },
                },
              ];
              if (expanded) {
                if (entry.allValue && entry.allLabel) {
                  items.push({
                    key: entry.allValue,
                    label: entry.allLabel,
                    count: overseasCountFor(entry.allValue),
                    selected: overseasFilter === entry.allValue,
                    indent: true,
                    onPress: () => selectOverseas(entry.allValue!),
                  });
                }
                for (const city of entry.cities) {
                  items.push({
                    key: city.value,
                    label: city.label,
                    count: overseasCountFor(city.value),
                    selected: overseasFilter === city.value,
                    indent: true,
                    onPress: () => selectOverseas(city.value),
                  });
                }
              }
              return items;
            }),
          ],
        }
      : renderedFilter === 'theme'
        ? {
            title: '테마',
            items: THEME_FILTERS.map((theme) => ({
              key: theme,
              label: theme,
              count: countForFilter({ theme }),
              selected: themeFilter === theme,
              onPress: () => {
                setThemeFilter(theme);
                closeFilterMenu();
              },
            })),
          }
        : renderedFilter === 'difficulty'
          ? {
              title: '강도',
              items: DIFFICULTY_FILTERS.map((difficulty) => ({
                key: difficulty,
                label: difficulty,
                count: countForFilter({ difficulty }),
                selected: difficultyFilter === difficulty,
                onPress: () => {
                  setDifficultyFilter(difficulty);
                  closeFilterMenu();
                },
              })),
            }
          : null;

  const renderCourseCard = (
    bundle: (typeof allCourses)[number],
    idx: number
  ) => {
    const { course, stops } = bundle;
    const cardWidth = gridCardWidth;
    const isSelected = activeBundle.course.id === course.id;
    const isSaved = coursePlans[course.id] === 'planned';
    const regionLabel = normalizeRegionCategory(
      course.regionCategory,
      course.region,
      course.title
    );

    return (
      <View key={course.id} style={{ width: cardWidth }}>
        <StaggerCard index={idx}>
          <Pressable
            onPress={() => handleSelectCourse(course.id)}
            accessibilityRole="button"
            accessibilityLabel={t('{title} 코스 열기', { title: course.title })}
            style={({ pressed }) => [
              styles.courseCard,
              styles.courseCardGrid,
              isSelected && styles.courseCardActive,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.photoWrap}>
              <SpotPhotoCard
                imageUrl={course.coverImageUrl}
                caption=""
                height={gridCardWidth - SPACE.sm * 2}
                onPress={() => handleSelectCourse(course.id)}
              />
              <SupportBadge course={course} />
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  toggleCoursePlanned(course.id);
                }}
                accessibilityRole="button"
                accessibilityLabel={
                  isSaved ? t('나의 코스에서 빼기') : t('나의 코스에 담기')
                }
                accessibilityState={{ selected: isSaved }}
                style={({ pressed }) => [
                  styles.saveBtn,
                  styles.saveBtnGrid,
                  isSaved && styles.saveBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={isSaved ? 'bookmark' : 'bookmark-outline'}
                  size={15}
                  color={isSaved ? THEME.onAccent : THEME.accent}
                />
                <Text
                  style={[
                    styles.saveBtnText,
                    isSaved && styles.saveBtnTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {isSaved ? t('담김') : t('담기')}
                </Text>
              </Pressable>
            </View>

            <View style={styles.courseTextCol}>
              <Text
                style={styles.gridCourseTitle}
                numberOfLines={3}
              >
                {course.title}
              </Text>
              <Text style={styles.gridCourseInfo} numberOfLines={2}>
                {t(regionLabel)} ·{' '}
                {courseDurationLabel(course, t)} ·{' '}
                {t('{n}개 스팟', { n: stops.length })}
              </Text>
            </View>
          </Pressable>
        </StaggerCard>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.fixedWrap}>
      <View style={styles.inner}>
        {/* 머리글 */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('뒤로 가기')}
            >
              <Ionicons name="chevron-back" size={22} color={THEME.ink} />
            </Pressable>
            <PageTitle title={t('코스 검색')} icon="route" />
            <View
              style={styles.resultCountBadge}
              accessibilityLabel={t('{n}개 코스', { n: filtered.length })}
            >
              <Text style={styles.resultCountBadgeText} numberOfLines={1}>
                {windowWidth < 400 ? filtered.length : t('{n}개 코스', { n: filtered.length })}
              </Text>
            </View>
            <Pressable
              onPress={() => setSearchOpen((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={t('검색 열기')}
              accessibilityState={{ expanded: searchOpen }}
              style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}
            >
              <Ionicons name="search" size={20} color={searchOpen ? THEME.accent : THEME.primary} />
            </Pressable>
            <Pressable
              onPress={() => { setStatusFilter(statusFilter !== null ? null : 'saved'); closeFilterMenu(); }}
              accessibilityRole="button"
              accessibilityLabel={t('나의 코스')}
              accessibilityState={{ selected: statusFilter !== null }}
              style={({ pressed }) => [styles.myCourseBtn, statusFilter !== null && styles.myCourseBtnActive, pressed && styles.pressed]}
            >
              <Ionicons name={statusFilter !== null ? 'bookmark' : 'bookmark-outline'} size={16} color={statusFilter !== null ? THEME.onAccent : THEME.accent} />
              {windowWidth >= 400 ? (
                <Text style={[styles.myCourseBtnText, statusFilter !== null && styles.myCourseBtnTextActive]} numberOfLines={1}>{t('나의코스')}</Text>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* 검색: 탐색기 버튼을 눌렀을 때만 */}
        {searchOpen ? (
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={THEME.inkMuted} />
          <TextInput
            ref={searchInputRef}
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={t('코스명, 스팟명, 지역, 키워드 검색')}
            placeholderTextColor={THEME.inkLight}
            accessibilityLabel={t('코스 검색')}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => { setQuery(''); searchInputRef.current?.focus(); }}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t('검색어 지우기')}
              style={({ pressed }) => [
                styles.searchClear,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close-circle" size={20} color={THEME.inkMuted} />
            </Pressable>
          ) : null}
        </View>
        ) : null}

        {/* 반값 맨 앞 + 장소·테마·강도 한 줄 칩 */}
        <View style={styles.dropdownWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipRow}
          >
            {filterChips.map((chip) => {
              const isOpen = chip.key !== 'support' && openFilter === chip.key;
              const highlighted = chip.selected || isOpen;
              return (
              <Pressable
                key={chip.key}
                onPress={chip.onPress}
                accessibilityRole="button"
                accessibilityLabel={t('{label} 선택', { label: t(chip.label) })}
                accessibilityState={{
                  expanded: chip.key === 'support' ? undefined : isOpen,
                  selected: chip.selected,
                }}
                style={({ pressed }) => [
                  styles.filterChip,
                  highlighted && styles.filterChipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    highlighted && styles.filterChipTextSelected,
                  ]}
                  numberOfLines={1}
                >
                  {chip.selected ? t(chip.value) : t(chip.label)}
                </Text>
                {chip.key !== 'support' ? (
                  <Ionicons
                    name={isOpen ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={highlighted ? THEME.onPrimary : THEME.inkMuted}
                  />
                ) : null}
              </Pressable>
              );
            })}
          </ScrollView>
          {statusFilter !== null ? (
            <View style={styles.myStatusRow}>
              {STATUS_FILTERS.map((status) => (
                <Pressable
                  key={status.value}
                  onPress={() =>
                    setStatusFilter(
                      statusFilter === status.value ? 'saved' : status.value
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t(status.label)}
                  accessibilityState={{ selected: statusFilter === status.value }}
                  style={({ pressed }) => [
                    styles.myStatusChip,
                    statusFilter === status.value && styles.myStatusChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.myStatusChipText,
                      statusFilter === status.value && styles.myStatusChipTextActive,
                    ]}
                  >
                    {t(status.label)}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {supportOnly ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.myStatusRow}
            >
              {SUPPORT_PERIODS.map((item) => (
                <Pressable
                  key={item.value}
                  onPress={() => setSupportPeriod(item.value)}
                  accessibilityRole="button"
                  accessibilityLabel={t(item.value === 'all' ? '반값 전체' : item.label)}
                  accessibilityState={{ selected: supportPeriod === item.value }}
                  style={({ pressed }) => [
                    styles.myStatusChip,
                    supportPeriod === item.value && styles.myStatusChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.myStatusChipText,
                      supportPeriod === item.value && styles.myStatusChipTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {t(item.value === 'all' ? '반값 전체' : item.label)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
        </View>

      </View>
      </View>
    <View style={styles.listWrap}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.inner}>
        {/* 코스 목록: 필터 유무와 관계없이 2열 그리드 */}
        {filtered.length === 0 ? (
          statusFilter !== null && statusCounts.saved === 0 ? (
            <EmptyState
              icon="bookmark-outline"
              title={t('나의 코스에 담긴 코스가 없습니다')}
              message={t('마음에 드는 코스의 담기를 눌러 나의 코스에 모아 보세요.')}
              actionLabel={t('전체 코스 보기')}
              onAction={resetFilters}
            />
          ) : supportOnly && supportPeriod !== 'all' ? (
            <EmptyState
              icon="ticket-outline"
              title={t('이 기간에 맞는 지원금 코스가 아직 없습니다')}
              message={t(
                '지금 신청 가능한 지역 코스를 준비 중입니다. 전체 기간으로 보면 지원대상 코스를 모두 볼 수 있어요.'
              )}
              actionLabel={t('전체 보기')}
              onAction={() => setSupportPeriod('all')}
            />
          ) : (
            <EmptyState
              icon="leaf-outline"
              title={t('조건에 맞는 답사 코스가 없습니다')}
              message={t('장소·테마 구분을 바꿔 다시 살펴보세요.')}
              actionLabel={t('필터 초기화')}
              onAction={resetFilters}
            />
          )
        ) : (
          <View style={styles.gridList}>
            {filtered.map((bundle, idx) => renderCourseCard(bundle, idx))}
          </View>
        )}
      </View>
    </ScrollView>
    {filterMenu ? (
      <View
        style={styles.menuOverlay}
        pointerEvents={menuClosing ? 'none' : 'auto'}
      >
        <Animated.View
          style={[styles.menuBackdropWrap, { opacity: menuAnim }]}
        >
          <Pressable
            style={styles.menuBackdrop}
            onPress={closeFilterMenu}
            accessibilityRole="button"
            accessibilityLabel={t('메뉴 닫기')}
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.menuPanel,
            {
              width: menuWidth,
              transform: [
                {
                  translateX: menuAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-menuWidth, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.menuHeader}>
            <View style={styles.menuHeaderText}>
              <Text style={styles.menuTitle} numberOfLines={1}>
                {t(filterMenu.title)}
              </Text>
              {filterMenu.subtitle ? (
                <Text style={styles.menuSubtitle} numberOfLines={2}>
                  {t(filterMenu.subtitle)}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={closeFilterMenu}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('메뉴 닫기')}
              style={({ pressed }) => [styles.menuCloseBtn, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={20} color={THEME.inkMuted} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {filterMenu.items.map((item) =>
              item.header ? (
                <Text key={item.key} style={styles.menuGroupLabel}>
                  {t(item.label)}
                </Text>
              ) : (
              <Pressable
                key={item.key}
                onPress={item.onPress}
                accessibilityRole="button"
                accessibilityLabel={t(item.label)}
                accessibilityState={{
                  selected: item.selected,
                  expanded: item.expanded,
                }}
                style={({ pressed }) => [
                  styles.menuItem,
                  item.indent && styles.menuItemIndent,
                  item.extraIndent && styles.menuItemExtraIndent,
                  item.expanded && styles.menuItemExpanded,
                  item.section && styles.menuItemSection,
                  item.selected && styles.menuItemSelected,
                  item.count === 0 && !item.selected && styles.menuItemEmpty,
                  pressed && styles.pressed,
                ]}
              >
                {item.indent || item.extraIndent ? (
                  <View
                    style={[
                      styles.menuItemDot,
                      item.selected && styles.menuItemDotSelected,
                    ]}
                  />
                ) : null}
                <Text
                  style={[
                    styles.menuItemText,
                    item.section && styles.menuItemSectionText,
                    item.selected && styles.menuItemTextSelected,
                    item.count === 0 &&
                      !item.selected &&
                      styles.menuItemTextEmpty,
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t(item.label)}
                </Text>
                {item.count !== undefined ? (
                  <Text
                    style={[
                      styles.menuItemCount,
                      item.selected && styles.menuItemCountSelected,
                      item.count === 0 &&
                        !item.selected &&
                        styles.menuItemTextEmpty,
                    ]}
                    numberOfLines={1}
                  >
                    {t('{n}개', { n: item.count })}
                  </Text>
                ) : null}
                {item.expanded !== undefined ? (
                  <Ionicons
                    name={item.expanded ? 'chevron-down' : 'chevron-forward'}
                    size={16}
                    color={THEME.inkMuted}
                  />
                ) : null}
              </Pressable>
              )
            )}
          </ScrollView>
          <Text style={styles.menuHint} numberOfLines={1}>
            {t('바깥을 누르면 닫혀요')}
          </Text>
        </Animated.View>
      </View>
    ) : null}
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  screen: { flex: 1, backgroundColor: THEME.bg },
  fixedWrap: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.sm,
    alignItems: 'center',
  },
  content: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.xxl,
    alignItems: 'center',
  },
  inner: { width: '100%', maxWidth: 640, gap: SPACE.lg },
  header: { gap: SPACE.sm },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  backButton: {
    // 화살표 뒤 빈 공간을 줄여 제목·배지 쪽 여유를 확보한다(터치는 hitSlop으로 보전).
    width: 30,
    height: 44,
    marginLeft: -SPACE.xs,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 48,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    flex: 1,
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
    paddingVertical: SPACE.sm,
    minHeight: 44,
  },
  searchClear: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownWrap: { gap: SPACE.sm },
  myCourseBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 40, minHeight: 40, flexShrink: 0, gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: THEME.border, backgroundColor: 'rgba(255,253,248,0.92)',
  },
  myCourseBtnActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  myCourseBtnText: { fontFamily: FONT.sans, fontWeight: '700', color: THEME.accent },
  myCourseBtnTextActive: { color: THEME.onAccent },
  headerIconBtn: {
    marginLeft: 'auto', width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 999, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card,
  },
  filterChipRow: { flexDirection: 'row', gap: 6, paddingRight: SPACE.sm },
  filterChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 36,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill,
    backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border,
  },
  filterChipSelected: { borderColor: THEME.primary, backgroundColor: THEME.primary },
  filterChipText: {
    fontSize: 14, fontWeight: '600', fontFamily: FONT.sans, color: THEME.ink,
  },
  filterChipTextSelected: { color: THEME.onPrimary, fontWeight: '700' },
  filterChipClear: { alignItems: 'center', justifyContent: 'center' },
  myStatusRow: { flexDirection: 'row', gap: 6 },
  myStatusChip: {
    minHeight: 30, justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: RADIUS.pill, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border,
  },
  myStatusChipActive: { borderColor: THEME.accent, backgroundColor: THEME.accentSoft },
  myStatusChipText: {
    ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.inkMuted,
  },
  myStatusChipTextActive: { color: THEME.accent, fontWeight: '700' },
  resultCountBadge: {
    flexShrink: 0,
    backgroundColor: THEME.accent, borderRadius: RADIUS.pill,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  resultCountBadgeText: {
    fontSize: 13, lineHeight: 18, fontWeight: '800', fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '100%', marginTop: 6 },
  dateLabel: { width: 56, flexShrink: 0, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  dateInput: {
    flex: 1, minWidth: 0, borderWidth: 1, borderColor: THEME.border, borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 8, fontFamily: FONT.sans, color: THEME.ink,
    backgroundColor: THEME.card,
  },
  dropdownRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dropdownBtn: {
    flexBasis: '31%',
    flexGrow: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 40,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  dropdownBtnOpen: { borderColor: THEME.primary },
  dropdownLabel: {
    flexShrink: 0,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  dropdownValueRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  dropdownValue: {
    ...TYPE.caption,
    fontSize: 14,
    flex: 1,
    minWidth: 0,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  dropdownValueActive: { color: THEME.accent },
  // 세부 메뉴는 목록 폭을 바꾸지 않고 목록 위에 겹쳐 열린다.
  listWrap: { flex: 1, position: 'relative' },
  menuOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
  },
  menuBackdropWrap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(43,38,32,0.45)',
  },
  menuPanel: {
    position: 'absolute',
    // 좌측 끝에 공백 없이 붙이고 오른쪽 모서리만 둥글게 한다.
    left: 0,
    top: 0,
    bottom: 0,
    maxWidth: 300,
    backgroundColor: THEME.card,
    borderTopRightRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
    borderWidth: 1,
    borderLeftWidth: 0,
    borderColor: THEME.border,
    paddingHorizontal: SPACE.md,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.sm,
    ...SHADOW.card,
  },
  menuHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    paddingBottom: SPACE.sm,
  },
  menuHeaderText: { flex: 1, minWidth: 0, gap: 2 },
  menuTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    fontFamily: FONT.serif,
    color: THEME.primary,
  },
  menuSubtitle: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  menuCloseBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
  },
  menuScroll: { flex: 1 },
  menuScrollContent: { gap: 2, paddingBottom: SPACE.sm },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 48,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
  },
  menuItemIndent: { marginLeft: SPACE.lg, paddingLeft: SPACE.md },
  menuItemExtraIndent: { marginLeft: SPACE.xl + SPACE.md },
  menuItemExpanded: { backgroundColor: THEME.primarySoft },
  menuItemSection: {
    minHeight: 44,
    marginTop: SPACE.xs,
    backgroundColor: THEME.primarySoft,
  },
  menuItemSectionText: { color: THEME.primary, fontWeight: '800' },
  menuGroupLabel: {
    marginTop: SPACE.md,
    marginBottom: SPACE.xs,
    paddingHorizontal: SPACE.md,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  menuItemSelected: { backgroundColor: THEME.primary },
  // 결과가 0개인 항목은 흐리게만 하고 선택 자체는 막지 않는다.
  menuItemEmpty: { opacity: 0.45 },
  menuItemDot: {
    width: 5,
    height: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
    flexShrink: 0,
  },
  menuItemDotSelected: { backgroundColor: THEME.onPrimary },
  menuItemText: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  menuItemTextSelected: { color: THEME.onPrimary, fontWeight: '700' },
  menuItemTextEmpty: { color: THEME.inkMuted },
  menuItemCount: {
    flexShrink: 0,
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  menuItemCountSelected: { color: THEME.onPrimary },
  menuHint: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkLight,
    paddingTop: SPACE.xs,
  },
  gridList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.md,
  },
  courseCard: {
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: SPACE.lg,
    gap: SPACE.md,
    ...SHADOW.card,
  },
  courseCardActive: { borderColor: THEME.primary, borderWidth: 2 },
  courseCardGrid: { padding: SPACE.sm, gap: SPACE.sm },
  gridStatusPill: {
    position: 'absolute',
    top: SPACE.sm,
    left: SPACE.sm,
    zIndex: 3,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  gridStatusText: {
    ...TYPE.caption,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  gridCourseTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  gridCourseInfo: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  photoWrap: { position: 'relative' },
  saveBtn: {
    position: 'absolute',
    top: SPACE.sm,
    right: SPACE.sm,
    maxWidth: '46%',
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 36,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  saveBtnGrid: {
    minHeight: 32,
    paddingHorizontal: SPACE.sm,
  },
  saveBtnActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  saveBtnText: {
    flexShrink: 1,
    minWidth: 0,
    ...TYPE.caption,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  saveBtnTextActive: { color: THEME.onAccent },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  tagPill: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  tagText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  tagPillWarm: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  tagTextWarm: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  statusPillDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  statusPillDoneText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  statusPillProgress: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  statusPillProgressText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  statusPillPlanned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.cardWarm,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  statusPillPlannedText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  selectedPill: {
    backgroundColor: THEME.primary,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.sm,
  },
  selectedText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  courseTextCol: { gap: SPACE.xs },
  courseTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  courseSub: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  metaText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
});
