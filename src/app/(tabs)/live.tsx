import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { CourseModePanel } from '@/components/CourseModePanel';
import { Button, CoverImage, PageTitle, PhotoScrim, PlayButton, TitleIcon } from '@/components/ui';
import { DocentIcon } from '@/components/icons';
import {
  FONT,
  PERSONA_META,
  RADIUS,
  SHADOW,
  SPACE,
  THEME,
  TYPE,
} from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { getAvailablePersonas, getPersonaScript, PERSONA_ORDER } from '@/data/courses';
import { formatDistance, getBearingDirection, getDistanceMeters } from '@/utils/geo';

// 헤더 높이: 상하 패딩 8+8 + GPS 칩 44 + 하단 보더 1 (안전영역 제외)
const HEADER_HEIGHT = 61;

// 통합 바 접힌 높이: 손잡이(10) + 이전/제목/다음 행(56) + 상하 여백(10)
const COLLAPSED_HEIGHT = 76;
const EXPANDED_HEIGHT = Math.min(
  480,
  Math.round(Dimensions.get('window').height * 0.58)
);

const FALLBACK_IMG =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const SPEED_OPTIONS = [0.8, 1.0, 1.2, 1.5];

// 포켓 사진: 로딩 실패 시 폴백 이미지로 교체해 빈/흰 화면이 남지 않게 한다.
function PocketCoverImage({ uri }: { uri: string }) {
  // uri가 바뀌면 부모의 key로 다시 마운트돼 초기값이 갱신된다
  const [src, setSrc] = useState(uri);
  return (
    <CoverImage
      source={{ uri: src }}
      style={{ backgroundColor: THEME.primary }}
      onError={() => {
        if (src !== FALLBACK_IMG) setSrc(FALLBACK_IMG);
      }}
    />
  );
}

