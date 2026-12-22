import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker, Polyline } from 'react-native-maps';
import { RADIUS, SHADOW, THEME } from '@/constants/theme';
import { DocentIcon } from './icons';
import { optimizedImageUrl } from '@/utils/imageProxy';
import {
  clampSealZoom,
  courseStartCoords,
  HeritageMapProps,
  SEAL_COURSE_MAX_SIZE,
  SEAL_SPOT_MAX_SIZE,
  sealMarkerSizesForZoom,
  spotMarkerOffsets,
} from './HeritageMap.types';
import { useT } from '@/i18n';
import {
  getWalkingRoute,
  splitRouteAtSpot,
  walkingRouteSignature,
} from '@/services/walkingRoute';
import { Coordinates } from '@/types/heritage';

// 한 번 로딩된 마커 썸네일은 기억해, 마커가 재생성돼도
// 아이콘 모티프에서 사진으로 깜빡이며 바뀌지 않게 한다.
const sealLoadedThumbs = new Set<string>();

// 도장 안쪽 사진. 사진이 테두리 안쪽까지 여백 없이 꽉 차며, 로딩 중에는
// 배경을 비워 하얀 공백이 보이지 않게 한다. 대표 이미지가 없거나 로딩에
// 실패했을 때만 지붕선+발자국 모티프가 드러난다. 글자는 넣지 않는다.
function SealPhoto({
  imageUrl,
  size,
  circular = false,
  borderRadius,
}: {
  imageUrl?: string;
  size: number;
  /** 코스 마커는 원형, 스팟 마커는 둥근 사각 */
  circular?: boolean;
  borderRadius?: number;
}) {
  const [failed, setFailed] = useState(false);
  const [proxyFailed, setProxyFailed] = useState(false);
  const thumbUrl = imageUrl ? optimizedImageUrl(imageUrl, 320) : undefined;
  const knownLoaded = thumbUrl ? sealLoadedThumbs.has(thumbUrl) : false;
  const [opacity] = useState(() => new Animated.Value(knownLoaded ? 1 : 0));
  return (
    <View
      style={[
        styles.sealPhoto,
        {
          width: size,
          height: size,
          borderRadius: circular ? size / 2 : (borderRadius ?? Math.round(size * 0.18)),
        },
      ]}
    >
      {!imageUrl || failed ? (
        <DocentIcon name="home" size={Math.round(size * 0.82)} />
      ) : null}
      {imageUrl && !failed ? (
        <Animated.Image
          source={{ uri: proxyFailed ? imageUrl : thumbUrl }}
          style={[styles.sealPhotoImg, { opacity }]}
          resizeMode="cover"
          onLoad={() => {
            if (thumbUrl) sealLoadedThumbs.add(thumbUrl);
            Animated.timing(opacity, {
              toValue: 1,
              duration: knownLoaded ? 0 : 250,
              useNativeDriver: true,
            }).start();
          }}
          onError={() => {
            if (!proxyFailed && thumbUrl !== imageUrl) setProxyFailed(true);
            else setFailed(true);
          }}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}

export function HeritageMap({
  items,
  routePoints = [],
  trailheadCoords,
  currentCoords,
  activeId,
  stamps,
  // notifyRadiusMeters는 알림 판정용 prop으로만 유지하고, 지도에
  // 반경 음영 원은 그리지 않는다.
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
  const t = useT();
  const mapRef = useRef<MapView | null>(null);
  const [followUser, setFollowUser] = useState(true);
  // 웹과 동일: '지금 여기' 버튼을 누른 시점의 fitAllMarkers 값을
  // 기억해 코스 전체 보기 중에도 중앙 이동이 유지되게 한다.
  const [centerOverride, setCenterOverride] = useState<boolean | null>(null);
  const centerOnUser = centerOverride !== null && centerOverride === fitAllMarkers;
  const hasCenteredOnUserRef = useRef(false);
  const lastFitSignatureRef = useRef('');
  const wasFollowingGpsRef = useRef(false);
  // 사용자가 맞춰 둔 줌을 따라가기 중에도 유지한다.
  const regionDeltaRef = useRef({ latitudeDelta: 0.0038, longitudeDelta: 0.0038 });
  // 스탬프 마커 크기용 줌(14~18). longitudeDelta 0.0038을 줌 16으로 보고
  // 환산하며, 크기가 실제로 변하는 단계에서만 상태가 바뀐다.
  const [sealZoom, setSealZoom] = useState(16);
  const sealSizes = sealMarkerSizesForZoom(sealZoom);
  const startCoords = courseStartCoords(trailheadCoords, items);
  const markerOffsets = spotMarkerOffsets(items, sealZoom, sealSizes.spot);

  // 웹 지도와 같은 순서: 출발지 → 스팟(사이에 수동 경유 포인트) → 나머지 경유 포인트.
  const straightRouteCoordinates: Coordinates[] = [
    startCoords,
    ...items.flatMap((item) => [
      item.coords,
      ...routePoints
        .filter((point) => point.insertAfterSpotOrder === item.order)
        .map((point) => point.coords),
    ]),
    ...routePoints
      .filter((point) => point.insertAfterSpotOrder == null)
      .map((point) => point.coords),
  ];
  const routeSignature = walkingRouteSignature(straightRouteCoordinates);
  // 실제 도보 경로. 조회 전/실패 시에는 직선 폴백을 그린다.
  const [walkingRoute, setWalkingRoute] = useState<{
    signature: string;
    coords: Coordinates[];
  } | null>(null);

  useEffect(() => {
    if (items.length === 0 || straightRouteCoordinates.length < 2) return;
    if (walkingRoute?.signature === routeSignature) return;
    let cancelled = false;
    void getWalkingRoute(straightRouteCoordinates).then((coords) => {
      // 실패하면 상태를 남기지 않아 다음 렌더/스팟 이동 때 재시도된다.
      if (cancelled || !coords || coords.length < 2) return;
      setWalkingRoute({ signature: routeSignature, coords });
    });
    return () => {
      cancelled = true;
    };
    // straightRouteCoordinates는 매 렌더 새 배열이라 서명으로만 판단한다.
    // activeId: 조회 실패 후 스팟을 넘기면 재시도되게 한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeSignature, items.length, walkingRoute?.signature, activeId]);

  const routeCoordinates =
    walkingRoute?.signature === routeSignature
      ? walkingRoute.coords
      : straightRouteCoordinates;
  // 동선은 실선으로, 현재 스팟 기준 지나온 구간은 옅게·남은 구간은 진하게.
  const activeSpotCoords =
    items.find((item) => item.id === activeId)?.coords ?? null;
  const { past: pastRouteCoordinates, remaining: remainingRouteCoordinates } =
    splitRouteAtSpot(routeCoordinates, activeSpotCoords);
  // 주변 화면 개요: 스팟 대신 코스 도장 마커를 보여준다.
  const isCourseOverview = Boolean(courseMarkers?.length) && items.length === 0;

  // Center near active course if user is far away, or follow user near site
  const isNearCourse =
    Math.abs(currentCoords.latitude - trailheadCoords.latitude) < 0.05 &&
    Math.abs(currentCoords.longitude - trailheadCoords.longitude) < 0.05;

  const initialTarget = isNearCourse ? currentCoords : trailheadCoords;

  // 가상 모드 전체 보기: 진입/코스 변경 시에만 맞추고,
  // 이후 사용자가 확대/이동하면 다시 맞추지 않는다.
  useEffect(() => {
    if (!fitAllMarkers) {
      lastFitSignatureRef.current = '';
      return;
    }
    if (!mapRef.current || centerOnUser || items.length === 0) return;
    const coords = [trailheadCoords, ...items.map((item) => item.coords)];
    const signature = coords
      .map((coord) => `${coord.latitude.toFixed(6)},${coord.longitude.toFixed(6)}`)
      .join('|');
    if (signature === lastFitSignatureRef.current) return;
    lastFitSignatureRef.current = signature;
    mapRef.current.fitToCoordinates(coords, {
      edgePadding: { top: 120, right: 72, bottom: 150, left: 48 },
      animated: false,
    });
  }, [fitAllMarkers, centerOnUser, items, trailheadCoords]);

  // GPS 위치를 처음 받거나 GPS 모드로 돌아오면 따라가기를 다시 켠다.
  useEffect(() => {
    if (followUserLocation && !wasFollowingGpsRef.current) {
      hasCenteredOnUserRef.current = false;
      setFollowUser(true);
    }
    wasFollowingGpsRef.current = followUserLocation;
  }, [followUserLocation]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (fitAllMarkers && !centerOnUser) return;

    if (followUserLocation || centerOnUser) {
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
    centerOnUser,
    followUser,
    followUserLocation,
  ]);

  const handleCenterOnUser = () => {
    setFollowUser(true);
    setCenterOverride(fitAllMarkers);
    hasCenteredOnUserRef.current = true;
    regionDeltaRef.current = { latitudeDelta: 0.0038, longitudeDelta: 0.0038 };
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
        // 가상 모드에서는 방향 표시(나침반)와 지도 회전을 해제해 북쪽 고정
        showsCompass={!isSimMode}
        rotateEnabled={!isSimMode}
        onPanDrag={() => {
          setFollowUser(false);
          setCenterOverride(null);
        }}
        onRegionChangeComplete={(region) => {
          regionDeltaRef.current = {
            latitudeDelta: region.latitudeDelta,
            longitudeDelta: region.longitudeDelta,
          };
          // 제스처가 끝난 시점에만 마커 크기를 갱신해 연속 재렌더를 막는다.
          if (region.longitudeDelta > 0) {
            const equivalentZoom =
              16 + Math.log2(0.0038 / region.longitudeDelta);
            const next = clampSealZoom(equivalentZoom);
            setSealZoom((prev) => (prev === next ? prev : next));
          }
        }}
        onPress={(e) => {
          if (isSimMode && onSimMoveToCoords) {
            onSimMoveToCoords(e.nativeEvent.coordinate);
          }
        }}
      >
        {!isCourseOverview && pastRouteCoordinates.length >= 2 ? (
          <Polyline
            coordinates={pastRouteCoordinates}
            strokeColor="rgba(46, 71, 57, 0.3)"
            strokeWidth={4}
          />
        ) : null}
        {!isCourseOverview && remainingRouteCoordinates.length >= 2 ? (
          <Polyline
            coordinates={remainingRouteCoordinates}
            strokeColor={THEME.primary}
            strokeWidth={4}
          />
        ) : null}

        {/* Current position (반경 음영 원은 그리지 않는다) */}
        {showUserLocation && isSimMode && (
          <Marker
            coordinate={currentCoords}
            title={t('내 가상 위치')}
            description={t('지도를 탭하면 이 위치로 이동합니다')}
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
                  <Marker
                    key={cm.id}
                    coordinate={cm.coords}
                    title={cm.title}
                    onPress={() => onSelectCourseMarker?.(cm.id)}
                    anchor={{ x: 0.5, y: 0.5 }}
                  >
                    <View
                      style={[
                        styles.courseSeal,
                        isActiveCourse && styles.courseSealActive,
                        {
                          width: sealSizes.course,
                          height: sealSizes.course,
                          borderRadius: sealSizes.course / 2,
                          transform: [
                            {
                              scale: isActiveCourse
                                ? Math.min(
                                    1.12,
                                    SEAL_COURSE_MAX_SIZE / sealSizes.course
                                  )
                                : 1,
                            },
                          ],
                        },
                      ]}
                    >
                      <SealPhoto
                        imageUrl={cm.imageUrl}
                        size={sealSizes.course - 6}
                        circular
                      />
                    </View>
                    <Callout tooltip>
                      <View style={styles.markerCallout}>
                        <Text style={styles.markerCalloutText}>{cm.title}</Text>
                        <Text style={styles.courseCalloutHint}>
                          {t('한 번 더 누르면 스팟 보기')}
                        </Text>
                      </View>
                    </Callout>
                  </Marker>
              );
            })
          : null}

        {!isCourseOverview ? (
          <>
            <Marker
              coordinate={startCoords}
              title={t('출발')}
              anchor={{ x: 0.5, y: 1 }}
              zIndex={600}
            >
              <View style={styles.endpointWrap}>
                <View style={[styles.endpointPin, styles.endpointStart]}>
                  <Text style={styles.endpointText}>{t('출발')}</Text>
                </View>
                <View style={[styles.endpointStem, styles.endpointStart]} />
              </View>
            </Marker>
            {items.length > 0 ? (
              <Marker
                coordinate={items[items.length - 1].coords}
                title={t('도착')}
                anchor={{ x: 0.5, y: 1 }}
                zIndex={600}
              >
                <View style={styles.endpointWrap}>
                  <View style={[styles.endpointPin, styles.endpointFinish]}>
                    <Text style={styles.endpointText}>{t('도착')}</Text>
                  </View>
                  <View style={[styles.endpointStem, styles.endpointFinish]} />
                </View>
              </Marker>
            ) : null}
          </>
        ) : null}

        {items.map((item) => {
          const isActive = item.id === activeId;
          const isStamped = Boolean(stamps[item.id]);
          // 스팟 숫자 폰트 2배: 배지도 함께 키워 최대 120px까지.
          const badgeSize = Math.min(
            120,
            Math.max(32, Math.round(sealSizes.spot * 0.6))
          );
          const badgeFont = Math.round(badgeSize * 0.6);
          const badgeOffset = Math.max(14, Math.round(badgeSize * 0.23));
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
                  styles.markerSealWrap,
                  {
                    transform: [
                      { translateX: markerOffsets.get(item.id)?.x ?? 0 },
                      { translateY: markerOffsets.get(item.id)?.y ?? 0 },
                    ],
                  },
                ]}
              >
                <View
                  style={[
                    styles.markerSeal,
                    isStamped && styles.markerStamped,
                    isActive && !isStamped && styles.markerActive,
                    isActive && styles.markerSelected,
                    {
                      width: sealSizes.spot,
                      height: sealSizes.spot,
                      borderRadius: Math.round(sealSizes.spot * 0.22),
                      transform: [
                        { rotate: '-5deg' },
                        {
                          scale: isActive
                            ? Math.min(
                                1.1,
                                SEAL_SPOT_MAX_SIZE / sealSizes.spot
                              )
                            : 1,
                        },
                      ],
                    },
                  ]}
                >
                  <SealPhoto
                    imageUrl={item.imageUrl || undefined}
                    size={sealSizes.spot - 6}
                    borderRadius={Math.max(
                      0,
                      Math.round(sealSizes.spot * 0.22) - 3
                    )}
                  />
                  {isStamped ? (
                    <View
                      style={[
                        styles.stampedBadge,
                        {
                          width: badgeSize,
                          height: badgeSize,
                          borderRadius: Math.ceil(badgeSize / 2),
                          left: -badgeOffset,
                          top: -badgeOffset,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.badgeText, { fontSize: badgeFont }]}
                      >
                        ✓
                      </Text>
                    </View>
                  ) : null}
                  <View
                    style={[
                      styles.orderBadge,
                      isActive && styles.orderBadgeActive,
                      isStamped && styles.orderBadgeStamped,
                      {
                        minWidth: badgeSize,
                        height: badgeSize,
                        borderRadius: Math.ceil(badgeSize / 2),
                        right: -badgeOffset,
                        bottom: -badgeOffset,
                      },
                    ]}
                  >
                    <Text style={[styles.badgeText, { fontSize: badgeFont }]}>
                      {item.order}
                    </Text>
                  </View>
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
          hitSlop={10}
          accessibilityLabel={t('내 위치로 이동하고 따라가기')}
          accessibilityState={{ selected: followUser }}
        >
          <DocentIcon
            name="here"
            size={24}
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
  endpointWrap: {
    alignItems: 'center',
  },
  endpointPin: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  endpointStart: {
    backgroundColor: THEME.primary,
  },
  endpointFinish: {
    backgroundColor: THEME.accent,
  },
  endpointStem: {
    width: 2,
    height: 7,
  },
  endpointText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '800',
  },
  markerSealWrap: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerSeal: {
    width: 38,
    height: 38,
    borderRadius: 7,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-5deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  sealPhoto: {
    borderRadius: 5,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  sealPhotoImg: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  orderBadge: {
    position: 'absolute',
    right: -7,
    bottom: -7,
    minWidth: 15,
    height: 15,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: THEME.ink,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 숫자 배지 색: 현재 스팟은 테라코타, 완료한 스팟은 딥그린(완료 우선).
  orderBadgeActive: {
    backgroundColor: THEME.accent,
  },
  orderBadgeStamped: {
    backgroundColor: THEME.primary,
  },
  stampedBadge: {
    position: 'absolute',
    left: -7,
    top: -7,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: THEME.accent,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    lineHeight: 11,
  },
  markerStamped: {
    backgroundColor: 'transparent',
    borderColor: THEME.accent,
  },
  markerActive: {
    backgroundColor: 'transparent',
    borderColor: THEME.primary,
  },
  markerSelected: {
    borderColor: THEME.primary,
    transform: [{ rotate: '-5deg' }, { scale: 1.1 }],
  },
  markerCallout: {
    backgroundColor: 'rgba(31,36,33,0.92)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  courseSeal: {
    width: 46,
    height: 46,
    borderRadius: 9,
    backgroundColor: 'transparent',
    borderWidth: 3,
    borderColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  courseSealActive: {
    backgroundColor: 'transparent',
    borderColor: THEME.primary,
    transform: [{ scale: 1.12 }],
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
    width: 50,
    height: 50,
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
