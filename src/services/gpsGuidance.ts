import { Coordinates } from '@/types/heritage';
import { getDistanceMeters } from '@/utils/geo';

// GPS 자동 안내의 순수 계산 부분. 도보 경로(폴리라인) 위에 현재 위치를
// 투영해 경로 이탈 거리, 다음 스팟까지 남은 거리, 앞쪽 회전(좌/우)을
// 구한다. 화면·음성 처리는 GpsGuidanceBanner가 담당한다.

export type TurnDirection = 'left' | 'right' | 'straight';
export type RelativeDirection = 'straight' | 'left' | 'right' | 'back';

export interface GuidanceTurn {
  direction: Exclude<TurnDirection, 'straight'>;
  /** 현재 위치에서 회전 지점까지 경로를 따라 잰 거리(m) */
  distanceMeters: number;
  /** 경로 정점 인덱스. 같은 회전을 두 번 안내하지 않는 키로 쓴다. */
  vertexIndex: number;
}

export interface GpsGuidance {
  /** 경로선에서 떨어진 거리(m) */
  offRouteMeters: number;
  /** 다음 스팟까지 남은 거리(m). 경로를 따라 잰 값에 이탈 거리를 더한다. */
  remainingMeters: number;
  /** 앞 150m 안의 첫 회전. 없으면 null(직진 구간) */
  turn: GuidanceTurn | null;
  /** 진행 방향(heading) 기준 가야 할 쪽. heading이 없으면 null */
  relativeDirection: RelativeDirection | null;
  /** 가야 할 지점(경로 앞쪽 또는 복귀 지점)의 방위각(도) */
  targetBearing: number;
}

// GPS 정확도 반경이 이보다 크면 스탬프·접근 자동재생·이탈 안내 같은
// 위치 판정을 하지 않는다. 정확도 50~100m인 fix로 40~45m 반경을
// 판정하면 엉뚱한 스팟이 찍히거나 이탈 오안내가 나간다. 정확도를
// 보고하지 않는 기기(null)는 판정을 막지 않는다.
export const GPS_ACCURACY_LIMIT_METERS = 50;

export function isGpsAccuracyUsable(accuracyMeters: number | null): boolean {
  return accuracyMeters === null || accuracyMeters <= GPS_ACCURACY_LIMIT_METERS;
}

