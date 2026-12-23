import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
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
import { Chip, EmptyState, PageTitle } from '@/components/ui';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import {
  DOMESTIC_REGION_FILTERS,
  getCourseThemes,
  matchesOverseasPlace,
  normalizeCourseTheme,
  normalizeRegionCategory,
  OVERSEAS_FILTERS,
  THEME_FILTERS,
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
  const [overseasFilter, setOverseasFilter] = useState<
    '해외 전체' | OverseasPlace | null
  >(null);
  const [supportOnly, setSupportOnly] = useState(false);
  const [supportPeriod, setSupportPeriod] = useState<'all' | 'open' | 'nextMonth' | 'preparing'>('all');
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
  const [openFilter, setOpenFilter] = useState<
    'region' | 'theme' | 'overseas' | 'difficulty' | 'support' | null
  >(null);
  const { width: windowWidth } = useWindowDimensions();

  // 필터 유무와 관계없이 항상 2열 그리드로 보여준다.
  const innerWidth = Math.min(windowWidth - SPACE.lg * 2, 640);
  const gridGap = SPACE.md;
  const gridCardWidth = (innerWidth - gridGap) / 2;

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
      const overseasParam =
        params.overseas === '1' || params.region === '해외'
          ? '해외 전체'
          : (OVERSEAS_FILTERS as string[]).includes(params.overseas ?? '')
            ? (params.overseas as '해외 전체' | OverseasPlace)
            : null;
      setOverseasFilter(overseasParam);
      setRegionFilter(
        overseasParam ? '전체' : normalizeRegionParam(params.region)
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCourses.filter(({ course, stops }) => {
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
        regionFilter !== '전체' &&
        normalizeRegionCategory(
          course.regionCategory,
          course.region,
          course.title
        ) !== regionFilter
      ) {
        return false;
      }
      if (
        themeFilter !== '전체' &&
        !getCourseThemes(course).includes(themeFilter)
      ) {
        return false;
      }
      if (overseasFilter && !matchesOverseasPlace(course, overseasFilter)) {
        return false;
      }
      if (supportOnly && !isSupportCourse(course)) return false;
      if (supportOnly) {
        const program = supportProgramFor(supportRegionName(course));
        if (supportPeriod !== 'all' && supportPeriodFor(supportRegionName(course)) !== supportPeriod) return false;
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
        difficultyFilter !== '전체' &&
        course.difficulty !== difficultyFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (searchIndex.get(course.id) ?? '').includes(q);
    });
  }, [
    allCourses,
    coursePlans,
    difficultyFilter,
    overseasFilter,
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
  ]);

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
  const filterChips: {
    key: 'region' | 'theme' | 'overseas' | 'support' | 'difficulty';
    label: string;
    selected: boolean;
    value: string;
    clear: () => void;
  }[] = [
    {
      key: 'support',
      label: '반값',
      selected: supportOnly,
      value: supportPeriodLabel,
      clear: () => {
        setSupportOnly(false);
        setSupportPeriod('all');
      },
    },
    {
      key: 'region',
      label: '지역',
      selected: regionFilter !== '전체',
      value: regionFilter,
      clear: () => setRegionFilter('전체'),
    },
    {
      key: 'theme',
      label: '테마',
      selected: themeFilter !== '전체',
      value: themeFilter,
      clear: () => setThemeFilter('전체'),
    },
    {
      key: 'overseas',
      label: '해외',
      selected: overseasFilter !== null,
      value: overseasFilter ?? '해외',
      clear: () => setOverseasFilter(null),
    },
    {
      key: 'difficulty',
      label: '강도',
      selected: difficultyFilter !== '전체',
      value: difficultyFilter,
      clear: () => setDifficultyFilter('전체'),
    },
  ];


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
              onPress={() => { setStatusFilter(statusFilter !== null ? null : 'saved'); setOpenFilter(null); }}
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

        {/* 반값 맨 앞 + 지역·테마·해외·강도 한 줄 칩 */}
        <View style={styles.dropdownWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipRow}
          >
            {filterChips.map((chip) => (
              <Pressable
                key={chip.key}
                onPress={() =>
                  setOpenFilter(openFilter === chip.key ? null : chip.key)
                }
                accessibilityRole="button"
                accessibilityLabel={t('{label} 선택', { label: t(chip.label) })}
                accessibilityState={{ expanded: openFilter === chip.key, selected: chip.selected }}
                style={({ pressed }) => [
                  styles.filterChip,
                  chip.selected && styles.filterChipSelected,
                  openFilter === chip.key && styles.dropdownBtnOpen,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    chip.selected && styles.filterChipTextSelected,
                  ]}
                  numberOfLines={1}
                >
                  {chip.selected ? t(chip.value) : t(chip.label)}
                </Text>
                {chip.selected ? (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      chip.clear();
                      if (openFilter === chip.key) setOpenFilter(null);
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('{label} 필터 해제', { label: t(chip.label) })}
                    style={({ pressed }) => [styles.filterChipClear, pressed && styles.pressed]}
                  >
                    <Ionicons name="close" size={14} color={THEME.accent} />
                  </Pressable>
                ) : (
                  <Ionicons
                    name={openFilter === chip.key ? 'chevron-up' : 'chevron-down'}
                    size={14}
                    color={THEME.inkMuted}
                  />
                )}
              </Pressable>
            ))}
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
          {openFilter === 'region' ? (
            <View style={styles.dropdownPanel}>
              {DOMESTIC_REGION_FILTERS.map((region) => (
                <Chip
                  key={region}
                  label={t(region)}
                  selected={regionFilter === region}
                  onPress={() => {
                    setRegionFilter(region);
                    // 지역(국내)과 해외는 겹쳐 고르면 빈 목록이 되므로 서로 해제한다.
                    if (region !== '전체') setOverseasFilter(null);
                    setOpenFilter(null);
                  }}
                />
              ))}
            </View>
          ) : null}
          {openFilter === 'theme' ? (
            <View style={styles.dropdownPanel}>
              {THEME_FILTERS.map((theme) => (
                <Chip
                  key={theme}
                  label={t(theme)}
                  selected={themeFilter === theme}
                  onPress={() => {
                    setThemeFilter(theme);
                    setOpenFilter(null);
                  }}
                />
              ))}
            </View>
          ) : null}
          {openFilter === 'overseas' ? (
            <View style={styles.dropdownPanel}>
              {OVERSEAS_FILTERS.map((place) => (
                <Chip
                  key={place}
                  label={t(place)}
                  selected={overseasFilter === place}
                  onPress={() => {
                    setOverseasFilter(place);
                    setRegionFilter('전체');
                    // 반값여행은 국내 지역 대상이라 해외와 겹치면 빈 목록이 된다.
                    setSupportOnly(false);
                    setSupportPeriod('all');
                    setOpenFilter(null);
                  }}
                />
              ))}
            </View>
          ) : null}
          {openFilter === 'difficulty' ? (
            <View style={styles.dropdownPanel}>
              {DIFFICULTY_FILTERS.map((difficulty) => (
                <Chip
                  key={difficulty}
                  label={t(difficulty)}
                  selected={difficultyFilter === difficulty}
                  onPress={() => {
                    setDifficultyFilter(difficulty);
                    setOpenFilter(null);
                  }}
                />
              ))}
            </View>
          ) : null}
          {openFilter === 'support' ? (
            <View style={styles.dropdownPanel}>
              {([
                { value: 'all', label: '전체' },
                { value: 'open', label: '신청중' },
                { value: 'nextMonth', label: '다음달 신청' },
                { value: 'preparing', label: '준비중' },
              ] as const).map((item) => (
                <Chip
                  key={item.value}
                  label={t(item.label)}
                  selected={supportOnly && supportPeriod === item.value}
                  onPress={() => {
                    setSupportOnly(true);
                    setOverseasFilter(null);
                    setSupportPeriod(item.value);
                    setOpenFilter(null);
                  }}
                />
              ))}
            </View>
          ) : null}
        </View>

      </View>
      </View>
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
              message={t('지역·테마·해외 구분을 바꿔 다시 살펴보세요.')}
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
  filterChipSelected: { borderColor: THEME.accent, backgroundColor: THEME.accentSoft },
  filterChipText: {
    fontSize: 14, fontWeight: '600', fontFamily: FONT.sans, color: THEME.ink,
  },
  filterChipTextSelected: { color: THEME.accent, fontWeight: '700' },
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
  dropdownPanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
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
