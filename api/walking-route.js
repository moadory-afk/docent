// 국내 코스 도보 경로 프록시: 카카오맵 도보 경로 조회 API.
//
// 왜 프록시인가: 카카오 REST API 키를 클라이언트 번들에 넣으면 누구나
// 꺼내 쓸 수 있어, 키는 Vercel 환경변수 KAKAO_REST_API_KEY(서버 전용,
// EXPO_PUBLIC_ 접두사 없음)에만 두고 이 함수가 대신 호출한다.
// 사용자가 Vercel 대시보드에서 직접 입력해야 하며, 없으면 501을 돌려줘
// 클라이언트가 기존 OSM 경로로 폴백한다(자동 과금 없음).
//
// 카카오 정책: 도보 경로 응답은 저장·캐시 금지, 같은 이용 세션 안에서
// 메모리 표시 후 폐기만 허용. 그래서 이 프록시도 응답을 캐시하지 않고
// Cache-Control: no-store를 붙이며, 클라이언트도 영구 캐시에 넣지 않는다.
//
// 호출량: 경유지 최대 5개라 한 번에 7개 지점(출발+경유5+도착)까지
// 묶는다. 스팟 10개 코스면 2건/열람. 무료 쿼터(일 1,000건) 안에서는
// 과금되지 않고, 유료 API를 켜지 않으면 초과 시 호출만 제한된다.

const KAKAO_WALK_URL = 'https://dapi.kakao.com/v2/routing/walk';
// 한 번의 카카오 호출에 묶는 지점 수: 출발 + 경유 5 + 도착.
const CHUNK_POINTS = 7;
// 남용 방지: 코스 스팟+경로점 상한. 루브르 30작품 같은 해외 코스는
// 클라이언트에서 애초에 이 프록시를 타지 않는다.
const MAX_POINTS = 40;
const KAKAO_TIMEOUT_MS = 8000;

// 국내 판정: 지도 엔진 선택(HeritageMap.web isDomesticMapCoords)과 같은
// 좌표 범위를 쓴다. 해외 좌표는 카카오가 답할 수 없으므로 거절한다.
function isDomesticPoint([lng, lat]) {
  return lat >= 33 && lat <= 39.8 && lng >= 124 && lng <= 132;
}

function haversineMeters([lng1, lat1], [lng2, lat2]) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// 비정상 우회 판정: 클라이언트 OSM 경로와 같은 기준(직선의 4배 초과
// 이면서 초과분 1km 이상). 카카오 경로라도 스팟 좌표가 길에서 멀면
// 크게 돌아올 수 있어, 그런 구간만 직선으로 폴백한다.
function isImplausibleDetour(from, to, routeDistanceMeters) {
  const straight = haversineMeters(from, to);
  const excess = routeDistanceMeters - straight;
  if (excess < 1000) return false;
  if (straight < 1) return true;
  return routeDistanceMeters / straight > 4;
}

