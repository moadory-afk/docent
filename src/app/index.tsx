import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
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
import { BouncyPressable } from '@/components/BouncyMotion';
import { useDocent } from '@/context/DocentContext';

const FALLBACK_COURSE_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const CARD_WIDTH = Math.min(404, Dimensions.get('window').width - 36);

const RECOMMEND_BADGES = [
  '남들도 다 걸어본 길',
  '꼬마 탐험대 출동!',
  '여권 없이 세계산책',
  '지금 이 바람에 딱',
  '요즘 급발진 핫플',
];

const MOOD_TAGS = [
  '아메리카노 한 잔 들고 천천히 걷기 딱 좋은 코스',
  '아이와 퀴즈 풀며 걷기 좋은 이야기 산책',
  '사진 찍기 좋은 포토 스팟이 가득한 길',
  '바람 맞으며 생각 비우기 좋은 힐링 코스',
  '주말 반나절 가볍게 다녀오기 좋은 핫플',
];

const REGION_TILES = [
  {
    key: 'seoul',
    label: '서울·경기',
    regionFilter: '서울·경기' as const,
    image: require('../../assets/tiles/seoul.jpg'),
  },
  {
    key: 'gyeongsang',
    label: '부산·경상',
    regionFilter: '경상' as const,
    image: require('../../assets/tiles/busan.jpg'),
  },
  {
    key: 'chungcheong',
    label: '경주·신라',
    regionFilter: '경상' as const,
    image: require('../../assets/tiles/gyeongju.jpg'),
  },
  {
    key: 'jeolla',
    label: '전라·산사',
    regionFilter: '전라' as const,
    image: require('../../assets/tiles/jeolla.jpg'),
  },
];

const THEME_TILES = [
  {
    key: 'temple',
    label: '산사·불교',
    themeFilter: '산사·불교' as const,
    image: require('../../assets/tiles/jeolla.jpg'),
  },
  {
    key: 'palace',
    label: '고궁·왕실',
    themeFilter: '고궁·왕실' as const,
    image: require('../../assets/tiles/seoul.jpg'),
  },
  {
    key: 'seowon',
    label: '서원·유교',
    themeFilter: '서원·유교' as const,
    image: require('../../assets/tiles/gyeongju.jpg'),
  },
  {
    key: 'fortress',
    label: '성곽·마을',
    themeFilter: '성곽·마을' as const,
    image: require('../../assets/tiles/busan.jpg'),
  },
];