export default function LiveDocentScreen() {
  const {
    activeBundle,
    locationMode,
    setLocationMode,
    gpsStatus,
    gpsHeading,
    simStopIndex,
    setSimStopIndex,
    setCustomSimCoords,
    currentCoords,
    nearestHeritage,
    activeZoneHeritage,
    notifyRadiusMeters,
    stamps,
    speakingId,
    audioLoadingId,
    speakHeritage,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    notes,
    saveNote,
  } = useDocent();

  // 지도/포켓/코스 3모드. /course 리다이렉트는 ?mode=course 로 들어온다.
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'map' | 'pocket' | 'course'>(
    params.mode === 'course' ? 'course' : params.mode === 'pocket' ? 'pocket' : 'map'
  );
  useEffect(() => {
    if (params.mode === 'course' || params.mode === 'pocket' || params.mode === 'map') {
      setMode(params.mode);
    }
  }, [params.mode]);
  const pocketMode = mode === 'pocket';
  const courseMode = mode === 'course';
  const availablePersonas = useMemo(
    () => getAvailablePersonas(activeBundle),
    [activeBundle]
  );
  const pocketSwipeX = useRef(new Animated.Value(0)).current;
  const pocketAnimatingRef = useRef(false);
  // 애니메이션 세대 번호. 취소된 옛 애니메이션 콜백이 새 이동을 덮어
  // 오프셋을 밀린 채 남기는 경합을 막는다.
  const pocketAnimTokenRef = useRef(0);
  // 애니메이션 콜백이 유실돼도 잠금이 풀리도록 하는 안전장치 타이머
  const pocketWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 앱 컬럼이 최대 440px이라 창 너비가 아니라 실제 스테이지 너비를 잰다
  const windowWidth = useWindowDimensions().width;
  const [pocketWidth, setPocketWidth] = useState(() => Math.min(windowWidth, 440));
  const [expanded, setExpanded] = useState(false);
  const [showPersonaMenu, setShowPersonaMenu] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [wallDraft, setWallDraft] = useState('');
  const [wallSaved, setWallSaved] = useState(false);

  const [sheetHeight] = useState(() => new Animated.Value(COLLAPSED_HEIGHT));
  const currentHeightRef = useRef(COLLAPSED_HEIGHT);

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

  const activeCourse = activeBundle.course;
  const activeIntro = activeBundle.intro;
  const activeStops = activeBundle.stops;

  const isAtTrailhead =
    locationMode === 'sim' && simStopIndex === -1 && !activeZoneHeritage;
  const focusHeritage = isAtTrailhead
    ? activeIntro
    : (activeZoneHeritage ?? nearestHeritage);

  useEffect(() => {
    setWallDraft(notes[focusHeritage.id] ?? '');
    setWallSaved(false);
  }, [focusHeritage.id, notes]);

  // 캐러셀 애니메이션 취소 + 오프셋 0 강제. 스와이프 외 이동과
  // 스팟/모드 변경은 항상 이 경로를 거쳐 밀린 오프셋이 남지 않게 한다.
  const cancelPocketAnimation = React.useCallback(() => {
    pocketAnimTokenRef.current += 1;
    if (pocketWatchdogRef.current) {
      clearTimeout(pocketWatchdogRef.current);
      pocketWatchdogRef.current = null;
    }
    pocketSwipeX.stopAnimation();
    pocketSwipeX.setValue(0);
    pocketAnimatingRef.current = false;
  }, [pocketSwipeX]);

  // 콜백 유실 대비: 일정 시간 안에 끝나지 않은 애니메이션은 강제 복구.
  // (콜백이 안 오면 pocketAnimatingRef가 true로 남아 이후 스와이프가
  // 전부 막히고, 밀린 오프셋 위치에서 화면이 멈춘 것처럼 보인다)
  const armPocketWatchdog = React.useCallback(
    (token: number) => {
      if (pocketWatchdogRef.current) clearTimeout(pocketWatchdogRef.current);
      pocketWatchdogRef.current = setTimeout(() => {
        if (token === pocketAnimTokenRef.current && pocketAnimatingRef.current) {
          cancelPocketAnimation();
        }
      }, 700);
    },
    [cancelPocketAnimation]
  );

  // 스팟/모드가 바뀌면 진행 중 애니메이션까지 취소하고 오프셋을 0으로.
  // 애니메이션 중에 외부 요인(GPS 최근접 변경, 버튼, 모드 전환)으로
  // 스팟이 바뀌면 옛 애니메이션이 새 화면을 밀어낼 수 있다.
  useEffect(() => {
    cancelPocketAnimation();
  }, [focusHeritage.id, pocketMode, cancelPocketAnimation]);

  const currentStopIdx = activeStops.findIndex((s) => s.id === focusHeritage.id);
  const prevStop =
    currentStopIdx > 0
      ? activeStops[currentStopIdx - 1]
      : currentStopIdx === 0
        ? activeIntro
        : null;
  const nextStop =
    currentStopIdx >= 0 && currentStopIdx < activeStops.length - 1
      ? activeStops[currentStopIdx + 1]
      : currentStopIdx === -1 && activeStops.length > 0
        ? activeStops[0]
        : null;

  // 통합 바 표시: 시작/마지막 배지와 이전·다음 스팟명
  const isFirstStop = currentStopIdx === 0;
  const isLastStop =
    activeStops.length > 0 && currentStopIdx === activeStops.length - 1;
  const spotBadge =
    currentStopIdx === -1
      ? '출발점'
      : isFirstStop && isLastStop
        ? '시작 · 마지막'
        : isFirstStop
          ? '시작 스팟'
          : isLastStop
            ? '마지막 스팟'
            : null;
  const prevSpotName = prevStop
    ? isFirstStop
      ? '출발점'
      : prevStop.name
    : '없음';
  const nextSpotName = nextStop ? nextStop.name : '없음';

  // 스팟 이동 단일 경로: 경계에서 되돌아가지 않고(-1 래핑 금지) 멈춘다.
  const goToStop = React.useCallback(
    (index: number) => {
      cancelPocketAnimation();
      setSimStopIndex(Math.max(-1, Math.min(activeStops.length - 1, index)));
    },
    [activeStops.length, cancelPocketAnimation, setSimStopIndex]
  );

  const pocketPanResponder = useMemo(
    () =>
      PanResponder.create({
        // GPS 모드에서도 첫 스와이프부터 동작해야 한다. 예전에는 가상(sim)
        // 모드에서만 받아서, 진입 직후(GPS) 첫 스와이프가 무시되고 하단
        // 내비 버튼을 눌러 sim으로 바뀐 뒤에야 스와이프가 먹혔다.
        // 스와이프로 스팟을 옮기면 setSimStopIndex가 sim 모드로 전환한다.
        onMoveShouldSetPanResponder: (_, gesture) =>
          !pocketAnimatingRef.current &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          !pocketAnimatingRef.current &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        // 새 제스처 시작 시 이전 스프링/타이머를 정리해 경합을 없앤다
        onPanResponderGrant: () => {
          cancelPocketAnimation();
        },
        // 캐러셀: 손가락을 따라 트랙이 실시간으로 움직이고, 이전/다음
        // 사진이 옆에 붙어 함께 보인다. 경계(첫/마지막)에서는 저항감만 준다.
        onPanResponderMove: (_, gesture) => {
          if (pocketAnimatingRef.current) return;
          const atBoundary =
            (gesture.dx < 0 && !nextStop) || (gesture.dx > 0 && !prevStop);
          // 오프셋이 한 페이지 폭을 넘으면 트랙 밖 빈 영역이 보인다.
          const limit = Math.max(280, pocketWidth);
          const dx = atBoundary ? gesture.dx * 0.35 : gesture.dx;
          pocketSwipeX.setValue(Math.max(-limit, Math.min(limit, dx)));
        },
        onPanResponderRelease: (_, gesture) => {
          if (pocketAnimatingRef.current) return;
          const width = Math.max(280, pocketWidth);
          const isNext = gesture.dx < 0;
          const committed =
            (Math.abs(gesture.dx) > 60 || Math.abs(gesture.vx) > 0.45) &&
            (isNext ? !!nextStop : !!prevStop);
          if (!committed) {
            const springToken = ++pocketAnimTokenRef.current;
            Animated.spring(pocketSwipeX, {
              toValue: 0,
              useNativeDriver: false,
              tension: 90,
              friction: 12,
            }).start(() => {
              if (springToken !== pocketAnimTokenRef.current) return;
              pocketSwipeX.setValue(0);
              pocketAnimatingRef.current = false;
            });
            return;
          }
          // 기준은 화면에 보이는 스팟(currentStopIdx, 출발점=-1)으로 통일.
          // simStopIndex와 섞으면 GPS 모드에서 엉뚱한 스팟으로 튄다.
          const baseIndex = currentStopIdx;
          const nextIndex = isNext
            ? Math.min(activeStops.length - 1, baseIndex + 1)
            : Math.max(-1, baseIndex - 1);
          pocketAnimatingRef.current = true;
          const token = ++pocketAnimTokenRef.current;
          armPocketWatchdog(token);
          // 인접 페이지가 화면을 다 채우는 지점까지 밀고, 그 자리에서
          // 현재 스팟을 교체한 뒤 오프셋을 0으로 되돌리면 이음새가 없다.
          Animated.timing(pocketSwipeX, {
            toValue: isNext ? -width : width,
            duration: 200,
            // 웹에서 native driver 값과 setValue가 어긋나지 않게 JS 드라이버 사용
            useNativeDriver: false,
          }).start(({ finished }) => {
            // 취소된 옛 애니메이션 콜백은 무시한다. 버튼 이동 등으로
            // 이미 정리된 오프셋/인덱스를 다시 덮으면 빈 화면이 된다.
            if (token !== pocketAnimTokenRef.current) return;
            if (finished) {
              setSimStopIndex(nextIndex);
            }
            pocketSwipeX.setValue(0);
            pocketAnimatingRef.current = false;
          });
        },
        onPanResponderTerminate: () => {
          const token = ++pocketAnimTokenRef.current;
          Animated.spring(pocketSwipeX, {
            toValue: 0,
            useNativeDriver: false,
            tension: 90,
            friction: 12,
          }).start(() => {
            if (token !== pocketAnimTokenRef.current) return;
            pocketSwipeX.setValue(0);
            pocketAnimatingRef.current = false;
          });
        },
      }),
    [
      activeStops.length,
      currentStopIdx,
      setSimStopIndex,
      pocketSwipeX,
      pocketWidth,
      prevStop,
      nextStop,
      cancelPocketAnimation,
      armPocketWatchdog,
    ]
  );

  // 재생 상태: speakHeritage는 재생 중 다시 누르면 정지하는 토글이다.
  const isSpeaking = speakingId === focusHeritage.id;
  const isAudioLoading = audioLoadingId === focusHeritage.id;
  const playLabel = isAudioLoading
    ? '해설 불러오는 중, 눌러서 취소'
    : isSpeaking
      ? '해설 정지'
      : '현재 스팟 해설 재생';

  // 헤더: 코스명 + 스탬프 진행. 코스가 없으면 「투어 플레이」 폴백.
  const hasCourse = activeStops.length > 0 && !!activeCourse.title;
  const stampedCount = activeStops.filter((s) => stamps[s.id]).length;
  const stampRatio = activeStops.length
    ? Math.min(1, stampedCount / activeStops.length)
    : 0;

  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + HEADER_HEIGHT;
  const menuOpen = showPersonaMenu || showSpeedMenu;
  const closeMenus = () => {
    setShowPersonaMenu(false);
    setShowSpeedMenu(false);
  };

  return (
    <View style={styles.screen}>
      {/* Top Header: 지도 모드에서는 반투명 종이색으로 지도 위에 얹히고,
          포켓/코스 모드에서는 불투명 유지 (홈 버튼 없음) */}
      <View
        style={[
          styles.customHeader,
          { paddingTop: insets.top + SPACE.sm },
          mode === 'map' && styles.customHeaderTranslucent,
          mode === 'map' &&
            Platform.OS === 'web' &&
            ({ backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)' } as object),
        ]}
      >
        {hasCourse ? (
          <View
            style={styles.headerCourse}
            accessibilityLabel={`${activeCourse.title}, 스탬프 ${stampedCount}/${activeStops.length}`}
          >
            <TitleIcon name="tour" size={24} />
            <View style={styles.headerCourseText}>
              <Text style={styles.headerCourseTitle} numberOfLines={1}>
                {activeCourse.title}
              </Text>
              <View style={styles.headerStampRow}>
                <Text style={styles.headerStampText}>
                  스탬프 {stampedCount}/{activeStops.length}
                </Text>
                <View style={styles.headerStampTrack}>
                  <View
                    style={[
                      styles.headerStampFill,
                      { width: `${Math.round(stampRatio * 100)}%` },
                    ]}
                  />
                </View>
              </View>
            </View>
          </View>
        ) : (
          <PageTitle title="투어 플레이" icon="tour" />
        )}
        <Pressable
          onPress={() =>
            setLocationMode(locationMode === 'gps' ? 'sim' : 'gps')
          }
          style={({ pressed }) => [
            styles.gpsChip,
            locationMode === 'gps' ? styles.gpsChipGps : styles.gpsChipSim,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            locationMode === 'gps'
              ? 'GPS 모드, 눌러서 가상 모드로 전환'
              : '가상 모드, 눌러서 GPS 모드로 전환'
          }
          accessibilityState={{ selected: locationMode === 'gps' }}
        >
          <DocentIcon
            name="gps"
            size={20}
            filled={locationMode === 'gps'}
            color={locationMode === 'gps' ? THEME.onPrimary : THEME.accent}
            accentColor={locationMode === 'gps' ? THEME.accentSoft : THEME.primary}
          />
          <Text
            style={[
              styles.gpsChipText,
              locationMode === 'gps' && styles.gpsChipTextGps,
            ]}
          >
            {locationMode === 'gps' ? 'GPS' : '가상'}
          </Text>
        </Pressable>
      </View>

      {/* Main Stage: 헤더 뒤까지 채워 지도 모드에서 지도가 헤더 아래로 비친다 */}
      <View style={styles.stageWrap}>
        {/* 지도는 모드 전환에도 마운트 유지해 GPS 따라가기 상태를 잃지 않는다.
            포켓/코스 모드에서는 투명하게 가려, 포켓 카드 스와이프 중
            배경으로 지도가 비치지 않게 한다(중심/줌/따라가기 상태는 유지) */}
        <View
          style={[styles.mapLayer, mode !== 'map' && styles.mapLayerHidden]}
          pointerEvents={mode === 'map' ? 'auto' : 'none'}
        >
          <HeritageMap
            items={activeStops}
            routePoints={activeBundle.routePoints}
            trailheadCoords={activeCourse.trailheadCoords}
            currentCoords={currentCoords}
            activeId={focusHeritage.id}
            stamps={stamps}
            notifyRadiusMeters={notifyRadiusMeters}
            isSimMode={locationMode === 'sim'}
            followUserLocation={locationMode === 'gps' && gpsStatus === 'active'}
            fitAllMarkers={locationMode === 'sim'}
            fullScreen
            controlsTopInset={headerHeight + SPACE.md}
            userHeading={gpsHeading}
            onSelectHeritage={(item) => router.push(`/heritage/${item.id}`)}
            onSimMoveToCoords={setCustomSimCoords}
          />
        </View>
        {courseMode ? (
          <View style={styles.courseLayer}>
            <CourseModePanel
              currentStopId={focusHeritage.id}
              topInset={76 + headerHeight}
              onMoveToStop={(stopIdx) => {
                setSimStopIndex(stopIdx);
                setMode('map');
              }}
            />
          </View>
        ) : pocketMode ? (
          <View
            style={styles.pocketGestureArea}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0) setPocketWidth(w);
            }}
            {...pocketPanResponder.panHandlers}
          >
            {/* 캐러셀 트랙: 이전 | 현재 | 다음 페이지를 붙여 두고
                손가락 따라 함께 움직인다. 인접 스팟만 렌더한다. */}
            <Animated.View
              style={[
                styles.pocketTrack,
                {
                  width: pocketWidth * 3,
                  marginLeft: -pocketWidth,
                  transform: [{ translateX: pocketSwipeX }],
                },
              ]}
            >
              {[prevStop, focusHeritage, nextStop].map((page, pageIdx) => {
                if (!page) {
                  // 경계 빈 페이지: 오버스와이프해도 빈 화면이 아니게 안내 표시
                  return (
                    <View
                      key={`empty-${pageIdx}`}
                      style={[
                        styles.pocketBg,
                        styles.pocketEmptyPage,
                        { width: pocketWidth },
                      ]}
                    >
                      <Text style={styles.pocketEmptyText}>
                        {pageIdx === 0 ? '처음 스팟이에요' : '마지막 스팟이에요'}
                      </Text>
                    </View>
                  );
                }
                const pageStopIdx = activeStops.findIndex((stop) => stop.id === page.id);
                return (
                  <View
                    key={`${pageIdx}-${page.id}`}
                    style={[styles.pocketBg, { width: pocketWidth }]}
                  >
                    <PocketCoverImage
                      key={page.imageUrl || activeCourse.coverImageUrl || FALLBACK_IMG}
                      uri={page.imageUrl || activeCourse.coverImageUrl || FALLBACK_IMG}
                    />
                    <PhotoScrim height="36%" opacity={0.45} />
                    <View style={styles.pocketInfo}>
                      <Text style={styles.pocketSpotSub}>
                        {formatDistance(getDistanceMeters(currentCoords, page.coords))} ·{' '}
                        {getBearingDirection(currentCoords, page.coords)}
                        {pageStopIdx >= 0
                          ? ` · ${pageStopIdx + 1} / ${activeStops.length}번째 스팟`
                          : ' · 답사 출발점'}
                      </Text>
                      <View style={styles.spotTitleRow}>
                        <Text
                          style={[styles.pocketSpotTitle, styles.spotTitleText]}
                          numberOfLines={2}
                        >
                          {page.name}
                        </Text>
                        {pageIdx === 1 ? (
                          <PlayButton
                            size={TYPE.display.fontSize}
                            playing={isSpeaking}
                            loading={isAudioLoading}
                            onPress={() => speakHeritage(focusHeritage)}
                            accessibilityLabel={playLabel}
                          />
                        ) : null}
                      </View>
                    </View>
                  </View>
                );
              })}
            </Animated.View>
          </View>
        ) : null}

        {/* 지도 모드 스팟 카드: 포켓처럼 현재 스팟명을 보여주고
            스팟명 바로 오른쪽에 재생 버튼을 둔다 */}
        {mode === 'map' ? (
          <View style={styles.mapSpotCard}>
            <Text style={styles.mapSpotSub} numberOfLines={1}>
              {formatDistance(getDistanceMeters(currentCoords, focusHeritage.coords))} ·{' '}
              {getBearingDirection(currentCoords, focusHeritage.coords)}
              {currentStopIdx >= 0
                ? ` · ${currentStopIdx + 1} / ${activeStops.length}번째 스팟`
                : ' · 답사 출발점'}
            </Text>
            <View style={styles.spotTitleRow}>
              <Text style={[styles.mapSpotTitle, styles.spotTitleText]} numberOfLines={2}>
                {focusHeritage.name}
              </Text>
              <PlayButton
                size={TYPE.heading.fontSize}
                playing={isSpeaking}
                loading={isAudioLoading}
                onPress={() => speakHeritage(focusHeritage)}
                accessibilityLabel={playLabel}
              />
            </View>
          </View>
        ) : null}

        {/* 팝업 바깥 탭으로 닫기: 컨트롤(zIndex 1000) 아래, 지도 위에 깐다 */}
        {menuOpen ? (
          <Pressable
            style={styles.menuBackdrop}
            onPress={closeMenus}
            accessibilityRole="button"
            accessibilityLabel="메뉴 닫기"
          />
        ) : null}

        {/* Floating Mode Switch (지도 모드 | 포켓 모드) + Horizontal Controls (이야기 | 속도 | 해설보기) */}
        <View style={[styles.floatingTopStack, { top: headerHeight + SPACE.md }]}>
          <View style={styles.topSwitchPill} accessibilityRole="tablist">
            <Pressable
              onPress={() => setMode('map')}
              style={({ pressed }) => [
                styles.topSwitchBtn,
                mode === 'map' && styles.topSwitchBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityLabel="지도 모드"
              accessibilityState={{ selected: mode === 'map' }}
            >
              <Ionicons
                name="map-outline"
                size={16}
                color={mode === 'map' ? THEME.onPrimary : THEME.inkMuted}
              />
              <Text
                style={[
                  styles.topSwitchText,
                  mode === 'map' && styles.topSwitchTextActive,
                ]}
              >
                지도 모드
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMode('pocket')}
              style={({ pressed }) => [
                styles.topSwitchBtn,
                pocketMode && styles.topSwitchBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityLabel="포켓 모드"
              accessibilityState={{ selected: pocketMode }}
            >
              <Ionicons
                name="headset-outline"
                size={16}
                color={pocketMode ? THEME.onPrimary : THEME.inkMuted}
              />
              <Text
                style={[
                  styles.topSwitchText,
                  pocketMode && styles.topSwitchTextActive,
                ]}
              >
                포켓 모드
              </Text>
            </Pressable>
<Pressable
              onPress={() => setMode('course')}
              style={({ pressed }) => [
                styles.topSwitchBtn,
                courseMode && styles.topSwitchBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="tab"
              accessibilityLabel="코스 모드"
              accessibilityState={{ selected: courseMode }}
            >
              <Ionicons
                name="list-outline"
                size={16}
                color={courseMode ? THEME.onPrimary : THEME.inkMuted}
              />
              <Text
                style={[
                  styles.topSwitchText,
                  courseMode && styles.topSwitchTextActive,
                ]}
              >
                코스 모드
              </Text>
            </Pressable>
          </View>
          {!courseMode ? (
          <View style={styles.horizontalControlsRow}>
            <View style={styles.controlWrap}>
              <Pressable
                onPress={() => {
                  setShowPersonaMenu((v) => !v);
                  setShowSpeedMenu(false);
                }}
                style={({ pressed }) => [
                  styles.leftControlBtn,
                  showPersonaMenu && styles.leftControlBtnActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`해설 스타일 ${PERSONA_META[persona].label}, 눌러서 변경`}
                accessibilityState={{ expanded: showPersonaMenu }}
              >
                <Ionicons
                  name={PERSONA_META[persona].icon}
                  size={16}
                  color={showPersonaMenu ? THEME.onPrimary : THEME.primary}
                />
                <Text
                  style={[
                    styles.leftControlText,
                    showPersonaMenu && styles.leftControlTextActive,
                  ]}
                >
                  {PERSONA_META[persona].shortLabel}
                </Text>
                <Ionicons
                  name={showPersonaMenu ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={showPersonaMenu ? THEME.onPrimary : THEME.inkMuted}
                />
              </Pressable>
              {showPersonaMenu ? (
                <View style={styles.popupMenu}>
                  {PERSONA_ORDER.map((p) => {
                    const disabled = !availablePersonas.includes(p);
                    return (
                    <Pressable
                      key={p}
                      disabled={disabled}
                      onPress={() => {
                        setPersona(p);
                        setShowPersonaMenu(false);
                      }}
                      style={({ pressed }) => [
                        styles.popupItem,
                        persona === p && !disabled && styles.popupItemActive,
                        disabled && styles.popupItemDisabled,
                        pressed && !disabled && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={
                        disabled
                          ? `${PERSONA_META[p].label}, 해설 준비 중`
                          : PERSONA_META[p].label
                      }
                      accessibilityState={{
                        selected: persona === p && !disabled,
                        disabled,
                      }}
                    >
                      <Ionicons
                        name={PERSONA_META[p].icon}
                        size={16}
                        color={
                          persona === p && !disabled
                            ? THEME.primary
                            : THEME.inkMuted
                        }
                      />
                      <Text
                        style={[
                          styles.popupItemText,
                          persona === p && !disabled && styles.popupItemTextActive,
                        ]}
                      >
                        {PERSONA_META[p].shortLabel}
                      </Text>
                      {disabled ? (
                        <Text style={styles.popupItemDisabledReason}>준비 중</Text>
                      ) : persona === p ? (
                        <Ionicons name="checkmark" size={15} color={THEME.primary} />
                      ) : null}
                    </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <View style={styles.controlWrap}>
              <Pressable
                onPress={() => {
                  setShowSpeedMenu((v) => !v);
                  setShowPersonaMenu(false);
                }}
                style={({ pressed }) => [
                  styles.leftControlBtn,
                  showSpeedMenu && styles.leftControlBtnActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`재생 속도 ${speechRate.toFixed(1)}배, 눌러서 변경`}
                accessibilityState={{ expanded: showSpeedMenu }}
              >
                <Ionicons
                  name="speedometer-outline"
                  size={16}
                  color={showSpeedMenu ? THEME.onPrimary : THEME.primary}
                />
                <Text
                  style={[
                    styles.leftControlText,
                    showSpeedMenu && styles.leftControlTextActive,
                  ]}
                >
                  {speechRate.toFixed(1)}x
                </Text>
                <Ionicons
                  name={showSpeedMenu ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={showSpeedMenu ? THEME.onPrimary : THEME.inkMuted}
                />
              </Pressable>
              {showSpeedMenu ? (
                <View style={styles.popupMenu}>
                  {SPEED_OPTIONS.map((spd) => {
                    const selected = Math.abs(speechRate - spd) < 0.05;
                    return (
                      <Pressable
                        key={spd}
                        onPress={() => {
                          setSpeechRate(spd);
                          setShowSpeedMenu(false);
                        }}
                        style={({ pressed }) => [
                          styles.popupItem,
                          selected && styles.popupItemActive,
                          pressed && styles.pressed,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`재생 속도 ${spd.toFixed(1)}배`}
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[
                            styles.popupItemText,
                            selected && styles.popupItemTextActive,
                          ]}
                        >
                          {spd.toFixed(1)}x
                        </Text>
                        {selected ? (
                          <Ionicons name="checkmark" size={15} color={THEME.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={() => setShowLyrics((v) => !v)}
              style={({ pressed }) => [
                styles.leftControlBtn,
                showLyrics && styles.leftControlBtnActive,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={showLyrics ? '해설 글 닫기' : '해설 글 보기'}
              accessibilityState={{ selected: showLyrics }}
            >
              <Ionicons
                name="document-text-outline"
                size={16}
                color={showLyrics ? THEME.onPrimary : THEME.primary}
              />
              <Text
                style={[
                  styles.leftControlText,
                  showLyrics && styles.leftControlTextActive,
                ]}
              >
                해설보기
              </Text>
            </Pressable>
          </View>
          ) : null}
        </View>

        {/* 해설 글 오버레이 */}
        {showLyrics ? (
          <View style={[styles.lyricsOverlay, { top: 128 + headerHeight }]}>
            <View style={styles.lyricsHeader}>
              <Text style={styles.lyricsTitle} numberOfLines={1}>
                {getPersonaScript(focusHeritage, persona).title}
              </Text>
              <Pressable
                onPress={() => setShowLyrics(false)}
                style={({ pressed }) => [styles.lyricsCloseBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="해설 글 닫기"
              >
                <Ionicons name="close" size={20} color={THEME.onPrimary} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.lyricsScroll}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.lyricsBody}>
                {getPersonaScript(focusHeritage, persona).body}
              </Text>
            </ScrollView>
          </View>
        ) : null}

      </View>

      {/* Swipe-up Bottom Sheet for Current Spot Info (코스 모드에서는 목록이 주인공) */}
      {!courseMode ? (
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        {/* 통합 바: 이전 | 제목 | 다음. 손잡이·제목 영역만
            스와이프/탭으로 펼치고, 버튼 영역은 제스처에서 제외한다.
            재생은 지도/포켓 스팟명 옆 버튼으로 한다 */}
        <View style={styles.sheetHeader}>
          <Pressable
            {...panResponder.panHandlers}
            onPress={() => animateSheet(!expanded)}
            style={({ pressed }) => [styles.handleTouch, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={expanded ? '현장 정보 접기' : '현장 정보 펼치기'}
            accessibilityState={{ expanded }}
          >
            <View style={styles.handleBar} />
          </Pressable>

          <View style={styles.sheetBarRow}>
            <Pressable
              disabled={!prevStop}
              onPress={() => goToStop(currentStopIdx - 1)}
              style={({ pressed }) => [
                styles.sheetNavBtn,
                !prevStop && styles.sheetNavBtnDim,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                prevStop ? `이전 스팟 ${prevStop.name}으로 이동` : '처음 스팟입니다'
              }
            >
              <View style={styles.sheetNavDirRow}>
                <Ionicons name="chevron-back" size={16} color={THEME.primary} />
              </View>
              <Text
                style={[styles.sheetNavSpotName, styles.sheetNavSpotNamePrev]}
                numberOfLines={1}
              >
                {prevSpotName}
              </Text>
            </Pressable>

            {/* 제목을 이전/다음 사이 정중앙에 정렬한다(재생 버튼 없음) */}
            <View style={styles.sheetCenterGroup}>
            <Pressable
              {...panResponder.panHandlers}
              onPress={() => animateSheet(!expanded)}
              style={({ pressed }) => [styles.sheetTitleWrap, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={expanded ? '현장 정보 접기' : '현장 정보 펼치기'}
              accessibilityState={{ expanded }}
            >
              <Text style={styles.sheetCourseTitle} numberOfLines={1}>
                {focusHeritage.name}
              </Text>
              <View style={styles.sheetMetaRow}>
                {spotBadge ? (
                  <View style={styles.sheetSpotBadge}>
                    <Text style={styles.sheetSpotBadgeText}>{spotBadge}</Text>
                  </View>
                ) : null}
                <Text style={styles.sheetCourseMeta} numberOfLines={1}>
                  {currentStopIdx >= 0
                    ? `${currentStopIdx + 1} / ${activeStops.length}`
                    : `전체 ${activeStops.length}개 스팟`}
                </Text>
              </View>
            </Pressable>
            </View>

            <Pressable
              disabled={!nextStop}
              onPress={() => goToStop(currentStopIdx + 1)}
              style={({ pressed }) => [
                styles.sheetNavBtn,
                !nextStop && styles.sheetNavBtnDim,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                nextStop ? `다음 스팟 ${nextStop.name}으로 이동` : '마지막 스팟입니다'
              }
            >
              <View style={[styles.sheetNavDirRow, styles.sheetNavDirRowNext]}>
                <Ionicons name="chevron-forward" size={16} color={THEME.primary} />
              </View>
              <Text
                style={[styles.sheetNavSpotName, styles.sheetNavSpotNameNext]}
                numberOfLines={1}
              >
                {nextSpotName}
              </Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sheetSubtitle}>{focusHeritage.summary}</Text>

          {focusHeritage.approachCue ? (
            <View style={styles.paperSection}>
              <View style={styles.fieldSectionHeader}>
                <TitleIcon name="compass" />
                <Text style={styles.fieldSectionTitle}>다가가는 길</Text>
              </View>
              <Text style={styles.cueText}>{focusHeritage.approachCue}</Text>
            </View>
          ) : null}

          <View style={styles.paperSection}>
            <View style={styles.fieldSectionHeader}>
              <TitleIcon name="eye" />
              <Text style={styles.fieldSectionTitle}>현장에서 놓치지 말아야 할 것</Text>
            </View>
            {focusHeritage.checklist.length > 0 ? (
              focusHeritage.checklist.map((item) => (
                <View key={item.id} style={styles.fieldNoteRow}>
                  <Ionicons name="pin" size={14} color={THEME.accent} />
                  <Text style={styles.fieldNoteText}>{item.text}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyFieldNote}>등록된 현장 관찰 포인트가 없습니다.</Text>
            )}
          </View>

          <View style={styles.paperSection}>
            <View style={styles.fieldSectionHeader}>
              <TitleIcon name="chat" />
              <Text style={styles.fieldSectionTitle}>현장 담벼락</Text>
            </View>
            <TextInput
              value={wallDraft}
              onChangeText={(value) => {
                setWallDraft(value);
                setWallSaved(false);
              }}
              placeholder="이 장소에서 기억할 한 줄을 남겨 보세요."
              placeholderTextColor={THEME.inkLight}
              multiline
              style={styles.wallInput}
              accessibilityLabel="현장 담벼락 한 줄 메모"
            />
            <Button
              label={wallSaved ? '담벼락에 저장됨' : '담벼락에 남기기'}
              icon={wallSaved ? 'checkmark' : 'create-outline'}
              variant={wallSaved ? 'outline' : 'solid'}
              onPress={() => {
                saveNote(focusHeritage.id, wallDraft.trim());
                setWallSaved(true);
              }}
              style={styles.wallSaveBtn}
            />
          </View>
        </ScrollView>
      </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  customHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 960,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.md,
    paddingBottom: SPACE.sm,
    backgroundColor: THEME.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  // 지도 모드 전용: 반투명 종이 크림 (웹에서는 backdrop blur 추가)
  // 0.82는 옅은 지도 타일 위에서 불투명하게 보여 0.64로 낮춰 윤곽이 비치게 한다
  customHeaderTranslucent: {
    backgroundColor: 'rgba(250, 246, 238, 0.64)',
    borderBottomColor: 'rgba(231, 223, 206, 0.45)',
  },
  // 헤더 왼쪽: 코스명(한 줄 말줄임) + 스탬프 진행. 헤더 높이(61) 안에 들어가게 작게.
  headerCourse: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginRight: SPACE.sm,
    minWidth: 0,
  },
  headerCourseText: { flex: 1, minWidth: 0, gap: 2 },
  headerCourseTitle: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  headerStampRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  headerStampText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  headerStampTrack: {
    width: 72,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
    overflow: 'hidden',
  },
  headerStampFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
  },
  gpsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    height: 44,
    minWidth: 84,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    ...SHADOW.floating,
  },
  gpsChipGps: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  gpsChipSim: {
    backgroundColor: THEME.card,
    borderColor: THEME.border,
  },
  gpsChipText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  gpsChipTextGps: {
    color: THEME.onPrimary,
  },
  stageWrap: {
    flex: 1,
    position: 'relative',
    // 포켓 카드가 스와이프로 비켜날 때 드러나는 바탕. 지도 대신
    // 딥그린이 보여 카드 전환이 어색하지 않다
    backgroundColor: THEME.primary,
  },
  mapLayer: {
    flex: 1,
  },
  mapLayerHidden: {
    opacity: 0,
  },
  courseLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 500,
    backgroundColor: THEME.bg,
  },
  pocketGestureArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 500,
    overflow: 'hidden',
    backgroundColor: THEME.primary,
    // 웹에서 브라우저 뒤로가기/스크롤 제스처가 스와이프를 가로채
    // 제스처가 중간에 끊기는 것을 막는다
    touchAction: 'none',
    userSelect: 'none',
  } as any,
  pocketTrack: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
  },
  pocketBg: {
    height: '100%',
    flexShrink: 0,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: THEME.primary,
  },
  pocketEmptyPage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pocketEmptyText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.85,
  },
  pocketInfo: {
    zIndex: 2,
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.xl,
    gap: SPACE.sm,
    alignItems: 'flex-start',
  },
  pocketSpotSub: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.92,
    textAlign: 'left',
    textShadowColor: 'rgba(24,28,24,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  pocketSpotTitle: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
    textAlign: 'left',
    textShadowColor: 'rgba(24,28,24,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  // 스팟명 바로 뒤에 붙는 재생 버튼 (지도·포켓 공용, 전체 좌측 정렬)
  spotTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: SPACE.sm,
  },
  spotTitleText: {
    flexShrink: 1,
    minWidth: 0,
  },
  // 지도 모드 스팟 표시: 배경은 거의 투명하게 해 지도가 잘 보이게 하고
  // 글자 그림자로만 가독성을 유지한다
  mapSpotCard: {
    position: 'absolute',
    left: SPACE.md,
    bottom: SPACE.md,
    maxWidth: '88%',
    zIndex: 600,
    backgroundColor: 'rgba(255,253,248,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(231,223,206,0.30)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    gap: SPACE.xs,
    alignItems: 'flex-start',
  },
  mapSpotSub: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.ink,
    textAlign: 'left',
    textShadowColor: 'rgba(250,246,238,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  mapSpotTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
    textAlign: 'left',
    textShadowColor: 'rgba(250,246,238,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 900,
  },
  floatingTopStack: {
    position: 'absolute',
    left: SPACE.md,
    // 우측 지도 컨트롤 열(right 12 + 버튼 44)과 12px 간격 확보
    right: 68,
    zIndex: 1000,
    gap: SPACE.sm,
  },
  topSwitchPill: {
    flexDirection: 'row',
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.pill,
    padding: SPACE.xs,
    gap: SPACE.xs,
    ...SHADOW.card,
  },
  topSwitchBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
  },
  topSwitchBtnActive: {
    backgroundColor: THEME.primary,
  },
  topSwitchText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  topSwitchTextActive: {
    color: THEME.onPrimary,
  },
  horizontalControlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
  },
  controlWrap: {
    position: 'relative',
  },
  leftControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW.card,
  },
  leftControlBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  leftControlText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  leftControlTextActive: {
    color: THEME.onPrimary,
  },
  popupMenu: {
    marginTop: SPACE.sm,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.md,
    padding: SPACE.xs,
    borderWidth: 1,
    borderColor: THEME.border,
    minWidth: 132,
    ...SHADOW.floating,
  },
  popupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.sm,
  },
  popupItemActive: {
    backgroundColor: THEME.primarySoft,
  },
  popupItemText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
    flex: 1,
  },
  popupItemTextActive: {
    color: THEME.primary,
    fontWeight: '600',
  },
  popupItemDisabled: {
    opacity: 0.45,
  },
  popupItemDisabledReason: {
    fontSize: 11,
    lineHeight: 15,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
  },
  lyricsOverlay: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    bottom: SPACE.md,
    zIndex: 950,
    backgroundColor: THEME.scrim,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  lyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  lyricsTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    flex: 1,
    color: THEME.onPrimary,
  },
  lyricsCloseBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsScroll: {
    flex: 1,
  },
  lyricsBody: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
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
    paddingHorizontal: SPACE.md,
    paddingTop: SPACE.xs,
    paddingBottom: 6,
  },
  handleTouch: {
    minHeight: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
  },
  // 통합 바 행: 이전 | 제목 | 다음
  sheetBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 56,
  },
  sheetNavBtn: {
    // 이전/다음 스팟명까지 보여주되 중앙 제목을 밀어내지 않게 폭 제한
    flexBasis: '23%',
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: 104,
    minWidth: 64,
    minHeight: 52,
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primarySoft,
  },
  sheetNavBtnDim: { opacity: 0.45 },
  sheetNavDirRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  sheetNavDirRowNext: { justifyContent: 'flex-end' },
  sheetNavSpotName: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 14,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    width: '100%',
  },
  sheetNavSpotNamePrev: { textAlign: 'left' },
  sheetNavSpotNameNext: { textAlign: 'right' },
  // 제목 그룹을 이전/다음 사이 정중앙에 둔다(이전/다음 폭이 같아 화면 중앙과 일치)
  sheetCenterGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitleWrap: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  sheetCourseTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
    textAlign: 'center',
    maxWidth: '100%',
  },
  sheetMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    maxWidth: '100%',
  },
  sheetSpotBadge: {
    backgroundColor: THEME.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
    flexShrink: 0,
  },
  sheetSpotBadgeText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  sheetCourseMeta: {
    ...TYPE.caption,
    lineHeight: 15,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
    flexShrink: 1,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.xl,
    gap: SPACE.md,
  },
  sheetSubtitle: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  // 시트 안 섹션은 종이 톤 하나로 통일
  paperSection: {
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.sm,
  },
  fieldSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  fieldSectionTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
    flex: 1,
  },
  cueText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  fieldNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    paddingLeft: 2,
  },
  fieldNoteText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.ink,
  },
  emptyFieldNote: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  wallInput: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    minHeight: 64,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    color: THEME.ink,
    textAlignVertical: 'top',
  },
  wallSaveBtn: {
    alignSelf: 'flex-end',
  },
});
