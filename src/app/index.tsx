import React, { useState } from 'react';
import {
  Dimensions,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';
import { PersonaChips } from '@/components/PersonaChips';
import { useDocent } from '@/context/DocentContext';

const FALLBACK_COURSE_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const CARD_WIDTH = Math.min(404, Dimensions.get('window').width - 36);

const REGION_TILES = [
  {
    key: 'seoul',
    label: '서울·경기',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg/640px-Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg',
  },
  {
    key: 'gyeongsang',
    label: '부산·경상',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg/640px-Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg',
  },
  {
    key: 'chungcheong',
    label: '경주·신라',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/640px-Dabotap_02.jpg',
  },
  {
    key: 'jeolla',
    label: '전라·산사',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Seonamsa_Seungseongyo_11-06765.JPG/640px-Seonamsa_Seungseongyo_11-06765.JPG',
  },
];

const THEME_TILES = [
  {
    key: 'temple',
    label: '산사·불교',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Seonamsa_Seungseongyo_11-06765.JPG/640px-Seonamsa_Seungseongyo_11-06765.JPG',
  },
  {
    key: 'palace',
    label: '고궁·왕실',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg/640px-Gyeongbokgung_Palace%2C_Seoul%2C_South_Korea.jpg',
  },
  {
    key: 'seowon',
    label: '서원·유교',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/640px-Dabotap_02.jpg',
  },
  {
    key: 'fortress',
    label: '성곽·마을',
    image:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg/640px-Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg',
  },
];

export default function MainHomeScreen() {
  const [browseMode, setBrowseMode] = useState<'region' | 'theme'>('region');
  const {
    allCourses,
    activeBundle,
    selectCourse,
    stamps,
    coursePlans,
    persona,
    setPersona,
  } = useDocent();

  const recommended =
    allCourses.length > 0 ? allCourses.slice(0, 5) : [activeBundle];

  const totalStampsCount = Object.keys(stamps).length;
  const plannedCount = Object.values(coursePlans).filter(
    (s) => s === 'planned'
  ).length;
  const completedCount = allCourses.filter(({ course, stops }) => {
    const done = stops.filter((s) => stamps[s.id]).length;
    return (
      coursePlans[course.id] === 'completed' ||
      (stops.length > 0 && done >= stops.length)
    );
  }).length;

  const activeStamped = activeBundle.stops.filter((s) => stamps[s.id]).length;

  const allSpotsFlat = allCourses.flatMap((b) =>
    b.stops.map((spot) => ({ courseTitle: b.course.title, spot }))
  );
  const dailySpotEntry =
    allSpotsFlat.length > 0
      ? allSpotsFlat[new Date().getDate() % allSpotsFlat.length]
      : null;

  const handleOpenCourse = (courseId: string) => {
    if (courseId && courseId !== 'loading') {
      selectCourse(courseId);
    }
    router.push('/live');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navigation Header */}
        <View style={styles.topHeader}>
          <View style={styles.brandRow}>
            <View style={styles.brandIconWrap}>
              <Ionicons name="home" size={18} color="#2E4739" />
            </View>
            <Text style={styles.brandTitle}>문화유산 도슨트</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/explore')}
              style={styles.headerIconBtn}
              accessibilityLabel="코스 검색"
            >
              <Ionicons name="search-outline" size={22} color="#1F2421" />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notes')}
              style={styles.headerIconBtn}
              accessibilityLabel="내 정보 및 설정"
            >
              <Ionicons name="person-circle-outline" size={24} color="#1F2421" />
            </Pressable>
          </View>
        </View>

        {/* Recommended Courses Carousel (max 5, horizontal swipe) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>추천 답사 코스</Text>
            <Pressable
              onPress={() => router.push('/explore')}
              style={styles.moreBtn}
            >
              <Text style={styles.moreText}>더보기</Text>
              <Ionicons name="chevron-forward" size={14} color={THEME.inkMuted} />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH + 12}
            decelerationRate="fast"
            contentContainerStyle={styles.carouselContent}
          >
            {recommended.map((bundle, idx) => {
              const c = bundle.course;
              const img = c.coverImageUrl || FALLBACK_COURSE_IMAGE;
              return (
                <Pressable
                  key={c.id || idx}
                  onPress={() => handleOpenCourse(c.id)}
                  style={[styles.featuredCard, { width: CARD_WIDTH }]}
                >
                  <ImageBackground
                    source={{ uri: img }}
                    style={styles.featuredBg}
                    imageStyle={styles.featuredBgImage}
                  >
                    <View style={styles.featuredScrim}>
                      <View style={styles.popularBadge}>
                        <Ionicons name="star" size={12} color="#FFFFFF" />
                        <Text style={styles.popularBadgeText}>
                          {idx === 0 ? '인기 코스' : `추천 ${idx + 1}`}
                        </Text>
                      </View>

                      <View style={styles.featuredBottom}>
                        <View style={styles.featuredTextCol}>
                          <Text style={styles.featuredTitle} numberOfLines={1}>
                            {c.title}
                          </Text>
                          <Text style={styles.featuredSub} numberOfLines={1}>
                            {c.subtitle}
                          </Text>
                          <View style={styles.featuredMetaRow}>
                            <Ionicons
                              name="location-outline"
                              size={12}
                              color="#E6ECE8"
                            />
                            <Text style={styles.featuredMetaText}>
                              {c.region || '대한민국'}
                            </Text>
                            <Text style={styles.featuredMetaSep}>|</Text>
                            <Ionicons
                              name="time-outline"
                              size={12}
                              color="#E6ECE8"
                            />
                            <Text style={styles.featuredMetaText}>
                              약 {c.totalWalkMinutes || 60}분
                            </Text>
                            <Text style={styles.featuredMetaSep}>|</Text>
                            <Ionicons
                              name="footsteps-outline"
                              size={12}
                              color="#E6ECE8"
                            />
                            <Text style={styles.featuredMetaText}>도보 중심</Text>
                          </View>
                        </View>

                        <View style={styles.featuredArrowBtn}>
                          <Ionicons
                            name="chevron-forward"
                            size={18}
                            color="#1F2421"
                          />
                        </View>
                      </View>
                    </View>
                  </ImageBackground>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Course Finder Section ("코스 찾기" + 지역별 / 테마별 toggle) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>코스 찾기</Text>
            <View style={styles.modeToggleRow}>
              <Pressable
                onPress={() => setBrowseMode('region')}
                style={[
                  styles.modeToggleBtn,
                  browseMode === 'region' && styles.modeToggleBtnActive,
                ]}
              >
                <Ionicons
                  name="location-outline"
                  size={13}
                  color={browseMode === 'region' ? '#FFFFFF' : THEME.inkMuted}
                />
                <Text
                  style={[
                    styles.modeToggleText,
                    browseMode === 'region' && styles.modeToggleTextActive,
                  ]}
                >
                  지역별
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setBrowseMode('theme')}
                style={[
                  styles.modeToggleBtn,
                  browseMode === 'theme' && styles.modeToggleBtnActive,
                ]}
              >
                <Ionicons
                  name="color-palette-outline"
                  size={13}
                  color={browseMode === 'theme' ? '#FFFFFF' : THEME.inkMuted}
                />
                <Text
                  style={[
                    styles.modeToggleText,
                    browseMode === 'theme' && styles.modeToggleTextActive,
                  ]}
                >
                  테마별
                </Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.regionScrollContent}
          >
            <Pressable
              onPress={() => router.push('/nearby')}
              style={styles.nearbyTile}
            >
              <Ionicons name="navigate" size={22} color="#FFFFFF" />
              <Text style={styles.nearbyTileLabel}>지금 여기</Text>
            </Pressable>

            {(browseMode === 'region' ? REGION_TILES : THEME_TILES).map(
              (tile) => (
                <Pressable
                  key={tile.key}
                  onPress={() => router.push('/explore')}
                  style={styles.regionTile}
                >
                  <ImageBackground
                    source={{ uri: tile.image }}
                    style={styles.regionBg}
                    imageStyle={styles.regionBgImage}
                  >
                    <View style={styles.regionScrim}>
                      <Text style={styles.regionLabel}>{tile.label}</Text>
                    </View>
                  </ImageBackground>
                </Pressable>
              )
            )}
          </ScrollView>
        </View>

        {/* 1. My Progress & Resume Card */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>내 답사 현황</Text>
          </View>
          <View style={styles.statusCard}>
            <Pressable
              onPress={() => router.push('/live')}
              style={styles.resumeRow}
            >
              <View style={styles.resumeTextCol}>
                <Text style={styles.resumeLabel}>진행 중인 코스 이어하기</Text>
                <Text style={styles.resumeTitle} numberOfLines={1}>
                  {activeBundle.course.title}
                </Text>
                <Text style={styles.resumeSub}>
                  스탬프 {activeStamped} / {activeBundle.stops.length} 완료
                </Text>
              </View>
              <View style={styles.resumeBtn}>
                <Text style={styles.resumeBtnText}>이어 듣기</Text>
                <Ionicons name="play" size={13} color="#FFFFFF" />
              </View>
            </Pressable>

            <View style={styles.statsRow}>
              <Pressable
                onPress={() => router.push('/notes')}
                style={styles.statBox}
              >
                <Text style={styles.statNum}>{totalStampsCount}</Text>
                <Text style={styles.statLabel}>찍은 스탬프</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/explore')}
                style={styles.statBox}
              >
                <Text style={styles.statNum}>{plannedCount}</Text>
                <Text style={styles.statLabel}>예정 코스</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/explore')}
                style={styles.statBox}
              >
                <Text style={styles.statNum}>{completedCount}</Text>
                <Text style={styles.statLabel}>완주 코스</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 2. Today's Heritage Pick */}
        {dailySpotEntry ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>오늘의 문화유산 한 컷</Text>
            </View>
            <Pressable
              onPress={() =>
                router.push(`/heritage/${dailySpotEntry.spot.id}`)
              }
              style={styles.dailyCard}
            >
              <ImageBackground
                source={{
                  uri:
                    dailySpotEntry.spot.imageUrl || FALLBACK_COURSE_IMAGE,
                }}
                style={styles.dailyThumb}
                imageStyle={styles.dailyThumbImg}
              />
              <View style={styles.dailyInfo}>
                <Text style={styles.dailyCourse} numberOfLines={1}>
                  {dailySpotEntry.courseTitle}
                </Text>
                <Text style={styles.dailyTitle} numberOfLines={1}>
                  {dailySpotEntry.spot.name}
                </Text>
                <Text style={styles.dailySummary} numberOfLines={2}>
                  {dailySpotEntry.spot.summary}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={THEME.inkMuted}
              />
            </Pressable>
          </View>
        ) : null}

        {/* 3. Docent Persona Quick Selector */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>도슨트 해설 스타일</Text>
          </View>
          <View style={styles.personaWrap}>
            <PersonaChips value={persona} onChange={setPersona} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF8F3',
  },
  screen: {
    flex: 1,
    backgroundColor: '#FAF8F3',
  },
  content: {
    paddingBottom: 28,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#FAF8F3',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#E8EFE9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1F2421',
    letterSpacing: -0.4,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    padding: 4,
  },
  section: {
    marginTop: 14,
    gap: 12,
  },
  sectionHeader: {
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#1F2421',
    letterSpacing: -0.3,
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moreText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  modeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modeToggleBtnActive: {
    backgroundColor: '#2E4739',
    borderColor: '#2E4739',
  },
  modeToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  modeToggleTextActive: {
    color: '#FFFFFF',
  },
  carouselContent: {
    paddingHorizontal: 18,
    gap: 12,
  },
  featuredCard: {
    borderRadius: 18,
    overflow: 'hidden',
    height: 215,
  },
  featuredBg: {
    flex: 1,
  },
  featuredBgImage: {
    resizeMode: 'cover',
  },
  featuredScrim: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(18, 24, 20, 0.36)',
  },
  popularBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#C89B3C',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  popularBadgeText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  featuredBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  featuredTextCol: {
    flex: 1,
    gap: 4,
  },
  featuredTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  featuredSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
  },
  featuredMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  featuredMetaText: {
    fontSize: 11.5,
    color: '#E6ECE8',
    fontWeight: '600',
  },
  featuredMetaSep: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
  },
  featuredArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  regionScrollContent: {
    paddingHorizontal: 18,
    gap: 10,
  },
  nearbyTile: {
    width: 82,
    height: 92,
    borderRadius: 14,
    backgroundColor: '#2E4739',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  nearbyTileLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  regionTile: {
    width: 82,
    height: 92,
    borderRadius: 14,
    overflow: 'hidden',
  },
  regionBg: {
    flex: 1,
  },
  regionBgImage: {
    resizeMode: 'cover',
  },
  regionScrim: {
    flex: 1,
    backgroundColor: 'rgba(18, 24, 20, 0.34)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 8,
  },
  regionLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  statusCard: {
    marginHorizontal: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  resumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  resumeTextCol: {
    flex: 1,
    gap: 2,
  },
  resumeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  resumeTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#1F2421',
  },
  resumeSub: {
    fontSize: 12,
    color: THEME.inkMuted,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2E4739',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  resumeBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FAF8F3',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statNum: {
    fontSize: 17,
    fontWeight: '800',
    color: '#2E4739',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.inkMuted,
    marginTop: 2,
  },
  dailyCard: {
    marginHorizontal: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dailyThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: 'hidden',
  },
  dailyThumbImg: {
    resizeMode: 'cover',
  },
  dailyInfo: {
    flex: 1,
    gap: 3,
  },
  dailyCourse: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  dailyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2421',
  },
  dailySummary: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.inkMuted,
  },
  personaWrap: {
    paddingHorizontal: 18,
  },
});
