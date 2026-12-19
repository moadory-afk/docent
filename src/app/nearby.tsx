import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HeritageMap } from '@/components/HeritageMap';
import { Card, Chip, EmptyState, PageTitle } from '@/components/ui';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { formatDistance, getDistanceMeters } from '@/utils/geo';
import { useT } from '@/i18n';

// 핸들(44) + 탭(48) 터치 타깃을 담는 접힌 높이
const COLLAPSED_HEIGHT = 124;
// 펼친 시트 높이는 화면 높이로 계산한다(회전 대응, 하한/상한).
const expandedHeightFor = (windowHeight: number) =>
  Math.max(340, Math.min(520, Math.round(windowHeight * 0.62)));
// '지금 나의 주변'은 현재 위치 반경 10km 이내만 보여준다.
const NEARBY_RADIUS_METERS = 10_000;

export default function NearbyHeritageScreen() {
  const t = useT();
  const {
    allCourses,
    currentCoords,
    locationMode,
    setLocationMode,
    gpsStatus,
    gpsHeading,
    stamps,
    notifyRadiusMeters,
    selectCourse,
  } = useDocent();

  const { height: windowHeight } = useWindowDimensions();
  const EXPANDED_HEIGHT = expandedHeightFor(windowHeight);
  const [tab, setTab] = useState<'courses' | 'spots'>('courses');
  const [expanded, setExpanded] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  // 도장 마커를 한 번 누르면 코스명만 표시하고, 한 번 더 누르면 스팟을 연다.
  const [highlightedCourseId, setHighlightedCourseId] = useState<string | null>(null);

  const [sheetHeight] = useState(() => new Animated.Value(COLLAPSED_HEIGHT));
  const currentHeightRef = useRef(COLLAPSED_HEIGHT);

  // Automatically enable real-time GPS when entering Nearby screen
  useEffect(() => {
    setLocationMode('gps');
  }, [setLocationMode]);

  const animateSheet = React.useCallback(
    (toExpanded: boolean) => {
      const target = toExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
      currentHeightRef.current = target;
      setExpanded(toExpanded);
      Animated.spring(sheetHeight, {
        toValue: target,
        useNativeDriver: false,
        bounciness: 4,
      }).start();
    },
    [sheetHeight, EXPANDED_HEIGHT]
  );

  const panResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
        onPanResponderMove: (_, gesture) => {
          const next = Math.max(
            COLLAPSED_HEIGHT,
            Math.min(EXPANDED_HEIGHT, currentHeightRef.current - gesture.dy)
          );
          sheetHeight.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -35) {
            animateSheet(true);
          } else if (gesture.dy > 35) {
            animateSheet(false);
          } else {
            const mid = (COLLAPSED_HEIGHT + EXPANDED_HEIGHT) / 2;
            const projected = currentHeightRef.current - gesture.dy;
            animateSheet(projected >= mid);
          }
        },
      }),
    [animateSheet, sheetHeight, EXPANDED_HEIGHT]
  );

  const sortedCourses = useMemo(() => {
    return allCourses
      .map((bundle) => ({
        bundle,
        // 출발점만이 아니라 코스 스팟 중 현재 위치에서 가장 가까운
        // 지점까지의 거리로 반경 10km 이내인지 판정한다.
        distanceMeters: Math.min(
          getDistanceMeters(currentCoords, bundle.course.trailheadCoords),
          ...bundle.stops.map((spot) =>
            getDistanceMeters(currentCoords, spot.coords)
          )
        ),
      }))
      .filter(({ distanceMeters }) => distanceMeters <= NEARBY_RADIUS_METERS)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [allCourses, currentCoords]);

  const sortedSpots = useMemo(() => {
    const list: {
      courseId: string;
      courseTitle: string;
      spot: (typeof allCourses)[number]['stops'][number];
      distanceMeters: number;
    }[] = [];

    for (const bundle of allCourses) {
      for (const spot of bundle.stops) {
        list.push({
          courseId: bundle.course.id,
          courseTitle: bundle.course.title,
          spot,
          distanceMeters: getDistanceMeters(currentCoords, spot.coords),
        });
      }
    }
    return list
      .filter(({ distanceMeters }) => distanceMeters <= NEARBY_RADIUS_METERS)
      .sort((a, b) => a.distanceMeters - b.distanceMeters);
  }, [allCourses, currentCoords]);

  const selectedBundle = useMemo(
    () =>
      selectedCourseId
        ? allCourses.find((b) => b.course.id === selectedCourseId) ?? null
        : null,
    [allCourses, selectedCourseId]
  );

  const courseMarkers = useMemo(
    () =>
      sortedCourses.map(({ bundle }) => {
        const pts = [
          bundle.course.trailheadCoords,
          ...bundle.stops.map((s) => s.coords),
        ];
        let minLat = Infinity;
        let maxLat = -Infinity;
        let minLng = Infinity;
        let maxLng = -Infinity;
        for (const p of pts) {
          if (p.latitude < minLat) minLat = p.latitude;
          if (p.latitude > maxLat) maxLat = p.latitude;
          if (p.longitude < minLng) minLng = p.longitude;
          if (p.longitude > maxLng) maxLng = p.longitude;
        }
        const center = {
          latitude: (minLat + maxLat) / 2,
          longitude: (minLng + maxLng) / 2,
        };
        let maxDist = 0;
        for (const p of pts) {
          const d = getDistanceMeters(center, p);
          if (d > maxDist) maxDist = d;
        }
        return {
          id: bundle.course.id,
          title: bundle.course.title,
          // 도장 안은 글자가 아니라 이미지: 스탬프 이미지 → 코스 커버 →
          // 인트로/스팟 사진 순으로 첫 번째로 있는 것을 쓴다.
          imageUrl:
            bundle.course.stamp?.imageUrl ||
            bundle.course.coverImageUrl ||
            bundle.intro.imageUrl ||
            bundle.stops.find((s) => s.imageUrl)?.imageUrl ||
            undefined,
          coords: center,
          radiusMeters: Math.max(250, Math.round(maxDist + 120)),
        };
      }),
    [sortedCourses]
  );

  const mapItems = useMemo(
    () => (selectedBundle ? selectedBundle.stops : []),
    [selectedBundle]
  );

  const mapTrailhead =
    selectedBundle?.course.trailheadCoords ??
    sortedCourses[0]?.bundle.course.trailheadCoords ??
    currentCoords;

  const handleSelectCourseOnMap = (courseId: string) => {
    if (highlightedCourseId !== courseId) {
      setHighlightedCourseId(courseId);
      return;
    }
    setSelectedCourseId(courseId);
    setTab('spots');
  };

  const gpsActive = locationMode === 'gps' && gpsStatus === 'active';
  const gpsLabel =
    locationMode === 'gps'
      ? gpsActive
        ? '실시간 GPS 추적 중'
        : 'GPS 위치 확인 중…'
      : '가상 답사 위치';

  return (
    <View style={styles.screen}>
      {/* 스택 헤더와 플로팅 GPS 바가 겹치던 2중 상단 바를 하나로 합친다 */}
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <View style={styles.header}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.navigate('/')
            }
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('뒤로 가기')}
          >
            <Ionicons name="arrow-back" size={22} color={THEME.ink} />
          </Pressable>
          <View style={styles.headerTitleCol}>
            <PageTitle title={t('지금 나의 주변')} icon="gps" />
            <View style={styles.gpsRow}>
              <Ionicons
                name={locationMode === 'gps' ? 'navigate' : 'footsteps-outline'}
                size={14}
                color={gpsActive ? THEME.primary : THEME.accent}
              />
              <Text
                style={[styles.gpsText, gpsActive && styles.gpsTextActive]}
                accessibilityLiveRegion="polite"
              >
                {t(gpsLabel)}
              </Text>
            </View>
          </View>
          <Chip
            label={locationMode === 'gps' ? t('가상 모드') : t('GPS 켜기')}
            icon={locationMode === 'gps' ? 'footsteps-outline' : 'navigate-outline'}
            onPress={() =>
              setLocationMode(locationMode === 'gps' ? 'sim' : 'gps')
            }
          />
        </View>
      </SafeAreaView>

      {/* Full-screen Interactive Map */}
      <View style={styles.mapWrap}>
        <HeritageMap
          items={mapItems}
          trailheadCoords={mapTrailhead}
          currentCoords={currentCoords}
          activeId={mapItems[0]?.id ?? ''}
          stamps={stamps}
          notifyRadiusMeters={notifyRadiusMeters}
          isSimMode={locationMode === 'sim'}
          // '지금 여기'로 들어오면 GPS 수신 전이라도 현재 위치를
          // 지도 중앙에 두고, 실제 좌표가 들어오면 그 위치로 따라간다.
          followUserLocation={locationMode === 'gps'}
          fullScreen
          userHeading={gpsHeading}
          courseMarkers={courseMarkers}
          activeCourseMarkerId={highlightedCourseId}
          onSelectCourseMarker={handleSelectCourseOnMap}
          onSelectHeritage={(spot) => router.push(`/heritage/${spot.id}`)}
        />

        {selectedBundle ? (
          <Pressable
            onPress={() => {
              setSelectedCourseId(null);
              setHighlightedCourseId(null);
              setTab('courses');
            }}
            style={({ pressed }) => [styles.backAllBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('전체 코스 보기, 현재 {title} 선택됨', {
              title: selectedBundle.course.title,
            })}
          >
            <Ionicons name="arrow-back" size={16} color={THEME.onPrimary} />
            <Text style={styles.backAllText} numberOfLines={1}>
              {t('전체 코스 보기 · {title}', {
                title: selectedBundle.course.title,
              })}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {/* Swipe-up Bottom Sheet */}
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        <View {...panResponder.panHandlers} style={styles.sheetHeader}>
          <Pressable
            onPress={() => animateSheet(!expanded)}
            style={({ pressed }) => [styles.handleTouch, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={expanded ? t('주변 목록 접기') : t('주변 목록 펼치기')}
            accessibilityState={{ expanded }}
          >
            <View style={styles.handleBar} />
            <Text style={styles.swipeHint}>
              {expanded
                ? t('아래로 스와이프하여 지도 넓게 보기')
                : t('위로 스와이프하여 주변 코스 · 스팟 보기')}
            </Text>
          </Pressable>

          <View style={styles.tabRow} accessibilityRole="tablist">
            <Pressable
              onPress={() => {
                setTab('courses');
                if (!expanded) animateSheet(true);
              }}
              style={({ pressed }) => [
                styles.tabBtn,
                tab === 'courses' && styles.tabBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityLabel={t('주변 코스 {n}개', { n: sortedCourses.length })}
              accessibilityState={{ selected: tab === 'courses' }}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === 'courses' && styles.tabTextActive,
                ]}
              >
                {t('주변 코스 ({n})', { n: sortedCourses.length })}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setTab('spots');
                if (!expanded) animateSheet(true);
              }}
              style={({ pressed }) => [
                styles.tabBtn,
                tab === 'spots' && styles.tabBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityLabel={t('주변 스팟 {n}개', { n: sortedSpots.length })}
              accessibilityState={{ selected: tab === 'spots' }}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === 'spots' && styles.tabTextActive,
                ]}
              >
                {t('주변 스팟 ({n})', { n: sortedSpots.length })}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'courses' ? (
            sortedCourses.length > 0 ? (
              sortedCourses.map(({ bundle, distanceMeters }) => (
                <Card
                  key={bundle.course.id}
                  onPress={() => {
                    selectCourse(bundle.course.id);
                    router.push({ pathname: '/live', params: { mode: 'pocket', courseId: bundle.course.id } });
                  }}
                  accessibilityLabel={t('{title}, {distance}, 눌러서 답사 시작', {
                    title: bundle.course.title,
                    distance: formatDistance(distanceMeters),
                  })}
                  style={styles.card}
                >
                  <View style={styles.cardMain}>
                    <Text style={styles.cardTitle}>{bundle.course.title}</Text>
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {t('{region} · 스팟 {n}곳', {
                        region: t(bundle.course.region),
                        n: bundle.stops.length,
                      })}
                    </Text>
                  </View>
                  <View style={styles.distBadge}>
                    <Text style={styles.distText}>
                      {formatDistance(distanceMeters)}
                    </Text>
                  </View>
                </Card>
              ))
            ) : (
              <EmptyState
                icon="map-outline"
                title={t('주변 코스 없음')}
                message={t('반경 10km 이내에 답사 코스가 없습니다.')}
              />
            )
          ) : sortedSpots.length > 0 ? (
            sortedSpots.map(
              ({ courseId, courseTitle, spot, distanceMeters }) => (
                <Card
                  key={`${courseId}:${spot.id}`}
                  onPress={() => router.push(`/heritage/${spot.id}`)}
                  accessibilityLabel={t('{name}, {distance}, 해설 보기', {
                    name: spot.name,
                    distance: formatDistance(distanceMeters),
                  })}
                  style={styles.card}
                >
                  <View style={styles.cardMain}>
                    <Text style={styles.cardTitle}>{spot.name}</Text>
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {courseTitle}
                    </Text>
                  </View>
                  <View style={styles.distBadge}>
                    <Text style={styles.distText}>
                      {formatDistance(distanceMeters)}
                    </Text>
                  </View>
                </Card>
              )
            )
          ) : (
            <EmptyState
              icon="leaf-outline"
              title={t('주변 스팟 없음')}
              message={t('반경 10km 이내에 문화유산 스팟이 없습니다.')}
            />
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  headerSafe: {
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    gap: 2,
  },
  gpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  // GPS 확인 중/가상 = 테라코타(진행), 추적 중 = 딥그린(완료·활성)
  gpsText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  gpsTextActive: {
    color: THEME.primary,
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  backAllBtn: {
    position: 'absolute',
    top: SPACE.md,
    left: SPACE.md,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.primary,
    minHeight: 44,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.pill,
    maxWidth: '85%',
    ...SHADOW.floating,
  },
  backAllText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    flexShrink: 1,
  },
  sheet: {
    backgroundColor: THEME.card,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    ...SHADOW.floating,
  },
  sheetHeader: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.xs,
    paddingBottom: SPACE.md,
    gap: SPACE.xs,
    backgroundColor: THEME.card,
  },
  handleTouch: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
  },
  swipeHint: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  tabRow: {
    flexDirection: 'row',
    gap: SPACE.xs,
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.pill,
    padding: SPACE.xs,
  },
  tabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
  },
  tabBtnActive: {
    backgroundColor: THEME.primary,
  },
  tabText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  tabTextActive: {
    color: THEME.onPrimary,
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.xl,
    gap: SPACE.md,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 64,
  },
  cardMain: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  cardSub: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  distBadge: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
  },
  distText: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
});
