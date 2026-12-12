import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import { AudioEqualizer, StaggerCard } from '@/components/BouncyMotion';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Chip, EmptyState, PageTitle, SegmentedControl } from '@/components/ui';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { REGION_FILTERS, THEME_FILTERS } from '@/data/courses';
import type {
  CourseInfo,
  CourseRegionCategory,
  CourseTheme,
} from '@/types/heritage';

type CourseStatusFilter = 'all' | 'planned' | 'in_progress' | 'completed';
// 기존 '컨셉' 칩은 코스 데이터에 대응 필드가 없어 실제로 거르지 못했다.
// 실제 필드인 difficulty(걷는 강도)로 바꿔 목록을 거르게 연결한다.
type DifficultyFilter = '전체' | CourseInfo['difficulty'];

const DIFFICULTY_FILTERS: DifficultyFilter[] = [
  '전체',
  '가벼운 산책',
  '보통 답사',
  '심화 코스',
];

/**
 * 지역 분류 정규화.
 * 홈 타일은 '경상'처럼 표준 분류를 넘기는데, 코스 데이터의
 * regionCategory에는 '부산·경상'·'경주·신라'·'경상도' 같은 비표준 값이나
 * '기타'가 들어 있어 단순 일치 비교로는 경상 코스가 0건이 됐다.
 * 표준 분류가 아니면 region·제목의 지명으로 표준 분류를추정한다.
 */
const REGION_ALIASES: [CourseRegionCategory, string[]][] = [
  [
    '경상',
    [
      '경상',
      '부산',
      '경주',
      '대구',
      '울산',
      '경북',
      '경남',
      '신라',
      '안동',
      '포항',
      '진주',
      '통영',
      '합천',
      '영주',
      '김해',
      '밀양',
    ],
  ],
  ['서울·경기', ['서울', '경기', '인천', '수원', '강화', '파주', '남양주', '성남']],
  [
    '전라',
    ['전라', '광주', '전남', '전북', '순천', '전주', '해남', '담양', '보성', '승주', '익산'],
  ],
  ['충청', ['충청', '대전', '세종', '충남', '충북', '공주', '부여', '청주', '보은']],
  ['강원·제주', ['강원', '제주', '강릉', '속초', '춘천', '원주']],
];

const THEME_ALIASES: [CourseTheme, string[]][] = [
  ['산사·불교', ['산사', '불교', '사찰', '절']],
  ['고궁·왕실', ['고궁', '왕실', '궁궐', '궁']],
  ['서원·유교', ['서원', '유교', '향교']],
  ['성곽·마을', ['성곽', '마을', '읍성', '산성']],
];

function normalizeRegionCategory(
  rawCategory: string | undefined,
  rawRegion?: string,
  title?: string
): CourseRegionCategory {
  const category = (rawCategory ?? '').trim();
  if (
    category !== '기타' &&
    REGION_FILTERS.includes(category as CourseRegionCategory)
  ) {
    return category as CourseRegionCategory;
  }
  const haystack = `${category} ${rawRegion ?? ''} ${title ?? ''}`;
  for (const [canonical, aliases] of REGION_ALIASES) {
    if (aliases.some((alias) => haystack.includes(alias))) return canonical;
  }
  return '기타';
}

/** 홈에서 넘어오는 지역 파라미터('부산·경상', '경주·신라' 등)도 표준 분류로 맞춘다. */
function normalizeRegionParam(
  param: string | undefined
): '전체' | CourseRegionCategory {
  if (!param || param === '전체') return '전체';
  const normalized = normalizeRegionCategory(param, param);
  return normalized;
}

function normalizeTheme(
  rawTheme: string | undefined,
  title?: string
): CourseTheme | null {
  const theme = (rawTheme ?? '').trim();
  if (THEME_FILTERS.includes(theme as CourseTheme)) return theme as CourseTheme;
  const haystack = `${theme} ${title ?? ''}`;
  for (const [canonical, aliases] of THEME_ALIASES) {
    if (aliases.some((alias) => haystack.includes(alias))) return canonical;
  }
  return null;
}

