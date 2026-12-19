import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT, type Language } from '@/i18n';
import {
  bearingDegrees,
  computeGpsGuidance,
  isGpsAccuracyUsable,
  signedAngleDiff,
} from '@/services/gpsGuidance';
import { getWalkingRoute, walkingRouteSignature } from '@/services/walkingRoute';
import {
  notifyArrivalWhileHidden,
  triggerHaptic,
  type HapticKind,
} from '@/services/haptics';
import {
  Coordinates,
  HeritagePoint,
  HeritageRoutePoint,
} from '@/types/heritage';
import { formatDistance, getDistanceMeters } from '@/utils/geo';

// GPS 자동 안내 배너 + 음성 안내.
//
// GPS 모드에서 도보 경로(FOSSGIS, 지도 동선과 같은 캐시)를 기준으로
// 왼쪽/오른쪽/직진, 경로 이탈, 다음 스팟까지 거리를 안내한다.
// 해설이 재생 중이면 음성 안내는 건너뛰고 화면 표시만 유지한다
// (해설을 끊거나 겹쳐 읽지 않는다).

const SPEECH_LOCALES: Record<Language, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
  fr: 'fr-FR',
};

// 경로 이탈 판정: 45m 넘게 벗어나면 알리고, 25m 안으로 돌아오면
// 복귀를 알린다. GPS 오차로 경계에서 알림이 반복되지 않게 간격을 둔다.
const OFF_ROUTE_ENTER_METERS = 45;
const OFF_ROUTE_EXIT_METERS = 25;
const TURN_ANNOUNCE_METERS = 35;
const MIN_ANNOUNCE_GAP_MS = 7000;

function roundToTen(meters: number): number {
  return Math.max(10, Math.round(meters / 10) * 10);
}

interface Props {
  visible: boolean;
  top: number;
  courseId: string;
  trailheadCoords: Coordinates;
  stops: HeritagePoint[];
  routePoints?: HeritageRoutePoint[];
  currentCoords: Coordinates;
  gpsHeading: number | null;
  gpsAccuracyMeters: number | null;
  stamps: Record<string, string>;
  narrationPlaying: boolean;
  language: Language;
}

