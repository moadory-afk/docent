import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { CourseModePanel } from '@/components/CourseModePanel';
import { Button, CoverImage, PageTitle, PhotoScrim, TitleIcon } from '@/components/ui';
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
import { DocentPersona } from '@/types/heritage';
import { formatDistance, getBearingDirection } from '@/utils/geo';

// 헤더 높이: 상하 패딩 8+8 + GPS 칩 44 + 하단 보더 1 (안전영역 제외)
const HEADER_HEIGHT = 61;

// 핸들(44) + 제목 행(44) 터치 타깃을 담는 접힌 높이
const COLLAPSED_HEIGHT = 88;
const EXPANDED_HEIGHT = Math.min(
  480,
  Math.round(Dimensions.get('window').height * 0.58)
);

const FALLBACK_IMG =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const PERSONA_ORDER: DocentPersona[] = [
  'story',
  'kids',
  'architecture',
  'travelogue',
];
const SPEED_OPTIONS = [0.8, 1.0, 1.2, 1.5];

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
    moveToNextSimStop,
    currentCoords,
    nearestHeritage,
    nearestDistance,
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
  const pocketSwipeX = useRef(new Animated.Value(0)).current;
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

  const pocketPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          locationMode === 'sim' &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          locationMode === 'sim' &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (locationMode !== 'sim' || Math.abs(gesture.dx) < 30) return;
          const baseIndex = currentStopIdx >= 0 ? currentStopIdx : simStopIndex;
          const isNext = gesture.dx < 0;
          const nextIndex = isNext
            ? Math.min(activeStops.length - 1, baseIndex + 1)
            : Math.max(-1, baseIndex - 1);
          const width = Math.max(280, Dimensions.get('window').width);
          const direction = isNext ? -1 : 1;

          // Slide the current card away, update the spot, then spring the new
          // card in from the opposite side for a hero-card-like transition.
          Animated.timing(pocketSwipeX, {
            toValue: direction * width,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            setSimStopIndex(nextIndex);
            pocketSwipeX.setValue(-direction * width);
            Animated.spring(pocketSwipeX, {
              toValue: 0,
              useNativeDriver: true,
              tension: 70,
              friction: 11,
            }).start();
          });
        },
      }),
    [activeStops.length, currentStopIdx, locationMode, simStopIndex, setSimStopIndex]
  );

  const bearingLabel = getBearingDirection(currentCoords, focusHeritage.coords);
  const bgImage =
    focusHeritage.imageUrl || activeCourse.coverImageUrl || FALLBACK_IMG;

  // 재생 상태: speakHeritage는 재생 중 다시 누르면 정지하는 토글이다.
  const isSpeaking = speakingId === focusHeritage.id;
  const isAudioLoading = audioLoadingId === focusHeritage.id;
  const playLabel = isAudioLoading
    ? '해설 불러오는 중, 눌러서 취소'
    : isSpeaking
      ? '해설 정지'
      : '현재 스팟 해설 재생';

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
        <PageTitle title="투어 플레이" icon="tour" />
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
        {/* 지도는 모드 전환에도 마운트 유지해 GPS 따라가기 상태를 잃지 않는다 */}
        <View style={styles.mapLayer} pointerEvents={mode === 'map' ? 'auto' : 'none'}>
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
          <Animated.View
            style={[styles.pocketGestureArea, { transform: [{ translateX: pocketSwipeX }] }]}
            {...pocketPanResponder.panHandlers}
          >
            <View style={styles.pocketBg}>
              <CoverImage source={{ uri: bgImage }} />
              <PhotoScrim height="58%" />
              <View style={styles.pocketInfo}>
                <Text style={styles.pocketSpotSub}>
                  {formatDistance(nearestDistance)} · {bearingLabel}
                  {currentStopIdx >= 0
                    ? ` · ${currentStopIdx + 1} / ${activeStops.length}번째 스팟`
                    : ' · 답사 출발점'}
                </Text>
                <Text style={styles.pocketSpotTitle} numberOfLines={2}>
                  {focusHeritage.name}
                </Text>
                <View style={styles.pocketPlayRow}>
                  <Pressable
                    onPress={() => speakHeritage(focusHeritage)}
                    style={({ pressed }) => [
                      styles.pocketPlayBtn,
                      (isSpeaking || isAudioLoading) && styles.playBtnActive,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={playLabel}
                    accessibilityState={{ busy: isAudioLoading }}
                  >
                    {isAudioLoading ? (
                      <ActivityIndicator size="small" color={THEME.onAccent} />
                    ) : (
                      <Ionicons
                        name={isSpeaking ? 'stop' : 'play'}
                        size={26}
                        color={isSpeaking ? THEME.onAccent : THEME.onPrimary}
                      />
                    )}
                  </Pressable>
                  <Text style={styles.pocketPlayText}>
                    {isAudioLoading
                      ? '해설을 불러오는 중…'
                      : isSpeaking
                        ? `${PERSONA_META[persona].shortLabel} 해설 재생 중`
                        : `${PERSONA_META[persona].shortLabel} 해설 듣기`}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>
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
                  {PERSONA_ORDER.map((p) => (
                    <Pressable
                      key={p}
                      onPress={() => {
                        setPersona(p);
                        setShowPersonaMenu(false);
                      }}
                      style={({ pressed }) => [
                        styles.popupItem,
                        persona === p && styles.popupItemActive,
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={PERSONA_META[p].label}
                      accessibilityState={{ selected: persona === p }}
                    >
                      <Ionicons
                        name={PERSONA_META[p].icon}
                        size={16}
                        color={persona === p ? THEME.primary : THEME.inkMuted}
                      />
                      <Text
                        style={[
                          styles.popupItemText,
                          persona === p && styles.popupItemTextActive,
                        ]}
                      >
                        {PERSONA_META[p].shortLabel}
                      </Text>
                      {persona === p ? (
                        <Ionicons name="checkmark" size={15} color={THEME.primary} />
                      ) : null}
                    </Pressable>
                  ))}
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
                {focusHeritage.scripts[persona].title}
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
                {focusHeritage.scripts[persona].body}
              </Text>
            </ScrollView>
          </View>
        ) : null}

        {/* Bottom Spot Navigation Bar: < 이전스팟 | 현재스팟 (거리) | 다음스팟 > */}
        {!courseMode ? (
        <View style={styles.bottomSpotNav}>
          <Pressable
            onPress={() => setSimStopIndex(Math.max(-1, simStopIndex - 1))}
            style={({ pressed }) => [styles.spotNavSideBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={
              prevStop ? `이전 스팟 ${prevStop.name}으로 이동` : '처음 스팟입니다'
            }
          >
            <Ionicons name="chevron-back" size={18} color={THEME.onPrimary} />
            <Text style={styles.spotNavSideText} numberOfLines={1}>
              {prevStop ? '이전 스팟' : '처음'}
            </Text>
          </Pressable>

          <View style={styles.spotNavCurrentWrap}>
            <Text style={styles.spotNavCurrent} numberOfLines={1}>
              {focusHeritage.name}
            </Text>
            <Text style={styles.spotNavDistance}>
              {formatDistance(nearestDistance)} · {bearingLabel}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              // Advance from the spot currently shown on screen, even if the
              // simulated index is still at the trailhead sentinel (-1).
              if (locationMode === 'sim' && currentStopIdx >= 0) {
                setSimStopIndex(
                  currentStopIdx >= activeStops.length - 1 ? -1 : currentStopIdx + 1
                );
              } else {
                moveToNextSimStop();
              }
            }}
            style={({ pressed }) => [styles.spotNavSideBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={
              nextStop ? `다음 스팟 ${nextStop.name}으로 이동` : '마지막 스팟입니다'
            }
          >
            <Text style={styles.spotNavSideText} numberOfLines={1}>
              {nextStop ? '다음 스팟' : '마지막'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color={THEME.onPrimary} />
          </Pressable>
        </View>
        ) : null}
      </View>

      {/* Swipe-up Bottom Sheet for Current Spot Info (코스 모드에서는 목록이 주인공) */}
      {!courseMode ? (
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        <View {...panResponder.panHandlers} style={styles.sheetHeader}>
          <Pressable
            onPress={() => animateSheet(!expanded)}
            style={({ pressed }) => [styles.handleTouch, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={expanded ? '현장 정보 접기' : '현장 정보 펼치기'}
            accessibilityState={{ expanded }}
          >
            <View style={styles.handleBar} />
            <Text style={styles.swipeHint}>
              {expanded
                ? '아래로 스와이프하여 접기'
                : '위로 스와이프하여 현장 정보 보기'}
            </Text>
          </Pressable>

          <View style={styles.sheetTitleRow}>
            <Text style={styles.sheetCourseTitle} numberOfLines={1}>
              {focusHeritage.name}
            </Text>
            <View style={styles.sheetTitleActions}>
              <Text style={styles.sheetCourseMeta}>
                {formatDistance(nearestDistance)}
              </Text>
              <Pressable
                onPress={() => speakHeritage(focusHeritage)}
                style={({ pressed }) => [
                  styles.sheetPlayBtn,
                  (isSpeaking || isAudioLoading) && styles.playBtnActive,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={playLabel}
                accessibilityState={{ busy: isAudioLoading }}
              >
                {isAudioLoading ? (
                  <ActivityIndicator size="small" color={THEME.onAccent} />
                ) : (
                  <Ionicons
                    name={isSpeaking ? 'stop' : 'play'}
                    size={20}
                    color={isSpeaking ? THEME.onAccent : THEME.onPrimary}
                  />
                )}
              </Pressable>
            </View>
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
  },
  mapLayer: {
    flex: 1,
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
  },
  pocketBg: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  pocketInfo: {
    zIndex: 2,
    paddingHorizontal: SPACE.xl,
    // 하단 스팟 내비게이션 바 위로 띄운다
    paddingBottom: 92,
    gap: SPACE.sm,
  },
  pocketSpotSub: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.9,
  },
  pocketSpotTitle: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
  },
  pocketPlayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    marginTop: SPACE.xs,
  },
  pocketPlayBtn: {
    width: 60,
    height: 60,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
  pocketPlayText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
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
  lyricsOverlay: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    bottom: 96,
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
  bottomSpotNav: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    bottom: SPACE.md,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.sm,
    gap: SPACE.sm,
    ...SHADOW.floating,
  },
  spotNavSideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minWidth: 88,
    minHeight: 48,
    paddingHorizontal: SPACE.sm,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
  },
  spotNavSideText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.85,
  },
  spotNavCurrentWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  spotNavCurrent: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
    textAlign: 'center',
  },
  spotNavDistance: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.85,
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
  },
  handleTouch: {
    minHeight: 30,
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
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  sheetTitleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  sheetPlayBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 재생 중(진행) = 테라코타
  playBtnActive: {
    backgroundColor: THEME.accent,
  },
  sheetCourseTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    flex: 1,
    color: THEME.ink,
  },
  sheetCourseMeta: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.primary,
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