async function fetchKakaoChunk(apiKey, points) {
  const start = points[0];
  const end = points[points.length - 1];
  const via = points.slice(1, -1);
  const params = new URLSearchParams({
    start_x: String(start[0]),
    start_y: String(start[1]),
    end_x: String(end[0]),
    end_y: String(end[1]),
    // 사용자가 지적한 문제가 '최단거리가 아니다'였으므로 최단 경로로.
    route_mode: 'SHORTEST',
  });
  if (via.length > 0) {
    params.set('via_x', via.map((p) => p[0]).join(','));
    params.set('via_y', via.map((p) => p[1]).join(','));
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), KAKAO_TIMEOUT_MS);
  try {
    const response = await fetch(`${KAKAO_WALK_URL}?${params}`, {
      headers: { Authorization: `KakaoAK ${apiKey}` },
      signal: controller.signal,
    });
    if (!response.ok) {
      // 401/403 키 문제, 429 쿼터 초과 등. 본문은 키 힌트가 될 수 있어
      // 클라이언트로 넘기지 않고 상태 코드만 알린다.
      return { ok: false, status: response.status };
    }
    const json = await response.json();
    if (json.status !== 'OK' || !Array.isArray(json.route?.legs)) {
      // SAME_POINT, START/END_LINK_NOT_FOUND, TOO_FAR_AWAY 등.
      return { ok: false, status: 200, kakaoStatus: json.status };
    }
    return { ok: true, legs: json.route.legs };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

// 구간(leg) 하나의 좌표열. 비정상 우회면 null을 돌려 호출 쪽이
// 그 구간만 직선으로 잇는다.
function legCoords(leg, from, to) {
  const points = [];
  for (const step of leg.steps ?? []) {
    for (const point of step.path?.points ?? []) {
      if (
        Array.isArray(point) &&
        Number.isFinite(point[0]) &&
        Number.isFinite(point[1])
      ) {
        points.push([point[0], point[1]]);
      }
    }
  }
  if (points.length < 2) return null;
  const distance = leg.properties?.distance;
  const routeDistance = Number.isFinite(distance)
    ? distance
    : points.reduce(
        (sum, point, index) =>
          index === 0 ? sum : sum + haversineMeters(points[index - 1], point),
        0
      );
  if (isImplausibleDetour(from, to, routeDistance)) return null;
  return points;
}

// 지점 목록 전체를 카카오로 조회해 하나의 좌표열로 잇는다.
// 묶음 조회가 실패하면(예: 산속 스팟 주변 도로 없음) 그 묶음만
// 구간별로 다시 조회해 실패 구간만 직선으로 폴백한다. 카카오 호출이
// 전부 실패하면 null — 클라이언트가 OSM으로 폴백한다.
async function fetchKakaoRoute(apiKey, points) {
  const chunks = [];
  for (let i = 0; i < points.length - 1; i += CHUNK_POINTS - 1) {
    chunks.push(points.slice(i, i + CHUNK_POINTS));
  }

  const segments = []; // 지점 i -> i+1 구간 좌표열 또는 null(직선)
  let anyKakaoSuccess = false;

  for (const chunk of chunks) {
    const result = await fetchKakaoChunk(apiKey, chunk);
    if (result.ok && result.legs.length === chunk.length - 1) {
      anyKakaoSuccess = true;
      result.legs.forEach((leg, index) => {
        segments.push(legCoords(leg, chunk[index], chunk[index + 1]));
      });
      continue;
    }
    // 키·쿼터 문제면 구간별 재시도도 같은 결과라 호출만 낭비한다.
    if (result.status === 401 || result.status === 403 || result.status === 429) {
      return null;
    }
    for (let i = 0; i < chunk.length - 1; i += 1) {
      const single = await fetchKakaoChunk(apiKey, [chunk[i], chunk[i + 1]]);
      if (single.ok && single.legs.length === 1) {
        anyKakaoSuccess = true;
        segments.push(legCoords(single.legs[0], chunk[i], chunk[i + 1]));
      } else {
        if (
          single.status === 401 ||
          single.status === 403 ||
          single.status === 429
        ) {
          return null;
        }
        segments.push(null);
      }
    }
  }

  if (!anyKakaoSuccess) return null;

  const route = [];
  segments.forEach((segment, index) => {
    const line = segment ?? [points[index], points[index + 1]];
    for (const point of line) {
      const last = route[route.length - 1];
      if (last && last[0] === point[0] && last[1] === point[1]) continue;
      route.push(point);
    }
  });
  return route.length >= 2 ? route : null;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'method_not_allowed' });
    return;
  }
  const apiKey = (process.env.KAKAO_REST_API_KEY || '').trim();
  if (!apiKey) {
    // 키 미설정: 클라이언트가 OSM 폴백을 쓰도록 알린다.
    res.status(501).json({ error: 'kakao_not_configured' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }
  const points = body?.points;
  if (
    !Array.isArray(points) ||
    points.length < 2 ||
    points.length > MAX_POINTS ||
    !points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        Number.isFinite(p[0]) &&
        Number.isFinite(p[1]) &&
        isDomesticPoint(p)
    )
  ) {
    res.status(400).json({ error: 'invalid_points' });
    return;
  }
  const route = await fetchKakaoRoute(apiKey, points);
  if (!route) {
    res.status(502).json({ error: 'kakao_route_failed' });
    return;
  }
  res.status(200).json({ source: 'kakao', coords: route });
};
