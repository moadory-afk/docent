import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { createClient } from '@supabase/supabase-js';
import textToSpeech from '@google-cloud/text-to-speech';

const require = createRequire(import.meta.url);
const PORT = 4321;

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
try {
  ttsClient = new textToSpeech.TextToSpeechClient();
} catch (err) {
  console.error('Google Cloud TTS 클라이언트 초기화 경고:', err.message);
}

// 2. 실제 존재하는 한국어(ko-KR) 무료 한도 보이스 목록
const GROUP_FREE_4M = '무료 · 월 400만자 (Standard / WaveNet)';
const GROUP_FREE_1M_NEURAL2 = '무료 · 월 100만자 (Neural2)';
const GROUP_FREE_1M_CHIRP3 = '무료 · 월 100만자 (Chirp 3: HD)';

const FREE_4M_VOICES = [
  { name: 'ko-KR-Standard-A', label: 'ko-KR-Standard-A (여성 · Standard · 월 400만자 무료)' },
  { name: 'ko-KR-Standard-B', label: 'ko-KR-Standard-B (여성 · Standard · 월 400만자 무료)' },
  { name: 'ko-KR-Standard-C', label: 'ko-KR-Standard-C (남성 · Standard · 월 400만자 무료)' },
  { name: 'ko-KR-Standard-D', label: 'ko-KR-Standard-D (남성 · Standard · 월 400만자 무료)' },
  { name: 'ko-KR-Wavenet-A', label: 'ko-KR-Wavenet-A (여성 · WaveNet · 월 400만자 무료)' },
  { name: 'ko-KR-Wavenet-B', label: 'ko-KR-Wavenet-B (여성 · WaveNet · 월 400만자 무료)' },
  { name: 'ko-KR-Wavenet-C', label: 'ko-KR-Wavenet-C (남성 · WaveNet · 월 400만자 무료)' },
  { name: 'ko-KR-Wavenet-D', label: 'ko-KR-Wavenet-D (남성 · WaveNet · 월 400만자 무료)' },
];

const FREE_1M_NEURAL2_VOICES = [
  { name: 'ko-KR-Neural2-A', label: 'ko-KR-Neural2-A (여성 · Neural2 · 월 100만자 무료)' },
  { name: 'ko-KR-Neural2-B', label: 'ko-KR-Neural2-B (여성 · Neural2 · 월 100만자 무료)' },
  { name: 'ko-KR-Neural2-C', label: 'ko-KR-Neural2-C (남성 · Neural2 · 월 100만자 무료)' },
];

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
}));

function classifyFreeVoiceGroup(voiceName) {
  if (voiceName.startsWith('ko-KR-Standard-') || voiceName.startsWith('ko-KR-Wavenet-')) {
    return GROUP_FREE_4M;
  }
  if (voiceName.startsWith('ko-KR-Neural2-')) {
    return GROUP_FREE_1M_NEURAL2;
  }
  if (voiceName.startsWith('ko-KR-Chirp3-HD-')) {
    return GROUP_FREE_1M_CHIRP3;
  }
  return null;
}

const PRESET_VOICES = [
  ...FREE_4M_VOICES.map((v) => ({ ...v, group: GROUP_FREE_4M })),
  ...FREE_1M_NEURAL2_VOICES.map((v) => ({ ...v, group: GROUP_FREE_1M_NEURAL2 })),
  ...FREE_1M_CHIRP3_VOICES.map((v) => ({ ...v, group: GROUP_FREE_1M_CHIRP3 })),
];

const FREE_GEMINI_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
]);

// Supabase Storage 객체 키 안전화 헬퍼 (영문·숫자·하이픈·밑줄만 허용)
function toSafeStorageSegment(value, fallback = 'item') {
  const str = String(value || '').trim();
  const cleaned = str
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleaned) return cleaned;
  const hash = crypto
    .createHash('sha1')
    .update(str || `${fallback}-${Date.now()}`)
    .digest('hex')
    .slice(0, 8);
  return `${fallback}-${hash}`;
}

function svgToBase64DataUrl(svgString) {
  const b64 = Buffer.from(svgString, 'utf8').toString('base64');
  return `data:image/svg+xml;base64,${b64}`;
}

