import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
import textToSpeech from '@google-cloud/text-to-speech';

const require = createRequire(import.meta.url);
const PORT = 4321;
const STORAGE_BUCKET = 'docent-media';
const MAX_BODY_BYTES = 15 * 1024 * 1024;
const DEFAULT_LAT = 35.1796;
const DEFAULT_LNG = 129.0756;
const BUILDER_DEFAULT_LAT = 35.2112;
const BUILDER_DEFAULT_LNG = 129.0834;

// 1. .env.local 환경변수 로더
function loadEnvLocal() {
  const envPath = path.resolve('.env.local');
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const env = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

const env = { ...loadEnvLocal(), ...process.env };
if (env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(env.GOOGLE_APPLICATION_CREDENTIALS);
}

const supabaseUrl = (env.EXPO_PUBLIC_SUPABASE_URL || env.SUPABASE_URL || '').trim();
const secretKey = (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const geminiApiKey = (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim();
const naverClientId = (env.NAVER_CLIENT_ID || env.X_NCP_APIGW_API_KEY_ID || '').trim();
const naverClientSecret = (env.NAVER_CLIENT_SECRET || env.X_NCP_APIGW_API_KEY || '').trim();

if (!supabaseUrl || !secretKey) {
  console.error('.env.local에 EXPO_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY가 필요합니다.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

let ttsClient = null;
function getTtsClient() {
  if (!ttsClient) {
    ttsClient = new textToSpeech.TextToSpeechClient();
  }
  return ttsClient;
}

// 2. 보이스 및 모델 상수
const GROUP_FREE_4M = '무료 · 월 400만자 (Standard / WaveNet)';
const GROUP_FREE_1M_NEURAL2 = '무료 · 월 100만자 (Neural2)';
const GROUP_FREE_1M_CHIRP3 = '무료 · 월 100만자 (Chirp 3: HD)';

const FREE_4M_VOICES = [
  'ko-KR-Standard-A', 'ko-KR-Standard-B', 'ko-KR-Standard-C', 'ko-KR-Standard-D',
  'ko-KR-Wavenet-A', 'ko-KR-Wavenet-B', 'ko-KR-Wavenet-C', 'ko-KR-Wavenet-D',
].map((name) => ({
  name,
  label: `${name} (${name.includes('Standard') ? 'Standard' : 'WaveNet'} · 월 400만자 무료)`,
  group: GROUP_FREE_4M,
}));

const FREE_1M_NEURAL2_VOICES = ['ko-KR-Neural2-A', 'ko-KR-Neural2-B', 'ko-KR-Neural2-C'].map((name) => ({
  name,
  label: `${name} (Neural2 · 월 100만자 무료)`,
  group: GROUP_FREE_1M_NEURAL2,
}));

const CHIRP3_SPEAKERS = [
  'Achernar', 'Achird', 'Algenib', 'Algieba', 'Alnilam', 'Aoede', 'Autonoe',
  'Callirrhoe', 'Charon', 'Despina', 'Enceladus', 'Erinome', 'Fenrir', 'Gacrux',
  'Iapetus', 'Kore', 'Laomedeia', 'Leda', 'Orus', 'Puck', 'Pulcherrima',
  'Rasalgethi', 'Sadachbia', 'Sadaltager', 'Schedar', 'Sulafat', 'Umbriel',
  'Vindemiatrix', 'Zephyr', 'Zubenelgenubi',
];

const FREE_1M_CHIRP3_VOICES = CHIRP3_SPEAKERS.map((화자) => ({
  name: `ko-KR-Chirp3-HD-${화자}`,
  label: `ko-KR-Chirp3-HD-${화자} (Chirp 3: HD · 월 100만자 무료)`,
  group: GROUP_FREE_1M_CHIRP3,
}));

function classifyFreeVoiceGroup(voiceName) {
  if (voiceName.startsWith('ko-KR-Standard-') || voiceName.startsWith('ko-KR-Wavenet-')) return GROUP_FREE_4M;
  if (voiceName.startsWith('ko-KR-Neural2-')) return GROUP_FREE_1M_NEURAL2;
  if (voiceName.startsWith('ko-KR-Chirp3-HD-')) return GROUP_FREE_1M_CHIRP3;
  return null;
}

const PRESET_VOICES = [
  ...FREE_4M_VOICES,
  ...FREE_1M_NEURAL2_VOICES,
  ...FREE_1M_CHIRP3_VOICES,
];

const FREE_GEMINI_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
]);

// 3. 공통 유틸리티
function toSafeStorageSegment(value, fallback = 'item') {
  const str = String(value || '').trim();
  const cleaned = str.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  if (cleaned) return cleaned;
  const hash = crypto
    .createHash('sha1')
    .update(str || `${fallback}-${Date.now()}`)
    .digest('hex')
    .slice(0, 8);
  return `${fallback}-${hash}`;
}

function svgToBase64DataUrl(svgString) {
  return `data:image/svg+xml;base64,${Buffer.from(svgString, 'utf8').toString('base64')}`;
}

const DEFAULT_COURSE_COVER_DATA_URL = svgToBase64DataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs>' +
    '<rect width="800" height="450" fill="url(#g)"/>' +
    '<text x="48" y="205" fill="#ffffff" font-size="36" font-weight="bold" font-family="sans-serif">DOCENT WALKING COURSE</text>' +
    '<text x="48" y="255" fill="#cbd5e1" font-size="22" font-family="sans-serif">Default Course Cover Photo</text>' +
    '</svg>'
);

const DEFAULT_SPOT_IMAGE_PALETTE = [
  { bg1: '#1d4ed8', bg2: '#312e81', tag: 'SPOT' },
  { bg1: '#047857', bg2: '#064e3b', tag: 'HERITAGE' },
  { bg1: '#b45309', bg2: '#78350f', tag: 'LANDMARK' },
  { bg1: '#6d28d9', bg2: '#4c1d95', tag: 'TRAIL' },
];

function getDefaultSpotPhoto(index = 0, label = '') {
  const pal = DEFAULT_SPOT_IMAGE_PALETTE[index % DEFAULT_SPOT_IMAGE_PALETTE.length];
  const safeLabel = String(label || `SPOT ${index + 1}`).replace(/[<>&"]/g, '').slice(0, 26);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="${pal.bg1}"/><stop offset="100%" stop-color="${pal.bg2}"/></linearGradient></defs>` +
    `<rect width="640" height="400" fill="url(#s)"/>` +
    `<text x="48" y="108" fill="#fde68a" font-size="20" font-weight="bold" font-family="sans-serif">${pal.tag} #${index + 1}</text>` +
    `<text x="48" y="192" fill="#ffffff" font-size="32" font-weight="bold" font-family="sans-serif">${safeLabel}</text>` +
    `</svg>`;
  return svgToBase64DataUrl(svg);
}

function stripHtmlTags(str = '') {
  return String(str || '').replace(/<[^>]*>/g, '').trim();
}

function ensureDistinctCoords(items, baseLat = DEFAULT_LAT, baseLng = DEFAULT_LNG) {
  const seen = new Set();
  items.forEach((item, idx) => {
    let lat = Number(item.lat);
    let lng = Number(item.lng);
    if (!Number.isFinite(lat) || lat === 0) lat = baseLat + idx * 0.0014;
    if (!Number.isFinite(lng) || lng === 0) lng = baseLng + idx * 0.0016;

    let key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    let bump = 1;
    while (seen.has(key)) {
      lat += 0.0011 * bump;
      lng += 0.0013 * bump;
      key = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      bump += 1;
    }
    seen.add(key);
    item.lat = Number(lat.toFixed(6));
    item.lng = Number(lng.toFixed(6));
  });
}

async function runWithConcurrency(items, concurrency, worker) {
  const limit = Math.max(1, Number(concurrency) || 1);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

// 4. 실사 사진 검색 (네이버 우선 + Wikimedia 폴백)
const photoSearchCache = new Map();

async function fetchNaverImageCandidates(query, excludeSet) {
  if (!naverClientId || !naverClientSecret) return [];

  const qs = `query=${encodeURIComponent(query)}&display=12&start=1&sort=sim&filter=large`;
  const endpoints = [
    {
      url: `https://naverapihub.apigw.ntruss.com/search/v1/image?${qs}&format=json`,
      headers: {
        'X-NCP-APIGW-API-KEY-ID': naverClientId,
        'X-NCP-APIGW-API-KEY': naverClientSecret,
      },
    },
    {
      url: `https://openapi.naver.com/v1/search/image?${qs}`,
      headers: {
        'X-Naver-Client-Id': naverClientId,
        'X-Naver-Client-Secret': naverClientSecret,
      },
    },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep.url, { headers: ep.headers });
      if (!res.ok) continue;
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];
      const results = [];

      for (const item of items) {
        const link = String(item.link || '').trim();
        const lower = link.toLowerCase();
        const w = Number(item.sizewidth) || 0;
        const h = Number(item.sizeheight) || 0;
        if (!link.startsWith('http') || excludeSet.has(link)) continue;
        if (/\.(svg|gif|ico)(\?|$)/i.test(lower)) continue;
        if (/logo|icon|banner|button|badge|qr|map_icon/.test(lower)) continue;
        if ((w > 0 && w < 400) || (h > 0 && h < 260)) continue;

        results.push({
          url: link,
          thumbUrl: String(item.thumbnail || link).trim(),
          title: stripHtmlTags(item.title || query) || query,
          source: 'Naver',
        });
      }
      if (results.length > 0) return results;
    } catch {
      // 다음 엔드포인트 시도
    }
  }
  return [];
}

async function fetchWikimediaFallbackCandidates(query, excludeSet) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '6',
      gsrlimit: '8',
      prop: 'imageinfo',
      iiprop: 'url|mime|size',
      format: 'json',
      origin: '*',
    });
    const resp = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
      headers: { 'User-Agent': 'DocentStudioBot/1.0 (local-tool)' },
    });
    if (!resp.ok) return [];
    const json = await resp.json().catch(() => null);
    const pages = json?.query?.pages ? Object.values(json.query.pages) : [];
    const results = [];

    for (const p of pages) {
      const info = p?.imageinfo?.[0];
      const url = String(info?.url || '').trim();
      const mime = String(info?.mime || '').toLowerCase();
      const width = Number(info?.width || 0);
      const lowerUrl = url.toLowerCase();
      const isIconOrMap = /icon|logo|flag|map|locator|diagram|coat_of_arms|stamp|signature/.test(lowerUrl);

      if (
        url &&
        !excludeSet.has(url) &&
        !isIconOrMap &&
        (width === 0 || width >= 320) &&
        (mime.includes('jpeg') || mime.includes('jpg') || mime.includes('png') || mime.includes('webp')) &&
        !/\.(svg|tif|tiff)$/i.test(lowerUrl)
      ) {
        results.push({
          url,
          thumbUrl: url,
          title: String(p?.title || query).replace(/^File:/i, ''),
          source: 'Wikimedia',
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

async function fetchRealSpotPhotoCandidates({
  query = '',
  name = '',
  region = '',
  era = '',
  summary = '',
  approachCue = '',
  excludeUrls = [],
  fallbackIndex = 0,
}) {
  const cacheKey = JSON.stringify({ query, name, region, era, summary, approachCue });
  let baseCandidates = photoSearchCache.get(cacheKey);

  if (!baseCandidates) {
    const excludeSet = new Set(
      (Array.isArray(excludeUrls) ? excludeUrls : []).map((u) => String(u || '').trim()).filter(Boolean)
    );
    const cleanName = String(name || '').trim();
    const cleanRegion = String(region || '').trim();
    const cleanQuery = String(query || '').trim();
    const shortFeature = String(summary || approachCue || '').split(/[,.·()]/)[0].trim().slice(0, 18);

    const queries = [
      cleanQuery,
      cleanRegion && cleanName && !cleanName.includes(cleanRegion) ? `${cleanRegion} ${cleanName}` : '',
      cleanName,
      cleanName && shortFeature ? `${cleanName} ${shortFeature}` : '',
      cleanName && era ? `${cleanName} ${era}` : '',
      cleanRegion ? `${cleanRegion} 명소` : '',
    ]
      .map((q) => q.trim())
      .filter((q, idx, arr) => q && arr.indexOf(q) === idx);

    const seenUrls = new Set();
    const collected = [];
    const pushUnique = (list) => {
      for (const item of list) {
        if (!item?.url || seenUrls.has(item.url)) continue;
        seenUrls.add(item.url);
        collected.push(item);
        if (collected.length >= 10) return true;
      }
      return false;
    };

    for (const q of queries) {
      if (pushUnique(await fetchNaverImageCandidates(q, excludeSet))) break;
    }

    if (collected.length < 4) {
      for (const q of queries.slice(0, 2)) {
        if (pushUnique(await fetchWikimediaFallbackCandidates(q, excludeSet))) break;
      }
    }

    baseCandidates = collected;
    photoSearchCache.set(cacheKey, baseCandidates);
  }

  const excludeSet = new Set(
    (Array.isArray(excludeUrls) ? excludeUrls : []).map((u) => String(u || '').trim()).filter(Boolean)
  );
  const filtered = baseCandidates.filter((c) => !excludeSet.has(c.url));
  const candidates =
    filtered.length > 0
      ? filtered
      : baseCandidates.length > 0
        ? baseCandidates
        : [{
            url: getDefaultSpotPhoto(fallbackIndex, name || query),
            thumbUrl: getDefaultSpotPhoto(fallbackIndex, name || query),
            title: '기본 사진',
            source: 'Default',
          }];

  const picked = candidates[fallbackIndex % candidates.length] || candidates[0];
  return { imageUrl: picked.url, candidates };
}

// 5. Gemini 호출 공통 헬퍼
async function callGeminiJson({ model, systemInstruction, prompt, responseSchema, temperature = 0.7 }) {
  if (!geminiApiKey) {
    throw new Error('.env.local에 GEMINI_API_KEY가 설정되어 있지 않습니다.');
  }
  const chosenModel = FREE_GEMINI_MODELS.has(model) ? model : 'gemini-3.1-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    chosenModel
  )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Gemini API 오류 (${chosenModel}): ${data?.error?.message || `HTTP ${res.status}`}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('Gemini 응답에서 데이터를 받지 못했습니다.');
  }

  try {
    return JSON.parse(rawText);
  } catch {
    return JSON.parse(rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
  }
}

async function generateCourseOutlineWithGemini({ model = 'gemini-3.1-flash-lite', concept, spotCount = 4 }) {
  if (!concept || !concept.trim()) {
    throw new Error('코스 컨셉 설명을 입력해 주세요.');
  }
  const count = Math.min(10, Math.max(2, Number(spotCount) || 4));

  const parsed = await callGeminiJson({
    model,
    temperature: 0.7,
    systemInstruction: [
      '당신은 한국 문화유산 및 현장 도보 코스를 기획하는 오디오 도슨트 코스 설계자입니다.',
      '사용자가 설명한 컨셉을 바탕으로 현장 이동 동선이 자연스러운 코스 기본정보, 스팟 목록, 그리고 각 스팟의 실제 위치 좌표(lat, lng)를 구성하세요.',
      '각 스팟은 지도에서 서로 다른 지점에 찍히도록 구분되는 위도(lat)와 경도(lng)를 반드시 부여하세요.',
      '반드시 요청한 JSON 스키마로만 응답하세요.',
    ].join('\n'),
    prompt: [
      `사용자 컨셉 설명: ${concept.trim()}`,
      `목표 스팟 수: ${count}개`,
      '요구사항:',
      '- title: 매력적이고 명확한 코스명 (12~30자 내외)',
      '- subtitle: 코스 부제 (15~40자 내외)',
      '- region: 주요 지역명',
      '- theme: 코스 테마',
      '- totalWalkMinutes: 예상 총 도보 소요 시간(분 단위 정수)',
      '- trailheadLat, trailheadLng: 시작 지점 위도·경도 (소수점 6자리 실수)',
      `- spots: 도보 동선 순서대로 ${count}개의 스팟 배열`,
      '  각 스팟 요소: { "name": "지점명", "era": "시대", "summary": "핵심 특징 한 줄 요약", "approachCue": "관람 포인트", "lat": 35.2112, "lng": 129.0834 }',
    ].join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        subtitle: { type: 'STRING' },
        region: { type: 'STRING' },
        theme: { type: 'STRING' },
        totalWalkMinutes: { type: 'INTEGER' },
        trailheadLat: { type: 'NUMBER' },
        trailheadLng: { type: 'NUMBER' },
        spots: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              era: { type: 'STRING' },
              summary: { type: 'STRING' },
              approachCue: { type: 'STRING' },
              lat: { type: 'NUMBER' },
              lng: { type: 'NUMBER' },
            },
            required: ['name', 'era', 'summary', 'approachCue', 'lat', 'lng'],
          },
        },
      },
      required: ['title', 'subtitle', 'region', 'theme', 'totalWalkMinutes', 'spots'],
    },
  });

  const titleStr = String(parsed.title || '').trim();
  const regionName = String(parsed.region || '부산').trim();
  const baseLat = Number(parsed.trailheadLat) || BUILDER_DEFAULT_LAT;
  const baseLng = Number(parsed.trailheadLng) || BUILDER_DEFAULT_LNG;
  const rawSpots = Array.isArray(parsed.spots) ? parsed.spots : [];

  const spots = rawSpots.map((s, idx) => ({
    name: String(s.name || '').trim(),
    era: String(s.era || '').trim(),
    summary: String(s.summary || '').trim(),
    approachCue: String(s.approachCue || '').trim(),
    lat: Number(s.lat),
    lng: Number(s.lng),
    imageUrl: '',
  }));
  ensureDistinctCoords(spots, baseLat, baseLng);

  const usedPhotos = [];
  await runWithConcurrency(spots, 3, async (sp, idx) => {
    const found = await fetchRealSpotPhotoCandidates({
      name: sp.name,
      region: regionName,
      era: sp.era,
      summary: sp.summary,
      approachCue: sp.approachCue,
      excludeUrls: usedPhotos,
      fallbackIndex: idx,
    });
    sp.imageUrl = found.imageUrl;
    usedPhotos.push(found.imageUrl);
  });

  const coverFound = await fetchRealSpotPhotoCandidates({
    query: `${regionName} ${titleStr}`.trim(),
    name: titleStr,
    region: regionName,
    summary: String(parsed.subtitle || ''),
    fallbackIndex: 0,
  });

  return {
    title: titleStr,
    subtitle: String(parsed.subtitle || '').trim(),
    region: regionName,
    theme: String(parsed.theme || '도보 문화유산').trim(),
    totalWalkMinutes: Number(parsed.totalWalkMinutes) || 60,
    trailheadLat: spots[0]?.lat ?? baseLat,
    trailheadLng: spots[0]?.lng ?? baseLng,
    coverImageUrl: coverFound.imageUrl || spots[0]?.imageUrl || DEFAULT_COURSE_COVER_DATA_URL,
    spots,
  };
}