const TURN_MIN_ANGLE_DEG = 35;
const TURN_LOOKAHEAD_METERS = 150;
// 회전 판정 시 정점 앞뒤로 이만큼 떨어진 점끼리 방향을 비교한다.
// 경로 정점이 촘촘하면 작은 꺾임이 회전으로 오인되기 때문이다.
const TURN_SAMPLE_METERS = 15;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** from→to 방위각(북쪽 0도, 시계 방향). */
export function bearingDegrees(from: Coordinates, to: Coordinates): number {
  const dLon = toRad(to.longitude - from.longitude);
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** b-a를 -180~180으로 접은 값. 양수면 오른쪽으로 꺾이는 방향이다. */
export function signedAngleDiff(a: number, b: number): number {
  return ((b - a + 540) % 360) - 180;
}

interface Projection {
  /** 경로 시작점부터 투영점까지 경로를 따라 잰 거리(m) */
  alongMeters: number;
  distanceMeters: number;
  point: Coordinates;
}

// 위경도를 기준점 주변의 평면 미터 좌표로 바꿔 투영 계산을 단순화한다.
// 코스 규모(수 km)에서는 오차가 무시할 수준이다.
function toLocalMeters(
  origin: Coordinates,
  point: Coordinates
): { x: number; y: number } {
  const metersPerDegLat = 111320;
  const metersPerDegLng =
    111320 * Math.cos(toRad(origin.latitude));
  return {
    x: (point.longitude - origin.longitude) * metersPerDegLng,
    y: (point.latitude - origin.latitude) * metersPerDegLat,
  };
}

function fromLocalMeters(
  origin: Coordinates,
  x: number,
  y: number
): Coordinates {
  const metersPerDegLat = 111320;
  const metersPerDegLng =
    111320 * Math.cos(toRad(origin.latitude));
  return {
    latitude: origin.latitude + y / metersPerDegLat,
    longitude: origin.longitude + x / metersPerDegLng,
  };
}

function cumulativeLengths(route: Coordinates[]): number[] {
  const lengths = [0];
  for (let i = 1; i < route.length; i += 1) {
    lengths.push(lengths[i - 1] + getDistanceMeters(route[i - 1], route[i]));
  }
  return lengths;
}

function projectOntoRoute(
  route: Coordinates[],
  lengths: number[],
  point: Coordinates
): Projection {
  const origin = route[0];
  const p = toLocalMeters(origin, point);
  let best: Projection = {
    alongMeters: 0,
    distanceMeters: Infinity,
    point: route[0],
  };
  for (let i = 0; i < route.length - 1; i += 1) {
    const a = toLocalMeters(origin, route[i]);
    const b = toLocalMeters(origin, route[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLenSq = dx * dx + dy * dy;
    const ratio =
      segLenSq === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / segLenSq)
          );
    const projX = a.x + dx * ratio;
    const projY = a.y + dy * ratio;
    const distance = Math.hypot(p.x - projX, p.y - projY);
    if (distance < best.distanceMeters) {
      best = {
        alongMeters:
          lengths[i] + ratio * (lengths[i + 1] - lengths[i]),
        distanceMeters: distance,
        point: fromLocalMeters(origin, projX, projY),
      };
    }
  }
  return best;
}

/** 경로를 따라 alongMeters 지점의 좌표. 범위 밖은 양 끝으로 고정한다. */
function pointAtAlong(
  route: Coordinates[],
  lengths: number[],
  alongMeters: number
): Coordinates {
  if (alongMeters <= 0) return route[0];
  const total = lengths[lengths.length - 1];
  if (alongMeters >= total) return route[route.length - 1];
  let i = 1;
  while (lengths[i] < alongMeters) i += 1;
  const segLen = lengths[i] - lengths[i - 1];
  const ratio = segLen === 0 ? 0 : (alongMeters - lengths[i - 1]) / segLen;
  return {
    latitude:
      route[i - 1].latitude +
      (route[i].latitude - route[i - 1].latitude) * ratio,
    longitude:
      route[i - 1].longitude +
      (route[i].longitude - route[i - 1].longitude) * ratio,
  };
}

function findUpcomingTurn(
  route: Coordinates[],
  lengths: number[],
  userAlong: number
): GuidanceTurn | null {
  for (let i = 1; i < route.length - 1; i += 1) {
    const distanceToVertex = lengths[i] - userAlong;
    if (distanceToVertex < 3) continue;
    if (distanceToVertex > TURN_LOOKAHEAD_METERS) break;
    const before = pointAtAlong(route, lengths, lengths[i] - TURN_SAMPLE_METERS);
    const after = pointAtAlong(route, lengths, lengths[i] + TURN_SAMPLE_METERS);
    const incoming = bearingDegrees(before, route[i]);
    const outgoing = bearingDegrees(route[i], after);
    const diff = signedAngleDiff(incoming, outgoing);
    if (Math.abs(diff) >= TURN_MIN_ANGLE_DEG) {
      return {
        direction: diff > 0 ? 'right' : 'left',
        distanceMeters: distanceToVertex,
        vertexIndex: i,
      };
    }
  }
  return null;
}

/**
 * 현재 위치·다음 스팟·도보 경로로 안내 정보를 계산한다.
 * 경로가 없거나 짧으면 null — 호출 쪽이 직선 거리 안내로 폴백한다.
 */
export function computeGpsGuidance(params: {
  route: Coordinates[];
  user: Coordinates;
  target: Coordinates;
  heading: number | null;
}): GpsGuidance | null {
  const { route, user, target, heading } = params;
  if (route.length < 2) return null;
  const lengths = cumulativeLengths(route);
  if (lengths[lengths.length - 1] < 1) return null;

  const userProj = projectOntoRoute(route, lengths, user);
  const targetProj = projectOntoRoute(route, lengths, target);

  // 목표가 경로상 뒤쪽에 있으면(지나쳤거나 순서가 어긋난 경우) 경로
  // 기준 남은 거리가 음수가 되므로 직선 거리로 안내한다.
  const alongRemaining = targetProj.alongMeters - userProj.alongMeters;
  const remainingMeters =
    alongRemaining >= -30
      ? Math.max(0, alongRemaining) + userProj.distanceMeters
      : getDistanceMeters(user, target);

  const turn =
    userProj.distanceMeters <= 60
      ? findUpcomingTurn(route, lengths, userProj.alongMeters)
      : null;

  // 가야 할 지점: 경로에서 벗어나 있으면 복귀 지점, 아니면 경로
  // 앞쪽 30m 지점(목표가 가까우면 목표 자체).
  const lookaheadPoint =
    userProj.distanceMeters > 25
      ? userProj.point
      : pointAtAlong(
          route,
          lengths,
          Math.min(userProj.alongMeters + 30, targetProj.alongMeters)
        );
  const targetBearing = bearingDegrees(user, lookaheadPoint);

  let relativeDirection: RelativeDirection | null = null;
  if (heading !== null && Number.isFinite(heading)) {
    const diff = signedAngleDiff(heading, targetBearing);
    const abs = Math.abs(diff);
    relativeDirection =
      abs <= 35 ? 'straight' : abs >= 145 ? 'back' : diff > 0 ? 'right' : 'left';
  }

  return {
    offRouteMeters: userProj.distanceMeters,
    remainingMeters,
    turn,
    relativeDirection,
    targetBearing,
  };
}