const DEFAULT_COURSE_COVER_DATA_URL = svgToBase64DataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#1e3a8a"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs>' +
    '<rect width="800" height="450" fill="url(#g)"/>' +
    '<circle cx="650" cy="110" r="65" fill="#fde68a" opacity="0.22"/>' +
    '<path d="M0 350 Q220 260 440 340 T800 310 L800 450 L0 450 Z" fill="#0f172a" opacity="0.35"/>' +
    '<text x="48" y="205" fill="#ffffff" font-size="36" font-weight="bold" font-family="sans-serif">DOCENT WALKING COURSE</text>' +
    '<text x="48" y="255" fill="#cbd5e1" font-size="22" font-family="sans-serif">Default Course Cover Photo (Editable)</text>' +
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
  const safeLabel = String(label || `SPOT ${index + 1}`)
    .replace(/[<>&"]/g, '')
    .slice(0, 26);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="${pal.bg1}"/><stop offset="100%" stop-color="${pal.bg2}"/></linearGradient></defs>` +
    `<rect width="640" height="400" fill="url(#s)"/>` +
    `<rect x="36" y="36" width="568" height="328" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="2"/>` +
    `<text x="64" y="108" fill="#fde68a" font-size="20" font-weight="bold" font-family="sans-serif">${pal.tag} #${index + 1}</text>` +
    `<text x="64" y="192" fill="#ffffff" font-size="32" font-weight="bold" font-family="sans-serif">${safeLabel}</text>` +
    `<text x="64" y="242" fill="#e2e8f0" font-size="18" font-family="sans-serif">Default Spot Photo - Edit URL or Upload</text>` +
    `</svg>`;
  return svgToBase64DataUrl(svg);
}

function stripHtmlTags(str = '') {
  return String(str || '').replace(/<[^>]*>/g, '').trim();
}

// 네이버 이미지 검색 API 후보 목록 조회 (NCP NAVER API HUB 우선 + 개발자센터 자동 폴백)
async function fetchNaverImageCandidates(query, excludeSet) {
  if (!naverClientId || !naverClientSecret) return [];

  const qs = `query=${encodeURIComponent(query)}&display=20&start=1&sort=sim&filter=large`;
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
        if (!link.startsWith('http')) continue;
        if (excludeSet.has(link)) continue;
        if (/\.(svg|gif|ico)(\?|$)/i.test(lower)) continue;
        if (/logo|icon|banner|button|badge|qr|map_icon/.test(lower)) continue;
        if (w > 0 && w < 400) continue;
        if (h > 0 && h < 260) continue;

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

// Wikimedia Commons 보조 폴백 후보 목록 조회
async function fetchWikimediaFallbackCandidates(query, excludeSet) {
  try {
    const params = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '6',
      gsrlimit: '12',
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
        !lowerUrl.endsWith('.svg') &&
        !lowerUrl.endsWith('.tif') &&
        !lowerUrl.endsWith('.tiff')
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

// 실사 사진 후보 여러 장 검색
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
  const excludeSet = new Set(
    (Array.isArray(excludeUrls) ? excludeUrls : [])
      .map((u) => String(u || '').trim())
      .filter(Boolean)
  );

  const cleanName = String(name || '').trim();
  const cleanRegion = String(region || '').trim();
  const cleanQuery = String(query || '').trim();
  const shortFeature = String(summary || approachCue || '')
    .split(/[,.·()]/)[0]
    .trim()
    .slice(0, 18);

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
  const candidates = [];

  const pushUnique = (list) => {
    for (const item of list) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      candidates.push(item);
      if (candidates.length >= 12) return true;
    }
    return false;
  };

  for (const q of queries) {
    const naverList = await fetchNaverImageCandidates(q, excludeSet);
    if (pushUnique(naverList)) break;
  }

  if (candidates.length < 4) {
    for (const q of queries.slice(0, 3)) {
      const wikiList = await fetchWikimediaFallbackCandidates(q, excludeSet);
      if (pushUnique(wikiList)) break;
    }
  }

  if (candidates.length === 0) {
    const defUrl = getDefaultSpotPhoto(fallbackIndex, cleanName || cleanQuery);
    candidates.push({
      url: defUrl,
      thumbUrl: defUrl,
      title: '기본 사진',
      source: 'Default',
    });
  }

  const picked = candidates[fallbackIndex % candidates.length] || candidates[0];
  return {
    imageUrl: picked.url,
    candidates,
  };
}

// 3. TypeScript / JS 모듈 로더
function resolveModulePath(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    `${basePath}.mjs`,
    `${basePath}.cjs`,
    `${basePath}.json`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
    path.join(basePath, 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function loadTsModule(filePath, cache = new Map()) {
  const resolved = resolveModulePath(path.resolve(filePath));
  if (!resolved) {
    throw new Error(`모듈 파일을 찾을 수 없습니다: ${filePath}`);
  }

  if (resolved.endsWith('.json')) {
    return JSON.parse(fs.readFileSync(resolved, 'utf8'));
  }

  const ext = path.extname(resolved).toLowerCase();
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.mp3', '.wav', '.ogg'].includes(ext)) {
    return resolved;
  }

  if (cache.has(resolved)) {
    return cache.get(resolved).exports;
  }

  let source = fs.readFileSync(resolved, 'utf8');
  source = source.replace(/import\.meta\.env/g, 'process.env');
  source = source.replace(/import\.meta\.url/g, JSON.stringify(`file://${resolved.replace(/\\/g, '/')}`));

  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      jsx: ts.JsxEmit.React,
    },
  });

  const mod = { exports: {} };
  cache.set(resolved, mod);

  const localRequire = (specifier) => {
    const specExt = path.extname(specifier).toLowerCase();
    if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.mp3', '.wav', '.ogg'].includes(specExt)) {
      return specifier;
    }
    if (specifier.startsWith('@/')) {
      return loadTsModule(path.resolve('src', specifier.slice(2)), cache);
    }
    if (specifier.startsWith('~/')) {
      return loadTsModule(path.resolve('src', specifier.slice(2)), cache);
    }
    if (specifier.startsWith('.')) {
      return loadTsModule(path.resolve(path.dirname(resolved), specifier), cache);
    }
    return require(specifier);
  };

  const fn = new vm.Script(
    `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
    { filename: resolved }
  ).runInThisContext();

  fn(mod.exports, localRequire, mod, resolved, path.dirname(resolved));
  return mod.exports;
}

function getLocalCourses() {
  try {
    const loaded = loadTsModule('src/data/courses.ts');
    return Array.isArray(loaded.BUILTIN_COURSES) ? loaded.BUILTIN_COURSES : [];
  } catch {
    return [];
  }
}

// 4. Google Cloud TTS 합성 함수
async function synthesizeMp3({
  text,
  voiceName,
  speakingRate = 1.0,
  pitch = 0.0,
}) {
  if (!ttsClient) {
    ttsClient = new textToSpeech.TextToSpeechClient();
  }
  if (!text || !text.trim()) {
    throw new Error('합성할 텍스트가 비어 있습니다.');
  }
  if (!voiceName || !voiceName.trim()) {
    throw new Error('보이스 이름을 지정해 주세요.');
  }

  const [response] = await ttsClient.synthesizeSpeech({
    input: { text: text.trim() },
    voice: { languageCode: 'ko-KR', name: voiceName.trim() },
    audioConfig: {
      audioEncoding: 'MP3',
      speakingRate: Number(speakingRate) || 1.0,
      pitch: Number(pitch) || 0.0,
    },
  });

  if (!response || !response.audioContent) {
    throw new Error('Google Cloud TTS에서 오디오 데이터를 받지 못했습니다.');
  }
  return Buffer.from(response.audioContent);
}

// 5. Gemini 무료 티어 컨셉 기반 코스·스팟·좌표·실사사진 자동 설계 함수
async function generateCourseOutlineWithGemini({
  model = 'gemini-3.1-flash-lite',
  concept,
  spotCount = 4,
}) {
  if (!geminiApiKey) {
    throw new Error('.env.local에 GEMINI_API_KEY가 설정되어 있지 않습니다.');
  }
  if (!concept || !concept.trim()) {
    throw new Error('코스 컨셉 설명을 입력해 주세요.');
  }

  const chosenModel = FREE_GEMINI_MODELS.has(model) ? model : 'gemini-3.1-flash-lite';
  const count = Math.min(10, Math.max(2, Number(spotCount) || 4));

  const systemInstruction = [
    '당신은 한국 문화유산 및 현장 도보 코스를 기획하는 오디오 도슨트 코스 설계자입니다.',
    '사용자가 설명한 컨셉을 바탕으로 현장 이동 동선이 자연스러운 코스 기본정보, 스팟 목록, 그리고 각 스팟의 실제 위치 좌표(lat, lng)를 구성하세요.',
    '각 스팟은 지도에서 서로 다른 지점에 찍히도록 실제 지점 또는 도보 동선상 구분되는 위도(lat)와 경도(lng)를 반드시 부여하세요.',
    '반드시 요청한 JSON 스키마로만 응답하세요.',
  ].join('\n');

  const prompt = [
    `사용자 컨셉 설명: ${concept.trim()}`,
    `목표 스팟 수: ${count}개`,
    '요구사항:',
    '- title: 매력적이고 명확한 코스명 (12~30자 내외)',
    '- subtitle: 코스 부제 (15~40자 내외)',
    '- region: 주요 지역명 (예: 부산 수영구, 부산 동래구, 경주, 서울 종로구)',
    '- theme: 코스 테마 (예: 역사·문화유산 도보, 건축과 풍경 산책)',
    '- totalWalkMinutes: 예상 총 도보 소요 시간(분 단위 정수, 예: 60)',
    '- trailheadLat, trailheadLng: 시작 지점 위도·경도 (소수점 6자리 실수)',
    `- spots: 도보 동선 순서대로 ${count}개의 스팟 배열`,
    '  각 스팟 요소: { "name": "구체적인 지점명", "era": "시대(예: 조선 후기)", "summary": "핵심 특징 한 줄 요약", "approachCue": "현장에서 눈여겨볼 관람 포인트", "lat": 35.2112, "lng": 129.0834 }',
    '  중요: 모든 스팟이 같은 좌표가 되지 않도록 실제 위치 또는 도보 이동 거리만큼 떨어진 개별 lat, lng를 넣으세요.',
  ].join('\n');

  const responseSchema = {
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
  };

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
        temperature: 0.7,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMsg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API 오류 (${chosenModel}): ${apiMsg}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('Gemini 응답에서 코스 기획 데이터를 받지 못했습니다.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleaned);
  }

  const titleStr = String(parsed.title || '').trim();
  const regionName = String(parsed.region || '부산').trim();
  const baseLat = Number(parsed.trailheadLat) || 35.1796;
  const baseLng = Number(parsed.trailheadLng) || 129.0756;
  const seenCoords = new Set();
  const usedPhotos = [];

  const rawSpots = Array.isArray(parsed.spots) ? parsed.spots : [];
  const spots = [];
  for (let idx = 0; idx < rawSpots.length; idx += 1) {
    const s = rawSpots[idx];
    const name = String(s.name || '').trim();
    const era = String(s.era || '').trim();
    const summary = String(s.summary || '').trim();
    const approachCue = String(s.approachCue || '').trim();

    let lat = Number(s.lat);
    let lng = Number(s.lng);
    if (!Number.isFinite(lat) || lat === 0) lat = baseLat + idx * 0.0014;
    if (!Number.isFinite(lng) || lng === 0) lng = baseLng + idx * 0.0016;

    let coordKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    let bump = 1;
    while (seenCoords.has(coordKey)) {
      lat = lat + 0.0011 * bump;
      lng = lng + 0.0013 * bump;
      coordKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
      bump += 1;
    }
    seenCoords.add(coordKey);

    const foundPhoto = await fetchRealSpotPhotoCandidates({
      name,
      region: regionName,
      era,
      summary,
      approachCue,
      excludeUrls: usedPhotos,
      fallbackIndex: idx,
    });
    usedPhotos.push(foundPhoto.imageUrl);

    spots.push({
      name,
      era,
      summary,
      approachCue,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      imageUrl: foundPhoto.imageUrl,
    });
  }

  const coverFound = await fetchRealSpotPhotoCandidates({
    query: `${regionName} ${titleStr}`.trim(),
    name: titleStr,
    region: regionName,
    summary: String(parsed.subtitle || ''),
    excludeUrls: [],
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

// 6. Gemini 무료 티어 시나리오 생성 함수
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
  if (!geminiApiKey) {
    throw new Error('.env.local에 GEMINI_API_KEY가 설정되어 있지 않습니다.');
  }
  const chosenModel = FREE_GEMINI_MODELS.has(model) ? model : 'gemini-3.1-flash-lite';
  const personaDesc = PERSONA_GUIDES[persona] || PERSONA_GUIDES.story;
  const lengthSpec = LENGTH_GUIDES[lengthMode] || LENGTH_GUIDES.medium;
  const toneDesc = TONE_GUIDES[toneMode] || TONE_GUIDES.calm;

  const systemInstruction = [
    '당신은 한국 문화유산 및 현장 도보 코스 오디오 도슨트 시나리오 작가입니다.',
    'TTS(음성 합성)로 자연스럽게 읽히도록 구두점과 호흡을 살려 한국어로 작성하세요.',
    '마크다운 기호(*, #, **, -)나 이모지, 괄호 주석은 쓰지 말고 순수 구어체 문장으로 작성하세요.',
    '반드시 요청한 JSON 스키마로만 응답하세요.',
  ].join('\n');

  const prompt = [
    `코스: ${courseTitle || ''} (지역: ${region || ''}, 테마: ${theme || ''})`,
    `지점명: ${pointName || ''}`,
    era ? `시대: ${era}` : '',
    designation ? `지정/분류: ${designation}` : '',
    summary ? `개요/특징: ${summary}` : '',
    approachCue ? `도착/관람 포인트: ${approachCue}` : '',
    `페르소나(${persona}): ${personaDesc}`,
    `말투 및 톤: ${toneDesc}`,
    existingTitle || existingBody
      ? `기존 해설 참고:\n- 제목: ${existingTitle}\n- 본문: ${existingBody}`
      : '',
    includeWalk && (existingWalkTitle || existingWalkBody)
      ? `기존 이동 멘트 참고:\n- 제목: ${existingWalkTitle}\n- 본문: ${existingWalkBody}`
      : '',
    `요구사항:\n1) title: 지점 해설 소제목 (15~30자 내외)\n2) body: 현장 오디오 해설 본문 (${lengthSpec.bodyRule})${
      includeWalk
        ? `\n3) walkTitle: 다음 지점으로 이동할 때 들려줄 멘트 제목 (12~25자 내외)\n4) walkBody: 이동 중 걷는 감각과 다음 길목으로 이어지는 멘트 (${lengthSpec.walkRule})`
        : ''
    }`,
    extraInstruction ? `추가 지시사항: ${extraInstruction}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const responseSchema = {
    type: 'OBJECT',
    properties: {
      title: { type: 'STRING' },
      body: { type: 'STRING' },
      ...(includeWalk
        ? {
            walkTitle: { type: 'STRING' },
            walkBody: { type: 'STRING' },
          }
        : {}),
    },
    required: includeWalk ? ['title', 'body', 'walkTitle', 'walkBody'] : ['title', 'body'],
  };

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
        temperature: 0.7,
        responseMimeType: 'application/json',
        responseSchema,
      },
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMsg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini API 오류 (${chosenModel}): ${apiMsg}`);
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('Gemini 응답에서 시나리오 텍스트를 받지 못했습니다.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    parsed = JSON.parse(cleaned);
  }

  return {
    title: String(parsed.title || '').trim(),
    body: String(parsed.body || '').trim(),
    walkTitle: includeWalk ? String(parsed.walkTitle || '').trim() : '',
    walkBody: includeWalk ? String(parsed.walkBody || '').trim() : '',
  };
}

// 7. 코스 및 스팟 DB 업서트 / 삭제 공통 함수
async function persistCourseBundleToDb(bundle) {
  const { course, intro, stops } = bundle;
  const firstStopLat = Number(stops?.[0]?.coords?.latitude ?? stops?.[0]?.lat);
  const firstStopLng = Number(stops?.[0]?.coords?.longitude ?? stops?.[0]?.lng);
  const lat = Number(course.trailheadCoords?.latitude ?? (Number.isFinite(firstStopLat) ? firstStopLat : 35.1796));
  const lng = Number(course.trailheadCoords?.longitude ?? (Number.isFinite(firstStopLng) ? firstStopLng : 129.0756));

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
    trailhead_lat: Number.isFinite(lat) ? lat : 35.1796,
    trailhead_lng: Number.isFinite(lng) ? lng : 129.0756,
    intro_json: intro,
    is_published: true,
  });
  if (cErr) throw new Error(`courses 업서트 실패: ${cErr.message}`);

  const { data: existingSpots, error: qErr } = await supabase
    .from('heritage_spots')
    .select('id, scripts_json, walking_interlude_json, audio_urls_json')
    .eq('course_id', course.id);
  if (qErr) throw new Error(`heritage_spots 조회 실패: ${qErr.message}`);

  const existingSpotMap = new Map((existingSpots || []).map((r) => [r.id, r]));
  const seenCoords = new Set();

  const spotPayloads = (stops || []).map((s, idx) => {
    const prevRow = existingSpotMap.get(s.id);
    let sLat = Number(s.coords?.latitude ?? s.lat ?? (lat + idx * 0.0014));
    let sLng = Number(s.coords?.longitude ?? s.lng ?? (lng + idx * 0.0016));
    if (!Number.isFinite(sLat)) sLat = lat + idx * 0.0014;
    if (!Number.isFinite(sLng)) sLng = lng + idx * 0.0016;

    let key = `${sLat.toFixed(5)},${sLng.toFixed(5)}`;
    let step = 1;
    while (seenCoords.has(key)) {
      sLat = sLat + 0.0011 * step;
      sLng = sLng + 0.0013 * step;
      key = `${sLat.toFixed(5)},${sLng.toFixed(5)}`;
      step += 1;
    }
    seenCoords.add(key);

    const spotName = s.name || `스팟 ${idx + 1}`;
    return {
      id: s.id,
      course_id: course.id,
      order_num: Number(s.order) || idx + 1,
      name: spotName,
      hanja: s.hanja || '',
      designation: s.designation || '',
      era: s.era || '',
      lat: Number(sLat.toFixed(6)),
      lng: Number(sLng.toFixed(6)),
      trigger_radius_meters: Number(s.triggerRadiusMeters) || 30,
      walk_minutes_from_prev: Number(s.walkMinutesFromPrev) || 5,
      summary: s.summary || '',
      approach_cue: s.approachCue || '',
      image_url: s.imageUrl || getDefaultSpotPhoto(idx, spotName),
      image_caption: s.imageCaption || '',
      aliases: Array.isArray(s.aliases) ? s.aliases : [],
      scripts_json: s.scripts || prevRow?.scripts_json || {},
      walking_interlude_json:
        s.walkingInterlude !== undefined
          ? s.walkingInterlude
          : (prevRow?.walking_interlude_json ?? null),
      checklist_json: Array.isArray(s.checklist) ? s.checklist : [],
      faqs_json: Array.isArray(s.faqs) ? s.faqs : [],
      audio_urls_json: prevRow?.audio_urls_json ?? s.audioUrls ?? {},
      next_id: s.nextId ?? null,
    };
  });

  if (spotPayloads.length > 0) {
    const activeIds = spotPayloads.map((p) => p.id);
    const { data: currentRows } = await supabase
      .from('heritage_spots')
      .select('id')
      .eq('course_id', course.id);
    const removedIds = (currentRows || [])
      .map((r) => r.id)
      .filter((id) => !activeIds.includes(id));
    if (removedIds.length > 0) {
      const { error: delSpotsErr } = await supabase
        .from('heritage_spots')
        .delete()
        .in('id', removedIds);
      if (delSpotsErr) throw new Error(`삭제된 스팟 정리 실패: ${delSpotsErr.message}`);
    }

    const { error: sErr } = await supabase.from('heritage_spots').upsert(spotPayloads);
    if (sErr) throw new Error(`heritage_spots 업서트 실패: ${sErr.message}`);
  }

  return existingSpotMap;
}

async function deleteCourseFromDb(courseId) {
  const { error: spErr } = await supabase
    .from('heritage_spots')
    .delete()
    .eq('course_id', courseId);
  if (spErr) throw new Error(`heritage_spots 삭제 실패: ${spErr.message}`);

  const { error: cErr } = await supabase
    .from('courses')
    .delete()
    .eq('id', courseId);
  if (cErr) throw new Error(`courses 삭제 실패: ${cErr.message}`);
}

// 8. HTTP 유틸리티
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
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
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} 시간 초과 (${ms}ms)`)), ms)
    ),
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
    .tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 8px;
    }
    .tab-btn {
      background: #e2e8f0;
      color: #334155;
      border: none;
      padding: 10px 18px;
      border-radius: 10px 10px 0 0;
      font-weight: 700;
      font-size: 0.94rem;
      cursor: pointer;
    }
    .tab-btn.active {
      background: #2563eb;
      color: #ffffff;
    }
    .stepper {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 14px;
    }
    .step-chip {
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #475569;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
    }
    .step-chip.active {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px;
      margin-bottom: 16px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
    }
    .concept-box {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 10px;
      padding: 14px;
      margin-bottom: 16px;
    }
    .section-title {
      font-size: 0.86rem;
      font-weight: 800;
      color: #334155;
      margin-bottom: 12px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 12px;
    }
    .photo-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 8px;
      flex-wrap: wrap;
    }
    .photo-row input[type="text"] {
      flex: 1;
      min-width: 200px;
    }
    .thumb {
      width: 140px;
      height: 88px;
      object-fit: cover;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      background: #e2e8f0;
      margin-top: 8px;
      display: block;
    }
    .photo-picker-wrap {
      margin-top: 10px;
      padding: 10px;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
    }
    .photo-picker-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-size: 0.8rem;
      font-weight: 700;
      color: #334155;
    }
    .photo-picker-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
      gap: 8px;
    }
    .photo-candidate {
      border: 2px solid #cbd5e1;
      border-radius: 8px;
      background: #ffffff;
      padding: 4px;
      cursor: pointer;
      text-align: left;
      transition: border-color 0.15s, transform 0.15s;
    }
    .photo-candidate:hover {
      border-color: #2563eb;
      transform: translateY(-1px);
    }
    .photo-candidate.selected {
      border-color: #059669;
      background: #ecfdf5;
    }
    .photo-candidate img {
      width: 100%;
      height: 76px;
      object-fit: cover;
      border-radius: 6px;
      display: block;
      background: #e2e8f0;
    }
    .photo-candidate-cap {
      margin-top: 4px;
      font-size: 0.72rem;
      color: #475569;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    label {
      display: block;
      font-size: 0.82rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 5px;
    }
    select, input[type="number"], input[type="text"], textarea {
      width: 100%;
      padding: 9px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.9rem;
      background: #ffffff;
      color: #0f172a;
      font-family: inherit;
    }
    textarea {
      resize: vertical;
      line-height: 1.5;
    }
    .voice-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .voice-row select {
      flex: 1;
      min-width: 0;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      align-items: center;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid #f1f5f9;
    }
    button {
      background: #2563eb;
      color: #ffffff;
      border: none;
      padding: 9px 14px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      font-size: 0.88rem;
      white-space: nowrap;
    }
    button:hover { background: #1d4ed8; }
    button.secondary { background: #475569; }
    button.secondary:hover { background: #334155; }
    button.emerald { background: #059669; }
    button.emerald:hover { background: #047857; }
    button.amber { background: #d97706; }
    button.amber:hover { background: #b45309; }
    button.danger { background: #dc2626; }
    button.danger:hover { background: #b91c1c; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .badge {
      font-size: 0.78rem;
      padding: 4px 10px;
      border-radius: 999px;
      background: #e2e8f0;
      color: #334155;
      font-weight: 600;
    }
    .badge.done { background: #dcfce7; color: #166534; }
    .spot-item { border-top: 1px solid #e2e8f0; padding: 16px 0; }
    .spot-item:first-child { border-top: none; padding-top: 0; }
    .spot-item:last-child { padding-bottom: 0; }
    .spot-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 8px;
    }
    .walk-box {
      margin-top: 10px;
      padding: 10px;
      border-radius: 8px;
      background: #f8fafc;
      border: 1px dashed #cbd5e1;
    }
    .script-preview {
      margin-top: 8px;
      font-size: 0.87rem;
      background: #f1f5f9;
      padding: 10px 12px;
      border-radius: 8px;
      white-space: pre-wrap;
      line-height: 1.55;
      color: #1e293b;
    }
    .meta { font-size: 0.78rem; color: #64748b; }
    .error-box {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #991b1b;
      padding: 12px;
      border-radius: 8px;
      font-size: 0.88rem;
      white-space: pre-wrap;
    }
    .hidden { display: none; }
    #log {
      background: #0f172a;
      color: #e2e8f0;
      padding: 12px;
      border-radius: 8px;
      font-family: Consolas, Monaco, monospace;
      font-size: 0.82rem;
      max-height: 220px;
      overflow-y: auto;
      white-space: pre-wrap;
      line-height: 1.45;
    }
    audio { height: 34px; margin-top: 10px; width: 100%; }
  </style>
</head>
<body>
  <h1>🎙️ 도슨트 코스 빌더 & TTS 스튜디오</h1>

  <div class="tabs">
    <button id="tabCourseBtn" class="tab-btn active" type="button">1. 코스 생성 (순차 진행)</button>
    <button id="tabManageBtn" class="tab-btn" type="button">2. 코스 수정/삭제 (DB 반영)</button>
    <button id="tabTtsBtn" class="tab-btn" type="button">3. TTS 설정 및 생성</button>
  </div>

  <!-- 탭 1: 코스 생성 -->
  <div id="courseBuilderView">
    <div class="stepper">
      <button id="step1Btn" class="step-chip active" type="button">① 코스명 및 기본정보</button>
      <button id="step2Btn" class="step-chip" type="button">② 스팟·좌표 및 실사 사진 설정</button>
      <button id="step3Btn" class="step-chip" type="button">③ 시나리오 설정 및 DB 저장</button>
    </div>

    <div id="step1Panel" class="card">
      <div class="concept-box">
        <div class="section-title" style="color:#166534;margin-bottom:8px;">✨ 컨셉만 적으면 코스명, 스팟별 위치 좌표, 네이버 실사 사진을 함께 가져옵니다</div>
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
            <button id="generateConceptOutlineBtn" class="emerald" type="button" style="width:100%;">✨ 컨셉으로 코스·좌표·실사 자동 생성</button>
          </div>
        </div>
      </div>

      <div class="section-title">1단계 · 코스명, 기본 정보 및 대표 사진</div>
      <div class="grid-2">
        <div>
          <label for="builderTitleInput">코스명 (필수)</label>
          <input id="builderTitleInput" type="text" placeholder="예: 동래읍성 성곽길 도보 코스" />
        </div>
        <div>
          <label for="builderIdInput">코스 ID (영문·숫자·하이픈 권장, 한글은 자동 변환됨)</label>
          <input id="builderIdInput" type="text" placeholder="비워두면 코스명 기준으로 자동 생성됩니다" />
        </div>
        <div>
          <label for="builderSubtitleInput">부제</label>
          <input id="builderSubtitleInput" type="text" placeholder="예: 천년 성곽의 흔적을 따라 걷는 길" />
        </div>
        <div>
          <label for="builderRegionInput">지역</label>
          <input id="builderRegionInput" type="text" value="부산 동래구" />
        </div>
        <div>
          <label for="builderThemeInput">테마</label>
          <input id="builderThemeInput" type="text" value="역사·문화유산 도보" />
        </div>
        <div>
          <label for="builderWalkMinutesInput">예상 소요 시간 (분)</label>
          <input id="builderWalkMinutesInput" type="number" min="5" max="600" value="60" />
        </div>
      </div>

      <div style="margin-top:14px;">
        <label for="builderCoverImageInput">코스 대표 사진 (실사 검색 후 선택 · 업로드)</label>
        <div class="photo-row">
          <input id="builderCoverImageInput" type="text" placeholder="대표 사진 URL을 입력하거나 실사 검색을 누르세요." />
          <input id="builderCoverFileInput" type="file" accept="image/*" style="display:none;" />
          <button id="searchCourseCoverBtn" class="emerald" type="button">🌐 코스 실사 검색</button>
          <button id="uploadCourseCoverBtn" class="secondary" type="button">📷 사진 업로드</button>
          <button id="resetCourseCoverBtn" class="secondary" type="button">기본 사진 복원</button>
        </div>
        <img id="builderCoverPreview" class="thumb" alt="코스 대표 사진 미리보기" />
        <div id="builderCoverPickerWrap" class="photo-picker-wrap hidden"></div>
      </div>

      <div class="toolbar">
        <button id="resetBuilderBtn" class="secondary" type="button">새 코스로 초기화</button>
        <button id="goStep2Btn" type="button">다음: ② 스팟·좌표 및 실사 사진 설정 →</button>
      </div>
    </div>

    <div id="step2Panel" class="card hidden">
      <div class="section-title">2단계 · 코스("<span id="step2CourseTitleLabel"></span>")의 스팟, 위·경도 좌표 및 실사 사진을 확인·선택하세요</div>
      <div id="builderSpotsList"></div>
      <div class="toolbar">
        <button id="addSpotBtn" class="emerald" type="button">+ 스팟 추가</button>
        <button id="backStep1Btn" class="secondary" type="button">← ① 코스명 설정</button>
        <button id="goStep3Btn" type="button">다음: ③ 시나리오 설정 →</button>
      </div>
    </div>

    <div id="step3Panel" class="card hidden">
      <div class="section-title">3단계 · 코스("<span id="step3CourseTitleLabel"></span>") 시나리오 생성·수정 및 DB 저장</div>
      <div class="grid">
        <div>
          <label for="builderPersonaSelect">페르소나</label>
          <select id="builderPersonaSelect">
            <option value="story">story (스토리텔링)</option>
            <option value="kids">kids (어린이)</option>
            <option value="architecture">architecture (건축/해설)</option>
            <option value="travelogue">travelogue (기행문)</option>
          </select>
        </div>
        <div>
          <label for="builderModelSelect">Gemini 모델 (무료 티어)</label>
          <select id="builderModelSelect">
            <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (무료 · 고쿼터)</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (무료)</option>
            <option value="gemini-3.6-flash">gemini-3.6-flash (무료 · 고품질)</option>
          </select>
        </div>
        <div>
          <label for="builderLengthSelect">해설 길이</label>
          <select id="builderLengthSelect">
            <option value="short">짧게 (200~300자 · 핵심 요약)</option>
            <option value="medium" selected>보통 (400~600자 · 표준 도슨트)</option>
            <option value="long">길게 (700~1,000자 · 상세 해설)</option>
          </select>
        </div>
        <div>
          <label for="builderToneSelect">말투 / 톤</label>
          <select id="builderToneSelect">
            <option value="calm" selected>차분하고 깊이 있는 도슨트 톤</option>
            <option value="warm">따뜻하고 감성적인 이야기꾼 톤</option>
            <option value="friendly">친근하고 대화하듯 편안한 톤</option>
            <option value="documentary">담백하고 객관적인 다큐멘터리 톤</option>
            <option value="poetic">여운과 풍경을 살린 서정적 톤</option>
          </select>
        </div>
      </div>

      <div style="margin-top:12px;">
        <label for="builderExtraPromptInput">추가 지시사항 (선택)</label>
        <input id="builderExtraPromptInput" type="text" placeholder="예: 현장 관람 동선을 먼저 짚고, 어려운 한자어는 쉽게 풀어서 설명해 주세요." />
      </div>

      <div id="builderScenariosList" style="margin-top:14px;"></div>

      <div class="toolbar">
        <button id="backStep2Btn" class="secondary" type="button">← ② 스팟·좌표 및 실사 사진 설정</button>
        <button id="generateAllBuilderBtn" class="emerald" type="button">전체 스팟 시나리오 AI 생성</button>
        <button id="saveCourseToDbBtn" type="button">코스·좌표·사진·시나리오 DB 저장</button>
        <button id="goTtsAfterSaveBtn" class="secondary" type="button">TTS 설정 탭으로 이동 →</button>
      </div>
    </div>
  </div>

  <!-- 탭 2: 코스 수정/삭제 (DB 반영) -->
  <div id="courseManageView" class="hidden">
    <div class="card">
      <div class="section-title">코스 선택 및 DB 수정 / 삭제</div>
      <div class="grid-2">
        <div>
          <label for="manageCourseSelect">수정 또는 삭제할 코스 선택</label>
          <select id="manageCourseSelect">
            <option value="">코스를 불러오는 중...</option>
          </select>
        </div>
        <div style="display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;">
          <button id="reloadManageBtn" class="secondary" type="button">목록 새로고침</button>
          <button id="saveEditedCourseBtn" class="emerald" type="button">수정 내용 DB 저장</button>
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

        <div class="section-title" style="margin-top:18px;">스팟 목록 수정 (좌표·특성별 실사 사진·해설)</div>
        <div id="manageSpotsList"></div>
        <div class="toolbar">
          <button id="manageAddSpotBtn" class="emerald" type="button">+ 스팟 추가</button>
          <button id="saveEditedCourseBtnBottom" class="emerald" type="button">수정 내용 DB 저장</button>
        </div>
      </div>
    </div>
  </div>

  <!-- 탭 3: TTS 설정 및 생성 -->
  <div id="ttsStudioView" class="hidden">
    <div class="card">
      <div class="grid">
        <div>
          <label for="courseSelect">코스 선택</label>
          <select id="courseSelect">
            <option value="">코스를 불러오는 중...</option>
          </select>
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
            <select id="voiceSelect">
              <option value="ko-KR-Neural2-B">ko-KR-Neural2-B (불러오는 중...)</option>
            </select>
            <button id="previewVoiceBtn" class="secondary" type="button">▶ 미리듣기</button>
          </div>
        </div>

        <div>
          <label for="rateInput">말하기 속도 (0.7 ~ 1.3)</label>
          <input id="rateInput" type="number" step="0.05" min="0.7" max="1.3" value="1.0" />
        </div>
      </div>

      <div id="voicePlayerBox"></div>

      <div class="toolbar">
        <label style="display:flex;align-items:center;gap:6px;margin:0;cursor:pointer;">
          <input type="checkbox" id="overwriteCheck" /> 기존 업로드 음성 덮어쓰기
        </label>
        <button id="reloadCoursesBtn" class="secondary" type="button">코스 새로고침</button>
        <button id="fetchVoicesBtn" class="secondary" type="button">GCP ko-KR 무료 보이스 동기화</button>
        <span id="charSummary" class="badge">총 0자</span>
        <button id="selectAllBtn" class="secondary" type="button">전체 선택/해제</button>
        <button id="uploadBtn" type="button">선택 항목 생성 및 Supabase 업로드</button>
      </div>
    </div>

    <div class="card">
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
let currentStep = 1;
let editingBundle = null;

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
  const ascii = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (ascii) return ascii;
  return 'course-' + fnv1aHashHex(raw || String(Date.now()));
}

function svgToBase64Url(svgStr) {
  const bytes = new TextEncoder().encode(svgStr);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return 'data:image/svg+xml;base64,' + btoa(bin);
}

function makeDefaultSpotPhoto(index, label) {
  const pal = SPOT_PALETTE[index % SPOT_PALETTE.length];
  const safeLabel = String(label || ('SPOT ' + (index + 1)))
    .replace(/[<>&"]/g, '')
    .slice(0, 26);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">' +
    '<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="' + pal.bg1 + '"/><stop offset="100%" stop-color="' + pal.bg2 + '"/></linearGradient></defs>' +
    '<rect width="640" height="400" fill="url(#s)"/>' +
    '<rect x="36" y="36" width="568" height="328" rx="18" fill="none" stroke="#ffffff" stroke-opacity="0.24" stroke-width="2"/>' +
    '<text x="64" y="108" fill="#fde68a" font-size="20" font-weight="bold" font-family="sans-serif">' + pal.tag + ' #' + (index + 1) + '</text>' +
    '<text x="64" y="192" fill="#ffffff" font-size="32" font-weight="bold" font-family="sans-serif">' + safeLabel + '</text>' +
    '<text x="64" y="242" fill="#e2e8f0" font-size="18" font-family="sans-serif">Default Spot Photo - Edit URL or Upload</text>' +
    '</svg>';
  return svgToBase64Url(svg);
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
      lat = lat + 0.0011 * bump;
      lng = lng + 0.0013 * bump;
      key = lat.toFixed(5) + ',' + lng.toFixed(5);
      bump += 1;
    }
    seen.add(key);
    sp.lat = Number(lat.toFixed(6));
    sp.lng = Number(lng.toFixed(6));
  });
}

let builderState = createFreshBuilderState();

function createFreshBuilderState() {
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
    spots: [
      {
        id: 'spot-1',
        name: '',
        era: '',
        designation: '',
        summary: '',
        approachCue: '',
        imageUrl: makeDefaultSpotPhoto(0, 'SPOT 1'),
        photoCandidates: [],
        lat: 35.2112,
        lng: 129.0834,
        scripts: {
          story: { title: '', body: '' },
          kids: { title: '', body: '' },
          architecture: { title: '', body: '' },
          travelogue: { title: '', body: '' },
        },
        walkingInterlude: { title: '', body: '' },
      },
    ],
  };
}

const logEl = document.getElementById('log');
const tabCourseBtn = document.getElementById('tabCourseBtn');
const tabManageBtn = document.getElementById('tabManageBtn');
const tabTtsBtn = document.getElementById('tabTtsBtn');
const courseBuilderView = document.getElementById('courseBuilderView');
const courseManageView = document.getElementById('courseManageView');
const ttsStudioView = document.getElementById('ttsStudioView');

const step1Btn = document.getElementById('step1Btn');
const step2Btn = document.getElementById('step2Btn');
const step3Btn = document.getElementById('step3Btn');
const step1Panel = document.getElementById('step1Panel');
const step2Panel = document.getElementById('step2Panel');
const step3Panel = document.getElementById('step3Panel');
const conceptInput = document.getElementById('conceptInput');
const conceptSpotCountInput = document.getElementById('conceptSpotCountInput');
const conceptModelSelect = document.getElementById('conceptModelSelect');
const generateConceptOutlineBtn = document.getElementById('generateConceptOutlineBtn');
const builderTitleInput = document.getElementById('builderTitleInput');
const builderIdInput = document.getElementById('builderIdInput');
const builderSubtitleInput = document.getElementById('builderSubtitleInput');
const builderRegionInput = document.getElementById('builderRegionInput');
const builderThemeInput = document.getElementById('builderThemeInput');
const builderWalkMinutesInput = document.getElementById('builderWalkMinutesInput');
const builderCoverImageInput = document.getElementById('builderCoverImageInput');
const builderCoverFileInput = document.getElementById('builderCoverFileInput');
const searchCourseCoverBtn = document.getElementById('searchCourseCoverBtn');
const uploadCourseCoverBtn = document.getElementById('uploadCourseCoverBtn');
const resetCourseCoverBtn = document.getElementById('resetCourseCoverBtn');
const builderCoverPreview = document.getElementById('builderCoverPreview');
const builderCoverPickerWrap = document.getElementById('builderCoverPickerWrap');
const builderSpotsList = document.getElementById('builderSpotsList');
const builderScenariosList = document.getElementById('builderScenariosList');
const builderPersonaSelect = document.getElementById('builderPersonaSelect');
const builderModelSelect = document.getElementById('builderModelSelect');
const builderLengthSelect = document.getElementById('builderLengthSelect');
const builderToneSelect = document.getElementById('builderToneSelect');
const builderExtraPromptInput = document.getElementById('builderExtraPromptInput');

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

const courseSelect = document.getElementById('courseSelect');
const personaSelect = document.getElementById('personaSelect');
const voiceSelect = document.getElementById('voiceSelect');
const previewVoiceBtn = document.getElementById('previewVoiceBtn');
const voicePlayerBox = document.getElementById('voicePlayerBox');
const rateInput = document.getElementById('rateInput');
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
  titleEl.textContent = '검색된 사진 ' + candidates.length + '장 중 원하는 사진을 클릭해 선택하세요:';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'secondary';
  closeBtn.style.cssText = 'padding:4px 8px;font-size:0.74rem;';
  closeBtn.textContent = '닫기';
  closeBtn.addEventListener('click', () => {
    containerEl.classList.add('hidden');
  });

  head.appendChild(titleEl);
  head.appendChild(closeBtn);
  containerEl.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'photo-picker-grid';

  candidates.forEach((cand, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    const isSel = selectedUrl && cand.url === selectedUrl;
    card.className = 'photo-candidate' + (isSel ? ' selected' : '');

    const img = document.createElement('img');
    img.src = cand.thumbUrl || cand.url;
    img.alt = cand.title || ('후보 ' + (idx + 1));
    img.onerror = () => {
      if (cand.url && img.src !== cand.url) {
        img.src = cand.url;
      }
    };

    const cap = document.createElement('div');
    cap.className = 'photo-candidate-cap';
    cap.title = cand.title || cand.url;
    cap.textContent = (idx + 1) + '. ' + (cand.title || '사진 후보');

    card.appendChild(img);
    card.appendChild(cap);
    card.addEventListener('click', () => {
      onSelectUrl(cand.url);
      renderCandidatePicker(containerEl, candidates, cand.url, onSelectUrl);
    });

    grid.appendChild(card);
  });

  containerEl.appendChild(grid);
}

async function lookupRealSpotPhotoCandidates(payload) {
  const res = await fetch('/api/photo/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || '실사 사진 검색 실패');
  return {
    imageUrl: data.imageUrl,
    candidates: Array.isArray(data.candidates) ? data.candidates : [],
  };
}

async function uploadImageFileToServer(file, folderPrefix) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/image/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || 'image/jpeg',
            dataUrl: reader.result,
            folderPrefix: folderPrefix || 'images',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || '이미지 업로드 실패');
        resolve(data.publicUrl);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.readAsDataURL(file);
  });
}

function applyBuilderCoverSelection(url) {
  builderState.coverImageUrl = url;
  builderCoverImageInput.value = url;
  updatePreviewImage(builderCoverPreview, url, DEFAULT_COURSE_COVER);
}

builderCoverImageInput.addEventListener('input', () => {
  builderState.coverImageUrl = builderCoverImageInput.value.trim();
  updatePreviewImage(builderCoverPreview, builderState.coverImageUrl, DEFAULT_COURSE_COVER);
});

searchCourseCoverBtn.addEventListener('click', async () => {
  syncStep1FromInputs();
  const q = ((builderState.region ? builderState.region + ' ' : '') + (builderState.title || '문화유산')).trim();
  searchCourseCoverBtn.disabled = true;
  appendLog('[코스 실사 검색] "' + q + '" 후보 사진 조회 중...');
  try {
    const found = await lookupRealSpotPhotoCandidates({
      query: q,
      name: builderState.title,
      region: builderState.region,
      summary: builderState.subtitle,
    });
    builderState.coverCandidates = found.candidates;
    if (!builderState.coverImageUrl || builderState.coverImageUrl === DEFAULT_COURSE_COVER) {
      applyBuilderCoverSelection(found.imageUrl);
    }
    renderCandidatePicker(
      builderCoverPickerWrap,
      builderState.coverCandidates,
      builderState.coverImageUrl,
      (chosenUrl) => {
        applyBuilderCoverSelection(chosenUrl);
        appendLog('[대표 사진 선택됨] 코스 대표 사진이 변경되었습니다.');
      }
    );
    appendLog('[코스 실사 검색 완료] 후보 ' + builderState.coverCandidates.length + '장 표시됨.');
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    searchCourseCoverBtn.disabled = false;
  }
});

resetCourseCoverBtn.addEventListener('click', () => {
  builderState.coverImageUrl = DEFAULT_COURSE_COVER;
  builderState.coverCandidates = [];
  builderCoverImageInput.value = DEFAULT_COURSE_COVER;
  updatePreviewImage(builderCoverPreview, DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  builderCoverPickerWrap.classList.add('hidden');
  appendLog('[기본 사진 복원] 코스 대표 사진을 기본 이미지로 되돌렸습니다.');
});

uploadCourseCoverBtn.addEventListener('click', () => builderCoverFileInput.click());

builderCoverFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  uploadCourseCoverBtn.disabled = true;
  appendLog('[사진 업로드] 코스 대표 사진 업로드 중: ' + file.name);
  try {
    const publicUrl = await uploadImageFileToServer(file, 'course-covers');
    applyBuilderCoverSelection(publicUrl);
    appendLog('[사진 업로드 완료] 코스 대표 사진 URL 반영됨.');
  } catch (err) {
    appendLog('! 코스 대표 사진 업로드 오류: ' + err.message);
  } finally {
    uploadCourseCoverBtn.disabled = false;
    e.target.value = '';
  }
});

function switchMainTab(tab) {
  tabCourseBtn.classList.toggle('active', tab === 'course');
  tabManageBtn.classList.toggle('active', tab === 'manage');
  tabTtsBtn.classList.toggle('active', tab === 'tts');

  courseBuilderView.classList.toggle('hidden', tab !== 'course');
  courseManageView.classList.toggle('hidden', tab !== 'manage');
  ttsStudioView.classList.toggle('hidden', tab !== 'tts');

  if (tab === 'manage') {
    populateManageSelect(editingBundle?.course?.id || courseSelect.value);
  }
}

tabCourseBtn.addEventListener('click', () => switchMainTab('course'));
tabManageBtn.addEventListener('click', () => switchMainTab('manage'));
tabTtsBtn.addEventListener('click', () => switchMainTab('tts'));

function syncStep1FromInputs() {
  builderState.title = builderTitleInput.value.trim();
  const rawId = builderIdInput.value.trim();
  builderState.id = rawId ? slugifyCourseId(rawId) : slugifyCourseId(builderState.title);
  if (rawId && builderState.id !== rawId) {
    builderIdInput.value = builderState.id;
  }
  builderState.subtitle = builderSubtitleInput.value.trim();
  builderState.region = builderRegionInput.value.trim() || '부산';
  builderState.theme = builderThemeInput.value.trim() || '도보 문화유산';
  builderState.totalWalkMinutes = Number(builderWalkMinutesInput.value) || 60;
  builderState.coverImageUrl = builderCoverImageInput.value.trim() || DEFAULT_COURSE_COVER;
}

function applyBuilderStateToStep1Inputs() {
  builderTitleInput.value = builderState.title || '';
  builderIdInput.value = builderState.id || '';
  builderSubtitleInput.value = builderState.subtitle || '';
  builderRegionInput.value = builderState.region || '부산 동래구';
  builderThemeInput.value = builderState.theme || '역사·문화유산 도보';
  builderWalkMinutesInput.value = String(builderState.totalWalkMinutes || 60);
  builderCoverImageInput.value = builderState.coverImageUrl || DEFAULT_COURSE_COVER;
  updatePreviewImage(builderCoverPreview, builderState.coverImageUrl || DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  renderCandidatePicker(
    builderCoverPickerWrap,
    builderState.coverCandidates,
    builderState.coverImageUrl,
    applyBuilderCoverSelection
  );
}

generateConceptOutlineBtn.addEventListener('click', async () => {
  const concept = conceptInput.value.trim();
  if (!concept) {
    return alert('코스 컨셉을 먼저 입력해 주세요.');
  }
  generateConceptOutlineBtn.disabled = true;
  appendLog('[컨셉 코스 생성] AI가 코스명, 스팟별 좌표, 네이버 실사 사진을 생성하는 중...');
  try {
    const res = await fetch('/api/course/outline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        concept,
        spotCount: Number(conceptSpotCountInput.value) || 4,
        model: conceptModelSelect.value,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '컨셉 코스 생성 실패');

    const outline = data.outline;
    const newId = slugifyCourseId(outline.title);
    const mappedSpots = (outline.spots || []).map((s, idx) => {
      const spotName = s.name || ('SPOT ' + (idx + 1));
      const photoUrl = s.imageUrl || makeDefaultSpotPhoto(idx, spotName);
      return {
        id: newId + '-spot-' + (idx + 1),
        name: spotName,
        era: s.era || '',
        designation: '',
        summary: s.summary || '',
        approachCue: s.approachCue || '',
        imageUrl: photoUrl,
        photoCandidates: [],
        lat: Number(s.lat) || (35.2112 + idx * 0.0014),
        lng: Number(s.lng) || (129.0834 + idx * 0.0016),
        scripts: {
          story: { title: '', body: '' },
          kids: { title: '', body: '' },
          architecture: { title: '', body: '' },
          travelogue: { title: '', body: '' },
        },
        walkingInterlude: { title: '', body: '' },
      };
    });
    ensureDistinctSpotCoords(mappedSpots, Number(outline.trailheadLat) || 35.2112, Number(outline.trailheadLng) || 129.0834);

    const coverUrl = outline.coverImageUrl || mappedSpots[0]?.imageUrl || DEFAULT_COURSE_COVER;
    builderState = {
      id: newId,
      title: outline.title,
      subtitle: outline.subtitle,
      region: outline.region,
      theme: outline.theme,
      totalWalkMinutes: outline.totalWalkMinutes || 60,
      trailheadLat: mappedSpots[0]?.lat ?? 35.2112,
      trailheadLng: mappedSpots[0]?.lng ?? 129.0834,
      coverImageUrl: coverUrl,
      coverCandidates: [],
      spots: mappedSpots,
    };
    applyBuilderStateToStep1Inputs();
    appendLog('[컨셉 코스 생성 완료] "' + builderState.title + '" · 대표 실사 및 스팟 ' + builderState.spots.length + '개 실사 사진 반영됨.');
  } catch (e) {
    appendLog('! 컨셉 코스 생성 오류: ' + e.message);
  } finally {
    generateConceptOutlineBtn.disabled = false;
  }
});

function goToStep(stepNum) {
  syncStep1FromInputs();
  if (stepNum >= 2 && !builderState.title) {
    alert('먼저 ① 단계에서 코스명을 입력하거나 컨셉으로 자동 생성해 주세요.');
    currentStep = 1;
  } else {
    currentStep = stepNum;
  }

  step1Btn.classList.toggle('active', currentStep === 1);
  step2Btn.classList.toggle('active', currentStep === 2);
  step3Btn.classList.toggle('active', currentStep === 3);

  step1Panel.classList.toggle('hidden', currentStep !== 1);
  step2Panel.classList.toggle('hidden', currentStep !== 2);
  step3Panel.classList.toggle('hidden', currentStep !== 3);

  document.getElementById('step2CourseTitleLabel').textContent = builderState.title || '(미입력)';
  document.getElementById('step3CourseTitleLabel').textContent = builderState.title || '(미입력)';

  if (currentStep === 2) renderBuilderSpots();
  if (currentStep === 3) renderBuilderScenarios();
}

step1Btn.addEventListener('click', () => goToStep(1));
step2Btn.addEventListener('click', () => goToStep(2));
step3Btn.addEventListener('click', () => goToStep(3));
document.getElementById('goStep2Btn').addEventListener('click', () => goToStep(2));
document.getElementById('backStep1Btn').addEventListener('click', () => goToStep(1));
document.getElementById('goStep3Btn').addEventListener('click', () => goToStep(3));
document.getElementById('backStep2Btn').addEventListener('click', () => goToStep(2));
document.getElementById('goTtsAfterSaveBtn').addEventListener('click', () => switchMainTab('tts'));

document.getElementById('resetBuilderBtn').addEventListener('click', () => {
  builderState = createFreshBuilderState();
  conceptInput.value = '';
  applyBuilderStateToStep1Inputs();
  goToStep(1);
  appendLog('[코스 빌더] 새 코스 입력 폼으로 초기화했습니다.');
});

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

  top.appendChild(titleSpan);
  top.appendChild(delBtn);

  const g = document.createElement('div');
  g.className = 'grid-2';

  const nameInp = document.createElement('input');
  nameInp.type = 'text';
  nameInp.placeholder = '스팟명 (예: 동래읍성 북문)';
  nameInp.value = sp.name || '';
  nameInp.addEventListener('input', (e) => { sp.name = e.target.value; });

  const eraInp = document.createElement('input');
  eraInp.type = 'text';
  eraInp.placeholder = '시대 (예: 조선 후기)';
  eraInp.value = sp.era || '';
  eraInp.addEventListener('input', (e) => { sp.era = e.target.value; });

  const sumInp = document.createElement('input');
  sumInp.type = 'text';
  sumInp.placeholder = '스팟 핵심 요약/특징';
  sumInp.value = sp.summary || '';
  sumInp.addEventListener('input', (e) => { sp.summary = e.target.value; });

  const cueInp = document.createElement('input');
  cueInp.type = 'text';
  cueInp.placeholder = '현장 관람 포인트';
  cueInp.value = sp.approachCue || '';
  cueInp.addEventListener('input', (e) => { sp.approachCue = e.target.value; });

  const latInp = document.createElement('input');
  latInp.type = 'number';
  latInp.step = '0.000001';
  latInp.placeholder = '위도 (lat)';
  latInp.value = String(sp.lat ?? '');
  latInp.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val)) sp.lat = val;
    titleSpan.textContent = '스팟 #' + (idx + 1) + ' (' + sp.lat + ', ' + sp.lng + ')';
  });

  const lngInp = document.createElement('input');
  lngInp.type = 'number';
  lngInp.step = '0.000001';
  lngInp.placeholder = '경도 (lng)';
  lngInp.value = String(sp.lng ?? '');
  lngInp.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    if (Number.isFinite(val)) sp.lng = val;
    titleSpan.textContent = '스팟 #' + (idx + 1) + ' (' + sp.lat + ', ' + sp.lng + ')';
  });

  g.appendChild(nameInp);
  g.appendChild(eraInp);
  g.appendChild(sumInp);
  g.appendChild(cueInp);
  g.appendChild(latInp);
  g.appendChild(lngInp);

  const photoRow = document.createElement('div');
  photoRow.className = 'photo-row';

  const imgUrlInp = document.createElement('input');
  imgUrlInp.type = 'text';
  imgUrlInp.placeholder = '스팟 사진 URL · 특성 실사 검색 후 선택하거나 직접 입력';
  imgUrlInp.value = sp.imageUrl || '';

  const previewImg = document.createElement('img');
  previewImg.className = 'thumb';
  previewImg.alt = (sp.name || ('스팟 ' + (idx + 1))) + ' 사진';
  updatePreviewImage(previewImg, sp.imageUrl, makeDefaultSpotPhoto(idx, sp.name || ('SPOT ' + (idx + 1))));

  const pickerWrap = document.createElement('div');
  pickerWrap.className = 'photo-picker-wrap hidden';

  function selectSpotPhotoUrl(chosenUrl) {
    sp.imageUrl = chosenUrl;
    imgUrlInp.value = chosenUrl;
    updatePreviewImage(previewImg, chosenUrl, makeDefaultSpotPhoto(idx, sp.name || ('SPOT ' + (idx + 1))));
  }

  imgUrlInp.addEventListener('input', (e) => {
    sp.imageUrl = e.target.value.trim();
    updatePreviewImage(previewImg, sp.imageUrl, makeDefaultSpotPhoto(idx, sp.name || ('SPOT ' + (idx + 1))));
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
      const found = await lookupRealSpotPhotoCandidates({
        name: spotLabel,
        region: regionContext || '',
        era: sp.era || '',
        summary: sp.summary || '',
        approachCue: sp.approachCue || '',
      });
      sp.photoCandidates = found.candidates;
      if (!sp.imageUrl || sp.imageUrl.startsWith('data:image/svg+xml')) {
        selectSpotPhotoUrl(found.imageUrl);
      }
      renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, (url) => {
        selectSpotPhotoUrl(url);
        appendLog('[스팟 사진 선택됨] "' + spotLabel + '" 사진이 적용되었습니다.');
      });
      appendLog('[특성 실사 검색 완료] "' + spotLabel + '" 후보 ' + sp.photoCandidates.length + '장 표시됨.');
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
    const defPhoto = makeDefaultSpotPhoto(idx, sp.name || ('SPOT ' + (idx + 1)));
    selectSpotPhotoUrl(defPhoto);
    pickerWrap.classList.add('hidden');
  });

  fileInp.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    upBtn.disabled = true;
    appendLog('[사진 업로드] 스팟 #' + (idx + 1) + ' 사진 업로드 중: ' + file.name);
    try {
      const publicUrl = await uploadImageFileToServer(file, 'spot-photos');
      selectSpotPhotoUrl(publicUrl);
      appendLog('[사진 업로드 완료] 스팟 #' + (idx + 1) + ' 사진 URL 반영됨.');
    } catch (err) {
      appendLog('! 스팟 사진 업로드 오류: ' + err.message);
    } finally {
      upBtn.disabled = false;
      e.target.value = '';
    }
  });

  photoRow.appendChild(imgUrlInp);
  photoRow.appendChild(searchBtn);
  photoRow.appendChild(fileInp);
  photoRow.appendChild(upBtn);
  photoRow.appendChild(restoreBtn);

  box.appendChild(top);
  box.appendChild(g);
  box.appendChild(photoRow);
  box.appendChild(previewImg);
  box.appendChild(pickerWrap);

  if (sp.photoCandidates.length > 0) {
    renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl);
  }

  return box;
}

