import React, { useMemo, useState } from 'react';
import {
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

export default function NearbyHeritageScreen() {
  const {
    allCourses,
    currentCoords,
    locationMode,
    setLocationMode,
    gpsStatus,
    stamps,
    notifyRadiusMeters,
    selectCourse,
  } = useDocent();

  const [tab, setTab] = useState<'courses' | 'spots'>('courses');

  const sortedCourses = useMemo(() => {
    return allCourses
      .map((bundle) => {
        const dist = getDistanceMeters(currentCoords, bundle.course.trailheadCoords);
        return { bundle, distanceMeters: dist };
      })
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

  const allMapSpots = useMemo(
    () => sortedSpots.map((s) => s.spot),
    [sortedSpots]
  );

  const mapTrailhead =
    sortedCourses[0]?.bundle.course.trailheadCoords ?? currentCoords;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* GPS Mode Header */}
      <View style={styles.topRow}>
        <View style={styles.gpsInfo}>
          <Ionicons
            name={locationMode === 'gps' ? 'navigate' : 'footsteps-outline'}
            size={15}
            color={THEME.primary}
          />
          <Text style={styles.gpsText}>
            {locationMode === 'gps'
              ? gpsStatus === 'active'
                ? '실제 GPS 위치 기준 거리순'
                : 'GPS 위치 확인 중...'
              : '가상 답사 위치 기준'}
          </Text>
        </View>
        <Pressable
          onPress={() =>
            setLocationMode(locationMode === 'gps' ? 'sim' : 'gps')
          }
          style={styles.modeBtn}
        >
          <Text style={styles.modeBtnText}>
            {locationMode === 'gps' ? '가상 모드로' : '실제 GPS 켜기'}
          </Text>
        </Pressable>
      </View>

      {/* Interactive Map */}
      <HeritageMap
        items={allMapSpots}
        trailheadCoords={mapTrailhead}
        currentCoords={currentCoords}
        activeId={sortedSpots[0]?.spot.id ?? ''}
        stamps={stamps}
        notifyRadiusMeters={notifyRadiusMeters}
        isSimMode={locationMode === 'sim'}
        onSelectHeritage={(spot) => router.push(`/heritage/${spot.id}`)}
      />

      {/* Segmented Tabs: Courses vs Spots */}
      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setTab('courses')}
          style={[styles.tabBtn, tab === 'courses' && styles.tabBtnActive]}
        >
          <Text
            style={[styles.tabText, tab === 'courses' && styles.tabTextActive]}
          >
            주변 코스 ({sortedCourses.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('spots')}
          style={[styles.tabBtn, tab === 'spots' && styles.tabBtnActive]}
        >
          <Text
            style={[styles.tabText, tab === 'spots' && styles.tabTextActive]}
          >
            주변 스팟 ({sortedSpots.length})
          </Text>
        </Pressable>
      </View>

      {/* List */}
      {tab === 'courses' ? (
        <View style={styles.list}>
          {sortedCourses.map(({ bundle, distanceMeters }) => (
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
          ))}
        </View>
      ) : (
        <View style={styles.list}>
          {sortedSpots.map(({ courseId, courseTitle, spot, distanceMeters }) => (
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
          ))}
        </View>
      )}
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
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  gpsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gpsText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  modeBtn: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  tabText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 14,
    padding: 14,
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
    fontSize: 15,
    fontWeight: '800',
    color: THEME.ink,
  },
  cardSub: {
    fontSize: 12.5,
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