const PERSONA_GUIDES = {
  story: '인물과 역사적 서사, 현장 분위기를 몰입감 있게 풀어내는 도슨트 스타일',
  kids: '초등학생도 쉽게 이해할 수 있게 친근한 비유를 살려 설명하는 어린이 도슨트 스타일',
  architecture: '건축 구조, 공간 배치, 재료, 조형 미학, 시대 양식을 정확하고 깊이 있게 짚는 해설 스타일',
  travelogue: '걷는 길의 풍경과 감상, 여운을 담은 기행문 형식의 도슨트 스타일',
};

const LENGTH_GUIDES = {
  short: {
    bodyRule: '200~300자 내외 (핵심만 간결하게 3~4문장)',
    walkRule: '80~120자 내외 (짧고 자연스러운 1~2문장)',
  },
  medium: {
    bodyRule: '400~600자 내외 (현장 관람에 적당한 표준 분량, 자연스러운 문단 구성)',
    walkRule: '120~200자 내외 (이동 중 듣기 좋은 2~3문장)',
  },
  long: {
    bodyRule: '700~1,000자 내외 (역사적 맥락과 세부 묘사를 풍부하게 담은 상세 해설)',
    walkRule: '200~300자 내외 (걸으면서 다음 지점의 배경까지 여유 있게 연결하는 멘트)',
  },
};

const TONE_GUIDES = {
  calm: '차분하고 신뢰감 있으며 깊이 있는 전문 도슨트 말투 (~합니다 / ~입니다 체)',
  warm: '따뜻하고 감성적이며 이야기를 들려주듯 부드러운 말투',
  friendly: '현장에서 바로 옆에서 안내하듯 친근하고 대화하는 편안한 말투',
  documentary: '군더더기 없이 담백하고 객관적인 다큐멘터리 내레이션 톤',
  poetic: '계절감과 공간의 여운을 살린 서정적이고 문학적인 톤',
};

async function generateScenarioWithGemini({
  model = 'gemini-3.1-flash-lite',
  courseTitle,
  region,
  theme,
  pointName,
  era = '',
  designation = '',
  summary = '',
  approachCue = '',
  existingTitle = '',
  existingBody = '',
  existingWalkTitle = '',
  existingWalkBody = '',
  persona = 'story',
  lengthMode = 'medium',
  toneMode = 'calm',
  includeWalk = true,
  extraInstruction = '',
}) {
  const lengthSpec = LENGTH_GUIDES[lengthMode] || LENGTH_GUIDES.medium;
  const parsed = await callGeminiJson({
    model,
    temperature: 0.7,
    systemInstruction: [
      '당신은 한국 문화유산 및 현장 도보 코스 오디오 도슨트 시나리오 작가입니다.',
      'TTS로 자연스럽게 읽히도록 구두점과 호흡을 살려 순수 구어체 한국어로 작성하세요.',
      '마크다운 기호(*, #, **, -)나 이모지, 괄호 주석은 쓰지 마세요.',
      '반드시 요청한 JSON 스키마로만 응답하세요.',
    ].join('\n'),
    prompt: [
      `코스: ${courseTitle || ''} (지역: ${region || ''}, 테마: ${theme || ''})`,
      `지점명: ${pointName || ''}`,
      era ? `시대: ${era}` : '',
      designation ? `지정/분류: ${designation}` : '',
      summary ? `개요/특징: ${summary}` : '',
      approachCue ? `도착/관람 포인트: ${approachCue}` : '',
      `페르소나(${persona}): ${PERSONA_GUIDES[persona] || PERSONA_GUIDES.story}`,
      `말투 및 톤: ${TONE_GUIDES[toneMode] || TONE_GUIDES.calm}`,
      existingTitle || existingBody ? `기존 해설 참고:\n- 제목: ${existingTitle}\n- 본문: ${existingBody}` : '',
      includeWalk && (existingWalkTitle || existingWalkBody)
        ? `기존 이동 멘트 참고:\n- 제목: ${existingWalkTitle}\n- 본문: ${existingWalkBody}`
        : '',
      `요구사항:\n1) title: 해설 소제목 (15~30자)\n2) body: 현장 해설 (${lengthSpec.bodyRule})${
        includeWalk ? `\n3) walkTitle: 이동 멘트 제목 (12~25자)\n4) walkBody: 이동 멘트 (${lengthSpec.walkRule})` : ''
      }`,
      extraInstruction ? `추가 지시사항: ${extraInstruction}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        body: { type: 'STRING' },
        ...(includeWalk ? { walkTitle: { type: 'STRING' }, walkBody: { type: 'STRING' } } : {}),
      },
      required: includeWalk ? ['title', 'body', 'walkTitle', 'walkBody'] : ['title', 'body'],
    },
  });

  return {
    title: String(parsed.title || '').trim(),
    body: String(parsed.body || '').trim(),
    walkTitle: includeWalk ? String(parsed.walkTitle || '').trim() : '',
    walkBody: includeWalk ? String(parsed.walkBody || '').trim() : '',
  };
}

// 6. Google Cloud TTS 합성
async function synthesizeMp3({ text, voiceName, speakingRate = 1.0, pitch = 0.0 }) {
  if (!text || !text.trim()) throw new Error('합성할 텍스트가 비어 있습니다.');
  if (!voiceName || !voiceName.trim()) throw new Error('보이스 이름을 지정해 주세요.');

  const [response] = await getTtsClient().synthesizeSpeech({
    input: { text: text.trim() },
    voice: { languageCode: 'ko-KR', name: voiceName.trim() },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: Number(speakingRate) || 1.0,
      pitch: Number(pitch) || 0.0,
    },
  });

  if (!response?.audioContent) {
    throw new Error('Google Cloud TTS에서 오디오 데이터를 받지 못했습니다.');
  }
  return Buffer.from(response.audioContent);
}

// 7. Supabase 코스 조회·저장·삭제 공통 함수
function mapDbCourseBundle(dbCourse, dbSpots = []) {
  const mappedStops = dbSpots.map((s, idx) => ({
    id: s.id,
    order: s.order_num,
    name: s.name,
    hanja: s.hanja || '',
    designation: s.designation || '',
    era: s.era || '',
    coords: { latitude: Number(s.lat) || DEFAULT_LAT, longitude: Number(s.lng) || DEFAULT_LNG },
    triggerRadiusMeters: Number(s.trigger_radius_meters) || 30,
    walkMinutesFromPrev: Number(s.walk_minutes_from_prev) || 5,
    summary: s.summary || '',
    approachCue: s.approach_cue || '',
    imageUrl: s.image_url || getDefaultSpotPhoto(idx, s.name),
    imageCaption: s.image_caption || '',
    aliases: s.aliases || [],
    scripts: s.scripts_json || {},
    walkingInterlude: s.walking_interlude_json ?? null,
    checklist: s.checklist_json || [],
    faqs: s.faqs_json || [],
    dbAudioUrls: s.audio_urls_json || {},
    audioUrls: s.audio_urls_json || {},
    nextId: s.next_id ?? null,
  }));

  return {
    course: {
      id: dbCourse.id,
      title: dbCourse.title,
      subtitle: dbCourse.subtitle || '',
      region: dbCourse.region || '부산',
      regionCategory: dbCourse.region_category || 'busan',
      theme: dbCourse.theme || '도보 문화유산',
      difficulty: dbCourse.difficulty || '보통',
      coverImageUrl: dbCourse.cover_image_url || DEFAULT_COURSE_COVER_DATA_URL,
      totalWalkMinutes: Number(dbCourse.total_walk_minutes) || 60,
      referenceBook: dbCourse.reference_book || '',
      trailheadName: dbCourse.trailhead_name || dbCourse.title,
      trailheadCoords: {
        latitude: Number(dbCourse.trailhead_lat) || DEFAULT_LAT,
        longitude: Number(dbCourse.trailhead_lng) || DEFAULT_LNG,
      },
    },
    intro: dbCourse.intro_json || { id: `${dbCourse.id}-intro`, name: `${dbCourse.title} 인트로`, scripts: {} },
    stops: mappedStops,
  };
}

async function fetchAllCourseBundlesFromDb(courseId = null) {
  let courseQuery = supabase.from('courses').select('*');
  let spotQuery = supabase.from('heritage_spots').select('*').order('order_num', { ascending: true });

  if (courseId) {
    courseQuery = courseQuery.eq('id', courseId);
    spotQuery = spotQuery.eq('course_id', courseId);
  }

  const [{ data: dbCourses, error: cErr }, { data: dbSpots, error: sErr }] = await Promise.all([
    withTimeout(courseQuery, 8000, 'Supabase 코스 목록 조회'),
    withTimeout(spotQuery, 8000, 'Supabase 스팟 목록 조회'),
  ]);

  if (cErr) throw new Error(`courses 조회 실패: ${cErr.message}`);
  if (sErr) throw new Error(`heritage_spots 조회 실패: ${sErr.message}`);

  const spotsByCourse = new Map();
  for (const s of dbSpots || []) {
    const arr = spotsByCourse.get(s.course_id) || [];
    arr.push(s);
    spotsByCourse.set(s.course_id, arr);
  }

  return (dbCourses || []).map((c) => mapDbCourseBundle(c, spotsByCourse.get(c.id) || []));
}

async function persistCourseBundleToDb(bundle) {
  const { course, intro, stops = [] } = bundle;
  const firstLat = Number(stops[0]?.coords?.latitude ?? stops[0]?.lat);
  const firstLng = Number(stops[0]?.coords?.longitude ?? stops[0]?.lng);
  const baseLat = Number(course.trailheadCoords?.latitude ?? (Number.isFinite(firstLat) ? firstLat : DEFAULT_LAT)) || DEFAULT_LAT;
  const baseLng = Number(course.trailheadCoords?.longitude ?? (Number.isFinite(firstLng) ? firstLng : DEFAULT_LNG)) || DEFAULT_LNG;

  const { error: cErr } = await supabase.from('courses').upsert({
    id: course.id,
    title: course.title,
    subtitle: course.subtitle || '',
    region: course.region || '부산',
    region_category: course.regionCategory || 'busan',
    theme: course.theme || '도보 문화유산',
    difficulty: course.difficulty || '보통',
    cover_image_url: course.coverImageUrl || DEFAULT_COURSE_COVER_DATA_URL,
    total_walk_minutes: Number(course.totalWalkMinutes) || 60,
    reference_book: course.referenceBook || '',
    trailhead_name: course.trailheadName || course.title,
    trailhead_lat: baseLat,
    trailhead_lng: baseLng,
    intro_json: intro,
    is_published: true,
  });
  if (cErr) throw new Error(`courses 업서트 실패: ${cErr.message}`);

  const { data: existingSpots, error: qErr } = await supabase
    .from('heritage_spots')
    .select('id, scripts_json, walking_interlude_json, audio_urls_json')
    .eq('course_id', course.id);
  if (qErr) throw new Error(`heritage_spots 조회 실패: ${qErr.message}`);

  const existingMap = new Map((existingSpots || []).map((r) => [r.id, r]));
  const coordDrafts = stops.map((s, idx) => ({
    lat: Number(s.coords?.latitude ?? s.lat ?? baseLat + idx * 0.0014),
    lng: Number(s.coords?.longitude ?? s.lng ?? baseLng + idx * 0.0016),
  }));
  ensureDistinctCoords(coordDrafts, baseLat, baseLng);

  const spotPayloads = stops.map((s, idx) => {
    const prev = existingMap.get(s.id);
    const spotName = s.name || `스팟 ${idx + 1}`;
    return {
      id: s.id,
      course_id: course.id,
      order_num: Number(s.order) || idx + 1,
      name: spotName,
      hanja: s.hanja || '',
      designation: s.designation || '',
      era: s.era || '',
      lat: coordDrafts[idx].lat,
      lng: coordDrafts[idx].lng,
      trigger_radius_meters: Number(s.triggerRadiusMeters) || 30,
      walk_minutes_from_prev: Number(s.walkMinutesFromPrev) || 5,
      summary: s.summary || '',
      approach_cue: s.approachCue || '',
      image_url: s.imageUrl || getDefaultSpotPhoto(idx, spotName),
      image_caption: s.imageCaption || '',
      aliases: Array.isArray(s.aliases) ? s.aliases : [],
      scripts_json: s.scripts !== undefined ? s.scripts : (prev?.scripts_json || {}),
      walking_interlude_json:
        s.walkingInterlude !== undefined ? s.walkingInterlude : (prev?.walking_interlude_json ?? null),
      checklist_json: Array.isArray(s.checklist) ? s.checklist : [],
      faqs_json: Array.isArray(s.faqs) ? s.faqs : [],
      audio_urls_json: prev?.audio_urls_json ?? s.audioUrls ?? {},
      next_id: s.nextId ?? null,
    };
  });

  const activeIds = new Set(spotPayloads.map((p) => p.id));
  const removedIds = [...existingMap.keys()].filter((id) => !activeIds.has(id));
  if (removedIds.length > 0) {
    const { error: delErr } = await supabase.from('heritage_spots').delete().in('id', removedIds);
    if (delErr) throw new Error(`삭제된 스팟 정리 실패: ${delErr.message}`);
  }

  if (spotPayloads.length > 0) {
    const { error: sErr } = await supabase.from('heritage_spots').upsert(spotPayloads);
    if (sErr) throw new Error(`heritage_spots 업서트 실패: ${sErr.message}`);
  }

  return existingMap;
}

async function deleteCourseFromDb(courseId) {
  const { error: spErr } = await supabase.from('heritage_spots').delete().eq('course_id', courseId);
  if (spErr) throw new Error(`heritage_spots 삭제 실패: ${spErr.message}`);

  const { error: cErr } = await supabase.from('courses').delete().eq('id', courseId);
  if (cErr) throw new Error(`courses 삭제 실패: ${cErr.message}`);
}

// 8. HTTP 유틸리티
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error(`요청 본문이 허용 한도(${MAX_BODY_BYTES} bytes)를 초과했습니다.`));
        return;
      }
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(new Error(`JSON 파싱 오류: ${err.message}`));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function withTimeout(promise, ms, label = '요청') {
  let timer = null;
  const wrapped = Promise.resolve(promise).finally(() => {
    if (timer) clearTimeout(timer);
  });
  return Promise.race([
    wrapped,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} 시간 초과 (${ms}ms)`)), ms);
    }),
  ]);
}