function renderBuilderSpots() {
  ensureDistinctSpotCoords(builderState.spots, builderState.trailheadLat || 35.2112, builderState.trailheadLng || 129.0834);
  builderSpotsList.innerHTML = '';

  builderState.spots.forEach((sp, idx) => {
    if (!sp.imageUrl) {
      sp.imageUrl = makeDefaultSpotPhoto(idx, sp.name || ('SPOT ' + (idx + 1)));
    }
    const row = createSpotEditorRow(sp, idx, builderState.spots, builderState.region, () => {
      builderState.spots.splice(idx, 1);
      renderBuilderSpots();
    });
    builderSpotsList.appendChild(row);
  });
}

document.getElementById('addSpotBtn').addEventListener('click', async () => {
  const nextIdx = builderState.spots.length + 1;
  const prevSpot = builderState.spots[builderState.spots.length - 1];
  const baseLat = Number(prevSpot?.lat) || builderState.trailheadLat || 35.2112;
  const baseLng = Number(prevSpot?.lng) || builderState.trailheadLng || 129.0834;
  const found = await lookupRealSpotPhotoCandidates({
    name: '스팟 ' + nextIdx,
    region: builderState.region,
    summary: builderState.theme,
    fallbackIndex: nextIdx - 1,
  }).catch(() => ({
    imageUrl: makeDefaultSpotPhoto(nextIdx - 1, 'SPOT ' + nextIdx),
    candidates: [],
  }));

  builderState.spots.push({
    id: (builderState.id || 'course') + '-spot-' + nextIdx + '-' + Date.now().toString().slice(-3),
    name: '',
    era: '',
    designation: '',
    summary: '',
    approachCue: '',
    imageUrl: found.imageUrl,
    photoCandidates: found.candidates,
    lat: Number((baseLat + 0.0014).toFixed(6)),
    lng: Number((baseLng + 0.0016).toFixed(6)),
    scripts: {
      story: { title: '', body: '' },
      kids: { title: '', body: '' },
      architecture: { title: '', body: '' },
      travelogue: { title: '', body: '' },
    },
    walkingInterlude: { title: '', body: '' },
  });
  renderBuilderSpots();
});