function normalizeThemeParam(param: string | undefined): '전체' | CourseTheme {
  if (!param || param === '전체') return '전체';
  return normalizeTheme(param) ?? '전체';
}

export default function ExploreCoursesScreen() {
  const {
    allCourses,
    activeBundle,
    selectCourse,
    deleteCustomCourse,
    stamps,
    coursePlans,
    toggleCoursePlanned,
    toggleCourseCompleted,
    speakingId,
    speakHeritage,
  } = useDocent();

  const params = useLocalSearchParams<{
    region?: string;
    theme?: string;
    status?: string;
  }>();

  const paramKey = `${params.region ?? ''}|${params.theme ?? ''}|${params.status ?? ''}`;
  const [lastParamKey, setLastParamKey] = useState('');

  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>('all');
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>('전체');
  const [regionFilter, setRegionFilter] = useState<
    '전체' | CourseRegionCategory
  >('전체');
  const [themeFilter, setThemeFilter] = useState<'전체' | CourseTheme>('전체');
  const [query, setQuery] = useState('');

  if (paramKey !== lastParamKey) {
    setLastParamKey(paramKey);
    if (params.region || params.theme || params.status) {
      setStatusFilter(
        params.status === 'planned' ||
          params.status === 'in_progress' ||
          params.status === 'completed'
          ? params.status
          : 'all'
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
    let planned = 0;
    let inProgress = 0;
    let completed = 0;
    for (const { course, stops } of allCourses) {
      const stampedCount = stops.filter((s) => stamps[s.id]).length;
      const manual = coursePlans[course.id];
      const isCompleted =
        manual === 'completed' ||
        (stops.length > 0 && stampedCount >= stops.length);
      const isInProgress = !isCompleted && stampedCount > 0;
      const isPlanned = !isCompleted && manual === 'planned';
      if (isCompleted) completed += 1;
      else if (isInProgress) inProgress += 1;
      if (isPlanned) planned += 1;
    }
    return {
      all: allCourses.length,
      planned,
      in_progress: inProgress,
      completed,
    };
  }, [allCourses, coursePlans, stamps]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCourses.filter(({ course, stops }) => {
      const stampedCount = stops.filter((s) => stamps[s.id]).length;
      const manual = coursePlans[course.id];
      const isCompleted =
        manual === 'completed' ||
        (stops.length > 0 && stampedCount >= stops.length);
      const isInProgress = !isCompleted && stampedCount > 0;
      const isPlanned = !isCompleted && manual === 'planned';

      if (statusFilter === 'planned' && !isPlanned) return false;
      if (statusFilter === 'in_progress' && !isInProgress) return false;
      if (statusFilter === 'completed' && !isCompleted) return false;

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
        normalizeTheme(course.theme, course.title) !== themeFilter
      ) {
        return false;
      }
      if (
        difficultyFilter !== '전체' &&
        course.difficulty !== difficultyFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay =
        `${course.title} ${course.subtitle} ${course.region} ${course.theme} ${course.difficulty}`.toLowerCase();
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
    themeFilter,
  ]);

  const handleSelectCourse = (courseId: string) => {
    selectCourse(courseId);
    router.push({ pathname: '/course-start', params: { courseId } });
  };

  const handleDeleteCustom = (courseId: string, title: string) => {
    Alert.alert('관리자 코스 삭제', `"${title}" 코스를 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => deleteCustomCourse(courseId),
      },
    ]);
  };

  const resetFilters = () => {
    setStatusFilter('all');
    setDifficultyFilter('전체');
    setRegionFilter('전체');
    setThemeFilter('전체');
    setQuery('');
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.inner}>
        {/* 머리글 */}
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="뒤로 가기"
            >
              <Ionicons name="chevron-back" size={22} color={THEME.ink} />
            </Pressable>
            <PageTitle title="답사 코스 고르기" icon="route" />
          </View>
          <Text style={styles.headerSub}>
            원하는 코스를 예정 목록에 담고, 진행·완료 내역을 한눈에 관리하세요.
          </Text>
        </View>

        {/* 상태 필터 */}
        <SegmentedControl
          options={[
            { value: 'all', label: `전체 ${statusCounts.all}` },
            { value: 'planned', label: `예정 ${statusCounts.planned}` },
            {
              value: 'in_progress',
              label: `진행 중 ${statusCounts.in_progress}`,
            },
            { value: 'completed', label: `완료 ${statusCounts.completed}` },
          ]}
          value={statusFilter}
          onChange={setStatusFilter}
        />

        {/* 검색 */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={THEME.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="코스명, 지역, 키워드 검색"
            placeholderTextColor={THEME.inkLight}
            accessibilityLabel="코스 검색"
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              style={({ pressed }) => [
                styles.searchClear,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close-circle" size={20} color={THEME.inkMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* 지역 필터 */}
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>지역별</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {REGION_FILTERS.map((region) => (
              <Chip
                key={region}
                label={region}
                selected={regionFilter === region}
                onPress={() => setRegionFilter(region)}
              />
            ))}
          </ScrollView>
        </View>

        {/* 테마 필터 */}
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>테마별</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {THEME_FILTERS.map((theme) => (
              <Chip
                key={theme}
                label={theme}
                selected={themeFilter === theme}
                onPress={() => setThemeFilter(theme)}
              />
            ))}
          </ScrollView>
        </View>

        {/* 걷는 강도 필터 (기존 컨셉 칩을 실제 데이터 필드로 연결) */}
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>걷는 강도</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {DIFFICULTY_FILTERS.map((difficulty) => (
              <Chip
                key={difficulty}
                label={difficulty}
                selected={difficultyFilter === difficulty}
                onPress={() => setDifficultyFilter(difficulty)}
              />
            ))}
          </ScrollView>
        </View>

        {/* 코스 목록 */}
        <View style={styles.list}>
          {filtered.map((bundle, idx) => {
            const { course, stops } = bundle;
            const isSelected = activeBundle.course.id === course.id;
            const stampedCount = stops.filter((s) => stamps[s.id]).length;
            const { isCompleted, isInProgress, isPlanned } =
              getEffectiveStatus(course.id, stampedCount, stops.length);
            const regionLabel = normalizeRegionCategory(
              course.regionCategory,
              course.region,
              course.title
            );
            const isSpeaking = speakingId === bundle.intro.id;

            return (
              <StaggerCard key={course.id} index={idx}>
                <Pressable
                  onPress={() => handleSelectCourse(course.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${course.title} 코스 열기`}
                  style={({ pressed }) => [
                    styles.courseCard,
                    isSelected && styles.courseCardActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <SpotPhotoCard
                    imageUrl={course.coverImageUrl}
                    caption={`${course.region} · ${course.theme}`}
                    height={160}
                    onPress={() => handleSelectCourse(course.id)}
                  />

                  <View style={styles.badgesRow}>
                    <View style={styles.tagPill}>
                      <Text style={styles.tagText}>{regionLabel}</Text>
                    </View>
                    <View style={styles.tagPillWarm}>
                      <Text style={styles.tagTextWarm}>{course.difficulty}</Text>
                    </View>
                    {isCompleted ? (
                      <View style={styles.statusPillDone}>
                        <Ionicons
                          name="checkmark-circle"
                          size={14}
                          color={THEME.primary}
                        />
                        <Text style={styles.statusPillDoneText}>완료</Text>
                      </View>
                    ) : isInProgress ? (
                      <View style={styles.statusPillProgress}>
                        <Ionicons
                          name="walk-outline"
                          size={14}
                          color={THEME.accent}
                        />
                        <Text style={styles.statusPillProgressText}>
                          진행 중
                        </Text>
                      </View>
                    ) : isPlanned ? (
                      <View style={styles.statusPillPlanned}>
                        <Ionicons
                          name="bookmark"
                          size={13}
                          color={THEME.accent}
                        />
                        <Text style={styles.statusPillPlannedText}>예정</Text>
                      </View>
                    ) : null}
                    {isSelected ? (
                      <View style={styles.selectedPill}>
                        <Text style={styles.selectedText}>선택됨</Text>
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
                        {course.totalWalkMinutes}분
                      </Text>
                    </View>
                    <View style={styles.metaItem}>
                      <Ionicons
                        name="headset-outline"
                        size={15}
                        color={THEME.inkMuted}
                      />
                      <Text style={styles.metaText}>{stops.length}개 스팟</Text>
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

                  <View style={styles.cardFooter}>
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        speakHeritage(bundle.intro);
                      }}
                      hitSlop={2}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isSpeaking ? '미리듣기 멈추기' : '미리듣기'
                      }
                      style={({ pressed }) => [
                        styles.previewCircleBtn,
                        isSpeaking && styles.previewCircleBtnActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      {isSpeaking ? (
                        <AudioEqualizer active color={THEME.onPrimary} />
                      ) : (
                        <Ionicons
                          name="play"
                          size={16}
                          color={THEME.onPrimary}
                        />
                      )}
                    </Pressable>

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        toggleCoursePlanned(course.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isPlanned ? '예정 목록에서 빼기' : '예정 목록에 담기'
                      }
                      accessibilityState={{ selected: isPlanned }}
                      style={({ pressed }) => [
                        styles.toggleBtn,
                        isPlanned && styles.planToggleBtnActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name={isPlanned ? 'bookmark' : 'bookmark-outline'}
                        size={15}
                        color={isPlanned ? THEME.onAccent : THEME.accent}
                      />
                      <Text
                        style={[
                          styles.toggleText,
                          isPlanned && styles.toggleTextActive,
                        ]}
                      >
                        예정
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        toggleCourseCompleted(course.id);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isCompleted ? '완료 표시 지우기' : '완료로 표시하기'
                      }
                      accessibilityState={{ selected: isCompleted }}
                      style={({ pressed }) => [
                        styles.toggleBtn,
                        isCompleted && styles.doneToggleBtnActive,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Ionicons
                        name={
                          isCompleted
                            ? 'checkmark-circle'
                            : 'checkmark-circle-outline'
                        }
                        size={15}
                        color={isCompleted ? THEME.onPrimary : THEME.primary}
                      />
                      <Text
                        style={[
                          styles.toggleText,
                          isCompleted && styles.toggleTextActive,
                        ]}
                      >
                        완료
                      </Text>
                    </Pressable>

                    {course.isCustom ? (
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          handleDeleteCustom(course.id, course.title);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${course.title} 코스 삭제`}
                        style={({ pressed }) => [
                          styles.deleteBtn,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color={THEME.danger}
                        />
                      </Pressable>
                    ) : null}

                    <View style={styles.startBtn}>
                      <Text style={styles.startBtnText}>도슨트 시작</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={15}
                        color={THEME.onPrimary}
                      />
                    </View>
                  </View>
                </Pressable>
              </StaggerCard>
            );
          })}

          {filtered.length === 0 ? (
            <EmptyState
              icon="leaf-outline"
              title="조건에 맞는 답사 코스가 없습니다"
              message="지역이나 테마를 바꿔 다시 살펴보세요."
              actionLabel="필터 초기화"
              onAction={resetFilters}
            />
          ) : null}
        </View>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: {
    padding: SPACE.lg,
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
  headerSub: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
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
  filterGroup: { gap: SPACE.sm },
  filterLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  chipRow: { gap: SPACE.sm, paddingRight: SPACE.sm, paddingVertical: 2 },
  list: { gap: SPACE.lg },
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
  cardFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingTop: SPACE.md,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  previewCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCircleBtnActive: { backgroundColor: THEME.accent },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  planToggleBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  doneToggleBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  toggleText: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  toggleTextActive: { color: THEME.onPrimary },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 44,
    marginLeft: 'auto',
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primary,
  },
  startBtnText: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
});
