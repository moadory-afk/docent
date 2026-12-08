import React, { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  ImageBackground,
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
import { PersonaChips } from '@/components/PersonaChips';
import { AudioEqualizer, BouncyPressable } from '@/components/BouncyMotion';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { formatDistance, getBearingDirection } from '@/utils/geo';

const COLLAPSED_HEIGHT = 112;
const EXPANDED_HEIGHT = Math.min(
  500,
  Math.round(Dimensions.get('window').height * 0.62)
);

const FALLBACK_IMG =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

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
    speakingId,
    speakHeritage,
    persona,
    setPersona,
  } = useDocent();

  const [pocketMode, setPocketMode] = useState(false);
  const [expanded, setExpanded] = useState(false);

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

  const bearingLabel = getBearingDirection(currentCoords, focusHeritage.coords);
  const isSpeaking = speakingId === focusHeritage.id;
  const bgImage =
    focusHeritage.imageUrl || activeCourse.coverImageUrl || FALLBACK_IMG;

  return (
    <View style={styles.screen}>
      {/* Main Stage: Map Mode OR Pocket Mode */}
      <View style={styles.stageWrap}>
        {pocketMode ? (
          <ImageBackground
            source={{ uri: bgImage }}
            style={styles.pocketBg}
            imageStyle={styles.pocketBgImg}
          >
            <View style={styles.pocketOverlay}>
              <Text style={styles.pocketSpotSub}>
                {activeCourse.title} · {bearingLabel}{' '}
                {formatDistance(nearestDistance)}
              </Text>
              <Text style={styles.pocketSpotTitle} numberOfLines={2}>
                {focusHeritage.name}
              </Text>

              <View style={styles.pocketControls}>
                <BouncyPressable
                  onPress={() => setSimStopIndex(Math.max(0, simStopIndex - 1))}
                  style={styles.pocketStepBtn}
                >
                  <Ionicons name="play-skip-back" size={20} color="#FFFFFF" />
                </BouncyPressable>

                <BouncyPressable
                  onPress={() => speakHeritage(focusHeritage)}
                  style={styles.pocketMainPlayBtn}
                >
                  {isSpeaking ? (
                    <AudioEqualizer active color="#FFFFFF" />
                  ) : (
                    <Ionicons name="play" size={28} color="#FFFFFF" />
                  )}
                </BouncyPressable>

                <BouncyPressable
                  onPress={moveToNextSimStop}
                  style={styles.pocketStepBtn}
                >
                  <Ionicons
                    name="play-skip-forward"
                    size={20}
                    color="#FFFFFF"
                  />
                </BouncyPressable>
              </View>
            </View>
          </ImageBackground>
        ) : (
          <View style={styles.mapContainer}>
            <HeritageMap
              items={activeStops}
              trailheadCoords={activeCourse.trailheadCoords}
              currentCoords={currentCoords}
              activeId={focusHeritage.id}
              stamps={stamps}
              notifyRadiusMeters={notifyRadiusMeters}
              isSimMode={locationMode === 'sim'}
              fullScreen
              userHeading={gpsHeading}
              onSelectHeritage={(item) => router.push(`/heritage/${item.id}`)}
              onSimMoveToCoords={setCustomSimCoords}
            />
            <Pressable
              onPress={() => setSimStopIndex(Math.max(-1, simStopIndex - 1))}
              style={[styles.mapArrowBtn, styles.mapArrowLeft]}
              accessibilityLabel="이전 스팟"
            >
              <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={moveToNextSimStop}
              style={[styles.mapArrowBtn, styles.mapArrowRight]}
              accessibilityLabel="다음 스팟"
            >
              <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        )}

        {/* Top Floating Mode Switch: 지도 모드 | 포켓 모드 */}
        <View style={styles.topSwitchWrap}>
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

        {/* Bottom Persona Chips Overlay */}
        <View style={styles.personaOverlay}>
          <PersonaChips
            value={persona}
            onChange={setPersona}
            compact
            playSampleOnTap
          />
        </View>
      </View>

      {/* Swipe-up Bottom Sheet for Course Info */}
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
                : '위로 스와이프하여 현재 스팟 정보 보기'}
            </Text>
          </Pressable>

          <View style={styles.sheetTitleRow}>
            <Text style={styles.sheetCourseTitle} numberOfLines={1}>
              {focusHeritage.name}
            </Text>
            <Text style={styles.sheetCourseMeta}>
              {formatDistance(nearestDistance)}
            </Text>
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

          <View style={styles.scriptBox}>
            <Text style={styles.scriptTitle}>
              {focusHeritage.scripts[persona].title}
            </Text>
            <Text style={styles.scriptBody}>
              {focusHeritage.scripts[persona].body}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push(`/heritage/${focusHeritage.id}`)}
            style={styles.detailLinkBtn}
          >
            <Text style={styles.detailLinkText}>스팟 상세 · 체크리스트 보기</Text>
            <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
          </Pressable>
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
  stageWrap: {
    flex: 1,
    position: 'relative',
  },
  pocketBg: {
    flex: 1,
  },
  pocketBgImg: {
    resizeMode: 'cover',
  },
  pocketOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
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
  pocketControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 14,
  },
  pocketStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pocketMainPlayBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  topSwitchWrap: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 54,
    zIndex: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topSwitchPill: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 999,
    padding: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  topSwitchBtn: {
    flex: 1,
    paddingVertical: 7,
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
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  gpsChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: THEME.ink,
  },
  personaOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 14,
    right: 14,
    zIndex: 1000,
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
    gap: 8,
  },
  sheetSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: THEME.inkMuted,
    marginBottom: 4,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.bg,
    borderRadius: 12,
    padding: 11,
  },
  stopRowActive: {
    backgroundColor: THEME.primarySoft,
  },
  stopNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopNumText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  stopInfo: {
    flex: 1,
    gap: 2,
  },
  stopName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.ink,
  },
  stopSummary: {
    fontSize: 12,
    color: THEME.inkMuted,
  },
  mapContainer: {
    flex: 1,
    position: 'relative',
  },
  mapArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  mapArrowLeft: {
    left: 10,
  },
  mapArrowRight: {
    right: 10,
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
  scriptBox: {
    backgroundColor: THEME.bg,
    borderRadius: 14,
    padding: 13,
    gap: 6,
  },
  scriptTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  scriptBody: {
    fontSize: 13.5,
    lineHeight: 21,
    color: THEME.inkMuted,
  },
  detailLinkBtn: {
    marginTop: 4,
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