function renderBuilderScenarios() {
  const persona = builderPersonaSelect.value;
  builderScenariosList.innerHTML = '';

  builderState.spots.forEach((sp, idx) => {
    if (!sp.scripts) sp.scripts = {};
    if (!sp.scripts[persona]) sp.scripts[persona] = { title: '', body: '' };
    if (!sp.walkingInterlude) sp.walkingInterlude = { title: '', body: '' };

    const sc = sp.scripts[persona];
    const walk = sp.walkingInterlude;

    const item = document.createElement('div');
    item.className = 'spot-item';

    const header = document.createElement('div');
    header.className = 'spot-header';

    const lbl = document.createElement('strong');
    lbl.textContent = (idx + 1) + '. ' + (sp.name || '(스팟명 미입력)') + ' [' + sp.lat + ', ' + sp.lng + ']';

    const genBtn = document.createElement('button');
    genBtn.type = 'button';
    genBtn.className = 'emerald';
    genBtn.textContent = '✨ 시나리오 생성';
    genBtn.addEventListener('click', () => generateBuilderSpotScenario(idx, genBtn));

    header.appendChild(lbl);
    header.appendChild(genBtn);

    const titleInp = document.createElement('input');
    titleInp.type = 'text';
    titleInp.placeholder = '해설 제목';
    titleInp.value = sc.title || '';
    titleInp.style.marginBottom = '6px';
    titleInp.addEventListener('input', (e) => { sc.title = e.target.value; });

    const bodyArea = document.createElement('textarea');
    bodyArea.rows = 4;
    bodyArea.placeholder = '해설 본문';
    bodyArea.value = sc.body || '';
    bodyArea.addEventListener('input', (e) => { sc.body = e.target.value; });

    const walkBox = document.createElement('div');
    walkBox.className = 'walk-box';

    const walkLbl = document.createElement('label');
    walkLbl.textContent = '이동 멘트 (walkingInterlude)';

    const walkTitleInp = document.createElement('input');
    walkTitleInp.type = 'text';
    walkTitleInp.placeholder = '이동 멘트 제목';
    walkTitleInp.value = walk.title || '';
    walkTitleInp.style.marginBottom = '6px';
    walkTitleInp.addEventListener('input', (e) => { walk.title = e.target.value; });

    const walkBodyArea = document.createElement('textarea');
    walkBodyArea.rows = 2;
    walkBodyArea.placeholder = '이동 멘트 본문';
    walkBodyArea.value = walk.body || '';
    walkBodyArea.addEventListener('input', (e) => { walk.body = e.target.value; });

    walkBox.appendChild(walkLbl);
    walkBox.appendChild(walkTitleInp);
    walkBox.appendChild(walkBodyArea);

    item.appendChild(header);
    item.appendChild(titleInp);
    item.appendChild(bodyArea);
    item.appendChild(walkBox);
    builderScenariosList.appendChild(item);
  });
}

