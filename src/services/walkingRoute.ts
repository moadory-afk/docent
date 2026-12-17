import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coordinates } from '@/types/heritage';
import { getDistanceMeters } from '@/utils/geo';

// 실제 도보 동선(경로 형상) 조회·캐시.
//
// 예전에는 OSRM 데모 서버(router.project-osrm.org)를 썼는데, 그 서버는
// 사실상 차량 프로필만 제공해 'foot'으로 요청해도 도로 따라가는 차량
// 경로가 돌아왔다. FOSSGIS가 운영하는 routing.openstreetmap.de의
// routed-foot는 실제 도보 프로필이며 무료·키 없음이다. 응답 형식은
// OSRM과 같다.
//
// 캐시: 좌표 목록 자체가 키라서 스팟 좌표가 바뀌면 자동으로 무효화된다.
// 메모리 캐시 + AsyncStorage(웹에서는 localStorage) 영구 캐시를 함께 써서
// 같은 코스를 다시 열 때 서버를 다시 호출하지 않는다.
//
// 조회는 코스 전체가 아니라 구간(스팟→다음 스팟) 단위로 한다. OSM에
// 산책로·마을 내부 도로가 빠져 있으면 라우터가 그 구간만 수 km씩
// 우회시키는데(횡성호수길 직선 247m 구간을 8,307m로, 남해 독일마을
// 192m 구간을 5,969m로 우회한 사례), 전체를 한 번에 받으면 그 우회가
// 지도에 그대로 그려진다. 구간별로 타당성을 검사해 비정상 구간만
// 직선으로 폴백하고 나머지는 실제 도보 경로를 유지한다.

// v1은 우회 경로가 그대로 캐시됐을 수 있어 프리픽스를 올려 무효화한다.
const STORAGE_PREFIX = 'docent_walking_route_v2_';

// 우회 판정 기준: 라우터 거리가 직선거리의 4배를 넘고, 초과분도
// 1km 이상일 때만 비정상으로 본다. 두 조건을 함께 거는 이유:
// - 강·호수·담장·고가도로 때문에 다리나 입구로 돌아가는 정당 우회는
//   보통 직선의 2~3배 안에 들어오므로 비율만으로 자르면 그런 구간까지
//   직선으로 그어 물 위를 가로지르는 선이 된다.
// - 반대로 짧은 구간은 스팟이 도로에 스냅되는 오차만으로 비율이 쉽게
//   튀므로, 초과분이 1km에 못 미치면 지도에서 거슬릴 우회가 아니라고
//   보고 라우터 경로를 살린다.
// 위 사례(비율 30배 이상, 초과분 5.7~8km)는 이 기준에 확실히 걸린다.
const DETOUR_RATIO_LIMIT = 4;
const DETOUR_EXCESS_LIMIT_METERS = 1000;

// 메모리 캐시: 서명 -> 경로 좌표
const memoryCache = new Map<string, Coordinates[]>();
// 진행 중 요청: 같은 코스에 대한 중복 호출을 하나로 합친다.
const inFlight = new Map<string, Promise<Coordinates[] | null>>();

/**
 * 경로를 현재 스팟 위치 기준으로 지나온 구간/남은 구간으로 나눈다.
 * 경로 형상에서 현재 스팟에 가장 가까운 점을 분기점으로 삼는다.
 * 현재 스팟이 없거나 경로가 짧으면 전체를 남은 구간으로 돌려준다.
 */
export function splitRouteAtSpot(
  route: Coordinates[],
  spot: Coordinates | null | undefined
): { past: Coordinates[]; remaining: Coordinates[] } {
  if (!spot || route.length < 2) return { past: [], remaining: route };
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  route.forEach((coord, index) => {
    const dLat = coord.latitude - spot.latitude;
    const dLng = coord.longitude - spot.longitude;
    const distance = dLat * dLat + dLng * dLng;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  if (nearestIndex === 0) return { past: [], remaining: route };
  return {
    past: route.slice(0, nearestIndex + 1),
    remaining: route.slice(nearestIndex),
  };
}

export function walkingRouteSignature(coords: Coordinates[]): string {
  return coords
    .map((c) => `${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}`)
    .join(';');
}

function storageKey(signature: string): string {
  // 서명 자체가 길어질 수 있어 단순 해시로 줄인다. 충돌 시에는 저장된
  // 서명을 함께 대조해 다른 코스의 경로를 잘못 쓰지 않는다.
  let hash = 0;
  for (let i = 0; i < signature.length; i += 1) {
    hash = (hash * 31 + signature.charCodeAt(i)) | 0;
  }
  return `${STORAGE_PREFIX}${(hash >>> 0).toString(36)}_${signature.length}`;
}

async function readStoredRoute(
  signature: string
): Promise<Coordinates[] | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(signature));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      signature?: string;
      coords?: [number, number][];
    };
    if (parsed.signature !== signature || !Array.isArray(parsed.coords)) {
      return null;
    }
    const coords = parsed.coords
      .filter(
        (pair) =>
          Array.isArray(pair) &&
          Number.isFinite(pair[0]) &&
          Number.isFinite(pair[1])
      )
      .map(([latitude, longitude]) => ({ latitude, longitude }));
    return coords.length > 1 ? coords : null;
  } catch {
    return null;
  }
}

async function storeRoute(
  signature: string,
  coords: Coordinates[]
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      storageKey(signature),
      JSON.stringify({
        signature,
        // 소수점 6자리면 약 0.1m 정밀도라 지도 표시에 충분하다.
        coords: coords.map((c) => [
          Number(c.latitude.toFixed(6)),
          Number(c.longitude.toFixed(6)),
        ]),
      })
    );
  } catch {
    // 캐시 저장 실패는 무시한다. 다음에 다시 조회하면 된다.
  }
}

