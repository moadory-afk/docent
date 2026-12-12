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
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { Button, PhotoScrim, SectionTitle, SegmentedControl } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';

const FALLBACK_COURSE_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const CONTENT_WIDTH = Math.min(SCREEN_WIDTH, 640);
const HERO_HEIGHT = Math.round(SCREEN_HEIGHT / 3);
const HERO_WIDTH = CONTENT_WIDTH - SPACE.lg * 2;
const HERO_GAP = SPACE.md;
const HERO_INTERVAL = HERO_WIDTH + HERO_GAP;
const PHOTO_CARD_WIDTH = Math.max(220, CONTENT_WIDTH - 60);
const PHOTO_GAP = SPACE.sm;

// 자동 넘김 간격은 6초 이상, 사용자가 만지면 한동안 멈춘다.
const AUTO_ADVANCE_MS = 7000;
const PAUSE_AFTER_TOUCH_MS = 12000;

const RECOMMEND_BADGES = [
  '오늘의 답사',
  '천천히 걷는 길',
  '기록해 둘 풍경',
  '바람 좋은 길',
  '오래 머무는 길',
];

const PHOTO_SPOT_LABELS = ['오늘의 문화유산', '눈여겨볼 풍경', '사진으로 남길 자리'];

const REGION_TILES = [
  {
    key: 'seoul',
    label: '서울·경기',
    regionFilter: '서울·경기' as const,
    image: require('../../assets/tiles/seoul.jpg'),
  },
  {
    key: 'busan',
    label: '부산·경상',
    regionFilter: '경상' as const,
    image: require('../../assets/tiles/busan.jpg'),
  },
  {
    key: 'gyeongju',
    label: '경주·신라',
    // 탐색 화면의 지역 분류는 '경상' 하나로 통일되어 있다.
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
  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const photoSpotRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [photoSpotSlide, setPhotoSpotSlide] = useState(0);
  const heroPausedUntilRef = useRef(0);
  const photoPausedUntilRef = useRef(0);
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

  const pauseHero = () => {
    heroPausedUntilRef.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  };
  const pausePhotoSpots = () => {
    photoPausedUntilRef.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  };

  useEffect(() => {
    if (recommended.length < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < heroPausedUntilRef.current) return;
      setActiveSlide((current) => {
        const next = (current + 1) % recommended.length;
        carouselRef.current?.scrollTo({ x: next * HERO_INTERVAL, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [recommended.length]);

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

  const progressPercent =
    totalSpotsCount > 0
      ? Math.round((totalStampsCount / totalSpotsCount) * 100)
      : 0;

  const allSpotsFlat = allCourses.flatMap((b) =>
    b.stops.map((spot) => ({ courseTitle: b.course.title, spot }))
  );
  const photoSpots = allSpotsFlat.slice(0, 6);

  useEffect(() => {
    if (photoSpots.length < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < photoPausedUntilRef.current) return;
      setPhotoSpotSlide((current) => {
        const next = current + 1;
        if (next >= photoSpots.length) {
          photoSpotRef.current?.scrollTo({ x: 0, animated: false });
          return 0;
        }
        photoSpotRef.current?.scrollTo({
          x: next * (PHOTO_CARD_WIDTH + PHOTO_GAP),
          animated: true,
        });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [photoSpots.length]);

  const handleOpenCourse = (courseId: string) => {
    if (courseId && courseId !== 'loading') {
      selectCourse(courseId);
    }
    router.push({ pathname: '/course-start', params: { courseId } });
  };

  const goToSlide = (index: number) => {
    pauseHero();
    const clamped = Math.max(0, Math.min(recommended.length - 1, index));
    setActiveSlide(clamped);
    carouselRef.current?.scrollTo({
      x: clamped * HERO_INTERVAL,
      animated: true,
    });
  };

  const tiles = browseMode === 'region' ? REGION_TILES : THEME_TILES;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        ref={mainScrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          {/* 머리글 */}
          <View style={styles.topHeader}>
            <View style={styles.brandRow}>
              <View style={styles.sealMark} />
              <Text style={styles.brandTitle}>문화유산 도슨트</Text>
            </View>
            <Text style={styles.brandSub}>걸으며 기록하는 답사 노트</Text>
          </View>

          {allCourses.length === 0 && remoteCoursesError ? (
            <View style={styles.dataErrorCard}>
              <View style={styles.dataErrorIcon}>
                <Ionicons
                  name="cloud-offline-outline"
                  size={22}
                  color={THEME.accent}
                />
              </View>
              <View style={styles.dataErrorBody}>
                <Text style={styles.dataErrorTitle}>
                  답사 코스를 불러오지 못했습니다
                </Text>
                <Text style={styles.dataErrorMessage}>{remoteCoursesError}</Text>
                <Button
                  label={cloudSyncing ? '확인 중' : '다시 확인'}
                  icon="refresh"
                  variant="accent"
                  disabled={cloudSyncing}
                  onPress={() => void syncCloudNow()}
                  style={styles.dataErrorRetry}
                />
              </View>
            </View>
          ) : null}

          {/* 추천 코스 히어로 */}
          <View style={styles.heroSection}>
            <View style={styles.carouselFrameWrap}>
              <ScrollView
                ref={carouselRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={HERO_INTERVAL}
                decelerationRate="fast"
                scrollEventThrottle={16}
                contentContainerStyle={styles.carouselContent}
                onTouchStart={pauseHero}
                onScrollBeginDrag={pauseHero}
                onScroll={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / HERO_INTERVAL
                  );
                  if (
                    idx >= 0 &&
                    idx < recommended.length &&
                    idx !== activeSlide
                  ) {
                    setActiveSlide(idx);
                  }
                }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / HERO_INTERVAL
                  );
                  setActiveSlide(
                    Math.max(0, Math.min(recommended.length - 1, idx))
                  );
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
                      onPressIn={pauseHero}
                      accessibilityRole="button"
                      accessibilityLabel={`${c.title} 코스 열기`}
                      style={({ pressed }) => [
                        styles.featuredCard,
                        pressed && styles.pressed,
                      ]}
                    >
                      <ImageBackground
                        source={{ uri: img }}
                        style={styles.featuredBg}
                        imageStyle={styles.featuredBgImage}
                      >
                        <PhotoScrim height="72%" />
                        <View style={styles.featuredContent}>
                          <View style={styles.popularBadge}>
                            <Ionicons
                              name="leaf-outline"
                              size={14}
                              color={THEME.onAccent}
                            />
                            <Text style={styles.popularBadgeText}>
                              {badgeLabel}
                            </Text>
                          </View>
                          <View style={styles.featuredBottom}>
                            <Text style={styles.featuredTitle} numberOfLines={2}>
                              {c.title}
                            </Text>
                            <Text
                              style={styles.featuredMeta}
                              numberOfLines={1}
                            >
                              {c.region || '대한민국'} · 약{' '}
                              {c.totalWalkMinutes || 60}분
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
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="이전 추천 코스"
                    accessibilityState={{ disabled: activeSlide === 0 }}
                    style={({ pressed }) => [
                      styles.sideArrowBtn,
                      styles.sideArrowLeft,
                      activeSlide === 0 && styles.carouselNavBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={20}
                      color={THEME.onPrimary}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => goToSlide(activeSlide + 1)}
                    disabled={activeSlide >= recommended.length - 1}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel="다음 추천 코스"
                    accessibilityState={{
                      disabled: activeSlide >= recommended.length - 1,
                    }}
                    style={({ pressed }) => [
                      styles.sideArrowBtn,
                      styles.sideArrowRight,
                      activeSlide >= recommended.length - 1 &&
                        styles.carouselNavBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={THEME.onPrimary}
                    />
                  </Pressable>

                  <View style={styles.dotsRow} pointerEvents="none">
                    {recommended.map((b, i) => (
                      <View
                        key={b.course.id || i}
                        style={[
                          styles.dot,
                          i === activeSlide
                            ? styles.dotActive
                            : styles.dotInactive,
                        ]}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </View>
          </View>

          {/* 코스 찾기 */}
          <View style={styles.section}>
            <View style={styles.sectionPad}>
              <SectionTitle title="코스 찾기" />
              <SegmentedControl
                options={[
                  { value: 'region', label: '지역별' },
                  { value: 'theme', label: '테마별' },
                ]}
                value={browseMode}
                onChange={setBrowseMode}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.regionScrollContent}
            >
              <Pressable
                onPress={() => router.push('/nearby')}
                accessibilityRole="button"
                accessibilityLabel="지금 여기, 가까운 문화유산 찾기"
                style={({ pressed }) => [
                  styles.nearbyTile,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="navigate-outline" size={24} color={THEME.onPrimary} />
                <Text style={styles.nearbyTileLabel}>지금 여기</Text>
              </Pressable>

              {tiles.map((tile) => (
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
                  accessibilityRole="button"
                  accessibilityLabel={`${tile.label} 코스 보기`}
                  style={({ pressed }) => [
                    styles.regionTile,
                    pressed && styles.pressed,
                  ]}
                >
                  <Image
                    source={tile.image}
                    style={styles.regionImg}
                    resizeMode="cover"
                  />
                  <PhotoScrim height="70%" />
                  <View style={styles.regionLabelWrap}>
                    <Text style={styles.regionLabel}>{tile.label}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* 내 답사 현황 */}
          <View style={styles.section}>
            <View style={styles.sectionPad}>
              <SectionTitle title="내 답사 현황" />
            </View>
            <View style={styles.statusCard}>
              <Pressable
                onPress={() => router.push('/live')}
                accessibilityRole="button"
                accessibilityLabel={`진행 중인 코스 ${activeBundle.course.title} 이어하기`}
                style={({ pressed }) => [
                  styles.resumeRow,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.resumeTextCol}>
                  <Text style={styles.resumeLabel}>진행 중인 코스</Text>
                  <Text style={styles.resumeTitle} numberOfLines={1}>
                    {activeBundle.course.title}
                  </Text>
                </View>
                <View style={styles.resumeBtn}>
                  <Text style={styles.resumeBtnText}>이어하기</Text>
                  <Ionicons name="play" size={14} color={THEME.onPrimary} />
                </View>
              </Pressable>

              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>답사 진행률</Text>
                <Text style={styles.progressValue}>{progressPercent}%</Text>
              </View>
              <View
                style={styles.progressTrack}
                accessibilityRole="progressbar"
                accessibilityLabel={`답사 진행률 ${progressPercent}퍼센트`}
              >
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progressPercent}%` },
                  ]}
                />
              </View>

              <View style={styles.statsRow}>
                <Pressable
                  onPress={() => router.push('/notes')}
                  accessibilityRole="button"
                  accessibilityLabel={`스탬프 ${totalStampsCount}개, 내 산책 보기`}
                  style={({ pressed }) => [
                    styles.statBox,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.statNum}>
                    {totalStampsCount}/{totalSpotsCount}
                  </Text>
                  <Text style={styles.statLabel}>스탬프</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/explore',
                      params: { status: 'planned' },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`예정한 코스 ${plannedCount}개 보기`}
                  style={({ pressed }) => [
                    styles.statBox,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.statNum}>{plannedCount}</Text>
                  <Text style={styles.statLabel}>예정</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/explore',
                      params: { status: 'completed' },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`완주한 코스 ${completedCount}개 보기`}
                  style={({ pressed }) => [
                    styles.statBox,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.statNum}>{completedCount}</Text>
                  <Text style={styles.statLabel}>완주</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 눈여겨볼 풍경 */}
          {photoSpots.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionPad}>
                <SectionTitle title="눈여겨볼 풍경" />
              </View>
              <ScrollView
                ref={photoSpotRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                contentContainerStyle={styles.photoSpotScroll}
                onTouchStart={pausePhotoSpots}
                onScrollBeginDrag={pausePhotoSpots}
                onMomentumScrollEnd={(event) => {
                  setPhotoSpotSlide(
                    Math.round(
                      event.nativeEvent.contentOffset.x /
                        (PHOTO_CARD_WIDTH + PHOTO_GAP)
                    ) % photoSpots.length
                  );
                }}
              >
                {[...photoSpots, ...photoSpots].map(
                  ({ courseTitle, spot }, index) => (
                    <Pressable
                      key={`${spot.id}-${index}`}
                      onPress={() => router.push(`/heritage/${spot.id}`)}
                      onPressIn={pausePhotoSpots}
                      accessibilityRole="button"
                      accessibilityLabel={`${spot.name} 자세히 보기`}
                      style={({ pressed }) => [
                        styles.photoSpotCard,
                        pressed && styles.pressed,
                      ]}
                    >
                      <ImageBackground
                        source={{
                          uri: spot.imageUrl || FALLBACK_COURSE_IMAGE,
                        }}
                        style={styles.photoSpotImage}
                        imageStyle={styles.photoSpotImageStyle}
                      >
                        <PhotoScrim height="78%" />
                        <View style={styles.photoSpotOverlay}>
                          <View style={styles.photoSpotBadge}>
                            <Ionicons
                              name="camera-outline"
                              size={13}
                              color={THEME.onAccent}
                            />
                            <Text style={styles.photoSpotLabel}>
                              {
                                PHOTO_SPOT_LABELS[
                                  index % PHOTO_SPOT_LABELS.length
                                ]
                              }
                            </Text>
                          </View>
                          <Text style={styles.photoSpotName} numberOfLines={1}>
                            {spot.name}
                          </Text>
                          <Text
                            style={styles.photoSpotCourse}
                            numberOfLines={1}
                          >
                            {courseTitle}
                          </Text>
                        </View>
                      </ImageBackground>
                    </Pressable>
                  )
                )}
              </ScrollView>
              {/* 자동 넘김 위치 표시 (읽기 전용) */}
              <View style={styles.photoDotsRow} pointerEvents="none">
                {photoSpots.map((entry, i) => (
                  <View
                    key={entry.spot.id}
                    style={[
                      styles.photoDot,
                      i === photoSpotSlide && styles.photoDotActive,
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* 하단 탭바: (tabs) 체계와 이름·아이콘 통일 (홈/투어 플레이/답사 코스/내 산책) */}
      <View style={styles.bottomTabBar}>
        <Pressable
          onPress={() =>
            mainScrollRef.current?.scrollTo({ y: 0, animated: true })
          }
          accessibilityRole="tab"
          accessibilityLabel="홈"
          accessibilityState={{ selected: true }}
          style={({ pressed }) => [
            styles.bottomTabItem,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="home" size={23} color={THEME.primary} />
          <Text style={[styles.bottomTabLabel, styles.bottomTabLabelActive]}>
            홈
          </Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/live')}
          accessibilityRole="tab"
          accessibilityLabel="투어 플레이"
          accessibilityState={{ selected: false }}
          style={({ pressed }) => [
            styles.bottomTabItem,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="compass-outline" size={23} color={THEME.inkLight} />
          <Text style={styles.bottomTabLabel}>투어 플레이</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/course')}
          accessibilityRole="tab"
          accessibilityLabel="답사 코스"
          accessibilityState={{ selected: false }}
          style={({ pressed }) => [
            styles.bottomTabItem,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="map-outline" size={22} color={THEME.inkLight} />
          <Text style={styles.bottomTabLabel}>답사 코스</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/notes')}
          accessibilityRole="tab"
          accessibilityLabel="내 산책"
          accessibilityState={{ selected: false }}
          style={({ pressed }) => [
            styles.bottomTabItem,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="journal-outline" size={22} color={THEME.inkLight} />
          <Text style={styles.bottomTabLabel}>내 산책</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  safeArea: { flex: 1, backgroundColor: THEME.bg },
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingBottom: SPACE.xxl, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 640 },
  topHeader: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.md,
    gap: SPACE.xs,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  sealMark: {
    width: 10,
    height: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: THEME.accent,
  },
  brandTitle: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  brandSub: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  dataErrorCard: {
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.lg,
    padding: SPACE.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    gap: SPACE.md,
  },
  dataErrorIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dataErrorBody: { flex: 1, gap: SPACE.sm },
  dataErrorTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  dataErrorMessage: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  dataErrorRetry: { alignSelf: 'flex-start' },
  heroSection: { marginBottom: SPACE.xl },
  carouselFrameWrap: { position: 'relative' },
  carouselContent: {
    paddingHorizontal: SPACE.lg,
    gap: HERO_GAP,
  },
  featuredCard: {
    width: HERO_WIDTH,
    height: HERO_HEIGHT,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: THEME.cardWarm,
    ...SHADOW.card,
  },
  featuredBg: { flex: 1, position: 'relative' },
  featuredBgImage: { resizeMode: 'cover' },
  featuredContent: {
    flex: 1,
    padding: SPACE.lg,
    justifyContent: 'space-between',
  },
  popularBadge: {
    alignSelf: 'flex-start',
    backgroundColor: THEME.accent,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  popularBadgeText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  featuredBottom: { gap: SPACE.xs, paddingBottom: SPACE.md },
  featuredTitle: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
  },
  featuredMeta: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  sideArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideArrowLeft: { left: SPACE.xl },
  sideArrowRight: { right: SPACE.xl },
  carouselNavBtnDisabled: { opacity: 0.35 },
  dotsRow: {
    position: 'absolute',
    bottom: SPACE.sm,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACE.xs + 2,
  },
  dot: { height: 6, borderRadius: RADIUS.pill },
  dotActive: { width: 16, backgroundColor: THEME.onPrimary },
  dotInactive: { width: 6, backgroundColor: THEME.onPrimary, opacity: 0.45 },
  section: { marginBottom: SPACE.xl, gap: SPACE.md },
  sectionPad: { paddingHorizontal: SPACE.lg },
  regionScrollContent: { paddingHorizontal: SPACE.lg, gap: SPACE.md },
  nearbyTile: {
    width: 88,
    height: 104,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    ...SHADOW.card,
  },
  nearbyTileLabel: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  regionTile: {
    width: 88,
    height: 104,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: THEME.cardWarm,
    ...SHADOW.card,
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
  regionLabelWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: SPACE.sm,
    paddingHorizontal: SPACE.xs,
  },
  regionLabel: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
    textAlign: 'center',
  },
  statusCard: {
    marginHorizontal: SPACE.lg,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.md,
    ...SHADOW.card,
  },
  resumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 48,
  },
  resumeTextCol: { flex: 1, gap: SPACE.xs },
  resumeLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  resumeTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.primary,
    paddingHorizontal: SPACE.md,
    minHeight: 44,
    borderRadius: RADIUS.md,
  },
  resumeBtnText: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  progressValue: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
  },
  statsRow: { flexDirection: 'row', gap: SPACE.sm },
  statBox: {
    flex: 1,
    minHeight: 56,
    backgroundColor: THEME.bg,
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.xs,
  },
  statNum: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  statLabel: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  photoSpotScroll: { paddingHorizontal: SPACE.lg, gap: PHOTO_GAP },
  photoSpotCard: {
    width: PHOTO_CARD_WIDTH,
    height: 132,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: THEME.cardWarm,
    ...SHADOW.card,
  },
  photoSpotImage: { flex: 1, position: 'relative' },
  photoSpotImageStyle: { resizeMode: 'cover' },
  photoSpotOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: SPACE.md,
    gap: SPACE.xs,
  },
  photoSpotBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    marginBottom: SPACE.xs,
  },
  photoSpotLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  photoSpotName: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
  },
  photoSpotCourse: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  photoDotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACE.xs + 2,
  },
  photoDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
  },
  photoDotActive: { width: 16, backgroundColor: THEME.primary },
  bottomTabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    height: 68,
    paddingBottom: 12,
    paddingTop: SPACE.sm,
  },
  bottomTabItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  bottomTabLabel: {
    ...TYPE.caption,
    lineHeight: 15,
    fontFamily: FONT.sans,
    color: THEME.inkLight,
  },
  bottomTabLabelActive: { fontWeight: '600', color: THEME.primary },
});