// 9. 프론트엔드 HTML & JS
const HTML_UI = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>도슨트 코스 빌더 & TTS 스튜디오</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Malgun Gothic", sans-serif;
      max-width: 1180px;
      margin: 24px auto;
      padding: 0 16px 56px;
      color: #0f172a;
      background: #f8fafc;
    }
    h1 { font-size: 1.45rem; margin: 0 0 14px; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 16px; }
    .tab-btn {
      background: #e2e8f0; color: #334155; border: none; padding: 10px 18px;
      border-radius: 10px 10px 0 0; font-weight: 700; font-size: 0.94rem; cursor: pointer;
    }
    .tab-btn.active { background: #2563eb; color: #ffffff; }
    .card {
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;
      padding: 16px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }
    .concept-box {
      background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px;
      padding: 14px; margin-bottom: 16px;
    }
    .section-title { font-size: 0.88rem; font-weight: 800; color: #334155; margin-bottom: 12px; }
    .section-head-row {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 8px; margin-top: 14px; margin-bottom: 10px;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 12px; }
    .photo-row { display: flex; gap: 8px; align-items: center; margin-top: 8px; flex-wrap: wrap; }
    .photo-row input[type="text"] { flex: 1; min-width: 200px; }
    .thumb {
      width: 140px; height: 88px; object-fit: cover; border-radius: 8px;
      border: 1px solid #cbd5e1; background: #e2e8f0; margin-top: 8px; display: block;
    }
    .photo-picker-wrap {
      margin-top: 10px; padding: 10px; border-radius: 10px;
      border: 1px solid #cbd5e1; background: #f8fafc;
    }
    .photo-picker-header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 8px; font-size: 0.8rem; font-weight: 700; color: #334155;
    }
    .photo-picker-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 8px;
    }
    .photo-candidate {
      border: 2px solid #cbd5e1; border-radius: 8px; background: #ffffff;
      padding: 4px; cursor: pointer; text-align: left;
    }
    .photo-candidate:hover { border-color: #2563eb; }
    .photo-candidate.selected { border-color: #059669; background: #ecfdf5; }
    .photo-candidate img { width: 100%; height: 76px; object-fit: cover; border-radius: 6px; display: block; }
    .photo-candidate-cap {
      margin-top: 4px; font-size: 0.72rem; color: #475569;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    label { display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 5px; }
    select, input[type="number"], input[type="text"], textarea {
      width: 100%; padding: 9px 10px; border: 1px solid #cbd5e1; border-radius: 8px;
      font-size: 0.9rem; background: #ffffff; color: #0f172a; font-family: inherit;
    }
    textarea { resize: vertical; line-height: 1.5; }
    .voice-row { display: flex; gap: 8px; align-items: center; }
    .voice-row select { flex: 1; min-width: 0; }
    .toolbar {
      display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
      margin-top: 14px; padding-top: 12px; border-top: 1px solid #f1f5f9;
    }
    button {
      background: #2563eb; color: #ffffff; border: none; padding: 9px 14px;
      border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 0.88rem; white-space: nowrap;
    }
    button:hover { background: #1d4ed8; }
    button.secondary { background: #475569; }
    button.secondary:hover { background: #334155; }
    button.emerald { background: #059669; }
    button.emerald:hover { background: #047857; }
    button.danger { background: #dc2626; }
    button.danger:hover { background: #b91c1c; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .badge { font-size: 0.78rem; padding: 4px 10px; border-radius: 999px; background: #e2e8f0; color: #334155; font-weight: 600; }
    .badge.done { background: #dcfce7; color: #166534; }
    .badge.dirty { background: #fef3c7; color: #92400e; }
    .spot-item { border-top: 1px solid #e2e8f0; padding: 16px 0; }
    .spot-item:first-child { border-top: none; padding-top: 0; }
    .spot-item:last-child { padding-bottom: 0; }
    .spot-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .walk-box { margin-top: 10px; padding: 10px; border-radius: 8px; background: #f8fafc; border: 1px dashed #cbd5e1; }
    .meta { font-size: 0.78rem; color: #64748b; }
    .error-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 12px; border-radius: 8px; font-size: 0.88rem; white-space: pre-wrap; }
    .hidden { display: none; }
    #log {
      background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 8px;
      font-family: Consolas, Monaco, monospace; font-size: 0.82rem; max-height: 220px;
      overflow-y: auto; white-space: pre-wrap; line-height: 1.45;
    }
    audio { height: 34px; margin-top: 10px; width: 100%; }
  </style>
</head>
<body>
  <h1>🎙️ 도슨트 코스 빌더 & TTS 스튜디오</h1>

  <div class="tabs">
    <button id="tabCreateBtn" class="tab-btn active" type="button">1. 코스 생성</button>
    <button id="tabManageBtn" class="tab-btn" type="button">2. 코스 수정/삭제 (좌표·실사 사진)</button>
    <button id="tabTtsBtn" class="tab-btn" type="button">3. 시나리오 및 TTS 생성</button>
  </div>

  <!-- 탭 1: 코스 생성 (단일 화면, 하위 단계 없음) -->
  <div id="courseCreateView">
    <div class="card">
      <div class="concept-box">
        <div class="section-title" style="color:#166534;margin-bottom:8px;">✨ 컨셉으로 코스 초안 자동 생성</div>
        <label for="conceptInput">원하는 코스 컨셉 설명</label>
        <textarea id="conceptInput" rows="2" placeholder="예: 부산 동래읍성 북문에서 시작해 성곽길과 장영실 과학동산, 인생문을 걷는 도보 코스"></textarea>
        <div class="grid" style="margin-top:10px;">
          <div>
            <label for="conceptSpotCountInput">추천 스팟 수 (2~10)</label>
            <input id="conceptSpotCountInput" type="number" min="2" max="10" value="4" />
          </div>
          <div>
            <label for="conceptModelSelect">AI 모델 (무료 티어)</label>
            <select id="conceptModelSelect">
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (무료 · 고쿼터)</option>
              <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (무료)</option>
              <option value="gemini-3.6-flash">gemini-3.6-flash (무료 · 고품질)</option>
            </select>
          </div>
          <div style="display:flex;align-items:flex-end;">
            <button id="generateConceptOutlineBtn" class="emerald" type="button" style="width:100%;">✨ 컨셉으로 코스 초안 생성</button>
          </div>
        </div>
      </div>

      <div class="section-title">코스 기본 정보</div>
      <div class="grid-2">
        <div>
          <label for="createTitleInput">코스명 (필수)</label>
          <input id="createTitleInput" type="text" placeholder="예: 동래읍성 성곽길 도보 코스" />
        </div>
        <div>
          <label for="createIdInput">코스 ID</label>
          <input id="createIdInput" type="text" placeholder="비워두면 코스명 기준으로 자동 생성됩니다" />
        </div>
        <div>
          <label for="createSubtitleInput">부제</label>
          <input id="createSubtitleInput" type="text" placeholder="예: 천년 성곽의 흔적을 따라 걷는 길" />
        </div>
        <div>
          <label for="createRegionInput">지역</label>
          <input id="createRegionInput" type="text" value="부산 동래구" />
        </div>
        <div>
          <label for="createThemeInput">테마</label>
          <input id="createThemeInput" type="text" value="역사·문화유산 도보" />
        </div>
        <div>
          <label for="createWalkMinutesInput">예상 소요 시간 (분)</label>
          <input id="createWalkMinutesInput" type="number" min="5" max="600" value="60" />
        </div>
      </div>

      <div style="margin-top:14px;">
        <label for="createCoverImageInput">코스 대표 사진</label>
        <div class="photo-row">
          <input id="createCoverImageInput" type="text" placeholder="대표 사진 URL을 입력하거나 실사 검색을 누르세요." />
          <input id="createCoverFileInput" type="file" accept="image/*" style="display:none;" />
          <button id="createSearchCoverBtn" class="emerald" type="button">🌐 실사 검색</button>
          <button id="createUploadCoverBtn" class="secondary" type="button">📷 사진 업로드</button>
          <button id="createResetCoverBtn" class="secondary" type="button">기본 사진 복원</button>
        </div>
        <img id="createCoverPreview" class="thumb" alt="코스 대표 사진 미리보기" />
        <div id="createCoverPickerWrap" class="photo-picker-wrap hidden"></div>
      </div>

      <div class="section-head-row">
        <span class="section-title" style="margin-bottom:0;">초기 스팟 목록 (상세 좌표·실사 사진 미세조정은 [2. 코스 수정/삭제]에서 가능)</span>
        <button id="createAddSpotBtn" class="emerald" type="button">+ 스팟 추가</button>
      </div>
      <div id="createSpotsList"></div>

      <div class="toolbar">
        <button id="resetCreateBtn" class="secondary" type="button">초기화</button>
        <button id="saveNewCourseBtn" type="button">DB에 코스 저장</button>
        <button id="goManageFromCreateBtn" class="emerald" type="button">2. 스팟 좌표·실사 사진 수정으로 →</button>
        <button id="goTtsFromCreateBtn" class="secondary" type="button">3. 시나리오 및 TTS 생성으로 →</button>
      </div>
    </div>
  </div>

  <!-- 탭 2: 코스 수정/삭제 (코스 기본정보 + 스팟 좌표·실사 사진 설정) -->
  <div id="courseManageView" class="hidden">
    <div class="card">
      <div class="section-title">코스 선택 및 기본정보 · 스팟 좌표 · 실사 사진 수정</div>
      <div class="grid-2">
        <div>
          <label for="manageCourseSelect">코스 선택</label>
          <select id="manageCourseSelect"><option value="">코스를 불러오는 중...</option></select>
        </div>
        <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
          <button id="reloadManageBtn" class="secondary" type="button">목록 새로고침</button>
          <button id="saveEditedCourseBtn" class="emerald" type="button">수정 내용 DB 저장</button>
          <button id="goTtsFromManageBtn" class="secondary" type="button">3. 시나리오·TTS로 →</button>
          <button id="deleteCourseDbBtn" class="danger" type="button">코스 DB 삭제</button>
        </div>
      </div>

      <div id="manageEditorFields" class="hidden" style="margin-top:16px;">
        <div class="grid-2">
          <div>
            <label for="editCourseTitleInput">코스명</label>
            <input id="editCourseTitleInput" type="text" />
          </div>
          <div>
            <label for="editCourseSubtitleInput">부제</label>
            <input id="editCourseSubtitleInput" type="text" />
          </div>
          <div>
            <label for="editCourseRegionInput">지역</label>
            <input id="editCourseRegionInput" type="text" />
          </div>
          <div>
            <label for="editCourseThemeInput">테마</label>
            <input id="editCourseThemeInput" type="text" />
          </div>
          <div>
            <label for="editCourseWalkMinInput">예상 소요 시간 (분)</label>
            <input id="editCourseWalkMinInput" type="number" min="5" max="600" />
          </div>
          <div>
            <label for="editCourseCoverInput">코스 대표 사진 URL</label>
            <div class="photo-row" style="margin-top:0;">
              <input id="editCourseCoverInput" type="text" />
              <button id="editSearchCoverBtn" class="emerald" type="button">🌐 실사 검색</button>
            </div>
          </div>
        </div>
        <img id="editCourseCoverPreview" class="thumb" alt="수정 코스 대표 사진" />
        <div id="editCourseCoverPickerWrap" class="photo-picker-wrap hidden"></div>

        <div class="section-head-row">
          <span class="section-title" style="margin-bottom:0;">스팟 좌표 및 실사 사진 설정</span>
          <button id="manageAddSpotBtn" class="emerald" type="button">+ 스팟 추가</button>
        </div>
        <div id="manageSpotsList"></div>
        <div class="toolbar">
          <button id="saveEditedCourseBtnBottom" class="emerald" type="button">수정 내용 DB 저장</button>
        </div>
      </div>
    </div>
  </div>

  <!-- 탭 3: 시나리오 설정/수정/일괄생성/DB저장 + TTS 설정 및 생성 -->
  <div id="ttsStudioView" class="hidden">
    <div class="card">
      <div class="section-title">1) 시나리오·TTS 공통 선택 및 음성 설정</div>
      <div class="grid">
        <div>
          <label for="courseSelect">코스 선택</label>
          <select id="courseSelect"><option value="">코스를 불러오는 중...</option></select>
        </div>
        <div>
          <label for="personaSelect">페르소나</label>
          <select id="personaSelect">
            <option value="story">story (스토리텔링)</option>
            <option value="kids">kids (어린이)</option>
            <option value="architecture">architecture (건축/해설)</option>
            <option value="travelogue">travelogue (기행문)</option>
          </select>
        </div>
        <div>
          <label for="voiceSelect">무료 한도 한국어 보이스</label>
          <div class="voice-row">
            <select id="voiceSelect"><option value="ko-KR-Neural2-B">ko-KR-Neural2-B</option></select>
            <button id="previewVoiceBtn" class="secondary" type="button">▶ 미리듣기</button>
          </div>
        </div>
        <div>
          <label for="rateInput">말하기 속도 (0.7 ~ 1.3)</label>
          <input id="rateInput" type="number" step="0.05" min="0.7" max="1.3" value="1.0" />
        </div>
      </div>
      <div id="voicePlayerBox"></div>

      <div class="section-title" style="margin-top:16px;">2) AI 시나리오 생성 옵션</div>
      <div class="grid">
        <div>
          <label for="scenarioModelSelect">Gemini 모델 (무료 티어)</label>
          <select id="scenarioModelSelect">
            <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (무료 · 고쿼터)</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (무료)</option>
            <option value="gemini-3.6-flash">gemini-3.6-flash (무료 · 고품질)</option>
          </select>
        </div>
        <div>
          <label for="scenarioLengthSelect">해설 길이</label>
          <select id="scenarioLengthSelect">
            <option value="short">짧게 (200~300자 · 핵심 요약)</option>
            <option value="medium" selected>보통 (400~600자 · 표준 도슨트)</option>
            <option value="long">길게 (700~1,000자 · 상세 해설)</option>
          </select>
        </div>
        <div>
          <label for="scenarioToneSelect">말투 / 톤</label>
          <select id="scenarioToneSelect">
            <option value="calm" selected>차분하고 깊이 있는 도슨트 톤</option>
            <option value="warm">따뜻하고 감성적인 이야기꾼 톤</option>
            <option value="friendly">친근하고 대화하듯 편안한 톤</option>
            <option value="documentary">담백하고 객관적인 다큐멘터리 톤</option>
            <option value="poetic">여운과 풍경을 살린 서정적 톤</option>
          </select>
        </div>
        <div>
          <label for="scenarioExtraPromptInput">추가 지시사항 (선택)</label>
          <input id="scenarioExtraPromptInput" type="text" placeholder="예: 현장에서 보이는 풍경과 역사적 배경을 함께 풀어주세요." />
        </div>
      </div>

      <div class="toolbar">
        <span id="scenarioDirtyBadge" class="badge">DB 동기화됨</span>
        <button id="saveScenarioDbTopBtn" class="emerald" type="button">💾 시나리오 DB 저장</button>
        <button id="batchGenerateTopBtn" class="emerald" type="button">⚡ 시나리오 일괄생성</button>
        <button id="reloadCoursesBtn" class="secondary" type="button">코스 새로고침</button>
        <button id="fetchVoicesBtn" class="secondary" type="button">GCP ko-KR 무료 보이스 동기화</button>
      </div>

      <div class="toolbar">
        <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;">
          <input type="checkbox" id="overwriteCheck" /> 기존 업로드 음성 덮어쓰기
        </label>
        <span id="charSummary" class="badge">총 0자</span>
        <button id="selectAllBtn" class="secondary" type="button">전체 선택/해제</button>
        <button id="uploadBtn" type="button">선택 항목 TTS 생성 및 Supabase 업로드</button>
      </div>
    </div>

    <div class="card">
      <div class="section-head-row" style="margin-top:0;">
        <span class="section-title" style="margin-bottom:0;">지점별 시나리오 수정 및 TTS 대상 목록</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="batchGenerateBottomBtn" class="emerald" type="button">⚡ 시나리오 일괄생성</button>
          <button id="saveScenarioDbBottomBtn" class="emerald" type="button">💾 시나리오 DB 저장</button>
        </div>
      </div>
      <div id="spotsContainer">코스를 불러오는 중...</div>
    </div>
  </div>

  <div class="card">
    <label for="log">실행 로그</label>
    <div id="log">초기화 중...</div>
  </div>

  <script src="/app.js"></script>
</body>
</html>`;

const CLIENT_JS = `
let allVoices = [];
let coursesData = [];
let activeCourseBundle = null;
let editingBundle = null;
let scenarioDirty = false;

const DEFAULT_COURSE_COVER = ${JSON.stringify(DEFAULT_COURSE_COVER_DATA_URL)};
const SPOT_PALETTE = [
  { bg1: '#1d4ed8', bg2: '#312e81', tag: 'SPOT' },
  { bg1: '#047857', bg2: '#064e3b', tag: 'HERITAGE' },
  { bg1: '#b45309', bg2: '#78350f', tag: 'LANDMARK' },
  { bg1: '#6d28d9', bg2: '#4c1d95', tag: 'TRAIL' },
];

function fnv1aHashHex(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function slugifyCourseId(title) {
  const raw = String(title || '').trim();
  const ascii = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return ascii || ('course-' + fnv1aHashHex(raw || String(Date.now())));
}

function makeDefaultSpotPhoto(index, label) {
  const pal = SPOT_PALETTE[index % SPOT_PALETTE.length];
  const safeLabel = String(label || ('SPOT ' + (index + 1))).replace(/[<>&"]/g, '').slice(0, 26);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">' +
    '<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="' + pal.bg1 + '"/><stop offset="100%" stop-color="' + pal.bg2 + '"/></linearGradient></defs>' +
    '<rect width="640" height="400" fill="url(#s)"/>' +
    '<text x="44" y="100" fill="#fde68a" font-size="18" font-weight="bold" font-family="sans-serif">' + pal.tag + ' #' + (index + 1) + '</text>' +
    '<text x="44" y="195" fill="#ffffff" font-size="30" font-weight="bold" font-family="sans-serif">' + safeLabel + '</text>' +
    '</svg>';
  const bytes = new TextEncoder().encode(svg);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return 'data:image/svg+xml;base64,' + btoa(bin);
}

function ensureDistinctSpotCoords(spots, baseLat = 35.1796, baseLng = 129.0756) {
  const seen = new Set();
  spots.forEach((sp, idx) => {
    let lat = Number(sp.lat);
    let lng = Number(sp.lng);
    if (!Number.isFinite(lat) || lat === 0) lat = baseLat + idx * 0.0014;
    if (!Number.isFinite(lng) || lng === 0) lng = baseLng + idx * 0.0016;
    let key = lat.toFixed(5) + ',' + lng.toFixed(5);
    let bump = 1;
    while (seen.has(key)) {
      lat += 0.0011 * bump;
      lng += 0.0013 * bump;
      key = lat.toFixed(5) + ',' + lng.toFixed(5);
      bump += 1;
    }
    seen.add(key);
    sp.lat = Number(lat.toFixed(6));
    sp.lng = Number(lng.toFixed(6));
  });
}

function makeEmptySpot(id, index, lat, lng, imageUrl = '') {
  return {
    id,
    name: '',
    era: '',
    designation: '',
    summary: '',
    approachCue: '',
    imageUrl: imageUrl || makeDefaultSpotPhoto(index, 'SPOT ' + (index + 1)),
    photoCandidates: [],
    lat,
    lng,
    scripts: {
      story: { title: '', body: '' },
      kids: { title: '', body: '' },
      architecture: { title: '', body: '' },
      travelogue: { title: '', body: '' },
    },
    walkingInterlude: { title: '', body: '' },
  };
}

function createFreshCreateState() {
  return {
    id: '',
    title: '',
    subtitle: '',
    region: '부산 동래구',
    theme: '역사·문화유산 도보',
    totalWalkMinutes: 60,
    trailheadLat: 35.2112,
    trailheadLng: 129.0834,
    coverImageUrl: DEFAULT_COURSE_COVER,
    coverCandidates: [],
    spots: [makeEmptySpot('spot-1', 0, 35.2112, 129.0834)],
  };
}

let createState = createFreshCreateState();

const logEl = document.getElementById('log');
const tabCreateBtn = document.getElementById('tabCreateBtn');
const tabManageBtn = document.getElementById('tabManageBtn');
const tabTtsBtn = document.getElementById('tabTtsBtn');
const courseCreateView = document.getElementById('courseCreateView');
const courseManageView = document.getElementById('courseManageView');
const ttsStudioView = document.getElementById('ttsStudioView');

// 탭 1 DOM
const conceptInput = document.getElementById('conceptInput');
const conceptSpotCountInput = document.getElementById('conceptSpotCountInput');
const conceptModelSelect = document.getElementById('conceptModelSelect');
const generateConceptOutlineBtn = document.getElementById('generateConceptOutlineBtn');
const createTitleInput = document.getElementById('createTitleInput');
const createIdInput = document.getElementById('createIdInput');
const createSubtitleInput = document.getElementById('createSubtitleInput');
const createRegionInput = document.getElementById('createRegionInput');
const createThemeInput = document.getElementById('createThemeInput');
const createWalkMinutesInput = document.getElementById('createWalkMinutesInput');
const createCoverImageInput = document.getElementById('createCoverImageInput');
const createCoverFileInput = document.getElementById('createCoverFileInput');
const createSearchCoverBtn = document.getElementById('createSearchCoverBtn');
const createUploadCoverBtn = document.getElementById('createUploadCoverBtn');
const createResetCoverBtn = document.getElementById('createResetCoverBtn');
const createCoverPreview = document.getElementById('createCoverPreview');
const createCoverPickerWrap = document.getElementById('createCoverPickerWrap');
const createSpotsList = document.getElementById('createSpotsList');

// 탭 2 DOM
const manageCourseSelect = document.getElementById('manageCourseSelect');
const manageEditorFields = document.getElementById('manageEditorFields');
const editCourseTitleInput = document.getElementById('editCourseTitleInput');
const editCourseSubtitleInput = document.getElementById('editCourseSubtitleInput');
const editCourseRegionInput = document.getElementById('editCourseRegionInput');
const editCourseThemeInput = document.getElementById('editCourseThemeInput');
const editCourseWalkMinInput = document.getElementById('editCourseWalkMinInput');
const editCourseCoverInput = document.getElementById('editCourseCoverInput');
const editSearchCoverBtn = document.getElementById('editSearchCoverBtn');
const editCourseCoverPreview = document.getElementById('editCourseCoverPreview');
const editCourseCoverPickerWrap = document.getElementById('editCourseCoverPickerWrap');
const manageSpotsList = document.getElementById('manageSpotsList');

// 탭 3 DOM
const courseSelect = document.getElementById('courseSelect');
const personaSelect = document.getElementById('personaSelect');
const voiceSelect = document.getElementById('voiceSelect');
const previewVoiceBtn = document.getElementById('previewVoiceBtn');
const voicePlayerBox = document.getElementById('voicePlayerBox');
const rateInput = document.getElementById('rateInput');
const scenarioModelSelect = document.getElementById('scenarioModelSelect');
const scenarioLengthSelect = document.getElementById('scenarioLengthSelect');
const scenarioToneSelect = document.getElementById('scenarioToneSelect');
const scenarioExtraPromptInput = document.getElementById('scenarioExtraPromptInput');
const scenarioDirtyBadge = document.getElementById('scenarioDirtyBadge');
const saveScenarioDbTopBtn = document.getElementById('saveScenarioDbTopBtn');
const saveScenarioDbBottomBtn = document.getElementById('saveScenarioDbBottomBtn');
const batchGenerateTopBtn = document.getElementById('batchGenerateTopBtn');
const batchGenerateBottomBtn = document.getElementById('batchGenerateBottomBtn');
const overwriteCheck = document.getElementById('overwriteCheck');
const spotsContainer = document.getElementById('spotsContainer');
const charSummary = document.getElementById('charSummary');
const uploadBtn = document.getElementById('uploadBtn');

function appendLog(msg) {
  logEl.textContent += '\\n' + msg;
  logEl.scrollTop = logEl.scrollHeight;
}

window.addEventListener('error', (e) => {
  appendLog('! 화면 스크립트 오류: ' + e.message);
});

async function postJson(url, payload) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('요청 실패 (' + res.status + ')'));
  return data;
}

function setScenarioDirty(dirty) {
  scenarioDirty = Boolean(dirty);
  scenarioDirtyBadge.className = 'badge' + (scenarioDirty ? ' dirty' : '');
  scenarioDirtyBadge.textContent = scenarioDirty ? '수정됨 (DB 저장 필요)' : 'DB 동기화됨';
}

function updatePreviewImage(imgEl, url, fallbackUrl) {
  const trimmed = String(url || '').trim() || String(fallbackUrl || '').trim();
  if (!trimmed) {
    imgEl.classList.add('hidden');
    imgEl.removeAttribute('src');
    return;
  }
  imgEl.src = trimmed;
  imgEl.classList.remove('hidden');
}

function renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    containerEl.classList.add('hidden');
    containerEl.innerHTML = '';
    return;
  }
  containerEl.classList.remove('hidden');
  containerEl.innerHTML = '';

  const head = document.createElement('div');
  head.className = 'photo-picker-header';
  const titleEl = document.createElement('span');
  titleEl.textContent = '검색된 사진 ' + candidates.length + '장 중 선택하세요:';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'secondary';
  closeBtn.style.cssText = 'padding:4px 8px;font-size:0.74rem;';
  closeBtn.textContent = '닫기';
  closeBtn.addEventListener('click', () => containerEl.classList.add('hidden'));
  head.append(titleEl, closeBtn);
  containerEl.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'photo-picker-grid';
  candidates.forEach((cand, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'photo-candidate' + (selectedUrl && cand.url === selectedUrl ? ' selected' : '');

    const img = document.createElement('img');
    img.src = cand.thumbUrl || cand.url;
    img.alt = cand.title || ('후보 ' + (idx + 1));
    img.onerror = () => {
      if (cand.url && img.src !== cand.url) img.src = cand.url;
    };

    const cap = document.createElement('div');
    cap.className = 'photo-candidate-cap';
    cap.title = cand.title || cand.url;
    cap.textContent = (idx + 1) + '. ' + (cand.title || '사진 후보');

    card.append(img, cap);
    card.addEventListener('click', () => {
      onSelectUrl(cand.url);
      renderCandidatePicker(containerEl, candidates, cand.url, onSelectUrl);
    });
    grid.appendChild(card);
  });
  containerEl.appendChild(grid);
}

async function uploadImageFileToServer(file, folderPrefix) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = await postJson('/api/image/upload', {
          fileName: file.name,
          mimeType: file.type || 'image/jpeg',
          dataUrl: reader.result,
          folderPrefix: folderPrefix || 'images',
        });
        resolve(data.publicUrl);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

function switchMainTab(tab, preferredCourseId = '') {
  tabCreateBtn.classList.toggle('active', tab === 'create');
  tabManageBtn.classList.toggle('active', tab === 'manage');
  tabTtsBtn.classList.toggle('active', tab === 'tts');
  courseCreateView.classList.toggle('hidden', tab !== 'create');
  courseManageView.classList.toggle('hidden', tab !== 'manage');
  ttsStudioView.classList.toggle('hidden', tab !== 'tts');

  const targetId = preferredCourseId || activeCourseBundle?.course?.id || editingBundle?.course?.id || courseSelect.value || '';
  if (tab === 'manage') populateManageSelect(targetId);
  if (tab === 'tts' && targetId && coursesData.some((b) => b.course.id === targetId)) {
    if (courseSelect.value !== targetId) {
      courseSelect.value = targetId;
      selectActiveCourseForTts(targetId);
    } else {
      renderTtsAndScenarios();
    }
  }
}

tabCreateBtn.addEventListener('click', () => switchMainTab('create'));
tabManageBtn.addEventListener('click', () => switchMainTab('manage'));
tabTtsBtn.addEventListener('click', () => switchMainTab('tts'));

// ================= 탭 1: 코스 생성 =================
function syncCreateFromInputs() {
  createState.title = createTitleInput.value.trim();
  const rawId = createIdInput.value.trim();
  createState.id = rawId ? slugifyCourseId(rawId) : slugifyCourseId(createState.title);
  if (rawId && createState.id !== rawId) createIdInput.value = createState.id;
  createState.subtitle = createSubtitleInput.value.trim();
  createState.region = createRegionInput.value.trim() || '부산';
  createState.theme = createThemeInput.value.trim() || '도보 문화유산';
  createState.totalWalkMinutes = Number(createWalkMinutesInput.value) || 60;
  createState.coverImageUrl = createCoverImageInput.value.trim() || DEFAULT_COURSE_COVER;
}

function applyCreateStateToInputs() {
  createTitleInput.value = createState.title || '';
  createIdInput.value = createState.id || '';
  createSubtitleInput.value = createState.subtitle || '';
  createRegionInput.value = createState.region || '부산 동래구';
  createThemeInput.value = createState.theme || '역사·문화유산 도보';
  createWalkMinutesInput.value = String(createState.totalWalkMinutes || 60);
  createCoverImageInput.value = createState.coverImageUrl || DEFAULT_COURSE_COVER;
  updatePreviewImage(createCoverPreview, createState.coverImageUrl || DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  renderCandidatePicker(createCoverPickerWrap, createState.coverCandidates, createState.coverImageUrl, (url) => {
    createState.coverImageUrl = url;
    createCoverImageInput.value = url;
    updatePreviewImage(createCoverPreview, url, DEFAULT_COURSE_COVER);
  });
  renderCreateSpots();
}

function renderCreateSpots() {
  ensureDistinctSpotCoords(createState.spots, createState.trailheadLat || 35.2112, createState.trailheadLng || 129.0834);
  createSpotsList.innerHTML = '';
  createState.spots.forEach((sp, idx) => {
    createSpotsList.appendChild(
      createSpotEditorRow(sp, idx, createState.spots, createState.region, () => {
        createState.spots.splice(idx, 1);
        renderCreateSpots();
      })
    );
  });
}

createCoverImageInput.addEventListener('input', () => {
  createState.coverImageUrl = createCoverImageInput.value.trim();
  updatePreviewImage(createCoverPreview, createState.coverImageUrl, DEFAULT_COURSE_COVER);
});

createSearchCoverBtn.addEventListener('click', async () => {
  syncCreateFromInputs();
  const q = ((createState.region ? createState.region + ' ' : '') + (createState.title || '문화유산')).trim();
  createSearchCoverBtn.disabled = true;
  appendLog('[코스 실사 검색] "' + q + '" 후보 사진 조회 중...');
  try {
    const found = await postJson('/api/photo/search', {
      query: q,
      name: createState.title,
      region: createState.region,
      summary: createState.subtitle,
    });
    createState.coverCandidates = found.candidates || [];
    if (!createState.coverImageUrl || createState.coverImageUrl === DEFAULT_COURSE_COVER) {
      createState.coverImageUrl = found.imageUrl;
      createCoverImageInput.value = found.imageUrl;
      updatePreviewImage(createCoverPreview, found.imageUrl, DEFAULT_COURSE_COVER);
    }
    renderCandidatePicker(createCoverPickerWrap, createState.coverCandidates, createState.coverImageUrl, (url) => {
      createState.coverImageUrl = url;
      createCoverImageInput.value = url;
      updatePreviewImage(createCoverPreview, url, DEFAULT_COURSE_COVER);
    });
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    createSearchCoverBtn.disabled = false;
  }
});

createResetCoverBtn.addEventListener('click', () => {
  createState.coverImageUrl = DEFAULT_COURSE_COVER;
  createState.coverCandidates = [];
  createCoverImageInput.value = DEFAULT_COURSE_COVER;
  updatePreviewImage(createCoverPreview, DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  createCoverPickerWrap.classList.add('hidden');
});

createUploadCoverBtn.addEventListener('click', () => createCoverFileInput.click());
createCoverFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  createUploadCoverBtn.disabled = true;
  try {
    const publicUrl = await uploadImageFileToServer(file, 'course-covers');
    createState.coverImageUrl = publicUrl;
    createCoverImageInput.value = publicUrl;
    updatePreviewImage(createCoverPreview, publicUrl, DEFAULT_COURSE_COVER);
    appendLog('[사진 업로드 완료] 코스 대표 사진 반영됨.');
  } catch (err) {
    appendLog('! 코스 대표 사진 업로드 오류: ' + err.message);
  } finally {
    createUploadCoverBtn.disabled = false;
    e.target.value = '';
  }
});

document.getElementById('createAddSpotBtn').addEventListener('click', () => {
  const nextIdx = createState.spots.length + 1;
  const prev = createState.spots[createState.spots.length - 1];
  const baseLat = Number(prev?.lat) || createState.trailheadLat || 35.2112;
  const baseLng = Number(prev?.lng) || createState.trailheadLng || 129.0834;
  createState.spots.push(
    makeEmptySpot(
      (createState.id || 'course') + '-spot-' + nextIdx + '-' + Date.now().toString().slice(-3),
      nextIdx - 1,
      Number((baseLat + 0.0014).toFixed(6)),
      Number((baseLng + 0.0016).toFixed(6))
    )
  );
  renderCreateSpots();
});

generateConceptOutlineBtn.addEventListener('click', async () => {
  const concept = conceptInput.value.trim();
  if (!concept) return appendLog('! 코스 컨셉을 먼저 입력해 주세요.');
  generateConceptOutlineBtn.disabled = true;
  appendLog('[컨셉 코스 생성] AI가 코스 초안, 좌표, 실사 사진을 생성하는 중...');
  try {
    const data = await postJson('/api/course/outline', {
      concept,
      spotCount: Number(conceptSpotCountInput.value) || 4,
      model: conceptModelSelect.value,
    });
    const outline = data.outline;
    const newId = slugifyCourseId(outline.title);
    const mappedSpots = (outline.spots || []).map((s, idx) => {
      const spot = makeEmptySpot(
        newId + '-spot-' + (idx + 1),
        idx,
        Number(s.lat) || (35.2112 + idx * 0.0014),
        Number(s.lng) || (129.0834 + idx * 0.0016),
        s.imageUrl || makeDefaultSpotPhoto(idx, s.name)
      );
      spot.name = s.name || ('SPOT ' + (idx + 1));
      spot.era = s.era || '';
      spot.summary = s.summary || '';
      spot.approachCue = s.approachCue || '';
      return spot;
    });
    ensureDistinctSpotCoords(mappedSpots, Number(outline.trailheadLat) || 35.2112, Number(outline.trailheadLng) || 129.0834);

    createState = {
      id: newId,
      title: outline.title,
      subtitle: outline.subtitle,
      region: outline.region,
      theme: outline.theme,
      totalWalkMinutes: outline.totalWalkMinutes || 60,
      trailheadLat: mappedSpots[0]?.lat ?? 35.2112,
      trailheadLng: mappedSpots[0]?.lng ?? 129.0834,
      coverImageUrl: outline.coverImageUrl || mappedSpots[0]?.imageUrl || DEFAULT_COURSE_COVER,
      coverCandidates: [],
      spots: mappedSpots,
    };
    applyCreateStateToInputs();
    appendLog('[컨셉 코스 생성 완료] "' + createState.title + '" (스팟 ' + createState.spots.length + '개)');
  } catch (e) {
    appendLog('! 컨셉 코스 생성 오류: ' + e.message);
  } finally {
    generateConceptOutlineBtn.disabled = false;
  }
});

document.getElementById('resetCreateBtn').addEventListener('click', () => {
  createState = createFreshCreateState();
  conceptInput.value = '';
  applyCreateStateToInputs();
});

function buildCourseSavePayload({ id, title, subtitle, region, theme, totalWalkMinutes, coverImageUrl, spots, intro }) {
  ensureDistinctSpotCoords(spots, 35.2112, 129.0834);
  const normalizedStops = spots.map((s, i) => {
    const spotName = (s.name || ('스팟 ' + (i + 1))).trim();
    return {
      ...s,
      id: s.id || (id + '-spot-' + (i + 1)),
      order: i + 1,
      name: spotName,
      era: (s.era || '').trim(),
      designation: (s.designation || '').trim(),
      summary: (s.summary || '').trim(),
      approachCue: (s.approachCue || '').trim(),
      imageUrl: (s.imageUrl || '').trim() || makeDefaultSpotPhoto(i, spotName),
      coords: { latitude: Number(s.lat), longitude: Number(s.lng) },
      triggerRadiusMeters: Number(s.triggerRadiusMeters) || 30,
      walkMinutesFromPrev: Number(s.walkMinutesFromPrev) || (i === 0 ? 0 : 5),
      scripts: s.scripts || { story: { title: '', body: '' } },
      walkingInterlude: s.walkingInterlude ?? null,
    };
  });

  const firstLat = normalizedStops[0]?.coords?.latitude ?? 35.2112;
  const firstLng = normalizedStops[0]?.coords?.longitude ?? 129.0834;

  return {
    course: {
      id,
      title,
      subtitle: (subtitle || '').trim(),
      region: (region || '부산').trim(),
      regionCategory: 'busan',
      theme: (theme || '도보 문화유산').trim(),
      difficulty: '보통',
      coverImageUrl: (coverImageUrl || '').trim() || DEFAULT_COURSE_COVER,
      totalWalkMinutes: Number(totalWalkMinutes) || 60,
      trailheadName: normalizedStops[0]?.name || title,
      trailheadCoords: { latitude: firstLat, longitude: firstLng },
    },
    intro: intro || {
      id: id + '-intro',
      name: title + ' 인트로',
      scripts: { story: { title: title + ' 안내', body: ((subtitle || title).trim()) + ' 도보 해설을 시작합니다.' } },
    },
    stops: normalizedStops,
  };
}

async function saveNewCourse(goNextTab = '') {
  syncCreateFromInputs();
  if (!createState.title) return appendLog('! 코스명을 입력해 주세요.');
  const payload = buildCourseSavePayload(createState);
  appendLog('[DB 코스 저장] "' + payload.course.title + '" 저장 중...');
  try {
    await postJson('/api/courses/save', payload);
    appendLog('[DB 코스 저장 완료] ' + payload.course.title + ' (스팟 ' + payload.stops.length + '개)');
    await loadCourses(payload.course.id);
    if (goNextTab) switchMainTab(goNextTab, payload.course.id);
  } catch (e) {
    appendLog('! 코스 DB 저장 오류: ' + e.message);
  }
}

document.getElementById('saveNewCourseBtn').addEventListener('click', () => saveNewCourse(''));
document.getElementById('goManageFromCreateBtn').addEventListener('click', async () => {
  syncCreateFromInputs();
  if (createState.title && !coursesData.some((b) => b.course.id === createState.id)) {
    await saveNewCourse('manage');
  } else {
    switchMainTab('manage', createState.id);
  }
});
document.getElementById('goTtsFromCreateBtn').addEventListener('click', async () => {
  syncCreateFromInputs();
  if (createState.title && !coursesData.some((b) => b.course.id === createState.id)) {
    await saveNewCourse('tts');
  } else {
    switchMainTab('tts', createState.id);
  }
});

// ================= 공통 스팟 좌표/실사 사진 편집 행 =================
function createSpotEditorRow(sp, idx, spotsArray, regionContext, onRemove) {
  if (!Array.isArray(sp.photoCandidates)) sp.photoCandidates = [];
  const box = document.createElement('div');
  box.className = 'spot-item';

  const top = document.createElement('div');
  top.className = 'spot-header';
  const titleSpan = document.createElement('strong');
  titleSpan.textContent = '스팟 #' + (idx + 1) + ' (' + sp.lat + ', ' + sp.lng + ')';

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'danger';
  delBtn.textContent = '삭제';
  delBtn.disabled = spotsArray.length <= 1;
  delBtn.addEventListener('click', onRemove);
  top.append(titleSpan, delBtn);

  const g = document.createElement('div');
  g.className = 'grid-2';

  const makeTextInp = (placeholder, key) => {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.placeholder = placeholder;
    inp.value = sp[key] || '';
    inp.addEventListener('input', (e) => { sp[key] = e.target.value; });
    return inp;
  };

  const makeCoordInp = (placeholder, key) => {
    const inp = document.createElement('input');
    inp.type = 'number';
    inp.step = '0.000001';
    inp.placeholder = placeholder;
    inp.value = String(sp[key] ?? '');
    inp.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      if (Number.isFinite(val)) sp[key] = val;
      titleSpan.textContent = '스팟 #' + (idx + 1) + ' (' + sp.lat + ', ' + sp.lng + ')';
    });
    return inp;
  };

  g.append(
    makeTextInp('스팟명 (예: 동래읍성 북문)', 'name'),
    makeTextInp('시대 (예: 조선 후기)', 'era'),
    makeTextInp('스팟 핵심 요약/특징', 'summary'),
    makeTextInp('현장 관람 포인트', 'approachCue'),
    makeCoordInp('위도 (lat)', 'lat'),
    makeCoordInp('경도 (lng)', 'lng')
  );

  const photoRow = document.createElement('div');
  photoRow.className = 'photo-row';

  const imgUrlInp = document.createElement('input');
  imgUrlInp.type = 'text';
  imgUrlInp.placeholder = '스팟 사진 URL';
  imgUrlInp.value = sp.imageUrl || '';

  const previewImg = document.createElement('img');
  previewImg.className = 'thumb';
  previewImg.alt = (sp.name || ('스팟 ' + (idx + 1))) + ' 사진';
  updatePreviewImage(previewImg, sp.imageUrl, makeDefaultSpotPhoto(idx, sp.name));

  const pickerWrap = document.createElement('div');
  pickerWrap.className = 'photo-picker-wrap hidden';

  function selectSpotPhotoUrl(chosenUrl) {
    sp.imageUrl = chosenUrl;
    imgUrlInp.value = chosenUrl;
    updatePreviewImage(previewImg, chosenUrl, makeDefaultSpotPhoto(idx, sp.name));
  }

  imgUrlInp.addEventListener('input', (e) => {
    sp.imageUrl = e.target.value.trim();
    updatePreviewImage(previewImg, sp.imageUrl, makeDefaultSpotPhoto(idx, sp.name));
  });

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.className = 'emerald';
  searchBtn.textContent = '🌐 특성 실사 검색';
  searchBtn.addEventListener('click', async () => {
    const spotLabel = (sp.name || ('스팟 ' + (idx + 1))).trim();
    searchBtn.disabled = true;
    appendLog('[특성 실사 검색] "' + spotLabel + '" 후보 사진 조회 중...');
    try {
      const found = await postJson('/api/photo/search', {
        name: spotLabel,
        region: regionContext || '',
        era: sp.era || '',
        summary: sp.summary || '',
        approachCue: sp.approachCue || '',
      });
      sp.photoCandidates = found.candidates || [];
      if (!sp.imageUrl || sp.imageUrl.startsWith('data:image/svg+xml')) selectSpotPhotoUrl(found.imageUrl);
      renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl);
      appendLog('[특성 실사 검색 완료] "' + spotLabel + '" 후보 ' + sp.photoCandidates.length + '장');
    } catch (err) {
      appendLog('! 스팟 사진 조회 오류: ' + err.message);
    } finally {
      searchBtn.disabled = false;
    }
  });

  const fileInp = document.createElement('input');
  fileInp.type = 'file';
  fileInp.accept = 'image/*';
  fileInp.style.display = 'none';

  const upBtn = document.createElement('button');
  upBtn.type = 'button';
  upBtn.className = 'secondary';
  upBtn.textContent = '📷 사진 업로드';
  upBtn.addEventListener('click', () => fileInp.click());

  const restoreBtn = document.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'secondary';
  restoreBtn.textContent = '기본 사진 복원';
  restoreBtn.addEventListener('click', () => {
    selectSpotPhotoUrl(makeDefaultSpotPhoto(idx, sp.name));
    pickerWrap.classList.add('hidden');
  });

  fileInp.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    upBtn.disabled = true;
    try {
      const publicUrl = await uploadImageFileToServer(file, 'spot-photos');
      selectSpotPhotoUrl(publicUrl);
      appendLog('[사진 업로드 완료] 스팟 #' + (idx + 1) + ' 사진 반영됨.');
    } catch (err) {
      appendLog('! 스팟 사진 업로드 오류: ' + err.message);
    } finally {
      upBtn.disabled = false;
      e.target.value = '';
    }
  });

  photoRow.append(imgUrlInp, searchBtn, fileInp, upBtn, restoreBtn);
  box.append(top, g, photoRow, previewImg, pickerWrap);
  if (sp.photoCandidates.length > 0) {
    renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl);
  }
  return box;
}

// ================= 탭 2: 코스 수정/삭제 (좌표·실사 사진 중심) =================
function populateManageSelect(preferredId) {
  manageCourseSelect.innerHTML = '';
  if (!coursesData.length) {
    manageCourseSelect.innerHTML = '<option value="">등록된 코스 없음</option>';
    manageEditorFields.classList.add('hidden');
    return;
  }
  for (const b of coursesData) {
    const opt = document.createElement('option');
    opt.value = b.course.id;
    opt.textContent = (b.course.title || b.course.id) + ' (' + b.course.id + ')';
    manageCourseSelect.appendChild(opt);
  }
  const target = preferredId && coursesData.some((b) => b.course.id === preferredId) ? preferredId : coursesData[0].course.id;
  manageCourseSelect.value = target;
  loadCourseIntoManageEditor(target);
}

function loadCourseIntoManageEditor(courseId) {
  const found = coursesData.find((b) => b.course.id === courseId);
  if (!found) {
    manageEditorFields.classList.add('hidden');
    editingBundle = null;
    return;
  }
  editingBundle = {
    course: {
      ...found.course,
      coverImageUrl: found.course.coverImageUrl || DEFAULT_COURSE_COVER,
      coverCandidates: [],
    },
    intro: found.intro ? JSON.parse(JSON.stringify(found.intro)) : { id: courseId + '-intro', name: (found.course.title || courseId) + ' 인트로', scripts: {} },
    stops: (found.stops || []).map((s, idx) => ({
      ...s,
      lat: Number(s.coords?.latitude ?? s.lat ?? 35.1796),
      lng: Number(s.coords?.longitude ?? s.lng ?? 129.0756),
      imageUrl: s.imageUrl || makeDefaultSpotPhoto(idx, s.name),
      photoCandidates: [],
      scripts: s.scripts ? JSON.parse(JSON.stringify(s.scripts)) : { story: { title: '', body: '' } },
      walkingInterlude: s.walkingInterlude ? JSON.parse(JSON.stringify(s.walkingInterlude)) : null,
    })),
  };

  manageEditorFields.classList.remove('hidden');
  editCourseTitleInput.value = editingBundle.course.title || '';
  editCourseSubtitleInput.value = editingBundle.course.subtitle || '';
  editCourseRegionInput.value = editingBundle.course.region || '';
  editCourseThemeInput.value = editingBundle.course.theme || '';
  editCourseWalkMinInput.value = String(editingBundle.course.totalWalkMinutes || 60);
  editCourseCoverInput.value = editingBundle.course.coverImageUrl || DEFAULT_COURSE_COVER;
  updatePreviewImage(editCourseCoverPreview, editCourseCoverInput.value, DEFAULT_COURSE_COVER);
  editCourseCoverPickerWrap.classList.add('hidden');
  renderManageSpots();
}

editCourseCoverInput.addEventListener('input', () => {
  if (!editingBundle) return;
  editingBundle.course.coverImageUrl = editCourseCoverInput.value.trim();
  updatePreviewImage(editCourseCoverPreview, editingBundle.course.coverImageUrl, DEFAULT_COURSE_COVER);
});

editSearchCoverBtn.addEventListener('click', async () => {
  if (!editingBundle) return;
  const regionVal = editCourseRegionInput.value.trim();
  const titleVal = editCourseTitleInput.value.trim();
  const q = ((regionVal ? regionVal + ' ' : '') + (titleVal || '문화유산')).trim();
  editSearchCoverBtn.disabled = true;
  try {
    const found = await postJson('/api/photo/search', {
      query: q,
      name: titleVal,
      region: regionVal,
      summary: editCourseSubtitleInput.value.trim(),
    });
    editingBundle.course.coverCandidates = found.candidates || [];
    renderCandidatePicker(editCourseCoverPickerWrap, editingBundle.course.coverCandidates, editCourseCoverInput.value.trim(), (url) => {
      editingBundle.course.coverImageUrl = url;
      editCourseCoverInput.value = url;
      updatePreviewImage(editCourseCoverPreview, url, DEFAULT_COURSE_COVER);
    });
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    editSearchCoverBtn.disabled = false;
  }
});

manageCourseSelect.addEventListener('change', () => loadCourseIntoManageEditor(manageCourseSelect.value));
document.getElementById('reloadManageBtn').addEventListener('click', async () => {
  await loadCourses(manageCourseSelect.value);
  populateManageSelect(manageCourseSelect.value);
});
document.getElementById('goTtsFromManageBtn').addEventListener('click', () => {
  switchMainTab('tts', manageCourseSelect.value);
});

function renderManageSpots() {
  if (!editingBundle) return;
  manageSpotsList.innerHTML = '';
  const regionCtx = editCourseRegionInput.value.trim() || editingBundle.course.region || '';
  editingBundle.stops.forEach((sp, idx) => {
    manageSpotsList.appendChild(
      createSpotEditorRow(sp, idx, editingBundle.stops, regionCtx, () => {
        editingBundle.stops.splice(idx, 1);
        renderManageSpots();
      })
    );
  });
}

document.getElementById('manageAddSpotBtn').addEventListener('click', () => {
  if (!editingBundle) return;
  const nextIdx = editingBundle.stops.length + 1;
  const prev = editingBundle.stops[editingBundle.stops.length - 1];
  const baseLat = Number(prev?.lat) || 35.1796;
  const baseLng = Number(prev?.lng) || 129.0756;
  editingBundle.stops.push(
    makeEmptySpot(
      editingBundle.course.id + '-spot-' + nextIdx + '-' + Date.now().toString().slice(-3),
      nextIdx - 1,
      Number((baseLat + 0.0014).toFixed(6)),
      Number((baseLng + 0.0016).toFixed(6))
    )
  );
  renderManageSpots();
});

async function handleSaveEditedCourse() {
  if (!editingBundle) return;
  const title = editCourseTitleInput.value.trim();
  if (!title) return appendLog('! 코스명을 입력해 주세요.');

  const payload = buildCourseSavePayload({
    ...editingBundle.course,
    title,
    subtitle: editCourseSubtitleInput.value,
    region: editCourseRegionInput.value,
    theme: editCourseThemeInput.value,
    totalWalkMinutes: editCourseWalkMinInput.value,
    coverImageUrl: editCourseCoverInput.value,
    spots: editingBundle.stops,
    intro: editingBundle.intro,
  });

  appendLog('[DB 수정 저장] "' + payload.course.title + '" 좌표·사진·정보 반영 중...');
  try {
    await postJson('/api/courses/save', payload);
    appendLog('[DB 수정 완료] "' + payload.course.title + '" (' + payload.stops.length + '개 스팟)');
    await loadCourses(payload.course.id);
    populateManageSelect(payload.course.id);
  } catch (e) {
    appendLog('! DB 수정 저장 오류: ' + e.message);
  }
}

document.getElementById('saveEditedCourseBtn').addEventListener('click', handleSaveEditedCourse);
document.getElementById('saveEditedCourseBtnBottom').addEventListener('click', handleSaveEditedCourse);

document.getElementById('deleteCourseDbBtn').addEventListener('click', async () => {
  if (!editingBundle?.course?.id) return;
  const targetId = editingBundle.course.id;
  const targetTitle = editingBundle.course.title || targetId;
  appendLog('[DB 삭제] "' + targetTitle + '" 삭제 요청 중...');
  try {
    await postJson('/api/courses/delete', { courseId: targetId });
    appendLog('[DB 삭제 완료] "' + targetTitle + '" 삭제됨.');
    editingBundle = null;
    await loadCourses();
    populateManageSelect('');
  } catch (e) {
    appendLog('! DB 삭제 오류: ' + e.message);
  }
});

// ================= 탭 3: 시나리오 설정/수정/DB저장 + TTS 설정 및 생성 =================
function cloneBundleForTts(sourceBundle) {
  if (!sourceBundle) return null;
  const cloned = JSON.parse(JSON.stringify(sourceBundle));
  cloned.course = cloned.course || { id: '', title: '' };
  cloned.intro = cloned.intro || {
    id: (cloned.course.id || 'course') + '-intro',
    name: (cloned.course.title || '코스') + ' 인트로',
    scripts: { story: { title: '', body: '' } },
  };
  if (!cloned.intro.scripts) cloned.intro.scripts = {};
  cloned.stops = Array.isArray(cloned.stops) ? cloned.stops : [];
  cloned.stops.forEach((sp) => {
    if (!sp.scripts) sp.scripts = {};
    if (sp.walkingInterlude === undefined) sp.walkingInterlude = { title: '', body: '' };
  });
  return cloned;
}

function selectActiveCourseForTts(courseId) {
  const found = coursesData.find((b) => b.course.id === courseId) || coursesData[0] || null;
  activeCourseBundle = cloneBundleForTts(found);
  setScenarioDirty(false);
  renderTtsAndScenarios();
}

function populateVoiceSelect(preferredName) {
  const groupOrder = [
    '무료 · 월 400만자 (Standard / WaveNet)',
    '무료 · 월 100만자 (Neural2)',
    '무료 · 월 100만자 (Chirp 3: HD)',
  ];
  const groups = new Map(groupOrder.map((g) => [g, []]));
  for (const v of allVoices) {
    if (v.group && groups.has(v.group)) groups.get(v.group).push(v);
  }
  voiceSelect.innerHTML = '';
  for (const [groupName, list] of groups.entries()) {
    if (!list.length) continue;
    const optgroup = document.createElement('optgroup');
    optgroup.label = groupName;
    for (const item of list) {
      const opt = document.createElement('option');
      opt.value = item.name;
      opt.textContent = item.label;
      optgroup.appendChild(opt);
    }
    voiceSelect.appendChild(optgroup);
  }
  const target = preferredName || 'ko-KR-Neural2-B';
  voiceSelect.value = [...voiceSelect.options].some((o) => o.value === target)
    ? target
    : (voiceSelect.options[0]?.value || '');
}

personaSelect.addEventListener('change', () => {
  const p = personaSelect.value;
  if (p === 'architecture' || p === 'travelogue') {
    populateVoiceSelect('ko-KR-Neural2-C');
    rateInput.value = '1.0';
  } else if (p === 'kids') {
    populateVoiceSelect('ko-KR-Neural2-A');
    rateInput.value = '0.95';
  } else {
    populateVoiceSelect('ko-KR-Neural2-B');
    rateInput.value = '1.0';
  }
  renderTtsAndScenarios();
});

document.getElementById('fetchVoicesBtn').addEventListener('click', async () => {
  appendLog('[보이스 동기화] Google Cloud ko-KR 무료 보이스 조회 중...');
  try {
    const res = await fetch('/api/voices?live=1');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '보이스 조회 실패');
    allVoices = data.voices || [];
    populateVoiceSelect(voiceSelect.value);
    appendLog('[보이스 동기화 완료] 총 ' + allVoices.length + '개');
  } catch (e) {
    appendLog('! 보이스 동기화 오류: ' + e.message);
  }
});

document.getElementById('reloadCoursesBtn').addEventListener('click', () => loadCourses(courseSelect.value));
courseSelect.addEventListener('change', () => selectActiveCourseForTts(courseSelect.value));

function ensurePointPersonaScript(pointObj, persona) {
  if (!pointObj.scripts) pointObj.scripts = {};
  if (!pointObj.scripts[persona]) {
    const fallback = pointObj.scripts.story || { title: '', body: '' };
    pointObj.scripts[persona] = { title: fallback.title || '', body: fallback.body || '' };
  }
  return pointObj.scripts[persona];
}

function getTtsPointSummary(pointObj, persona, isIntro, idx) {
  const sc = ensurePointPersonaScript(pointObj, persona);
  const mainText = (pointObj.name || '') + '. ' + (sc.title || '') + '. ' + (sc.body || '');
  const walkObj = !isIntro && pointObj.walkingInterlude ? pointObj.walkingInterlude : null;
  const walkText = walkObj && (walkObj.title || walkObj.body)
    ? ((walkObj.title || '') + '. ' + (walkObj.body || '')).trim()
    : '';
  const lat = pointObj.coords?.latitude ?? '';
  const lng = pointObj.coords?.longitude ?? '';
  const audioMap = pointObj.dbAudioUrls || pointObj.audioUrls || {};
  const isDone = Boolean(audioMap && audioMap[persona]) && (!walkText || Boolean(audioMap && audioMap.walk));
  const chars = mainText.length + walkText.length;

  return {
    id: pointObj.id,
    isIntro,
    idx,
    name: pointObj.name || pointObj.id,
    coordsLabel: lat !== '' && lng !== '' ? (' · 좌표 ' + lat + ', ' + lng) : '',
    imageUrl:
      pointObj.imageUrl ||
      (isIntro
        ? (activeCourseBundle?.course?.coverImageUrl || DEFAULT_COURSE_COVER)
        : makeDefaultSpotPhoto(idx, pointObj.name)),
    sc,
    walkObj,
    mainText,
    walkText,
    chars,
    isDone,
  };
}

function updateTotalCharsBadge() {
  if (!activeCourseBundle) {
    charSummary.textContent = '총 0자';
    return;
  }
  const persona = personaSelect.value;
  const introSum = getTtsPointSummary(activeCourseBundle.intro, persona, true, -1);
  const stopSums = activeCourseBundle.stops.map((sp, i) => getTtsPointSummary(sp, persona, false, i));
  const total = introSum.chars + stopSums.reduce((acc, s) => acc + s.chars, 0);
  charSummary.textContent = '선택 코스 총 ' + total.toLocaleString() + '자';
}

async function generateSingleScenario(pointObj, isIntro, idx, persona, btnEl, shouldRender = true) {
  if (!activeCourseBundle) return;
  if (btnEl) btnEl.disabled = true;
  const label = isIntro ? '인트로' : (pointObj.name || ('스팟 ' + (idx + 1)));
  appendLog('[시나리오 생성] ' + label + ' (' + persona + ')');
  try {
    const sc = ensurePointPersonaScript(pointObj, persona);
    const data = await postJson('/api/scenario/generate', {
      courseTitle: activeCourseBundle.course.title || '',
      region: activeCourseBundle.course.region || '',
      theme: activeCourseBundle.course.theme || '',
      pointName: pointObj.name || label,
      era: pointObj.era || '',
      designation: pointObj.designation || '',
      summary: pointObj.summary || (isIntro ? activeCourseBundle.course.subtitle || '' : ''),
      approachCue: pointObj.approachCue || '',
      persona,
      model: scenarioModelSelect.value,
      lengthMode: scenarioLengthSelect.value,
      toneMode: scenarioToneSelect.value,
      includeWalk: !isIntro,
      extraInstruction: scenarioExtraPromptInput.value.trim(),
      currentDraft: {
        title: sc.title || '',
        body: sc.body || '',
        walkTitle: pointObj.walkingInterlude?.title || '',
        walkBody: pointObj.walkingInterlude?.body || '',
      },
    });

    sc.title = data.scenario.title || '';
    sc.body = data.scenario.body || '';
    if (!isIntro) {
      if (!pointObj.walkingInterlude) pointObj.walkingInterlude = { title: '', body: '' };
      pointObj.walkingInterlude.title = data.scenario.walkTitle || '';
      pointObj.walkingInterlude.body = data.scenario.walkBody || '';
    }
    setScenarioDirty(true);
    if (shouldRender) renderTtsAndScenarios();
    appendLog('[시나리오 생성 완료] ' + label);
  } catch (e) {
    appendLog('! 시나리오 생성 오류: ' + e.message);
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

async function batchGenerateAllScenarios() {
  if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
  const persona = personaSelect.value;
  const targets = [
    { obj: activeCourseBundle.intro, isIntro: true, idx: -1 },
    ...activeCourseBundle.stops.map((sp, idx) => ({ obj: sp, isIntro: false, idx })),
  ];

  batchGenerateTopBtn.disabled = true;
  batchGenerateBottomBtn.disabled = true;
  appendLog('[시나리오 일괄생성] 인트로 포함 총 ' + targets.length + '개 항목 생성 시작...');
  try {
    for (const item of targets) {
      await generateSingleScenario(item.obj, item.isIntro, item.idx, persona, null, false);
    }
    renderTtsAndScenarios();
    appendLog('[시나리오 일괄생성 완료] 수정 내용을 확인한 뒤 [시나리오 DB 저장]을 눌러 반영하세요.');
  } finally {
    batchGenerateTopBtn.disabled = false;
    batchGenerateBottomBtn.disabled = false;
  }
}

batchGenerateTopBtn.addEventListener('click', batchGenerateAllScenarios);
batchGenerateBottomBtn.addEventListener('click', batchGenerateAllScenarios);

async function saveScenariosToDb() {
  if (!activeCourseBundle) return appendLog('! 저장할 코스가 없습니다.');
  const payload = buildCourseSavePayload({
    ...activeCourseBundle.course,
    spots: activeCourseBundle.stops.map((sp) => ({
      ...sp,
      lat: Number(sp.coords?.latitude ?? sp.lat ?? 35.1796),
      lng: Number(sp.coords?.longitude ?? sp.lng ?? 129.0756),
    })),
    intro: activeCourseBundle.intro,
  });

  saveScenarioDbTopBtn.disabled = true;
  saveScenarioDbBottomBtn.disabled = true;
  appendLog('[시나리오 DB 저장] "' + payload.course.title + '" 시나리오 저장 중...');
  try {
    await postJson('/api/courses/save', payload);
    setScenarioDirty(false);
    appendLog('[시나리오 DB 저장 완료] 최신 시나리오가 DB에 반영되었습니다.');
    await loadCourses(payload.course.id);
  } catch (e) {
    appendLog('! 시나리오 DB 저장 오류: ' + e.message);
  } finally {
    saveScenarioDbTopBtn.disabled = false;
    saveScenarioDbBottomBtn.disabled = false;
  }
}

saveScenarioDbTopBtn.addEventListener('click', saveScenariosToDb);
saveScenarioDbBottomBtn.addEventListener('click', saveScenariosToDb);

function buildPointEditorCard(pointObj, isIntro, idx, persona, checkedMap) {
  const sum = getTtsPointSummary(pointObj, persona, isIntro, idx);
  const row = document.createElement('div');
  row.className = 'spot-item';

  const header = document.createElement('div');
  header.className = 'spot-header';

  const left = document.createElement('label');
  left.style.cssText = 'display:flex;align-items:center;gap:8px;margin:0;font-size:0.95rem;color:#0f172a;cursor:pointer;';

  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.className = 'point-check';
  cb.dataset.id = sum.id;
  cb.checked = checkedMap.has(sum.id) ? checkedMap.get(sum.id) : true;

  const strong = document.createElement('strong');
  strong.textContent = (isIntro ? '[인트로] ' : ((idx + 1) + '. ')) + sum.name;

  const badge = document.createElement('span');
  badge.className = 'badge' + (sum.isDone ? ' done' : '');
  badge.textContent = sum.isDone ? 'TTS 업로드됨' : 'TTS 미생성';

  left.append(cb, strong, badge);

  const right = document.createElement('div');
  right.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

  const metaSpan = document.createElement('span');
  metaSpan.className = 'meta';
  metaSpan.textContent = sum.chars.toLocaleString() + '자' + sum.coordsLabel;

  const genOneBtn = document.createElement('button');
  genOneBtn.type = 'button';
  genOneBtn.className = 'emerald';
  genOneBtn.textContent = '✨ 시나리오 생성';
  genOneBtn.addEventListener('click', () => generateSingleScenario(pointObj, isIntro, idx, persona, genOneBtn, true));

  right.append(metaSpan, genOneBtn);
  header.append(left, right);

  const thumb = document.createElement('img');
  thumb.className = 'thumb';
  thumb.alt = sum.name;
  updatePreviewImage(thumb, sum.imageUrl, isIntro ? DEFAULT_COURSE_COVER : makeDefaultSpotPhoto(idx, sum.name));

  const titleInp = document.createElement('input');
  titleInp.type = 'text';
  titleInp.placeholder = '해설 제목 (' + persona + ')';
  titleInp.value = sum.sc.title || '';
  titleInp.style.marginTop = '10px';
  titleInp.style.marginBottom = '6px';

  const bodyArea = document.createElement('textarea');
  bodyArea.rows = 4;
  bodyArea.placeholder = '해설 본문 (' + persona + ')';
  bodyArea.value = sum.sc.body || '';

  const refreshCharMeta = () => {
    const updated = getTtsPointSummary(pointObj, persona, isIntro, idx);
    metaSpan.textContent = updated.chars.toLocaleString() + '자' + updated.coordsLabel;
    updateTotalCharsBadge();
  };

  titleInp.addEventListener('input', (e) => {
    sum.sc.title = e.target.value;
    setScenarioDirty(true);
    refreshCharMeta();
  });

  bodyArea.addEventListener('input', (e) => {
    sum.sc.body = e.target.value;
    setScenarioDirty(true);
    refreshCharMeta();
  });

  row.append(header, thumb, titleInp, bodyArea);

  if (!isIntro) {
    if (!pointObj.walkingInterlude) pointObj.walkingInterlude = { title: '', body: '' };
    const walkBox = document.createElement('div');
    walkBox.className = 'walk-box';
    const walkLbl = document.createElement('label');
    walkLbl.textContent = '이동 멘트 (walkingInterlude)';

    const walkTitleInp = document.createElement('input');
    walkTitleInp.type = 'text';
    walkTitleInp.placeholder = '이동 멘트 제목';
    walkTitleInp.value = pointObj.walkingInterlude.title || '';
    walkTitleInp.style.marginBottom = '6px';
    walkTitleInp.addEventListener('input', (e) => {
      pointObj.walkingInterlude.title = e.target.value;
      setScenarioDirty(true);
      refreshCharMeta();
    });

    const walkBodyArea = document.createElement('textarea');
    walkBodyArea.rows = 2;
    walkBodyArea.placeholder = '이동 멘트 본문';
    walkBodyArea.value = pointObj.walkingInterlude.body || '';
    walkBodyArea.addEventListener('input', (e) => {
      pointObj.walkingInterlude.body = e.target.value;
      setScenarioDirty(true);
      refreshCharMeta();
    });

    walkBox.append(walkLbl, walkTitleInp, walkBodyArea);
    row.appendChild(walkBox);
  }

  return row;
}

function renderTtsAndScenarios() {
  if (!activeCourseBundle) {
    spotsContainer.innerHTML = '<div class="error-box">표시할 코스가 없습니다. [1. 코스 생성] 탭에서 코스를 만들어 저장해 보세요.</div>';
    charSummary.textContent = '총 0자';
    return;
  }

  const prevChecks = new Map(
    [...document.querySelectorAll('.point-check')].map((cb) => [cb.dataset.id, cb.checked])
  );
  const persona = personaSelect.value;
  spotsContainer.innerHTML = '';

  spotsContainer.appendChild(
    buildPointEditorCard(activeCourseBundle.intro, true, -1, persona, prevChecks)
  );
  activeCourseBundle.stops.forEach((sp, idx) => {
    spotsContainer.appendChild(
      buildPointEditorCard(sp, false, idx, persona, prevChecks)
    );
  });

  updateTotalCharsBadge();
}

previewVoiceBtn.addEventListener('click', async () => {
  const voiceName = voiceSelect.value;
  if (!voiceName) return appendLog('! 보이스를 선택하세요.');
  const persona = personaSelect.value;
  const sampleText = activeCourseBundle
    ? getTtsPointSummary(activeCourseBundle.intro, persona, true, -1).mainText.slice(0, 140)
    : '도슨트 음성 미리듣기 샘플입니다.';

  previewVoiceBtn.disabled = true;
  appendLog('[보이스 미리듣기] ' + voiceName + ' (속도: ' + rateInput.value + ')');
  try {
    const res = await fetch('/api/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: sampleText, voiceName, speakingRate: rateInput.value }),
    });
    if (!res.ok) throw new Error('미리듣기 실패 (' + res.status + ')');
    const url = URL.createObjectURL(await res.blob());
    voicePlayerBox.innerHTML = '';
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.autoplay = true;
    audio.src = url;
    voicePlayerBox.appendChild(audio);
  } catch (e) {
    appendLog('! 보이스 미리듣기 오류: ' + e.message);
  } finally {
    previewVoiceBtn.disabled = false;
  }
});

document.getElementById('selectAllBtn').addEventListener('click', () => {
  const boxes = [...document.querySelectorAll('.point-check')];
  const allChecked = boxes.every((b) => b.checked);
  boxes.forEach((b) => (b.checked = !allChecked));
});

uploadBtn.addEventListener('click', async () => {
  if (!activeCourseBundle) return appendLog('! 코스를 선택하세요.');
  const voiceName = voiceSelect.value;
  if (!voiceName) return appendLog('! 보이스를 선택하세요.');
  const selectedIds = [...document.querySelectorAll('.point-check:checked')].map((b) => b.dataset.id);
  if (!selectedIds.length) return appendLog('! 생성할 지점을 하나 이상 선택하세요.');

  if (scenarioDirty) {
    appendLog('[안내] 수정된 시나리오가 있어 먼저 DB에 저장합니다...');
    await saveScenariosToDb();
  }

  uploadBtn.disabled = true;
  logEl.textContent = 'TTS 작업을 시작합니다...';
  try {
    const data = await postJson('/api/generate', {
      courseId: activeCourseBundle.course.id,
      persona: personaSelect.value,
      voiceName,
      speakingRate: rateInput.value,
      overwrite: overwriteCheck.checked,
      pointIds: selectedIds,
    });
    (data.logs || []).forEach(appendLog);
    await loadCourses(activeCourseBundle.course.id);
  } catch (e) {
    appendLog('! 업로드 실패: ' + e.message);
  } finally {
    uploadBtn.disabled = false;
  }
});

async function loadInitialVoices() {
  try {
    const res = await fetch('/api/voices');
    const data = await res.json();
    allVoices = data.voices || [];
    populateVoiceSelect('ko-KR-Neural2-B');
  } catch (e) {
    appendLog('! 초기 보이스 로드 오류: ' + e.message);
  }
}

async function loadCourses(keepId) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch('/api/courses', { signal: controller.signal });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '코스 목록 조회 실패 (' + res.status + ')');
    coursesData = Array.isArray(data) ? data : [];

    courseSelect.innerHTML = '';
    if (!coursesData.length) {
      courseSelect.innerHTML = '<option value="">코스 없음</option>';
      activeCourseBundle = null;
      spotsContainer.innerHTML = '<div class="error-box">표시할 코스가 없습니다. [1. 코스 생성] 탭에서 코스를 만들어 저장해 보세요.</div>';
      populateManageSelect('');
      return;
    }

    for (const b of coursesData) {
      const opt = document.createElement('option');
      opt.value = b.course.id;
      opt.textContent = (b.course.title || b.course.id) + ' (' + b.course.id + ')';
      courseSelect.appendChild(opt);
    }
    const targetId = keepId && coursesData.some((b) => b.course.id === keepId) ? keepId : coursesData[0].course.id;
    courseSelect.value = targetId;
    selectActiveCourseForTts(targetId);
    if (!courseManageView.classList.contains('hidden')) {
      populateManageSelect(targetId);
    }
    appendLog('[코스 로드 완료] 총 ' + coursesData.length + '개 코스');
  } catch (e) {
    const msg = e.name === 'AbortError' ? '서버 응답 시간 초과 (12초)' : e.message;
    courseSelect.innerHTML = '<option value="">코스 로드 실패</option>';
    spotsContainer.innerHTML = '<div class="error-box">코스 불러오기 오류: ' + msg + '</div>';
    appendLog('! 코스 로드 오류: ' + msg);
  } finally {
    clearTimeout(timer);
  }
}

applyCreateStateToInputs();
logEl.textContent = '화면 스크립트 연결됨. 데이터 불러오는 중...';
loadInitialVoices();
loadCourses();
`;

// 10. HTTP 서버 라우팅
const server = http.createServer(async (req, res) => {
  try {
    const fullUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const urlPath = fullUrl.pathname;

    if (req.method === 'GET' && urlPath === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(HTML_UI);
      return;
    }

    if (req.method === 'GET' && urlPath === '/app.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(CLIENT_JS);
      return;
    }

    if (req.method === 'GET' && urlPath === '/api/voices') {
      if (fullUrl.searchParams.get('live') !== '1') {
        return sendJson(res, 200, { voices: PRESET_VOICES });
      }
      const [listResp] = await withTimeout(
        getTtsClient().listVoices({ languageCode: 'ko-KR' }),
        10000,
        '보이스 목록 조회'
      );
      const map = new Map(PRESET_VOICES.map((v) => [v.name, v]));
      for (const v of listResp.voices || []) {
        if (!v.name?.startsWith('ko-KR-')) continue;
        const grp = classifyFreeVoiceGroup(v.name);
        if (grp && !map.has(v.name)) {
          map.set(v.name, { group: grp, name: v.name, label: `${v.name} (${v.ssmlGender || 'UNKNOWN'})` });
        }
      }
      return sendJson(res, 200, { voices: [...map.values()] });
    }

    if (req.method === 'GET' && urlPath === '/api/courses') {
      const bundles = await fetchAllCourseBundlesFromDb();
      return sendJson(res, 200, bundles);
    }

    if (req.method === 'POST' && urlPath === '/api/photo/search') {
      const found = await withTimeout(fetchRealSpotPhotoCandidates(await readJsonBody(req)), 15000, '실사 사진 검색');
      return sendJson(res, 200, found);
    }

    if (req.method === 'POST' && urlPath === '/api/image/upload') {
      const { fileName = 'photo.jpg', mimeType = 'image/jpeg', dataUrl = '', folderPrefix = 'images' } =
        await readJsonBody(req);
      const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return sendJson(res, 400, { error: '올바른 이미지 데이터가 아닙니다.' });

      const detectedMime = match[1] || mimeType || 'image/jpeg';
      const buffer = Buffer.from(match[2], 'base64');
      const rawExt = path.extname(fileName || '').toLowerCase();
      const ext = /^\.[a-z0-9]{1,5}$/.test(rawExt) ? rawExt : (detectedMime.includes('png') ? '.png' : '.jpg');
      const safeFolder = toSafeStorageSegment(folderPrefix, 'images');
      const safeBase = toSafeStorageSegment(path.basename(fileName || 'photo', path.extname(fileName || 'photo')), 'photo').slice(0, 30);
      const storagePath = `images/${safeFolder}/${Date.now()}_${safeBase}${ext}`;

      const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: detectedMime,
        upsert: true,
      });
      if (upErr) throw new Error(`Storage 이미지 업로드 실패: ${upErr.message}`);

      const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      return sendJson(res, 200, { publicUrl: pub.publicUrl, storagePath });
    }

    if (req.method === 'POST' && urlPath === '/api/course/outline') {
      const outline = await withTimeout(generateCourseOutlineWithGemini(await readJsonBody(req)), 45000, '컨셉 코스 생성');
      return sendJson(res, 200, { outline });
    }

    if (req.method === 'POST' && urlPath === '/api/courses/save') {
      const bundle = await readJsonBody(req);
      if (!bundle?.course?.id || !bundle?.course?.title) {
        return sendJson(res, 400, { error: '코스 ID와 코스명이 필요합니다.' });
      }
      bundle.course.id = toSafeStorageSegment(bundle.course.id, 'course');
      await persistCourseBundleToDb(bundle);
      return sendJson(res, 200, { ok: true, courseId: bundle.course.id });
    }

    if (req.method === 'POST' && urlPath === '/api/courses/delete') {
      const { courseId } = await readJsonBody(req);
      if (!courseId) return sendJson(res, 400, { error: '삭제할 courseId가 필요합니다.' });
      await deleteCourseFromDb(courseId);
      return sendJson(res, 200, { ok: true, deletedCourseId: courseId });
    }

    if (req.method === 'POST' && urlPath === '/api/scenario/generate') {
      const body = await readJsonBody(req);
      const draft = body.currentDraft || {};
      const scenario = await withTimeout(
        generateScenarioWithGemini({
          ...body,
          existingTitle: draft.title || '',
          existingBody: draft.body || '',
          existingWalkTitle: draft.walkTitle || '',
          existingWalkBody: draft.walkBody || '',
          includeWalk: Boolean(body.includeWalk),
        }),
        30000,
        '시나리오 생성'
      );
      return sendJson(res, 200, { scenario });
    }

    if (req.method === 'POST' && urlPath === '/api/preview') {
      const mp3Buffer = await withTimeout(synthesizeMp3(await readJsonBody(req)), 20000, 'TTS 미리듣기');
      res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
      res.end(mp3Buffer);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/generate') {
      const {
        courseId,
        persona = 'story',
        voiceName,
        speakingRate = 1.0,
        overwrite = false,
        pointIds = [],
      } = await readJsonBody(req);

      const bundles = await fetchAllCourseBundlesFromDb(courseId);
      const bundle = bundles[0];
      if (!bundle) return sendJson(res, 404, { error: `코스를 찾을 수 없습니다: ${courseId}` });

      const { course, intro, stops } = bundle;
      const targetSet = new Set(pointIds);
      const selectedPoints = [intro, ...stops].filter((p) => targetSet.has(p.id));
      const safeCourseId = toSafeStorageSegment(course.id, 'course');
      const safePersona = toSafeStorageSegment(persona, 'story');

      const jobs = [];
      for (const point of selectedPoints) {
        const isIntro = point.id === intro.id;
        const currentAudio = { ...(point.audioUrls || {}) };
        const scriptObj = point.scripts?.[persona] || point.scripts?.story || { title: '', body: '' };

        jobs.push({
          point,
          isIntro,
          currentAudio,
          kind: persona,
          cacheId: point.id,
          text: `${point.name}. ${scriptObj.title}. ${scriptObj.body}`,
        });

        if (point.walkingInterlude && (point.walkingInterlude.title || point.walkingInterlude.body)) {
          jobs.push({
            point,
            isIntro,
            currentAudio,
            kind: 'walk',
            cacheId: `${point.id}_walk`,
            text: `${point.walkingInterlude.title || ''}. ${point.walkingInterlude.body || ''}`,
          });
        }
      }

      const logs = [`[1/2] TTS 합성 및 업로드 시작 (보이스: ${voiceName}, 속도: ${speakingRate})`];
      let uploadedCount = 0;

      await runWithConcurrency(jobs, 3, async (job) => {
        if (job.currentAudio[job.kind] && !overwrite) {
          logs.push(`  - [건너뜀] ${job.point.name} (${job.kind}) 이미 업로드됨`);
          return;
        }

        const mp3Buffer = await synthesizeMp3({ text: job.text, voiceName, speakingRate });
        const safeCacheId = toSafeStorageSegment(job.cacheId, 'point');
        const storagePath = `audio/${safeCourseId}/gcp_tts_v1_${safeCacheId}_${safePersona}.mp3`;

        const { error: upErr } = await supabase.storage.from(STORAGE_BUCKET).upload(storagePath, mp3Buffer, {
          contentType: 'audio/mpeg',
          upsert: true,
        });
        if (upErr) throw new Error(`Storage 업로드 실패 (${storagePath}): ${upErr.message}`);

        const { data: pub } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        job.currentAudio[job.kind] = pub.publicUrl;
        uploadedCount += 1;
        logs.push(`  + [업로드 완료] ${job.point.name} (${job.kind})`);

        if (job.isIntro) {
          job.point.audioUrls = job.currentAudio;
          const { error: uErr } = await supabase.from('courses').update({ intro_json: job.point }).eq('id', course.id);
          if (uErr) throw new Error(`courses intro_json 갱신 실패: ${uErr.message}`);
        } else {
          const { error: uErr } = await supabase
            .from('heritage_spots')
            .update({ audio_urls_json: job.currentAudio })
            .eq('id', job.point.id);
          if (uErr) throw new Error(`heritage_spots audio_urls_json 갱신 실패: ${uErr.message}`);
        }
      });

      logs.push(`[2/2] 완료! 새로 업로드된 음성: ${uploadedCount}개`);
      return sendJson(res, 200, { logs, uploadedCount });
    }

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  } catch (err) {
    console.error('서버 오류:', err);
    sendJson(res, 500, { error: err.message || '알 수 없는 서버 오류' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n도슨트 코스 빌더 & TTS 스튜디오 실행 중: http://127.0.0.1:${PORT}\n`);
  console.log(`네이버 실사 검색 API: ${naverClientId && naverClientSecret ? '활성화됨' : '미설정 (Wikimedia 폴백)'}`);
});