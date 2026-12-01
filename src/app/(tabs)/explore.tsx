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
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { REGION_FILTERS, THEME_FILTERS } from '@/data/courses';
import { CourseRegionCategory, CourseTheme } from '@/types/heritage';

export default function ExploreCoursesScreen() {
  const { allCourses, activeBundle, selectCourse, deleteCustomCourse, stamps } =
    useDocent();

  const [regionFilter, setRegionFilter] = useState<'전체' | CourseRegionCategory>(
    '전체'
  );
  const [themeFilter, setThemeFilter] = useState<'전체' | CourseTheme>('전체');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allCourses.filter(({ course }) => {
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
  }, [allCourses, query, regionFilter, themeFilter]);

  const handleSelectCourse = (courseId: string) => {
    selectCourse(courseId);
    router.push('/live');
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
            지역·테마별로 코스를 선택하면 바로 현장 도슨트가 시작됩니다.
          </Text>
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

        {/* Region Filter */}
        <Text style={styles.filterLabel}>지역별</Text>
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
        {filtered.map((bundle) => {
          const { course, stops } = bundle;
          const isSelected = activeBundle.course.id === course.id;
          const stampedCount = stops.filter((s) => stamps[s.id]).length;

          return (
            <Pressable
              key={course.id}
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
                <View style={styles.tagPillWarm}>
                  <Text style={styles.tagTextWarm}>{course.theme}</Text>
                </View>
                <View style={styles.tagPillMuted}>
                  <Text style={styles.tagTextMuted}>{course.difficulty}</Text>
                </View>
                {course.isCustom ? (
                  <View style={styles.tagPillGold}>
                    <Text style={styles.tagTextGold}>관리자 등록</Text>
                  </View>
                ) : null}
                {isSelected ? (
                  <View style={styles.selectedPill}>
                    <Text style={styles.selectedText}>현재 선택됨</Text>
                  </View>
                ) : null}
              </View>

              <Text style={styles.courseTitle}>{course.title}</Text>
              <Text style={styles.courseSub}>{course.subtitle}</Text>

              <View style={styles.cardFooter}>
                <Text style={styles.metaText}>
                  스팟 {stops.length}곳 · 약 {course.totalWalkMinutes}분 · 스탬프{' '}
                  {stampedCount}/{stops.length}
                </Text>

                <View style={styles.footerRight}>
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
          );
        })}

        {filtered.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              선택한 조건에 맞는 답사 코스가 없습니다.
            </Text>
            <Pressable
              onPress={() => {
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
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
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
    fontSize: 17,
    fontWeight: '800',
    color: THEME.ink,
  },
  courseSub: {
    fontSize: 13,
    lineHeight: 19,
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
});
