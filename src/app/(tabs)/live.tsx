import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  ImageBackground,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { DocentPersona } from '@/types/heritage';
import { formatDistance, getBearingDirection } from '@/utils/geo';

const COLLAPSED_HEIGHT = 96;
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
    speakHeritage,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    notes,
    saveNote,
  } = useDocent();

  const [pocketMode, setPocketMode] = useState(false);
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

  return (
    <View style={styles.screen}>
      {/* Top Header Row: Home + Title + Right GPS/가상 Button */}
      <View style={styles.customHeader}>
        <View style={styles.headerLeftRow}>
          <Pressable
            onPress={() => router.navigate('/')}
            style={styles.homeIconBtn}
            accessibilityLabel="홈으로"
          >
            <Ionicons name="home-outline" size={20} color={THEME.primary} />
          </Pressable>
          <Text style={styles.headerTitle}>투어 플레이</Text>
        </View>
        <Pressable
          onPress={() =>
            setLocationMode(locationMode === 'gps' ? 'sim' : 'gps')
          }
          style={styles.gpsChip}
        >
          <Ionicons
            name={locationMode === 'gps' ? 'navigate' : 'footsteps-outline'}
            size={13}
            color={locationMode === 'gps' ? THEME.mint : THEME.accent}
          />
          <Text style={styles.gpsChipText}>
            {locationMode === 'gps' ? 'GPS' : '가상'}
          </Text>
        </Pressable>
      </View>

      {/* Main Stage: Full-bleed Map Mode OR Pocket Mode */}
      <View style={styles.stageWrap}>
        {pocketMode ? (
          <Animated.View
            style={[styles.pocketGestureArea, { transform: [{ translateX: pocketSwipeX }] }]}
            {...pocketPanResponder.panHandlers}
          >
            <ImageBackground
              source={{ uri: bgImage }}
              style={styles.pocketBg}
              imageStyle={styles.pocketBgImg}
            >
              <View pointerEvents="none" style={styles.pocketOverlay} />
            </ImageBackground>
          </Animated.View>
        ) : (
          <HeritageMap
            items={activeStops}
            routePoints={activeBundle.routePoints}
            trailheadCoords={activeCourse.trailheadCoords}
            currentCoords={currentCoords}
            activeId={focusHeritage.id}
            stamps={stamps}
            notifyRadiusMeters={notifyRadiusMeters}
            isSimMode={locationMode === 'sim'}
            fitAllMarkers={locationMode === 'sim'}
            fullScreen
            userHeading={gpsHeading}
            onSelectHeritage={(item) => router.push(`/heritage/${item.id}`)}
            onSimMoveToCoords={setCustomSimCoords}
          />
        )}

        {/* Floating Mode Switch (지도 모드 | 포켓 모드) + Horizontal Controls (이야기 | 속도 | 해설보기) */}
        <View style={styles.floatingTopStack}>
          <View style={styles.topSwitchPill}>
            <Pressable
              onPress={() => setPocketMode(false)}
              style={[
                styles.topSwitchBtn,
                !pocketMode && styles.topSwitchBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.topSwitchText,
                  !pocketMode && styles.topSwitchTextActive,
                ]}
              >
                지도 모드
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPocketMode(true)}
              style={[
                styles.topSwitchBtn,
                pocketMode && styles.topSwitchBtnActive,
              ]}
            >
              <Text
                style={[
                  styles.topSwitchText,
                  pocketMode && styles.topSwitchTextActive,
                ]}
              >
                포켓 모드
              </Text>
            </Pressable>
          </View>

          <View style={styles.horizontalControlsRow}>
            <View style={styles.controlWrap}>
              <Pressable
                onPress={() => {
                  setShowPersonaMenu((v) => !v);
                  setShowSpeedMenu(false);
                }}
                style={styles.leftControlBtn}
              >
                <Text style={styles.leftControlText}>
                  {PERSONA_META[persona].shortLabel} ▾
                </Text>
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
                      style={[
                        styles.popupItem,
                        persona === p && styles.popupItemActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.popupItemText,
                          persona === p && styles.popupItemTextActive,
                        ]}
                      >
                        {PERSONA_META[p].shortLabel}
                      </Text>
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
                style={styles.leftControlBtn}
              >
                <Text style={styles.leftControlText}>
                  {speechRate.toFixed(1)}x ▾
                </Text>
              </Pressable>
              {showSpeedMenu ? (
                <View style={styles.popupMenu}>
                  {SPEED_OPTIONS.map((spd) => (
                    <Pressable
                      key={spd}
                      onPress={() => {
                        setSpeechRate(spd);
                        setShowSpeedMenu(false);
                      }}
                      style={[
                        styles.popupItem,
                        Math.abs(speechRate - spd) < 0.05 &&
                          styles.popupItemActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.popupItemText,
                          Math.abs(speechRate - spd) < 0.05 &&
                            styles.popupItemTextActive,
                        ]}
                      >
                        {spd.toFixed(1)}x
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <Pressable
              onPress={() => setShowLyrics((v) => !v)}
              style={[
                styles.leftControlBtn,
                showLyrics && styles.leftControlBtnActive,
              ]}
            >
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
        </View>

        {/* Melon-style Lyrics Overlay (lighter translucent background) */}
        {showLyrics ? (
          <View style={styles.lyricsOverlay}>
            <View style={styles.lyricsHeader}>
              <Text style={styles.lyricsTitle} numberOfLines={1}>
                {focusHeritage.scripts[persona].title}
              </Text>
              <Pressable onPress={() => setShowLyrics(false)}>
                <Ionicons name="close" size={18} color="#FFFFFF" />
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

        {/* Bottom Spot Navigation Bar: < 이전스팟 | 현재스팟 (000m) | 다음스팟 > */}
        <View style={styles.bottomSpotNav}>
          <Pressable
            onPress={() => setSimStopIndex(Math.max(-1, simStopIndex - 1))}
            style={styles.spotNavSideBtn}
          >
            <Ionicons name="chevron-back" size={16} color="#FFFFFF" />
            <Text style={styles.spotNavSideText} numberOfLines={1}>
              {prevStop ? prevStop.name.split(' ')[0] : '처음'}
            </Text>
          </Pressable>

          <Text style={styles.spotNavCurrent} numberOfLines={1}>
            {focusHeritage.name} ({Math.round(nearestDistance)}m)
          </Text>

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
            style={styles.spotNavSideBtn}
          >
            <Text style={styles.spotNavSideText} numberOfLines={1}>
              {nextStop ? nextStop.name.split(' ')[0] : '마지막'}
            </Text>
            <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {/* Swipe-up Bottom Sheet for Current Spot Info */}
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        <View {...panResponder.panHandlers} style={styles.sheetHeader}>
          <Pressable
            onPress={() => animateSheet(!expanded)}
            style={styles.handleTouch}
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
                style={styles.sheetPlayBtn}
                accessibilityLabel="현재 스팟 해설 재생"
              >
                <Ionicons name="play" size={15} color="#FFFFFF" />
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
            <View style={styles.cueBox}>
              <Ionicons name="compass-outline" size={15} color={THEME.primary} />
              <Text style={styles.cueText}>{focusHeritage.approachCue}</Text>
            </View>
          ) : null}

          <View style={styles.fieldNoteSection}>
            <View style={styles.fieldSectionHeader}>
              <Ionicons name="eye-outline" size={17} color={THEME.primary} />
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

          <View style={styles.wallSection}>
            <View style={styles.fieldSectionHeader}>
              <Ionicons name="chatbubbles-outline" size={17} color={THEME.primary} />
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
            />
            <Pressable
              onPress={() => {
                saveNote(focusHeritage.id, wallDraft.trim());
                setWallSaved(true);
              }}
              style={styles.wallSaveBtn}
            >
              <Ionicons name={wallSaved ? 'checkmark' : 'create-outline'} size={15} color="#FFFFFF" />
              <Text style={styles.wallSaveText}>{wallSaved ? '담벼락에 저장됨' : '담벼락에 남기기'}</Text>
            </Pressable>
          </View>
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
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  homeIconBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.ink,
  },
  floatingTopStack: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 54,
    zIndex: 1000,
    gap: 8,
  },
  horizontalControlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  controlWrap: {
    position: 'relative',
  },
  topSwitchPill: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: THEME.bg,
    borderRadius: 999,
    padding: 3,
  },
  topSwitchBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
  },
  topSwitchBtnActive: {
    backgroundColor: THEME.primary,
  },
  topSwitchText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  topSwitchTextActive: {
    color: '#FFFFFF',
  },
  gpsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.bg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  gpsChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  stageWrap: {
    flex: 1,
    position: 'relative',
  },
  pocketGestureArea: {
    flex: 1,
  },
  pocketBg: {
    flex: 1,
  },
  pocketBgImg: {
    resizeMode: 'cover',
  },
  pocketOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  pocketSpotSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '700',
  },
  pocketSpotTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
  },
  leftControlsCol: {
    position: 'absolute',
    top: 12,
    left: 12,
    zIndex: 1000,
    gap: 6,
    alignItems: 'flex-start',
  },
  leftControlBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  leftControlBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  leftControlText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.ink,
  },
  leftControlTextActive: {
    color: '#FFFFFF',
  },
  popupMenu: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
    minWidth: 92,
  },
  popupItem: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  popupItemActive: {
    backgroundColor: THEME.primarySoft,
  },
  popupItemText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: THEME.ink,
  },
  popupItemTextActive: {
    color: THEME.primary,
    fontWeight: '800',
  },
  lyricsOverlay: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: 102,
    bottom: 132,
    zIndex: 950,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  lyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lyricsTitle: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
  },
  lyricsScroll: {
    flex: 1,
  },
  lyricsBody: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    lineHeight: 22,
  },
  bottomSpotNav: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 58,
    gap: 6,
  },
  spotNavSideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 94,
    minHeight: 42,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  spotNavSideText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '700',
  },
  spotNavCurrent: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
  },
  sheetHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 6,
  },
  handleTouch: {
    alignItems: 'center',
    gap: 4,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  swipeHint: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.inkLight,
  },
  sheetTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sheetTitleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetPlayBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCourseTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  sheetCourseMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  sheetSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: THEME.inkMuted,
  },
  cueBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    backgroundColor: THEME.primarySoft,
    borderRadius: 12,
    padding: 11,
  },
  cueText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: THEME.primary,
    fontWeight: '600',
  },
  fieldNoteSection: {
    marginTop: 14,
    padding: 13,
    borderRadius: 14,
    backgroundColor: '#FFF8EC',
    borderWidth: 1,
    borderColor: '#F0D8B0',
    gap: 8,
  },
  fieldSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fieldSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.ink,
  },
  fieldNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingLeft: 2,
  },
  fieldNoteText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: THEME.ink,
  },
  emptyFieldNote: {
    fontSize: 12,
    color: THEME.inkLight,
  },
  wallSection: {
    marginTop: 12,
    padding: 13,
    borderRadius: 14,
    backgroundColor: '#F3F7F4',
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 9,
  },
  wallInput: {
    minHeight: 58,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: THEME.ink,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  wallSaveBtn: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  wallSaveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  detailLinkBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  detailLinkText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
