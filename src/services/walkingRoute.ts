import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coordinates } from '@/types/heritage';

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

const STORAGE_PREFIX = 'docent_walking_route_v1_';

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

async function fetchWalkingRoute(
  coords: Coordinates[]
): Promise<Coordinates[] | null> {
  const osrmCoords = coords
    .map((c) => `${c.longitude},${c.latitude}`)
    .join(';');
  const response = await fetch(
    `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${osrmCoords}?overview=full&geometries=geojson`
  );
  if (!response.ok) return null;
  const json = (await response.json()) as {
    code?: string;
    routes?: { geometry?: { coordinates?: [number, number][] } }[];
  };
  if (json.code !== 'Ok') return null;
  const line = json.routes?.[0]?.geometry?.coordinates;
  if (!line || line.length < 2) return null;
  return line.map(([longitude, latitude]) => ({ latitude, longitude }));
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
        memoryCache.set(signature, fetched);
        void storeRoute(signature, fetched);
      }
      return fetched;
    } catch {
      return null;
    } finally {
      inFlight.delete(signature);
    }
  })();

  inFlight.set(signature, request);
  return request;
}
