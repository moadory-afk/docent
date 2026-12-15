import React, { useMemo, useState } from 'react';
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
  getCourseThemes,
  normalizeCourseTheme,
  normalizeRegionCategory,
  REGION_FILTERS,
  THEME_FILTERS,
} from '@/data/courses';
import { useT } from '@/i18n';
import { isSupportCourse, supportProgramFor, supportRegionName } from '@/data/supportRegions';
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
  { value: 'saved', label: '담긴 코스' },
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
    theme?: string;
    status?: string;
    support?: string;
  }>();

  const paramKey = `${params.region ?? ''}|${params.theme ?? ''}|${params.status ?? ''}|${params.support ?? ''}`;
  const [lastParamKey, setLastParamKey] = useState('');

  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter | null>(null);
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('전체');
  const [regionFilter, setRegionFilter] = useState<
    '전체' | CourseRegionCategory
  >('전체');
  const [themeFilter, setThemeFilter] = useState<'전체' | CourseTheme>('전체');
  const [supportOnly, setSupportOnly] = useState(false);
  const [supportPeriod, setSupportPeriod] = useState<'all' | 'open' | 'nextMonth' | 'preparing'>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [travelFrom, setTravelFrom] = useState('');
  const [travelTo, setTravelTo] = useState('');
  const [applyFrom, setApplyFrom] = useState('');
  const [applyTo, setApplyTo] = useState('');
  const [query, setQuery] = useState('');
  const [openFilter, setOpenFilter] = useState<
    'region' | 'theme' | 'difficulty' | 'status' | 'support' | null
  >(null);
  const [slideState, setSlideState] = useState({ key: '', index: 0 });
  const { width: windowWidth } = useWindowDimensions();

  // 필터가 하나라도 걸리면 가로 슬라이드, 없으면 작은 카드 2열 그리드.
  const hasFilter =
    regionFilter !== '전체' ||
    themeFilter !== '전체' ||
    difficultyFilter !== '전체' ||
    statusFilter !== null ||
    supportOnly;
  const innerWidth = Math.min(windowWidth - SPACE.lg * 2, 640);
  const gridGap = SPACE.md;
  const gridCardWidth = (innerWidth - gridGap) / 2;
  const carouselGap = SPACE.md;
  const carouselCardWidth = Math.round(innerWidth * 0.78);
  const carouselInterval = carouselCardWidth + carouselGap;
  const carouselSidePadding = Math.max(
    0,
    (innerWidth - carouselCardWidth) / 2
  );

  // 필터 조건이 바뀌면 슬라이드를 첫 카드로 되돌린다.
  const filterKey = `${regionFilter}|${themeFilter}|${difficultyFilter}|${statusFilter}|${supportOnly}`;
  const activeSlide = slideState.key === filterKey ? slideState.index : 0;
  const setActiveSlide = (index: number) =>
    setSlideState({ key: filterKey, index });

  if (paramKey !== lastParamKey) {
    setLastParamKey(paramKey);
    if (params.region || params.theme || params.status || params.support) {
      setSupportOnly(params.support === '1');
      setStatusFilter(
        params.status === 'saved' ||
          params.status === 'planned' ||
          params.status === 'in_progress' ||
          params.status === 'completed'
          ? params.status
          : null
      );
      setRegionFilter(normalizeRegionParam(params.region));
      setThemeFilter(normalizeThemeParam(params.theme));
    }
  }

  const getEffectiveStatus = (
    courseId: string,
    stampedCount: number,
    totalStops: number
  ): { isCompleted: boolean; isInProgress: boolean; isPlanned: boolean } => {
    const manual = coursePlans[courseId];
    const isCompleted =
      manual === 'completed' || (totalStops > 0 && stampedCount >= totalStops);
    const isInProgress = !isCompleted && stampedCount > 0;
    const isPlanned = !isCompleted && manual === 'planned';
    return { isCompleted, isInProgress, isPlanned };
  };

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

  // 필터 버튼 숫자는 전체 코스 기준으로 센다. 테마는 중복 지정 코스를
  // 지정된 테마마다 각각 센다.
  const filterCounts = useMemo(() => {
    const region: Record<string, number> = { 전체: allCourses.length };
    const theme: Record<string, number> = { 전체: allCourses.length };
    const difficulty: Record<string, number> = { 전체: allCourses.length };
    for (const { course } of allCourses) {
      const regionKey = normalizeRegionCategory(
        course.regionCategory,
        course.region,
        course.title
      );
      region[regionKey] = (region[regionKey] ?? 0) + 1;
      for (const themeKey of getCourseThemes(course)) {
        theme[themeKey] = (theme[themeKey] ?? 0) + 1;
      }
      difficulty[course.difficulty] =
        (difficulty[course.difficulty] ?? 0) + 1;
    }
    return { region, theme, difficulty };
  }, [allCourses]);

  // 여행지원금 기간별 개수도 칩에 같이 보여준다. 지금 신청 가능한 지역의
  // 코스가 아직 없으면 0으로 보여, 눌러서 빈 화면을 만나는 일을 줄인다.
  const supportPeriodCounts = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const counts = { all: 0, open: 0, nextMonth: 0, preparing: 0 };
    for (const { course } of allCourses) {
      if (!isSupportCourse(course)) continue;
      counts.all += 1;
      const program = supportProgramFor(supportRegionName(course));
      if (program?.closeDate && program.closeDate >= todayStr && (!program.openDate || program.openDate <= todayStr)) counts.open += 1;
      const now = new Date();
      const nmStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10);
      const nmEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString().slice(0, 10);
      if (program?.travelStart && program?.travelEnd && program.travelStart <= nmEnd && program.travelEnd >= nmStart) counts.nextMonth += 1;
      if (!program || (program.openDate && program.openDate > todayStr)) counts.preparing += 1;
    }
    return counts;
  }, [allCourses]);

  const labelWithCount = (label: string, count: number) =>
    t('{label}({count})', { label: t(label), count });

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
      if (supportOnly && !isSupportCourse(course)) return false;
      if (supportOnly) {
        const program = supportProgramFor(supportRegionName(course));
        const todayStr = new Date().toISOString().slice(0, 10);
        if (supportPeriod === 'open' && !(program?.closeDate && program.closeDate >= todayStr && (!program.openDate || program.openDate <= todayStr))) return false;
        if (supportPeriod === 'nextMonth') {
          const now = new Date();
          const nmStart = new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString().slice(0, 10);
          const nmEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0).toISOString().slice(0, 10);
          if (!(program?.travelStart && program?.travelEnd && program.travelStart <= nmEnd && program.travelEnd >= nmStart)) return false;
        }
        if (supportPeriod === 'preparing' && program && !(program.openDate && program.openDate > todayStr)) return false;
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
      const hay =
        `${course.title} ${course.subtitle} ${course.region} ${getCourseThemes(course).join(' ')} ${course.difficulty} ${JSON.stringify(course.translations ?? {})}`.toLowerCase();
      return hay.includes(q);
    });
  }, [
    allCourses,
    coursePlans,
    difficultyFilter,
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
  ]);

  const handleSelectCourse = (courseId: string) => {
    selectCourse(courseId);
    router.push({ pathname: '/course-start', params: { courseId } });
  };

  const resetFilters = () => {
    setStatusFilter(null);
    setDifficultyFilter('전체');
    setRegionFilter('전체');
    setThemeFilter('전체');
    setSupportOnly(false);
    setSupportPeriod('all');
    setQuery('');
  };


  const renderCourseCard = (
    bundle: (typeof allCourses)[number],
    idx: number,
    variant: 'grid' | 'carousel'
  ) => {
    const { course, stops } = bundle;
    const isGrid = variant === 'grid';
    const cardWidth = isGrid ? gridCardWidth : carouselCardWidth;
    const isSelected = activeBundle.course.id === course.id;
    const stampedCount = stops.filter((s) => stamps[s.id]).length;
    const { isCompleted, isInProgress, isPlanned } = getEffectiveStatus(
      course.id,
      stampedCount,
      stops.length
    );
    const isSaved = coursePlans[course.id] === 'planned';
    const regionLabel = normalizeRegionCategory(
      course.regionCategory,
      course.region,
      course.title
    );
    const statusLabel = isCompleted
      ? '완료'
      : isInProgress
        ? '진행 중'
        : isPlanned
          ? '예정'
          : isSelected
            ? '선택됨'
            : null;

    return (
      <View key={course.id} style={{ width: cardWidth }}>
        <StaggerCard index={idx}>
          <Pressable
            onPress={() => handleSelectCourse(course.id)}
            accessibilityRole="button"
            accessibilityLabel={t('{title} 코스 열기', { title: course.title })}
            style={({ pressed }) => [
              styles.courseCard,
              isGrid && styles.courseCardGrid,
              isSelected && styles.courseCardActive,
              !isGrid && idx !== activeSlide && styles.courseCardDimmed,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.photoWrap}>
              <SpotPhotoCard
                imageUrl={course.coverImageUrl}
                caption={`${course.region} · ${getCourseThemes(course).map((theme) => t(theme)).join(', ')}`}
                height={
                  isGrid
                    ? gridCardWidth - SPACE.sm * 2
                    : carouselCardWidth - SPACE.lg * 2
                }
                onPress={() => handleSelectCourse(course.id)}
              />
              <SupportBadge course={course} />
              {isGrid && statusLabel ? (
                <View style={styles.gridStatusPill}>
                  <Text style={styles.gridStatusText}>{t(statusLabel)}</Text>
                </View>
              ) : null}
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
                  isGrid && styles.saveBtnGrid,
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
                >
                  {isGrid
                    ? isSaved
                      ? t('담김')
                      : t('담기')
                    : isSaved
                      ? t('나의 코스에 담김')
                      : t('나의 코스에 담기')}
                </Text>
              </Pressable>
            </View>

            {isGrid ? (
              <View style={styles.courseTextCol}>
                <Text style={styles.gridCourseTitle} numberOfLines={2}>
                  {course.title}
                </Text>
                <Text style={styles.gridCourseInfo} numberOfLines={1}>
                  {t('{region} · {minutes}분 · 스팟 {stamped}/{total}', {
                    region: t(regionLabel),
                    minutes: course.totalWalkMinutes,
                    stamped: stampedCount,
                    total: stops.length,
                  })}
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.badgesRow}>
                  <View style={styles.tagPill}>
                    <Text style={styles.tagText}>{t(regionLabel)}</Text>
                  </View>
                  <View style={styles.tagPillWarm}>
                    <Text style={styles.tagTextWarm}>{t(course.difficulty)}</Text>
                  </View>
                  {isCompleted ? (
                    <View style={styles.statusPillDone}>
                      <Ionicons
                        name="checkmark-circle"
                        size={14}
                        color={THEME.primary}
                      />
                      <Text style={styles.statusPillDoneText}>{t('완료')}</Text>
                    </View>
                  ) : isInProgress ? (
                    <View style={styles.statusPillProgress}>
                      <Ionicons
                        name="walk-outline"
                        size={14}
                        color={THEME.accent}
                      />
                      <Text style={styles.statusPillProgressText}>
                        {t('진행 중')}
                      </Text>
                    </View>
                  ) : isPlanned ? (
                    <View style={styles.statusPillPlanned}>
                      <Ionicons
                        name="bookmark"
                        size={13}
                        color={THEME.accent}
                      />
                      <Text style={styles.statusPillPlannedText}>{t('예정')}</Text>
                    </View>
                  ) : null}
                  {isSelected ? (
                    <View style={styles.selectedPill}>
                      <Text style={styles.selectedText}>{t('선택됨')}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.courseTextCol}>
                  <Text style={styles.courseTitle} numberOfLines={2}>
                    {course.title}
                  </Text>
                  <Text style={styles.courseSub} numberOfLines={2}>
                    {course.subtitle}
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="time-outline"
                      size={15}
                      color={THEME.inkMuted}
                    />
                    <Text style={styles.metaText}>
                      {t('{minutes}분', { minutes: course.totalWalkMinutes })}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="headset-outline"
                      size={15}
                      color={THEME.inkMuted}
                    />
                    <Text style={styles.metaText}>
                      {t('{n}개 스팟', { n: stops.length })}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={15}
                      color={THEME.inkMuted}
                    />
                    <Text style={styles.metaText}>
                      {stampedCount}/{stops.length}
                    </Text>
                  </View>
                </View>
              </>
            )}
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
              accessibilityRole="button"
              accessibilityLabel={t('뒤로 가기')}
            >
              <Ionicons name="chevron-back" size={22} color={THEME.ink} />
            </Pressable>
            <PageTitle title={t('코스 검색')} icon="route" />
            <Pressable
              onPress={() => { setStatusFilter(statusFilter === 'saved' ? null : 'saved'); setOpenFilter(null); }}
              accessibilityRole="button"
              accessibilityLabel={t('나의 코스')}
              style={({ pressed }) => [styles.myCourseBtn, pressed && styles.pressed]}
            >
              <Ionicons name="bookmark-outline" size={16} color={THEME.primary} />
              <Text style={styles.myCourseBtnText}>{t('나의코스')}</Text>
            </Pressable>
          </View>
        </View>

        {/* 검색: 탐색기 버튼을 눌렀을 때만 */}
        {searchOpen ? (
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={THEME.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('코스명, 지역, 키워드 검색')}
            placeholderTextColor={THEME.inkLight}
            accessibilityLabel={t('코스 검색')}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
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

        {/* 지역·테마·강도 / 반값·나의코스·탐색기 한 줄에 3개씩 */}
        <View style={styles.dropdownWrap}>
          <View style={styles.dropdownRow}>
            <Pressable
              onPress={() =>
                setOpenFilter(openFilter === 'region' ? null : 'region')
              }
              accessibilityRole="button"
              accessibilityLabel={t('지역별 선택, 현재 {value}', {
                value: labelWithCount(
                  regionFilter,
                  filterCounts.region[regionFilter] ?? 0
                ),
              })}
              accessibilityState={{ expanded: openFilter === 'region' }}
              style={({ pressed }) => [
                styles.dropdownBtn,
                openFilter === 'region' && styles.dropdownBtnOpen,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.dropdownLabel}>{t('지역')}</Text>
              <View style={styles.dropdownValueRow}>
              <Text
                style={[
                  styles.dropdownValue,
                  regionFilter !== '전체' && styles.dropdownValueActive,
                ]}
                numberOfLines={1}
              >
                {labelWithCount(
                  regionFilter,
                  filterCounts.region[regionFilter] ?? 0
                )}
              </Text>
              <Ionicons
                name={openFilter === 'region' ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={THEME.inkMuted}
              />
              </View>
            </Pressable>
            <Pressable
              onPress={() =>
                setOpenFilter(openFilter === 'theme' ? null : 'theme')
              }
              accessibilityRole="button"
              accessibilityLabel={t('테마별 선택, 현재 {value}', {
                value: labelWithCount(
                  themeFilter,
                  filterCounts.theme[themeFilter] ?? 0
                ),
              })}
              accessibilityState={{ expanded: openFilter === 'theme' }}
              style={({ pressed }) => [
                styles.dropdownBtn,
                openFilter === 'theme' && styles.dropdownBtnOpen,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.dropdownLabel}>{t('테마')}</Text>
              <View style={styles.dropdownValueRow}>
              <Text
                style={[
                  styles.dropdownValue,
                  themeFilter !== '전체' && styles.dropdownValueActive,
                ]}
                numberOfLines={1}
              >
                {labelWithCount(
                  themeFilter,
                  filterCounts.theme[themeFilter] ?? 0
                )}
              </Text>
              <Ionicons
                name={openFilter === 'theme' ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={THEME.inkMuted}
              />
              </View>
            </Pressable>
          <Pressable
            onPress={() =>
              setOpenFilter(
                openFilter === 'difficulty' ? null : 'difficulty'
              )
            }
            accessibilityRole="button"
            accessibilityLabel={t('걷는 강도 선택, 현재 {value}', {
              value: labelWithCount(
                difficultyFilter,
                filterCounts.difficulty[difficultyFilter] ?? 0
              ),
            })}
            accessibilityState={{ expanded: openFilter === 'difficulty' }}
            style={({ pressed }) => [
              styles.dropdownBtn,
              openFilter === 'difficulty' && styles.dropdownBtnOpen,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.dropdownLabel}>{t('강도')}</Text>
            <View style={styles.dropdownValueRow}>
            <Text
              style={[
                styles.dropdownValue,
                difficultyFilter !== '전체' && styles.dropdownValueActive,
              ]}
              numberOfLines={1}
            >
              {labelWithCount(
                difficultyFilter,
                filterCounts.difficulty[difficultyFilter] ?? 0
              )}
            </Text>
            <Ionicons
              name={
                openFilter === 'difficulty' ? 'chevron-up' : 'chevron-down'
              }
              size={16}
              color={THEME.inkMuted}
            />
            </View>
          </Pressable>
          <Pressable
            onPress={() =>
              setOpenFilter(openFilter === 'support' ? null : 'support')
            }
            accessibilityRole="button"
            accessibilityLabel={t('반값여행 선택')}
            accessibilityState={{ expanded: openFilter === 'support' }}
            style={({ pressed }) => [
              styles.dropdownBtn,
              openFilter === 'support' && styles.dropdownBtnOpen,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.dropdownLabel}>{t('반값')}</Text>
            <View style={styles.dropdownValueRow}>
            <Text
              style={[
                styles.dropdownValue,
                supportOnly && styles.dropdownValueActive,
              ]}
              numberOfLines={1}
            >
              {supportOnly
                ? t(
                    supportPeriod === 'open'
                      ? '신청중'
                      : supportPeriod === 'nextMonth'
                        ? '다음달'
                        : supportPeriod === 'preparing'
                          ? '준비중'
                          : '전체'
                  )
                : t('선택 안 함')}
            </Text>
            <Ionicons
              name={openFilter === 'support' ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={THEME.inkMuted}
            />
            </View>
          </Pressable>
          <Pressable
            onPress={() =>
              setOpenFilter(openFilter === 'status' ? null : 'status')
            }
            accessibilityRole="button"
            accessibilityLabel={t('나의 코스 선택, 현재 {value}', {
              value: statusFilter
                ? labelWithCount(
                    STATUS_FILTERS.find((s) => s.value === statusFilter)
                      ?.label ?? '담긴 코스',
                    statusCounts[statusFilter]
                  )
                : t('선택 안 함'),
            })}
            accessibilityState={{ expanded: openFilter === 'status' }}
            style={({ pressed }) => [
              styles.dropdownBtn,
              openFilter === 'status' && styles.dropdownBtnOpen,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.dropdownLabel}>{t('나의 코스')}</Text>
            <View style={styles.dropdownValueRow}>
            <Text
              style={[
                styles.dropdownValue,
                statusFilter !== null && styles.dropdownValueActive,
              ]}
              numberOfLines={1}
            >
              {statusFilter
                ? labelWithCount(
                    STATUS_FILTERS.find((s) => s.value === statusFilter)
                      ?.label ?? '담긴 코스',
                    statusCounts[statusFilter]
                  )
                : t('선택 안 함')}
            </Text>
            <Ionicons
              name={openFilter === 'status' ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={THEME.inkMuted}
            />
            </View>
          </Pressable>
          <Pressable
            onPress={() => setSearchOpen((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={t('검색 열기')}
            style={({ pressed }) => [styles.searchToggleBtn, pressed && styles.pressed]}
          >
            <Ionicons name="search" size={18} color={THEME.primary} />
          </Pressable>
          </View>
          {openFilter === 'region' ? (
            <View style={styles.dropdownPanel}>
              {REGION_FILTERS.map((region) => (
                <Chip
                  key={region}
                  label={labelWithCount(
                    region,
                    filterCounts.region[region] ?? 0
                  )}
                  selected={regionFilter === region}
                  onPress={() => {
                    setRegionFilter(region);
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
                  label={labelWithCount(
                    theme,
                    filterCounts.theme[theme] ?? 0
                  )}
                  selected={themeFilter === theme}
                  onPress={() => {
                    setThemeFilter(theme);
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
                  label={labelWithCount(
                    difficulty,
                    filterCounts.difficulty[difficulty] ?? 0
                  )}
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
                { value: 'nextMonth', label: '다음달' },
                { value: 'preparing', label: '준비중' },
              ] as const).map((item) => (
                <Chip
                  key={item.value}
                  label={labelWithCount(
                    item.label,
                    supportPeriodCounts[item.value]
                  )}
                  selected={supportOnly && supportPeriod === item.value}
                  onPress={() => {
                    setSupportOnly(true);
                    setSupportPeriod(item.value);
                    setOpenFilter(null);
                  }}
                />
              ))}
              <View style={styles.dateRow}>
                <Text style={styles.dateLabel}>{t('여행기간')}</Text>
                <DateField value={travelFrom} onChange={(v) => { setTravelFrom(v); setSupportOnly(true); }} />
                <Text>~</Text>
                <DateField value={travelTo} onChange={(v) => { setTravelTo(v); setSupportOnly(true); }} />
              </View>
              <View style={styles.dateRow}>
                <Text style={styles.dateLabel}>{t('신청기간')}</Text>
                <DateField value={applyFrom} onChange={(v) => { setApplyFrom(v); setSupportOnly(true); }} />
                <Text>~</Text>
                <DateField value={applyTo} onChange={(v) => { setApplyTo(v); setSupportOnly(true); }} />
              </View>
            </View>
          ) : null}
          {openFilter === 'status' ? (
            <View style={styles.dropdownPanel}>
              {STATUS_FILTERS.map((status) => (
                <Chip
                  key={status.value}
                  label={labelWithCount(
                    status.label,
                    statusCounts[status.value]
                  )}
                  selected={statusFilter === status.value}
                  onPress={() => {
                    // 고른 구분을 다시 누르면 선택을 풀어 전체 코스를 본다.
                    setStatusFilter(
                      statusFilter === status.value ? null : status.value
                    );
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
        {/* 코스 목록: 필터 없으면 2열 그리드, 필터 걸리면 가로 슬라이드 */}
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
              message={t('지역이나 테마를 바꿔 다시 살펴보세요.')}
              actionLabel={t('필터 초기화')}
              onAction={resetFilters}
            />
          )
        ) : hasFilter ? (
          <View key={filterKey} style={styles.carouselWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={carouselInterval}
              decelerationRate="fast"
              scrollEventThrottle={16}
              contentContainerStyle={[
                styles.carouselContent,
                { paddingHorizontal: carouselSidePadding },
              ]}
              onScroll={(e) => {
                const idx = Math.round(
                  e.nativeEvent.contentOffset.x / carouselInterval
                );
                const clamped = Math.max(
                  0,
                  Math.min(filtered.length - 1, idx)
                );
                if (clamped !== activeSlide) setActiveSlide(clamped);
              }}
              onMomentumScrollEnd={(e) => {
                const idx = Math.round(
                  e.nativeEvent.contentOffset.x / carouselInterval
                );
                setActiveSlide(
                  Math.max(0, Math.min(filtered.length - 1, idx))
                );
              }}
            >
              {filtered.map((bundle, idx) =>
                renderCourseCard(bundle, idx, 'carousel')
              )}
            </ScrollView>
            <View style={styles.carouselIndicator} pointerEvents="none">
              {filtered.length <= 12 ? (
                filtered.map((bundle, i) => (
                  <View
                    key={bundle.course.id}
                    style={[
                      styles.carouselDot,
                      i === activeSlide && styles.carouselDotActive,
                    ]}
                  />
                ))
              ) : (
                <Text style={styles.carouselCount}>
                  {activeSlide + 1} / {filtered.length}
                </Text>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.gridList}>
            {filtered.map((bundle, idx) =>
              renderCourseCard(bundle, idx, 'grid')
            )}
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
    width: 44,
    height: 44,
    marginLeft: -SPACE.sm,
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
  myCourseBtn: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card,
  },
  myCourseBtnText: { fontFamily: FONT.sans, fontWeight: '700', color: THEME.primary },
  searchToggleBtn: {
    flexBasis: '31%', flexGrow: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 12,
    borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card,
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
    fontSize: 11,
    lineHeight: 14,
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
    fontSize: 12,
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
  carouselWrap: { gap: SPACE.md },
  carouselContent: { gap: SPACE.md },
  carouselIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 18,
  },
  carouselDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.border,
  },
  carouselDotActive: {
    width: 16,
    backgroundColor: THEME.primary,
  },
  carouselCount: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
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
  courseCardDimmed: { opacity: 0.72 },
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