builderPersonaSelect.addEventListener('change', () => renderBuilderScenarios());

async function generateBuilderSpotScenario(idx, btnEl) {
  syncStep1FromInputs();
  const sp = builderState.spots[idx];
  if (!sp) return;
  const persona = builderPersonaSelect.value;

  if (btnEl) btnEl.disabled = true;
  appendLog('[빌더 시나리오 생성] ' + (sp.name || ('스팟 ' + (idx + 1))) + ' (' + persona + ') 요청 중...');
  try {
    const res = await fetch('/api/scenario/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseTitle: builderState.title,
        region: builderState.region,
        theme: builderState.theme,
        pointName: sp.name || ('스팟 ' + (idx + 1)),
        era: sp.era || '',
        designation: sp.designation || '',
        summary: sp.summary || '',
        approachCue: sp.approachCue || '',
        persona,
        model: builderModelSelect.value,
        lengthMode: builderLengthSelect.value,
        toneMode: builderToneSelect.value,
        includeWalk: true,
        extraInstruction: builderExtraPromptInput.value.trim(),
        currentDraft: {
          title: sp.scripts?.[persona]?.title || '',
          body: sp.scripts?.[persona]?.body || '',
          walkTitle: sp.walkingInterlude?.title || '',
          walkBody: sp.walkingInterlude?.body || '',
        },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '시나리오 생성 실패');

    sp.scripts[persona] = {
      title: data.scenario.title,
      body: data.scenario.body,
    };
    sp.walkingInterlude = {
      title: data.scenario.walkTitle,
      body: data.scenario.walkBody,
    };
    renderBuilderScenarios();
    appendLog('[빌더 시나리오 생성 완료] ' + (sp.name || ('스팟 ' + (idx + 1))));
  } catch (e) {
    appendLog('! 시나리오 생성 오류: ' + e.message);
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

document.getElementById('generateAllBuilderBtn').addEventListener('click', async () => {
  for (let i = 0; i < builderState.spots.length; i += 1) {
    await generateBuilderSpotScenario(i, null);
  }
});

async function saveBundlePayloadToDb(payload) {
  const res = await fetch('/api/courses/save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'DB 저장 실패');
  return data;
}

document.getElementById('saveCourseToDbBtn').addEventListener('click', async () => {
  syncStep1FromInputs();
  if (!builderState.title) {
    return alert('코스명을 입력해 주세요.');
  }

  ensureDistinctSpotCoords(builderState.spots, builderState.trailheadLat || 35.2112, builderState.trailheadLng || 129.0834);

  const normalizedSpots = builderState.spots.map((s, i) => {
    const spotName = (s.name || ('스팟 ' + (i + 1))).trim();
    return {
      id: s.id || (builderState.id + '-spot-' + (i + 1)),
      order: i + 1,
      name: spotName,
      era: (s.era || '').trim(),
      designation: (s.designation || '').trim(),
      summary: (s.summary || '').trim(),
      approachCue: (s.approachCue || '').trim(),
      imageUrl: (s.imageUrl || '').trim() || makeDefaultSpotPhoto(i, spotName),
      coords: {
        latitude: Number(s.lat),
        longitude: Number(s.lng),
      },
      triggerRadiusMeters: 30,
      walkMinutesFromPrev: i === 0 ? 0 : 5,
      scripts: s.scripts || { story: { title: '', body: '' } },
      walkingInterlude: s.walkingInterlude || null,
    };
  });

  const firstLat = normalizedSpots[0]?.coords?.latitude ?? builderState.trailheadLat ?? 35.2112;
  const firstLng = normalizedSpots[0]?.coords?.longitude ?? builderState.trailheadLng ?? 129.0834;

  const payload = {
    course: {
      id: builderState.id,
      title: builderState.title,
      subtitle: builderState.subtitle,
      region: builderState.region,
      regionCategory: 'busan',
      theme: builderState.theme,
      difficulty: '보통',
      coverImageUrl: (builderState.coverImageUrl || '').trim() || DEFAULT_COURSE_COVER,
      totalWalkMinutes: builderState.totalWalkMinutes,
      trailheadName: normalizedSpots[0]?.name || builderState.title,
      trailheadCoords: { latitude: firstLat, longitude: firstLng },
    },
    intro: {
      id: builderState.id + '-intro',
      name: builderState.title + ' 인트로',
      scripts: {
        story: {
          title: builderState.title + ' 안내',
          body: (builderState.subtitle || builderState.title) + ' 도보 해설을 시작합니다.',
        },
      },
    },
    stops: normalizedSpots,
  };

  appendLog('[DB 저장] 코스 "' + payload.course.title + '" 저장 중...');
  try {
    await saveBundlePayloadToDb(payload);
    appendLog('[DB 저장 완료] ' + payload.course.title + ' (스팟 ' + normalizedSpots.length + '개)');
    await loadCourses(payload.course.id);
  } catch (e) {
    appendLog('! 코스 DB 저장 오류: ' + e.message);
  }
});

// ================= 탭 2: 코스 수정/삭제 로직 =================
function populateManageSelect(preferredId) {
  manageCourseSelect.innerHTML = '';
  if (!coursesData.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '등록된 코스 없음';
    manageCourseSelect.appendChild(opt);
    manageEditorFields.classList.add('hidden');
    return;
  }

  for (const b of coursesData) {
    const opt = document.createElement('option');
    opt.value = b.course.id;
    opt.textContent = (b.course.title || b.course.id) + ' (' + b.course.id + ')';
    manageCourseSelect.appendChild(opt);
  }

  const target = preferredId && coursesData.some((b) => b.course.id === preferredId)
    ? preferredId
    : coursesData[0].course.id;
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

  const coverUrl = found.course.coverImageUrl || DEFAULT_COURSE_COVER;
  editingBundle = {
    course: {
      ...found.course,
      coverImageUrl: coverUrl,
      coverCandidates: [],
      trailheadCoords: { ...(found.course.trailheadCoords || {}) },
    },
    intro: found.intro ? JSON.parse(JSON.stringify(found.intro)) : { id: courseId + '-intro', name: (found.course.title || courseId) + ' 인트로', scripts: {} },
    stops: (found.stops || []).map((s, idx) => {
      const spUrl = s.imageUrl || makeDefaultSpotPhoto(idx, s.name);
      return {
        ...s,
        lat: Number(s.coords?.latitude ?? s.lat ?? 35.1796),
        lng: Number(s.coords?.longitude ?? s.lng ?? 129.0756),
        imageUrl: spUrl,
        photoCandidates: [],
        scripts: s.scripts ? JSON.parse(JSON.stringify(s.scripts)) : { story: { title: '', body: '' } },
        walkingInterlude: s.walkingInterlude ? JSON.parse(JSON.stringify(s.walkingInterlude)) : null,
      };
    }),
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
  appendLog('[대표 실사 검색] "' + q + '" 후보 사진 조회 중...');
  try {
    const found = await lookupRealSpotPhotoCandidates({
      query: q,
      name: titleVal,
      region: regionVal,
      summary: editCourseSubtitleInput.value.trim(),
    });
    editingBundle.course.coverCandidates = found.candidates;
    renderCandidatePicker(
      editCourseCoverPickerWrap,
      editingBundle.course.coverCandidates,
      editCourseCoverInput.value.trim(),
      (chosenUrl) => {
        editingBundle.course.coverImageUrl = chosenUrl;
        editCourseCoverInput.value = chosenUrl;
        updatePreviewImage(editCourseCoverPreview, chosenUrl, DEFAULT_COURSE_COVER);
        appendLog('[대표 사진 선택됨] 수정 화면 대표 사진이 변경되었습니다.');
      }
    );
    appendLog('[대표 실사 검색 완료] 후보 ' + editingBundle.course.coverCandidates.length + '장 표시됨.');
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    editSearchCoverBtn.disabled = false;
  }
});

manageCourseSelect.addEventListener('change', () => {
  loadCourseIntoManageEditor(manageCourseSelect.value);
});

document.getElementById('reloadManageBtn').addEventListener('click', async () => {
  await loadCourses(manageCourseSelect.value);
  populateManageSelect(manageCourseSelect.value);
});

function renderManageSpots() {
  if (!editingBundle) return;
  manageSpotsList.innerHTML = '';
  const regionCtx = editCourseRegionInput.value.trim() || editingBundle.course.region || '';
  editingBundle.stops.forEach((sp, idx) => {
    const row = createSpotEditorRow(sp, idx, editingBundle.stops, regionCtx, () => {
      editingBundle.stops.splice(idx, 1);
      renderManageSpots();
    });
    manageSpotsList.appendChild(row);
  });
}

document.getElementById('manageAddSpotBtn').addEventListener('click', async () => {
  if (!editingBundle) return;
  const nextIdx = editingBundle.stops.length + 1;
  const prev = editingBundle.stops[editingBundle.stops.length - 1];
  const baseLat = Number(prev?.lat) || 35.1796;
  const baseLng = Number(prev?.lng) || 129.0756;
  const regionCtx = editCourseRegionInput.value.trim() || editingBundle.course.region || '';
  const found = await lookupRealSpotPhotoCandidates({
    name: '스팟 ' + nextIdx,
    region: regionCtx,
    summary: editCourseThemeInput.value.trim(),
    fallbackIndex: nextIdx - 1,
  }).catch(() => ({
    imageUrl: makeDefaultSpotPhoto(nextIdx - 1, 'SPOT ' + nextIdx),
    candidates: [],
  }));

  editingBundle.stops.push({
    id: editingBundle.course.id + '-spot-' + nextIdx + '-' + Date.now().toString().slice(-3),
    order: nextIdx,
    name: '',
    era: '',
    designation: '',
    summary: '',
    approachCue: '',
    imageUrl: found.imageUrl,
    photoCandidates: found.candidates,
    lat: Number((baseLat + 0.0014).toFixed(6)),
    lng: Number((baseLng + 0.0016).toFixed(6)),
    scripts: { story: { title: '', body: '' } },
    walkingInterlude: null,
  });
  renderManageSpots();
});

async function handleSaveEditedCourse() {
  if (!editingBundle) return;
  const title = editCourseTitleInput.value.trim();
  if (!title) return alert('코스명을 입력해 주세요.');

  ensureDistinctSpotCoords(editingBundle.stops, 35.1796, 129.0756);

  const normalizedStops = editingBundle.stops.map((s, i) => {
    const spotName = (s.name || ('스팟 ' + (i + 1))).trim();
    return {
      ...s,
      id: s.id || (editingBundle.course.id + '-spot-' + (i + 1)),
      order: i + 1,
      name: spotName,
      imageUrl: (s.imageUrl || '').trim() || makeDefaultSpotPhoto(i, spotName),
      coords: {
        latitude: Number(s.lat),
        longitude: Number(s.lng),
      },
    };
  });

  const payload = {
    course: {
      ...editingBundle.course,
      title,
      subtitle: editCourseSubtitleInput.value.trim(),
      region: editCourseRegionInput.value.trim() || '부산',
      theme: editCourseThemeInput.value.trim() || '도보 문화유산',
      totalWalkMinutes: Number(editCourseWalkMinInput.value) || 60,
      coverImageUrl: (editCourseCoverInput.value || '').trim() || DEFAULT_COURSE_COVER,
      trailheadName: normalizedStops[0]?.name || title,
      trailheadCoords: {
        latitude: normalizedStops[0]?.coords?.latitude ?? 35.1796,
        longitude: normalizedStops[0]?.coords?.longitude ?? 129.0756,
      },
    },
    intro: editingBundle.intro,
    stops: normalizedStops,
  };

  appendLog('[DB 수정 저장] "' + payload.course.title + '" DB 반영 중...');
  try {
    await saveBundlePayloadToDb(payload);
    appendLog('[DB 수정 완료] "' + payload.course.title + '" (' + normalizedStops.length + '개 스팟 반영)');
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
  if (!confirm('코스 "' + targetTitle + '" (' + targetId + ') 와 연결된 스팟을 DB에서 정말 삭제하시겠습니까?')) {
    return;
  }

  appendLog('[DB 삭제] 코스 "' + targetTitle + '" 삭제 요청 중...');
  try {
    const res = await fetch('/api/courses/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId: targetId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'DB 삭제 실패');
    appendLog('[DB 삭제 완료] "' + targetTitle + '" 삭제됨.');
    editingBundle = null;
    await loadCourses();
    populateManageSelect('');
  } catch (e) {
    appendLog('! DB 삭제 오류: ' + e.message);
  }
});

// ================= 탭 3: TTS 스튜디오 로직 =================
function populateVoiceSelect(preferredName) {
  const groupOrder = [
    '무료 · 월 400만자 (Standard / WaveNet)',
    '무료 · 월 100만자 (Neural2)',
    '무료 · 월 100만자 (Chirp 3: HD)',
  ];

  const groups = new Map();
  for (const g of groupOrder) groups.set(g, []);

  for (const v of allVoices) {
    if (!v.group || !groups.has(v.group)) continue;
    groups.get(v.group).push(v);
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
  const exists = [...voiceSelect.options].some((o) => o.value === target);
  voiceSelect.value = exists ? target : (voiceSelect.options[0]?.value || '');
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
  renderSpots();
});

document.getElementById('fetchVoicesBtn').addEventListener('click', async () => {
  appendLog('[보이스 동기화] Google Cloud ko-KR 무료 보이스 목록을 확인하는 중...');
  try {
    const res = await fetch('/api/voices?live=1');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '보이스 조회 실패');
    allVoices = data.voices || [];
    populateVoiceSelect(voiceSelect.value);
    appendLog('[보이스 동기화 완료] 총 ' + allVoices.length + '개 무료 한도 보이스 반영됨.');
  } catch (e) {
    appendLog('! 보이스 동기화 오류: ' + e.message);
  }
});

document.getElementById('reloadCoursesBtn').addEventListener('click', () => {
  appendLog('[코스 새로고침] 코스 목록을 다시 불러옵니다...');
  loadCourses(courseSelect.value);
});

courseSelect.addEventListener('change', () => renderSpots());

function getSelectedBundle() {
  if (!coursesData.length) return null;
  return coursesData.find((b) => b.course.id === courseSelect.value) || coursesData[0];
}

function buildPoints(bundle) {
  const persona = personaSelect.value;
  const intro = bundle.intro || { id: 'intro', name: '인트로', scripts: {} };
  const stops = Array.isArray(bundle.stops) ? bundle.stops : [];
  const points = [intro, ...stops];

  return points.map((pt, idx) => {
    const sc = (pt.scripts && pt.scripts[persona]) || (pt.scripts && pt.scripts.story) || { title: '', body: '' };
    const mainText = (pt.name || '') + '. ' + (sc.title || '') + '. ' + (sc.body || '');
    const walkText = pt.walkingInterlude
      ? ((pt.walkingInterlude.title || '') + '. ' + (pt.walkingInterlude.body || '')).trim()
      : null;
    const lat = pt.coords?.latitude ?? '';
    const lng = pt.coords?.longitude ?? '';
    return {
      id: pt.id,
      isIntro: pt.id === intro.id,
      name: pt.name || pt.id,
      coordsLabel: (lat !== '' && lng !== '') ? (' · 좌표 ' + lat + ', ' + lng) : '',
      imageUrl: pt.imageUrl || (pt.id === intro.id ? (bundle.course?.coverImageUrl || DEFAULT_COURSE_COVER) : makeDefaultSpotPhoto(idx - 1, pt.name)),
      mainText,
      walkText,
      existingAudio: pt.dbAudioUrls || pt.audioUrls || {},
    };
  });
}

function renderSpots() {
  const bundle = getSelectedBundle();
  if (!bundle) {
    spotsContainer.innerHTML = '<div class="error-box">표시할 코스가 없습니다.</div>';
    return;
  }
  const persona = personaSelect.value;
  const items = buildPoints(bundle);
  let totalChars = 0;

  spotsContainer.innerHTML = '';
  items.forEach((item, idx) => {
    const chars = item.mainText.length + (item.walkText ? item.walkText.length : 0);
    totalChars += chars;
    const hasMain = Boolean(item.existingAudio && item.existingAudio[persona]);
    const hasWalk = !item.walkText || Boolean(item.existingAudio && item.existingAudio.walk);
    const isDone = hasMain && hasWalk;
    const prefix = item.isIntro ? '[인트로] ' : (idx + '. ');

    const row = document.createElement('div');
    row.className = 'spot-item';

    const header = document.createElement('div');
    header.className = 'spot-header';

    const lbl = document.createElement('label');
    lbl.style.cssText = 'display:flex;align-items:center;gap:8px;margin:0;font-size:0.95rem;color:#0f172a;cursor:pointer;';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'point-check';
    cb.dataset.id = item.id;
    cb.checked = true;

    const strong = document.createElement('strong');
    strong.textContent = prefix + item.name;

    const badge = document.createElement('span');
    badge.className = 'badge' + (isDone ? ' done' : '');
    badge.textContent = isDone ? '업로드됨' : '미생성';

    lbl.appendChild(cb);
    lbl.appendChild(strong);
    lbl.appendChild(badge);
    header.appendChild(lbl);

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = '글자 수: ' + chars.toLocaleString() + '자' + item.coordsLabel + (item.walkText ? ' (이동 멘트 포함)' : '');

    const previewBox = document.createElement('div');
    previewBox.className = 'script-preview';
    previewBox.textContent = item.mainText + (item.walkText ? '\\n\\n[이동 멘트] ' + item.walkText : '');

    const thumb = document.createElement('img');
    thumb.className = 'thumb';
    thumb.alt = item.name;
    updatePreviewImage(thumb, item.imageUrl, item.isIntro ? DEFAULT_COURSE_COVER : makeDefaultSpotPhoto(idx - 1, item.name));

    row.appendChild(header);
    row.appendChild(meta);
    row.appendChild(thumb);
    row.appendChild(previewBox);
    spotsContainer.appendChild(row);
  });

  charSummary.textContent = '선택 코스 총 ' + totalChars.toLocaleString() + '자';
}

function getSampleText() {
  const bundle = getSelectedBundle();
  if (bundle) {
    const points = buildPoints(bundle);
    const first = points[0];
    if (first && first.mainText) {
      return first.mainText.slice(0, 140);
    }
  }
  return '안녕하세요. 문화유산 도슨트 음성 안내 샘플입니다. 선택한 보이스의 톤과 속도를 확인해 보세요.';
}

previewVoiceBtn.addEventListener('click', async () => {
  const voiceName = voiceSelect.value;
  if (!voiceName) return alert('보이스를 선택하세요.');

  const sampleText = getSampleText();
  previewVoiceBtn.disabled = true;
  appendLog('[보이스 미리듣기] ' + voiceName + ' (속도: ' + rateInput.value + ') 샘플 합성 요청...');
  try {
    const res = await fetch('/api/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: sampleText,
        voiceName,
        speakingRate: rateInput.value,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || '미리듣기 실패 (' + res.status + ')');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    voicePlayerBox.innerHTML = '';
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.autoplay = true;
    audio.src = url;
    voicePlayerBox.appendChild(audio);
    appendLog('[보이스 미리듣기 준비 완료] ' + voiceName);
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
  const bundle = getSelectedBundle();
  if (!bundle) return alert('코스를 선택하세요.');
  const voiceName = voiceSelect.value;
  if (!voiceName) return alert('보이스를 선택하세요.');

  const selectedIds = [...document.querySelectorAll('.point-check:checked')].map((b) => b.dataset.id);
  if (!selectedIds.length) return alert('생성할 지점을 하나 이상 선택하세요.');

  uploadBtn.disabled = true;
  logEl.textContent = '작업을 시작합니다...';

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseId: bundle.course.id,
        persona: personaSelect.value,
        voiceName,
        speakingRate: rateInput.value,
        overwrite: overwriteCheck.checked,
        pointIds: selectedIds,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '서버 오류 (' + res.status + ')');
    (data.logs || []).forEach(appendLog);
    await loadCourses(bundle.course.id);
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
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = '코스 없음';
      courseSelect.appendChild(opt);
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

    if (keepId && coursesData.some((b) => b.course.id === keepId)) {
      courseSelect.value = keepId;
    } else {
      courseSelect.selectedIndex = 0;
    }
    renderSpots();
    appendLog('[코스 로드 완료] 총 ' + coursesData.length + '개 코스 불러옴.');
  } catch (e) {
    const msg = e.name === 'AbortError' ? '서버 응답 시간 초과 (12초)' : e.message;
    courseSelect.innerHTML = '<option value="">코스 로드 실패</option>';
    spotsContainer.innerHTML = '<div class="error-box">코스 불러오기 오류: ' + msg + '</div>';
    appendLog('! 코스 로드 오류: ' + msg);
  } finally {
    clearTimeout(timer);
  }
}

applyBuilderStateToStep1Inputs();
logEl.textContent = '화면 스크립트 연결됨. 데이터 불러오는 중...';
loadInitialVoices();
loadCourses();
`;

// 10. HTTP 서버 라우팅
const server = http.createServer(async (req, res) => {
  try {
    const fullUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const urlPath = fullUrl.pathname;
    console.log(`[REQ] ${req.method} ${urlPath}`);

    if (req.method === 'GET' && urlPath === '/') {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(HTML_UI);
      return;
    }

    if (req.method === 'GET' && urlPath === '/app.js') {
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(CLIENT_JS);
      return;
    }

    if (req.method === 'GET' && urlPath === '/api/voices') {
      const isLive = fullUrl.searchParams.get('live') === '1';
      if (!isLive) {
        sendJson(res, 200, { voices: PRESET_VOICES });
        return;
      }
      if (!ttsClient) ttsClient = new textToSpeech.TextToSpeechClient();
      const [listResp] = await withTimeout(
        ttsClient.listVoices({ languageCode: 'ko-KR' }),
        10000,
        '보이스 목록 조회'
      );
      const map = new Map(PRESET_VOICES.map((v) => [v.name, v]));
      for (const v of listResp.voices || []) {
        if (!v.name || !v.name.startsWith('ko-KR-')) continue;
        const grp = classifyFreeVoiceGroup(v.name);
        if (!grp) continue;
        if (!map.has(v.name)) {
          map.set(v.name, {
            group: grp,
            name: v.name,
            label: `${v.name} (${v.ssmlGender || 'UNKNOWN'})`,
          });
        }
      }
      sendJson(res, 200, { voices: [...map.values()] });
      return;
    }

    if (req.method === 'GET' && urlPath === '/api/courses') {
      const localBundles = getLocalCourses();
      const bundleMap = new Map(localBundles.map((b) => [b.course.id, { ...b }]));

      try {
        const { data: dbCourses } = await withTimeout(
          supabase.from('courses').select('*'),
          8000,
          'Supabase 코스 목록 조회'
        );
        const { data: dbSpots } = await withTimeout(
          supabase.from('heritage_spots').select('*').order('order_num', { ascending: true }),
          8000,
          'Supabase 스팟 목록 조회'
        );

        const spotsByCourse = new Map();
        for (const s of dbSpots || []) {
          const list = spotsByCourse.get(s.course_id) || [];
          list.push(s);
          spotsByCourse.set(s.course_id, list);
        }

        for (const c of dbCourses || []) {
          const existing = bundleMap.get(c.id);
          const mappedStops = (spotsByCourse.get(c.id) || []).map((s, idx) => ({
            id: s.id,
            order: s.order_num,
            name: s.name,
            hanja: s.hanja || '',
            designation: s.designation || '',
            era: s.era || '',
            coords: { latitude: Number(s.lat) || 0, longitude: Number(s.lng) || 0 },
            triggerRadiusMeters: Number(s.trigger_radius_meters) || 30,
            walkMinutesFromPrev: Number(s.walk_minutes_from_prev) || 5,
            summary: s.summary || '',
            approachCue: s.approach_cue || '',
            imageUrl:
              s.image_url ||
              existing?.stops?.find((x) => x.id === s.id)?.imageUrl ||
              getDefaultSpotPhoto(idx, s.name),
            imageCaption: s.image_caption || '',
            aliases: s.aliases || [],
            scripts: s.scripts_json || existing?.stops?.find((x) => x.id === s.id)?.scripts || {},
            walkingInterlude:
              s.walking_interlude_json !== undefined
                ? s.walking_interlude_json
                : existing?.stops?.find((x) => x.id === s.id)?.walkingInterlude,
            checklist: s.checklist_json || [],
            faqs: s.faqs_json || [],
            dbAudioUrls: s.audio_urls_json || {},
            audioUrls: s.audio_urls_json || {},
            nextId: s.next_id ?? null,
          }));

          bundleMap.set(c.id, {
            course: {
              ...(existing?.course || {}),
              id: c.id,
              title: c.title,
              subtitle: c.subtitle,
              region: c.region,
              regionCategory: c.region_category,
              theme: c.theme,
              difficulty: c.difficulty,
              coverImageUrl:
                c.cover_image_url ||
                existing?.course?.coverImageUrl ||
                DEFAULT_COURSE_COVER_DATA_URL,
              totalWalkMinutes: c.total_walk_minutes,
              referenceBook: c.reference_book,
              trailheadName: c.trailhead_name,
              trailheadCoords: {
                latitude: Number(c.trailhead_lat) || 0,
                longitude: Number(c.trailhead_lng) || 0,
              },
            },
            intro: c.intro_json || existing?.intro || { id: `${c.id}-intro`, name: `${c.title} 인트로`, scripts: {} },
            stops: mappedStops.length > 0 ? mappedStops : (existing?.stops || []),
          });
        }
      } catch {
        // Supabase 조회 지연 시 로컬 데이터 기준으로 응답
      }

      sendJson(res, 200, [...bundleMap.values()]);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/photo/search') {
      const body = await readJsonBody(req);
      const found = await withTimeout(
        fetchRealSpotPhotoCandidates(body),
        15000,
        '실사 사진 검색'
      );
      sendJson(res, 200, found);
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/image/upload') {
      const { fileName = 'photo.jpg', mimeType = 'image/jpeg', dataUrl = '', folderPrefix = 'images' } =
        await readJsonBody(req);
      const match = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return sendJson(res, 400, { error: '올바른 이미지 데이터가 아닙니다.' });
      }
      const detectedMime = match[1] || mimeType || 'image/jpeg';
      const base64Body = match[2];
      const buffer = Buffer.from(base64Body, 'base64');
      const rawExt = path.extname(fileName || '').toLowerCase();
      const ext = /^\.[a-z0-9]{1,5}$/.test(rawExt)
        ? rawExt
        : (detectedMime.includes('png') ? '.png' : '.jpg');
      const safeFolder = toSafeStorageSegment(folderPrefix, 'images');
      const safeBase = toSafeStorageSegment(
        path.basename(fileName || 'photo', path.extname(fileName || 'photo')),
        'photo'
      ).slice(0, 30);
      const storagePath = `images/${safeFolder}/${Date.now()}_${safeBase}${ext}`;

      const { error: upErr } = await supabase.storage
        .from('docent-media')
        .upload(storagePath, buffer, {
          contentType: detectedMime,
          upsert: true,
        });
      if (upErr) throw new Error(`Storage 이미지 업로드 실패: ${upErr.message}`);

      const { data: pub } = supabase.storage
        .from('docent-media')
        .getPublicUrl(storagePath);

      sendJson(res, 200, { publicUrl: pub.publicUrl, storagePath });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/course/outline') {
      const body = await readJsonBody(req);
      const outline = await withTimeout(
        generateCourseOutlineWithGemini(body),
        45000,
        'Gemini 컨셉 코스 생성'
      );
      sendJson(res, 200, { outline });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/courses/save') {
      const bundle = await readJsonBody(req);
      if (!bundle?.course?.id || !bundle?.course?.title) {
        return sendJson(res, 400, { error: '코스 ID와 코스명이 필요합니다.' });
      }
      bundle.course.id = toSafeStorageSegment(bundle.course.id, 'course');
      await persistCourseBundleToDb(bundle);
      sendJson(res, 200, { ok: true, courseId: bundle.course.id });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/courses/delete') {
      const { courseId } = await readJsonBody(req);
      if (!courseId) {
        return sendJson(res, 400, { error: '삭제할 courseId가 필요합니다.' });
      }
      await deleteCourseFromDb(courseId);
      sendJson(res, 200, { ok: true, deletedCourseId: courseId });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/scenario/generate') {
      const body = await readJsonBody(req);
      const draft = body.currentDraft || {};
      const scenario = await withTimeout(
        generateScenarioWithGemini({
          model: body.model,
          courseTitle: body.courseTitle || '',
          region: body.region || '',
          theme: body.theme || '',
          pointName: body.pointName || '',
          era: body.era || '',
          designation: body.designation || '',
          summary: body.summary || '',
          approachCue: body.approachCue || '',
          existingTitle: draft.title || '',
          existingBody: draft.body || '',
          existingWalkTitle: draft.walkTitle || '',
          existingWalkBody: draft.walkBody || '',
          persona: body.persona || 'story',
          lengthMode: body.lengthMode || 'medium',
          toneMode: body.toneMode || 'calm',
          includeWalk: Boolean(body.includeWalk),
          extraInstruction: body.extraInstruction || '',
        }),
        30000,
        'Gemini 시나리오 생성'
      );
      sendJson(res, 200, { scenario });
      return;
    }

    if (req.method === 'POST' && urlPath === '/api/preview') {
      const body = await readJsonBody(req);
      const mp3Buffer = await withTimeout(synthesizeMp3(body), 20000, 'TTS 미리듣기');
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

      const localBundles = getLocalCourses();
      const bundleMap = new Map(localBundles.map((b) => [b.course.id, { ...b }]));
      const { data: dbCourse } = await supabase.from('courses').select('*').eq('id', courseId).maybeSingle();
      const { data: dbSpots } = await supabase.from('heritage_spots').select('*').eq('course_id', courseId);

      let bundle = bundleMap.get(courseId);
      if (dbCourse) {
        const existing = bundle;
        bundle = {
          course: {
            ...(existing?.course || {}),
            id: dbCourse.id,
            title: dbCourse.title,
            subtitle: dbCourse.subtitle,
            region: dbCourse.region,
            regionCategory: dbCourse.region_category,
            theme: dbCourse.theme,
            difficulty: dbCourse.difficulty,
            coverImageUrl: dbCourse.cover_image_url,
            totalWalkMinutes: dbCourse.total_walk_minutes,
            referenceBook: dbCourse.reference_book,
            trailheadName: dbCourse.trailhead_name,
            trailheadCoords: {
              latitude: Number(dbCourse.trailhead_lat) || 35.1796,
              longitude: Number(dbCourse.trailhead_lng) || 129.0756,
            },
          },
          intro: dbCourse.intro_json || existing?.intro || { id: `${dbCourse.id}-intro`, name: `${dbCourse.title} 인트로`, scripts: {} },
          stops: (dbSpots || []).map((s) => ({
            id: s.id,
            order: s.order_num,
            name: s.name,
            hanja: s.hanja || '',
            designation: s.designation || '',
            era: s.era || '',
            coords: { latitude: Number(s.lat) || 35.1796, longitude: Number(s.lng) || 129.0756 },
            triggerRadiusMeters: Number(s.trigger_radius_meters) || 30,
            walkMinutesFromPrev: Number(s.walk_minutes_from_prev) || 5,
            summary: s.summary || '',
            approachCue: s.approach_cue || '',
            imageUrl: s.image_url || '',
            imageCaption: s.image_caption || '',
            aliases: s.aliases || [],
            scripts: s.scripts_json || {},
            walkingInterlude: s.walking_interlude_json ?? null,
            checklist: s.checklist_json || [],
            faqs: s.faqs_json || [],
            audioUrls: s.audio_urls_json || {},
            nextId: s.next_id ?? null,
          })),
        };
      }

      if (!bundle) {
        return sendJson(res, 404, { error: `코스를 찾을 수 없습니다: ${courseId}` });
      }

      const logs = [];
      const { course, intro, stops } = bundle;

      logs.push(`[1/3] 코스 및 스팟 DB 업서트: ${course.title} (${course.id})`);
      const existingSpotMap = await persistCourseBundleToDb(bundle);

      logs.push(
        `[2/3] Google Cloud TTS 합성 및 업로드 (보이스: ${voiceName}, 속도: ${speakingRate})`
      );

      const targetSet = new Set(pointIds);
      const allPoints = [intro, ...stops].filter((p) => targetSet.has(p.id));
      const safeCourseId = toSafeStorageSegment(course.id, 'course');
      const safePersona = toSafeStorageSegment(persona, 'story');
      let uploadedCount = 0;

      for (const point of allPoints) {
        const isIntro = point.id === intro.id;
        const prevRow = existingSpotMap.get(point.id);
        const currentAudio = isIntro
          ? { ...(intro.audioUrls || {}) }
          : { ...(prevRow?.audio_urls_json || {}) };

        const scriptObj = point.scripts?.[persona] || point.scripts?.story || { title: '', body: '' };
        const jobs = [
          {
            kind: persona,
            cacheId: point.id,
            text: `${point.name}. ${scriptObj.title}. ${scriptObj.body}`,
          },
        ];

        if (point.walkingInterlude && (point.walkingInterlude.title || point.walkingInterlude.body)) {
          jobs.push({
            kind: 'walk',
            cacheId: `${point.id}_walk`,
            text: `${point.walkingInterlude.title || ''}. ${point.walkingInterlude.body || ''}`,
          });
        }

        for (const job of jobs) {
          if (currentAudio[job.kind] && !overwrite) {
            logs.push(`  - [건너뜀] ${point.name} (${job.kind}) 이미 업로드됨`);
            continue;
          }

          const mp3Buffer = await synthesizeMp3({
            text: job.text,
            voiceName,
            speakingRate,
          });

          const safeCacheId = toSafeStorageSegment(job.cacheId, 'point');
          const fileName = `gcp_tts_v1_${safeCacheId}_${safePersona}.mp3`;
          const storagePath = `audio/${safeCourseId}/${fileName}`;

          const { error: upErr } = await supabase.storage
            .from('docent-media')
            .upload(storagePath, mp3Buffer, {
              contentType: 'audio/mpeg',
              upsert: true,
            });
          if (upErr) throw new Error(`Storage 업로드 실패 (${storagePath}): ${upErr.message}`);

          const { data: pub } = supabase.storage
            .from('docent-media')
            .getPublicUrl(storagePath);

          currentAudio[job.kind] = pub.publicUrl;
          uploadedCount += 1;
          logs.push(`  + [업로드 완료] ${point.name} (${job.kind})`);

          if (isIntro) {
            intro.audioUrls = currentAudio;
            const { error: uErr } = await supabase
              .from('courses')
              .update({ intro_json: intro })
              .eq('id', course.id);
            if (uErr) throw new Error(`courses audioUrls 갱신 실패: ${uErr.message}`);
          } else {
            const { error: uErr } = await supabase
              .from('heritage_spots')
              .update({ audio_urls_json: currentAudio })
              .eq('id', point.id);
            if (uErr) throw new Error(`heritage_spots audioUrls 갱신 실패: ${uErr.message}`);
          }
        }
      }

      logs.push(`[3/3] 완료! 새로 업로드된 음성: ${uploadedCount}개`);
      sendJson(res, 200, { logs, uploadedCount });
      return;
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