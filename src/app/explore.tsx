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
import {
  AudioEqualizer,
  BouncyPressable,
  StaggerCard,
} from '@/components/BouncyMotion';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { REGION_FILTERS, THEME_FILTERS } from '@/data/courses';
import { CourseRegionCategory, CourseTheme } from '@/types/heritage';

type CourseStatusFilter = 'all' | 'planned' | 'in_progress' | 'completed';
type ConceptFilter =
  | '전체'
  | '🔥 요즘 급발진 핫플'
  | '👑 남들도 다 걸어본 길'
  | '🍂 지금 이 바람에 딱'
  | '🧭 꼬마 탐험대'
  | '✈️ 여권 없이 세계산책';

const CONCEPT_FILTERS: ConceptFilter[] = [
  '전체',
  '🔥 요즘 급발진 핫플',
  '👑 남들도 다 걸어본 길',
  '🍂 지금 이 바람에 딱',
  '🧭 꼬마 탐험대',
  '✈️ 여권 없이 세계산책',
];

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
  const [conceptFilter, setConceptFilter] = useState<ConceptFilter>('전체');
  const [regionFilter, setRegionFilter] = useState<'전체' | CourseRegionCategory>(
    '전체'
  );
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
      setRegionFilter(
        params.region &&
          REGION_FILTERS.includes(params.region as '전체' | CourseRegionCategory)
          ? (params.region as '전체' | CourseRegionCategory)
          : '전체'
      );
      setThemeFilter(
        params.theme &&
          THEME_FILTERS.includes(params.theme as '전체' | CourseTheme)
          ? (params.theme as '전체' | CourseTheme)
          : '전체'
      );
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

      if (regionFilter !== '전체' && course.regionCategory !== regionFilter) {
        return false;
      }
      if (themeFilter !== '전체' && course.theme !== themeFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${course.title} ${course.subtitle} ${course.region} ${course.theme}`.toLowerCase();
      return hay.includes(q);
    });
  }, [allCourses, coursePlans, query, regionFilter, stamps, statusFilter, themeFilter]);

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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Intro Bar */}
      <View style={styles.headerCard}>
        <View style={styles.headerTextCol}>
          <Text style={styles.headerTitle}>답사 코스 고르기</Text>
          <Text style={styles.headerSub}>
            원하는 코스를 예정 목록에 담고, 진행·완료 내역을 한눈에 관리하세요.
          </Text>
        </View>

        {/* My Course Status Filter (전체 / 예정 / 진행 중 / 완료) */}
        <View style={styles.statusTabRow}>
          {(
            [
              { key: 'all', label: '전체', count: statusCounts.all },
              { key: 'planned', label: '예정', count: statusCounts.planned },
              {
                key: 'in_progress',
                label: '진행 중',
                count: statusCounts.in_progress,
              },
              { key: 'completed', label: '완료', count: statusCounts.completed },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setStatusFilter(tab.key)}
                style={[styles.statusTab, active && styles.statusTabActive]}
              >
                <Text
                  style={[
                    styles.statusTabText,
                    active && styles.statusTabTextActive,
                  ]}
                >
                  {tab.label} {tab.count}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={17} color={THEME.inkLight} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="코스명, 지역, 키워드 검색..."
            placeholderTextColor={THEME.inkLight}
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={17} color={THEME.inkLight} />
            </Pressable>
          ) : null}
        </View>

        {/* Primary Concept Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {CONCEPT_FILTERS.map((concept) => {
            const active = conceptFilter === concept;
            return (
              <Pressable
                key={concept}
                onPress={() => setConceptFilter(concept)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {concept}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Compact Region Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {REGION_FILTERS.map((region) => {
            const active = regionFilter === region;
            return (
              <Pressable
                key={region}
                onPress={() => setRegionFilter(region)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {region}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Theme Filter */}
        <Text style={styles.filterLabel}>테마별</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {THEME_FILTERS.map((theme) => {
            const active = themeFilter === theme;
            return (
              <Pressable
                key={theme}
                onPress={() => setThemeFilter(theme)}
                style={[styles.filterChip, active && styles.filterChipThemeActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {theme}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Course Cards */}
      <View style={styles.list}>
        {filtered.map((bundle, idx) => {
          const { course, stops } = bundle;
          const isSelected = activeBundle.course.id === course.id;
          const stampedCount = stops.filter((s) => stamps[s.id]).length;
          const { isCompleted, isInProgress, isPlanned } = getEffectiveStatus(
            course.id,
            stampedCount,
            stops.length
          );

          return (
            <StaggerCard key={course.id} index={idx}>
            <Pressable
              onPress={() => handleSelectCourse(course.id)}
              style={[styles.courseCard, isSelected && styles.courseCardActive]}
            >
              <SpotPhotoCard
                imageUrl={course.coverImageUrl}
                caption={`${course.region} · ${course.theme}`}
                height={160}
                onPress={() => handleSelectCourse(course.id)}
              />

              <View style={styles.badgesRow}>
                <View style={styles.tagPill}>
                  <Text style={styles.tagText}>{course.regionCategory}</Text>
                </View>
                {isCompleted ? (
                  <View style={styles.statusPillDone}>
                    <Text style={styles.statusPillDoneText}>✓ 완료</Text>
                  </View>
                ) : isInProgress ? (
                  <View style={styles.statusPillProgress}>
                    <Text style={styles.statusPillProgressText}>● 진행 중</Text>
                  </View>
                ) : isPlanned ? (
                  <View style={styles.statusPillPlanned}>
                    <Text style={styles.statusPillPlannedText}>★ 예정</Text>
                  </View>
                ) : null}
                {isSelected ? (
                  <View style={styles.selectedPill}>
                    <Text style={styles.selectedText}>선택됨</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.courseTitle} numberOfLines={2}>
                {course.title}
              </Text>
              <Text style={styles.courseSub} numberOfLines={2}>
                {course.subtitle}
              </Text>

              <View style={styles.cardFooter}>
                <Text style={styles.metaText}>
                  ⏱ {course.totalWalkMinutes}분 · 🎧 {stops.length}개 스팟 · ✓{' '}
                  {stampedCount}/{stops.length}
                </Text>

                <View style={styles.footerRight}>
                  <BouncyPressable
                    onPress={(e) => {
                      e.stopPropagation();
                      speakHeritage(bundle.intro);
                    }}
                    style={[
                      styles.previewCircleBtn,
                      speakingId === bundle.intro.id &&
                        styles.previewCircleBtnActive,
                    ]}
                    accessibilityLabel="미리듣기"
                  >
                    {speakingId === bundle.intro.id ? (
                      <AudioEqualizer active color="#FFFFFF" />
                    ) : (
                      <Ionicons name="play" size={14} color="#FFFFFF" />
                    )}
                  </BouncyPressable>

                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      toggleCoursePlanned(course.id);
                    }}
                    style={[
                      styles.planToggleBtn,
                      isPlanned && styles.planToggleBtnActive,
                    ]}
                  >
                    <Ionicons
                      name={isPlanned ? 'bookmark' : 'bookmark-outline'}
                      size={14}
                      color={isPlanned ? '#FFFFFF' : THEME.accent}
                    />
                    <Text
                      style={[
                        styles.planToggleText,
                        isPlanned && styles.planToggleTextActive,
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
                    style={[
                      styles.planToggleBtn,
                      isCompleted && styles.doneToggleBtnActive,
                    ]}
                  >
                    <Ionicons
                      name={isCompleted ? 'checkmark-circle' : 'checkmark-circle-outline'}
                      size={14}
                      color={isCompleted ? '#FFFFFF' : THEME.primary}
                    />
                    <Text
                      style={[
                        styles.planToggleText,
                        isCompleted && styles.planToggleTextActive,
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
                      style={styles.deleteBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={15}
                        color={THEME.danger}
                      />
                    </Pressable>
                  ) : null}

                  <View style={styles.startBtn}>
                    <Text style={styles.startBtnText}>도슨트 시작</Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </View>
                </View>
              </View>
            </Pressable>
            </StaggerCard>
          );
        })}

        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              선택한 조건에 맞는 답사 코스가 없습니다.
            </Text>
            <Pressable
              onPress={() => {
                setStatusFilter('all');
                setConceptFilter('전체');
                setRegionFilter('전체');
                setThemeFilter('전체');
                setQuery('');
              }}
              style={styles.resetFilterBtn}
            >
              <Text style={styles.resetFilterText}>필터 초기화</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 30,
  },
  headerCard: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
  },
  headerTextCol: {
    gap: 2,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.ink,
  },
  headerSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 3,
    lineHeight: 17,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.cardWarm,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: THEME.ink,
    paddingVertical: 2,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.inkMuted,
    marginTop: 2,
  },
  chipRow: {
    gap: 7,
    paddingRight: 8,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  filterChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  filterChipThemeActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  list: {
    gap: 14,
  },
  courseCard: {
    backgroundColor: THEME.card,
    borderRadius: 22,
    padding: 20,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  courseCardActive: {
    borderColor: THEME.primary,
    borderWidth: 1.5,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  tagPillWarm: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagTextWarm: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.accent,
  },
  tagPillMuted: {
    backgroundColor: THEME.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagTextMuted: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  tagPillGold: {
    backgroundColor: THEME.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tagTextGold: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.gold,
  },
  selectedPill: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  selectedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  courseTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: THEME.ink,
    letterSpacing: -0.3,
  },
  courseSub: {
    fontSize: 14,
    lineHeight: 20,
    color: THEME.inkMuted,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.bg,
  },
  metaText: {
    fontSize: 12,
    color: THEME.inkMuted,
    fontWeight: '600',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteBtn: {
    padding: 7,
    borderRadius: 9,
    backgroundColor: '#FFF3F3',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  startBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    padding: 28,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: THEME.inkMuted,
  },
  resetFilterBtn: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  resetFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  statusTabRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  statusTab: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statusTabActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  statusTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  statusTabTextActive: {
    color: '#FFFFFF',
  },
  statusPillDone: {
    backgroundColor: '#E5F3E8',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  statusPillDoneText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  statusPillProgress: {
    backgroundColor: '#FFF4E0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  statusPillProgressText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B86B00',
  },
  statusPillPlanned: {
    backgroundColor: '#F3ECE1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  statusPillPlannedText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.accent,
  },
  planToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  planToggleBtnActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  doneToggleBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  planToggleText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  planToggleTextActive: {
    color: '#FFFFFF',
  },
  previewCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCircleBtnActive: {
    backgroundColor: THEME.danger,
  },
});