export default function MainHomeScreen() {
  const [browseMode, setBrowseMode] = useState<'region' | 'theme'>('region');
  const [activeSlide, setActiveSlide] = useState(0);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const photoSpotRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [photoSpotSlide, setPhotoSpotSlide] = useState(0);
  const {
    allCourses,
    activeBundle,
    selectCourse,
    stamps,
    coursePlans,
    remoteCoursesError,
    syncCloudNow,
    cloudSyncing,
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

  const totalSpotsCount = allCourses.reduce(
    (sum, b) => sum + b.stops.length,
    0
  );

  const allSpotsFlat = allCourses.flatMap((b) =>
    b.stops.map((spot) => ({ courseTitle: b.course.title, spot }))
  );
  const dailySpotEntry =
    allSpotsFlat.length > 0
      ? allSpotsFlat[new Date().getDate() % allSpotsFlat.length]
      : null;

  const photoSpots = allSpotsFlat.slice(0, 6);
  useEffect(() => {
    if (photoSpots.length < 2) return;
    const timer = setInterval(() => {
      setPhotoSpotSlide((current) => {
        const next = (current + 1) % photoSpots.length;
        photoSpotRef.current?.scrollTo({ x: next * 232, animated: true });
        return next;
      });
    }, 3500);
    return () => clearInterval(timer);
  }, [photoSpots.length]);

  const handleOpenCourse = (courseId: string) => {
    if (courseId && courseId !== 'loading') {
      selectCourse(courseId);
    }
    router.push('/course-start');
  };

  const goToSlide = (index: number) => {
    const clamped = Math.max(0, Math.min(recommended.length - 1, index));
    setActiveSlide(clamped);
    carouselRef.current?.scrollTo({
      x: clamped * CARD_WIDTH,
      animated: true,
    });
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

        </View>

        {allCourses.length === 0 && remoteCoursesError ? (
          <View style={styles.dataErrorCard}>
            <View style={styles.dataErrorIcon}>
              <Ionicons name="cloud-offline-outline" size={22} color="#9E472A" />
            </View>
            <View style={styles.dataErrorBody}>
              <Text style={styles.dataErrorTitle}>답사 코스를 불러오지 못했습니다</Text>
              <Text style={styles.dataErrorMessage}>{remoteCoursesError}</Text>
              <BouncyPressable
                onPress={() => void syncCloudNow()}
                disabled={cloudSyncing}
                style={styles.dataErrorRetry}
              >
                <Ionicons
                  name="refresh"
                  size={14}
                  color="#FFFFFF"
                />
                <Text style={styles.dataErrorRetryText}>
                  {cloudSyncing ? '확인 중...' : '다시 확인'}
                </Text>
              </BouncyPressable>
            </View>
          </View>
        ) : null}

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

          <View style={styles.carouselFrameWrap}>
          <ScrollView
            ref={carouselRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            snapToInterval={CARD_WIDTH}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={(e) => {
              const idx = Math.round(
                e.nativeEvent.contentOffset.x / CARD_WIDTH
              );
              if (idx >= 0 && idx < recommended.length && idx !== activeSlide) {
                setActiveSlide(idx);
              }
            }}
            onMomentumScrollEnd={(e) => {
              const idx = Math.round(
                e.nativeEvent.contentOffset.x / CARD_WIDTH
              );
              setActiveSlide(Math.max(0, Math.min(recommended.length - 1, idx)));
            }}
          >
            {recommended.map((bundle, idx) => {
              const c = bundle.course;
              const img = c.coverImageUrl || FALLBACK_COURSE_IMAGE;
              const badgeLabel =
                RECOMMEND_BADGES[idx % RECOMMEND_BADGES.length];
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
                      <View style={styles.featuredTopRow}>
                        <View style={styles.popularBadge}>
                          <Ionicons name="star" size={12} color="#FFFFFF" />
                          <Text style={styles.popularBadgeText}>
                            {badgeLabel}
                          </Text>
                        </View>

                      </View>

                      <View style={styles.featuredBottomGradient}>
                        <Text style={styles.featuredTitle} numberOfLines={1}>
                          {c.title}
                        </Text>
                        <Text style={styles.featuredMetaSimple} numberOfLines={1}>
                          {c.region || '대한민국'} · 약 {c.totalWalkMinutes || 60}분
                        </Text>
                      </View>
                    </View>
                  </ImageBackground>
                </Pressable>
              );
            })}
          </ScrollView>

          {recommended.length > 1 ? (
            <>
              <Pressable
                onPress={() => goToSlide(activeSlide - 1)}
                disabled={activeSlide === 0}
                style={[
                  styles.sideArrowBtn,
                  styles.sideArrowLeft,
                  activeSlide === 0 && styles.carouselNavBtnDisabled,
                ]}
                accessibilityLabel="이전 추천 코스"
              >
                <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
              </Pressable>

              <Pressable
                onPress={() => goToSlide(activeSlide + 1)}
                disabled={activeSlide >= recommended.length - 1}
                style={[
                  styles.sideArrowBtn,
                  styles.sideArrowRight,
                  activeSlide >= recommended.length - 1 &&
                    styles.carouselNavBtnDisabled,
                ]}
                accessibilityLabel="다음 추천 코스"
              >
                <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
              </Pressable>

              <View style={styles.minimalDotsRow} pointerEvents="none">
                {recommended.map((b, i) => (
                  <View
                    key={b.course.id || i}
                    style={[
                      styles.minimalDot,
                      i === activeSlide && styles.minimalDotActive,
                    ]}
                  />
                ))}
              </View>
            </>
          ) : null}
          </View>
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
                  onPress={() =>
                    router.push({
                      pathname: '/explore',
                      params:
                        'regionFilter' in tile
                          ? { region: tile.regionFilter }
                          : { theme: tile.themeFilter },
                    })
                  }
                  style={styles.regionTile}
                >
                  <Image
                    source={tile.image}
                    style={styles.regionImg}
                    resizeMode="cover"
                  />
                  <View style={styles.regionScrim}>
                    <Text style={styles.regionLabel}>{tile.label}</Text>
                  </View>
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
                <Text style={styles.statNum}>
                  {totalStampsCount}/{totalSpotsCount}
                </Text>
                <Text style={styles.statLabel}>찍은 스탬프</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/explore',
                    params: { status: 'planned' },
                  })
                }
                style={styles.statBox}
              >
                <Text style={styles.statNum}>{plannedCount}</Text>
                <Text style={styles.statLabel}>예정 코스</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/explore',
                    params: { status: 'completed' },
                  })
                }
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

        {photoSpots.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>최근 뜨는 Photo Spot</Text>
              <Ionicons name="camera-outline" size={18} color={THEME.primary} />
            </View>
            <ScrollView
              ref={photoSpotRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoSpotScroll}
              scrollEventThrottle={16}
              onMomentumScrollEnd={(event) => {
                setPhotoSpotSlide(Math.round(event.nativeEvent.contentOffset.x / 232));
              }}
            >
              {photoSpots.map(({ courseTitle, spot }) => (
                <Pressable
                  key={spot.id}
                  onPress={() => router.push(`/heritage/${spot.id}`)}
                  style={styles.photoSpotCard}
                >
                  <ImageBackground
                    source={{ uri: spot.imageUrl || FALLBACK_COURSE_IMAGE }}
                    style={styles.photoSpotImage}
                    imageStyle={styles.photoSpotImageStyle}
                  >
                    <View style={styles.photoSpotOverlay}>
                      <Text style={styles.photoSpotName} numberOfLines={1}>{spot.name}</Text>
                      <Text style={styles.photoSpotCourse} numberOfLines={1}>{courseTitle}</Text>
                    </View>
                  </ImageBackground>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom 3-Tab Bar matching (tabs)/_layout */}
      <View style={styles.bottomTabBar}>
        <Pressable style={styles.bottomTabItem}>
          <Ionicons name="home" size={22} color={THEME.primary} />
          <Text style={[styles.bottomTabLabel, styles.bottomTabLabelActive]}>
            홈
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/live')}
          style={styles.bottomTabItem}
        >
          <Ionicons name="compass-outline" size={22} color={THEME.inkLight} />
          <Text style={styles.bottomTabLabel}>투어 플레이</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/notes')}
          style={styles.bottomTabItem}
        >
          <Ionicons name="journal-outline" size={22} color={THEME.inkLight} />
          <Text style={styles.bottomTabLabel}>내 산책</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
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
    backgroundColor: THEME.bg,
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
  gpsHeaderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  gpsHeaderText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  section: {
    marginTop: 14,
    gap: 12,
  },
  dataErrorCard: {
    marginHorizontal: 18,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFF4EE',
    borderWidth: 1,
    borderColor: '#E8B39D',
    flexDirection: 'row',
    gap: 10,
  },
  dataErrorIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFE2D5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dataErrorBody: {
    flex: 1,
    gap: 6,
  },
  dataErrorTitle: {
    color: '#7D351F',
    fontSize: 14,
    fontWeight: '800',
  },
  dataErrorMessage: {
    color: '#7D351F',
    fontSize: 12,
    lineHeight: 17,
  },
  dataErrorRetry: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#9E472A',
  },
  dataErrorRetryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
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
  carouselNavRow: {
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  carouselNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselNavBtnDisabled: {
    opacity: 0.45,
  },
  carouselDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  carouselDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D0C9BC',
  },
  carouselDotActive: {
    width: 18,
    backgroundColor: '#2E4739',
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
  featuredTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(27, 67, 50, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  previewBtnActive: {
    backgroundColor: '#9E472A',
  },
  previewBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  subtitleBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  subtitleText: {
    color: '#FAF8F5',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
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
    position: 'relative',
    backgroundColor: '#D6D0C4',
  },
  regionImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  regionScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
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
  photoSpotScroll: {
    paddingHorizontal: 18,
    gap: 12,
  },
  photoSpotCard: {
    width: 220,
    height: 142,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#D6D0C4',
  },
  photoSpotImage: {
    flex: 1,
  },
  photoSpotImageStyle: {
    resizeMode: 'cover',
  },
  photoSpotOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.2)',
  },
  photoSpotName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  photoSpotCourse: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  featuredMetaSimple: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '600',
  },
  overlayNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    marginTop: 6,
  },
  overlayNavBtn: {
    padding: 2,
  },
  overlayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  overlayDotActive: {
    width: 16,
    backgroundColor: '#FFFFFF',
  },
  carouselFrameWrap: {
    position: 'relative',
    marginHorizontal: 18,
    borderRadius: 18,
    overflow: 'hidden',
  },
  featuredBottomGradient: {
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    gap: 2,
  },
  sideArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideArrowLeft: {
    left: 10,
  },
  sideArrowRight: {
    right: 10,
  },
  minimalDotsRow: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
  },
  minimalDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  minimalDotActive: {
    width: 14,
    backgroundColor: '#FFFFFF',
  },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    height: 62,
    paddingBottom: 8,
    paddingTop: 6,
  },
  bottomTabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomTabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkLight,
  },
  bottomTabLabelActive: {
    color: THEME.primary,
  },
});
