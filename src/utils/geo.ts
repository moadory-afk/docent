import { Coordinates } from '@/types/heritage';

const EARTH_RADIUS_M = 6371000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function isValidCoords(c: Coordinates | undefined | null): c is Coordinates {
  return !!c && Number.isFinite(c.latitude) && Number.isFinite(c.longitude);
}

export function getDistanceMeters(a: Coordinates, b: Coordinates): number {
  // 좌표가 없는 데이터(intro 등)가 와도 렌더 예외로 앱이 죽지 않게 한다
  if (!isValidCoords(a) || !isValidCoords(b)) return 0;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** 자동 반경 밖이어도 현장에서 수동 스탬프를 허용하는 최대 거리(m). */
export const MANUAL_STAMP_RADIUS_METERS = 150;

/**
 * 수동 스탬프 허용 여부. GPS 거리(distanceMeters)가 없으면(가상 모드·미수신)
 * 허용하지 않는다. 자동 인정 반경이 150m보다 큰 스팟은 그 반경을 따른다.
 */
export function canClaimManualStamp(
  distanceMeters: number | undefined,
  triggerRadiusMeters: number
): boolean {
  if (distanceMeters === undefined || !Number.isFinite(distanceMeters)) {
    return false;
  }
  return (
    distanceMeters <=
    Math.max(triggerRadiusMeters, MANUAL_STAMP_RADIUS_METERS)
  );
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
}

export function getBearingDirection(from: Coordinates, to: Coordinates): string {
  if (!isValidCoords(from) || !isValidCoords(to)) return '북쪽';
  const dLon = toRad(to.longitude - from.longitude);
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

  const dirs = ['북쪽', '북동쪽', '동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽'];
  const index = Math.round(bearing / 45) % 8;
  return dirs[index];
}