function isImplausibleDetour(
  from: Coordinates,
  to: Coordinates,
  routeDistanceMeters: number
): boolean {
  const straightMeters = getDistanceMeters(from, to);
  const excessMeters = routeDistanceMeters - straightMeters;
  if (excessMeters < DETOUR_EXCESS_LIMIT_METERS) return false;
  // 두 스팟이 사실상 같은 점이면 비율이 정의되지 않으므로 초과분만으로
  // 판단한다(1km 이상 돌아오는 경로는 그 자체로 비정상이다).
  if (straightMeters < 1) return true;
  return routeDistanceMeters / straightMeters > DETOUR_RATIO_LIMIT;
}

type SegmentResult = {
  // null이면 그 구간은 직선으로 폴백한다.
  coords: Coordinates[] | null;
  // 네트워크·서버 오류 같은 일시 실패인지 여부. 비정상 우회나 경로
  // 없음은 OSM 데이터가 바뀌기 전에는 결과가 같으므로 일시 실패가
  // 아니다. 일시 실패가 섞인 경로는 영구 캐시에 넣지 않아 다음 실행
  // 때 다시 조회해 스스로 회복되게 한다.
  transientFailure: boolean;
};

/**
 * 한 구간(스팟→다음 스팟)의 도보 경로를 조회한다.
 * 조회 실패·경로 없음·비정상 우회면 coords가 null이고, 호출 쪽이 그
 * 구간만 직선으로 폴백한다.
 */
async function fetchWalkingSegment(
  from: Coordinates,
  to: Coordinates
): Promise<SegmentResult> {
  try {
    const osrmCoords = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
    const response = await fetch(
      `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson`
    );
    if (!response.ok) return { coords: null, transientFailure: true };
    const json = (await response.json()) as {
      code?: string;
      routes?: {
        distance?: number;
        geometry?: { coordinates?: [number, number][] };
      }[];
    };
    if (json.code !== 'Ok') return { coords: null, transientFailure: false };
    const route = json.routes?.[0];
    const line = route?.geometry?.coordinates;
    if (!line || line.length < 2)
      return { coords: null, transientFailure: false };
    const coords = line.map(([longitude, latitude]) => ({
      latitude,
      longitude,
    }));
    // distance가 없거나 이상하면 형상 길이를 합산해 대신 검사한다.
    const routeDistanceMeters =
      route?.distance !== undefined && Number.isFinite(route.distance)
        ? route.distance
        : coords.reduce(
            (sum, coord, index) =>
              index === 0
                ? sum
                : sum + getDistanceMeters(coords[index - 1], coord),
            0
          );
    if (isImplausibleDetour(from, to, routeDistanceMeters))
      return { coords: null, transientFailure: false };
    return { coords, transientFailure: false };
  } catch {
    return { coords: null, transientFailure: true };
  }
}

/**
 * 구간들을 병렬 조회해 하나의 경로로 잇는다. 실패·우회 구간은 직선
 * (두 스팟을 잇는 선분)으로 대체하고 나머지 구간은 실제 경로를
 * 유지한다. 쓸 수 있는 구간이 하나도 없으면 null — 호출 쪽이 전체
 * 직선 폴백을 유지하고 다음 기회에 재시도한다(실패는 캐시하지 않음).
 */
async function fetchWalkingRoute(
  coords: Coordinates[]
): Promise<{ route: Coordinates[]; cacheable: boolean } | null> {
  const segments = await Promise.all(
    coords
      .slice(0, -1)
      .map((from, index) => fetchWalkingSegment(from, coords[index + 1]))
  );
  if (!segments.some((segment) => segment.coords !== null)) return null;

  const route: Coordinates[] = [];
  segments.forEach((segment, index) => {
    const points = segment.coords ?? [coords[index], coords[index + 1]];
    points.forEach((point) => {
      const last = route[route.length - 1];
      // 구간 경계에서 같은 점이 겹치면 한 번만 넣는다.
      if (
        last &&
        last.latitude === point.latitude &&
        last.longitude === point.longitude
      ) {
        return;
      }
      route.push(point);
    });
  });
  if (route.length < 2) return null;
  return {
    route,
    cacheable: !segments.some((segment) => segment.transientFailure),
  };
}

/**
 * 스팟들을 잇는 실제 도보 경로 좌표를 돌려준다.
 * 실패하면 null — 호출 쪽은 직선 폴백을 유지하고, 다음 기회에 다시
 * 호출하면 재시도된다(실패는 캐시하지 않는다).
 */
export function getWalkingRoute(
  coords: Coordinates[]
): Promise<Coordinates[] | null> {
  const valid = coords.filter(
    (c) => Number.isFinite(c.latitude) && Number.isFinite(c.longitude)
  );
  if (valid.length < 2) return Promise.resolve(null);

  const signature = walkingRouteSignature(valid);
  const cached = memoryCache.get(signature);
  if (cached) return Promise.resolve(cached);

  const pending = inFlight.get(signature);
  if (pending) return pending;

  const request = (async (): Promise<Coordinates[] | null> => {
    const stored = await readStoredRoute(signature);
    if (stored) {
      memoryCache.set(signature, stored);
      return stored;
    }
    try {
      const fetched = await fetchWalkingRoute(valid);
      if (fetched) {
        memoryCache.set(signature, fetched.route);
        // 일시 실패 구간이 섞인 경로는 이번 실행에서만 쓰고 영구
        // 캐시에는 넣지 않는다(다음 실행 때 재조회해 회복).
        if (fetched.cacheable) void storeRoute(signature, fetched.route);
        return fetched.route;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlight.delete(signature);
    }
  })();

  inFlight.set(signature, request);
  return request;
}