export default function GpsGuidanceBanner({
  visible,
  top,
  courseId,
  trailheadCoords,
  stops,
  routePoints = [],
  currentCoords,
  gpsHeading,
  gpsAccuracyMeters,
  stamps,
  narrationPlaying,
  language,
}: Props) {
  const t = useT();
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [walkingRoute, setWalkingRoute] = useState<{
    signature: string;
    coords: Coordinates[];
  } | null>(null);
  const [movementHeading, setMovementHeading] = useState<number | null>(null);

  // 지도 동선과 같은 순서(출발지 → 스팟 → 삽입 경로점)로 경로를 만든다.
  const straightRoute = useMemo<Coordinates[]>(
    () => [
      trailheadCoords,
      ...stops.flatMap((stop) => [
        stop.coords,
        ...routePoints
          .filter((point) => point.insertAfterSpotOrder === stop.order)
          .map((point) => point.coords),
      ]),
      ...routePoints
        .filter((point) => point.insertAfterSpotOrder == null)
        .map((point) => point.coords),
    ],
    [trailheadCoords, stops, routePoints]
  );
  const routeSignature = walkingRouteSignature(straightRoute);
  const routeIsWalking = walkingRoute?.signature === routeSignature;
  const route = routeIsWalking ? walkingRoute.coords : straightRoute;
  // 도보 경로 도착 전에는 직선 경로 기준으로 이탈·회전을 판정하지
  // 않는다(도심 정상 이동이 이탈로 안내되는 오안내 방지). 조회가
  // 실패하면 직선 거리·방향 안내만 하고 이탈·회전 음성은 하지 않는다.
  const [routeLoadFailedFor, setRouteLoadFailedFor] = useState<string | null>(
    null
  );
  const routeState: 'loading' | 'ready' | 'failed' = routeIsWalking
    ? 'ready'
    : routeLoadFailedFor === routeSignature
      ? 'failed'
      : 'loading';

  useEffect(() => {
    if (!visible || straightRoute.length < 2 || routeIsWalking) return;
    let cancelled = false;
    void getWalkingRoute(straightRoute).then((coords) => {
      if (cancelled) return;
      if (coords && coords.length >= 2) {
        setWalkingRoute({ signature: routeSignature, coords });
      } else {
        setRouteLoadFailedFor(routeSignature);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [visible, straightRoute, routeSignature, routeIsWalking]);

  // 다음 스팟: 가장 가까운 스팟 이후에서 아직 스탬프를 찍지 않은 첫
  // 스팟. 중간 스팟부터 시작했을 때 이미 지나친 앞쪽 스팟으로 되돌려
  // 안내하지 않는다. 전부 찍었으면 안내 종료.
  const target = useMemo(() => {
    if (stops.length === 0) return null;
    let nearestIdx = 0;
    let nearestDistance = Infinity;
    stops.forEach((stop, index) => {
      const distance = getDistanceMeters(currentCoords, stop.coords);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIdx = index;
      }
    });
    return (
      stops.slice(nearestIdx).find((stop) => !stamps[stop.id]) ??
      stops.find((stop) => !stamps[stop.id]) ??
      null
    );
  }, [stops, stamps, currentCoords]);

  // heading이 없는 기기(정지 중 웹 등)는 실제 이동 방향으로 대신한다.
  const prevCoordsRef = useRef<Coordinates | null>(null);
  useEffect(() => {
    const prev = prevCoordsRef.current;
    if (!prev) {
      prevCoordsRef.current = currentCoords;
      return;
    }
    if (getDistanceMeters(prev, currentCoords) >= 6) {
      setMovementHeading(bearingDegrees(prev, currentCoords));
      prevCoordsRef.current = currentCoords;
    }
  }, [currentCoords]);

  const heading = gpsHeading ?? movementHeading;
  const accuracyUsable = isGpsAccuracyUsable(gpsAccuracyMeters);
  const guidance = useMemo(() => {
    if (!visible || !target) return null;
    const computed = computeGpsGuidance({
      route,
      user: currentCoords,
      target: target.coords,
      heading,
    });
    if (!computed) return null;
    if (routeState === 'ready') return computed;
    // 도보 경로가 아직 없으면 직선 투영값을 쓰지 않는다. 남은 거리는
    // 다음 스팟까지 직선 거리, 방향은 스팟 방위 기준으로만 안내하고
    // 이탈 거리·회전은 판정하지 않는다.
    const targetBearing = bearingDegrees(currentCoords, target.coords);
    let relativeDirection = computed.relativeDirection;
    if (heading !== null && Number.isFinite(heading)) {
      const diff = signedAngleDiff(heading, targetBearing);
      const abs = Math.abs(diff);
      relativeDirection =
        abs <= 35 ? 'straight' : abs >= 145 ? 'back' : diff > 0 ? 'right' : 'left';
    }
    return {
      ...computed,
      offRouteMeters: 0,
      remainingMeters: getDistanceMeters(currentCoords, target.coords),
      turn: null,
      relativeDirection,
      targetBearing,
    };
  }, [visible, target, route, routeState, currentCoords, heading]);

  // ---- 음성 안내 ----
  const guidanceSpeakingRef = useRef(false);
  const lastAnnounceAtRef = useRef(0);
  const announcedRef = useRef<Set<string>>(new Set());
  // 햅틱은 음성 성공 여부와 무관하게 사건당 한 번만 울린다.
  const hapticAnnouncedRef = useRef<Set<string>>(new Set());
  const offRouteAnnouncedRef = useRef(false);
  const narrationPlayingRef = useRef(narrationPlaying);
  const voiceMutedRef = useRef(voiceMuted);
  useEffect(() => {
    narrationPlayingRef.current = narrationPlaying;
  }, [narrationPlaying]);
  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
  }, [voiceMuted]);

  // 코스가 바뀌면 안내 이력을 초기화한다.
  useEffect(() => {
    announcedRef.current = new Set();
    hapticAnnouncedRef.current = new Set();
    offRouteAnnouncedRef.current = false;
  }, [courseId]);

  // 안내를 끄거나 화면을 떠나면 안내 음성만 멈춘다.
  useEffect(() => {
    if (visible) return;
    if (guidanceSpeakingRef.current) {
      guidanceSpeakingRef.current = false;
      Speech.stop().catch(() => {});
    }
  }, [visible]);
  useEffect(
    () => () => {
      if (guidanceSpeakingRef.current) {
        guidanceSpeakingRef.current = false;
        Speech.stop().catch(() => {});
      }
    },
    []
  );

  useEffect(() => {
    if (!visible || !target || !guidance) return;
    // 정확도가 낮거나 도보 경로를 아직 불러오는 중이면 음성 안내를
    // 하지 않는다(화면 표시만 유지). 경로 조회 실패 시에는 직선
    // 기준 시작·거리 안내만 허용하고 이탈·회전·반대방향은 막는다.
    if (!accuracyUsable || routeState === 'loading') return;

    const speak = (text: string, force = false): boolean => {
      if (voiceMutedRef.current || narrationPlayingRef.current) return false;
      if (guidanceSpeakingRef.current) return false;
      const now = Date.now();
      if (!force && now - lastAnnounceAtRef.current < MIN_ANNOUNCE_GAP_MS) {
        return false;
      }
      lastAnnounceAtRef.current = now;
      guidanceSpeakingRef.current = true;
      // onDone 등이 오지 않아도 안내 상태가 고착되지 않게, 문장 길이에
      // 비례한 시간 뒤에는 강제로 푼다.
      const watchdog = setTimeout(
        () => {
          guidanceSpeakingRef.current = false;
        },
        Math.min(15000, 4000 + text.length * 180)
      );
      const clear = () => {
        clearTimeout(watchdog);
        guidanceSpeakingRef.current = false;
      };
      try {
        Speech.speak(text, {
          language: SPEECH_LOCALES[language],
          rate: 1.0,
          onDone: clear,
          onStopped: clear,
          onError: clear,
        });
      } catch {
        clear();
        return false;
      }
      return true;
    };

    const announced = announcedRef.current;
    const hapticOnce = (key: string, kind: HapticKind) => {
      if (hapticAnnouncedRef.current.has(key)) return;
      hapticAnnouncedRef.current.add(key);
      triggerHaptic(kind);
    };
    const remaining = guidance.remainingMeters;

    // 1) 경로 이탈·복귀 (가장 우선, 실제 도보 경로가 있을 때만)
    if (
      routeState === 'ready' &&
      guidance.offRouteMeters > OFF_ROUTE_ENTER_METERS
    ) {
      if (!offRouteAnnouncedRef.current) {
        hapticOnce('offroute', 'guidance');
        const directionText =
          guidance.relativeDirection === 'left'
            ? t('왼쪽으로 가면 경로로 돌아갑니다.')
            : guidance.relativeDirection === 'right'
              ? t('오른쪽으로 가면 경로로 돌아갑니다.')
              : guidance.relativeDirection === 'back'
                ? t('방향을 돌려 가면 경로로 돌아갑니다.')
                : t('지도에서 경로를 확인해 주세요.');
        if (
          speak(
            `${t('경로에서 벗어났어요.')} ${directionText}`,
            true
          )
        ) {
          offRouteAnnouncedRef.current = true;
        }
      }
      return;
    }
    if (
      routeState === 'ready' &&
      offRouteAnnouncedRef.current &&
      guidance.offRouteMeters < OFF_ROUTE_EXIT_METERS
    ) {
      hapticOnce('onroute', 'guidance');
      if (speak(t('경로로 돌아왔어요.'), true)) {
        offRouteAnnouncedRef.current = false;
        // 다시 벗어나면 이탈·복귀 햅틱이 또 울리게 초기화한다.
        hapticAnnouncedRef.current.delete('offroute');
        hapticAnnouncedRef.current.delete('onroute');
      }
      return;
    }

    // 2) 회전 안내 (실제 도보 경로가 있을 때만)
    if (
      routeIsWalking &&
      guidance.turn &&
      guidance.turn.distanceMeters <= TURN_ANNOUNCE_METERS
    ) {
      const turnKey = `turn:${guidance.turn.vertexIndex}:${guidance.turn.direction}`;
      if (!announced.has(turnKey)) {
        hapticOnce(turnKey, 'guidance');
        const text =
          guidance.turn.direction === 'left'
            ? t('{distance} 앞 왼쪽으로 가세요.', {
                distance: `${roundToTen(guidance.turn.distanceMeters)}m`,
              })
            : t('{distance} 앞 오른쪽으로 가세요.', {
                distance: `${roundToTen(guidance.turn.distanceMeters)}m`,
              });
        if (speak(text, guidance.turn.distanceMeters <= 20)) announced.add(turnKey);
        return;
      }
    }

    // 3) GPS 안내 시작: 다음 스팟과 거리
    const startKey = `start:${target.id}`;
    if (!announced.has(startKey)) {
      if (
        speak(
          t('다음 스팟 {name}까지 {distance} 남았어요.', {
            name: target.name,
            distance: formatDistance(remaining),
          })
        )
      ) {
        announced.add(startKey);
        // 이미 가까우면 거리 마일스톤은 시작 안내로 대신한다.
        if (remaining <= 100) announced.add(`near100:${target.id}`);
        if (remaining <= 50) announced.add(`near50:${target.id}`);
      }
      return;
    }

    // 4) 반대 방향으로 걷는 경우
    if (routeState === 'ready' && guidance.relativeDirection === 'back' && remaining > 60) {
      const backKey = `back:${target.id}:${Math.floor(remaining / 100)}`;
      if (!announced.has(backKey)) {
        hapticOnce(backKey, 'guidance');
        if (speak(t('반대 방향으로 가고 있어요. 방향을 돌려 가세요.'))) {
          announced.add(backKey);
        }
        return;
      }
    }

    // 5) 도착 임박 마일스톤
    for (const milestone of [100, 50]) {
      const key = `near${milestone}:${target.id}`;
      if (remaining <= milestone && !announced.has(key)) {
        // 100m는 미리 가볍게, 50m는 강하게 알린다. 화면이 꺼져
        // 있으면 50m에서 기기 알림도 함께 띄운다.
        hapticOnce(key, milestone === 50 ? 'arrival' : 'guidance');
        if (milestone === 50) {
          notifyArrivalWhileHidden(
            t('스팟에 곧 도착해요'),
            t('{name}까지 {distance} 남았어요.', {
              name: target.name,
              distance: '50m',
            })
          );
        }
        if (
          speak(
            t('{name}까지 {distance} 남았어요.', {
              name: target.name,
              distance: `${milestone}m`,
            })
          )
        ) {
          announced.add(key);
        }
        return;
      }
    }
  }, [visible, target, guidance, routeIsWalking, routeState, accuracyUsable, language, t]);

  if (!visible) return null;
  // 전부 찍었으면 배너가 말없이 사라지지 않게 완료를 알린다.
  if (!target && stops.length > 0) {
    return (
      <View pointerEvents="box-none" style={[styles.wrap, { top }]}>
        <View
          style={styles.banner}
          accessibilityLiveRegion="polite"
          accessibilityLabel={t('모든 스팟을 다 찍었어요')}
        >
          <View style={styles.iconCircle}>
            <Ionicons name="flag-outline" size={22} color={THEME.onPrimary} />
          </View>
          <View style={styles.textWrap}>
            <Text style={styles.mainText} numberOfLines={1}>
              {t('모든 스팟을 다 찍었어요')}
            </Text>
            <Text style={styles.subText} numberOfLines={1}>
              {t('수고하셨어요')}
            </Text>
          </View>
        </View>
      </View>
    );
  }
  if (!target || !guidance) return null;

  const offRoute =
    routeState === 'ready' &&
    accuracyUsable &&
    guidance.offRouteMeters > OFF_ROUTE_ENTER_METERS;
  const turnSoon =
    routeState === 'ready' &&
    accuracyUsable &&
    guidance.turn &&
    guidance.turn.distanceMeters <= 60
      ? guidance.turn
      : null;
  const arriving =
    accuracyUsable &&
    guidance.remainingMeters <= target.triggerRadiusMeters;
  const routeLoading = routeState === 'loading';

  const iconName = !accuracyUsable || routeLoading
    ? 'locate-outline'
    : offRoute
      ? 'warning-outline'
    : arriving
      ? 'flag-outline'
      : turnSoon
        ? turnSoon.direction === 'left'
          ? 'return-up-back'
          : 'return-up-forward'
        : guidance.relativeDirection === 'back'
          ? 'arrow-down'
          : guidance.relativeDirection === 'left'
            ? 'arrow-back'
            : guidance.relativeDirection === 'right'
              ? 'arrow-forward'
              : 'arrow-up';

  const mainText = !accuracyUsable
    ? t('GPS 정확도가 낮아요')
    : routeLoading
      ? t('도보 경로를 불러오는 중이에요')
      : offRoute
        ? t('경로에서 벗어났어요')
    : arriving
      ? t('곧 도착해요')
      : turnSoon
        ? turnSoon.direction === 'left'
          ? t('{distance} 앞 왼쪽으로 가세요', {
              distance: `${roundToTen(turnSoon.distanceMeters)}m`,
            })
          : t('{distance} 앞 오른쪽으로 가세요', {
              distance: `${roundToTen(turnSoon.distanceMeters)}m`,
            })
        : guidance.relativeDirection === 'back'
          ? t('반대 방향이에요')
          : guidance.relativeDirection === 'left'
            ? t('왼쪽으로 가세요')
            : guidance.relativeDirection === 'right'
              ? t('오른쪽으로 가세요')
              : t('직진하세요');

  const subText = t('다음 스팟 {name} · {distance}', {
    name: target.name,
    distance: formatDistance(guidance.remainingMeters),
  });

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top }]}>
      <View
        style={[styles.banner, offRoute && styles.bannerOffRoute]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${mainText}. ${subText}`}
      >
        <View style={[styles.iconCircle, offRoute && styles.iconCircleOffRoute]}>
          <Ionicons
            name={iconName as never}
            size={22}
            color={THEME.onPrimary}
          />
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.mainText} numberOfLines={1}>
            {mainText}
          </Text>
          <Text style={styles.subText} numberOfLines={1}>
            {subText}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            setVoiceMuted((prev) => {
              if (!prev && guidanceSpeakingRef.current) {
                guidanceSpeakingRef.current = false;
                Speech.stop().catch(() => {});
              }
              return !prev;
            });
          }}
          hitSlop={8}
          style={({ pressed }) => [styles.muteBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={
            voiceMuted ? t('방향 안내 음성 켜기') : t('방향 안내 음성 끄기')
          }
          accessibilityState={{ selected: voiceMuted }}
        >
          <Ionicons
            name={voiceMuted ? 'volume-mute-outline' : 'volume-high-outline'}
            size={20}
            color={THEME.primary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: SPACE.md,
    // 우측 지도 컨트롤 열과 겹치지 않게 비워 둔다.
    right: 68,
    zIndex: 940,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    ...SHADOW.card,
  },
  bannerOffRoute: {
    borderColor: THEME.accent,
    backgroundColor: THEME.accentSoft,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.primary,
  },
  iconCircleOffRoute: {
    backgroundColor: THEME.accent,
  },
  textWrap: { flex: 1, minWidth: 0 },
  mainText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  subText: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  muteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.82 },
});
