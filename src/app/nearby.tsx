import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { formatDistance, getDistanceMeters } from '@/utils/geo';

const COLLAPSED_HEIGHT = 104;
const EXPANDED_HEIGHT = Math.min(520, Math.round(Dimensions.get('window').height * 0.62));

export default function NearbyHeritageScreen() {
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

  const [tab, setTab] = useState<'courses' | 'spots'>('courses');
  const [expanded, setExpanded] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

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
    [sheetHeight]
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
    [animateSheet, sheetHeight]
  );

  const sortedCourses = useMemo(() => {
    return allCourses
      .map((bundle) => ({
        bundle,
        distanceMeters: getDistanceMeters(
          currentCoords,
          bundle.course.trailheadCoords
        ),
      }))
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
    return list.sort((a, b) => a.distanceMeters - b.distanceMeters);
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
    setSelectedCourseId(courseId);
    setTab('spots');
  };

  return (
    <View style={styles.screen}>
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
          fullScreen
          userHeading={gpsHeading}
          courseMarkers={courseMarkers}
          onSelectCourseMarker={handleSelectCourseOnMap}
          onSelectHeritage={(spot) => router.push(`/heritage/${spot.id}`)}
        />

        {selectedBundle ? (
          <Pressable
            onPress={() => {
              setSelectedCourseId(null);
              setTab('courses');
            }}
            style={styles.backAllBtn}
          >
            <Ionicons name="arrow-back" size={14} color="#FFFFFF" />
            <Text style={styles.backAllText}>
              전체 코스 보기 · {selectedBundle.course.title}
            </Text>
          </Pressable>
        ) : null}

        {/* Floating GPS Status Pill */}
        <View style={styles.floatingTopBar}>
          <View style={styles.gpsInfo}>
            <Ionicons
              name={locationMode === 'gps' ? 'navigate' : 'footsteps-outline'}
              size={14}
              color={THEME.primary}
            />
            <Text style={styles.gpsText}>
              {locationMode === 'gps'
                ? gpsStatus === 'active'
                  ? '실시간 GPS 추적 중'
                  : 'GPS 위치 확인 중...'
                : '가상 답사 위치'}
            </Text>
          </View>
          <Pressable
            onPress={() =>
              setLocationMode(locationMode === 'gps' ? 'sim' : 'gps')
            }
            style={styles.modeBtn}
          >
            <Text style={styles.modeBtnText}>
              {locationMode === 'gps' ? '가상 모드' : 'GPS 켜기'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Swipe-up Bottom Sheet */}
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        <View {...panResponder.panHandlers} style={styles.sheetHeader}>
          <Pressable
            onPress={() => animateSheet(!expanded)}
            style={styles.handleTouch}
          >
            <View style={styles.handleBar} />
            <Text style={styles.swipeHint}>
              {expanded
                ? '아래로 스와이프하여 지도 넓게 보기'
                : '위로 스와이프하여 주변 코스 · 스팟 보기'}
            </Text>
          </Pressable>

          <View style={styles.tabRow}>
            <Pressable
              onPress={() => {
                setTab('courses');
                if (!expanded) animateSheet(true);
              }}
              style={[styles.tabBtn, tab === 'courses' && styles.tabBtnActive]}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === 'courses' && styles.tabTextActive,
                ]}
              >
                주변 코스 ({sortedCourses.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setTab('spots');
                if (!expanded) animateSheet(true);
              }}
              style={[styles.tabBtn, tab === 'spots' && styles.tabBtnActive]}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === 'spots' && styles.tabTextActive,
                ]}
              >
                주변 스팟 ({sortedSpots.length})
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.listScroll}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {tab === 'courses'
            ? sortedCourses.map(({ bundle, distanceMeters }) => (
                <Pressable
                  key={bundle.course.id}
                  onPress={() => {
                    selectCourse(bundle.course.id);
                    router.push('/live');
                  }}
                  style={styles.card}
                >
                  <View style={styles.cardMain}>
                    <Text style={styles.cardTitle}>{bundle.course.title}</Text>
                    <Text style={styles.cardSub} numberOfLines={1}>
                      {bundle.course.region} · 스팟 {bundle.stops.length}곳
                    </Text>
                  </View>
                  <View style={styles.distBadge}>
                    <Text style={styles.distText}>
                      {formatDistance(distanceMeters)}
                    </Text>
                  </View>
                </Pressable>
              ))
            : sortedSpots.map(
                ({ courseId, courseTitle, spot, distanceMeters }) => (
                  <Pressable
                    key={`${courseId}:${spot.id}`}
                    onPress={() => router.push(`/heritage/${spot.id}`)}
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
                  </Pressable>
                )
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
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  floatingTopBar: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 54,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  gpsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  modeBtn: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  modeBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.primary,
  },
  backAllBtn: {
    position: 'absolute',
    top: 58,
    left: 12,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    maxWidth: '80%',
  },
  backAllText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: THEME.border,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
    overflow: 'hidden',
  },
  sheetHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 8,
    backgroundColor: '#FFFFFF',
  },
  handleTouch: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D0C9BC',
  },
  swipeHint: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 9,
  },
  card: {
    backgroundColor: THEME.bg,
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardMain: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  cardSub: {
    fontSize: 12,
    color: THEME.inkMuted,
  },
  distBadge: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  distText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
});
