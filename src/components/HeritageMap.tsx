import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Circle, Marker, Polyline } from 'react-native-maps';
import { RADIUS, SHADOW, THEME } from '@/constants/theme';
import { DocentIcon } from './icons';
import { HeritageMapProps } from './HeritageMap.types';

export function HeritageMap({
  items,
  trailheadCoords,
  currentCoords,
  activeId,
  stamps,
  notifyRadiusMeters,
  isSimMode,
  showUserLocation = true,
  followUserLocation = false,
  showMapControls = true,
  controlsTopInset = 10,
  fitAllMarkers = false,
  fullScreen = false,
  courseMarkers,
  activeCourseMarkerId,
  onSelectCourseMarker,
  onSelectHeritage,
  onSimMoveToCoords,
}: HeritageMapProps) {
  const mapRef = useRef<MapView | null>(null);
  const [followUser, setFollowUser] = useState(true);
  const hasCenteredOnUserRef = useRef(false);
  const wasFollowingGpsRef = useRef(false);
  // 사용자가 맞춰 둔 줌을 따라가기 중에도 유지한다.
  const regionDeltaRef = useRef({ latitudeDelta: 0.0038, longitudeDelta: 0.0038 });

  const routeCoordinates = [trailheadCoords, ...items.map((item) => item.coords)];
  // 주변 화면 개요: 스팟 대신 코스 도장 마커를 보여준다.
  const isCourseOverview = Boolean(courseMarkers?.length) && items.length === 0;

  // Center near active course if user is far away, or follow user near site
  const isNearCourse =
    Math.abs(currentCoords.latitude - trailheadCoords.latitude) < 0.05 &&
    Math.abs(currentCoords.longitude - trailheadCoords.longitude) < 0.05;

  const initialTarget = isNearCourse ? currentCoords : trailheadCoords;

  useEffect(() => {
    if (!mapRef.current || !fitAllMarkers || items.length === 0) return;
    mapRef.current.fitToCoordinates(
      [trailheadCoords, ...items.map((item) => item.coords)],
      { edgePadding: { top: 42, right: 42, bottom: 42, left: 42 }, animated: false }
    );
  }, [fitAllMarkers, items, trailheadCoords]);

  // GPS 위치를 처음 받거나 GPS 모드로 돌아오면 따라가기를 다시 켠다.
  useEffect(() => {
    if (followUserLocation && !wasFollowingGpsRef.current) {
      hasCenteredOnUserRef.current = false;
      setFollowUser(true);
    }
    wasFollowingGpsRef.current = followUserLocation;
  }, [followUserLocation]);

  useEffect(() => {
    if (!mapRef.current || fitAllMarkers) return;

    if (followUserLocation) {
      // 실제 GPS 위치가 있으면 코스와 멀리 떨어져 있어도 내 위치를
      // 지도 중앙에 둔다. 드래그로 둘러보는 중(followUser=false)에는
      // 강제로 끌어오지 않는다.
      if (!followUser) return;
      const isFirstCenter = !hasCenteredOnUserRef.current;
      mapRef.current.animateToRegion(
        {
          latitude: currentCoords.latitude,
          longitude: currentCoords.longitude,
          ...(isFirstCenter
            ? { latitudeDelta: 0.0038, longitudeDelta: 0.0038 }
            : regionDeltaRef.current),
        },
        450
      );
      hasCenteredOnUserRef.current = true;
      return;
    }

    // 가상 모드/위치 미수신: 기존처럼 코스 근처면 현재(가상) 위치,
    // 멀면 출발지를 중심으로 보여준다.
    if (isNearCourse) {
      mapRef.current.animateToRegion(
        {
          latitude: currentCoords.latitude,
          longitude: currentCoords.longitude,
          latitudeDelta: 0.0038,
          longitudeDelta: 0.0038,
        },
        450
      );
    } else {
      mapRef.current.animateToRegion(
        {
          latitude: trailheadCoords.latitude,
          longitude: trailheadCoords.longitude,
          latitudeDelta: 0.0045,
          longitudeDelta: 0.0045,
        },
        450
      );
    }
  }, [
    currentCoords.latitude,
    currentCoords.longitude,
    isNearCourse,
    trailheadCoords.latitude,
    trailheadCoords.longitude,
    fitAllMarkers,
    followUser,
    followUserLocation,
  ]);

  const handleCenterOnUser = () => {
    setFollowUser(true);
    hasCenteredOnUserRef.current = true;
    mapRef.current?.animateToRegion(
      {
        latitude: currentCoords.latitude,
        longitude: currentCoords.longitude,
        latitudeDelta: 0.0038,
        longitudeDelta: 0.0038,
      },
      450
    );
  };

  return (
    <View style={[styles.container, fullScreen && styles.containerFull]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: initialTarget.latitude,
          longitude: initialTarget.longitude,
          latitudeDelta: 0.0038,
          longitudeDelta: 0.0038,
        }}
        showsUserLocation={showUserLocation && !isSimMode}
        showsMyLocationButton={false}
        onPanDrag={() => setFollowUser(false)}
        onRegionChangeComplete={(region) => {
          regionDeltaRef.current = {
            latitudeDelta: region.latitudeDelta,
            longitudeDelta: region.longitudeDelta,
          };
        }}
        onPress={(e) => {
          if (isSimMode && onSimMoveToCoords) {
            onSimMoveToCoords(e.nativeEvent.coordinate);
          }
        }}
      >
        {!isCourseOverview ? <Polyline
          coordinates={routeCoordinates}
          strokeColor={THEME.primary}
          strokeWidth={3}
          lineDashPattern={[6, 4]}
        /> : null}

        {/* Current position & notification radius */}
        {showUserLocation ? <Circle
          center={currentCoords}
          radius={notifyRadiusMeters}
          fillColor="rgba(45, 90, 76, 0.12)"
          strokeColor="rgba(45, 90, 76, 0.45)"
          strokeWidth={1.5}
        /> : null}

        {showUserLocation && isSimMode && (
          <Marker
            coordinate={currentCoords}
            title="내 가상 위치"
            description="지도를 탭하면 이 위치로 이동합니다"
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View style={styles.simUserPin}>
              <View style={styles.simUserCore} />
            </View>
          </Marker>
        )}

        {isCourseOverview
          ? courseMarkers!.map((cm) => {
              const isActiveCourse = cm.id === activeCourseMarkerId;
              return (
                <React.Fragment key={cm.id}>
                  <Circle
                    center={cm.coords}
                    radius={cm.radiusMeters ?? 450}
                    fillColor="rgba(46, 71, 57, 0.12)"
                    strokeColor={THEME.primary}
                    strokeWidth={1.5}
                  />
                  <Marker
                    coordinate={cm.coords}
                    title={cm.title}
                    onPress={() => onSelectCourseMarker?.(cm.id)}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View
                      style={[
                        styles.courseSeal,
                        isActiveCourse && styles.courseSealActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.courseSealInner,
                          isActiveCourse && styles.markerSealInnerLight,
                        ]}
                      >
                        <Text
                          style={[
                            styles.courseSealLabel,
                            isActiveCourse && styles.markerNumberLight,
                          ]}
                        >
                          {cm.sealLabel ?? Array.from(cm.title.trim())[0] ?? '길'}
                        </Text>
                      </View>
                    </View>
                    <Callout tooltip>
                      <View style={styles.markerCallout}>
                        <Text style={styles.markerCalloutText}>{cm.title}</Text>
                        <Text style={styles.courseCalloutHint}>
                          한 번 더 누르면 스팟 보기
                        </Text>
                      </View>
                    </Callout>
                  </Marker>
                </React.Fragment>
              );
            })
          : null}

        {!isCourseOverview ? <Marker
          coordinate={trailheadCoords}
          title="선암사 매표소 · 출발지"
          anchor={{ x: 0.5, y: 0.5 }}
        >
          <View style={styles.trailheadPin}>
            <Text style={styles.trailheadText}>출발</Text>
          </View>
        </Marker> : null}

        {items.map((item) => {
          const isActive = item.id === activeId;
          const isStamped = Boolean(stamps[item.id]);
          return (
            <Marker
              key={item.id}
              coordinate={item.coords}
              title={item.name}
              onPress={() => onSelectHeritage(item)}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              <View
                style={[
                  styles.markerSeal,
                  isStamped && styles.markerStamped,
                  isActive && !isStamped && styles.markerActive,
                  isActive && styles.markerSelected,
                ]}
              >
                <View
                  style={[
                    styles.markerSealInner,
                    (isStamped || isActive) && styles.markerSealInnerLight,
                  ]}
                >
                  <Text
                    style={[
                      styles.markerNumber,
                      (isActive || isStamped) && styles.markerNumberLight,
                    ]}
                  >
                    {isStamped ? '✓' : item.order}
                  </Text>
                </View>
              </View>
              <Callout tooltip>
                <View style={styles.markerCallout}>
                  <Text style={styles.markerCalloutText}>{item.name}</Text>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      {showMapControls && showUserLocation ? (
        <Pressable
          onPress={handleCenterOnUser}
          style={({ pressed }) => [
            styles.locateBtn,
            { top: controlsTopInset },
            followUser && styles.locateBtnActive,
            pressed && styles.locateBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="내 위치로 이동하고 따라가기"
          accessibilityState={{ selected: followUser }}
        >
          <DocentIcon
            name="gps"
            size={22}
            filled={followUser}
            color={followUser ? THEME.onPrimary : THEME.primary}
            accentColor={followUser ? THEME.accentSoft : THEME.accent}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 250,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.primarySoft,
  },
  map: {
    flex: 1,
  },
  containerFull: {
    flex: 1,
    height: '100%',
    borderRadius: 0,
    borderWidth: 0,
  },
  simUserPin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(158, 71, 42, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  simUserCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: THEME.accent,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  trailheadPin: {
    backgroundColor: THEME.ink,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  trailheadText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  markerSeal: {
    width: 32,
    height: 32,
    borderRadius: 7,
    backgroundColor: 'rgba(255,253,248,0.94)',
    borderWidth: 2,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-5deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  markerSealInner: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(158,71,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerSealInnerLight: {
    borderColor: 'rgba(255,255,255,0.78)',
  },
  markerStamped: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  markerActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  markerSelected: {
    borderColor: THEME.primary,
    transform: [{ rotate: '-5deg' }, { scale: 1.1 }],
  },
  markerNumber: {
    fontSize: 13,
    fontWeight: '900',
    color: THEME.accent,
  },
  markerNumberLight: {
    color: '#FFFFFF',
  },
  markerCallout: {
    backgroundColor: 'rgba(31,36,33,0.92)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  courseSeal: {
    width: 40,
    height: 40,
    borderRadius: 9,
    backgroundColor: 'rgba(255,253,248,0.96)',
    borderWidth: 2,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-5deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  courseSealActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
    transform: [{ rotate: '-5deg' }, { scale: 1.12 }],
  },
  courseSealInner: {
    width: 30,
    height: 30,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(158,71,42,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseSealLabel: {
    fontSize: 17,
    fontWeight: '900',
    color: THEME.accent,
  },
  courseCalloutHint: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  markerCalloutText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  locateBtn: {
    position: 'absolute',
    right: 12,
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
  locateBtnPressed: { opacity: 0.82, transform: [{ scale: 0.96 }] },
  locateBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  legendBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(31, 36, 33, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  legendText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
});
