import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';
import textToSpeech from '@google-cloud/text-to-speech';
import lamejs from '@breezystack/lamejs';

const PORT = 4321;
const STORAGE_BUCKET = 'docent-media';
const MAX_BODY_BYTES = 15 * 1024 * 1024;
const DEFAULT_LAT = 35.1796;
const DEFAULT_LNG = 129.0756;
const BUILDER_DEFAULT_LAT = 35.2112;
const BUILDER_DEFAULT_LNG = 129.0834;

// 코스 테마 분류(앱과 동일). 옛 테마·자유 형식 값은 새 분류로 매핑한다.
const COURSE_THEMES = [
  '사찰·신앙', '역사·유적', '항구·바다', '마을·골목',
  '자연·산책', '근대·도시', '시장·먹거리', '야경·전망',
];
const LEGACY_THEME_MAP = {
  '산사·불교': '사찰·신앙',
  '고궁·왕실': '역사·유적',
  '서원·유교': '역사·유적',
  '성곽·마을': '마을·골목',
  '사찰·문화유산': '사찰·신앙',
  '사찰·숲길·문화유산': '사찰·신앙',
  '역사·문화유산': '역사·유적',
  '역사·문화유산 도보': '역사·유적',
  '역사·성곽·강변 산책': '역사·유적',
  '읍성·온천': '역사·유적',
  '바다·마을': '항구·바다',
  '바다·노을·마을': '항구·바다',
  '역사·항구·벽화마을': '마을·골목',
  '역사·마을·바다': '마을·골목',
  '근대·항구': '근대·도시',
  '마을·시장': '시장·먹거리',
  '운하·야경·해변': '야경·전망',
  '도보 문화유산': '역사·유적',
};
const THEME_KEYWORDS = [
  ['사찰·신앙', ['사찰', '산사', '불교', '신앙', '암자', '성당', '교회']],
  ['야경·전망', ['야경', '노을', '전망', '일몰', '일출']],
  ['시장·먹거리', ['시장', '먹거리', '맛집', '음식']],
  ['근대·도시', ['근대', '도시', '개항', '산업']],
  ['항구·바다', ['항구', '바다', '해변', '해안', '포구', '해수욕장']],
  ['마을·골목', ['마을', '골목', '벽화']],
  ['역사·유적', ['역사', '유적', '고궁', '왕실', '서원', '유교', '성곽', '읍성', '산성', '문화유산', '고분', '왕릉']],
  ['자연·산책', ['자연', '산책', '숲길', '계곡', '강변', '공원', '온천']],
];
function normalizeSingleThemeValue(rawTheme, title) {
  const theme = String(rawTheme || '').trim();
  if (COURSE_THEMES.includes(theme)) return theme;
  if (LEGACY_THEME_MAP[theme]) return LEGACY_THEME_MAP[theme];
  for (const haystack of [theme, String(title || '')]) {
    if (!haystack) continue;
    let best = null;
    for (const [canonical, keywords] of THEME_KEYWORDS) {
      for (const keyword of keywords) {
        const index = haystack.indexOf(keyword);
        if (index >= 0 && (!best || index < best.index)) best = { theme: canonical, index };
      }
    }
    if (best) return best.theme;
  }
  return null;
}
// 테마는 중복 지정할 수 있다. DB courses.theme에는 쉼표 구분 문자열로 저장한다
// (예: '사찰·신앙,자연·산책'). 배열 입력과 '/'·'|'·' + ' 구분도 받아들인다.
function normalizeThemeValues(rawTheme, title) {
  const parts = (Array.isArray(rawTheme) ? rawTheme : [rawTheme || ''])
    .flatMap((value) => String(value).split(/\s*[,/|]\s*|\s+\+\s+/))
    .map((part) => part.trim())
    .filter(Boolean);
  const themes = [];
  for (const part of parts) {
    const normalized = normalizeSingleThemeValue(part, parts.length === 1 ? title : '');
    if (normalized && !themes.includes(normalized)) themes.push(normalized);
  }
  if (themes.length) return themes;
  return [normalizeSingleThemeValue('', title) || '역사·유적'];
}
function joinThemeValues(rawTheme, title) {
  return normalizeThemeValues(rawTheme, title).join(',');
}

// 코스 지역 구분(앱 REGION_FILTERS와 동일 값)·강도(앱 difficulty와 동일 값).
// 옛 값('busan', '부산·경상', '경주·신라', '호남', '보통', '긴 답사' 등)은
// 표준값으로 매핑하고, 값이 없거나 비표준이면 지역 텍스트에서 추정한다.
// 표준값이 명시된 경우(스튜디오 select)는 지역 텍스트와 달라도 그대로 존중한다.
const COURSE_REGION_CATEGORIES = ['서울·경기', '경상', '전라', '충청', '강원·제주', '해외', '기타'];
const COURSE_DIFFICULTIES = ['가벼운 산책', '보통 답사', '심화 코스'];
const REGION_CATEGORY_ALIASES = [
  ['해외', [
    '해외', '푸꾸옥', '베트남', '하노이', '호치민', '다낭', '나트랑', '호이안', '달랏',
    '일본', '도쿄', '교토', '오사카', '나라', '고베', '후쿠오카', '삿포로', '오키나와',
    '대만', '타이베이', '타이난', '중국', '베이징', '상하이', '시안', '태국', '방콕', '치앙마이',
    '프랑스', '파리', '이탈리아', '로마', '영국', '런던', '미국', '뉴욕',
    '스페인', '바르셀로나', '마드리드', '독일', '베를린',
    'phu quoc', 'phuquoc', 'vietnam', 'japan', 'tokyo', 'kyoto', 'osaka',
    'taiwan', 'taipei', 'china', 'beijing', 'shanghai', 'thailand', 'bangkok',
    'france', 'paris', 'italy', 'rome', 'london', 'new york', 'spain', 'barcelona', 'berlin',
  ]],
  ['경상', [
    '경상', '부산', '경주', '대구', '울산', '경북', '경남', '신라', '안동', '포항', '진주',
    '통영', '합천', '영주', '김해', '밀양', '창원', '거제', '남해', '하동', '사천', '양산',
    '경산', '구미', '영천', '상주', '문경', '예천', '봉화', '울진', '영덕', '청도', '고령',
    '성주', '함양', '산청', '거창', '의령', '창녕', '함안', '영도', '해운대', '동래',
    'busan', 'gyeongju', 'daegu', 'ulsan', 'gyeongsang',
  ]],
  ['서울·경기', [
    '서울', '경기', '인천', '수원', '강화', '파주', '남양주', '성남', '고양', '용인',
    '부천', '안양', '의정부', '하남', '광명', '김포', 'seoul', 'gyeonggi', 'incheon', 'suwon',
  ]],
  ['전라', [
    '전라', '호남', '광주', '전남', '전북', '순천', '전주', '해남', '담양', '보성', '승주',
    '익산', '여수', '목포', '군산', '남원', '구례', '화순', '나주', '정읍', '김제', '무안',
    '영광', '강진', '완도', '진도', '고흥', 'jeolla', 'gwangju', 'suncheon', 'jeonju',
  ]],
  ['충청', [
    '충청', '대전', '세종', '충남', '충북', '공주', '부여', '청주', '보은', '천안', '아산',
    '충주', '제천', '서산', '당진', 'daejeon', 'sejong', 'cheongju',
  ]],
  ['강원·제주', [
    '강원', '제주', '강릉', '속초', '춘천', '원주', '평창', '정선', '동해', '삼척', '양양',
    'gangwon', 'jeju', 'gangneung', 'sokcho',
  ]],
];
function normalizeRegionCategoryValue(rawCategory, rawRegion, title) {
  const category = String(rawCategory || '').trim();
  if (category !== '기타' && COURSE_REGION_CATEGORIES.includes(category)) return category;
  // 'busan'처럼 잘못 덮인 옛 값은 지역 텍스트(예: 베트남 푸꾸옥)를 우선해 바로잡는다.
  const haystacks = [
    (category + ' ' + String(rawRegion || '')).toLowerCase(),
    String(title || '').toLowerCase(),
  ];
  for (const haystack of haystacks) {
    if (!haystack.trim()) continue;
    for (const [canonical, aliases] of REGION_CATEGORY_ALIASES) {
      if (aliases.some((alias) => haystack.includes(alias))) return canonical;
    }
  }
  return '기타';
}
const DIFFICULTY_ALIASES = {
  '가벼운': '가벼운 산책', '쉬운 산책': '가벼운 산책', '쉬움': '가벼운 산책',
  'easy': '가벼운 산책', 'light': '가벼운 산책',
  '보통': '보통 답사', '보통답사': '보통 답사', '중간': '보통 답사',
  'normal': '보통 답사', 'medium': '보통 답사',
  '심화': '심화 코스', '긴 답사': '심화 코스', '긴답사': '심화 코스',
  '어려움': '심화 코스', '힘든 코스': '심화 코스', 'hard': '심화 코스', 'long': '심화 코스',
};
function normalizeDifficultyValue(rawDifficulty) {
  const difficulty = String(rawDifficulty || '').trim();
  if (COURSE_DIFFICULTIES.includes(difficulty)) return difficulty;
  if (DIFFICULTY_ALIASES[difficulty]) return DIFFICULTY_ALIASES[difficulty];
  if (difficulty.includes('심화') || difficulty.includes('긴')) return '심화 코스';
  if (difficulty.includes('가벼') || difficulty.includes('쉬')) return '가벼운 산책';
  return '보통 답사';
}
// 초안처럼 강도가 없을 때 소요시간으로 추정한다(사용자가 select에서 바꿀 수 있다).
function inferDifficultyValue(totalWalkMinutes) {
  const minutes = Number(totalWalkMinutes) || 0;
  if (minutes > 0 && minutes <= 110) return '가벼운 산책';
  if (minutes >= 180) return '심화 코스';
  return '보통 답사';
}

// 1. .env.local 환경변수 로더
function loadEnvLocal() {
  const candidates = [
    path.resolve('.env.local'),
    path.resolve(process.cwd(), '..', '.env.local'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '.env.local'),
  ];
  const envPath = candidates.find((candidate) => fs.existsSync(candidate));
  if (!envPath) return {};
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
const geminiApiKey = (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();
const naverMapClientId = (env.EXPO_PUBLIC_NAVER_MAP_CLIENT_ID || '').trim();
const naverImageClientId = (env.NAVER_IMAGE_CLIENT_ID || env.NAVER_CLIENT_ID || env.NAVER_SEARCH_CLIENT_ID || '').trim();
const naverImageClientSecret = (env.NAVER_IMAGE_CLIENT_SECRET || env.NAVER_CLIENT_SECRET || env.NAVER_SEARCH_CLIENT_SECRET || '').trim();
let lastNaverImageError = '';
const studioPassword = (env.STUDIO_PASSWORD || '').trim();

// GOOGLE_CREDENTIALS_JSON 값 형식 변형을 폭넓게 허용한다.
// 흔한 붙여넣기 변형: 앞뒤 따옴표, JSON 문자열로 한 번 더 감싼 형태,
// 이스케이프된 JSON, base64 인코딩, 앞뒤 설명 문구가 섞인 경우.
function parseGoogleCredentials(rawInput) {
  let raw = String(rawInput || '').replace(/^﻿/, '').trim();
  if (!raw) return null;
  const attempts = [];
  const tryParse = (text) => {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') return parsed;
      if (typeof parsed === 'string') attempts.push(parsed.trim());
    } catch { /* 다음 변형 시도 */ }
    return null;
  };
  attempts.push(raw);
  // 앞뒤 따옴표 제거 (여러 겹 가능)
  let unquoted = raw;
  while (
    unquoted.length >= 2 &&
    ((unquoted.startsWith('"') && unquoted.endsWith('"')) ||
      (unquoted.startsWith("'") && unquoted.endsWith("'")))
  ) {
    unquoted = unquoted.slice(1, -1).trim();
    attempts.push(unquoted);
  }
  // 이스케이프 풀기: \"type\": \"service_account\" 형태
  if (unquoted.includes('\\"')) attempts.push(unquoted.replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
  // 중괄호 구간만 추출 (설명 문구가 섞인 경우)
  const braceStart = unquoted.indexOf('{');
  const braceEnd = unquoted.lastIndexOf('}');
  if (braceStart > 0 && braceEnd > braceStart) attempts.push(unquoted.slice(braceStart, braceEnd + 1));
  // base64 인코딩된 JSON
  if (/^[A-Za-z0-9+/=\s]+$/.test(unquoted) && unquoted.length > 100) {
    try { attempts.push(Buffer.from(unquoted, 'base64').toString('utf8').trim()); } catch { /* 무시 */ }
  }
  for (const attempt of attempts) {
    const parsed = tryParse(attempt);
    if (parsed) {
      // private_key의 \n이 실제 줄바꿈으로 풀리지 않은 경우 복원
      if (typeof parsed.private_key === 'string' && parsed.private_key.includes('\\n')) {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      return parsed;
    }
    // JSON 문자열로 감싼 경우 안쪽을 다시 시도
    const inner = attempts[attempts.length - 1];
    if (inner && inner !== attempt) {
      const reparsed = tryParse(inner);
      if (reparsed) return reparsed;
    }
  }
  return undefined; // 값은 있으나 해석 불가
}

function googleCredentialsRaw() {
  // 모듈 로드 시점 값이 아니라 호출 시점 환경변수를 읽는다.
  return (
    process.env.GOOGLE_CREDENTIALS_JSON ||
    process.env.GOOGLE_CREDENTIALS ||
    process.env.GCP_SERVICE_ACCOUNT_KEY ||
    env.GOOGLE_CREDENTIALS_JSON ||
    ''
  );
}

let supabaseClient = null;
function getSupabase() {
  if (!supabaseUrl || !secretKey) {
    throw new Error('서버 환경변수 EXPO_PUBLIC_SUPABASE_URL 과 SUPABASE_SECRET_KEY가 필요합니다.');
  }
  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseClient;
}

let ttsClient = null;
function getTtsClient() {
  if (!ttsClient) {
    const rawCredentials = googleCredentialsRaw();
    const credentials = parseGoogleCredentials(rawCredentials);
    if (credentials === undefined) {
      const err = new Error(
        `GOOGLE_CREDENTIALS_JSON 값은 들어왔지만(${String(rawCredentials).trim().length}자) JSON으로 해석하지 못했습니다. ` +
        '서비스 계정 키 파일(.json) 내용 전체를 그대로 다시 넣어 주세요.',
      );
      err.code = 'GOOGLE_TTS_CREDENTIALS_INVALID';
      err.statusCode = 503;
      throw err;
    }
    if (credentials) {
      const missing = ['client_email', 'private_key'].filter((field) => !credentials[field]);
      if (missing.length) {
        const err = new Error(
          `GOOGLE_CREDENTIALS_JSON에 ${missing.join(', ')} 항목이 없습니다. ` +
          '키 ID나 이메일만 넣지 말고 서비스 계정 키 파일 내용 전체를 넣어 주세요.',
        );
        err.code = 'GOOGLE_TTS_CREDENTIALS_INVALID';
        err.statusCode = 503;
        throw err;
      }
      ttsClient = new textToSpeech.TextToSpeechClient({
        credentials,
        projectId: credentials.project_id,
      });
    } else if (!env.GOOGLE_APPLICATION_CREDENTIALS && env.VERCEL) {
      const err = new Error('Google TTS 인증키가 없습니다. Vercel 환경변수 GOOGLE_CREDENTIALS_JSON에 서비스 계정 키 파일 내용 전체를 넣어 주세요.');
      err.code = 'GOOGLE_TTS_CREDENTIALS_MISSING';
      err.statusCode = 503;
      throw err;
    } else {
      // 로컬: GOOGLE_APPLICATION_CREDENTIALS 파일 경로 방식 또는 ADC
      ttsClient = new textToSpeech.TextToSpeechClient();
    }
  }
  return ttsClient;
}

// 2. 보이스 및 모델 상수
// 스튜디오 언어 구분 → Google Cloud TTS 보이스 언어 코드.
// 중국어(간체)는 Google에서 cmn-CN 코드를 쓴다.
const VOICE_LANGUAGE_CODES = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'cmn-CN',
  fr: 'fr-FR',
};
const VOICE_LANGUAGE_LABELS = {
  ko: '한국어',
  en: '영어',
  ja: '일본어',
  zh: '중국어',
  fr: '프랑스어',
};
// 한국어(ko-KR) 보이스는 모두 월 무료 한도가 있고, 한도를 넘긴 분량부터
// 패밀리별 유료 단가가 적용된다. 화면에서는 무료(한도 내)/유료(한도 초과 단가)를
// 먼저 나누고, 그 안에서 여성/남성으로 구분해 보여준다.
const VOICE_FAMILY_INFO = {
  Standard: {
    quality: '기본형',
    freeQuota: '월 400만자 무료 (Standard·WaveNet 합산)',
    paidRate: '한도 초과 시 $4 / 100만자',
    trait: '또렷하지만 기계적인 기본 음성',
    detail: '발음은 분명하지만 억양이 단조로워 긴 해설에서는 합성음이 티가 납니다.',
    recommended: '대량 생성·테스트·짧은 안내',
    controls: '속도·피치·SSML 조절 가능',
  },
  WaveNet: {
    quality: '자연형',
    freeQuota: '월 400만자 무료 (Standard·WaveNet 합산)',
    paidRate: '한도 초과 시 $4 / 100만자',
    trait: 'Standard보다 자연스러운 억양과 리듬',
    detail: '같은 무료 한도·단가에서 Standard보다 사람다운 억양이라 가성비가 좋습니다.',
    recommended: '무료 한도를 넉넉히 쓰는 해설',
    controls: '속도·피치·SSML 조절 가능',
  },
  Neural2: {
    quality: '고품질 신경망',
    freeQuota: '월 100만자 무료',
    paidRate: '한도 초과 시 $16 / 100만자',
    trait: '안정적인 발음과 호흡의 고품질 음성',
    detail: '긴 문장에서도 호흡과 억양이 안정적이라 도슨트 해설 기본값으로 쓰기 좋습니다.',
    recommended: '도슨트 기본 해설',
    controls: '속도·피치·SSML 조절 가능',
  },
  'Chirp 3: HD': {
    quality: '최신 생성형 HD',
    freeQuota: '월 100만자 무료',
    paidRate: '한도 초과 시 $30 / 100만자',
    trait: '가장 자연스럽고 감정 표현이 풍부한 음성',
    detail: '화자마다 개성이 뚜렷해 이야기 톤을 살리기 좋지만, 속도·피치 조절은 제한적입니다.',
    recommended: '감정·현장감을 살리는 이야기 해설',
    controls: '속도·피치 조절 제한적',
  },
  Premier: {
    quality: '프리미어 프리미엄',
    freeQuota: '월 100만자 무료',
    paidRate: '한도 초과 시 단가 확인 필요',
    trait: '프리미엄 내레이션 음성',
    detail: '계정에 제공되는 프리미어(Premium) 보이스입니다. 미리듣기로 톤을 확인해 주세요.',
    recommended: '장문 내레이션',
    controls: '속도·피치·SSML 조절 가능',
  },
  Polyglot: {
    quality: '다국어 프리미엄',
    freeQuota: '월 100만자 무료',
    paidRate: '한도 초과 시 $16 / 100만자',
    trait: '여러 언어를 읽는 다국어 음성',
    detail: '한국어와 외국어 고유명사가 섞인 해설에 쓰기 좋습니다.',
    recommended: '외국어 표기가 많은 해설',
    controls: '속도·피치·SSML 조절 가능',
  },
  'Gemini TTS': {
    quality: '생성형 고급 (일일 한도)',
    freeQuota: '무료 티어 일일 요청 한도 내 무료 (계정별 상이, AI Studio에서 확인)',
    paidRate: '유료 티어 입력 $0.50 · 음성 출력 $10 / 100만 토큰 (약 $0.015/분)',
    trait: '연출 지시에 따라 호흡·감정을 살리는 생성형 음성',
    detail: 'gemini-2.5-flash-preview-tts 모델입니다. 앱에서 DB 음성이 없을 때 생성해 재생하는 바로 그 모델로, 무료 티어는 하루 요청 수 한도가 작아 대량 일괄 생성에는 한도에 걸릴 수 있습니다.',
    recommended: '대표 코스·핵심 스팟의 고급 해설',
    controls: '연출 지시문으로 톤 조절 · 속도 수치 조절은 제한적',
  },
  Studio: {
    quality: '프리미어 프리미엄 내레이션',
    freeQuota: '월 100만자 무료',
    paidRate: '한도 초과 시 $160 / 100만자',
    trait: '장문 내레이션용 프리미엄 음성',
    detail: '긴 낭독에 맞춘 고가 음성입니다.',
    recommended: '장문 내레이션',
    controls: '속도·피치·SSML 조절 가능',
  },
};

// Chirp 3: HD 화자별 성별·특성 (Google 공식 보이스 설명 기준)
const CHIRP3_VOICE_INFO = {
  Achernar: ['여성', '부드러운'],
  Achird: ['남성', '친근한'],
  Algenib: ['남성', '허스키하고 거친'],
  Algieba: ['남성', '매끄러운'],
  Alnilam: ['남성', '단호한'],
  Aoede: ['여성', '가볍고 산뜻한'],
  Autonoe: ['여성', '밝은'],
  Callirrhoe: ['여성', '편안한'],
  Charon: ['남성', '차분한 안내형'],
  Despina: ['여성', '매끄러운'],
  Enceladus: ['남성', '숨결이 느껴지는'],
  Erinome: ['여성', '맑고 또렷한'],
  Fenrir: ['남성', '활기차고 들뜬'],
  Gacrux: ['여성', '성숙한'],
  Iapetus: ['남성', '맑고 또렷한'],
  Kore: ['여성', '단호한'],
  Laomedeia: ['여성', '경쾌한'],
  Leda: ['여성', '젊고 생기 있는'],
  Orus: ['남성', '단호한'],
  Puck: ['남성', '경쾌한'],
  Pulcherrima: ['여성', '선명하고 적극적인'],
  Rasalgethi: ['남성', '차분한 안내형'],
  Sadachbia: ['남성', '생동감 있는'],
  Sadaltager: ['남성', '지적이고 박식한'],
  Schedar: ['남성', '고르고 안정적인'],
  Sulafat: ['여성', '따뜻한'],
  Umbriel: ['남성', '편안한'],
  Vindemiatrix: ['여성', '온화하고 부드러운'],
  Zephyr: ['여성', '밝은'],
  Zubenelgenubi: ['남성', '캐주얼한'],
};

// 이 앱에서 페르소나 기본값으로 쓰는 보이스 표시
const VOICE_PERSONA_DEFAULTS = {
  'ko-KR-Neural2-A': 'KIDS 기본값',
  'ko-KR-Neural2-B': '이야기 기본값',
  'ko-KR-Neural2-C': '심층·답사기 기본값',
  'Gemini-Kore': '이야기 기본값',
  'Gemini-Puck': 'KIDS 기본값',
  'Gemini-Orus': '심층 기본값',
  'Gemini-Charon': '답사기 기본값',
};

function voiceFamilyOf(voiceName) {
  if (voiceName.startsWith('Gemini-')) return 'Gemini TTS';
  if (voiceName.includes('-Chirp3-HD-')) return 'Chirp 3: HD';
  if (voiceName.includes('-Neural2-')) return 'Neural2';
  if (voiceName.includes('-Wavenet-')) return 'WaveNet';
  if (voiceName.includes('-Standard-')) return 'Standard';
  if (voiceName.includes('-Premier-') || voiceName.includes('-Premium-')) return 'Premier';
  if (voiceName.includes('-Polyglot-')) return 'Polyglot';
  if (voiceName.includes('-Studio-')) return 'Studio';
  return '기타';
}

function legacyVoiceGender(voiceName) {
  // Standard/WaveNet: A·B 여성, C·D 남성 / Neural2: A·B 여성, C 남성
  const suffix = voiceName.split('-').pop();
  if (suffix === 'A' || suffix === 'B') return '여성';
  if (suffix === 'C' || suffix === 'D') return '남성';
  return '성별 정보 없음';
}

function describeVoice(voiceName, ssmlGender) {
  const family = voiceFamilyOf(voiceName);
  const info = VOICE_FAMILY_INFO[family] || {
    quality: family,
    freeQuota: '무료 한도 확인 필요',
    paidRate: '유료 단가 확인 필요',
    trait: '특성 정보 없음',
    detail: '동기화된 보이스입니다. 미리듣기로 확인해 주세요.',
    recommended: '미리듣기 후 선택',
    controls: '조절 지원 여부 확인 필요',
  };
  let gender = '성별 정보 없음';
  let trait = info.trait;
  if (family === 'Gemini TTS') {
    const speaker = voiceName.replace(/^Gemini-/, '');
    const geminiInfo = CHIRP3_VOICE_INFO[speaker];
    if (geminiInfo) {
      gender = geminiInfo[0];
      trait = geminiInfo[1] + ' 음성';
    }
  } else if (family === 'Chirp 3: HD') {
    const speaker = voiceName.split('-Chirp3-HD-')[1] || '';
    const chirpInfo = CHIRP3_VOICE_INFO[speaker];
    if (chirpInfo) {
      gender = chirpInfo[0];
      trait = chirpInfo[1] + ' 음성';
    }
  } else if (voiceName.startsWith('ko-KR-')) {
    // 접미사 성별 규칙은 한국어 보이스 기준이라 다른 언어에는 적용하지 않는다.
    // 외국어 보이스 성별은 동기화 응답의 ssmlGender로 채운다.
    gender = legacyVoiceGender(voiceName);
  }
  if (ssmlGender === 'FEMALE') gender = '여성';
  if (ssmlGender === 'MALE') gender = '남성';
  const personaDefault = VOICE_PERSONA_DEFAULTS[voiceName] || '';
  return {
    name: voiceName,
    shortName: voiceName.replace(/^[a-z]{2,3}-[A-Z]{2}-/, ''),
    family,
    gender,
    trait,
    familyTrait: info.trait,
    detail: info.detail,
    recommended: info.recommended,
    quality: info.quality,
    freeQuota: info.freeQuota,
    paidRate: info.paidRate,
    controls: info.controls,
    personaDefault,
    label: voiceName + ' (' + gender + ' · ' + trait + ')',
    group: '무료 · ' + family + ' · ' + gender,
  };
}

const PRESET_VOICE_NAMES = [
  'ko-KR-Standard-A', 'ko-KR-Standard-B', 'ko-KR-Standard-C', 'ko-KR-Standard-D',
  'ko-KR-Wavenet-A', 'ko-KR-Wavenet-B', 'ko-KR-Wavenet-C', 'ko-KR-Wavenet-D',
  'ko-KR-Neural2-A', 'ko-KR-Neural2-B', 'ko-KR-Neural2-C',
  ...Object.keys(CHIRP3_VOICE_INFO).map((speaker) => 'ko-KR-Chirp3-HD-' + speaker),
  ...Object.keys(CHIRP3_VOICE_INFO).map((speaker) => 'Gemini-' + speaker),
];

const PRESET_VOICES = PRESET_VOICE_NAMES.map((name) => describeVoice(name));

const FREE_GEMINI_MODELS = new Set([
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
]);

// 3. 공통 유틸리티
// 외부 API 호출이 무한정 매달리지 않게 개별 타임아웃을 건다.
// (타임아웃 없이 순차 조회하면 사진 검색·컨셉 생성이 전체 제한을 넘겨 실패했다.)
async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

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

// 코스 대표 사진·스탬프 사진 기본 이미지: 앱 아이콘(assets/icon-roof.svg의
// 지붕선+테라코타 해+발자국 두 개)을 종이 크림 바탕에 얹은 이미지.
// 대표 사진(가로)과 스탬프 사진(정사각·원형) 모두에서 모티프 전체가
// 잘리지 않게 가로 캔버스 중앙에 아이콘을 배치한다.
const DEFAULT_COURSE_COVER_DATA_URL = svgToBase64DataUrl(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">' +
    '<rect width="800" height="450" fill="#FAF6EE"/>' +
    '<g transform="translate(185 -13) scale(0.42)">' +
    '<circle cx="716" cy="300" r="86" fill="#9E472A"/>' +
    '<path d="M96 560 Q512 252 928 560" fill="none" stroke="#2E4739" stroke-width="58" stroke-linecap="round"/>' +
    '<ellipse cx="428" cy="726" rx="62" ry="96" fill="#9E472A" transform="rotate(-14 428 726)"/>' +
    '<ellipse cx="606" cy="826" rx="62" ry="96" fill="#2E4739" transform="rotate(-14 606 826)"/>' +
    '</g></svg>'
);

// 옛 기본 이미지(파란 그라데이션 문구)가 DB에 저장된 코스는 사진이 없는 것으로 보고
// 새 앱 아이콘 기본 이미지로 바꿔 표시·저장한다.
function isLegacyDefaultCourseCoverUrl(value) {
  const url = String(value || '').trim();
  if (!url.startsWith('data:image/svg+xml')) return false;
  if (url.includes('DOCENT WALKING COURSE') || url.includes('Default Course Cover Photo')) return true;
  const base64 = url.split(',')[1];
  if (!base64) return false;
  try {
    const decoded = Buffer.from(base64, 'base64').toString('utf8');
    return decoded.includes('DOCENT WALKING COURSE') || decoded.includes('Default Course Cover Photo');
  } catch {
    return false;
  }
}

function normalizeDefaultCourseCoverUrl(value) {
  const url = String(value || '').trim();
  if (!url || isLegacyDefaultCourseCoverUrl(url)) return DEFAULT_COURSE_COVER_DATA_URL;
  return url;
}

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

function normalizeRoutePoints(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((pt, idx) => {
      const lat = Number(pt?.lat ?? pt?.latitude);
      const lng = Number(pt?.lng ?? pt?.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const rawOrder = pt?.insertAfterSpotOrder;
      const insertAfterSpotOrder =
        rawOrder !== undefined && rawOrder !== null && Number.isFinite(Number(rawOrder))
          ? Math.max(0, Math.floor(Number(rawOrder)))
          : null;
      return {
        id: String(pt?.id || `rp-${idx + 1}`).trim(),
        label: String(pt?.label || pt?.name || `경로 포인트 ${idx + 1}`).trim(),
        note: String(pt?.note || pt?.description || '').trim(),
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        insertAfterSpotOrder,
        ...(pt?.translations && typeof pt.translations === 'object' ? { translations: pt.translations } : {}),
      };
    })
    .filter(Boolean);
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

// 3-2. 실제 도보 가능 경로(OSRM Foot Routing) 탐색
const walkRouteCache = new Map();

function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const q = s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(q), Math.sqrt(1 - q));
}

async function fetchFootLegFromOsrm(startPt, endPt) {
  const coordStr = `${Number(startPt.lng).toFixed(6)},${Number(startPt.lat).toFixed(6)};${Number(endPt.lng).toFixed(6)},${Number(endPt.lat).toFixed(6)}`;
  const key = `foot:${coordStr}`;
  if (walkRouteCache.has(key)) {
    return walkRouteCache.get(key);
  }

  const endpoints = [
    `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`,
    `https://router.project-osrm.org/route/v1/foot/${coordStr}?overview=full&geometries=geojson`,
    `https://router.project-osrm.org/route/v1/walking/${coordStr}?overview=full&geometries=geojson`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'DocentStudioBot/1.0 (walking-route)' },
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      const route = data?.routes?.[0];
      const lineCoords = route?.geometry?.coordinates;
      if (Array.isArray(lineCoords) && lineCoords.length >= 2) {
        const mapped = lineCoords
          .map(([lng, lat]) => ({ lat: Number(lat), lng: Number(lng) }))
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
        if (mapped.length >= 2) {
          const result = {
            coords: mapped,
            distanceMeters: Math.round(Number(route.distance) || 0),
            durationSeconds: Math.round(Number(route.duration) || 0),
            ok: true,
          };
          walkRouteCache.set(key, result);
          return result;
        }
      }
    } catch {
      // 다음 엔드포인트 시도
    }
  }

  const directDist = Math.round(haversineMeters(startPt, endPt));
  const fallback = {
    coords: [
      { lat: Number(startPt.lat), lng: Number(startPt.lng) },
      { lat: Number(endPt.lat), lng: Number(endPt.lng) },
    ],
    distanceMeters: directDist,
    durationSeconds: Math.round(directDist / 1.25),
    ok: false,
  };
  walkRouteCache.set(key, fallback);
  return fallback;
}

async function fetchPedestrianWalkingRoute(waypoints = []) {
  const valid = (Array.isArray(waypoints) ? waypoints : [])
    .map((w) => ({ lat: Number(w?.lat), lng: Number(w?.lng) }))
    .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng));

  if (valid.length === 0) {
    return { coords: [], distanceMeters: 0, durationSeconds: 0, engine: 'empty' };
  }
  if (valid.length === 1) {
    return { coords: [valid[0]], distanceMeters: 0, durationSeconds: 0, engine: 'single' };
  }

  const mergedCoords = [];
  let totalDistance = 0;
  let totalDuration = 0;
  let anyFallback = false;

  for (let i = 0; i < valid.length - 1; i += 1) {
    const leg = await fetchFootLegFromOsrm(valid[i], valid[i + 1]);
    if (!leg.ok) anyFallback = true;
    totalDistance += leg.distanceMeters;
    totalDuration += leg.durationSeconds;

    leg.coords.forEach((pt, pIdx) => {
      if (i > 0 && pIdx === 0) return;
      const prev = mergedCoords[mergedCoords.length - 1];
      if (!prev || prev.lat !== pt.lat || prev.lng !== pt.lng) {
        mergedCoords.push(pt);
      }
    });
  }

  return {
    coords: mergedCoords,
    distanceMeters: totalDistance,
    durationSeconds: totalDuration,
    engine: anyFallback ? 'direct-fallback' : 'osrm-foot',
  };
}

// 4. 실사 사진 검색 (네이버 우선 + Wikimedia 폴백)
const photoSearchCache = new Map();

// 네이버 썸네일(dthumb/search.pstatic)은 src 파라미터에 원본 URL이 인코딩돼 있다.
// 원본을 꺼내 쓰면 작은 썸네일 대신 실제 사진을 저장할 수 있다.
function extractOriginalFromNaverThumb(url) {
  try {
    const parsed = new URL(url);
    if (!/(dthumb-phinf|search)\.pstatic\.net$/.test(parsed.hostname)) return '';
    const src = (parsed.searchParams.get('src') || '').replace(/^"|"$/g, '').trim();
    return src.startsWith('http') ? src : '';
  } catch {
    return '';
  }
}

function normalizePhotoUrl(url) {
  let value = String(url || '').trim().replace(/&amp;/g, '&');
  // https 페이지에서 http 이미지는 혼합 콘텐츠로 차단돼 깨져 보인다.
  if (value.startsWith('http://')) value = 'https://' + value.slice('http://'.length);
  return value;
}

// 후보 URL이 실제로 이미지로 열리는지 서버에서 확인한다.
// 원본 링크는 죽었거나 핫링크 차단된 경우가 많아, 확인 없이 보여주면 깨진 이미지가 많다.
// 상태 코드·content-type만 보면 200으로 내려오는 오류 HTML, 1px 투명 이미지,
// 브라우저가 못 여는 형식이 통과해 선택 후 빈칸으로 보였다. 실제 파일 앞부분
// (매직 바이트)과 전체 크기를 확인해 진짜 사진만 통과시킨다.
function sniffImageBytes(bytes) {
  if (!bytes || bytes.length < 12) return false;
  const ascii = (start, end) => String.fromCharCode(...bytes.slice(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true; // JPEG
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return true; // PNG
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return true; // WebP
  if (ascii(0, 3) === 'GIF') return true; // GIF
  if (ascii(4, 8) === 'ftyp' && /avif|avis/.test(ascii(8, 12))) return true; // AVIF
  if (ascii(0, 2) === 'BM') return true; // BMP
  return false;
}

async function isLoadableImageUrl(url) {
  if (!url || !url.startsWith('http')) return false;
  try {
    const res = await fetchWithTimeout(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
        Range: 'bytes=0-2047',
      },
      redirect: 'follow',
    }, 2500);
    if (!res.ok || !res.body) {
      try { await res.body?.cancel(); } catch { /* 본문 취소 실패 무시 */ }
      return false;
    }
    // 전체 크기: Range 응답은 content-range의 총합, 일반 응답은 content-length.
    const rangeTotal = Number(String(res.headers.get('content-range') || '').split('/')[1]);
    const contentLength = Number(res.headers.get('content-length'));
    const totalBytes = Number.isFinite(rangeTotal) && rangeTotal > 0
      ? rangeTotal
      : (res.status === 200 && Number.isFinite(contentLength) ? contentLength : 0);
    // 2KB 미만은 1px 추적 이미지·빈 플레이스홀더일 가능성이 커서 사진으로 보지 않는다.
    if (totalBytes > 0 && totalBytes < 2048) {
      try { await res.body.cancel(); } catch { /* 본문 취소 실패 무시 */ }
      return false;
    }
    const reader = res.body.getReader();
    const chunks = [];
    let received = 0;
    try {
      while (received < 64) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) { chunks.push(value); received += value.length; }
      }
    } finally {
      try { await reader.cancel(); } catch { /* 본문 취소 실패 무시 */ }
    }
    const head = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) { head.set(chunk.subarray(0, received - offset), offset); offset += chunk.length; }
    return sniffImageBytes(head);
  } catch {
    return false;
  }
}

// 원본·썸네일을 모두 검증한다. 원본이 열려도 썸네일이 죽어 있으면 후보 그리드가
// 빈칸이 되므로, 죽은 썸네일은 원본으로 교체한다. 원본이 안 열리면 썸네일을
// 저장 URL로 승격하고, 둘 다 안 되면 버린다.
async function validatePhotoCandidates(candidates) {
  const checked = await Promise.all(candidates.map(async (cand) => {
    const url = normalizePhotoUrl(cand.url);
    const thumbUrl = normalizePhotoUrl(cand.thumbUrl || cand.url);
    const [urlOk, thumbOk] = await Promise.all([
      isLoadableImageUrl(url),
      thumbUrl === url ? Promise.resolve(true) : isLoadableImageUrl(thumbUrl),
    ]);
    if (urlOk) return { ...cand, url, thumbUrl: thumbOk ? thumbUrl : url };
    if (thumbOk && thumbUrl !== url) return { ...cand, url: thumbUrl, thumbUrl };
    return null;
  }));
  return checked.filter(Boolean);
}

async function fetchNaverImageCandidates(query, excludeSet) {
  if (!naverImageClientId || !naverImageClientSecret) return [];

  const qs = `query=${encodeURIComponent(query)}&display=50&start=1&sort=sim&filter=large`;
  const endpoints = [
    {
      url: `https://naverapihub.apigw.ntruss.com/search/v1/image?${qs}&format=json`,
      headers: {
        'X-NCP-APIGW-API-KEY-ID': naverImageClientId,
        'X-NCP-APIGW-API-KEY': naverImageClientSecret,
      },
    },
    {
      url: `https://openapi.naver.com/v1/search/image?${qs}`,
      headers: {
        'X-Naver-Client-Id': naverImageClientId,
        'X-Naver-Client-Secret': naverImageClientSecret,
      },
    },
  ];

  for (const ep of endpoints) {
    try {
      const res = await fetchWithTimeout(ep.url, { headers: ep.headers }, 4000);
      if (!res.ok) { lastNaverImageError = 'HTTP ' + res.status; continue; }
      const data = await res.json();
      const items = Array.isArray(data.items) ? data.items : [];
      const results = [];

      for (const item of items) {
        const link = normalizePhotoUrl(item.link);
        const thumbnail = normalizePhotoUrl(item.thumbnail);
        const extracted = extractOriginalFromNaverThumb(link);
        const imageUrl = extracted
          ? normalizePhotoUrl(extracted)
          : (link.startsWith('http') ? link : thumbnail);
        const lower = imageUrl.toLowerCase();
        const w = Number(item.sizewidth) || 0;
        const h = Number(item.sizeheight) || 0;
        if (!imageUrl.startsWith('http') || excludeSet.has(imageUrl) || excludeSet.has(thumbnail)) continue;
        if (/\.(svg|gif|ico)(\?|$)/i.test(lower)) continue;
        if (/logo|icon|banner|button|badge|qr|map_icon|sprite|emoticon/.test(lower)) continue;
        if ((w > 0 && w < 320) || (h > 0 && h < 220)) continue;

        results.push({
          url: imageUrl,
          thumbUrl: thumbnail.startsWith('http') ? thumbnail : imageUrl,
          title: stripHtmlTags(item.title || query) || query,
          source: 'Naver',
        });
      }
      if (results.length > 0) { lastNaverImageError = ''; return results; }
      lastNaverImageError = '검색 결과 없음';
    } catch (err) { lastNaverImageError = err?.name === 'AbortError' ? '응답 시간 초과' : String(err?.message || err);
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
      gsrlimit: '50',
      prop: 'imageinfo',
      iiprop: 'url|mime|size',
      iiurlwidth: '400',
      format: 'json',
      origin: '*',
    });
    const resp = await fetchWithTimeout(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      { headers: { 'User-Agent': 'DocentStudioBot/1.0 (local-tool)' } },
      5000
    );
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
          thumbUrl: String(info?.thumburl || url).trim() || url,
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
  refreshToken = '',
}) {
  const cacheKey = JSON.stringify({ query, name, region, era, summary, approachCue });
  let baseCandidates = photoSearchCache.get(cacheKey);
  const excludeSet = new Set(
    (Array.isArray(excludeUrls) ? excludeUrls : [])
      .map((u) => normalizePhotoUrl(u)).filter(Boolean)
  );

  if (!Array.isArray(baseCandidates) || baseCandidates.length === 0) {
    const cleanName = String(name || '').trim();
    const cleanRegion = String(region || '').trim();
    const cleanQuery = String(query || '').trim();
    const queries = [
      cleanQuery || cleanName,
      cleanRegion && cleanName && !cleanName.includes(cleanRegion) ? `${cleanRegion} ${cleanName}` : '',
      cleanName ? `${cleanName} 문화유산` : '',
      cleanName ? `${cleanName} 관광지` : '',
      cleanName && era ? `${cleanName} ${era}` : '',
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
        // 스크롤 추가 검색으로 10장씩 계속 꺼내 쓰므로 후보 풀을 넉넉히 모은다.
        if (collected.length >= 120) return true;
      }
      return false;
    };

    // 검색어를 하나씩 순차 조회하면 위키미디어 폴백만 최대 7회 x 수 초가 걸려
    // 전체 타임아웃(15초)을 넘겼다. 병렬로 조회하고 검색어 순서대로 병합한다.
    const naverLists = await Promise.all(queries.map((q) => fetchNaverImageCandidates(q, new Set())));
    for (const list of naverLists) {
      if (pushUnique(list)) break;
    }

    if (collected.length < 40) {
      const fallbackQueries = [
        ...queries,
        cleanName ? `${cleanName} Busan` : '',
        cleanName ? `${cleanName} Korea` : '',
      ]
        .map((q) => q.trim())
        .filter((q, idx, arr) => q && arr.indexOf(q) === idx);
      const wikiLists = await Promise.all(
        fallbackQueries.map((q) => fetchWikimediaFallbackCandidates(q, new Set()))
      );
      for (const list of wikiLists) {
        if (pushUnique(list)) break;
      }
    }

    const relevanceTerms = [cleanName, cleanQuery, cleanRegion]
      .map((term) => term.toLowerCase().replace(/\s+/g, ''))
      .filter((term) => term.length >= 2);
    const ranked = collected
      .map((item) => {
        const haystack = `${item.title || ''} ${item.url || ''}`.toLowerCase().replace(/\s+/g, '');
        const score = relevanceTerms.reduce((total, term, index) => {
          if (!term || !haystack.includes(term)) return total;
          return total + (index === 0 ? 10 : index === 1 ? 7 : 3);
        }, 0);
        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item);
    baseCandidates = ranked;
    if (baseCandidates.length > 0) photoSearchCache.set(cacheKey, baseCandidates);
  }

  // 추가 검색에서는 이전에 보여준 이미지를 모두 제외하고, 남은 후보만 검증해 보여준다.
  const unseen = baseCandidates.filter(
    (c) => !excludeSet.has(normalizePhotoUrl(c.url)) && !excludeSet.has(normalizePhotoUrl(c.thumbUrl))
  );
  const validated = [];
  for (let i = 0; i < unseen.length && validated.length < 10; i += 8) {
    validated.push(...await validatePhotoCandidates(unseen.slice(i, i + 8)));
  }
  const candidates = validated.slice(0, 10);
  const picked = candidates[fallbackIndex % candidates.length] || candidates[0];
  return {
    imageUrl: picked?.url || getDefaultSpotPhoto(fallbackIndex, name || query),
    candidates,
    exhausted: candidates.length === 0,
    naverConfigured: Boolean(naverImageClientId && naverImageClientSecret),
    naverError: lastNaverImageError,
  };
}

// 5. Gemini 호출 공통 헬퍼
function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

// 무료 티어 분당 한도(15회)에 걸리지 않도록, 지정한 호출은 시작 간격을 띄운다.
// 번역처럼 호출이 몰리는 경로에서 paceMs를 넘긴다.
let geminiPaceChain = Promise.resolve();
let lastGeminiCallStartedAt = 0;
function paceGeminiCall(minIntervalMs) {
  if (!minIntervalMs) return Promise.resolve();
  const run = geminiPaceChain.then(async () => {
    const wait = lastGeminiCallStartedAt + minIntervalMs - Date.now();
    if (wait > 0) await sleepMs(wait);
    lastGeminiCallStartedAt = Date.now();
  });
  geminiPaceChain = run.catch(() => {});
  return run;
}

function parseGeminiRetryAfterMs(res, data, message) {
  const header = res?.headers?.get?.('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds > 0) return Math.round(seconds * 1000);
    const at = Date.parse(header);
    if (Number.isFinite(at)) return Math.max(0, at - Date.now());
  }
  const details = data?.error?.details;
  if (Array.isArray(details)) {
    for (const detail of details) {
      const delay = detail?.retryDelay;
      const match = typeof delay === 'string' && delay.match(/^([\d.]+)s$/);
      if (match) return Math.round(Number(match[1]) * 1000);
    }
  }
  const text = String(message || '');
  const hms = text.match(/retry in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s/i);
  if (hms) {
    return Math.round(
      (Number(hms[1] || 0) * 3600 + Number(hms[2] || 0) * 60 + Number(hms[3])) * 1000);
  }
  return null;
}

// 출력 한도 등으로 중간에 잘린 JSON을 최대한 복구한다.
// 열린 문자열·괄호를 닫고, 마지막 불완전한 이스케이프/쉼표를 정리한다.
function repairTruncatedJson(text) {
  let repaired = String(text || '').trim();
  const firstBrace = repaired.indexOf('{');
  const firstBracket = repaired.indexOf('[');
  const start = [firstBrace, firstBracket].filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (start > 0) repaired = repaired.slice(start);
  const stack = [];
  let inString = false;
  let escaped = false;
  for (const ch of repaired) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{' || ch === '[') stack.push(ch);
    else if (ch === '}' || ch === ']') stack.pop();
  }
  if (escaped) repaired = repaired.slice(0, -1);
  if (inString) repaired += '"';
  repaired = repaired.replace(/,\s*$/, '');
  // 값이 오지 않은 채 잘린 "key": 형태는 버린다.
  repaired = repaired.replace(/,?\s*"(?:[^"\\]|\\.)*"\s*:\s*$/, '');
  repaired = repaired.replace(/,\s*$/, '');
  while (stack.length) {
    repaired += stack.pop() === '{' ? '}' : ']';
  }
  return repaired.replace(/,\s*([}\]])/g, '$1');
}

function parseGeminiJsonText(rawText) {
  const cleaned = String(rawText || '').replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (firstErr) {
    try {
      return JSON.parse(repairTruncatedJson(cleaned));
    } catch {
      const err = new Error(`Gemini JSON 파싱 실패: ${firstErr.message}`);
      err.code = 'GEMINI_JSON_PARSE';
      throw err;
    }
  }
}

async function callGeminiJsonOnce({ model, systemInstruction, prompt, responseSchema, temperature = 0.7, timeoutMs = 40000 }) {
  if (!geminiApiKey) {
    throw new Error('.env.local에 GEMINI_API_KEY가 설정되어 있지 않습니다.');
  }
  const chosenModel = FREE_GEMINI_MODELS.has(model) ? model : 'gemini-3.1-flash-lite';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    chosenModel
  )}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

  let res;
  try {
    res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            // gemini-3.6-flash는 기본 사고 수준(medium)+낮은 temperature에서
            // 사고 토큰이 출력 한도를 소진하거나 반복에 빠져 빈 응답이 잦다.
            temperature: chosenModel === 'gemini-3.6-flash' ? 1 : temperature,
            maxOutputTokens: 8192,
            thinkingConfig: { thinkingLevel: 'low' },
            responseMimeType: 'application/json',
            responseSchema,
          },
        }),
      },
      timeoutMs
    );
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Gemini 응답 시간 초과 (${Math.round(timeoutMs / 1000)}초, ${chosenModel}). 모델을 바꾸거나 다시 시도해 주세요.`);
    }
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMessage = data?.error?.message || `HTTP ${res.status}`;
    const retryAfterMs = parseGeminiRetryAfterMs(res, data, apiMessage);
    // 무료 한도 초과는 영어 원문 대신 한도·재시도 시각을 한국어로 알린다.
    // 한도를 넘겨도 자동 과금은 되지 않고, 시간이 지나면 다시 쓸 수 있다.
    const isQuota = res.status === 429 || /quota|RESOURCE_EXHAUSTED/i.test(apiMessage);
    let message = `Gemini API 오류 (${chosenModel}): ${apiMessage}`;
    if (isQuota) {
      const limitMatch = apiMessage.match(/limit:\s*(\d+)/i);
      const perDay = /per day/i.test(apiMessage);
      const retryText = retryAfterMs
        ? ' 약 ' + (retryAfterMs >= 3600000
          ? Math.floor(retryAfterMs / 3600000) + '시간 '
            + Math.round((retryAfterMs % 3600000) / 60000) + '분'
          : Math.max(1, Math.round(retryAfterMs / 60000)) + '분')
          + ' 후 다시 시도해 주세요.'
        : ' 잠시 후 다시 시도해 주세요.';
      message = `Gemini 무료 한도 초과 (${chosenModel}`
        + (limitMatch ? `, ${perDay ? '하루' : '한도'} ${limitMatch[1]}회` : '')
        + `).${retryText} 한도를 넘겨도 자동 과금은 되지 않습니다.`;
    }
    const err = new Error(message);
    err.status = res.status;
    err.retryAfterMs = retryAfterMs;
    throw err;
  }

  const rawText = (data?.candidates?.[0]?.content?.parts || [])
    .filter((part) => !part.thought)
    .map((part) => part.text || '')
    .join('');
  if (!rawText) {
    const finish = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || '';
    throw new Error('Gemini 응답에서 데이터를 받지 못했습니다.' + (finish ? ' (' + finish + ')' : ''));
  }

  return parseGeminiJsonText(rawText);
}

async function callGeminiJson(args) {
  // 429/한도·일시 과부하·JSON 잘림은 retry-after만큼 기다렸다 최대 3회 재시도한다.
  // 무료 한도는 모델별로 따로라, 실패하면 다른 무료 모델로 바꿔 한도를 피한다.
  const fallbackModels = ['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'];
  let model = args.model;
  let lastErr = null;
  // 호출자 시간 예산이 짧으면 maxAttempts로 재시도 횟수를 줄인다.
  // 긴 백오프 대기가 전체 제한(58초)을 넘기는 것을 막는다.
  const maxAttempts = Number.isFinite(args.maxAttempts) ? args.maxAttempts : 3;
  for (let attempt = 0; attempt <= maxAttempts; attempt += 1) {
    try {
      await paceGeminiCall(args.paceMs);
      return await callGeminiJsonOnce({ ...args, model });
    } catch (err) {
      lastErr = err;
      const message = String(err?.message || '');
      if (/GEMINI_API_KEY/.test(message) || attempt >= maxAttempts) throw err;
      const retryable = err?.status === 429 || err?.status === 503
        || err?.code === 'GEMINI_JSON_PARSE'
        || /quota|rate limit|high demand|RESOURCE_EXHAUSTED|Unterminated string|시간 초과|데이터를 받지 못했습니다|무료 한도/i.test(message);
      const nextModel = fallbackModels.find(
        (candidate) => candidate !== model
          && fallbackModels.indexOf(candidate) > fallbackModels.indexOf(model));
      if (!retryable && !nextModel) throw err;
      if (nextModel) {
        console.warn('[Gemini] ' + model + ' 실패, ' + nextModel + '로 재시도:', message);
        model = nextModel;
        continue;
      }
      if (!retryable) throw err;
      const backoffMs = err?.code === 'GEMINI_JSON_PARSE'
        ? 1000
        : ([5000, 15000, 30000][attempt] || 30000);
      const waitMs = Math.min(err?.retryAfterMs ?? backoffMs, 65000);
      console.warn(`[Gemini] 재시도 ${attempt + 1}/3, ${Math.round(waitMs / 1000)}초 대기:`, message);
      await sleepMs(waitMs);
    }
  }
  throw lastErr;
}

async function generateCourseOutlineWithGemini({ model = 'gemini-3.1-flash-lite', concept, spotCount = 4, transportMode, allowTransport }) {
  if (!concept || !concept.trim()) {
    throw new Error('코스 컨셉 설명을 입력해 주세요.');
  }
  const count = Math.min(10, Math.max(2, Number(spotCount) || 4));
  // 이동 방식 기본값은 도보만(교통수단 불허). 명시적으로 허용한 경우에만 교통수단을 쓴다.
  const transportAllowed = transportMode === 'walk-transport' || allowTransport === true;
  const resolvedTransportMode = transportAllowed ? 'walk-transport' : 'walk-only';
  const transportRules = transportAllowed
    ? [
        '- 이동 방식: 도보 + 교통수단 허용. 기본은 도보이며, 가까운 스팟끼리는 도보로 묶어 구역(클러스터) 단위로 구성하세요.',
        '- 교통수단은 도보 1.5km·20분을 넘는 먼 구간에서만 허용하고, 그런 구간은 최소 개수로 줄이세요. 환승이 복잡한 동선은 피하세요.',
        '- 먼 구간은 해당 스팟의 approachCue에 이용할 교통수단(버스·지하철·택시 등)과 대략 소요 시간을 명시하세요. 예: "다음 스팟까지 버스 약 15분". 도보 구간은 거리와 시간을 명시하세요. 예: "다음 스팟까지 도보 600m·약 9분".',
      ]
    : [
        '- 이동 방식: 도보만 (교통수단 불허). 처음부터 끝까지 모든 스팟을 도보로만 이동할 수 있어야 하며, 스팟 간 이동에 버스·지하철·택시·차량 등 교통수단 이용을 전제하지 마세요.',
        '- 인접 스팟 간 도보 거리는 원칙적으로 300m~1.2km, 최대 1.5km 이내(구간 도보 5~20분)로 제한하세요. 이보다 먼 후보는 더 가까운 대체 스팟으로 교체하거나 중간 스팟을 배치하세요.',
        '- 강·고속도로·철도·산 능선처럼 도보로 건널 수 없는 장애물 건너편 스팟은 넣지 마세요. 실제 보행로(다리·횡단보도·산책로)로 이어지는 스팟만 고르세요.',
        '- 컨셉에 서로 먼 명소가 섞여 있으면 범위를 한 동네·한 구역으로 좁혀 도보 가능한 스팟만으로 구성하고, 먼 명소는 제외하세요.',
        '- 각 스팟의 approachCue에 관람 포인트와 함께, 마지막 스팟을 제외하고 다음 스팟까지의 도보 이동 안내(방향·거리·시간)를 한 줄로 포함하세요. 예: "다음 스팟까지 강변 산책로로 도보 600m·약 9분".',
      ];

  const parsed = await callGeminiJson({
    model,
    temperature: 0.7,
    systemInstruction: [
      '당신은 국내외 문화유산 및 현장 도보 코스를 기획하는 오디오 도슨트 코스 설계자입니다.',
      '사용자가 설명한 컨셉을 바탕으로 현장 이동 동선이 자연스러운 코스 기본정보, 스팟 목록, 그리고 각 스팟의 실제 위치 좌표(lat, lng)를 구성하세요.',
      '국내 지역이면 한국 좌표(위도 33~38.6, 경도 125~131), 해외 지역이면 해당 도시·국가 실제 좌표를 부여하세요.',
      '각 스팟은 지도에서 서로 다른 지점에 찍히도록 구분되는 위도(lat)와 경도(lng)를 반드시 부여하세요. 좌표는 실제 위치를 정확히 반영해야 하며, 동선을 그럴듯하게 보이려고 좌표를 임의로 옮기거나 벌리지 마세요.',
      '스팟 순서는 이동 동선 최적화를 최우선으로 정하세요. 전체 이동 거리가 가장 짧아지는 순서로 배열하고, 주제·시대 순서는 동선을 해치지 않는 범위에서만 반영하세요.',
      '동선은 시작점에서 종료점까지 한 방향으로 진행해야 합니다. 이미 지나온 지역으로 되돌아오기, 역주행, 동선이 서로 교차하기, 지그재그로 오가기는 금지합니다.',
      '반드시 요청한 JSON 스키마로만 응답하세요.',
    ].join('\n'),
    prompt: [
      `사용자 컨셉 설명: ${concept.trim()}`,
      `목표 스팟 수: ${count}개`,
      `이동 방식: ${transportAllowed ? '도보 + 교통수단 허용' : '도보만 (교통수단 불허 · 기본)'}`,
      '요구사항:',
      '- title: 부제로 사용할 매력적이고 명확한 코스명 (12~30자 내외). 코스명은 사용자가 직접 작성하므로 title은 부제 칸에 들어간다',
      '- subtitle: title과 같은 부제 문구 (15~40자 내외)',
      '- region: 주요 지역명 (예: 부산 동래구, 서울 종로구, 교토 히가시야마, 파리 마레지구 등)',
      '- themes: 코스 테마 배열. 다음 중 해당하는 것을 1~3개 선택(중복 지정 가능, 첫 번째가 대표 테마): 사찰·신앙 / 역사·유적 / 항구·바다 / 마을·골목 / 자연·산책 / 근대·도시 / 시장·먹거리 / 야경·전망',
      '- regionCategory: 지역 구분. 반드시 다음 중 하나만 선택: 서울·경기 / 경상 / 전라 / 충청 / 강원·제주 / 해외 / 기타 (해외 지역이면 반드시 해외)',
      '- difficulty: 걷는 강도. 반드시 다음 중 하나만 선택: 가벼운 산책 / 보통 답사 / 심화 코스',
      `- totalWalkMinutes: 예상 총 소요 시간(분 단위 정수). ${transportAllowed ? '도보·교통수단 이동 시간' : '스팟 간 도보 이동 시간(도보 속도 시속 4km, 1km에 약 15분 기준)'}과 스팟별 관람 시간(각 5~10분)을 합한 현실적인 값으로, 구간 거리 합계와 모순되지 않게 계산하세요`,
      '- trailheadLat, trailheadLng: 시작 지점 위도·경도 (소수점 6자리 실수)',
      `- spots: 이동 동선 순서대로 ${count}개의 스팟 배열. 순서를 정하기 전에 후보 스팟들의 실제 위치를 비교해 전체 이동 거리가 최소가 되는 순서를 고르세요. 가까운 스팟끼리 묶고, 한 번 떠난 구역으로 다시 돌아오지 마세요`,
      '- 좌표 기준으로도 인접 스팟 간 거리가 위 구간 제한을 만족해야 합니다. 지도에 순서대로 찍었을 때 한 방향으로 이어지는 동선이어야 합니다',
      ...transportRules,
      '  각 스팟 요소: { "name": "지점명", "era": "시대", "summary": "핵심 특징 한 줄 요약", "approachCue": "관람 포인트와 다음 스팟 이동 안내", "lat": 35.2112, "lng": 129.0834 }',
    ].join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING' },
        subtitle: { type: 'STRING' },
        region: { type: 'STRING' },
        regionCategory: { type: 'STRING' },
        themes: { type: 'ARRAY', items: { type: 'STRING' } },
        difficulty: { type: 'STRING' },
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
      required: ['title', 'subtitle', 'region', 'regionCategory', 'themes', 'difficulty', 'totalWalkMinutes', 'spots'],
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

  // 스팟 사진과 대표 사진을 한꺼번에 병렬 조회한다. 순차/제한 병렬로 돌리면
  // 사진 검색만으로 수십 초가 걸려 컨셉 생성 전체 타임아웃을 넘겼다.
  const [coverFound] = await Promise.all([
    fetchRealSpotPhotoCandidates({
      query: `${regionName} ${titleStr}`.trim(),
      name: titleStr,
      region: regionName,
      summary: String(parsed.subtitle || ''),
      fallbackIndex: 0,
    }),
    ...spots.map(async (sp, idx) => {
      const found = await fetchRealSpotPhotoCandidates({
        name: sp.name,
        region: regionName,
        era: sp.era,
        summary: sp.summary,
        approachCue: sp.approachCue,
        fallbackIndex: idx,
      });
      sp.imageUrl = found.imageUrl;
    }),
  ]);
  // 병렬 조회라 같은 사진이 겹칠 수 있어, 겹친 스팟은 기본 사진으로 바꾼다.
  const usedPhotos = new Set();
  spots.forEach((sp, idx) => {
    if (!sp.imageUrl || usedPhotos.has(sp.imageUrl)) {
      sp.imageUrl = getDefaultSpotPhoto(idx, sp.name);
    }
    usedPhotos.add(sp.imageUrl);
  });

  // 생성된 동선의 구간 거리를 좌표 기준으로 점검해 화면 로그로 알려준다.
  // 도보만 코스에서 1.5km를 넘는 구간이 있으면 스팟 교체·순서 조정이 필요하다.
  const segmentMeters = [];
  for (let i = 1; i < spots.length; i += 1) {
    segmentMeters.push(Math.round(haversineMeters(spots[i - 1], spots[i])));
  }
  const routeCheck = {
    segmentMeters,
    totalMeters: segmentMeters.reduce((sum, m) => sum + m, 0),
    maxSegmentMeters: segmentMeters.length ? Math.max(...segmentMeters) : 0,
    longSegmentCount: transportAllowed ? 0 : segmentMeters.filter((m) => m > 1500).length,
  };

  return {
    title: titleStr,
    subtitle: String(parsed.subtitle || '').trim(),
    region: regionName,
    regionCategory: normalizeRegionCategoryValue(parsed.regionCategory, regionName, titleStr),
    theme: joinThemeValues(parsed.themes ?? parsed.theme, titleStr),
    themes: normalizeThemeValues(parsed.themes ?? parsed.theme, titleStr),
    difficulty: String(parsed.difficulty || '').trim()
      ? normalizeDifficultyValue(parsed.difficulty)
      : inferDifficultyValue(parsed.totalWalkMinutes),
    totalWalkMinutes: Number(parsed.totalWalkMinutes) || 60,
    transportMode: resolvedTransportMode,
    allowTransport: transportAllowed,
    routeCheck,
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

const SCENARIO_LANGUAGE_GUIDES = {
  ko: { label: '한국어', output: '순수 구어체 한국어' },
  en: { label: 'English', output: 'natural spoken English' },
  ja: { label: 'Japanese', output: 'natural spoken Japanese' },
  zh: { label: 'Simplified Chinese', output: 'natural spoken Simplified Chinese' },
  fr: { label: 'French', output: 'natural spoken French' },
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
  language = 'ko',
}) {
  const langGuide = SCENARIO_LANGUAGE_GUIDES[language] || SCENARIO_LANGUAGE_GUIDES.ko;
  const baseLengthSpec = LENGTH_GUIDES[lengthMode] || LENGTH_GUIDES.medium;
  // 영어·프랑스어는 글자 수가 아니라 단어 수 기준으로 같은 낭독 길이를 맞춘다.
  const lengthSpec = (language === 'en' || language === 'fr')
    ? {
        short: { bodyRule: 'about 70-100 words (3-4 concise sentences)', walkRule: 'about 25-40 words (1-2 sentences)' },
        medium: { bodyRule: 'about 130-180 words (a standard stop narration)', walkRule: 'about 40-60 words (2-3 sentences)' },
        long: { bodyRule: 'about 220-300 words (rich historical context and detail)', walkRule: 'about 60-90 words (3-4 sentences)' },
      }[lengthMode] || { bodyRule: 'about 130-180 words', walkRule: 'about 40-60 words' }
    : baseLengthSpec;
  const parsed = await callGeminiJson({
    model,
    temperature: 0.7,
    systemInstruction: [
      '당신은 국내외 문화유산 및 현장 도보 코스 오디오 도슨트 시나리오 작가입니다.',
      `TTS로 자연스럽게 읽히도록 구두점과 호흡을 살려 ${langGuide.output}로 작성하세요. 출력 본문은 반드시 ${langGuide.label}로만 쓰세요.`, 
      '한국 지명·문화유산명은 대상 언어에서 통용되는 번역·로마자 표기로 써서 외국인 방문객이 장소를 알아볼 수 있게 하세요.',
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
      existingBody ? `기존 해설 본문 참고:\n${existingBody}` : '',
      includeWalk && existingWalkBody ? `기존 이동 멘트 본문 참고:\n${existingWalkBody}` : '',
      [
        '구성 원칙:',
        '- 스팟명이나 부제·소제목을 따로 만들지 마세요.',
        '- 스팟명은 첫 문장이나 도입부의 문맥 속에 자연스럽게 녹여 넣고, 스팟명만 단독 문장으로 앞세우지 마세요.',
        '- 제목처럼 끊어 읽히는 표현 없이 처음부터 끝까지 하나의 해설 흐름으로 이어지게 쓰세요.',
        includeWalk ? '- 이동 멘트도 제목 없이, 다음 장소와 이동 방향을 문장 속에 자연스럽게 녹여 쓰세요.' : '',
      ].filter(Boolean).join('\n'),
      `요구사항:\n1) body: 현장 해설 (${lengthSpec.bodyRule})${includeWalk ? `\n2) walkBody: 이동 멘트 (${lengthSpec.walkRule})` : ''}`,
      extraInstruction ? `추가 지시사항: ${extraInstruction}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        body: { type: 'STRING' },
        ...(includeWalk ? { walkBody: { type: 'STRING' } } : {}),
      },
      required: includeWalk ? ['body', 'walkBody'] : ['body'],
    },
  });

  return {
    // 기존 데이터 구조와 호환되도록 빈 제목을 유지하되, 부제는 만들지 않는다.
    title: '',
    body: String(parsed.body || '').trim(),
    walkTitle: '',
    walkBody: includeWalk ? String(parsed.walkBody || '').trim() : '',
  };
}

// 외국어 시나리오는 새로 쓰지 않고 한국어 원문을 번역한다.
async function translateScenarioWithGemini({
  model = 'gemini-3.1-flash-lite',
  language = 'en',
  persona = 'story',
  pointName = '',
  body = '',
  walkBody = '',
  includeWalk = true,
}) {
  const langGuide = SCENARIO_LANGUAGE_GUIDES[language];
  if (!langGuide || language === 'ko') throw new Error('번역 언어를 확인해 주세요.');
  if (!String(body || '').trim()) throw new Error('한국어 원문이 없습니다. 먼저 한글 시나리오를 생성해 주세요.');
  const parsed = await callGeminiJson({
    model,
    temperature: 0.3,
    timeoutMs: 50000,
    systemInstruction: [
      `You are a professional translator for a Korean cultural-heritage walking-tour audio docent. Translate the Korean narration script into ${langGuide.output}.`,
      'Translate faithfully and in full: do not add, omit, summarize, or rewrite facts, and preserve paragraph breaks, tone, and persona character.',
      'Korean place and heritage names: use the established translation or romanization for the target language so a foreign visitor can recognize the location.',
      'No markdown symbols, emoji, or parenthetical notes. Respond with JSON only, matching the requested schema.',
    ].join('\n'),
    prompt: [
      pointName ? `지점명(한국어): ${pointName}` : '',
      `페르소나(${persona}): ${PERSONA_GUIDES[persona] || PERSONA_GUIDES.story}`,
      '한국어 원문 JSON:',
      JSON.stringify({
        body: String(body || ''),
        ...(includeWalk ? { walkBody: String(walkBody || '') } : {}),
      }),
    ].filter(Boolean).join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        body: { type: 'STRING' },
        ...(includeWalk ? { walkBody: { type: 'STRING' } } : {}),
      },
      required: includeWalk ? ['body', 'walkBody'] : ['body'],
    },
  });
  return {
    title: '',
    body: String(parsed.body || '').trim(),
    walkTitle: '',
    walkBody: includeWalk ? String(parsed.walkBody || '').trim() : '',
  };
}

// 시나리오 번역은 스팟마다 호출하면 무료 한도(요청 건수)를 빨리 먹는다.
// 같은 언어·페르소나 항목을 묶어 한 번에 번역한다.
async function translateScenariosBatchWithGemini({
  model = 'gemini-3.1-flash-lite',
  language = 'en',
  persona = 'story',
  items = [],
}) {
  const langGuide = SCENARIO_LANGUAGE_GUIDES[language];
  if (!langGuide || language === 'ko') throw new Error('번역 언어를 확인해 주세요.');
  const valid = (items || []).filter((item) => String(item?.body || '').trim());
  if (!valid.length) throw new Error('한국어 원문이 없습니다. 먼저 한글 시나리오를 생성해 주세요.');
  const parsed = await callGeminiJson({
    model,
    temperature: 0.3,
    timeoutMs: 40000,
    paceMs: 4100,
    maxAttempts: 2,
    systemInstruction: [
      `You are a professional translator for a Korean cultural-heritage walking-tour audio docent. Translate each Korean narration script into ${langGuide.output}.`,
      'Translate faithfully and in full: do not add, omit, summarize, or rewrite facts, and preserve paragraph breaks, tone, and persona character.',
      'Korean place and heritage names: use the established translation or romanization for the target language so a foreign visitor can recognize the location.',
      'Return one item per input item with the exact same key. No markdown symbols, emoji, or parenthetical notes. Respond with JSON only, matching the requested schema.',
    ].join('\n'),
    prompt: [
      `페르소나(${persona}): ${PERSONA_GUIDES[persona] || PERSONA_GUIDES.story}`,
      '한국어 원문 JSON:',
      JSON.stringify({
        items: valid.map((item) => ({
          key: item.key,
          pointName: item.pointName || '',
          body: String(item.body || ''),
          walkBody: item.includeWalk ? String(item.walkBody || '') : '',
        })),
      }),
    ].join('\n'),
    responseSchema: {
      type: 'OBJECT',
      properties: {
        items: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              key: { type: 'STRING' },
              body: { type: 'STRING' },
              walkBody: { type: 'STRING' },
            },
            required: ['key', 'body', 'walkBody'],
          },
        },
      },
      required: ['items'],
    },
  });
  return (parsed.items || []).map((item) => ({
    key: item.key,
    body: String(item.body || '').trim(),
    walkBody: String(item.walkBody || '').trim(),
  }));
}

// 6. TTS 합성 (Google Cloud TTS + Gemini TTS)
// Gemini TTS는 앱에서 DB 음성이 없을 때 생성해 재생하는 고급 생성형 모델이다.
// 무료 티어는 하루 요청 수 한도가 작아(계정별 상이) 대량 일괄 생성 시
// 429 한도 초과가 날 수 있고, 유료 티어는 토큰 단위로 과금된다.
const GEMINI_TTS_MODEL = 'gemini-2.5-flash-preview-tts';
const GEMINI_PERSONA_STYLES = {
  story: '현장에서 여행자에게 곁에서 들려주는 다정한 한국어 오디오 도슨트처럼 자연스럽고 편안하게 낭독하세요.',
  kids: '아이에게 옛날 이야기를 들려주는 다정하고 생동감 있는 선생님처럼 따뜻하게 낭독하세요.',
  architecture: '박물관 전문 큐레이터처럼 또렷하고 신뢰감 있으며 차분한 톤으로 낭독하세요.',
  travelogue: '차분하고 깊이 있는 한국 문화다큐멘터리 해설가처럼, 산사를 거닐며 말하듯 자연스러운 호흡과 감정을 담아 낭독하세요.',
};

function wrapPcmWithWavHeader(pcmBuffer, sampleRate) {
  const channels = 1;
  const bitDepth = 16;
  const blockAlign = channels * (bitDepth / 8);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * blockAlign, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

// Gemini wav(무압축)를 mp3 64kbps로 바꿔 저장·전송 크기를 약 1/6로 줄인다.
// 변환 실패 시 null을 돌려 호출 쪽이 wav 원본을 쓰게 한다.
function encodeWavBufferToMp3(wavBuffer, kbps = 64) {
  try {
    if (wavBuffer.length < 44) return null;
    if (wavBuffer.toString('ascii', 0, 4) !== 'RIFF') return null;
    let channels = 0;
    let sampleRate = 0;
    let bitsPerSample = 0;
    let pcm = null;
    let offset = 12;
    while (offset + 8 <= wavBuffer.length) {
      const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = wavBuffer.readUInt32LE(offset + 4);
      const chunkStart = offset + 8;
      if (chunkId === 'fmt ') {
        channels = wavBuffer.readUInt16LE(chunkStart + 2);
        sampleRate = wavBuffer.readUInt32LE(chunkStart + 4);
        bitsPerSample = wavBuffer.readUInt16LE(chunkStart + 14);
      } else if (chunkId === 'data') {
        pcm = wavBuffer.subarray(chunkStart, Math.min(wavBuffer.length, chunkStart + chunkSize));
        break;
      }
      offset = chunkStart + chunkSize + (chunkSize % 2);
    }
    if (!pcm || !channels || !sampleRate || bitsPerSample !== 16) return null;
    const frameCount = Math.floor(pcm.length / 2 / channels);
    const left = new Int16Array(frameCount);
    const right = channels > 1 ? new Int16Array(frameCount) : undefined;
    for (let i = 0; i < frameCount; i += 1) {
      left[i] = pcm.readInt16LE(i * channels * 2);
      if (right) right[i] = pcm.readInt16LE(i * channels * 2 + 2);
    }
    const encoder = new lamejs.Mp3Encoder(channels, sampleRate, kbps);
    const chunks = [];
    for (let i = 0; i < frameCount; i += 1152) {
      const encoded = encoder.encodeBuffer(left.subarray(i, i + 1152), right?.subarray(i, i + 1152));
      if (encoded.length) chunks.push(Buffer.from(encoded));
    }
    const tail = encoder.flush();
    if (tail.length) chunks.push(Buffer.from(tail));
    return chunks.length ? Buffer.concat(chunks) : null;
  } catch {
    return null;
  }
}

async function synthesizeGeminiWav({ text, voiceName, speakingRate = 1.0, persona = 'story', language = 'ko' }) {
  if (!geminiApiKey) {
    const err = new Error('Gemini API 키가 없습니다. Vercel 환경변수 GEMINI_API_KEY(또는 EXPO_PUBLIC_GEMINI_API_KEY)를 설정해 주세요.');
    err.code = 'GEMINI_API_KEY_MISSING';
    err.statusCode = 503;
    throw err;
  }
  const speaker = voiceName.replace(/^Gemini-/, '').trim();
  const rate = Number(speakingRate) || 1.0;
  let promptText;
  if (language && language !== 'ko') {
    const langName = { en: 'English', ja: 'Japanese', zh: 'Simplified Chinese', fr: 'French' }[language] || language;
    const tone = persona === 'kids' ? 'a warm, lively storyteller speaking to a child'
      : persona === 'architecture' ? 'a clear, trustworthy museum curator'
      : persona === 'travelogue' ? 'a calm cultural-documentary narrator'
      : 'a friendly audio docent walking beside the visitor';
    const pace = rate <= 0.92 ? ' Read a little slower than usual.' : rate >= 1.08 ? ' Read a little faster than usual.' : '';
    promptText = `Read the script aloud in ${langName} as ${tone}, with natural pacing and emotion.${pace} Pronounce Korean place names in the way written in the script.\n`
      + 'Do not read these instructions; read only the script below.\n\n' + text.trim();
  } else {
    const style = GEMINI_PERSONA_STYLES[persona] || GEMINI_PERSONA_STYLES.story;
    const paceHint = rate <= 0.92 ? '평소보다 조금 천천히 읽어 주세요.\n'
      : rate >= 1.08 ? '평소보다 조금 빠르게 읽어 주세요.\n' : '';
    promptText = style + '\n' + paceHint
      + '지시문은 읽지 말고 아래 원고만 자연스럽게 읽어 주세요.\n\n' + text.trim();
  }

  let res;
  try {
    res = await fetchWithTimeout(
      'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_TTS_MODEL
        + ':generateContent?key=' + encodeURIComponent(geminiApiKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: speaker } },
            },
          },
        }),
      },
      55000
    );
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Gemini TTS 응답 시간 초과 (55초). 원고 길이를 줄이거나 다시 시도해 주세요.');
    }
    throw err;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let apiMessage = '';
    try { apiMessage = JSON.parse(errText)?.error?.message || ''; } catch { /* JSON 아님 */ }
    if (res.status === 429) {
      const err = new Error('Gemini TTS 무료 티어 일일/분당 한도를 초과했습니다. 내일 다시 시도하거나 유료 티어로 전환해 주세요.'
        + (apiMessage ? ' (' + apiMessage.slice(0, 160) + ')' : ''));
      err.code = 'GEMINI_TTS_QUOTA_EXCEEDED';
      err.statusCode = 429;
      throw err;
    }
    if (res.status === 401 || res.status === 403) {
      const err = new Error('Gemini API 키 인증에 실패했습니다. GEMINI_API_KEY 값을 확인해 주세요.');
      err.code = 'GEMINI_API_KEY_INVALID';
      err.statusCode = 503;
      throw err;
    }
    throw new Error('Gemini TTS 오류 (' + res.status + '): ' + (apiMessage || errText.slice(0, 160)));
  }

  const data = await res.json().catch(() => null);
  const inline = data?.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
  if (!inline?.data) {
    throw new Error('Gemini TTS 응답에 오디오 데이터가 없습니다.');
  }
  const rawBuffer = Buffer.from(inline.data, 'base64');
  const mime = String(inline.mimeType || '').toLowerCase();
  if (mime.includes('wav')) return rawBuffer;
  const rateMatch = mime.match(/rate=(\d+)/);
  return wrapPcmWithWavHeader(rawBuffer, rateMatch ? Number(rateMatch[1]) : 24000);
}


// Chirp 3: HD 등은 긴 문장/긴 텍스트를 INVALID_ARGUMENT(sentences too long)로
// 거부한다(일·중은 400자 묶음도 거부됨을 확인). 문장 단위로 잘라
// 80자 이하 묶음으로 나눠 합성한 뒤 MP3를 잇는다.
function splitTtsText(text, maxLen = 80) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.match(/[^.!?。！？…]+[.!?。！？…]*\s*/g) || [clean];
  const chunks = [];
  let current = '';
  const push = () => { if (current.trim()) chunks.push(current.trim()); current = ''; };
  for (let sentence of sentences) {
    while (sentence.length > maxLen) {
      // 쉼표·공백 지점에서 자르고, 없으면 강제 절단
      let cut = Math.max(
        sentence.lastIndexOf(',', maxLen), sentence.lastIndexOf('、', maxLen),
        sentence.lastIndexOf('，', maxLen), sentence.lastIndexOf(' ', maxLen),
      );
      if (cut < maxLen * 0.4) cut = maxLen;
      else cut += 1;
      if (current && current.length + cut > maxLen) push();
      current += sentence.slice(0, cut);
      push();
      sentence = sentence.slice(cut);
    }
    if (current.length + sentence.length > maxLen) push();
    current += sentence;
  }
  push();
  return chunks.length ? chunks : [clean];
}

async function synthesizeAudio({ text, voiceName, speakingRate = 1.0, pitch = 0.0, persona = 'story', language = 'ko' }) {
  if (!text || !text.trim()) throw new Error('합성할 텍스트가 비어 있습니다.');
  if (!voiceName || !voiceName.trim()) throw new Error('보이스 이름을 지정해 주세요.');
  const name = voiceName.trim();

  if (name.startsWith('Gemini-')) {
    const wavBuffer = await synthesizeGeminiWav({ text, voiceName: name, speakingRate, persona, language });
    await recordTtsUsage(name, text.trim().length);
    const mp3Buffer = encodeWavBufferToMp3(wavBuffer);
    if (mp3Buffer) {
      return { buffer: mp3Buffer, ext: 'mp3', contentType: 'audio/mpeg', prefix: 'gemini_tts_v1' };
    }
    return { buffer: wavBuffer, ext: 'wav', contentType: 'audio/wav', prefix: 'gemini_tts_v1' };
  }

  const ttsClient = getTtsClient(); // 인증키 오류를 차단 오류보다 먼저 알린다
  // 과금 차단: 월 무료량의 95%에 닿으면(이번 합성으로 닿게 돼도) 합성 전에 막는다.
  // 예약은 사용량 기록까지 끝난 뒤 해제해 동시 생성이 차단선을 넘지 못하게 한다.
  // 인증키가 없으면 합성 자체가 실패해 과금될 수 없으므로, 기존 인증키 오류 안내를 그대로 둔다.
  const releaseQuotaReservation = googleCredentialsRaw()
    ? await reserveTtsQuota(name, text.trim().length)
    : () => {};
  try {
    let response;
    try {
      const buffers = [];
      for (const chunk of splitTtsText(text, language === 'zh' ? 40 : 80)) {
        const [part] = await ttsClient.synthesizeSpeech({
          input: { text: chunk },
          voice: { languageCode: (name.match(/^[a-z]{2,3}-[A-Z]{2}/) || ['ko-KR'])[0], name },
          audioConfig: {
            audioEncoding: 'MP3',
            speakingRate: Number(speakingRate) || 1.0,
            pitch: Number(pitch) || 0.0,
          },
        });
        if (!part?.audioContent) {
          throw new Error('Google Cloud TTS에서 오디오 데이터를 받지 못했습니다.');
        }
        buffers.push(Buffer.from(part.audioContent));
      }
      response = { audioContent: Buffer.concat(buffers) };
    } catch (err) {
      if (err?.code === 'GOOGLE_TTS_CREDENTIALS_INVALID' || err?.code === 'GOOGLE_TTS_CREDENTIALS_MISSING') {
        throw err; // 구체적인 원인을 "인증키 없음"으로 뭉개지 않는다
      }
      if (/Could not load the default credentials|GOOGLE_APPLICATION_CREDENTIALS/i.test(String(err?.message || err))) {
        const wrapped = new Error('Google TTS 인증키가 없습니다. Vercel 환경변수 GOOGLE_CREDENTIALS_JSON에 서비스 계정 키 파일 내용 전체를 넣어 주세요.');
        wrapped.code = 'GOOGLE_TTS_CREDENTIALS_MISSING';
        wrapped.statusCode = 503;
        throw wrapped;
      }
      throw err;
    }

    if (!response?.audioContent) {
      throw new Error('Google Cloud TTS에서 오디오 데이터를 받지 못했습니다.');
    }
    await recordTtsUsage(name, text.trim().length);
    return { buffer: Buffer.from(response.audioContent), ext: 'mp3', contentType: 'audio/mpeg', prefix: 'gcp_tts_v1' };
  } finally {
    releaseQuotaReservation();
  }
}

// TTS 월 무료 한도 사용량 추적. GCP가 실시간 사용량을 API로 주지 않아,
// 스튜디오에서 합성한 글자 수를 모델 그룹별로 누적해 Supabase 스토리지에 보관한다.
const TTS_QUOTA_GROUPS = [
  { key: 'Studio', families: ['Studio'], quota: 1000000, paidRatePerMillion: 160, paidRate: '한도 초과 시 $160 / 100만자' },
  { key: 'Premier', families: ['Premier'], quota: 1000000, paidRatePerMillion: null, paidRate: '한도 초과 시 단가 확인 필요' },
  { key: 'Chirp 3: HD', families: ['Chirp 3: HD'], quota: 1000000, paidRatePerMillion: 30, paidRate: '한도 초과 시 $30 / 100만자' },
  { key: 'Neural2', families: ['Neural2'], quota: 1000000, paidRatePerMillion: 16, paidRate: '한도 초과 시 $16 / 100만자' },
  { key: 'Polyglot', families: ['Polyglot'], quota: 1000000, paidRatePerMillion: 16, paidRate: '한도 초과 시 $16 / 100만자' },
  { key: 'Standard·WaveNet', families: ['Standard', 'WaveNet'], quota: 4000000, paidRatePerMillion: 4, paidRate: '한도 초과 시 $4 / 100만자' },
  { key: 'Gemini TTS', families: ['Gemini TTS'], quota: 0, paidRatePerMillion: null, paidRate: '유료 티어 입력 $0.50 · 음성 출력 $10 / 100만 토큰 (약 $0.015/분)' },
];
const TTS_USAGE_PATH = 'studio/tts-usage.json';
// 과금 차단선: 월 무료량의 95%. Google Cloud TTS는 무료량을 넘긴 분량부터
// 자동 과금되므로, 95%에 닿기 전에 생성을 막아 과금을 원천 차단한다.
// (Gemini TTS는 무료 티어 한도 초과 시 오류로 막히는 구조라 대상이 아니다.)
const TTS_QUOTA_BLOCK_RATIO = 0.95;
// 같은 서버 인스턴스에서 동시에 합성 중인 글자 수(그룹별). 동시 일괄 생성이
// 각자 검사만 통과하고 합쳐서 차단선을 넘는 것을 막는다.
const ttsQuotaPendingByGroup = new Map();

function ttsQuotaBlockLimit(group) {
  return Math.floor(group.quota * TTS_QUOTA_BLOCK_RATIO);
}

// 차단 검사용 사용량 읽기. 일반 조회와 달리 실패를 0으로 뭉개지 않는다:
// 사용량을 확인할 수 없으면 과금 방지를 위해 생성을 막는다(fail-closed).
async function readTtsUsageStrict() {
  let data;
  let error;
  try {
    ({ data, error } = await getSupabase().storage.from(STORAGE_BUCKET).download(TTS_USAGE_PATH));
  } catch (err) {
    error = err;
  }
  if (error || !data) {
    const message = String(error?.message || error || '');
    if (/not found|no such|does not exist/i.test(message)) return { months: {} }; // 첫 사용: 아직 기록 없음
    const err = new Error('TTS 사용량을 확인할 수 없어 과금 방지를 위해 생성을 차단했습니다. '
      + '잠시 후 다시 시도해 주세요.' + (message ? ' (' + message.slice(0, 120) + ')' : ''));
    err.code = 'TTS_USAGE_UNVERIFIABLE';
    err.statusCode = 503;
    throw err;
  }
  try {
    return JSON.parse(await data.text());
  } catch {
    const err = new Error('TTS 사용량 기록을 읽을 수 없어 과금 방지를 위해 생성을 차단했습니다.');
    err.code = 'TTS_USAGE_UNVERIFIABLE';
    err.statusCode = 503;
    throw err;
  }
}

async function assertTtsQuotaAllows(voiceName, chars) {
  const group = ttsQuotaGroupOf(voiceName);
  if (!(group.quota > 0)) return group; // Gemini 등 월 한도 추적 대상 아님
  const usage = await readTtsUsageStrict();
  const used = usage.months?.[currentUsageMonth()]?.[group.key] || 0;
  const pending = ttsQuotaPendingByGroup.get(group.key) || 0;
  const blockLimit = ttsQuotaBlockLimit(group);
  if (used + pending + chars > blockLimit) {
    const percent = Math.floor((used / group.quota) * 1000) / 10; // 차단선 직전이 95%로 반올림돼 보이지 않게
    const allowed = Math.max(0, blockLimit - used - pending);
    const err = new Error('⛔ 과금 차단: ' + group.key + ' 이번 달 무료 한도 소진율이 ' + percent
      + '%(' + used.toLocaleString() + ' / ' + group.quota.toLocaleString() + '자)라, '
      + '무료량 95% 차단선(' + blockLimit.toLocaleString() + '자)을 넘지 않도록 생성을 막았습니다. '
      + '이번 요청 ' + chars.toLocaleString() + '자, 차단선까지 남은 허용량 ' + allowed.toLocaleString() + '자. '
      + '다음 달에 다시 생성하거나 다른 모델을 선택해 주세요.');
    err.code = 'TTS_QUOTA_BLOCKED';
    err.statusCode = 429;
    throw err;
  }
  return group;
}

// 검사 통과 시 합성 중 글자 수를 예약하고, 해제 함수를 돌려준다.
async function reserveTtsQuota(voiceName, chars) {
  const group = await assertTtsQuotaAllows(voiceName, chars);
  if (!(group.quota > 0)) return () => {};
  ttsQuotaPendingByGroup.set(group.key, (ttsQuotaPendingByGroup.get(group.key) || 0) + chars);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = (ttsQuotaPendingByGroup.get(group.key) || 0) - chars;
    if (left > 0) ttsQuotaPendingByGroup.set(group.key, left);
    else ttsQuotaPendingByGroup.delete(group.key);
  };
}

function ttsQuotaGroupOf(voiceName) {
  const family = voiceFamilyOf(voiceName);
  return TTS_QUOTA_GROUPS.find((g) => g.families.includes(family)) || TTS_QUOTA_GROUPS[1];
}

function currentUsageMonth() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit',
  }).format(new Date());
}

async function readTtsUsage() {
  try {
    const { data, error } = await getSupabase().storage.from(STORAGE_BUCKET).download(TTS_USAGE_PATH);
    if (error || !data) return { months: {} };
    return JSON.parse(await data.text());
  } catch {
    return { months: {} };
  }
}

async function recordTtsUsage(voiceName, chars) {
  try {
    const usage = await readTtsUsage();
    const month = currentUsageMonth();
    const group = ttsQuotaGroupOf(voiceName).key;
    usage.months = usage.months || {};
    usage.months[month] = usage.months[month] || {};
    usage.months[month][group] = (usage.months[month][group] || 0) + chars;
    await getSupabase().storage.from(STORAGE_BUCKET).upload(
      TTS_USAGE_PATH,
      Buffer.from(JSON.stringify(usage), 'utf8'),
      { contentType: 'application/json', upsert: true }
    );
  } catch (err) {
    console.warn('[TTS 사용량 기록 실패]', err?.message || err);
  }
}

async function getTtsUsageSummary() {
  const usage = await readTtsUsage();
  const month = currentUsageMonth();
  const monthUsage = usage.months?.[month] || {};
  return {
    month,
    groups: TTS_QUOTA_GROUPS.map((g) => {
      const used = monthUsage[g.key] || 0;
      const overChars = g.quota > 0 ? Math.max(0, used - g.quota) : 0;
      return {
        key: g.key,
        families: g.families,
        usedChars: used,
        quotaChars: g.quota,
        remainingChars: g.quota > 0 ? Math.max(0, g.quota - used) : null,
        overChars,
        percent: g.quota > 0 ? Math.round((used / g.quota) * 1000) / 10 : 0,
        blockPercent: Math.round(TTS_QUOTA_BLOCK_RATIO * 100),
        blockLimitChars: g.quota > 0 ? ttsQuotaBlockLimit(g) : null,
        remainingToBlockChars: g.quota > 0 ? Math.max(0, ttsQuotaBlockLimit(g) - used) : null,
        blocked: g.quota > 0 && used >= ttsQuotaBlockLimit(g),
        paidRate: g.paidRate,
        estimatedOverageUsd: overChars > 0 && g.paidRatePerMillion
          ? Math.round((overChars / 1000000) * g.paidRatePerMillion * 100) / 100
          : null,
      };
    }),
    note: '스튜디오에서 합성한 글자 수 기준 누적입니다. GCP 콘솔 실제 청구 사용량과 다를 수 있습니다. '
      + '월 무료량의 95%에 닿으면 과금 방지를 위해 해당 모델 생성이 자동 차단됩니다.',
  };
}

// 7. Supabase 코스 조회·저장·삭제 공통 함수
function mapDbCourseBundle(dbCourse, dbSpots = []) {
  const mappedStops = dbSpots.map((s, idx) => ({
    id: s.id,
    order: s.order_num,
    name: s.name,
    address: s.address || '',
    hanja: s.hanja || '',
    designation: s.designation || '',
    era: s.era || '',
    coords: { latitude: Number(s.lat) || DEFAULT_LAT, longitude: Number(s.lng) || DEFAULT_LNG },
    triggerRadiusMeters: Number(s.trigger_radius_meters) || 30,
    walkMinutesFromPrev: Number(s.walk_minutes_from_prev) || 5,
    summary: s.summary || '',
    approachCue: s.approach_cue || '',
    imageUrl: s.image_url || getDefaultSpotPhoto(idx, s.name),
    pocketImageUrl: s.pocket_image_url || '',
    originalImageUrl: s.original_image_url || '',
    searchImageUrl: s.search_image_url || '',
    searchOriginalImageUrl: s.search_original_image_url || '',
    pocketOriginalImageUrl: s.pocket_original_image_url || '',
    imageCaption: s.image_caption || '',
    aliases: s.aliases || [],
    scripts: s.scripts_json || {},
    walkingInterlude: s.walking_interlude_json ?? null,
    checklist: s.checklist_json || [],
    faqs: s.faqs_json || [],
    dbAudioUrls: s.audio_urls_json || {},
    audioUrls: s.audio_urls_json || {},
    nextId: s.next_id ?? null,
    translations: s.translations_json || undefined,
  }));

  const rawIntro = dbCourse.intro_json && typeof dbCourse.intro_json === 'object' ? dbCourse.intro_json : {};
  const routePoints = normalizeRoutePoints(rawIntro.routePoints || dbCourse.route_points_json || []);
  // 인트로 번역 본문이 courses.translations_json 쪽에 저장된 코스가 있어
  // intro.translations로 병합해 현황판·조회에서 1개 모자라게 보이지 않게 한다.
  const introTranslations = { ...(rawIntro.translations || {}) };
  for (const [lang, tr] of Object.entries(dbCourse.translations_json || {})) {
    if (!tr || typeof tr !== 'object') continue;
    const cur = introTranslations[lang] || {};
    introTranslations[lang] = {
      ...cur,
      scriptBodies: { ...(tr.scriptBodies || {}), ...(cur.scriptBodies || {}) },
      walkingBodies: { ...(tr.walkingBodies || {}), ...(cur.walkingBodies || {}) },
    };
  }

  return {
    course: {
      id: dbCourse.id,
      title: dbCourse.title,
      subtitle: dbCourse.subtitle || '',
      region: dbCourse.region || '부산',
      regionCategory: normalizeRegionCategoryValue(dbCourse.region_category, dbCourse.region, dbCourse.title),
      theme: joinThemeValues(dbCourse.theme, dbCourse.title),
      themes: normalizeThemeValues(dbCourse.theme, dbCourse.title),
      difficulty: normalizeDifficultyValue(dbCourse.difficulty),
      coverImageUrl: normalizeDefaultCourseCoverUrl(dbCourse.cover_image_url),
      stamp: {
        ...(dbCourse.stamp_json || {}),
        label: dbCourse.stamp_json?.label || `${dbCourse.title} 완주`,
        icon: dbCourse.stamp_json?.icon || '✦',
        color: dbCourse.stamp_json?.color || '#2563EB',
        imageUrl: normalizeDefaultCourseCoverUrl(dbCourse.stamp_json?.imageUrl || dbCourse.cover_image_url),
      },
      totalWalkMinutes: Number(dbCourse.total_walk_minutes) || 60,
      referenceBook: dbCourse.reference_book || '',
      trailheadName: dbCourse.trailhead_name || dbCourse.title,
      trailheadCoords: {
        latitude: Number(dbCourse.trailhead_lat) || DEFAULT_LAT,
        longitude: Number(dbCourse.trailhead_lng) || DEFAULT_LNG,
      },
      routePoints,
      translations: dbCourse.translations_json || undefined,
      address: dbCourse.address || '',
    },
    intro: {
      ...(rawIntro || {}),
      id: rawIntro.id || `${dbCourse.id}-intro`,
      name: rawIntro.name || `${dbCourse.title} 인트로`,
      scripts: rawIntro.scripts || {},
      translations: introTranslations,
      routePoints,
    },
    routePoints,
    stops: mappedStops,
  };
}

// 코스현황 목록은 전 코스를 한 번에 받으므로, 번역 본문처럼 무거운 JSON을
// 그대로 끌어오면 코스·스팟이 늘수록 조회가 시간 초과한다(96코스·900스팟에서
// courses+heritage_spots 전체 약 21MB). 목록은 현황판 판정에 필요한 값만
// 가볍게 받고(본문은 존재 여부만 '1'로 표시), 편집·팝업에 필요한 전체
// 데이터는 선택한 코스 하나만 상세 조회로 받는다.
const STUDIO_LANG_CODES = ['en', 'ja', 'zh', 'fr'];
const STUDIO_PERSONA_KEYS = ['story', 'kids', 'architecture', 'travelogue'];
const COURSE_FULL_COLUMNS = 'id,title,subtitle,region,region_category,theme,difficulty,'
  + 'cover_image_url,total_walk_minutes,reference_book,trailhead_name,trailhead_lat,'
  + 'trailhead_lng,intro_json,stamp_json,translations_json,address,is_published';
const SPOT_FULL_COLUMNS = 'id,course_id,order_num,name,address,hanja,designation,era,lat,lng,'
  + 'trigger_radius_meters,walk_minutes_from_prev,summary,approach_cue,image_url,'
  + 'pocket_image_url,original_image_url,search_image_url,search_original_image_url,'
  + 'pocket_original_image_url,image_caption,aliases,scripts_json,walking_interlude_json,'
  + 'checklist_json,faqs_json,audio_urls_json,next_id,translations_json';
// 현황판 코스정보 O/△/X 판정에 쓰는 번역 표시 필드. 긴 값(summary 등)은
// 서버에서 존재 표시로 줄여 보내므로, 여기서는 원문 유무만 정확하면 된다.
const SPOT_TR_TEXT_FIELDS = ['name', 'address', 'designation', 'era', 'summary',
  'approachCue', 'imageCaption', 'walkingTitle'];
const SPOT_TR_JSON_FIELDS = ['aliases', 'checklist', 'faqs', 'scriptTitles'];

function lightPlaceholder(value) {
  return typeof value === 'string' && value.trim() ? '1' : (value || '');
}

function lightPlaceholderDeep(value) {
  if (typeof value === 'string') return lightPlaceholder(value);
  if (Array.isArray(value)) return value.map(lightPlaceholderDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, lightPlaceholderDeep(v)]));
  }
  return value;
}

// 번역 본문(scriptBodies/walkingBodies)을 존재 표시로 줄인다. 현황판은
// 본문 유무만 세므로 판정 결과는 전체 데이터와 같다.
function stripTranslationBodies(translations) {
  if (!translations || typeof translations !== 'object') return translations;
  const out = {};
  for (const [lang, entry] of Object.entries(translations)) {
    if (!entry || typeof entry !== 'object') { out[lang] = entry; continue; }
    const next = { ...entry };
    for (const key of ['scriptBodies', 'walkingBodies']) {
      if (entry[key] && typeof entry[key] === 'object') {
        next[key] = Object.fromEntries(
          Object.entries(entry[key]).map(([p, v]) => [p, lightPlaceholder(v)]));
      }
    }
    out[lang] = next;
  }
  return out;
}

// PostgREST 기본 1,000행 절단 방지. 스팟 957개(2026-12-19)라 조금만 늘어도
// 현황판에서 스팟이 조용히 잘린다. 페이지는 순차로 받고(병렬 청크는 DB
// statement timeout 유발 이력), 쿼리는 고유 키까지 정렬해 경계를 고정한다.
const STUDIO_PAGE_SIZE = 500;
async function fetchAllPagesStudio(makeQuery, label) {
  const rows = [];
  for (let from = 0; ; from += STUDIO_PAGE_SIZE) {
    const { data, error } = await withTimeout(
      makeQuery(from, from + STUDIO_PAGE_SIZE - 1), 20000, label);
    if (error) return { data: null, error };
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < STUDIO_PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

async function fetchLightCourseBundlesFromDb() {
  // 본문(scripts_json·translations_json의 scriptBodies 등)은 받지 않는다.
  // 해설 제목과 번역 표시 필드만 경로 select로 받고, 본문 유무는 id 조회로 확인한다.
  // 병렬 청크 조회는 DB statement timeout을 유발해 단일 쿼리로 받는다.
  const spotSelect = [
    'id,course_id,order_num,name,address,hanja,designation,era,lat,lng,'
      + 'trigger_radius_meters,walk_minutes_from_prev,summary,approach_cue,image_url,'
      + 'pocket_image_url,original_image_url,search_image_url,search_original_image_url,'
      + 'pocket_original_image_url,image_caption,aliases,walking_interlude_json,'
      + 'checklist_json,faqs_json,audio_urls_json,next_id',
    ...STUDIO_PERSONA_KEYS.map((persona) => `sc_${persona}_title:scripts_json->${persona}->>title`),
    ...STUDIO_LANG_CODES.flatMap((lang) => [
      ...SPOT_TR_TEXT_FIELDS.map((f) => `tr_${lang}_${f}:translations_json->${lang}->>${f}`),
      ...SPOT_TR_JSON_FIELDS.map((f) => `tr_${lang}_${f}:translations_json->${lang}->${f}`),
    ]),
  ].join(',');
  const spotQuery = fetchAllPagesStudio((from, to) =>
    getSupabase().from('heritage_spots').select(spotSelect)
      .order('course_id', { ascending: true })
      .order('order_num', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
    'Supabase 스팟 목록 조회');
  const courseQuery = fetchAllPagesStudio((from, to) =>
    getSupabase().from('courses').select(COURSE_FULL_COLUMNS)
      .order('id', { ascending: true })
      .range(from, to),
    'Supabase 코스 목록 조회');
  // 본문은 받지 않고, 본문이 있는 스팟 id만 페르소나·언어별로 받는다.
  const presenceSpecs = [
    ...STUDIO_PERSONA_KEYS.map((persona) => ({
      key: `ko:scripts:${persona}`,
      path: `scripts_json->${persona}->>body`,
    })),
    ...STUDIO_LANG_CODES.flatMap((lang) =>
      ['scriptBodies', 'walkingBodies'].flatMap((kind) =>
        STUDIO_PERSONA_KEYS.map((persona) => ({
          key: `${lang}:${kind}:${persona}`,
          path: `translations_json->${lang}->${kind}->>${persona}`,
        })))),
  ];
  const presenceQueries = presenceSpecs.map(({ path }) => fetchAllPagesStudio(
    (from, to) =>
      // 공백뿐인 본문은 현황판에서 없는 것으로 세므로 비공백 문자가 있을 때만 인정한다.
      getSupabase().from('heritage_spots').select('id').filter(path, 'match', '\\S')
        .order('id', { ascending: true })
        .range(from, to),
    'Supabase 본문 조회'));

  const [courseRes, spotRes, ...presenceRes] = await Promise.all(
    [courseQuery, spotQuery, ...presenceQueries]);
  if (courseRes.error) throw new Error(`courses 조회 실패: ${courseRes.error.message}`);
  if (spotRes.error) throw new Error(`heritage_spots 조회 실패: ${spotRes.error.message}`);
  for (const r of presenceRes) {
    if (r.error) throw new Error(`heritage_spots 본문 조회 실패: ${r.error.message}`);
  }

  const presence = new Map();
  presenceSpecs.forEach((spec, i) => {
    presence.set(spec.key, new Set((presenceRes[i].data || []).map((row) => row.id)));
  });

  const spotsByCourse = new Map();
  for (const row of spotRes.data || []) {
    const translations = {};
    for (const lang of STUDIO_LANG_CODES) {
      const entry = {};
      for (const f of SPOT_TR_TEXT_FIELDS) {
        const v = row[`tr_${lang}_${f}`];
        // 표시값 자체는 상세 조회에서 받으므로 목록에서는 존재 표시만 보낸다.
        entry[f] = lightPlaceholder(v);
      }
      for (const f of SPOT_TR_JSON_FIELDS) {
        entry[f] = lightPlaceholderDeep(row[`tr_${lang}_${f}`] ?? (f === 'scriptTitles' ? {} : []));
      }
      for (const kind of ['scriptBodies', 'walkingBodies']) {
        entry[kind] = Object.fromEntries(STUDIO_PERSONA_KEYS.map((persona) => [
          persona,
          presence.get(`${lang}:${kind}:${persona}`)?.has(row.id) ? '1' : '',
        ]));
      }
      translations[lang] = entry;
    }
    const scripts = Object.fromEntries(STUDIO_PERSONA_KEYS.map((persona) => [persona, {
      title: row[`sc_${persona}_title`] || '',
      body: presence.get(`ko:scripts:${persona}`)?.has(row.id) ? '1' : '',
    }]));
    const spot = { ...row, scripts_json: scripts, translations_json: translations };
    const arr = spotsByCourse.get(row.course_id) || [];
    arr.push(spot);
    spotsByCourse.set(row.course_id, arr);
  }

  return (courseRes.data || []).map((c) => {
    const bundle = mapDbCourseBundle(c, spotsByCourse.get(c.id) || []);
    // 인트로·코스 번역 본문과 인트로 해설 본문도 존재 표시로 줄인다.
    if (bundle.intro) {
      bundle.intro.translations = stripTranslationBodies(bundle.intro.translations);
      if (bundle.intro.scripts && typeof bundle.intro.scripts === 'object') {
        bundle.intro.scripts = Object.fromEntries(
          Object.entries(bundle.intro.scripts).map(([persona, sc]) => [persona, {
            ...(sc && typeof sc === 'object' ? sc : {}),
            body: lightPlaceholder(sc?.body),
          }]));
      }
    }
    // 음성 URL은 audioUrls와 dbAudioUrls에 중복돼 있어 목록에서는 하나만 보낸다.
    for (const stop of bundle.stops || []) delete stop.dbAudioUrls;
    if (bundle.course) bundle.course.translations = stripTranslationBodies(bundle.course.translations);
    bundle.light = true;
    return bundle;
  });
}

async function fetchAllCourseBundlesFromDb(courseId = null) {
  // 전 코스 목록은 경량 조회, 단일 코스(편집·생성·번역)는 전체 조회.
  if (!courseId) return fetchLightCourseBundlesFromDb();
  const [{ data: dbCourses, error: cErr }, { data: dbSpots, error: sErr }] = await Promise.all([
    withTimeout(
      getSupabase().from('courses').select(COURSE_FULL_COLUMNS).eq('id', courseId),
      15000, 'Supabase 코스 조회'),
    withTimeout(
      getSupabase().from('heritage_spots').select(SPOT_FULL_COLUMNS)
        .eq('course_id', courseId).order('order_num', { ascending: true }),
      15000, 'Supabase 스팟 조회'),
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
  const routePoints = normalizeRoutePoints(bundle.routePoints ?? course.routePoints ?? intro?.routePoints ?? []);
  const firstLat = Number(stops[0]?.coords?.latitude ?? stops[0]?.lat);
  const firstLng = Number(stops[0]?.coords?.longitude ?? stops[0]?.lng);
  const baseLat =
    Number(course.trailheadCoords?.latitude ?? (Number.isFinite(firstLat) ? firstLat : DEFAULT_LAT)) || DEFAULT_LAT;
  const baseLng =
    Number(course.trailheadCoords?.longitude ?? (Number.isFinite(firstLng) ? firstLng : DEFAULT_LNG)) || DEFAULT_LNG;

  const introToSave = {
    ...(intro || { id: `${course.id}-intro`, name: `${course.title} 인트로`, scripts: {} }),
    routePoints,
  };

  const coursePayload = {
    id: course.id,
    title: course.title,
    subtitle: course.subtitle || '',
    region: course.region || '부산',
    region_category: normalizeRegionCategoryValue(course.regionCategory, course.region, course.title),
    theme: joinThemeValues(course.themes ?? course.theme, course.title),
    difficulty: normalizeDifficultyValue(course.difficulty),
    cover_image_url: normalizeDefaultCourseCoverUrl(course.coverImageUrl),
    total_walk_minutes: Number(course.totalWalkMinutes) || 60,
    reference_book: course.referenceBook || '',
    trailhead_name: course.trailheadName || course.title,
    trailhead_lat: baseLat,
    trailhead_lng: baseLng,
    intro_json: introToSave,
    stamp_json: course.stamp
      ? { ...course.stamp, imageUrl: normalizeDefaultCourseCoverUrl(course.stamp.imageUrl || course.coverImageUrl) }
      : { label: course.title || '코스 스탬프', icon: '✦', color: '#2563EB', imageUrl: normalizeDefaultCourseCoverUrl(course.coverImageUrl) },
    is_published: true,
  };
  // 번역이 있을 때만 포함해 DB의 기존 번역을 덮지 않는다.
  if (course.translations) coursePayload.translations_json = course.translations;
  let { error: cErr } = await getSupabase().from('courses').upsert(coursePayload);
  if (cErr && /translations_json/.test(cErr.message || '')) {
    delete coursePayload.translations_json;
    ({ error: cErr } = await getSupabase().from('courses').upsert(coursePayload));
  }
  if (cErr) throw new Error(`courses 업서트 실패: ${cErr.message}`);

  let { data: existingSpots, error: qErr } = await getSupabase()
    .from('heritage_spots')
    .select('id, scripts_json, walking_interlude_json, audio_urls_json, translations_json')
    .eq('course_id', course.id);
  if (qErr && /translations_json/.test(qErr.message || '')) {
    ({ data: existingSpots, error: qErr } = await getSupabase()
      .from('heritage_spots')
      .select('id, scripts_json, walking_interlude_json, audio_urls_json')
      .eq('course_id', course.id));
  }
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
      pocket_image_url: s.pocketImageUrl || null,
      original_image_url: s.originalImageUrl || null,
      search_image_url: s.searchImageUrl || null,
      search_original_image_url: s.searchOriginalImageUrl || null,
      pocket_original_image_url: s.pocketOriginalImageUrl || null,
      image_caption: s.imageCaption || '',
      aliases: Array.isArray(s.aliases) ? s.aliases : [],
      scripts_json: s.scripts !== undefined ? s.scripts : (prev?.scripts_json || {}),
      walking_interlude_json:
        s.walkingInterlude !== undefined ? s.walkingInterlude : (prev?.walking_interlude_json ?? null),
      checklist_json: Array.isArray(s.checklist) ? s.checklist : [],
      faqs_json: Array.isArray(s.faqs) ? s.faqs : [],
      audio_urls_json: prev?.audio_urls_json ?? s.audioUrls ?? {},
      next_id: s.nextId ?? null,
      ...(s.translations || prev?.translations_json
        ? { translations_json: s.translations || prev.translations_json }
        : {}),
    };
  });

  const activeIds = new Set(spotPayloads.map((p) => p.id));
  const removedIds = [...existingMap.keys()].filter((id) => !activeIds.has(id));
  if (removedIds.length > 0) {
    const { error: delErr } = await getSupabase().from('heritage_spots').delete().in('id', removedIds);
    if (delErr) throw new Error(`삭제된 스팟 정리 실패: ${delErr.message}`);
  }

  if (spotPayloads.length > 0) {
    let { error: sErr } = await getSupabase().from('heritage_spots').upsert(spotPayloads);
    if (sErr && /translations_json|pocket_image_url|original_image_url/.test(sErr.message || '')) {
      for (const payload of spotPayloads) { delete payload.translations_json; delete payload.pocket_image_url; delete payload.original_image_url; delete payload.pocket_original_image_url; delete payload.search_image_url; delete payload.search_original_image_url; }
      ({ error: sErr } = await getSupabase().from('heritage_spots').upsert(spotPayloads));
    }
    if (sErr) throw new Error(`heritage_spots 업서트 실패: ${sErr.message}`);
  }

  return existingMap;
}

// 코스·스팟 표시 문구와 해설·이동 본문을 en/ja/zh/fr로 번역해 DB translations_json에 저장한다.
// 본문 번역은 표시와 해당 언어 TTS 재생에 쓰인다. 긴 본문은 스팟·언어별로 나눠 호출한다.
const CONTENT_TRANSLATION_LANGS = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: 'Japanese' },
  { code: 'zh', label: 'Simplified Chinese' },
  { code: 'fr', label: 'French' },
];

function spotTranslationSource(point) {
  const scripts = point?.scripts || {};
  return {
    name: point?.name || '',
    address: point?.address || '',
    designation: point?.designation || '',
    era: point?.era || '',
    summary: point?.summary || '',
    approachCue: point?.approachCue || '',
    imageCaption: point?.imageCaption || '',
    aliases: Array.isArray(point?.aliases) ? point.aliases : [],
    checklist: (point?.checklist || []).map((item) => item?.text || ''),
    faqs: (point?.faqs || []).map((faq) => ({
      question: faq?.question || '',
      answer: faq?.answer || '',
    })),
    scriptTitles: {
      story: scripts.story?.title || '',
      kids: scripts.kids?.title || '',
      architecture: scripts.architecture?.title || '',
      travelogue: scripts.travelogue?.title || '',
    },
    walkingTitle: point?.walkingInterlude?.title || '',
  };
}

// 번역 결과가 원문 구조를 빠짐없이 갖추도록 정규화한다. 모델이 빈 배열이나
// 필드를 누락해도 저장 형태는 항상 같아지고, 기존 번역이 있으면 빈 칸을 채운다.
function normalizeInfoTranslation(translated, source, existing) {
  if (typeof source === 'string') {
    if (typeof translated === 'string' && translated.trim()) return translated;
    if (typeof existing === 'string' && existing.trim()) return existing;
    return typeof translated === 'string' ? translated : '';
  }
  if (Array.isArray(source)) {
    return source.map((item, i) => normalizeInfoTranslation(
      Array.isArray(translated) ? translated[i] : undefined,
      item,
      Array.isArray(existing) ? existing[i] : undefined,
    ));
  }
  if (source && typeof source === 'object') {
    const out = {};
    for (const key of Object.keys(source)) {
      out[key] = normalizeInfoTranslation(translated?.[key], source[key], existing?.[key]);
    }
    return out;
  }
  return translated ?? '';
}

// 코스정보 번역 완료 판정(서버 검증용). 원문이 있는 필드는 번역도 있어야 한다.
function isInfoTranslationComplete(source, translated) {
  if (typeof source === 'string') {
    return !source.trim() || (typeof translated === 'string' && translated.trim().length > 0);
  }
  if (Array.isArray(source)) {
    if (!source.length) return true;
    return Array.isArray(translated)
      && translated.length >= source.length
      && source.every((item, i) => isInfoTranslationComplete(item, translated[i]));
  }
  if (source && typeof source === 'object') {
    return Object.keys(source).every((key) => isInfoTranslationComplete(source[key], translated?.[key]));
  }
  return true;
}

// 번역 결과가 비워 둔 항목만 골라 다시 번역한다. 전체를 다시 번역하면
// 같은 항목을 또 비울 수 있고 시간도 오래 걸리므로, 비어 있는 항목만
// 목록으로 보내 채운다. 그래도 비면 부분 실패로 보고된다.
function collectMissingInfoPaths(source, translated, path, out) {
  if (typeof source === 'string') {
    if (source.trim() && !(typeof translated === 'string' && translated.trim())) {
      out.push({ path, text: source });
    }
    return;
  }
  if (Array.isArray(source)) {
    source.forEach((item, index) => {
      collectMissingInfoPaths(
        item, Array.isArray(translated) ? translated[index] : undefined,
        path + '.' + index, out);
    });
    return;
  }
  if (source && typeof source === 'object') {
    for (const key of Object.keys(source)) {
      collectMissingInfoPaths(
        source[key], translated?.[key], path ? path + '.' + key : key, out);
    }
  }
}

function setInfoTranslationByPath(target, path, value) {
  const parts = path.split('.');
  let node = target;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const key = Array.isArray(node) ? Number(parts[i]) : parts[i];
    if (node[key] === undefined || node[key] === null) {
      node[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
    }
    node = node[key];
  }
  const last = parts[parts.length - 1];
  node[Array.isArray(node) ? Number(last) : last] = value;
}

// 비어 있는 코스정보 항목만 작은 묶음으로 나눠 번역한다. 코스 전체를
// 한 번에 번역하면 응답이 길어 58초 제한을 넘기기 쉽고, 실패하면
// 아무것도 저장되지 않는다. 묶음마다 저장(onChunk)하면 시간 초과가 나도
// 완료분은 남고, 다시 누르면 남은 항목만 이어서 번역한다.
async function fillMissingInfoTranslations(source, translated, lang, onChunk) {
  const missing = [];
  collectMissingInfoPaths(source, translated, '', missing);
  if (!missing.length) return 0;
  const chunks = [];
  let chunk = [];
  let chunkChars = 0;
  for (const item of missing) {
    const chars = item.text.length + item.path.length;
    if (chunk.length && (chunkChars + chars > 4500 || chunk.length >= 50)) {
      chunks.push(chunk);
      chunk = [];
      chunkChars = 0;
    }
    chunk.push(item);
    chunkChars += chars;
  }
  if (chunk.length) chunks.push(chunk);

  let filled = 0;
  for (const items of chunks) {
    const parsed = await callGeminiJson({
      model: 'gemini-3.1-flash-lite',
      temperature: 0.3,
      timeoutMs: 25000,
      paceMs: 4100,
      maxAttempts: 2,
      systemInstruction: [
        `You are a professional translator for a Korean cultural-heritage walking-tour app. Translate each Korean text into ${lang.label}.`,
        'Return one item per input item with the exact same path. Never return an empty translation.',
        'Place names, heritage names, addresses, regions, trailhead names, route-point labels and approach cues: translate or romanize them in the established way for the target language so a foreign visitor can recognize the location; keep Korean administrative names recognizable (romanized) rather than inventing new names.',
        'Respond with JSON only, matching the requested schema.',
      ].join('\n'),
      prompt: JSON.stringify({ items }),
      responseSchema: {
        type: 'OBJECT',
        properties: {
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                path: { type: 'STRING' },
                translation: { type: 'STRING' },
              },
              required: ['path', 'translation'],
            },
          },
        },
        required: ['items'],
      },
    });
    for (const item of parsed.items || []) {
      if (!item?.path || typeof item.translation !== 'string' || !item.translation.trim()) continue;
      if (!items.some((entry) => entry.path === item.path)) continue;
      setInfoTranslationByPath(translated, item.path, item.translation);
      filled += 1;
    }
    if (onChunk) await onChunk();
  }
  return filled;
}

async function translateCourseBundleToDb(courseId, langCodes = null, options = {}) {
  // DB에 이미 저장된 한국어 코스 정보를 읽어서 번역한다.
  // SQL로 직접 넣은 코스도 이 경로로 번역할 수 있다.
  // 언어를 지정하면 그 언어만, 지정하지 않으면 영·일·중·프 전 언어를 번역한다.
  // includeBodies=false면 코스 정보(표시 문구)만 번역하고 해설·이동 본문은
  // 제외한다(기존 본문 번역은 그대로 보존). 전 코스 일괄 번역이 이 옵션을 쓴다.
  const includeBodies = options?.includeBodies !== false;
  const targetLangs = Array.isArray(langCodes) && langCodes.length
    ? CONTENT_TRANSLATION_LANGS.filter((lang) => langCodes.includes(lang.code))
    : CONTENT_TRANSLATION_LANGS;
  if (!targetLangs.length) {
    return { courseId, languages: [], savedLanguages: [], failedLanguages: [], spotCount: 0 };
  }
  const bundles = await fetchAllCourseBundlesFromDb(courseId);
  const bundle = bundles[0];
  if (!bundle) throw new Error(`코스를 찾을 수 없습니다: ${courseId}`);
  const { course, intro, stops = [] } = bundle;
  const routePoints = normalizeRoutePoints(bundle.routePoints ?? course.routePoints ?? intro?.routePoints ?? []);

  const source = {
    course: {
      title: course.title || '',
      address: course.address || '',
      subtitle: course.subtitle || '',
      region: course.region || '',
      referenceBook: course.referenceBook || '',
      trailheadName: course.trailheadName || '',
      stampLabel: course.stamp?.label || '',
    },
    intro: spotTranslationSource(intro),
    stops: stops.map((stop) => spotTranslationSource(stop)),
    routePoints: routePoints.map((point) => ({
      label: point.label || '',
      note: point.note || '',
    })),
  };

  // 지정하지 않은 언어와 실패한 언어의 기존 번역은 그대로 보존한다.
  const courseTranslations = { ...(course.translations || {}) };
  const introTranslations = { ...(intro?.translations || {}) };
  const stopTranslations = stops.map((stop) => ({ ...(stop.translations || {}) }));
  const routeTranslations = routePoints.map((point) => ({ ...(point.translations || {}) }));

  // 해설·이동 본문 원문 (인트로 + 스팟 순서 유지)
  const bodyPoints = [intro, ...stops];
  const bodySources = bodyPoints.map((point) => {
    const scripts = point?.scripts || {};
    const walk = point?.walkingInterlude || {};
    return {
      scriptBodies: {
        story: scripts.story?.body || '',
        kids: scripts.kids?.body || '',
        architecture: scripts.architecture?.body || '',
        travelogue: scripts.travelogue?.body || '',
      },
      walkingBodies: {
        story: walk.personas?.story?.body || walk.body || '',
        kids: walk.personas?.kids?.body || '',
        architecture: walk.personas?.architecture?.body || '',
        travelogue: walk.personas?.travelogue?.body || '',
      },
    };
  });
  const hasBody = bodySources.map((bodies) => /[\u3131-\uD79D]/.test(JSON.stringify(bodies)));
  const bodySchema = {
    type: 'OBJECT',
    properties: {
      scriptBodies: {
        type: 'OBJECT',
        properties: {
          story: { type: 'STRING' }, kids: { type: 'STRING' },
          architecture: { type: 'STRING' }, travelogue: { type: 'STRING' },
        },
      },
      walkingBodies: {
        type: 'OBJECT',
        properties: {
          story: { type: 'STRING' }, kids: { type: 'STRING' },
          architecture: { type: 'STRING' }, travelogue: { type: 'STRING' },
        },
      },
    },
    required: ['scriptBodies', 'walkingBodies'],
  };

  // 언어 하나가 끝날 때마다 DB에 저장한다. 뒤 언어가 실패·시간 초과해도
  // 이미 저장된 언어는 남는다.
  async function persistTranslations() {
    const introToSave = {
      ...(intro || {}),
      translations: introTranslations,
      routePoints: routePoints.map((point, i) => ({
        ...point,
        translations: routeTranslations[i],
      })),
    };
    const { error: cErr } = await getSupabase()
      .from('courses')
      .update({ translations_json: courseTranslations, intro_json: introToSave })
      .eq('id', course.id);
    if (cErr) {
      if (/translations_json/.test(cErr.message || '')) {
        throw new Error('translations_json 컬럼이 없습니다. supabase/migrations/20261213_content_translations.sql을 Supabase SQL Editor에서 먼저 실행해 주세요.');
      }
      throw new Error(`코스 번역 저장 실패: ${cErr.message}`);
    }
    for (let i = 0; i < stops.length; i += 1) {
      const { error: sErr } = await getSupabase()
        .from('heritage_spots')
        .update({ translations_json: stopTranslations[i] })
        .eq('id', stops[i].id);
      if (sErr) throw new Error(`스팟 번역 저장 실패(${stops[i].name || stops[i].id}): ${sErr.message}`);
    }
  }

  const savedLanguages = [];
  const failedLanguages = [];

  // 언어별 순차 처리: 동시 호출로 무료 한도(분당 15회)를 넘기지 않는다.
  for (const lang of targetLangs) {
    try {
      // 코스정보는 기존 번역을 그대로 두고 비어 있는 항목만 작은 묶음으로
      // 번역한다. 전체를 한 번에 번역하면 58초 제한을 넘기기 쉽다.
      const preservedBodies = (existing) => {
        if (includeBodies || !existing) return {};
        const kept = {};
        if (existing.scriptBodies) kept.scriptBodies = existing.scriptBodies;
        if (existing.walkingBodies) kept.walkingBodies = existing.walkingBodies;
        return kept;
      };
      courseTranslations[lang.code] = normalizeInfoTranslation(
        course.translations?.[lang.code], source.course, course.translations?.[lang.code]);
      introTranslations[lang.code] = {
        ...normalizeInfoTranslation(
          intro?.translations?.[lang.code], source.intro, intro?.translations?.[lang.code]),
        ...preservedBodies(intro?.translations?.[lang.code]),
        ...(intro?.translations?.[lang.code]?.scriptGeneration
          ? { scriptGeneration: intro.translations[lang.code].scriptGeneration }
          : {}),
      };
      stops.forEach((_, i) => {
        stopTranslations[i][lang.code] = {
          ...normalizeInfoTranslation(
            stops[i]?.translations?.[lang.code], source.stops[i],
            stops[i]?.translations?.[lang.code]),
          ...preservedBodies(stops[i]?.translations?.[lang.code]),
          ...(stops[i]?.translations?.[lang.code]?.scriptGeneration
            ? { scriptGeneration: stops[i].translations[lang.code].scriptGeneration }
            : {}),
        };
      });
      routePoints.forEach((_, i) => {
        routeTranslations[i][lang.code] = normalizeInfoTranslation(
          routePoints[i]?.translations?.[lang.code], source.routePoints[i],
          routePoints[i]?.translations?.[lang.code]);
      });

      await fillMissingInfoTranslations(source, {
        course: courseTranslations[lang.code],
        intro: introTranslations[lang.code],
        stops: stopTranslations.map((t) => t[lang.code]),
        routePoints: routeTranslations.map((t) => t[lang.code]),
      }, lang, persistTranslations);

      // 본문은 지점들을 묶어 호출 수를 줄인다(원문 크기 기준 청크).
      // 청크가 실패해도 성공한 청크와 표시 문구는 저장하고, 실패만 기록한다.
      // 정보 전용 번역에서는 본문 청크를 만들지 않는다.
      const chunks = [];
      const bodyErrors = [];
      if (includeBodies) {
      let chunk = [];
      let chunkChars = 0;
      bodySources.forEach((bodies, pointIdx) => {
        if (!hasBody[pointIdx]) return;
        const chars = JSON.stringify(bodies).length;
        if (chunk.length && chunkChars + chars > 9000) {
          chunks.push(chunk);
          chunk = [];
          chunkChars = 0;
        }
        chunk.push({ pointIdx, bodies });
        chunkChars += chars;
      });
      if (chunk.length) chunks.push(chunk);

      for (const items of chunks) {
        try {
          const bodyParsed = await callGeminiJson({
            model: 'gemini-3.1-flash-lite',
            temperature: 0.3,
            timeoutMs: 30000,
            paceMs: 4100,
            maxAttempts: 2,
            systemInstruction: [
              `You are a professional translator for a Korean cultural-heritage walking-tour app. Translate the Korean narration scripts in the JSON into ${lang.label}.`,
              'Keep the exact same JSON structure, keys, and array length and order. Empty strings stay empty. Translate every non-empty script in full, preserving paragraph breaks, tone, and persona character (story/kids/architecture/travelogue).',
              'Place names: use the established translation or romanization for the target language so a foreign visitor can recognize the location.',
              'Respond with JSON only, matching the requested schema.',
            ].join('\n'),
            prompt: JSON.stringify({ points: items.map((item) => item.bodies) }),
            responseSchema: {
              type: 'OBJECT',
              properties: {
                points: { type: 'ARRAY', items: bodySchema },
              },
              required: ['points'],
            },
          });
          const points = Array.isArray(bodyParsed.points) ? bodyParsed.points : [];
          items.forEach((item, i) => {
            const translated = points[i];
            if (!translated) {
              bodyErrors.push(`지점 ${item.pointIdx} 본문 누락`);
              return;
            }
            const target = item.pointIdx === 0
              ? introTranslations[lang.code]
              : stopTranslations[item.pointIdx - 1][lang.code];
            target.scriptBodies = translated.scriptBodies || {};
            target.walkingBodies = translated.walkingBodies || {};
          });
          if (points.length < items.length) {
            bodyErrors.push(`본문 ${items.length - points.length}개 지점 누락`);
          }
        } catch (err) {
          bodyErrors.push(err.message || String(err));
        }
      }
      }

      await persistTranslations();
      savedLanguages.push(lang.code);
      // 저장했어도 원문 있는 필드의 번역이 비어 있으면 완료로 보지 않는다.
      // 성공 로그만 보고 X가 남는 혼란을 막고, 다시 눌러 이어서 번역하게 한다.
      const infoComplete = isInfoTranslationComplete(source, {
        course: courseTranslations[lang.code],
        intro: introTranslations[lang.code],
        stops: stopTranslations.map((t) => t[lang.code]),
        routePoints: routeTranslations.map((t) => t[lang.code]),
      });
      if (!infoComplete) {
        failedLanguages.push({
          code: lang.code,
          partial: true,
          error: '코스정보 일부 필드 번역이 비어 있습니다. 다시 일괄생성해 주세요.',
        });
      }
      if (bodyErrors.length) {
        failedLanguages.push({
          code: lang.code,
          partial: true,
          error: `표시 문구는 저장됐으나 본문 일부 실패: ${bodyErrors.join(' / ')}`,
        });
      }
    } catch (err) {
      // 이 언어만 실패로 기록하고 다음 언어를 계속한다.
      console.warn(`[번역] ${lang.code} 실패:`, err?.message || err);
      failedLanguages.push({ code: lang.code, error: err.message || String(err) });
      if (/translations_json 컬럼이 없습니다/.test(String(err?.message || ''))) break;
    }
  }

  return {
    courseId: course.id,
    title: course.title,
    languages: savedLanguages,
    savedLanguages,
    failedLanguages,
    spotCount: stops.length,
    includeBodies,
  };
}

// 코스 삭제 시 DB 행만 지우면 Storage의 TTS 음성 파일이 고아 파일로 남는다.
// 삭제 전에 인트로·스팟·이동, 전 페르소나·전 언어 음성 파일 목록을 수집한다.
// 스튜디오 생성분은 audio/<안전한 코스ID>/, 앱 생성분은 audio/<원본 코스ID>/ 아래에 모인다.
function storageAudioPathFromValue(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('audio/')) return raw.split(/[?#]/)[0];

  let pathname = raw;
  try {
    pathname = new URL(raw).pathname;
  } catch {
    pathname = raw.split(/[?#]/)[0];
  }
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // 디코딩할 수 없는 값은 원본 경로 그대로 검사한다.
  }

  const markers = [
    `/storage/v1/object/public/${STORAGE_BUCKET}/`,
    `/storage/v1/object/sign/${STORAGE_BUCKET}/`,
    `/storage/v1/object/authenticated/${STORAGE_BUCKET}/`,
    `/${STORAGE_BUCKET}/`,
  ];
  for (const marker of markers) {
    const index = pathname.indexOf(marker);
    if (index !== -1) {
      const storagePath = pathname.slice(index + marker.length).replace(/^\/+/, '');
      return storagePath.startsWith('audio/') ? storagePath : '';
    }
  }
  return '';
}

function collectReferencedAudioPaths(audioUrls, out) {
  if (!audioUrls || typeof audioUrls !== 'object') return;
  for (const value of Object.values(audioUrls)) {
    // *_voice, *_rate 같은 메타데이터 문자열은 경로 추출 단계에서 제외된다.
    const storagePath = storageAudioPathFromValue(value);
    if (storagePath) out.add(storagePath);
  }
}

async function listStorageAudioFilesRecursive(folder, out) {
  const limit = 1000;
  let offset = 0;
  while (true) {
    const { data, error } = await getSupabase().storage.from(STORAGE_BUCKET).list(folder, {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw new Error(`Storage 음성 파일 목록 조회 실패 (${folder}): ${error.message}`);

    const entries = data || [];
    for (const entry of entries) {
      if (!entry?.name || entry.name === '.emptyFolderPlaceholder') continue;
      const entryPath = `${folder}/${entry.name}`;
      // Supabase Storage 목록에서 폴더는 id와 metadata가 비어 있다.
      if (!entry.id && !entry.metadata) {
        await listStorageAudioFilesRecursive(entryPath, out);
      } else {
        out.add(entryPath);
      }
    }
    if (entries.length < limit) break;
    offset += entries.length;
  }
}

async function collectCourseAudioFilePaths(courseId, courseRow, spotRows) {
  const paths = new Set();

  // DB에 기록된 음성 URL도 수집해 폴더 규칙이 달랐던 기존 파일까지 포함한다.
  collectReferencedAudioPaths(courseRow?.intro_json?.audioUrls, paths);
  for (const spot of spotRows || []) {
    collectReferencedAudioPaths(spot?.audio_urls_json, paths);
  }

  const folders = new Set([`audio/${toSafeStorageSegment(courseId, 'course')}`]);
  const rawCourseId = String(courseId || '').trim();
  // 앱에서 직접 올린 음성은 원본 코스 ID 폴더를 쓴다. 경로 구분자가 있는 값은
  // 다른 코스 폴더까지 지울 위험이 있어 폴더 목록 조회 대상에서 제외한다.
  if (rawCourseId && rawCourseId !== '.' && rawCourseId !== '..' && !/[\\/]/.test(rawCourseId)) {
    folders.add(`audio/${rawCourseId}`);
  }
  for (const folder of folders) {
    await listStorageAudioFilesRecursive(folder, paths);
  }
  return [...paths].sort();
}

async function deleteCourseFromDb(courseId) {
  const supabase = getSupabase();

  // 삭제 전에 코스·스팟 정보와 음성 파일 목록을 먼저 수집한다.
  // 목록 조회가 실패하면 DB를 지우지 않아 다시 시도할 수 있게 한다.
  const [
    { data: courseRows, error: courseQueryErr },
    { data: spotRows, error: spotQueryErr },
  ] = await Promise.all([
    supabase.from('courses').select('id, title, intro_json').eq('id', courseId),
    supabase.from('heritage_spots').select('id, audio_urls_json').eq('course_id', courseId),
  ]);
  if (courseQueryErr) throw new Error(`courses 조회 실패: ${courseQueryErr.message}`);
  if (spotQueryErr) throw new Error(`heritage_spots 조회 실패: ${spotQueryErr.message}`);

  const courseRow = (courseRows || [])[0] || null;
  const audioFilePaths = await collectCourseAudioFilePaths(courseId, courseRow, spotRows || []);
  console.log(
    `[코스 삭제] ${courseId} · 스팟 ${(spotRows || []).length}개 · `
    + `TTS 음성 파일 ${audioFilePaths.length}개 삭제 대상 수집`,
  );

  // 시나리오·번역은 courses/heritage_spots 행 안에 있으므로 행 삭제에 함께 포함된다.
  const { error: spErr } = await supabase.from('heritage_spots').delete().eq('course_id', courseId);
  if (spErr) throw new Error(`heritage_spots 삭제 실패: ${spErr.message}`);

  const { error: cErr } = await supabase.from('courses').delete().eq('id', courseId);
  if (cErr) throw new Error(`courses 삭제 실패: ${cErr.message}`);

  let deletedAudioFileCount = 0;
  for (let index = 0; index < audioFilePaths.length; index += 100) {
    const chunk = audioFilePaths.slice(index, index + 100);
    const { data, error } = await supabase.storage.from(STORAGE_BUCKET).remove(chunk);
    if (error) {
      throw new Error(
        `코스 DB는 삭제됐으나 Storage TTS 음성 파일 삭제 실패: ${error.message} `
        + '(같은 코스로 삭제를 다시 실행하면 남은 음성 파일을 정리합니다.)',
      );
    }
    deletedAudioFileCount += Array.isArray(data) ? data.length : chunk.length;
  }

  const result = {
    deletedCourseId: courseId,
    deletedCourseTitle: courseRow?.title || '',
    deletedSpotCount: (spotRows || []).length,
    collectedAudioFileCount: audioFilePaths.length,
    deletedAudioFileCount,
  };
  console.log(
    `[코스 삭제 완료] ${courseId} · 스팟 ${result.deletedSpotCount}개 · `
    + `TTS 음성 파일 ${deletedAudioFileCount}/${audioFilePaths.length}개 삭제`,
  );
  return result;
}

// 8. HTTP 유틸리티
function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    try {
      return Promise.resolve(JSON.parse(String(req.body)));
    } catch (err) {
      return Promise.reject(new Error(`JSON 파싱 오류: ${err.message}`));
    }
  }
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

function sendJson(res, status, data, req = null) {
  const body = Buffer.from(JSON.stringify(data), 'utf8');
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  // 코스 목록처럼 큰 응답은 압축해 브라우저 수신·파싱 시간을 줄인다.
  if (req && body.length > 65536
      && /\bgzip\b/.test(String(req.headers?.['accept-encoding'] || ''))) {
    headers['Content-Encoding'] = 'gzip';
    res.writeHead(status, headers);
    res.end(zlib.gzipSync(body));
    return;
  }
  res.writeHead(status, headers);
  res.end(body);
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

// 9. 프론트엔드 HTML & JS (네이버 지도 + Leaflet + 실제 도보 경로 + 스팟 사이 순서 지정)
const HTML_UI = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>도슨트 코스 빌더 & TTS 스튜디오</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Malgun Gothic", sans-serif;
      width: min(1680px, calc(100vw - 32px));
      margin: 0 auto;
      padding: 0 0 56px;
      color: #0f172a;
      background: #f8fafc;
    }
    /* 모든 화면: 메인 메뉴(제목·탭)는 위에 고정하고, 아래 내용만 스크롤한다 */
    .studio-header {
      position: sticky; top: 0; z-index: 100;
      background: #f8fafc; padding: 16px 0 12px;
    }
    .studio-header .tabs { margin-bottom: 0; }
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
    .map-panel {
      margin-top: 16px; border: 1px solid #cbd5e1; border-radius: 12px;
      padding: 14px; background: #f8fafc;
    }
    .map-top-bar {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 8px; margin-bottom: 10px;
    }
    .map-canvas {
      width: 100%; height: 360px; border-radius: 10px;
      border: 1px solid #cbd5e1; background: #e2e8f0; overflow: hidden;
    }
    .map-notice {
      margin-top: 8px; font-size: 0.8rem; color: #475569;
    }
    .point-nav-bar {
      margin-top: 10px; padding: 10px; border-radius: 10px;
      background: #eff6ff; border: 1px solid #bfdbfe;
    }
    .point-nav-main { display: flex; align-items: center; gap: 10px; }
    .point-nav-btn { flex: 0 0 auto; padding: 8px 12px; }
    .point-nav-center { flex: 1; min-width: 0; text-align: center; }
    .point-nav-title {
      font-weight: 800; color: #1e3a8a;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .point-nav-chips {
      display: flex; gap: 6px; overflow-x: auto;
      padding: 8px 2px 2px; scrollbar-gutter: stable;
    }
    .point-nav-chip {
      flex: 0 0 auto; min-width: 38px; padding: 6px 10px; border-radius: 999px;
      background: #ffffff; color: #1d4ed8; border: 1px solid #93c5fd; font-weight: 800;
    }
    .point-nav-chip.route { color: #047857; border-color: #6ee7b7; }
    .point-nav-chip.active { background: #9e472a; border-color: #9e472a; color: #ffffff; }
    .spot-coord-row {
      display: flex; align-items: center; gap: 8px; flex-wrap: nowrap;
      grid-column: 1 / -1; min-width: 0;
    }
    .spot-coord-label { flex: 0 0 auto; font-size: 0.82rem; font-weight: 800; color: #475569; }
    .spot-coord-row input { flex: 1 1 0; min-width: 0; }
    .route-pts-box {
      margin-top: 12px; border-top: 1px solid #e2e8f0; padding-top: 12px;
    }
    .route-pt-row {
      display: grid; grid-template-columns: 56px 1.35fr 1fr 1fr 105px 105px auto;
      gap: 8px; align-items: center; margin-bottom: 8px;
      background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px;
    }
    @media (max-width: 900px) {
      .route-pt-row { grid-template-columns: 1fr 1fr; }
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
    .stamp-preview-card {
      margin-top: 10px; display: flex; align-items: center; gap: 10px;
      padding: 10px 12px; border-radius: 12px; border: 1px solid #cbd5e1;
      background: #f8fafc; font-size: 0.8rem; font-weight: 700; color: #334155;
    }
    .stamp-preview {
      width: 64px; height: 64px; object-fit: cover; border-radius: 50%;
      border: 3px solid #2563eb; background: #e2e8f0;
    }
    .manage-course-summary {
      display: flex; align-items: flex-start; gap: 18px; margin-bottom: 18px;
      padding: 16px; border-radius: 14px; border: 1px solid #cbd5e1;
      background: linear-gradient(135deg, #f8fafc, #eef6ff);
    }
    /* 기본정보: 부제 / 지역·지역구분 / 테마 / 강도·소요시간·스탬프 색상 한 줄 (상단 프레임 스크롤 없이) */
    .manage-course-fields {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 10px;
    }
    .manage-course-fields .theme-check { padding: 3px 7px; font-size: 0.78rem; }
    .manage-course-fields .theme-check-group { gap: 4px; }
    /* 강도·소요시간·스탬프 색상은 한 줄로 */
    .manage-course-fields > .manage-course-meta-row {
      display: grid; grid-template-columns: 1.25fr 1fr 0.95fr; gap: 10px;
    }
    .manage-course-meta-row > div { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .manage-course-fields .field-wide { grid-column: 1 / -1; }
    .manage-course-fields > div { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .manage-course-fields label { margin: 0; white-space: nowrap; flex: 0 0 auto; }
    .manage-course-fields input, .manage-course-fields select {
      flex: 1 1 auto; min-width: 0; width: auto; height: 34px;
    }
    .manage-course-fields input[type="color"] { padding: 4px; }
    .manage-course-visuals { display: flex; align-items: flex-end; gap: 10px; flex: 0 0 auto; }
    .ratio-previews { display: flex; align-items: flex-end; gap: 8px; flex-wrap: wrap; max-width: 100%; }
    .ratio-preview { margin: 0; cursor: pointer; }
    .ratio-preview .photo-overlay-wrap { width: 100%; }
    .ratio-preview figcaption { text-align: center; font-size: 0.7rem; font-weight: 700; color: #475569; margin-top: 3px; }
    .ratio-preview.hero { width: 200px; max-width: 100%; } .ratio-preview.hero .photo-overlay-wrap { aspect-ratio: 358 / 281; }
    .ratio-preview.scenery { width: 50%; flex-basis: 50%; max-width: 100%; } .ratio-preview.scenery .photo-overlay-wrap { aspect-ratio: 330 / 132; }
    .ratio-preview.pocket { width: 104px; } .ratio-preview.pocket .photo-overlay-wrap { aspect-ratio: 390 / 720; }
    .ratio-preview.search { width: 195px; max-width: 100%; } .ratio-preview.search .photo-overlay-wrap { aspect-ratio: 1 / 1; }
    .ratio-preview:hover .photo-overlay-wrap { outline: 2px solid #2563eb; }
    .cover-photo-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; margin-top: 8px; }
    .cover-photo-actions button { padding: 7px 8px; font-size: 0.78rem; }
    .manage-course-cover { width: 100%; height: 100%; object-fit: cover; border-radius: 0; border: none; background: #e2e8f0; }
    .photo-overlay-wrap { position: relative; overflow: hidden; border-radius: 10px; border: 1px solid #cbd5e1; background: #e2e8f0; }
    .photo-overlay-wrap > img { display: block; width: 100%; height: 100%; object-fit: cover; margin: 0; border: none; border-radius: 0; }
    .photo-overlay-actions {
      position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 2;
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px;
    }
    .photo-overlay-actions button {
      min-width: 0; padding: 7px 8px; font-size: 0.78rem;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.28); backdrop-filter: blur(6px);
    }
    .photo-overlay-actions button.emerald { background: rgba(5, 150, 105, 0.92); }
    .photo-overlay-actions button.emerald:hover { background: rgba(4, 120, 87, 0.96); }
    .photo-overlay-actions button.secondary { background: rgba(51, 65, 85, 0.92); }
    .photo-overlay-actions button.secondary:hover { background: rgba(30, 41, 59, 0.96); }
    .create-cover-photo { width: min(560px, 100%); aspect-ratio: 358 / 281; margin-top: 8px; }
    /* 코스만들기: 스크롤 없이 한 화면에 표시 (실행 로그는 전용 메뉴에서만 표시) */
    #courseCreateView > .card {
      height: calc(100dvh - 148px); min-height: 580px; margin-bottom: 0;
      display: flex; flex-direction: column; overflow: hidden;
    }
    /* 좌측: 대표 사진(상단)·스탬프 사진(하단) / 우측: 초안 생성·기본정보·저장 */
    .create-layout {
      flex: 1; min-height: 0; display: grid;
      grid-template-columns: minmax(300px, 0.85fr) minmax(0, 1.6fr); gap: 16px;
    }
    .create-photo-col { min-height: 0; display: flex; flex-direction: column; gap: 12px; }
    .create-cover-block { flex: 1.25 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
    .create-cover-block .create-cover-photo { flex: 1; width: 100%; height: auto; min-height: 140px; margin-top: 0; }
    .create-cover-block .photo-picker-wrap { flex: 0 0 auto; margin-top: 8px; }
    .create-stamp-block { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
    .create-stamp-block .stamp-preview-card {
      flex: 1; min-height: 0; margin-top: 0; flex-direction: column; justify-content: center; gap: 8px;
    }
    .create-stamp-block .stamp-preview {
      width: min(150px, 100%); height: auto; aspect-ratio: 1; max-height: calc(100% - 34px);
    }
    .create-stamp-block button { margin-top: 8px; width: 100%; }
    .create-main-col { min-height: 0; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; }
    .create-main-col .section-title { margin-bottom: 8px; }
    .create-main-col .concept-box { margin-bottom: 0; padding: 12px 14px; }
    .create-main-col .concept-box textarea { height: 52px; resize: none; }
    .create-main-col .concept-options-grid {
      grid-template-columns: minmax(104px, 0.6fr) minmax(196px, 1.25fr) minmax(196px, 1.25fr) minmax(176px, 1.05fr);
    }
    .create-basic-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 12px; }
    .create-basic-grid .theme-field { grid-column: span 2; }
    /* 테마 중복 선택 체크박스 칩 */
    .theme-check-group { display: flex; flex-wrap: wrap; gap: 6px; }
    .theme-check {
      display: inline-flex; align-items: center; gap: 4px; margin: 0;
      padding: 5px 9px; border: 1px solid #cbd5e1; border-radius: 999px;
      background: #fff; font-size: 0.82rem; font-weight: 600; color: #334155; cursor: pointer;
    }
    .theme-check:has(input:checked) { border-color: #2e4739; background: #eef4ef; color: #2e4739; }
    .theme-check input { width: auto; height: auto; margin: 0; cursor: pointer; }
    .manage-course-fields .theme-check-group { flex: 1 1 auto; min-width: 0; }
    .create-actions { margin-top: auto; display: flex; flex-direction: column; gap: 12px; }
    .create-actions .toolbar { margin-top: 0; padding-top: 0; border-top: none; }
    .create-actions .toolbar button { flex: 1; }
    @media (max-width: 1250px) {
      .create-layout { grid-template-columns: 320px minmax(0, 1fr); }
      .create-basic-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .create-main-col .concept-options-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-height: 820px) {
      .create-photo-col, .create-main-col { gap: 8px; }
      .create-main-col .concept-box textarea { height: 38px; }
      .create-cover-block .create-cover-photo { min-height: 110px; }
    }
    @media (max-width: 900px) {
      #courseCreateView > .card { height: auto; min-height: 0; overflow: visible; }
      .create-layout { grid-template-columns: 1fr; }
      .create-cover-block .create-cover-photo { flex: none; height: 240px; }
      .create-stamp-block { min-height: 220px; }
      .create-main-col { overflow-y: visible; }
    }
    .manage-cover-photo { width: 300px; aspect-ratio: 358 / 281; flex: 0 0 auto; }
    .spot-photo-overlay { width: min(360px, 100%); aspect-ratio: 330 / 132; margin-top: 8px; }
    /* 코스관리: 좌우 프레임 — 왼쪽 지도 고정, 오른쪽 기본정보 아래로 스팟 정보(오른쪽만 스크롤) */
    #courseManageView:has(#manageEditorFields:not(.hidden)) > .card {
      display: flex; flex-direction: column;
      height: calc(100dvh - 150px); min-height: 640px;
    }
    /* 코스 선택 부분: 라벨을 옆으로 붙인 한 줄로 높이를 기존(약 58px)의 2/3인 38px로 축소.
       아래 좌우 프레임(manage-split: 1fr 1fr, gap 16px)의 좌측 프레임 너비 안에만 둔다 */
    #courseManageView > .card > .manage-course-picker { flex: 0 0 auto; }
    .manage-course-picker {
      display: flex; align-items: center; gap: 10px; flex-wrap: nowrap;
      width: calc(50% - 8px); min-width: 0;
    }
    .manage-course-picker-field {
      flex: 1 1 auto; min-width: 0;
      display: flex; align-items: center; gap: 8px;
    }
    .manage-course-picker-field label { margin: 0; white-space: nowrap; }
    .manage-course-picker-field select {
      flex: 1; min-width: 0; width: auto; height: 38px; padding: 6px 10px;
    }
    .manage-course-picker-actions {
      display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; margin-left: auto; flex: 0 0 auto;
    }
    .manage-course-picker-actions button { height: 38px; padding: 6px 12px; white-space: nowrap; }
    @media (max-width: 1250px) {
      /* 좁은 화면은 좌우 프레임이 한 열이라 상단 행도 전체 너비 */
      .manage-course-picker { width: 100%; flex-wrap: wrap; }
    }
    #manageEditorFields:not(.hidden) {
      display: flex; flex-direction: column; flex: 1; min-height: 0;
    }
    #manageEditorFields .manage-course-summary { flex: 0 0 auto; margin-bottom: 12px; }
    #manageEditorFields .photo-picker-wrap {
      flex: 0 1 auto; min-height: 0; overflow-y: auto; margin: 0 0 12px;
    }
    .manage-split {
      display: grid; grid-template-columns: minmax(480px, 1fr) minmax(520px, 1fr);
      gap: 16px; align-items: stretch; margin-top: 0;
      flex: 1; min-height: 0;
    }
    .manage-map-frame, .manage-settings-frame {
      min-width: 0; min-height: 0; border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px;
    }
    .manage-map-frame { display: flex; flex-direction: column; background: #f8fafc; }
    .manage-map-frame .map-panel {
      margin-top: 0; padding: 0; border: none; background: transparent;
      flex: 1; min-height: 0; display: flex; flex-direction: column;
    }
    .manage-map-frame .map-canvas { flex: 1; height: auto; min-height: 0; }
    .manage-settings-frame {
      overflow-y: auto; overscroll-behavior: contain; scrollbar-gutter: stable; background: #ffffff;
    }
    /* 오른쪽 프레임: 상단 코스 기본정보 40% / 하단 스팟 정보 60% 고정, 각 영역만 내부 스크롤 */
    .manage-right-frame { display: flex; flex-direction: column; overflow: hidden; }
    .manage-right-top {
      flex: 4 1 0; min-height: 0; overflow: hidden; position: relative;
      display: flex; flex-direction: column;
    }
    .manage-right-bottom {
      flex: 6 1 0; min-height: 0; overflow-y: auto;
      overscroll-behavior: contain; scrollbar-gutter: stable;
      border-top: 1px solid #cbd5e1; margin-top: 12px; padding-top: 12px;
    }
    #manageEditorFields .manage-right-frame .manage-course-summary { margin-bottom: 0; }
    #manageEditorFields .manage-right-top .photo-picker-wrap {
      position: absolute; right: 10px; bottom: 8px; z-index: 3;
      margin: 0; padding: 0; border: none; background: transparent;
    }
    .manage-right-frame .manage-course-summary { gap: 12px; padding: 12px; align-items: stretch; flex: 1; min-height: 0; }
    .manage-right-frame .manage-cover-photo { width: 230px; aspect-ratio: 358 / 281; align-self: center; }
    .manage-right-frame .manage-course-visuals { align-self: stretch; }
    .manage-right-frame .manage-course-summary-text { display: flex; }
    .manage-right-frame .manage-course-fields { flex: 1; align-content: space-between; }
    @media (min-width: 1251px) {
      /* 상단 코스 선택 행은 좌측 너비만 차지하므로, 우측 프레임은 그 옆 공백까지 위로 끌어올려 쓴다
         (선택 행 높이 38px + 아래 여백 10px). 프레임이 그만큼 높아져 상단 내용이 위로 붙는다 */
      .manage-right-frame { margin-top: -48px; }
    }
    .manage-settings-frame .route-pts-box { margin-top: 0; border-top: none; padding-top: 0; }
    .manage-settings-frame .route-pt-row { grid-template-columns: 48px 1.2fr 0.8fr 0.8fr 92px 92px auto; }
    @media (max-width: 1250px) {
      /* 좁은 화면: 지도를 위에 고정하고 지도 아래 스팟 설정만 스크롤 */
      .manage-split {
        grid-template-columns: 1fr;
        grid-template-rows: minmax(280px, 44%) minmax(0, 1fr);
      }
      .manage-map-frame .map-canvas { flex: 1; height: auto; min-height: 0; }
      .manage-settings-frame { overflow-y: auto; }
      .manage-right-frame { overflow: hidden; }
      .manage-right-top { overflow-y: auto; }
    }
    .manage-course-summary { align-items: stretch; }
    .manage-course-summary-text { min-width: 0; flex: 1 1 auto; }
    @media (max-width: 1250px) {
      .manage-course-summary { flex-wrap: wrap; }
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
      max-height: 264px; overflow-y: auto; overscroll-behavior: contain; padding-right: 2px;
    }
    .photo-picker-more {
      margin-top: 8px; text-align: center; font-size: 0.78rem; color: #64748b;
    }
    .photo-picker-reopen { padding: 5px 10px; font-size: 0.76rem; }
    .photo-editor-overlay {
      position: fixed; inset: 0; z-index: 1200; background: rgba(15, 23, 42, 0.6);
      display: flex; align-items: center; justify-content: center; padding: 18px;
    }
    .photo-editor-overlay.hidden { display: none; }
    .photo-editor-panel {
      width: min(760px, 100%); background: #f8fafc; border: 1px solid #cbd5e1;
      border-radius: 14px; padding: 16px; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
    }
    .photo-editor-stage {
      position: relative; width: 100%; max-height: 62vh; margin: 0 auto;
      aspect-ratio: 358 / 281; overflow: hidden;
      border-radius: 10px; border: 1px solid #94a3b8; background: #0f172a;
      cursor: grab; touch-action: none; user-select: none;
    }
    .photo-editor-stage:active { cursor: grabbing; }
    .photo-editor-stage img {
      position: absolute; left: 0; top: 0; max-width: none; pointer-events: none;
    }
    .photo-editor-controls {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 12px;
    }
    .photo-editor-controls input[type="range"] { flex: 1; min-width: 140px; }
    .photo-editor-hint { font-size: 0.78rem; color: #64748b; margin-top: 8px; }
    .photo-picker-overlay {
      position: fixed; inset: 0; z-index: 1100; background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center; padding: 18px;
    }
    .photo-picker-overlay.hidden { display: none; }
    .photo-picker-panel {
      width: min(960px, 100%); max-height: 88vh; display: flex; flex-direction: column;
      background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 14px; padding: 16px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
    }
    .photo-picker-panel .photo-picker-grid {
      flex: 1; min-height: 0; max-height: none;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    }
    .photo-picker-panel .photo-candidate img { aspect-ratio: 358 / 281; height: auto; }
    .photo-candidate {
      border: 2px solid #cbd5e1; border-radius: 8px; background: #ffffff;
      padding: 4px; cursor: pointer; text-align: left;
    }
    .photo-candidate:hover { border-color: #2563eb; }
    .photo-candidate.selected { border-color: #059669; background: #ecfdf5; }
    .photo-candidate img { width: 100%; aspect-ratio: 358 / 281; object-fit: cover; border-radius: 6px; display: block; }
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

    .compact-settings { display: flex; flex-direction: column; gap: 8px; }
    .setting-line { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; }
    .setting-label { font-size: 0.78rem; font-weight: 800; color: #475569; white-space: nowrap; }
    .setting-line select.grow { flex: 1 1 220px; min-width: 160px; width: auto; }
    /* 코스 선택 검색·자동완성: 직접 입력하면 일부 일치하는 코스명만 나열된다.
       기존 select는 값 보관용으로 숨기고, 이 입력창+목록이 대신 보인다 */
    .course-combobox { position: relative; flex: 1 1 auto; min-width: 0; }
    .setting-line .course-combobox { flex: 1 1 220px; min-width: 160px; }
    .course-combobox-input { width: 100%; height: 38px; padding: 6px 34px 6px 10px; }
    .course-combobox-toggle {
      position: absolute; right: 4px; top: 50%; transform: translateY(-50%);
      width: 28px; height: 28px; padding: 0; border: none; background: transparent;
      color: #475569; font-size: 0.8rem; cursor: pointer;
    }
    .course-combobox-list {
      position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 900;
      max-height: 320px; overflow-y: auto; margin: 0; padding: 4px; list-style: none;
      background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px;
      box-shadow: 0 16px 40px rgba(15, 23, 42, 0.22);
    }
    .course-combobox-list.hidden { display: none; }
    .course-combobox-item {
      padding: 8px 10px; border-radius: 6px; cursor: pointer; font-size: 0.9rem;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .course-combobox-item:hover, .course-combobox-item.active { background: #eef4ef; }
    .course-combobox-item.selected { font-weight: 800; color: #2e4739; }
    .course-combobox-item.empty { color: #94a3b8; cursor: default; }
    .course-combobox-item.empty:hover { background: transparent; }
    .course-combobox-item mark { background: #f3ddc8; color: inherit; padding: 0; }
    .setting-line select.model-select { flex: 0 1 240px; width: auto; }
    .setting-line input.rate-input { width: 72px; }
    .toggle-group { display: inline-flex; border: 1px solid #cbd5e1; border-radius: 999px; overflow: hidden; background: #f1f5f9; }
    .toggle-group button {
      border: none; background: transparent; color: #475569; font: inherit;
      font-size: 0.82rem; font-weight: 700; padding: 7px 14px; cursor: pointer; white-space: nowrap;
    }
    .toggle-group button + button { border-left: 1px solid #e2e8f0; }
    .toggle-group button.active { background: #2e4739; color: #ffffff; }
    .toggle-group button:hover:not(.active) { background: #e2e8f0; }
    .player-inline { flex: 1 1 240px; min-width: 180px; }
    .voice-detail-wrap summary { cursor: pointer; font-size: 0.78rem; font-weight: 700; color: #64748b; padding: 2px 0; }
    .voice-select-wrap { margin-top: 8px; }
    /* 모델 공통 정보(모델명·추천용도·특성·한도소진율·유료단가)는 두 줄로 정리한다 */
    .voice-model-summary {
      border: 1px solid #e2e8f0; border-radius: 10px; background: #f8fafc;
      padding: 8px 12px; font-size: 0.84rem; color: #0f172a;
    }
    .voice-model-summary .summary-line { display: flex; flex-wrap: wrap; gap: 2px 18px; align-items: center; line-height: 1.5; }
    .voice-model-summary .summary-line + .summary-line { margin-top: 2px; }
    .voice-model-summary .summary-item { display: inline-flex; gap: 6px; align-items: center; min-width: 0; }
    .voice-model-summary .summary-label { font-size: 0.72rem; font-weight: 700; color: #64748b; white-space: nowrap; }
    .voice-model-summary .summary-value { display: inline-flex; flex-wrap: wrap; gap: 2px 6px; align-items: center; overflow-wrap: anywhere; }
    .voice-model-summary .summary-value strong { font-size: 0.92rem; }
    .voice-model-summary .summary-sub { font-size: 0.74rem; color: #64748b; }
    .voice-model-summary .summary-item.quota-warning .summary-value { color: #991b1b; font-weight: 700; }
    .voice-model-summary .summary-quota-bar { min-width: 220px; }
    .voice-card-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 8px; margin-top: 8px;
    }
    button.voice-card {
      display: block; width: 100%; text-align: left; font: inherit; cursor: pointer;
      padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 10px;
      background: #ffffff; color: #0f172a;
    }
    button.voice-card:hover { border-color: #2e4739; background: #f8fbff; }
    button.voice-card.selected { border-color: #2e4739; background: #eef4f0; box-shadow: inset 0 0 0 1px #2e4739; }
    button.voice-card .voice-card-name { font-weight: 700; font-size: 0.88rem; overflow-wrap: anywhere; }
    button.voice-card .voice-card-check { color: #2e4739; font-weight: 800; margin-right: 4px; }
    button.voice-card .voice-card-sub { display: block; margin-top: 2px; font-size: 0.74rem; color: #64748b; }
    .voice-card-empty { padding: 10px; border: 1px solid #e2e8f0; border-radius: 10px; margin-top: 8px; font-size: 0.84rem; color: #475569; }
    .scenario-query-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; margin-top: 10px; }
    table.scenario-query-table { width: 100%; min-width: 760px; border-collapse: collapse; font-size: 0.88rem; }
    table.scenario-query-table th, table.scenario-query-table td { padding: 9px 10px; border-bottom: 1px solid #eef2f7; text-align: left; vertical-align: middle; }
    table.scenario-query-table th { background: #f8fafc; color: #475569; font-size: 0.76rem; white-space: nowrap; }
    table.scenario-query-table td.query-check, table.scenario-query-table th.query-check { width: 44px; text-align: center; }
    table.scenario-query-table td.query-num, table.scenario-query-table th.query-num { width: 76px; text-align: center; font-weight: 800; color: #334155; white-space: nowrap; }
    table.scenario-query-table td.query-action { width: 132px; white-space: nowrap; }
    table.scenario-query-table.mode-matrix { min-width: 1520px; }
    table.scenario-query-table td.query-value { text-align: center; white-space: nowrap; color: #0f172a; padding: 0; }
    table.scenario-query-table td.query-value.state-configured { color: #c0392b; font-weight: 800; }
    table.scenario-query-table td.query-value.state-completed { color: #2563eb; font-weight: 800; }
    table.scenario-query-table td.query-value.state-partial { color: #b45309; font-weight: 800; }
    table.scenario-query-table td.query-value.state-miss { color: #c4b8a8; }
    table.scenario-query-table td.query-value:hover { box-shadow: inset 0 0 0 2px #2e4739; }
    table.scenario-query-table td.query-value.cell-selected { background: #f3e2d8; box-shadow: inset 0 0 0 2px #9e472a; }
    button.query-value-btn {
      display: block; width: 100%; padding: 9px 8px; border: 0; background: transparent;
      font: inherit; font-weight: inherit; color: inherit; cursor: pointer; white-space: nowrap;
    }
    button.query-value-btn:focus-visible { outline: 2px solid #2e4739; outline-offset: -2px; }
    table.scenario-query-table td.query-setting { white-space: nowrap; color: #334155; padding: 0; text-align: center; }
    table.scenario-query-table th.query-group { text-align: center; color: #334155; }
    table.scenario-query-table th.query-ox-current, table.scenario-query-table td.query-ox-current { background: #eef4f0; color: #2e4739; }
    table.scenario-query-table th.query-group-start, table.scenario-query-table td.query-group-start { border-left: 1px solid #e2e8f0; }
    /* 페르소나·언어 제목을 클릭하면 해당 범위가 일괄 선택/해제된다. */
    button.query-ox-head-btn {
      display: block; width: 100%; padding: 0; border: 0; background: transparent;
      font: inherit; font-weight: 800; color: inherit; cursor: pointer; white-space: nowrap;
    }
    button.query-ox-head-btn:hover { text-decoration: underline; }
    button.query-ox-head-btn:focus-visible { outline: 2px solid #2e4739; outline-offset: 2px; }
    table.scenario-query-table th.ox-head-partial { background: #f3e2d8; color: #9e472a; }
    table.scenario-query-table th.ox-head-selected { background: #9e472a; color: #ffffff; }
    .scenario-ox-selection-bar {
      display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
      margin-top: 10px; font-size: 0.82rem; color: #475569;
    }
    .scenario-ox-selection-bar .ox-selection-count { font-weight: 800; color: #9e472a; }
    .scenario-ox-selection-bar .ox-selection-warning { font-weight: 700; color: #991b1b; }
    .scenario-popup-warning {
      margin-top: 10px; padding: 9px 12px; border: 1px solid #f0c9a8; border-radius: 10px;
      background: #fdf3e7; color: #8a4b12; font-size: 0.84rem; font-weight: 700; line-height: 1.5;
    }
    .scenario-popup-panel { width: min(720px, 100%); }
    .scenario-popup-form { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; }
    .scenario-popup-form .full { grid-column: 1 / -1; }
    .scenario-popup-form label { margin-bottom: 5px; }
    @media (max-width: 640px) { .scenario-popup-form { grid-template-columns: 1fr; } }
    table.scenario-query-table .query-name { font-weight: 700; color: #0f172a; }
    table.scenario-query-table .query-sub { display: block; margin-top: 2px; font-size: 0.74rem; color: #64748b; }
    /* 스팟명을 누르면 시나리오 수정 팝업이 열린다. */
    button.query-name-btn {
      background: none; border: 0; padding: 0; font: inherit; text-align: left; cursor: pointer;
    }
    button.query-name-btn:hover { color: #2e4739; text-decoration: underline; }
    button.query-name-btn:focus-visible { outline: 2px solid #2e4739; outline-offset: 2px; }
    .voice-popup-panel.scenario-editor-panel { width: min(860px, 100%); }
    .scenario-editor-panel label { display: block; margin: 12px 0 5px; font-weight: 700; color: #334155; }
    .voice-row { display: flex; gap: 8px; align-items: center; }
    .voice-row select { flex: 1; min-width: 0; }
    .voice-filter-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 8px; }
    .voice-filter-row label { margin-bottom: 3px; font-size: 0.74rem; color: #64748b; }
    .voice-note { margin-top: 6px; font-size: 0.74rem; line-height: 1.45; color: #64748b; }
    .settings-table-wrap { overflow-x: auto; border: 1px solid #cbd5e1; border-radius: 12px; }
    table.settings-table { width: 100%; min-width: 1080px; border-collapse: collapse; table-layout: fixed; font-size: 0.88rem; }
    table.settings-table th, table.settings-table td {
      padding: 10px 12px; border-right: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;
      text-align: left; vertical-align: middle;
    }
    table.settings-table th { background: #f1f5f9; color: #334155; font-size: 0.8rem; }
    table.settings-table tr:last-child > th, table.settings-table tr:last-child > td { border-bottom: none; }
    table.settings-table th:last-child, table.settings-table td:last-child { border-right: none; }
    table.settings-table label { margin-bottom: 0; }
    table.voice-filter-table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 10px; }
    table.voice-filter-table th, table.voice-filter-table td { padding: 7px 9px; border: 1px solid #e2e8f0; text-align: left; }
    table.voice-filter-table th { background: #f8fafc; color: #475569; font-size: 0.76rem; }
    .voice-detail {
      margin-top: 10px; overflow-x: auto; border-radius: 10px;
      border: 1px solid #dbeafe; background: #f8fbff; font-size: 0.82rem; line-height: 1.55; color: #334155;
    }
    table.voice-detail-table { width: 100%; min-width: 1320px; border-collapse: collapse; table-layout: fixed; }
    table.voice-detail-table th, table.voice-detail-table td {
      padding: 9px 10px; border-right: 1px solid #dbeafe; border-bottom: 1px solid #dbeafe;
      text-align: left; vertical-align: top; word-break: keep-all;
    }
    table.voice-detail-table th { background: #eff6ff; color: #475569; font-size: 0.76rem; white-space: nowrap; }
    table.voice-detail-table tr:last-child td { border-bottom: none; }
    table.voice-detail-table th:last-child, table.voice-detail-table td:last-child { border-right: none; }
    .voice-detail-name { color: #0f172a; font-weight: 800; overflow-wrap: anywhere; }
    .voice-detail-chips { display: flex; flex-wrap: wrap; gap: 4px; }
    .voice-player-status { margin-bottom: 6px; font-size: 0.8rem; line-height: 1.45; color: #475569; }
    .voice-player-status.error { color: #991b1b; font-weight: 700; }
    .voice-player-status.warning { color: #92400e; font-weight: 700; }
    .voice-player-status.success { color: #166534; font-weight: 700; }
    #voicePlayerBox audio { margin-top: 0; }
    @media (max-width: 760px) { body { width: calc(100vw - 16px); margin-top: 12px; } }
    .voice-detail-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 5px; }
    .voice-detail-head strong { color: #0f172a; font-size: 0.9rem; }
    .voice-chip {
      font-size: 0.7rem; font-weight: 700; padding: 2px 8px; border-radius: 999px;
      background: #e0f2fe; color: #075985;
    }
    .voice-chip.paid { background: #fef3c7; color: #92400e; }
    .voice-chip.gender { background: #ede9fe; color: #5b21b6; }
    .voice-detail dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; margin: 6px 0 0; }
    .voice-detail dt { font-weight: 700; color: #64748b; white-space: nowrap; }
    .voice-detail dd { margin: 0; }
    .status-controls { display: flex; flex-wrap: wrap; gap: 10px; align-items: end; margin-bottom: 12px; }
    .status-controls .grow { flex: 1; min-width: 200px; }
    .status-table-wrap { overflow-x: auto; border: 1px solid #e2e8f0; border-radius: 12px; }
    table.status-table { width: 100%; min-width: 1640px; border-collapse: collapse; font-size: 0.86rem; }
    table.status-table th, table.status-table td { padding: 9px 10px; border-bottom: 1px solid #eef2f7; text-align: left; vertical-align: middle; }
    table.status-table th { background: #f8fafc; color: #475569; font-size: 0.76rem; white-space: nowrap; }
    tr.status-course-row:hover { background: #f8fbff; }
    tr.status-spot-row.selected { background: #fef3c7; }
    button.status-spot-name, button.status-course-name { background: none; color: #0f172a; padding: 0; font: inherit; font-weight: 800; text-align: left; white-space: normal; }
    button.status-spot-name:hover, button.status-course-name:hover { color: #2563eb; text-decoration: underline; }
    .status-popup-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(15, 23, 42, 0.55); display: flex; align-items: center; justify-content: center; padding: 18px; }
    .status-popup-overlay .status-detail-panel { margin-top: 0; width: min(960px, 100%); max-height: 88vh; overflow-y: auto; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35); }
    .status-popup-overlay .status-course-popup-panel { width: min(1680px, 100%); }
    .status-course-popup-panel .status-table-wrap { margin-top: 10px; }
    .status-popup-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    .status-popup-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .status-popup-actions button.secondary { padding: 6px 10px; font-size: 0.78rem; }
    button.status-popup-close { background: none; color: #64748b; padding: 2px 6px; font-size: 1.05rem; line-height: 1; }
    button.status-popup-close:hover { color: #0f172a; }
    .status-course-title { font-weight: 800; color: #0f172a; }
    .status-sub { font-size: 0.74rem; color: #64748b; margin-top: 1px; }
    .st-badges { display: flex; flex-wrap: wrap; gap: 4px; }
    .st-badge { font-size: 0.7rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: #f1f5f9; color: #64748b; white-space: nowrap; }
    .st-badge.done { background: #dcfce7; color: #166534; }
    .st-badge.miss { background: #fee2e2; color: #991b1b; }
    table.status-table th.status-group { text-align: center; background: #eef2ff; color: #3730a3; }
    table.status-table th.status-number-head, table.status-table td.status-number {
      text-align: center; font-variant-numeric: tabular-nums; white-space: nowrap;
    }
    table.status-table td.status-number { font-weight: 800; color: #334155; }
    table.status-table td.status-number.done { color: #15803d; }
    table.status-table td.status-number.tts-done { color: #1d4ed8; }
    table.status-table td.status-number.script-only { color: #dc2626; }
    table.status-table td.status-number.partial { color: #b45309; }
    table.status-table td.status-number.miss { color: #b91c1c; }
    table.status-table th.status-divider, table.status-table td.status-divider { border-left: 2px solid #94a3b8; }
    table.status-spot-table { min-width: 1240px; }
    table.status-main-table { min-width: 720px; }
    .status-detail-panel { margin-top: 14px; border: 1px solid #fde68a; background: #fffbeb; border-radius: 12px; padding: 14px; }
    .status-detail-panel h3 { margin: 0 0 4px; font-size: 1.02rem; color: #0f172a; }
    .status-persona-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 10px; margin-top: 10px; }
    .status-persona-card { border: 1px solid #e2e8f0; background: #ffffff; border-radius: 10px; padding: 10px 12px; font-size: 0.82rem; line-height: 1.5; }
    .status-persona-card .excerpt { color: #475569; margin-top: 5px; word-break: keep-all; }
    .status-empty { padding: 22px; text-align: center; color: #64748b; font-size: 0.9rem; }
    .status-lang-toolbar { display: flex; justify-content: flex-end; margin-bottom: 8px; }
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
    button.active-toggle { background: #0f766e; outline: 2px solid #99f6e4; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    .badge { font-size: 0.78rem; padding: 4px 10px; border-radius: 999px; background: #e2e8f0; color: #334155; font-weight: 600; }
    .badge.done { background: #dcfce7; color: #166534; }
    .badge.dirty { background: #fef3c7; color: #92400e; }
    .badge.quota-warning { background: #fee2e2; color: #991b1b; font-weight: 800; }
    .tts-usage-head { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-bottom: 8px; }
    .tts-usage-head .section-title { margin-bottom: 0; font-size: 1rem; white-space: nowrap; }
    .tts-usage-summary { display: flex; flex: 1 1 520px; flex-wrap: wrap; gap: 4px 14px; align-items: center; font-size: 0.82rem; color: #475569; font-variant-numeric: tabular-nums; }
    .tts-usage-summary .label { color: #334155; font-weight: 800; white-space: nowrap; }
    .tts-usage-summary .pct { font-size: 1.2rem; font-weight: 800; color: #0f172a; }
    .tts-usage-summary.warn .pct, .tts-usage-summary.warn .label { color: #991b1b; }
    .tts-usage-summary b { color: #0f172a; }
    .tts-usage-bar-line { margin-bottom: 10px; }
    .tts-usage-bar-line .tts-usage-bar { height: 14px; }
    .voice-popup-overlay {
      position: fixed; inset: 0; z-index: 1100; background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center; padding: 18px;
    }
    .voice-popup-overlay.hidden { display: none; }
    .voice-popup-panel {
      width: min(1100px, 100%); max-height: 88vh; overflow-y: auto;
      background: #ffffff; border: 1px solid #cbd5e1; border-radius: 14px; padding: 16px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
    }
    /* 보이스 모델설정 창은 넉넉한 가로·세로 고정 크기 (보이스 수·언어·모델이 바뀌어도 크기 유지) */
    .voice-popup-panel.voice-model-panel {
      width: min(1280px, 100%); height: min(880px, calc(100dvh - 36px));
      display: flex; flex-direction: column; overflow: hidden;
    }
    .voice-model-panel .voice-popup-head, .voice-model-panel .voice-popup-foot { flex: none; }
    .voice-model-panel .compact-settings { flex: 1; min-height: 0; }
    .voice-model-panel .setting-line { flex: none; }
    .voice-model-panel .voice-select-wrap { flex: 1; min-height: 0; overflow-y: auto; padding-right: 2px; }
    .voice-popup-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .voice-popup-head .section-title { margin-bottom: 0; }
    button.voice-popup-close { background: none; color: #64748b; padding: 2px 6px; font-size: 1.05rem; line-height: 1; }
    button.voice-popup-close:hover { color: #0f172a; }
    .voice-popup-foot {
      display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
      margin-top: 14px; padding-top: 12px; border-top: 1px solid #e2e8f0;
    }
    .voice-popup-foot .spacer { flex: 1; }
    /* 자체 확인 모달 (브라우저 기본 confirm 대체) */
    .confirm-modal-overlay {
      position: fixed; inset: 0; z-index: 1300; background: rgba(15, 23, 42, 0.55);
      display: flex; align-items: center; justify-content: center; padding: 18px;
    }
    .confirm-modal-panel {
      width: min(460px, 100%); background: #ffffff; border: 1px solid #cbd5e1;
      border-radius: 14px; padding: 18px; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35);
    }
    .confirm-modal-title { margin: 0 0 10px; font-size: 1.02rem; color: #0f172a; }
    .confirm-modal-message {
      margin: 0; font-size: 0.9rem; line-height: 1.6; color: #334155;
      white-space: pre-line; word-break: keep-all;
    }
    .confirm-modal-foot {
      display: flex; justify-content: flex-end; gap: 8px;
      margin-top: 16px; padding-top: 12px; border-top: 1px solid #e2e8f0;
    }
    .tts-usage-grid { overflow-x: auto; }
    table.tts-usage-table { width: 100%; border-collapse: collapse; font-size: 0.86rem; font-variant-numeric: tabular-nums; }
    table.tts-usage-table th, table.tts-usage-table td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; vertical-align: middle; white-space: nowrap; }
    table.tts-usage-table th { color: #64748b; font-size: 0.76rem; font-weight: 800; background: #f8fafc; }
    table.tts-usage-table td.num, table.tts-usage-table th.num { text-align: right; }
    table.tts-usage-table td.name { font-weight: 800; color: #0f172a; }
    table.tts-usage-table tr.warn td { background: #fef2f2; }
    table.tts-usage-table tr.warn td.name, table.tts-usage-table td.pct-warn { color: #991b1b; font-weight: 800; }
    table.tts-usage-table td.rate { white-space: normal; color: #475569; font-size: 0.8rem; }
    .tts-usage-bar-wrap { display: flex; align-items: center; gap: 8px; min-width: 180px; }
    .tts-usage-bar { flex: 1; height: 8px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
    .tts-usage-bar span { display: block; height: 100%; border-radius: 999px; background: #059669; }
    .tts-usage-bar span.mid { background: #d97706; }
    .tts-usage-bar span.warn { background: #dc2626; }
    .tts-usage-bar-wrap .pct { font-weight: 800; color: #334155; min-width: 52px; text-align: right; }
    td.quota-warning { background: #fef2f2; color: #991b1b; font-weight: 800; }
    .badge.naver { background: #dbeafe; color: #1e40af; }
    .badge.leaflet { background: #d1fae5; color: #065f46; }
    .spot-item { border-top: 1px solid #e2e8f0; padding: 16px 0; }
    .spot-item:first-child { border-top: none; padding-top: 0; }
    .spot-item:last-child { padding-bottom: 0; }
    .spot-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .manage-spot-split { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 16px; align-items: start; }
    .manage-spot-visual { min-width: 0; overflow: hidden; }
    .manage-spot-visual .photo-row { display: flex; flex-direction: column; gap: 7px; }
    .manage-spot-visual .photo-overlay-wrap { width: 100%; aspect-ratio: 330 / 132; }
    .manage-spot-visual .thumb { width: 100%; height: 100%; object-fit: cover; border-radius: 0; margin: 0; }
    .manage-spot-info { min-width: 0; }
    .manage-spot-info .photo-picker-wrap { margin-top: 10px; }
    .spot-header-actions { display: flex; align-items: center; gap: 7px; }
    .spot-insert-btn { padding: 7px 10px; }
    @media (max-width: 760px) { .manage-spot-split { grid-template-columns: 1fr; } .manage-spot-visual .photo-overlay-wrap { aspect-ratio: 330 / 132; } .manage-course-summary { flex-wrap: wrap; } .manage-cover-photo { width: min(100%, 320px); } }
    .walk-box { margin-top: 10px; padding: 10px; border-radius: 8px; background: #f8fafc; border: 1px dashed #cbd5e1; }
    .meta { font-size: 0.78rem; color: #64748b; }
    .error-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 12px; border-radius: 8px; font-size: 0.88rem; white-space: pre-wrap; }
    .wizard-head { display:flex; align-items:center; justify-content:space-between; gap:14px; margin-bottom:12px; }
    .wizard-status { color:#64748b; font-size:0.78rem; }
    .wizard-progress { flex:1; max-width:180px; height:7px; border-radius:999px; background:#e2e8f0; overflow:hidden; }
    .wizard-progress span { display:block; height:100%; width:20%; border-radius:999px; background:#10b981; transition:width .2s ease; }
    .wizard-steps { display:flex; gap:6px; overflow-x:auto; padding-bottom:12px; margin-bottom:14px; border-bottom:1px solid #e2e8f0; }
    .wizard-label { flex:1; cursor:pointer; border:0; font-family:inherit; min-width:78px; text-align:center; padding:7px 5px; border-radius:8px; background:#f1f5f9; color:#64748b; font-size:0.72rem; font-weight:700; }
    .wizard-label.active { background:#dcfce7; color:#166534; }
    .wizard-label:hover { background:#e2e8f0; }
    .wizard-label.active:hover { background:#bbf7d0; }
    .wizard-step { animation: wizardFade .18s ease-out; }
    @keyframes wizardFade { from { opacity:.5; transform:translateY(3px); } to { opacity:1; transform:translateY(0); } }
    .hidden { display: none; }
    #log {
      background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 8px;
      font-family: Consolas, Monaco, monospace; font-size: 0.82rem;
      height: calc(100dvh - 280px); min-height: 320px;
      overflow-y: auto; white-space: pre-wrap; line-height: 1.45;
    }
    audio { height: 34px; margin-top: 10px; width: 100%; }
  </style>
  <script>
    window.__NAVER_MAP_CLIENT_ID__ = ${JSON.stringify(naverMapClientId)};
  </script>
</head>
<body>
  <header class="studio-header">
    <h1>🎙️ 도슨트 코스 빌더 & TTS 스튜디오</h1>

    <div class="tabs">
      <button id="tabCreateBtn" class="tab-btn active" type="button">코스 만들기</button>
      <button id="tabManageBtn" class="tab-btn" type="button">코스 관리</button>
      <button id="tabScenarioBtn" class="tab-btn" type="button">시나리오 생성</button>
      <button id="tabTtsBtn" class="tab-btn" type="button">TTS 생성</button>
      <button id="tabStatusBtn" class="tab-btn" type="button">코스 현황</button>
      <button id="tabPushBtn" class="tab-btn" type="button">공지 푸시</button>
      <button id="tabLogBtn" class="tab-btn" type="button">실행 로그</button>
      <a class="tab-btn" href="https://docent1.vercel.app/" style="text-decoration:none;">홈으로</a>
      <a class="tab-btn" href="logout" style="text-decoration:none;">로그아웃</a>
    </div>
  </header>

  <!-- 탭 1: 코스 생성 -->
  <div id="courseCreateView">
    <div class="card">
      <div class="section-title">코스 만들기 · 기획과 기본정보</div>
      <div class="create-layout">
      <div class="create-photo-col">
        <div class="create-cover-block">
          <label>코스 대표 사진</label>
          <input id="createCoverFileInput" type="file" accept="image/*" style="display:none;" />
          <div class="photo-overlay-wrap create-cover-photo">
            <img id="createCoverPreview" class="thumb" alt="코스 대표 사진 미리보기" />
            <div class="photo-overlay-actions">
              <button id="createSearchCoverBtn" class="emerald" type="button">검색</button>
              <button id="createUploadCoverBtn" class="secondary" type="button">업로드</button>
              <button id="createEditCoverBtn" class="secondary" type="button">편집</button>
            </div>
          </div>
          <div id="createCoverPickerWrap" class="photo-picker-wrap hidden"></div>
        </div>
        <div class="create-stamp-block">
          <label>코스 스탬프 사진</label>
          <div class="stamp-preview-card">
            <img id="createStampPreview" class="stamp-preview" alt="생성 코스 스탬프 사진" />
            <span>스탬프 미리보기</span>
          </div>
          <button id="createUseCoverAsStampBtn" class="secondary" type="button">대표 사진 사용</button>
        </div>
      </div>

      <div class="create-main-col">
      <div class="concept-box">
        <div class="section-title" style="color:#166534;margin-bottom:8px;">✨ 컨셉으로 코스 초안 자동 생성</div>
        <label for="conceptInput">원하는 코스 컨셉 설명</label>
        <textarea id="conceptInput" rows="2" placeholder="예: 부산 동래읍성 북문에서 시작해 성곽길과 장영실 과학동산, 인생문을 걷는 도보 코스 (해외 코스도 가능)"></textarea>
        <div class="grid concept-options-grid" style="margin-top:10px;">
          <div>
            <label for="conceptSpotCountInput">추천 스팟 수 (2~10)</label>
            <input id="conceptSpotCountInput" type="number" min="2" max="10" value="4" />
          </div>
          <div>
            <label for="conceptTransportSelect">이동 방식 · 교통수단 이용</label>
            <select id="conceptTransportSelect">
              <option value="walk-only" selected>도보만 (교통수단 불허 · 기본)</option>
              <option value="walk-transport">도보 + 교통수단 허용</option>
            </select>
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

      <div>
      <div class="section-title">코스 기본 정보</div>
      <div class="create-basic-grid">
        <div>
          <label for="createTitleInput">코스명 (필수 · 직접 작성)</label>
          <input id="createTitleInput" type="text" placeholder="코스명은 직접 입력하세요. 예: 동래읍성 성곽길" />
        </div>
        <div>
          <label for="createIdInput">코스 ID</label>
          <input id="createIdInput" type="text" placeholder="비워두면 코스명 기준으로 자동 생성됩니다" />
        </div>
        <div>
          <label for="createSubtitleInput">부제</label>
          <input id="createSubtitleInput" type="text" placeholder="컨셉 생성 시 AI가 만든 코스명이 부제로 들어갑니다" />
        </div>
        <div>
          <label for="createRegionInput" title="국내→네이버 지도 / 해외→Leaflet 자동 전환">지역</label>
          <input id="createRegionInput" type="text" value="부산 동래구" />
        </div>
        <div>
          <label for="createRegionCategoryInput">지역 구분</label>
          <select id="createRegionCategoryInput"><option value="서울·경기">서울·경기</option><option value="경상" selected>경상</option><option value="전라">전라</option><option value="충청">충청</option><option value="강원·제주">강원·제주</option><option value="해외">해외</option><option value="기타">기타</option></select>
        </div>
        <div class="theme-field">
          <label>테마</label>
          <div class="theme-check-group" role="group" aria-label="테마"><label class="theme-check"><input type="checkbox" name="createTheme" value="사찰·신앙" />사찰·신앙</label><label class="theme-check"><input type="checkbox" name="createTheme" value="역사·유적" />역사·유적</label><label class="theme-check"><input type="checkbox" name="createTheme" value="항구·바다" />항구·바다</label><label class="theme-check"><input type="checkbox" name="createTheme" value="마을·골목" />마을·골목</label><label class="theme-check"><input type="checkbox" name="createTheme" value="자연·산책" />자연·산책</label><label class="theme-check"><input type="checkbox" name="createTheme" value="근대·도시" />근대·도시</label><label class="theme-check"><input type="checkbox" name="createTheme" value="시장·먹거리" />시장·먹거리</label><label class="theme-check"><input type="checkbox" name="createTheme" value="야경·전망" />야경·전망</label></div>
        </div>
        <div>
          <label for="createDifficultyInput">강도</label>
          <select id="createDifficultyInput"><option value="가벼운 산책">가벼운 산책</option><option value="보통 답사" selected>보통 답사</option><option value="심화 코스">심화 코스</option></select>
        </div>
        <div>
          <label for="createWalkMinutesInput">예상 소요 시간 (분)</label>
          <input id="createWalkMinutesInput" type="number" min="5" max="600" value="60" />
        </div>
      </div>
      </div>

      <div class="create-actions">
        <div class="toolbar">
          <button id="resetCreateBtn" class="secondary" type="button">초기화</button>
          <button id="saveNewCourseBtn" type="button">DB에 코스 저장</button>
        </div>
      </div>
      </div>
      </div>

      <!-- 지도·경로/스팟 편집은 코스 관리 탭에서 한다. 생성 데이터 렌더링용 DOM은 숨겨 유지한다. -->
      <div class="hidden" aria-hidden="true">
      <div class="map-panel">
        <div class="map-top-bar">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong style="font-size:0.9rem;">🗺️ 실제 도보 경로 지도 & 경로 추가 포인트</strong>
            <span id="createMapEngineBadge" class="badge naver">지도 엔진 확인 중</span>
            <span id="createWalkStatsBadge" class="badge">도보 경로 계산 대기</span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="createMapEngineOverride" style="width:auto;padding:6px 10px;font-size:0.82rem;">
              <option value="auto">자동 (국내: 네이버 / 해외: Leaflet)</option>
              <option value="naver">강제: 네이버 지도 (국내)</option>
              <option value="leaflet">강제: Leaflet (해외/OSM)</option>
            </select>
            <button id="createClickAddModeBtn" class="secondary" type="button">📍 지도 클릭으로 경로 포인트 추가: OFF</button>
            <button id="createAddRoutePtBtn" class="emerald" type="button">+ 경로 포인트 추가</button>
            <button id="createFitMapBtn" class="secondary" type="button">전체 경로 맞추기</button>
          </div>
        </div>
        <div id="createMapCanvas" class="map-canvas"></div>
        <div id="createMapNotice" class="map-notice"></div>

        <div class="route-pts-box">
          <div class="section-head-row" style="margin-top:0;margin-bottom:8px;">
            <span class="section-title" style="margin-bottom:0;">사용자 추가 경로 포인트 (스팟 사이 위치 지정 · 수정 · 순서변경 · 삭제)</span>
          </div>
          <div id="createRoutePointsList"></div>
        </div>
      </div>

      <div>
      <div class="section-head-row">
        <span class="section-title" style="margin-bottom:0;">초기 스팟 목록</span>
        <button id="createAddSpotBtn" class="emerald" type="button">+ 스팟 추가</button>
      </div>
      <div id="createSpotsList"></div>

      </div>

      </div>
    </div>
  </div>

  <!-- 탭 2: 코스 수정/삭제 -->
  <div id="courseManageView" class="hidden">
    <div class="card">
      <div class="manage-course-picker">
        <div class="manage-course-picker-field">
          <label for="manageCourseSearchInput">코스 선택</label>
          <select id="manageCourseSelect"><option value="">코스를 불러오는 중...</option></select>
        </div>
        <div class="manage-course-picker-actions">
          <button id="saveEditedCourseBtn" class="emerald" type="button">수정/저장</button>
          <button id="deleteCourseDbBtn" class="danger" type="button">코스 DB 삭제</button>
        </div>
      </div>

      <div id="manageEditorFields" class="hidden" style="margin-top:10px;">
        <div class="manage-split">
        <section class="manage-map-frame" aria-label="코스 지도">
        <!-- 탭 2 지도 & 경로 추가 포인트 -->
        <div class="map-panel">
          <div class="map-top-bar">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:0.9rem;">🗺️ 실제 도보 경로 지도 & 경로 포인트 수정</strong>
              <span id="manageMapEngineBadge" class="badge naver">지도 엔진 확인 중</span>
              <span id="manageWalkStatsBadge" class="badge">도보 경로 계산 대기</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <select id="manageMapEngineOverride" style="width:auto;padding:6px 10px;font-size:0.82rem;">
                <option value="auto">자동 (국내: 네이버 / 해외: Leaflet)</option>
                <option value="naver">강제: 네이버 지도 (국내)</option>
                <option value="leaflet">강제: Leaflet (해외/OSM)</option>
              </select>
              <button id="manageAddRoutePtBtn" class="emerald" type="button">+ 경로 포인트 추가</button>
              <button id="manageFitMapBtn" class="secondary" type="button">전체 경로 맞추기</button>
            </div>
          </div>
          <div id="manageMapCanvas" class="map-canvas"></div>
          <div id="manageMapNotice" class="map-notice"></div>
          <div id="managePointNavBar" class="point-nav-bar" aria-label="포인트 이동"></div>
        </div>
        </section>

        <section class="manage-settings-frame manage-right-frame" aria-label="코스 기본정보와 스팟 정보">
        <div class="manage-right-top">
        <div class="manage-course-summary">
          <div class="manage-course-visuals">
            <div>
              <div id="editCoverRatioPreviews"></div>
              <img id="manageCourseCoverSummary" class="manage-course-cover" alt="코스 대표 이미지" style="display:none;" />
              <div class="cover-photo-actions">
                <button id="editSearchCoverBtn" class="emerald" type="button">검색</button>
                <button id="editUploadCoverBtn" class="secondary" type="button">업로드</button>
                <button id="editEditCoverBtn" class="secondary" type="button">편집</button>
              </div>
              <input id="editCoverFileInput" type="file" accept="image/*" style="display:none;" />
            </div>
          </div>
          <div class="manage-course-summary-text">
            <div class="manage-course-fields">
              <div class="field-wide">
                <label for="editCourseSubtitleInput">부제</label>
                <input id="editCourseSubtitleInput" type="text" />
              </div>
              <div>
                <label for="editCourseRegionInput" title="국내→네이버 지도 / 해외→Leaflet 자동 전환">지역</label>
                <input id="editCourseRegionInput" type="text" />
              </div>
              <div>
                <label for="editCourseRegionCategoryInput">지역 구분</label>
                <select id="editCourseRegionCategoryInput"><option value="서울·경기">서울·경기</option><option value="경상" selected>경상</option><option value="전라">전라</option><option value="충청">충청</option><option value="강원·제주">강원·제주</option><option value="해외">해외</option><option value="기타">기타</option></select>
              </div>
              <div class="field-wide">
                <label>테마</label>
                <div class="theme-check-group" role="group" aria-label="테마"><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="사찰·신앙" />사찰·신앙</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="역사·유적" />역사·유적</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="항구·바다" />항구·바다</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="마을·골목" />마을·골목</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="자연·산책" />자연·산책</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="근대·도시" />근대·도시</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="시장·먹거리" />시장·먹거리</label><label class="theme-check"><input type="checkbox" name="editCourseTheme" value="야경·전망" />야경·전망</label></div>
              </div>
              <div class="field-wide manage-course-meta-row">
                <div>
                  <label for="editCourseDifficultyInput">강도</label>
                  <select id="editCourseDifficultyInput"><option value="가벼운 산책">가벼운 산책</option><option value="보통 답사" selected>보통 답사</option><option value="심화 코스">심화 코스</option></select>
                </div>
                <div>
                  <label for="editCourseWalkMinInput">소요시간 (분)</label>
                  <input id="editCourseWalkMinInput" type="number" min="5" max="600" />
                </div>
                <div>
                  <label for="editCourseStampColorInput">스탬프 색상</label>
                  <input id="editCourseStampColorInput" type="color" value="#2563EB" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id="editCourseCoverPickerWrap" class="photo-picker-wrap hidden"></div>
        </div>
        <div class="manage-right-bottom">
          <div id="manageRoutePointsBox" class="route-pts-box hidden">
            <div class="section-head-row" style="margin-top:0;margin-bottom:8px;">
              <span id="manageRoutePointsTitle" class="section-title" style="margin-bottom:0;">경로 포인트 설정</span>
            </div>
            <div id="manageRoutePointsList"></div>
          </div>

        <div id="manageSpotsList"></div>
        </div>
        </section>
        </div>

      </div>
    </div>
  </div>

  <!-- 탭: 코스 현황판 -->
  <div id="courseStatusView" class="hidden">
    <div class="card">
      <div class="section-head-row" style="margin-top:0;">
        
        <span id="statusNote" class="meta" style="display:none;"></span>
      </div>
      <div class="status-controls">
        <button id="statusRefreshBtn" class="emerald" type="button">조회</button>
        <button id="statusTranslateAllBtn" class="secondary" style="display:none;" type="button" title="모든 코스의 DB 한국어 코스 정보(코스명·주소·스팟명·소개 등 표시 문구)만 영·일·중·프로 번역해 DB에 저장합니다. 해설 시나리오 본문은 제외됩니다">전 코스 번역생성</button>
        <label class="meta" style="display:none;align-items:center;gap:6px;cursor:pointer;">
          <input id="statusTranslateSkipExisting" type="checkbox" checked style="width:16px;height:16px;margin:0;cursor:pointer;">
          이미 번역된 언어 건너뛰기
        </label>
      </div>
      <div id="statusTableWrap" class="status-table-wrap">
        <div class="status-empty">코스를 불러오는 중...</div>
      </div>
      <div id="statusDetail"></div>
      <div class="voice-note">페르소나·언어별 숫자는 시나리오 수/TTS 수예요(인트로 포함). 코스명을 누르면 세부 스팟별 현황이 팝업으로 표시돼요. 팝업에서 스팟명을 누르면 그 스팟의 세부현황이 팝업으로 표시돼요.</div>
    </div>
  </div>

  <!-- 탭: 시나리오 생성 / TTS 생성 (공통 선택 공유, 섹션만 전환) -->
  <div id="ttsStudioView" class="hidden">
    <div id="ttsUsageCard" class="card hidden">
      <div class="tts-usage-head">
        <span class="section-title">TTS 사용량 · 한도 종합</span>
        <span id="ttsUsageMonthBadge" class="badge">확인 중...</span>
        <div id="ttsUsageSummary" class="tts-usage-summary">불러오는 중...</div>
        <button id="ttsUsageRefreshBtn" class="secondary" type="button">사용량 새로고침</button>
      </div>
      <div id="ttsUsageBar" class="tts-usage-bar-line"></div>
      <details class="voice-detail-wrap">
        <summary>모델별 사용량 · 한도 상세</summary>
        <div id="ttsUsageGrid" class="tts-usage-grid"></div>
        <div id="ttsUsageNote" class="voice-note"></div>
      </details>
    </div>
    <div class="card">
      <div class="section-title" id="commonSectionTitle">1) 시나리오 조회</div>
      <div class="compact-settings">
        <div class="setting-line">
          <span class="setting-label">코스</span>
          <select id="courseSelect" class="grow"><option value="">코스를 불러오는 중...</option></select>
          <span class="setting-label scenario-only">페르소나</span>
          <div class="toggle-group scenario-only" data-toggle-for="personaSelect" role="group" aria-label="조회 페르소나 구분">
            <button type="button" data-value="story" class="active">이야기</button>
            <button type="button" data-value="kids">KIDS</button>
            <button type="button" data-value="architecture">심층</button>
            <button type="button" data-value="travelogue">답사기</button>
          </div>
          <span class="setting-label tts-only hidden">언어</span>
          <div class="toggle-group tts-only hidden" data-toggle-for="ttsLangSelect" role="group" aria-label="조회 언어 구분">
            <button type="button" data-value="ko" class="active">한국어</button>
            <button type="button" data-value="en">영어</button>
            <button type="button" data-value="ja">일본어</button>
            <button type="button" data-value="zh">중국어</button>
            <button type="button" data-value="fr">프랑스어</button>
          </div>
          <select id="ttsLangSelect" class="hidden" aria-hidden="true" tabindex="-1">
            <option value="ko" selected>한국어</option>
            <option value="en">영어</option>
            <option value="ja">일본어</option>
            <option value="zh">중국어</option>
            <option value="fr">프랑스어</option>
          </select>
          <select id="personaSelect" class="hidden" aria-hidden="true" tabindex="-1">
            <option value="story">story (스토리텔링)</option>
            <option value="kids">kids (KIDS)</option>
            <option value="architecture">architecture (건축/해설)</option>
            <option value="travelogue">travelogue (기행문)</option>
          </select>
          <button id="scenarioQueryBtn" class="secondary scenario-only" type="button">조회</button>
          <button id="scenarioSettingsOpenBtn" class="secondary scenario-only" type="button" title="생성 모델·길이·톤·추가 지시사항을 설정합니다">설정</button>
          <button id="scenarioBulkGenerateBtn" class="emerald scenario-only" type="button" title="선정한 항목을 생성합니다. 코스정보는 코스정보만 번역하고, 한글 시나리오는 생성, 외국어 시나리오는 한국어 원문 번역으로 DB에 자동 저장합니다">⚡ 일괄생성</button>
          <span id="scenarioDirtyBadge" class="badge scenario-only">DB 동기화됨</span>
          <button id="ttsQueryBtn" class="secondary tts-only hidden" type="button">조회</button>
          <button id="ttsSettingsOpenBtn" class="secondary tts-only hidden" type="button" title="언어·모델명·성별·보이스·속도를 설정합니다">설정</button>
          <button id="ttsBulkGenerateBtn" class="emerald tts-only hidden" type="button" title="선정한 페르소나 항목을 조회 언어로 설정 보이스로 생성하고 DB에 자동 저장합니다">⚡ 일괄생성</button>
        </div>
      </div>

      <div class="section-head-row" style="margin-top:14px;">
        <span class="section-title" id="spotsSectionTitle" style="margin-bottom:0;">조회 결과</span>
        <span id="charSummary" class="badge">총 0자</span>
      </div>
      <div id="spotsContainer">코스를 불러오는 중...</div>

    </div>

    <!-- 시나리오 생성 설정은 [설정] 팝업으로만 입력한다. 생성은 [일괄생성] 버튼이 맡는다. -->
    <div id="scenarioGeneratePopup" class="voice-popup-overlay hidden">
     <div class="voice-popup-panel scenario-popup-panel" role="dialog" aria-modal="true" aria-label="시나리오 생성 설정">
      <div class="voice-popup-head">
        <span class="section-title">시나리오 생성 설정</span>
        <button id="scenarioPopupCloseBtn" class="voice-popup-close" type="button" title="닫기" aria-label="시나리오 생성 설정 팝업 닫기">✕</button>
      </div>
      <div id="scenarioPopupSummary" class="badge" style="margin-top:10px;">선정 없음</div>
      <div id="scenarioPopupWarning" class="scenario-popup-warning hidden"></div>
      <div class="scenario-popup-form">
        <div class="full">
          <label for="scenarioModelSelect">시나리오 생성 모델</label>
          <select id="scenarioModelSelect" aria-label="시나리오 생성 모델">
            <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (무료 · 고쿼터)</option>
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (무료)</option>
            <option value="gemini-3.6-flash">gemini-3.6-flash (무료 · 고품질)</option>
          </select>
        </div>
        <div>
          <label for="scenarioLengthSelect">길이</label>
          <select id="scenarioLengthSelect" aria-label="해설 길이">
            <option value="short">짧게 (200~300자)</option>
            <option value="medium" selected>보통 (400~600자)</option>
            <option value="long">길게 (700~1,000자)</option>
          </select>
        </div>
        <div>
          <label for="scenarioToneSelect">톤 · 분위기</label>
          <select id="scenarioToneSelect" aria-label="말투 / 톤">
            <option value="calm" selected>차분한 도슨트 톤</option>
            <option value="warm">따뜻한 이야기꾼 톤</option>
            <option value="friendly">친근한 대화 톤</option>
            <option value="documentary">담백한 다큐 톤</option>
            <option value="poetic">서정적 톤</option>
          </select>
        </div>
        <div class="full">
          <label for="scenarioExtraPromptInput">추가 지시사항</label>
          <textarea id="scenarioExtraPromptInput" rows="3" placeholder="추가 지시사항 (선택) — 예: 아이 눈높이 비유를 넣고, 마지막은 다음 장소로 자연스럽게 이어 주세요" aria-label="추가 지시사항"></textarea>
        </div>
      </div>
      <div class="voice-note">시나리오는 한국어로만 생성합니다. [설정완료]하면 모델명·길이·분위기가 붉은색으로 표시되고, [일괄생성]하면 한글 버전만 생성되어 파란색, 다음 조회부터는 검정색으로 표시됩니다. 외국어 시나리오와 코스정보는 선정한 뒤 [일괄생성]으로 번역합니다. 코스정보는 코스정보만 번역됩니다. 코스정보 △는 핵심 번역은 DB에 있으나 일부 항목이 비어 있는 상태로, 칸에 마우스를 올리면 비어 있는 항목이 보이고 선정해 [일괄생성]하면 빈 항목이 채워집니다.</div>
      <div class="voice-popup-foot">
        <span class="spacer"></span>
        <button id="scenarioPopupCancelBtn" class="secondary" type="button">닫기</button>
        <button id="scenarioSettingsDoneBtn" class="emerald" type="button">설정완료</button>
      </div>
     </div>
    </div>

    <!-- 보이스 모델설정은 인라인 카드 없이 팝업으로만 연다 (보이스 설정 버튼) -->
    <div id="voiceField" class="voice-popup-overlay hidden">
     <div class="voice-popup-panel voice-model-panel" role="dialog" aria-modal="true" aria-label="보이스 모델설정">
      <div class="voice-popup-head">
        <span class="section-title">보이스 모델설정</span>
        <button id="voicePopupCloseBtn" class="voice-popup-close" type="button" title="닫기" aria-label="보이스 모델설정 팝업 닫기">✕</button>
      </div>
      <div class="compact-settings">
        <div class="setting-line">
          <span class="setting-label">언어</span>
          <div class="toggle-group" data-toggle-for="ttsLangSelect" role="group" aria-label="언어 구분">
              <button type="button" id="voiceLangAllBtn" title="모든 언어의 보이스를 함께 봅니다">전체</button>
              <button type="button" data-value="ko" class="active">한국어</button>
              <button type="button" data-value="en">영어</button>
              <button type="button" data-value="ja">일본어</button>
              <button type="button" data-value="zh">중국어</button>
              <button type="button" data-value="fr">프랑스어</button>
            </div>
          <span class="setting-label">모델명</span>
          <select id="voiceModelFilter" class="model-select" aria-label="보이스 모델 구분">
            <!-- 모델명은 품질 순서 번호와 함께 보여준다. Gemini TTS는 맨 마지막 번호 (기본 선택은 Neural2 유지) -->
            <option value="Studio">1. Studio 프리미어 (프리미엄)</option>
            <option value="Premier">2. Premier 프리미어 (프리미엄)</option>
            <option value="Chirp 3: HD">3. Chirp 3: HD (최신 생성형)</option>
            <option value="Neural2" selected>4. Neural2 (고품질 신경망)</option>
            <option value="Polyglot">5. Polyglot (다국어)</option>
            <option value="WaveNet">6. WaveNet (자연형)</option>
            <option value="Standard">7. Standard 스탠다드 (기본형)</option>
            <option value="기타">8. 기타</option>
            <option value="Gemini TTS">9. Gemini TTS (생성형 고급 · 일일 한도)</option>
          </select>
          <span class="setting-label">성별</span>
          <div class="toggle-group" data-toggle-for="voiceGenderFilter" role="group" aria-label="성별 구분">
            <button type="button" data-value="all" class="active">전체</button>
            <button type="button" data-value="여성">여성</button>
            <button type="button" data-value="남성">남성</button>
          </div>
          <select id="voiceGenderFilter" class="hidden" aria-hidden="true" tabindex="-1">
            <option value="all" selected>여성 + 남성</option>
            <option value="여성">여성만</option>
            <option value="남성">남성만</option>
          </select>
          <span class="setting-label">속도</span>
          <input id="rateInput" class="rate-input" type="number" step="0.05" min="0.7" max="1.3" value="1.0" aria-label="말하기 속도" />
        </div>
        <div class="setting-line" style="margin-top:8px;">
          <span class="setting-label">보이스</span>
          <select id="voiceSelect" class="hidden" aria-hidden="true" tabindex="-1"><option value="ko-KR-Neural2-B">ko-KR-Neural2-B</option></select>
          <button id="previewVoiceBtn" class="secondary" type="button">▶ 미리듣기</button>
          <div id="voicePlayerBox" class="player-inline"><div class="voice-player-status">미리듣기를 누르면 이곳에서 재생됩니다.</div></div>
        </div>
        <div id="voiceDetailBox" class="voice-select-wrap">보이스를 불러오는 중...</div>
      </div>
      <div id="rateField" class="hidden"></div>
      <div id="voicePopupWarning" class="scenario-popup-warning hidden"></div>
      <div class="voice-note">언어별로 보이스를 설정해 두면 [일괄생성] 때 선정한 항목의 언어·페르소나에 맞춰 생성하고 DB에 자동 저장합니다. [설정완료]하면 설정 내용이 △를 대체해 붉은색으로 표시되고, 생성 완료 후에는 파란색, 다음 조회부터는 검정색으로 표시됩니다. 설정하지 않은 언어는 페르소나 기본 보이스(한국어 Neural2, 외국어 Gemini TTS)를 씁니다.</div>
      <div class="voice-popup-foot">
        <span id="voicePopupSummary" class="badge">선정 없음</span>
        <span class="spacer"></span>
        <button id="voicePopupCancelBtn" class="secondary" type="button">닫기</button>
        <button id="voicePopupDoneBtn" class="emerald" type="button">설정완료</button>
      </div>
     </div>
    </div>
  </div>

  <!-- 탭: 관리자 공지 푸시 (알림 동의한 구독자에게만 발송) -->
  <div id="pushBroadcastView" class="hidden">
    <div class="card">
      <div class="section-title">공지 푸시 보내기</div>
      <p class="meta">알림을 켠 회원(푸시 구독자)에게만 갑니다. 끈 사람은 자동으로 빠집니다. 너무 자주 보내면 알림을 꺼 버리니 월 몇 번으로 절제하세요.</p>
      <p class="meta" id="pushSubscriberInfo">구독자 수를 불러오는 중...</p>
      <label for="pushTitleInput">제목 (최대 80자)</label>
      <input id="pushTitleInput" type="text" maxlength="80" placeholder="예: 부산 새 코스 4개가 열렸어요" />
      <label for="pushBodyInput">내용 (최대 300자)</label>
      <textarea id="pushBodyInput" rows="3" maxlength="300" placeholder="예: 해운대·송정·기장·흰여울 코스를 새로 만들었어요."></textarea>
      <label for="pushUrlSelect">눌렀을 때 열 화면</label>
      <select id="pushUrlSelect">
        <option value="/">홈</option>
        <option value="/explore">코스검색</option>
        <option value="/exhibition">기획전</option>
        <option value="custom">직접 입력 (앱 내부 경로)</option>
      </select>
      <input id="pushUrlCustomInput" type="text" class="hidden" placeholder="예: /explore?overseas=일본·교토" style="margin-top:8px;" />
      <div class="toolbar" style="margin-top:14px;">
        <button id="pushSendBtn" class="emerald" type="button">공지 푸시 보내기</button>
        <button id="pushRefreshBtn" class="secondary" type="button">구독자·기록 새로고침</button>
      </div>
      <p class="meta" id="pushResultInfo"></p>
    </div>
    <div class="card">
      <div class="section-title">최근 발송 기록</div>
      <div id="pushHistoryList"><p class="meta">불러오는 중...</p></div>
    </div>
  </div>

  <!-- 탭: 실행 로그 (다른 화면에는 표시하지 않는다) -->
  <div id="executionLogView" class="hidden">
    <div class="card">
      <div class="section-title">실행 로그</div>
      <div id="log">초기화 중...</div>
    </div>
  </div>

  <script>
    // app.js 로딩이 실패해도 탭 전환만은 동작하도록 하는 최소 폴백.
    // app.js가 정상 로드되면 그쪽 핸들러가 지도·데이터 갱신까지 이어서 처리한다.
    (function () {
      var tabs = [
        ['tabCreateBtn', 'courseCreateView'],
        ['tabManageBtn', 'courseManageView'],
        ['tabScenarioBtn', 'ttsStudioView'],
        ['tabTtsBtn', 'ttsStudioView'],
        ['tabStatusBtn', 'courseStatusView'],
        ['tabPushBtn', 'pushBroadcastView'],
        ['tabLogBtn', 'executionLogView'],
      ];
      tabs.forEach(function (pair) {
        var btn = document.getElementById(pair[0]);
        if (!btn) return;
        btn.addEventListener('click', function () {
          tabs.forEach(function (p) {
            var b = document.getElementById(p[0]);
            var v = document.getElementById(p[1]);
            if (b) b.classList.toggle('active', p[0] === pair[0]);
            if (v) v.classList.toggle('hidden', p[1] !== pair[1]);
          });
        });
      });
      window.addEventListener('error', function (e) {
        var log = document.getElementById('log');
        if (log && log.textContent.indexOf('초기화 중') === 0) {
          log.textContent = '! 화면 스크립트 오류: ' + e.message;
        }
      });
    })();
  </script>
  <script src="app.js"></script>
</body>
</html>`;

const CLIENT_JS = `
let allVoices = [];
// 전 코스 목록은 경량 데이터(light)다. 번역 본문은 존재 표시만 들어 있어
// 현황판 판정에는 그대로 쓰지만, 편집·저장에는 코스 상세 조회가 필요하다.
let coursesData = [];
let loadCoursesSeq = 0;
const courseDetailLoading = new Map();

async function ensureCourseDetail(courseId) {
  const found = coursesData.find((b) => b.course.id === courseId);
  if (!found) return null;
  if (!found.light) return found;
  if (courseDetailLoading.has(courseId)) return courseDetailLoading.get(courseId);
  const task = (async () => {
    try {
      const res = await fetch('api/courses/detail?courseId=' + encodeURIComponent(courseId),
        { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '코스 상세 조회 실패 (' + res.status + ')');
      const idx = coursesData.findIndex((b) => b.course.id === courseId);
      if (idx >= 0) coursesData[idx] = data;
      return data;
    } catch (e) {
      appendLog('! 코스 상세 조회 오류: ' + e.message);
      return null;
    } finally {
      courseDetailLoading.delete(courseId);
    }
  })();
  courseDetailLoading.set(courseId, task);
  return task;
}
let activeCourseBundle = null;
let editingBundle = null;
let scenarioDirty = false;
let studioMode = 'scenario';
let scenarioGenerating = false;
// 조회 결과 코스정보 영·일·중·프 칸 선정 상태 (코스·언어 단위).
let courseInfoTranslationSelectedCourseId = '';
let courseInfoTranslationSelectedLanguages = new Set();
let courseInfoTranslating = false;
// 실행 로그는 별도 탭에만 보여서, 코스정보 번역 진행·결과는 조회 결과
// 선정 바에도 그대로 표시한다.
let courseInfoStatusMessage = '';
// 조회 결과 값 칸에서 클릭해 선정한 생성 대상 (스팟·페르소나·언어 조합).
const oxSelections = { scenario: new Set(), tts: new Set() };
const oxSelectionCourseIds = { scenario: '', tts: '' };
// 설정완료(붉은색) → 생성 완료(파란색) → 다음 조회(검정색, DB 값) 표시 상태.
// key(스팟|페르소나|언어) -> { state: 'configured'|'completed', values: [3개 표시값] }
const pendingCellStates = { scenario: new Map(), tts: new Map() };
let scenarioSettingsApplied = false;
// 코스명을 누르면 세부 스팟별 현황 팝업을 연다.
let selectedStatusCourseId = null;
let selectedStatusPoint = null;

let createClickAddMode = false;
// 코스관리 네비게이션 바에서 선택한 포인트(스팟 또는 경로 포인트).
// 오른쪽 프레임에는 이 포인트만 표시한다.
let manageSelectedPoint = { kind: 'spot', spotIdx: 0, routeIdx: -1 };
let manageSelectedNavIndex = 0;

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

function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ex = px - ax;
    const ey = py - ay;
    return ex * ex + ey * ey;
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

function suggestInsertAfterSpotOrder(spots, lat, lng) {
  const validSpots = (Array.isArray(spots) ? spots : []).filter(
    (s) => Number.isFinite(Number(s?.lat)) && Number.isFinite(Number(s?.lng))
  );
  if (validSpots.length <= 1) return validSpots.length;

  let bestAfterOrder = validSpots.length - 1;
  let minDist = Infinity;

  for (let i = 0; i < validSpots.length - 1; i += 1) {
    const a = validSpots[i];
    const b = validSpots[i + 1];
    const d = pointToSegmentDistSq(
      Number(lng),
      Number(lat),
      Number(a.lng),
      Number(a.lat),
      Number(b.lng),
      Number(b.lat)
    );
    if (d < minDist) {
      minDist = d;
      bestAfterOrder = i + 1;
    }
  }

  const first = validSpots[0];
  const distToFirst =
    Math.pow(Number(lng) - Number(first.lng), 2) + Math.pow(Number(lat) - Number(first.lat), 2);
  if (distToFirst < minDist * 0.45) {
    return 0;
  }
  return bestAfterOrder;
}

function makeRoutePoint(index, lat, lng, spots = [], label = '', note = '', insertAfterSpotOrder = null) {
  const maxOrder = Array.isArray(spots) ? spots.length : 0;
  const afterOrder =
    insertAfterSpotOrder !== null && insertAfterSpotOrder !== undefined && Number.isFinite(Number(insertAfterSpotOrder))
      ? Math.max(0, Math.min(maxOrder, Math.floor(Number(insertAfterSpotOrder))))
      : suggestInsertAfterSpotOrder(spots, lat, lng);

  return {
    id: 'rp-' + Date.now().toString(36) + '-' + (index + 1),
    label: label || ('경로 포인트 ' + (index + 1)),
    note: note || '',
    lat: Number(Number(lat).toFixed(6)),
    lng: Number(Number(lng).toFixed(6)),
    insertAfterSpotOrder: afterOrder,
  };
}

function buildOrderedWaypoints(spots, routePoints) {
  const safeSpots = Array.isArray(spots) ? spots : [];
  const safeRps = Array.isArray(routePoints) ? routePoints : [];
  const maxSpotOrder = safeSpots.length;

  const buckets = new Map();
  for (let i = 0; i <= maxSpotOrder; i += 1) {
    buckets.set(i, []);
  }

  safeRps.forEach((rp, idx) => {
    const rawOrder = rp.insertAfterSpotOrder;
    const targetOrder =
      rawOrder !== undefined && rawOrder !== null && Number.isFinite(Number(rawOrder))
        ? Math.max(0, Math.min(maxSpotOrder, Math.floor(Number(rawOrder))))
        : maxSpotOrder;
    rp.insertAfterSpotOrder = targetOrder;
    buckets.get(targetOrder).push({ rp, idx });
  });

  const ordered = [];

  for (const { rp, idx } of buckets.get(0)) {
    const lat = Number(rp.lat);
    const lng = Number(rp.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      ordered.push({
        kind: 'route',
        routeIdx: idx,
        title: 'P' + (idx + 1) + ' (' + (rp.label || ('경로 ' + (idx + 1))) + ')',
        lat,
        lng,
      });
    }
  }

  safeSpots.forEach((sp, sIdx) => {
    const lat = Number(sp.lat ?? sp.coords?.latitude);
    const lng = Number(sp.lng ?? sp.coords?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      ordered.push({
        kind: 'spot',
        spotIdx: sIdx,
        title: '스팟#' + (sIdx + 1) + ' ' + (sp.name || ('지점 ' + (sIdx + 1))),
        lat,
        lng,
      });
    }
    const afterList = buckets.get(sIdx + 1) || [];
    for (const { rp, idx } of afterList) {
      const rLat = Number(rp.lat);
      const rLng = Number(rp.lng);
      if (Number.isFinite(rLat) && Number.isFinite(rLng)) {
        ordered.push({
          kind: 'route',
          routeIdx: idx,
          title: 'P' + (idx + 1) + ' (' + (rp.label || ('경로 ' + (idx + 1))) + ')',
          lat: rLat,
          lng: rLng,
        });
      }
    }
  });

  return ordered;
}


const STUDIO_COURSE_THEMES = ['사찰·신앙', '역사·유적', '항구·바다', '마을·골목', '자연·산책', '근대·도시', '시장·먹거리', '야경·전망'];
const STUDIO_LEGACY_THEME_MAP = {
  '산사·불교': '사찰·신앙', '고궁·왕실': '역사·유적', '서원·유교': '역사·유적', '성곽·마을': '마을·골목',
  '사찰·문화유산': '사찰·신앙', '사찰·숲길·문화유산': '사찰·신앙', '역사·문화유산': '역사·유적',
  '역사·문화유산 도보': '역사·유적', '역사·성곽·강변 산책': '역사·유적', '읍성·온천': '역사·유적',
  '바다·마을': '항구·바다', '바다·노을·마을': '항구·바다', '역사·항구·벽화마을': '마을·골목',
  '역사·마을·바다': '마을·골목', '근대·항구': '근대·도시', '마을·시장': '시장·먹거리',
  '운하·야경·해변': '야경·전망', '도보 문화유산': '역사·유적',
};
const STUDIO_THEME_KEYWORDS = [
  ['사찰·신앙', ['사찰', '산사', '불교', '신앙', '암자', '성당', '교회']],
  ['야경·전망', ['야경', '노을', '전망', '일몰', '일출']],
  ['시장·먹거리', ['시장', '먹거리', '맛집', '음식']],
  ['근대·도시', ['근대', '도시', '개항', '산업']],
  ['항구·바다', ['항구', '바다', '해변', '해안', '포구', '해수욕장']],
  ['마을·골목', ['마을', '골목', '벽화']],
  ['역사·유적', ['역사', '유적', '고궁', '왕실', '서원', '유교', '성곽', '읍성', '산성', '문화유산', '고분', '왕릉']],
  ['자연·산책', ['자연', '산책', '숲길', '계곡', '강변', '공원', '온천']],
];
function normalizeStudioSingleTheme(rawTheme, title) {
  const theme = String(rawTheme || '').trim();
  if (STUDIO_COURSE_THEMES.includes(theme)) return theme;
  if (STUDIO_LEGACY_THEME_MAP[theme]) return STUDIO_LEGACY_THEME_MAP[theme];
  const haystacks = [theme, String(title || '')];
  for (const haystack of haystacks) {
    if (!haystack) continue;
    let best = null;
    for (const pair of STUDIO_THEME_KEYWORDS) {
      for (const keyword of pair[1]) {
        const index = haystack.indexOf(keyword);
        if (index >= 0 && (!best || index < best.index)) best = { theme: pair[0], index: index };
      }
    }
    if (best) return best.theme;
  }
  return null;
}
// 테마 중복 지정: DB에는 쉼표 구분 문자열로 저장한다(예: '사찰·신앙,자연·산책').
function normalizeStudioThemes(rawTheme, title) {
  const parts = (Array.isArray(rawTheme) ? rawTheme : [rawTheme || ''])
    .flatMap((value) => String(value).split(/\\s*[,/|]\\s*|\\s+\\+\\s+/))
    .map((part) => part.trim())
    .filter(Boolean);
  const themes = [];
  for (const part of parts) {
    const normalized = normalizeStudioSingleTheme(part, parts.length === 1 ? title : '');
    if (normalized && !themes.includes(normalized)) themes.push(normalized);
  }
  if (themes.length) return themes;
  return [normalizeStudioSingleTheme('', title) || '역사·유적'];
}
function joinStudioThemes(rawTheme, title) {
  return normalizeStudioThemes(rawTheme, title).join(',');
}
// 테마 체크박스 그룹 읽기/쓰기. 하나도 안 고르면 대표 테마 하나를 기본으로 둔다.
function getCheckedThemes(name) {
  const checked = Array.from(document.querySelectorAll('input[name="' + name + '"]:checked'))
    .map((input) => input.value);
  return checked.length ? checked : ['역사·유적'];
}
function setCheckedThemes(name, rawTheme, title) {
  const themes = normalizeStudioThemes(rawTheme, title);
  document.querySelectorAll('input[name="' + name + '"]').forEach((input) => {
    input.checked = themes.includes(input.value);
  });
  return themes;
}

// 지역 구분·강도 표준값(앱 REGION_FILTERS·difficulty와 동일)과 옛 값 매핑.
// 서버 normalizeRegionCategoryValue/normalizeDifficultyValue와 같은 규칙이다.
const STUDIO_REGION_CATEGORIES = ['서울·경기', '경상', '전라', '충청', '강원·제주', '해외', '기타'];
const STUDIO_DIFFICULTIES = ['가벼운 산책', '보통 답사', '심화 코스'];
const STUDIO_REGION_CATEGORY_ALIASES = [
  ['해외', [
    '해외', '푸꾸옥', '베트남', '하노이', '호치민', '다낭', '나트랑', '호이안', '달랏',
    '일본', '도쿄', '교토', '오사카', '나라', '고베', '후쿠오카', '삿포로', '오키나와',
    '대만', '타이베이', '타이난', '중국', '베이징', '상하이', '시안', '태국', '방콕', '치앙마이',
    '프랑스', '파리', '이탈리아', '로마', '영국', '런던', '미국', '뉴욕',
    '스페인', '바르셀로나', '마드리드', '독일', '베를린',
    'phu quoc', 'phuquoc', 'vietnam', 'japan', 'tokyo', 'kyoto', 'osaka',
    'taiwan', 'taipei', 'china', 'beijing', 'shanghai', 'thailand', 'bangkok',
    'france', 'paris', 'italy', 'rome', 'london', 'new york', 'spain', 'barcelona', 'berlin',
  ]],
  ['경상', [
    '경상', '부산', '경주', '대구', '울산', '경북', '경남', '신라', '안동', '포항', '진주',
    '통영', '합천', '영주', '김해', '밀양', '창원', '거제', '남해', '하동', '사천', '양산',
    '경산', '구미', '영천', '상주', '문경', '예천', '봉화', '울진', '영덕', '청도', '고령',
    '성주', '함양', '산청', '거창', '의령', '창녕', '함안', '영도', '해운대', '동래',
    'busan', 'gyeongju', 'daegu', 'ulsan', 'gyeongsang',
  ]],
  ['서울·경기', [
    '서울', '경기', '인천', '수원', '강화', '파주', '남양주', '성남', '고양', '용인',
    '부천', '안양', '의정부', '하남', '광명', '김포', 'seoul', 'gyeonggi', 'incheon', 'suwon',
  ]],
  ['전라', [
    '전라', '호남', '광주', '전남', '전북', '순천', '전주', '해남', '담양', '보성', '승주',
    '익산', '여수', '목포', '군산', '남원', '구례', '화순', '나주', '정읍', '김제', '무안',
    '영광', '강진', '완도', '진도', '고흥', 'jeolla', 'gwangju', 'suncheon', 'jeonju',
  ]],
  ['충청', [
    '충청', '대전', '세종', '충남', '충북', '공주', '부여', '청주', '보은', '천안', '아산',
    '충주', '제천', '서산', '당진', 'daejeon', 'sejong', 'cheongju',
  ]],
  ['강원·제주', [
    '강원', '제주', '강릉', '속초', '춘천', '원주', '평창', '정선', '동해', '삼척', '양양',
    'gangwon', 'jeju', 'gangneung', 'sokcho',
  ]],
];
function normalizeStudioRegionCategory(rawCategory, rawRegion, title) {
  const category = String(rawCategory || '').trim();
  if (category !== '기타' && STUDIO_REGION_CATEGORIES.includes(category)) return category;
  const haystacks = [
    (category + ' ' + String(rawRegion || '')).toLowerCase(),
    String(title || '').toLowerCase(),
  ];
  for (const haystack of haystacks) {
    if (!haystack.trim()) continue;
    for (const pair of STUDIO_REGION_CATEGORY_ALIASES) {
      if (pair[1].some((alias) => haystack.includes(alias))) return pair[0];
    }
  }
  return '기타';
}
const STUDIO_DIFFICULTY_ALIASES = {
  '가벼운': '가벼운 산책', '쉬운 산책': '가벼운 산책', '쉬움': '가벼운 산책',
  'easy': '가벼운 산책', 'light': '가벼운 산책',
  '보통': '보통 답사', '보통답사': '보통 답사', '중간': '보통 답사',
  'normal': '보통 답사', 'medium': '보통 답사',
  '심화': '심화 코스', '긴 답사': '심화 코스', '긴답사': '심화 코스',
  '어려움': '심화 코스', '힘든 코스': '심화 코스', 'hard': '심화 코스', 'long': '심화 코스',
};
function normalizeStudioDifficulty(rawDifficulty) {
  const difficulty = String(rawDifficulty || '').trim();
  if (STUDIO_DIFFICULTIES.includes(difficulty)) return difficulty;
  if (STUDIO_DIFFICULTY_ALIASES[difficulty]) return STUDIO_DIFFICULTY_ALIASES[difficulty];
  if (difficulty.includes('심화') || difficulty.includes('긴')) return '심화 코스';
  if (difficulty.includes('가벼') || difficulty.includes('쉬')) return '가벼운 산책';
  return '보통 답사';
}
function inferStudioDifficulty(totalWalkMinutes) {
  const minutes = Number(totalWalkMinutes) || 0;
  if (minutes > 0 && minutes <= 110) return '가벼운 산책';
  if (minutes >= 180) return '심화 코스';
  return '보통 답사';
}
// 지역 텍스트를 직접 고치면 지역 구분 select도 추정값으로 맞춘다.
// select를 직접 고른 뒤에는 지역을 다시 고치지 않는 한 그 값이 저장된다.
function syncRegionCategorySelectFromRegionText(regionInput, categorySelect) {
  if (!regionInput || !categorySelect) return;
  const inferred = normalizeStudioRegionCategory('', regionInput.value, '');
  if (inferred !== '기타') categorySelect.value = inferred;
}

function createFreshCreateState() {
  return {
    id: '',
    title: '',
    subtitle: '',
    region: '부산 동래구',
    regionCategory: '경상',
    theme: '역사·유적',
    themes: ['역사·유적'],
    difficulty: '보통 답사',
    totalWalkMinutes: 60,
    trailheadLat: 35.2112,
    trailheadLng: 129.0834,
    coverImageUrl: DEFAULT_COURSE_COVER,
    stamp: { imageUrl: DEFAULT_COURSE_COVER },
    coverCandidates: [],
    routePoints: [],
    spots: [makeEmptySpot('spot-1', 0, 35.2112, 129.0834)],
  };
}

let createState = createFreshCreateState();

const logEl = document.getElementById('log');
const tabCreateBtn = document.getElementById('tabCreateBtn');
const tabManageBtn = document.getElementById('tabManageBtn');
const tabStatusBtn = document.getElementById('tabStatusBtn');
const tabLogBtn = document.getElementById('tabLogBtn');
const tabPushBtn = document.getElementById('tabPushBtn');
const tabScenarioBtn = document.getElementById('tabScenarioBtn');
const tabTtsBtn = document.getElementById('tabTtsBtn');
const courseCreateView = document.getElementById('courseCreateView');
const courseManageView = document.getElementById('courseManageView');
const courseStatusView = document.getElementById('courseStatusView');
const executionLogView = document.getElementById('executionLogView');
const pushBroadcastView = document.getElementById('pushBroadcastView');
const ttsStudioView = document.getElementById('ttsStudioView');
const statusTableWrap = document.getElementById('statusTableWrap');
const statusDetail = document.getElementById('statusDetail');
const statusNote = document.getElementById('statusNote');
const statusRefreshBtn = document.getElementById('statusRefreshBtn');

// 탭 1 DOM
const conceptInput = document.getElementById('conceptInput');
const conceptSpotCountInput = document.getElementById('conceptSpotCountInput');
const conceptTransportSelect = document.getElementById('conceptTransportSelect');
const conceptModelSelect = document.getElementById('conceptModelSelect');
const generateConceptOutlineBtn = document.getElementById('generateConceptOutlineBtn');
const createTitleInput = document.getElementById('createTitleInput');
const createIdInput = document.getElementById('createIdInput');
const createSubtitleInput = document.getElementById('createSubtitleInput');
const createRegionInput = document.getElementById('createRegionInput');
const createRegionCategoryInput = document.getElementById('createRegionCategoryInput');
const createDifficultyInput = document.getElementById('createDifficultyInput');
const createWalkMinutesInput = document.getElementById('createWalkMinutesInput');
const createCoverFileInput = document.getElementById('createCoverFileInput');
const createSearchCoverBtn = document.getElementById('createSearchCoverBtn');
const createEditCoverBtn = document.getElementById('createEditCoverBtn');
const createUploadCoverBtn = document.getElementById('createUploadCoverBtn');
const createCoverPreview = document.getElementById('createCoverPreview');
const createCoverPickerWrap = document.getElementById('createCoverPickerWrap');
const createStampPreview = document.getElementById('createStampPreview');
const createUseCoverAsStampBtn = document.getElementById('createUseCoverAsStampBtn');
const createMapEngineBadge = document.getElementById('createMapEngineBadge');
const createWalkStatsBadge = document.getElementById('createWalkStatsBadge');
const createMapEngineOverride = document.getElementById('createMapEngineOverride');
const createClickAddModeBtn = document.getElementById('createClickAddModeBtn');
const createAddRoutePtBtn = document.getElementById('createAddRoutePtBtn');
const createFitMapBtn = document.getElementById('createFitMapBtn');
const createMapCanvas = document.getElementById('createMapCanvas');
const createMapNotice = document.getElementById('createMapNotice');
const createRoutePointsList = document.getElementById('createRoutePointsList');
const createSpotsList = document.getElementById('createSpotsList');

// 탭 2 DOM
const manageCourseSelect = document.getElementById('manageCourseSelect');
const manageEditorFields = document.getElementById('manageEditorFields');
const editCourseSubtitleInput = document.getElementById('editCourseSubtitleInput');
const editCourseRegionInput = document.getElementById('editCourseRegionInput');
const editCourseRegionCategoryInput = document.getElementById('editCourseRegionCategoryInput');
const editCourseDifficultyInput = document.getElementById('editCourseDifficultyInput');
const editCourseWalkMinInput = document.getElementById('editCourseWalkMinInput');
const editCourseStampColorInput = document.getElementById('editCourseStampColorInput');
const editSearchCoverBtn = document.getElementById('editSearchCoverBtn');
const editEditCoverBtn = document.getElementById('editEditCoverBtn');
const editUploadCoverBtn = document.getElementById('editUploadCoverBtn');
const editCoverFileInput = document.getElementById('editCoverFileInput');
const manageCourseCoverSummary = document.getElementById('manageCourseCoverSummary');
const editCourseCoverPickerWrap = document.getElementById('editCourseCoverPickerWrap');
const manageMapEngineBadge = document.getElementById('manageMapEngineBadge');
const manageWalkStatsBadge = document.getElementById('manageWalkStatsBadge');
const manageMapEngineOverride = document.getElementById('manageMapEngineOverride');
const manageAddRoutePtBtn = document.getElementById('manageAddRoutePtBtn');
const manageFitMapBtn = document.getElementById('manageFitMapBtn');
const manageMapCanvas = document.getElementById('manageMapCanvas');
const manageMapNotice = document.getElementById('manageMapNotice');
const managePointNavBar = document.getElementById('managePointNavBar');
const manageRoutePointsBox = document.getElementById('manageRoutePointsBox');
const manageRoutePointsTitle = document.getElementById('manageRoutePointsTitle');
const manageRoutePointsList = document.getElementById('manageRoutePointsList');
const manageSpotsList = document.getElementById('manageSpotsList');

// 탭 3 DOM
const courseSelect = document.getElementById('courseSelect');
const personaSelect = document.getElementById('personaSelect');
const voiceSelect = document.getElementById('voiceSelect');
const voiceGenderFilter = document.getElementById('voiceGenderFilter');
const voiceModelFilter = document.getElementById('voiceModelFilter');
const ttsLangSelect = document.getElementById('ttsLangSelect');
function currentTtsLanguage() { return ttsLangSelect ? ttsLangSelect.value : 'ko'; }

// 번역 언어 표시명 (코스정보·전 코스 번역생성 로그용)
const TRANSLATE_LANG_LABELS = { en: '영어', ja: '일본어', zh: '중국어', fr: '프랑스어' };
function translateLanguagesLabel(langs) {
  return langs.map((code) => TRANSLATE_LANG_LABELS[code] || code).join('·');
}
// 번역 결과 로그: 저장된 언어와 실패한 언어를 나눠 표시한다.
function appendTranslationResultLog(result, requestedLangs, retryHint) {
  const saved = result?.savedLanguages || result?.languages || [];
  const failed = result?.failedLanguages || [];
  if (saved.length) {
    appendLog('[' + translateLanguagesLabel(saved) + ' 번역 완료] 지정한 언어 번역이 DB에 저장됐습니다.');
  }
  failed.forEach((item) => {
    appendLog('! ' + translateLanguagesLabel([item.code]) + ' 번역 '
      + (item.partial ? '일부 실패' : '생성 실패') + ': ' + item.error + ' — ' + retryHint);
  });
  if (!saved.length && !failed.length) {
    appendLog('! ' + translateLanguagesLabel(requestedLangs) + ' 번역 생성 실패: '
      + (result?.translationError || '알 수 없는 오류') + ' — ' + retryHint);
  }
}
const voiceDetailBox = document.getElementById('voiceDetailBox');
const previewVoiceBtn = document.getElementById('previewVoiceBtn');
const voicePlayerBox = document.getElementById('voicePlayerBox');
const rateInput = document.getElementById('rateInput');

// 토글 그룹(페르소나·언어·성별) ↔ 숨은 select 동기화
function syncToggleGroups() {
  document.querySelectorAll('[data-toggle-for]').forEach((group) => {
    const target = document.getElementById(group.getAttribute('data-toggle-for'));
    if (!target) return;
    // 보이스 언어 [전체]가 켜진 동안에는 언어 버튼을 다시 켜지 않는다.
    const allBtn = group.querySelector('#voiceLangAllBtn.active');
    group.querySelectorAll('button[data-value]').forEach((btn) => {
      btn.classList.toggle('active', !allBtn && btn.getAttribute('data-value') === target.value);
    });
  });
}
document.querySelectorAll('[data-toggle-for]').forEach((group) => {
  const target = document.getElementById(group.getAttribute('data-toggle-for'));
  if (!target) return;
  group.querySelectorAll('button[data-value]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const value = btn.getAttribute('data-value');
      // 보이스 언어 [전체] 상태에서 현재 언어를 다시 누르면 전체를 끄고
      // 그 언어 목록으로 돌아간다 (같은 값이라 change가 안 뜨는 경우 포함).
      const allBtn = group.querySelector('#voiceLangAllBtn.active');
      if (allBtn) {
        allBtn.classList.remove('active');
        if (target.value === value) {
          syncToggleGroups();
          loadVoicesForLanguage(value, voiceSelect.value);
          return;
        }
      } else if (target.value === value) return;
      target.value = value;
      syncToggleGroups();
      target.dispatchEvent(new Event('change', { bubbles: true }));
    });
  });
});
syncToggleGroups();
// 코드에서 select 값을 직접 바꾸는 경우(일괄생성·필터 자동 해제 등)에도 토글 표시를 맞춘다.
setInterval(syncToggleGroups, 500);

// 코스 선택 검색·자동완성 (코스관리 / 시나리오·TTS 공용 코스 선택 모두).
// 기존 select는 값 보관용으로 숨기고 입력창+목록으로 대체한다. 입력하면
// 일부 일치하는 코스명만 나열되고, 클릭(또는 방향키+Enter)하면 기존 change
// 흐름 그대로 선택된다. 선택하지 않고 벗어나면 원래 코스명으로 되돌아간다.
const courseComboboxSyncers = [];
function enhanceCourseSelect(select, searchInputId) {
  if (!select || select.dataset.comboboxReady) return;
  select.dataset.comboboxReady = '1';
  const wrap = document.createElement('div');
  wrap.className = 'course-combobox';
  select.parentNode.insertBefore(wrap, select);
  wrap.appendChild(select);
  select.classList.add('hidden');
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;
  const input = document.createElement('input');
  input.type = 'text';
  input.id = searchInputId;
  input.className = 'course-combobox-input';
  input.placeholder = '코스명 입력해 검색';
  input.autocomplete = 'off';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', searchInputId + 'List');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'course-combobox-toggle';
  toggle.textContent = '▾';
  toggle.tabIndex = -1;
  toggle.setAttribute('aria-label', '코스 목록 열기');
  const list = document.createElement('ul');
  list.id = searchInputId + 'List';
  list.className = 'course-combobox-list hidden';
  list.setAttribute('role', 'listbox');
  wrap.append(input, toggle, list);

  let editing = false;
  let activeIndex = -1;
  let visibleItems = [];
  const normalizeText = (value) => String(value || '').toLowerCase().replace(/\\s+/g, '');
  const courseOptions = () => Array.from(select.options)
    .filter((option) => option.value)
    .map((option) => ({ value: option.value, label: option.textContent.trim() }));
  const selectedLabel = () => {
    const option = select.options[select.selectedIndex];
    return option ? option.textContent.trim() : '';
  };
  const syncFromSelect = () => { if (!editing) input.value = selectedLabel(); };
  const closeList = (revert) => {
    list.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    activeIndex = -1;
    if (revert !== false) {
      editing = false;
      input.value = selectedLabel();
    }
  };
  const chooseItem = (item) => {
    if (!item) return;
    const changed = select.value !== item.value;
    select.value = item.value;
    editing = false;
    closeList(false);
    input.value = item.label;
    if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const setActiveIndex = (index) => {
    if (!visibleItems.length) return;
    activeIndex = (index + visibleItems.length) % visibleItems.length;
    Array.from(list.children).forEach((child, childIndex) => {
      child.classList.toggle('active', childIndex === activeIndex);
      if (childIndex === activeIndex) child.scrollIntoView({ block: 'nearest' });
    });
  };
  const renderList = (query) => {
    const normalizedQuery = normalizeText(query);
    visibleItems = courseOptions().filter(
      (item) => !normalizedQuery || normalizeText(item.label).includes(normalizedQuery));
    list.innerHTML = '';
    if (!visibleItems.length) {
      const empty = document.createElement('li');
      empty.className = 'course-combobox-item empty';
      empty.textContent = courseOptions().length ? '일치하는 코스 없음' : '등록된 코스 없음';
      list.appendChild(empty);
      activeIndex = -1;
    } else {
      const rawQuery = String(query || '').trim().toLowerCase();
      visibleItems.forEach((item) => {
        const li = document.createElement('li');
        li.className = 'course-combobox-item' + (item.value === select.value ? ' selected' : '');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', item.value === select.value ? 'true' : 'false');
        const matchIndex = rawQuery ? item.label.toLowerCase().indexOf(rawQuery) : -1;
        if (matchIndex >= 0) {
          li.appendChild(document.createTextNode(item.label.slice(0, matchIndex)));
          const mark = document.createElement('mark');
          mark.textContent = item.label.slice(matchIndex, matchIndex + rawQuery.length);
          li.appendChild(mark);
          li.appendChild(document.createTextNode(item.label.slice(matchIndex + rawQuery.length)));
        } else {
          li.textContent = item.label;
        }
        li.addEventListener('mousedown', (event) => {
          event.preventDefault();
          chooseItem(item);
        });
        list.appendChild(li);
      });
      const selectedIndex = visibleItems.findIndex((item) => item.value === select.value);
      setActiveIndex(normalizedQuery || selectedIndex < 0 ? 0 : selectedIndex);
    }
    list.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
  };

  input.addEventListener('focus', () => {
    editing = true;
    input.select();
    renderList('');
  });
  input.addEventListener('click', () => {
    if (list.classList.contains('hidden')) {
      editing = true;
      renderList(input.value === selectedLabel() ? '' : input.value);
    }
  });
  input.addEventListener('input', () => {
    editing = true;
    renderList(input.value);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (list.classList.contains('hidden')) {
        editing = true;
        renderList(input.value === selectedLabel() ? '' : input.value);
      } else {
        setActiveIndex(activeIndex + (event.key === 'ArrowDown' ? 1 : -1));
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      chooseItem(visibleItems[activeIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      closeList(true);
    }
  });
  input.addEventListener('blur', () => {
    setTimeout(() => { if (!wrap.contains(document.activeElement)) closeList(true); }, 0);
  });
  toggle.addEventListener('mousedown', (event) => event.preventDefault());
  toggle.addEventListener('click', () => {
    if (list.classList.contains('hidden')) {
      input.focus();
      editing = true;
      renderList('');
    } else {
      closeList(true);
    }
  });
  document.addEventListener('click', (event) => {
    if (!wrap.contains(event.target) && !list.classList.contains('hidden')) closeList(true);
  });
  // 코스 목록이 다시 채워지면(조회·삭제·저장 후) 표시를 맞춘다.
  new MutationObserver(() => {
    if (list.classList.contains('hidden')) syncFromSelect();
    else renderList(input.value === selectedLabel() ? '' : input.value);
  }).observe(select, { childList: true });
  courseComboboxSyncers.push(syncFromSelect);
  syncFromSelect();
}
enhanceCourseSelect(manageCourseSelect, 'manageCourseSearchInput');
enhanceCourseSelect(courseSelect, 'courseSearchInput');
// 코드에서 select 값을 직접 바꾸는 경우(탭 이동으로 코스 지정 등)에도 표시를 맞춘다.
setInterval(() => courseComboboxSyncers.forEach((sync) => sync()), 500);
const scenarioModelSelect = document.getElementById('scenarioModelSelect');
const scenarioLengthSelect = document.getElementById('scenarioLengthSelect');
const scenarioToneSelect = document.getElementById('scenarioToneSelect');
const scenarioExtraPromptInput = document.getElementById('scenarioExtraPromptInput');
const scenarioDirtyBadge = document.getElementById('scenarioDirtyBadge');
const spotsContainer = document.getElementById('spotsContainer');
const charSummary = document.getElementById('charSummary');

function appendLog(msg) {
  logEl.textContent += '\\n' + msg;
  logEl.scrollTop = logEl.scrollHeight;
}

// 완료 시 버튼에 완료 문구를 잠시 표시했다가 원래 문구로 되돌린다.
function flashButtonDone(btn, doneText, restoreText) {
  if (!btn) return;
  clearTimeout(btn._doneTimer);
  btn.textContent = doneText;
  btn.disabled = true;
  btn._doneTimer = setTimeout(() => {
    btn.textContent = restoreText;
    btn.disabled = false;
  }, 2000);
}

window.addEventListener('error', (e) => {
  appendLog('! 화면 스크립트 오류: ' + e.message);
});

// 브라우저 기본 confirm() 대체 자체 확인 모달.
// 기본 confirm은 자동화 환경에서 자동 취소돼 삭제·번역이 실행되지 않으므로 쓰지 않는다.
// 확인 버튼을 누르면 true, 취소·배경 클릭·Esc면 false를 돌려준다.
let confirmModalQueue = Promise.resolve();
function showConfirmModal(message, options) {
  const opts = options || {};
  const run = () => new Promise((resolve) => {
    const previouslyFocused = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'confirm-modal-overlay';
    const panel = document.createElement('div');
    panel.className = 'confirm-modal-panel';
    panel.setAttribute('role', 'alertdialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', opts.title || '확인');
    const title = document.createElement('h3');
    title.className = 'confirm-modal-title';
    title.textContent = opts.title || '확인';
    const body = document.createElement('p');
    body.className = 'confirm-modal-message';
    body.textContent = String(message || '');
    const foot = document.createElement('div');
    foot.className = 'confirm-modal-foot';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'secondary';
    cancelBtn.textContent = opts.cancelLabel || '취소';
    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    if (opts.danger) confirmBtn.className = 'danger';
    confirmBtn.textContent = opts.confirmLabel || '확인';
    foot.append(cancelBtn, confirmBtn);
    panel.append(title, body, foot);
    overlay.appendChild(panel);
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeydown, true);
      overlay.remove();
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus();
      resolve(value);
    };
    const onKeydown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      } else if (e.key === 'Tab') {
        // 포커스를 취소·확인 버튼 안에 가둔다.
        const buttons = [cancelBtn, confirmBtn];
        const index = buttons.indexOf(document.activeElement);
        e.preventDefault();
        const next = e.shiftKey
          ? buttons[(index <= 0 ? buttons.length : index) - 1]
          : buttons[(index + 1) % buttons.length];
        next.focus();
      }
    };
    cancelBtn.addEventListener('click', () => finish(false));
    confirmBtn.addEventListener('click', () => finish(true));
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) finish(false);
    });
    document.addEventListener('keydown', onKeydown, true);
    document.body.appendChild(overlay);
    // 위험한 작업은 취소를, 그 외에는 확인을 기본 포커스로 둔다.
    (opts.danger ? cancelBtn : confirmBtn).focus();
  });
  // 모달이 겹치지 않게 순서대로 보여준다.
  const result = confirmModalQueue.then(run, run);
  confirmModalQueue = result.then(() => undefined, () => undefined);
  return result;
}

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
  imgEl.referrerPolicy = 'no-referrer';
  // 오류가 나거나 1px짜리 빈 이미지가 로드되면 기본 사진으로 바꾼다.
  // (빈 이미지는 onerror 없이 "성공"으로 로드돼 빈칸으로 보였다.)
  let fallbackTried = false;
  const useFallback = () => {
    const fallback = String(fallbackUrl || '').trim();
    if (!fallbackTried && fallback && fallback !== trimmed) {
      fallbackTried = true;
      imgEl.title = '이미지를 불러오지 못해 기본 사진으로 표시 중입니다: ' + trimmed;
      imgEl.src = fallback;
    }
  };
  imgEl.onerror = useFallback;
  imgEl.onload = () => {
    if (imgEl.naturalWidth <= 2 || imgEl.naturalHeight <= 2) useFallback();
  };
  imgEl.src = trimmed;
  imgEl.classList.remove('hidden');
}

// 브라우저에서 실제로 열리는지(빈 이미지 포함) 미리 확인한다.
// 서버 검증을 통과해도 핫링크 정책 등으로 브라우저에서만 막히는 원본이 있다.
function probeBrowserImage(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(false); return; }
    const probe = new Image();
    let settled = false;
    const finish = (ok) => { if (!settled) { settled = true; resolve(ok); } };
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => finish(probe.naturalWidth > 10 && probe.naturalHeight > 10);
    probe.onerror = () => finish(false);
    setTimeout(() => finish(false), 6000);
    probe.src = url;
  });
}

// ================= 국내(네이버) / 해외(Leaflet) 지도 엔진 판별 및 실제 도보 경로 =================
const OVERSEAS_KEYWORDS = [
  'japan', 'tokyo', 'kyoto', 'osaka', 'fukuoka', 'sapporo',
  'usa', 'united states', 'new york', 'los angeles', 'san francisco', 'hawaii', 'guam',
  'uk', 'london', 'france', 'paris', 'italy', 'rome', 'spain', 'madrid', 'barcelona',
  'germany', 'berlin', 'munich', 'switzerland', 'zurich', 'austria', 'vienna',
  'china', 'beijing', 'shanghai', 'taiwan', 'taipei', 'hong kong', 'macau',
  'vietnam', 'danang', 'hanoi', 'ho chi minh', 'thailand', 'bangkok', 'chiang mai',
  'singapore', 'malaysia', 'kuala lumpur', 'indonesia', 'bali', 'philippines', 'cebu',
  'australia', 'sydney', 'melbourne', 'canada', 'vancouver', 'toronto',
  '일본', '도쿄', '교토', '오사카', '후쿠오카', '삿포로',
  '미국', '뉴욕', '로스앤젤레스', '샌프란시스코', '하와이', '괌',
  '영국', '런던', '프랑스', '파리', '이탈리아', '로마', '스페인', '마드리드', '바르셀로나',
  '독일', '베를린', '뮌헨', '스위스', '취리히', '오스트리아', '빈',
  '중국', '베이징', '상하이', '대만', '타이베이', '홍콩', '마카오',
  '베트남', '다낭', '하노이', '호치민', '태국', '방콕', '치앙마이',
  '싱가포르', '말레이시아', '쿠알라룸푸르', '인도네시아', '발리', '필리핀', '세부',
  '호주', '시드니', '멜버른', '캐나다', '밴쿠버', '토론토', '유럽', '해외',
];

function isDomesticCoord(lat, lng) {
  const nLat = Number(lat);
  const nLng = Number(lng);
  if (!Number.isFinite(nLat) || !Number.isFinite(nLng)) return true;
  return nLat >= 32.8 && nLat <= 39.2 && nLng >= 124.0 && nLng <= 132.5;
}

function resolveMapEngine(overrideValue, regionText, lat, lng) {
  if (overrideValue === 'naver' || overrideValue === 'leaflet') return overrideValue;
  const reg = String(regionText || '').toLowerCase();
  if (OVERSEAS_KEYWORDS.some((kw) => reg.includes(kw))) return 'leaflet';
  if (!isDomesticCoord(lat, lng)) return 'leaflet';
  return 'naver';
}

let naverSdkPromise = null;
function ensureNaverMapsSdk() {
  if (window.naver && window.naver.maps) return Promise.resolve(true);
  const clientId = String(window.__NAVER_MAP_CLIENT_ID__ || '').trim();
  if (!clientId) return Promise.resolve(false);
  if (naverSdkPromise) return naverSdkPromise;

  naverSdkPromise = new Promise((resolve) => {
    const existing = document.getElementById('naver-maps-v3-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.naver && window.naver.maps)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.id = 'naver-maps-v3-script';
    script.async = true;
    script.src = 'https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=' + encodeURIComponent(clientId);
    script.onload = () => resolve(Boolean(window.naver && window.naver.maps));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return naverSdkPromise;
}

const clientWalkRouteCache = new Map();
async function getPedestrianPolylineCoords(orderedWaypoints) {
  if (!Array.isArray(orderedWaypoints) || orderedWaypoints.length < 2) {
    return {
      coords: (orderedWaypoints || []).map((w) => ({ lat: w.lat, lng: w.lng })),
      distanceMeters: 0,
      durationSeconds: 0,
      engine: 'none',
    };
  }
  const cacheKey = orderedWaypoints.map((w) => w.lat.toFixed(6) + ',' + w.lng.toFixed(6)).join(';');
  if (clientWalkRouteCache.has(cacheKey)) {
    return clientWalkRouteCache.get(cacheKey);
  }
  try {
    const data = await postJson('api/route/walking', {
      waypoints: orderedWaypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    });
    if (Array.isArray(data.coords) && data.coords.length >= 2) {
      clientWalkRouteCache.set(cacheKey, data);
      return data;
    }
  } catch {
    // 폴백 처리
  }
  return {
    coords: orderedWaypoints.map((w) => ({ lat: w.lat, lng: w.lng })),
    distanceMeters: 0,
    durationSeconds: 0,
    engine: 'direct-fallback',
  };
}

// 지도 인스턴스 관리 (create / manage)
const mapControllers = {
  create: { leafletMap: null, layerGroup: null, naverMap: null, naverOverlays: [], naverClickListener: null, renderSeq: 0 },
  manage: { leafletMap: null, layerGroup: null, naverMap: null, naverOverlays: [], naverClickListener: null, renderSeq: 0 },
};

function clearMapInstance(key) {
  const ctrl = mapControllers[key];
  if (!ctrl) return;
  if (ctrl.leafletMap) {
    ctrl.leafletMap.remove();
    ctrl.leafletMap = null;
    ctrl.layerGroup = null;
  }
  if (ctrl.naverMap) {
    if (ctrl.naverClickListener && window.naver?.maps?.Event) {
      window.naver.maps.Event.removeListener(ctrl.naverClickListener);
      ctrl.naverClickListener = null;
    }
    ctrl.naverOverlays.forEach((ov) => {
      if (ov && typeof ov.setMap === 'function') ov.setMap(null);
    });
    ctrl.naverOverlays = [];
    ctrl.naverMap = null;
  }
}

async function renderInteractiveCourseMap({
  key,
  canvasEl,
  badgeEl,
  statsBadgeEl,
  noticeEl,
  focusWaypoint = null,
  overrideValue,
  regionText,
  spots,
  routePoints,
  isAddMode,
  onAddRoutePointAt,
  onMoveSpotAt,
  onMoveRoutePointAt,
  fitTrigger = false,
}) {
  if (!canvasEl) return;
  const ctrl = mapControllers[key];
  ctrl.renderSeq += 1;
  const currentSeq = ctrl.renderSeq;

  const orderedWaypoints = buildOrderedWaypoints(spots, routePoints);

  const firstLat = Number(orderedWaypoints[0]?.lat ?? spots[0]?.lat ?? 35.2112);
  const firstLng = Number(orderedWaypoints[0]?.lng ?? spots[0]?.lng ?? 129.0834);

  let engine = resolveMapEngine(overrideValue, regionText, firstLat, firstLng);
  let noticeMsg = '';

  if (engine === 'naver') {
    const ok = await ensureNaverMapsSdk();
    if (currentSeq !== ctrl.renderSeq) return;
    if (!ok) {
      engine = 'leaflet';
      noticeMsg = '네이버 지도 Client ID(EXPO_PUBLIC_NAVER_MAP_CLIENT_ID)가 미설정되었거나 SDK 로드에 실패해 Leaflet(OSM)으로 표시 중입니다.';
    } else {
      noticeMsg = '국내 지도: 네이버 지도(Naver Maps v3) 활성 · 실제 도보 도로·보행로 경로 탐색 적용됨';
    }
  } else {
    noticeMsg = '해외 지도: Leaflet (OpenStreetMap) 활성 · 실제 도보 도로·보행로 경로 탐색 적용됨';
  }

  if (badgeEl) {
    badgeEl.className = 'badge ' + (engine === 'naver' ? 'naver' : 'leaflet');
    badgeEl.textContent = engine === 'naver' ? '네이버 지도 (국내)' : 'Leaflet 지도 (해외)';
  }
  if (noticeEl) {
    noticeEl.textContent =
      noticeMsg + (isAddMode ? ' | 📍 지도 클릭 추가 모드 ON: 원하는 위치를 클릭하면 가장 가까운 스팟 구간 사이에 자동 삽입됩니다.' : '');
  }
  if (statsBadgeEl) {
    statsBadgeEl.textContent = orderedWaypoints.length >= 2 ? '도보 경로 탐색 중...' : '경유지 2개 이상 필요';
  }

  const walkResult = await getPedestrianPolylineCoords(orderedWaypoints);
  if (currentSeq !== ctrl.renderSeq) return;

  if (statsBadgeEl) {
    if (orderedWaypoints.length < 2) {
      statsBadgeEl.textContent = '경유지 2개 이상 필요';
    } else if (walkResult.engine === 'direct-fallback') {
      statsBadgeEl.textContent = '보행로 서버 지연 (직선 임시 표시)';
    } else {
      const distText =
        walkResult.distanceMeters >= 1000
          ? (walkResult.distanceMeters / 1000).toFixed(2) + ' km'
          : walkResult.distanceMeters + ' m';
      const minText = Math.max(1, Math.round((walkResult.durationSeconds || 0) / 60)) + '분';
      statsBadgeEl.textContent = '실제 도보 경로: ' + distText + ' (약 ' + minText + ')';
    }
  }

  const walkCoords = walkResult.coords || [];
  const centerLat = orderedWaypoints[0]?.lat ?? firstLat;
  const centerLng = orderedWaypoints[0]?.lng ?? firstLng;

  if (engine === 'naver' && window.naver && window.naver.maps) {
    if (ctrl.leafletMap) {
      ctrl.leafletMap.remove();
      ctrl.leafletMap = null;
      ctrl.layerGroup = null;
    }

    const nMaps = window.naver.maps;
    if (!ctrl.naverMap) {
      ctrl.naverMap = new nMaps.Map(canvasEl, {
        center: new nMaps.LatLng(centerLat, centerLng),
        zoom: 15,
      });
    }
    const nMap = ctrl.naverMap;

    if (ctrl.naverClickListener) {
      nMaps.Event.removeListener(ctrl.naverClickListener);
      ctrl.naverClickListener = null;
    }
    ctrl.naverClickListener = nMaps.Event.addListener(nMap, 'click', (e) => {
      if (!isAddMode || !e?.coord) return;
      onAddRoutePointAt(Number(e.coord.lat().toFixed(6)), Number(e.coord.lng().toFixed(6)));
    });

    ctrl.naverOverlays.forEach((ov) => {
      if (ov && typeof ov.setMap === 'function') ov.setMap(null);
    });
    ctrl.naverOverlays = [];

    const allBoundsPts = [];

    (spots || []).forEach((sp, idx) => {
      const lat = Number(sp.lat);
      const lng = Number(sp.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const ll = new nMaps.LatLng(lat, lng);
      allBoundsPts.push(ll);

      const marker = new nMaps.Marker({
        position: ll,
        map: nMap,
        draggable: true,
        title: (idx + 1) + '. ' + (sp.name || ('스팟 ' + (idx + 1))),
        icon: {
          content:
            '<div style="background:' + (focusWaypoint && focusWaypoint.kind === 'spot' && focusWaypoint.spotIdx === idx ? '#9e472a' : '#1d4ed8') + ';color:#fff;border:2px solid #fff;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.35);white-space:nowrap;">' +
            (idx + 1) +
            '</div>',
          anchor: new nMaps.Point(14, 14),
        },
      });
      nMaps.Event.addListener(marker, 'dragend', () => {
        const pos = marker.getPosition();
        onMoveSpotAt(idx, Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6)));
      });
      ctrl.naverOverlays.push(marker);
    });

    (routePoints || []).forEach((rp, idx) => {
      const lat = Number(rp.lat);
      const lng = Number(rp.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const ll = new nMaps.LatLng(lat, lng);
      allBoundsPts.push(ll);

      const marker = new nMaps.Marker({
        position: ll,
        map: nMap,
        draggable: true,
        title: '경로 P' + (idx + 1) + ': ' + (rp.label || ''),
        icon: {
          content:
            '<div style="background:' + (focusWaypoint && focusWaypoint.kind === 'route' && focusWaypoint.routeIdx === idx ? '#9e472a' : '#059669') + ';color:#fff;border:2px solid #fff;border-radius:999px;padding:2px 7px;font-size:11px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.3);white-space:nowrap;">P' +
            (idx + 1) +
            '</div>',
          anchor: new nMaps.Point(13, 12),
        },
      });
      nMaps.Event.addListener(marker, 'dragend', () => {
        const pos = marker.getPosition();
        onMoveRoutePointAt(idx, Number(pos.lat().toFixed(6)), Number(pos.lng().toFixed(6)));
      });
      ctrl.naverOverlays.push(marker);
    });

    const polyLatLngs = walkCoords.map((c) => {
      const ll = new nMaps.LatLng(c.lat, c.lng);
      allBoundsPts.push(ll);
      return ll;
    });

    if (polyLatLngs.length >= 2) {
      const polyline = new nMaps.Polyline({
        path: polyLatLngs,
        strokeColor: '#2563eb',
        strokeWeight: 5,
        strokeOpacity: 0.88,
        map: nMap,
      });
      ctrl.naverOverlays.push(polyline);
    }

    // 스팟을 이동(선택·드래그)해도 지도는 고정하고 스팟만 움직인다.
    // 지도 중심·범위는 처음 불러올 때와 '전체 경로 맞추기'에서만 맞춘다.
    if (fitTrigger && allBoundsPts.length > 0) {
      const bounds = new nMaps.LatLngBounds();
      allBoundsPts.forEach((ll) => bounds.extend(ll));
      nMap.fitBounds(bounds);
    }
    return;
  }

  // Leaflet 경로
  if (ctrl.naverMap) {
    clearMapInstance(key);
  }
  if (!window.L) return;

  if (!ctrl.leafletMap) {
    const lMap = window.L.map(canvasEl).setView([centerLat, centerLng], 15);
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(lMap);
    const layerGroup = window.L.layerGroup().addTo(lMap);

    lMap.on('click', (e) => {
      if (!lMap._isAddMode) return;
      if (typeof lMap._onAddRoutePointAt === 'function') {
        lMap._onAddRoutePointAt(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    });

    ctrl.leafletMap = lMap;
    ctrl.layerGroup = layerGroup;
  }

  const lMap = ctrl.leafletMap;
  const layerGroup = ctrl.layerGroup;
  lMap._isAddMode = Boolean(isAddMode);
  lMap._onAddRoutePointAt = onAddRoutePointAt;
  layerGroup.clearLayers();

  const boundsPairs = [];

  (spots || []).forEach((sp, idx) => {
    const lat = Number(sp.lat);
    const lng = Number(sp.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    boundsPairs.push([lat, lng]);

    const spotIcon = window.L.divIcon({
      className: '',
      html:
        '<div style="background:' + (focusWaypoint && focusWaypoint.kind === 'spot' && focusWaypoint.spotIdx === idx ? '#9e472a' : '#1d4ed8') + ';color:#fff;border:2px solid #fff;border-radius:999px;padding:3px 9px;font-size:12px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,.35);white-space:nowrap;">' +
        (idx + 1) +
        '</div>',
      iconSize: [28, 26],
      iconAnchor: [14, 13],
    });

    const marker = window.L.marker([lat, lng], { icon: spotIcon, draggable: true })
      .bindPopup('<strong>스팟 #' + (idx + 1) + '</strong><br/>' + (sp.name || '이름 없음'))
      .addTo(layerGroup);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onMoveSpotAt(idx, Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });
  });

  (routePoints || []).forEach((rp, idx) => {
    const lat = Number(rp.lat);
    const lng = Number(rp.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    boundsPairs.push([lat, lng]);

    const rpIcon = window.L.divIcon({
      className: '',
      html:
        '<div style="background:' + (focusWaypoint && focusWaypoint.kind === 'route' && focusWaypoint.routeIdx === idx ? '#9e472a' : '#059669') + ';color:#fff;border:2px solid #fff;border-radius:999px;padding:2px 7px;font-size:11px;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.3);white-space:nowrap;">P' +
        (idx + 1) +
        '</div>',
      iconSize: [28, 22],
      iconAnchor: [14, 11],
    });

    const marker = window.L.marker([lat, lng], { icon: rpIcon, draggable: true })
      .bindPopup('<strong>경로 P' + (idx + 1) + '</strong><br/>' + (rp.label || ''))
      .addTo(layerGroup);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onMoveRoutePointAt(idx, Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });
  });

  const walkPairs = walkCoords.map((c) => {
    boundsPairs.push([c.lat, c.lng]);
    return [c.lat, c.lng];
  });

  if (walkPairs.length >= 2) {
    window.L.polyline(walkPairs, { color: '#2563eb', weight: 5, opacity: 0.88 }).addTo(layerGroup);
  }

  setTimeout(() => {
    lMap.invalidateSize();
    // 스팟을 이동(선택·드래그)해도 지도는 고정하고 스팟만 움직인다.
    if (fitTrigger && boundsPairs.length > 0) {
      lMap.fitBounds(window.L.latLngBounds(boundsPairs), { padding: [24, 24] });
    }
  }, 60);
}

// ================= 사용자 경로 추가 포인트 리스트 렌더러 (스팟 사이 순서 지정 포함) =================
function buildInsertPositionOptions(selectEl, spots, currentValue) {
  selectEl.innerHTML = '';
  const safeSpots = Array.isArray(spots) ? spots : [];

  const optStart = document.createElement('option');
  optStart.value = '0';
  optStart.textContent = safeSpots[0]
    ? '출발 전 (스팟 #1 ' + (safeSpots[0].name || '지점 1') + ' 앞)'
    : '출발 전 (맨 앞)';
  selectEl.appendChild(optStart);

  safeSpots.forEach((sp, sIdx) => {
    const nextSp = safeSpots[sIdx + 1];
    const opt = document.createElement('option');
    opt.value = String(sIdx + 1);
    const curName = '#' + (sIdx + 1) + ' ' + (sp.name || ('스팟 ' + (sIdx + 1)));
    if (nextSp) {
      const nextName = '#' + (sIdx + 2) + ' ' + (nextSp.name || ('스팟 ' + (sIdx + 2)));
      opt.textContent = curName + ' → ' + nextName + ' 사이';
    } else {
      opt.textContent = curName + ' 뒤 (마지막)';
    }
    selectEl.appendChild(opt);
  });

  const clamped = Math.max(0, Math.min(safeSpots.length, Number(currentValue ?? safeSpots.length)));
  selectEl.value = String(clamped);
}

function renderRoutePointsEditor(listEl, routePointsArray, spotsArray, onChangeCallback, onlyIdx = -1) {
  if (!listEl) return;
  listEl.innerHTML = '';

  if (!Array.isArray(routePointsArray) || routePointsArray.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'meta';
    empty.textContent = '추가된 경로 포인트가 없습니다. [+ 경로 포인트 추가] 또는 지도 클릭 모드로 포인트를 추가하세요.';
    listEl.appendChild(empty);
    return;
  }

  routePointsArray.forEach((rp, idx) => {
    if (onlyIdx >= 0 && idx !== onlyIdx) return;
    const row = document.createElement('div');
    row.className = 'route-pt-row';

    const tag = document.createElement('strong');
    tag.textContent = 'P' + (idx + 1);

    const posSelect = document.createElement('select');
    posSelect.title = '스팟 사이 삽입 순서 선택';
    buildInsertPositionOptions(posSelect, spotsArray, rp.insertAfterSpotOrder);
    rp.insertAfterSpotOrder = Number(posSelect.value);
    posSelect.addEventListener('change', (e) => {
      rp.insertAfterSpotOrder = Number(e.target.value);
      onChangeCallback(false);
    });

    const labelInp = document.createElement('input');
    labelInp.type = 'text';
    labelInp.placeholder = '포인트명 (예: 성곽 꺾임목)';
    labelInp.value = rp.label || '';
    labelInp.addEventListener('input', (e) => {
      rp.label = e.target.value;
      onChangeCallback(false);
    });

    const noteInp = document.createElement('input');
    noteInp.type = 'text';
    noteInp.placeholder = '경로 메모 (선택)';
    noteInp.value = rp.note || '';
    noteInp.addEventListener('input', (e) => {
      rp.note = e.target.value;
    });

    const latInp = document.createElement('input');
    latInp.type = 'number';
    latInp.step = '0.000001';
    latInp.value = String(rp.lat ?? '');
    latInp.addEventListener('change', (e) => {
      const v = Number(e.target.value);
      if (Number.isFinite(v)) {
        rp.lat = Number(v.toFixed(6));
        onChangeCallback(false);
      }
    });

    const lngInp = document.createElement('input');
    lngInp.type = 'number';
    lngInp.step = '0.000001';
    lngInp.value = String(rp.lng ?? '');
    lngInp.addEventListener('change', (e) => {
      const v = Number(e.target.value);
      if (Number.isFinite(v)) {
        rp.lng = Number(v.toFixed(6));
        onChangeCallback(false);
      }
    });

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:4px;flex-wrap:wrap;';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'secondary';
    upBtn.style.cssText = 'padding:6px 8px;font-size:0.78rem;';
    upBtn.textContent = '↑';
    upBtn.disabled = idx === 0;
    upBtn.addEventListener('click', () => {
      const tmp = routePointsArray[idx - 1];
      routePointsArray[idx - 1] = routePointsArray[idx];
      routePointsArray[idx] = tmp;
      onChangeCallback(true);
    });

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'secondary';
    downBtn.style.cssText = 'padding:6px 8px;font-size:0.78rem;';
    downBtn.textContent = '↓';
    downBtn.disabled = idx === routePointsArray.length - 1;
    downBtn.addEventListener('click', () => {
      const tmp = routePointsArray[idx + 1];
      routePointsArray[idx + 1] = routePointsArray[idx];
      routePointsArray[idx] = tmp;
      onChangeCallback(true);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'danger';
    delBtn.style.cssText = 'padding:6px 8px;font-size:0.78rem;';
    delBtn.textContent = '삭제';
    delBtn.addEventListener('click', () => {
      routePointsArray.splice(idx, 1);
      onChangeCallback(true);
    });

    actions.append(upBtn, downBtn, delBtn);
    row.append(tag, posSelect, labelInp, noteInp, latInp, lngInp, actions);
    listEl.appendChild(row);
  });
}

// 추가 검색: 이미 보여준 사진을 제외하고 다음 10장을 후보 뒤에 이어 붙인다.
async function fetchMorePhotoCandidates(body, candidates, shownUrls) {
  const found = await postJson('api/photo/search', { ...body, excludeUrls: shownUrls || [] });
  const fresh = (found.candidates || []).filter(
    (c) => c && c.url && !candidates.some((x) => x.url === c.url)
  );
  candidates.push(...fresh);
  const shown = [...new Set([
    ...(shownUrls || []),
    ...fresh.flatMap((c) => [c.url, c.thumbUrl]).filter(Boolean),
  ])];
  return { added: fresh.length, exhausted: Boolean(found.exhausted) || fresh.length === 0, shown, found };
}

// 썸네일 검색 후보는 인라인으로 펼치지 않고 팝업창으로 보여준다.
// 검색 버튼을 눌렀을 때(options.open)만 열고, 화면 재렌더링 때는
// 다시 보기 버튼만 남겨 팝업이 저절로 뜨지 않게 한다.
let photoPickerOverlay = null;
let photoPickerPanel = null;
let photoPickerOwner = null;

function ensurePhotoPickerPopup() {
  if (photoPickerOverlay) return;
  photoPickerOverlay = document.createElement('div');
  photoPickerOverlay.className = 'photo-picker-overlay hidden';
  photoPickerPanel = document.createElement('div');
  photoPickerPanel.className = 'photo-picker-panel';
  photoPickerPanel.setAttribute('role', 'dialog');
  photoPickerPanel.setAttribute('aria-modal', 'true');
  photoPickerPanel.setAttribute('aria-label', '썸네일 검색 사진 선택');
  photoPickerOverlay.appendChild(photoPickerPanel);
  photoPickerOverlay.addEventListener('click', (event) => {
    if (event.target === photoPickerOverlay) closePhotoPickerPopup();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && photoPickerOwner) closePhotoPickerPopup();
  });
  document.body.appendChild(photoPickerOverlay);
}

function closePhotoPickerPopup() {
  if (!photoPickerOverlay) return;
  photoPickerOverlay.classList.add('hidden');
  photoPickerPanel.innerHTML = '';
  photoPickerOwner = null;
}

function renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl, meta, onLoadMore, options) {
  if (!Array.isArray(candidates) || candidates.length === 0) {
    containerEl.classList.add('hidden');
    containerEl.innerHTML = '';
    if (photoPickerOwner === containerEl) closePhotoPickerPopup();
    return;
  }
  const shouldOpen = Boolean(options && options.open) || photoPickerOwner === containerEl;
  if (!shouldOpen) {
    // 후보는 있지만 팝업은 닫힌 상태: 다시 보기 버튼만 인라인에 남긴다.
    containerEl.classList.remove('hidden');
    containerEl.innerHTML = '';
    const reopenBtn = document.createElement('button');
    reopenBtn.type = 'button';
    reopenBtn.className = 'secondary photo-picker-reopen';
    reopenBtn.textContent = '검색된 사진 ' + candidates.length + '장 다시 보기';
    reopenBtn.addEventListener('click', () => {
      renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl, meta, onLoadMore, { open: true });
    });
    containerEl.appendChild(reopenBtn);
    return;
  }
  ensurePhotoPickerPopup();
  photoPickerOwner = containerEl;
  photoPickerOverlay.classList.remove('hidden');
  const panelEl = photoPickerPanel;
  panelEl.innerHTML = '';
  // 팝업이 열려 있는 동안 인라인 자리에는 다시 보기 버튼을 유지한다.
  containerEl.classList.remove('hidden');
  containerEl.innerHTML = '';
  const reopenBtn = document.createElement('button');
  reopenBtn.type = 'button';
  reopenBtn.className = 'secondary photo-picker-reopen';
  reopenBtn.textContent = '검색된 사진 ' + candidates.length + '장 다시 보기';
  reopenBtn.addEventListener('click', () => {
    renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl, meta, onLoadMore, { open: true });
  });
  containerEl.appendChild(reopenBtn);

  const head = document.createElement('div');
  head.className = 'photo-picker-header';
  const titleEl = document.createElement('span');
  const naverCount = candidates.filter((c) => c.source === 'Naver').length;
  titleEl.textContent = '검색된 사진 ' + candidates.length + '장 (네이버 ' + naverCount + '장) 중 선택하세요:'
    + (meta && !meta.naverConfigured ? ' — 네이버 이미지 키(NAVER_IMAGE_CLIENT_ID/SECRET) 미설정이라 Wikimedia로 검색했습니다.' : '')
    + (meta && meta.naverConfigured && naverCount === 0 && meta.naverError ? ' — 네이버 검색 실패(' + meta.naverError + ')로 Wikimedia 결과를 표시합니다.' : '');
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'secondary';
  closeBtn.style.cssText = 'padding:4px 8px;font-size:0.74rem;';
  closeBtn.textContent = '닫기';
  closeBtn.addEventListener('click', () => closePhotoPickerPopup());
  head.append(titleEl, closeBtn);
  panelEl.appendChild(head);

  const grid = document.createElement('div');
  grid.className = 'photo-picker-grid';
  candidates.forEach((cand, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'photo-candidate' + (selectedUrl && cand.url === selectedUrl ? ' selected' : '');

    const img = document.createElement('img');
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    img.alt = cand.title || ('후보 ' + (idx + 1));

    const cap = document.createElement('div');
    cap.className = 'photo-candidate-cap';
    cap.title = cand.title || '';
    cap.textContent = (idx + 1) + '. ' + (cand.title || '사진 후보');

    // 썸네일이 안 열리거나 빈 이미지면 원본으로 바꿔 보고, 둘 다 안 되면
    // 빈칸 카드를 남기지 않고 후보에서 제거한다.
    const sources = [cand.thumbUrl, cand.url].filter((u, i, arr) => u && arr.indexOf(u) === i);
    let sourceIdx = 0;
    const tryNextSource = () => {
      sourceIdx += 1;
      if (sourceIdx < sources.length) { img.src = sources[sourceIdx]; return; }
      const at = candidates.indexOf(cand);
      if (at >= 0) candidates.splice(at, 1);
      card.remove();
    };
    img.onerror = tryNextSource;
    img.onload = () => {
      if (img.naturalWidth <= 2 || img.naturalHeight <= 2) tryNextSource();
    };
    img.src = sources[0] || '';

    card.append(img, cap);
    card.addEventListener('click', async () => {
      // 그리드에서 본 썸네일과 달리 원본은 브라우저에서 막혀 빈칸이 될 수 있다.
      // 원본이 실제로 열리는지 확인하고, 안 열리면 본 썸네일을 저장한다.
      card.disabled = true;
      cap.textContent = '확인 중…';
      let chosen = '';
      if (await probeBrowserImage(cand.url)) chosen = cand.url;
      else if (cand.thumbUrl && cand.thumbUrl !== cand.url && await probeBrowserImage(cand.thumbUrl)) {
        chosen = cand.thumbUrl;
        cand.url = cand.thumbUrl;
      }
      if (!chosen) {
        appendLog('! 선택한 사진을 불러오지 못해 후보에서 제외했습니다.');
        const at = candidates.indexOf(cand);
        if (at >= 0) candidates.splice(at, 1);
        renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl, meta, onLoadMore);
        return;
      }
      onSelectUrl(chosen);
      closePhotoPickerPopup();
      renderCandidatePicker(containerEl, candidates, chosen, onSelectUrl, meta, onLoadMore);
    });
    grid.appendChild(card);
  });
  panelEl.appendChild(grid);

  // 10장씩 보여주고, 그리드를 끝까지 스크롤하면 다음 10장을 계속 추가 검색한다.
  if (typeof onLoadMore === 'function') {
    const footer = document.createElement('div');
    footer.className = 'photo-picker-more';
    const loadMore = async () => {
      if (candidates._loadingMore || candidates._exhausted) return;
      candidates._loadingMore = true;
      footer.textContent = '추가 사진 10장 검색 중…';
      const scrollTop = grid.scrollTop;
      try {
        const result = await onLoadMore();
        if (result && result.exhausted) candidates._exhausted = true;
      } catch (err) {
        appendLog('! 추가 사진 검색 오류: ' + err.message);
        candidates._exhausted = true;
      } finally {
        candidates._loadingMore = false;
      }
      renderCandidatePicker(containerEl, candidates, selectedUrl, onSelectUrl, meta, onLoadMore);
      const nextGrid = panelEl.querySelector('.photo-picker-grid');
      if (nextGrid) nextGrid.scrollTop = scrollTop;
    };
    if (candidates._exhausted) {
      footer.textContent = '더 이상 새로운 후보 사진이 없습니다.';
    } else {
      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'secondary';
      moreBtn.style.cssText = 'padding:5px 10px;font-size:0.76rem;';
      moreBtn.textContent = '추가 사진 10장 더 보기 (스크롤해도 불러옵니다)';
      moreBtn.addEventListener('click', loadMore);
      footer.appendChild(moreBtn);
      grid.addEventListener('scroll', () => {
        if (grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 90) loadMore();
      });
    }
    panelEl.appendChild(footer);
  }
}

async function uploadImageFileToServer(file, folderPrefix) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const data = await postJson('api/image/upload', {
          fileName: String(file.name || 'photo.jpg')
            .replace(/(\.[a-z0-9]+)?$/i, '-' + Date.now().toString(36) + '$1'),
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


async function uploadDataUrlToServer(dataUrl, fileName, folderPrefix) {
  // 같은 파일명으로 덮어쓰면 앱·브라우저 캐시가 옛 사진을 계속 보여준다.
  // 매번 고유 파일명으로 올려 새 URL이 되게 한다.
  const uniqueName = String(fileName || 'edited-photo.jpg')
    .replace(/(\.[a-z0-9]+)?$/i, '-' + Date.now().toString(36) + '.jpg');
  const data = await postJson('api/image/upload', {
    fileName: uniqueName,
    mimeType: 'image/jpeg',
    dataUrl,
    folderPrefix: folderPrefix || 'images',
  });
  return data.publicUrl;
}

// 사진 편집 팝업: 드래그 이동 + 확대/축소로 크롭 위치를 조정하고,
// 적용하면 크롭된 이미지를 새로 업로드해 그 URL로 교체한다.
// 외부 사진은 CORS 때문에 캔버스에 직접 못 그릴 수 있어 서버가 받아온다.
let photoEditorOverlay = null;
let photoEditorState = null;

function closePhotoEditor() {
  if (photoEditorOverlay) photoEditorOverlay.classList.add('hidden');
  photoEditorState = null;
}

function ensurePhotoEditor() {
  if (photoEditorOverlay) return;
  photoEditorOverlay = document.createElement('div');
  photoEditorOverlay.className = 'photo-editor-overlay hidden';
  photoEditorOverlay.innerHTML =
    '<div class="photo-editor-panel" role="dialog" aria-modal="true" aria-label="사진 편집">'
    + '<div class="section-title" id="photoEditorTitle" style="margin-bottom:10px;">사진 편집</div>'
    + '<div class="photo-editor-stage" id="photoEditorStage"><img id="photoEditorImg" alt="편집 중인 사진" /></div>'
    + '<div class="photo-editor-controls">'
    + '<button type="button" class="secondary" id="photoEditorZoomOutBtn">－ 축소</button>'
    + '<input type="range" id="photoEditorZoomRange" min="1" max="3" step="0.01" value="1" aria-label="확대 정도" />'
    + '<button type="button" class="secondary" id="photoEditorZoomInBtn">＋ 확대</button>'
    + '<button type="button" class="secondary" id="photoEditorResetBtn">초기화</button>'
    + '</div>'
    + '<div class="photo-editor-hint">사진을 끌어 이동하고, 슬라이더나 마우스 휠로 확대/축소하세요. 보이는 영역 그대로 저장됩니다.</div>'
    + '<div class="photo-editor-controls" style="justify-content:flex-end;">'
    + '<button type="button" class="secondary" id="photoEditorCancelBtn">취소</button>'
    + '<button type="button" class="emerald" id="photoEditorApplyBtn">적용</button>'
    + '</div></div>';
  document.body.appendChild(photoEditorOverlay);
  const stage = photoEditorOverlay.querySelector('#photoEditorStage');
  const range = photoEditorOverlay.querySelector('#photoEditorZoomRange');
  photoEditorOverlay.addEventListener('click', (event) => {
    if (event.target === photoEditorOverlay) closePhotoEditor();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && photoEditorState) closePhotoEditor();
  });
  range.addEventListener('input', () => setPhotoEditorZoom(Number(range.value)));
  photoEditorOverlay.querySelector('#photoEditorZoomInBtn').addEventListener('click', () => {
    if (photoEditorState) setPhotoEditorZoom(photoEditorState.zoom * 1.2);
  });
  photoEditorOverlay.querySelector('#photoEditorZoomOutBtn').addEventListener('click', () => {
    if (photoEditorState) setPhotoEditorZoom(photoEditorState.zoom / 1.2);
  });
  photoEditorOverlay.querySelector('#photoEditorResetBtn').addEventListener('click', async () => {
    if (!photoEditorState) return;
    // 편집 전 원본이 있으면 원본 사진으로 되돌린다(크롭본에서 다시 여는 경우 포함).
    const original = photoEditorState.originalUrl;
    if (original && original !== photoEditorState.sourceUrl) {
      await openPhotoEditor({ ...photoEditorState.options, url: original });
      return;
    }
    photoEditorState.zoom = 1;
    centerPhotoEditorImage();
    renderPhotoEditor();
  });
  photoEditorOverlay.querySelector('#photoEditorCancelBtn').addEventListener('click', closePhotoEditor);
  photoEditorOverlay.querySelector('#photoEditorApplyBtn').addEventListener('click', applyPhotoEditor);
  let drag = null;
  stage.addEventListener('pointerdown', (event) => {
    if (!photoEditorState) return;
    drag = { x: event.clientX, y: event.clientY, ox: photoEditorState.offsetX, oy: photoEditorState.offsetY };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', (event) => {
    if (!drag || !photoEditorState) return;
    photoEditorState.offsetX = drag.ox + (event.clientX - drag.x);
    photoEditorState.offsetY = drag.oy + (event.clientY - drag.y);
    clampPhotoEditorOffset();
    renderPhotoEditor();
  });
  const endDrag = () => { drag = null; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  stage.addEventListener('wheel', (event) => {
    if (!photoEditorState) return;
    event.preventDefault();
    setPhotoEditorZoom(photoEditorState.zoom * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });
}

function photoEditorScale() {
  const st = photoEditorState;
  return Math.max(st.stageW / st.naturalW, st.stageH / st.naturalH) * st.zoom;
}

function clampPhotoEditorOffset() {
  const st = photoEditorState;
  const scale = photoEditorScale();
  st.offsetX = Math.min(0, Math.max(st.stageW - st.naturalW * scale, st.offsetX));
  st.offsetY = Math.min(0, Math.max(st.stageH - st.naturalH * scale, st.offsetY));
}

function centerPhotoEditorImage() {
  const st = photoEditorState;
  const scale = photoEditorScale();
  st.offsetX = (st.stageW - st.naturalW * scale) / 2;
  st.offsetY = (st.stageH - st.naturalH * scale) / 2;
  clampPhotoEditorOffset();
}

function renderPhotoEditor() {
  const st = photoEditorState;
  if (!st) return;
  const img = photoEditorOverlay.querySelector('#photoEditorImg');
  const scale = photoEditorScale();
  img.style.width = (st.naturalW * scale) + 'px';
  img.style.height = (st.naturalH * scale) + 'px';
  img.style.transform = 'translate(' + st.offsetX + 'px,' + st.offsetY + 'px)';
  photoEditorOverlay.querySelector('#photoEditorZoomRange').value = String(st.zoom);
}

function setPhotoEditorZoom(zoom) {
  const st = photoEditorState;
  if (!st) return;
  const prevScale = photoEditorScale();
  const centerSrcX = (st.stageW / 2 - st.offsetX) / prevScale;
  const centerSrcY = (st.stageH / 2 - st.offsetY) / prevScale;
  st.zoom = Math.min(3, Math.max(1, zoom));
  const scale = photoEditorScale();
  st.offsetX = st.stageW / 2 - centerSrcX * scale;
  st.offsetY = st.stageH / 2 - centerSrcY * scale;
  clampPhotoEditorOffset();
  renderPhotoEditor();
}

async function applyPhotoEditor() {
  const st = photoEditorState;
  if (!st) return;
  const applyBtn = photoEditorOverlay.querySelector('#photoEditorApplyBtn');
  applyBtn.disabled = true;
  applyBtn.textContent = '저장 중…';
  try {
    const scale = photoEditorScale();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = Math.round(1200 * st.stageH / st.stageW);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(
      st.image,
      -st.offsetX / scale, -st.offsetY / scale,
      st.stageW / scale, st.stageH / scale,
      0, 0, canvas.width, canvas.height
    );
    const publicUrl = await uploadDataUrlToServer(
      canvas.toDataURL('image/jpeg', 0.9), st.fileName, st.folderPrefix);
    const onApply = st.onApply;
    closePhotoEditor();
    if (typeof onApply === 'function') onApply(publicUrl);
    appendLog('[사진 편집 완료] 크롭한 사진이 반영됐습니다. 코스 저장을 눌러야 DB에 저장됩니다.');
  } catch (err) {
    appendLog('! 사진 편집 저장 오류: ' + err.message);
  } finally {
    applyBtn.disabled = false;
    applyBtn.textContent = '적용';
  }
}

async function openPhotoEditor(options) {
  const url = String(options?.url || '').trim();
  if (!url || url.startsWith('data:image/svg+xml')) {
    appendLog('! 편집할 사진이 없습니다. 먼저 사진을 선택하거나 업로드하세요.');
    return;
  }
  ensurePhotoEditor();
  const titleEl = photoEditorOverlay.querySelector('#photoEditorTitle');
  titleEl.textContent = '사진 편집' + (options.title ? ' · ' + options.title : '');
  photoEditorOverlay.classList.remove('hidden');
  const stage = photoEditorOverlay.querySelector('#photoEditorStage');
  // 모바일 표시 비율과 동일하게 크롭한다: 대표사진 히어로 358:281, 스팟 카드 330:132
  const ratioText = options.ratio || (options.kind === 'spot' ? '330 / 132' : '358 / 281');
  stage.style.aspectRatio = ratioText;
  const [rw, rh] = ratioText.split('/').map((v) => Number(v.trim()));
  stage.style.width = rw && rh && rh > rw ? 'min(100%, calc(62vh * ' + rw + ' / ' + rh + '))' : '100%';
  const imgEl = photoEditorOverlay.querySelector('#photoEditorImg');
  imgEl.removeAttribute('src');
  try {
    let src = url;
    if (!url.startsWith('data:')) {
      // 외부 사진은 서버가 받아와 데이터로 넘겨줘야 캔버스 크롭이 가능하다.
      const fetched = await postJson('api/image/fetch', { url });
      src = fetched.dataUrl;
    }
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('사진을 불러오지 못했습니다.'));
      image.src = src;
    });
    imgEl.src = src;
    photoEditorState = {
      options,
      sourceUrl: url,
      originalUrl: options.originalUrl || url,
      image,
      naturalW: image.naturalWidth,
      naturalH: image.naturalHeight,
      stageW: stage.clientWidth,
      stageH: stage.clientHeight,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      folderPrefix: options.folderPrefix || 'images',
      fileName: options.fileName || 'edited-photo.jpg',
      onApply: options.onApply,
    };
    centerPhotoEditorImage();
    renderPhotoEditor();
  } catch (err) {
    closePhotoEditor();
    appendLog('! 사진 편집 오류: ' + err.message);
  }
}

// 모바일 사용처 비율 미리보기. 모드별 이미지는 따로 저장된다.
// 코스=히어로 카드만, 스팟=눈여겨볼 풍경(image_url)+포켓모드(pocket_image_url).
const RATIO_PREVIEWS = {
  hero: { label: '히어로 카드', ratio: '358 / 281' },
  scenery: { label: '눈여겨볼 풍경', ratio: '330 / 132' },
  pocket: { label: '포켓모드', ratio: '390 / 720' },
  search: { label: '코스검색', ratio: '1 / 1' },
};
// items: [{key, getUrl, onApply}] — 프레임 클릭 시 그 모드 비율로 크롭 편집
function makeRatioPreviews(items, editorBase) {
  const wrap = document.createElement('div');
  wrap.className = 'ratio-previews';
  const syncers = [];
  for (const item of items) {
    const meta = RATIO_PREVIEWS[item.key];
    const fig = document.createElement('figure');
    fig.className = 'ratio-preview ' + item.key;
    fig.title = meta.label + ' 이미지 편집';
    const frame = document.createElement('div');
    frame.className = 'photo-overlay-wrap';
    const img = document.createElement('img');
    img.alt = meta.label + ' 미리보기';
    frame.appendChild(img);
    const cap = document.createElement('figcaption');
    cap.textContent = meta.label + ' · 편집';
    fig.append(frame, cap);
    fig.addEventListener('click', () => openPhotoEditor({
      ...editorBase(), url: (item.getOriginal && item.getOriginal()) || item.getUrl(), originalUrl: item.getOriginal ? item.getOriginal() : item.getUrl(), ratio: meta.ratio, onApply: item.onApply,
    }));
    syncers.push(() => updatePreviewImage(img, item.getUrl(), editorBase().fallback));
    wrap.appendChild(fig);
  }
  wrap.sync = () => syncers.forEach((fn) => fn());
  wrap.sync();
  return wrap;
}

function switchMainTab(tab, preferredCourseId = '') {
  // 시나리오 생성 / TTS 생성은 같은 뷰에서 섹션만 나눠 보여준다.
  // 코스·페르소나 선택과 지점 목록은 두 탭이 공유한다.
  const isScenario = tab === 'scenario';
  const isTts = tab === 'tts';
  if (!isScenario && !isTts) {
    stopBrowserPreview();
    voicePlayerBox.querySelectorAll('audio').forEach((audio) => audio.pause());
  }
  tabCreateBtn.classList.toggle('active', tab === 'create');
  tabManageBtn.classList.toggle('active', tab === 'manage');
  tabStatusBtn.classList.toggle('active', tab === 'status');
  tabLogBtn.classList.toggle('active', tab === 'log');
  tabPushBtn.classList.toggle('active', tab === 'push');
  tabScenarioBtn.classList.toggle('active', isScenario);
  tabTtsBtn.classList.toggle('active', isTts);
  courseCreateView.classList.toggle('hidden', tab !== 'create');
  courseManageView.classList.toggle('hidden', tab !== 'manage');
  courseStatusView.classList.toggle('hidden', tab !== 'status');
  executionLogView.classList.toggle('hidden', tab !== 'log');
  pushBroadcastView.classList.toggle('hidden', tab !== 'push');
  ttsStudioView.classList.toggle('hidden', !(isScenario || isTts));
  if (isScenario || isTts) {
    // 시나리오·TTS 모두 언어 구분·조회·설정·일괄생성 버튼과 페르소나별 조회 결과로 구성하고,
    // 페르소나별 값(생성모델·길이·분위기 | 성별·모델·속도)과 설정 팝업만 다르다.
    studioMode = isScenario ? 'scenario' : 'tts';
    document.querySelectorAll('.scenario-only').forEach((el) => el.classList.toggle('hidden', !isScenario));
    document.querySelectorAll('.tts-only').forEach((el) => el.classList.toggle('hidden', !isTts));
    document.getElementById('ttsUsageCard').classList.toggle('hidden', !isTts);
    if (isTts) refreshTtsUsage();
    document.getElementById('commonSectionTitle').textContent = isScenario ? '시나리오 조회' : 'TTS 조회';
    document.getElementById('spotsSectionTitle').textContent = '조회 결과';
    if (activeCourseBundle) renderTtsAndScenarios();
  }

  const targetId = preferredCourseId || activeCourseBundle?.course?.id || editingBundle?.course?.id || courseSelect.value || '';
  if (tab === 'create') {
    refreshCreateMap(false, true);
  }
  if (tab === 'manage') {
    populateManageSelect(targetId);
    refreshManageMap(false, true);
    // 코스관리 목록 새로고침은 수동 버튼 없이 탭에 들어올 때마다 자동으로 한다.
    // 캐시로 먼저 보여주고 DB를 다시 불러와 선택 코스를 유지한 채 목록·편집 화면을 갱신한다.
    // 시나리오 수정 중인 내용이 있으면 loadCourses가 그 내용을 덮으므로 건너뛴다.
    if (!scenarioDirty) {
      loadCourses(targetId, { background: true });
    } else {
      appendLog('[코스관리 자동 새로고침] 시나리오 수정 중인 내용이 있어 DB 재조회를 건너뜁니다. 저장 후 다시 들어오면 자동으로 새로고침됩니다.');
    }
  }
  if (tab === 'status') {
    renderStatusDashboard();
  }
  if (tab === 'push') {
    refreshPushBroadcastInfo();
  }
  if (tab === 'log') {
    logEl.scrollTop = logEl.scrollHeight;
  }
  if ((tab === 'scenario' || tab === 'tts') && targetId && coursesData.some((b) => b.course.id === targetId)) {
    if (courseSelect.value !== targetId) {
      courseSelect.value = targetId;
      selectActiveCourseForTts(targetId);
    } else {
      renderTtsAndScenarios();
    }
    // DB에 이미 생성·저장된 시나리오·TTS가 조회 결과에 바로 반영되도록
    // 탭에 들어올 때 다시 불러온다. 수정 중인 내용이 있으면 덮지 않는다.
    if (!scenarioDirty) loadCourses(targetId, { background: true });
  }
}

tabCreateBtn.addEventListener('click', () => switchMainTab('create'));
tabManageBtn.addEventListener('click', () => switchMainTab('manage'));
tabStatusBtn.addEventListener('click', () => switchMainTab('status'));
tabLogBtn.addEventListener('click', () => switchMainTab('log'));
tabPushBtn.addEventListener('click', () => switchMainTab('push'));

// ================= 탭: 관리자 공지 푸시 =================
const pushTitleInput = document.getElementById('pushTitleInput');
const pushBodyInput = document.getElementById('pushBodyInput');
const pushUrlSelect = document.getElementById('pushUrlSelect');
const pushUrlCustomInput = document.getElementById('pushUrlCustomInput');
const pushSendBtn = document.getElementById('pushSendBtn');
const pushRefreshBtn = document.getElementById('pushRefreshBtn');
const pushSubscriberInfo = document.getElementById('pushSubscriberInfo');
const pushResultInfo = document.getElementById('pushResultInfo');
const pushHistoryList = document.getElementById('pushHistoryList');
let pushRequestKey = '';
let pushRequestPayloadKey = '';

pushUrlSelect.addEventListener('change', () => {
  pushUrlCustomInput.classList.toggle('hidden', pushUrlSelect.value !== 'custom');
});

function renderPushHistory(history, historyError) {
  pushHistoryList.textContent = '';
  if (historyError) {
    const p = document.createElement('p');
    p.className = 'meta';
    p.textContent = historyError;
    pushHistoryList.appendChild(p);
    return;
  }
  if (!history || !history.length) {
    const p = document.createElement('p');
    p.className = 'meta';
    p.textContent = '아직 발송 기록이 없습니다.';
    pushHistoryList.appendChild(p);
    return;
  }
  for (const item of history) {
    const row = document.createElement('div');
    row.style.cssText = 'padding:10px 0;border-bottom:1px solid #eef2f7;';
    const head = document.createElement('div');
    head.style.cssText = 'font-weight:700;';
    head.textContent = item.title;
    const meta = document.createElement('div');
    meta.className = 'meta';
    const when = item.created_at ? new Date(item.created_at).toLocaleString('ko-KR') : '';
    meta.textContent = when + ' · ' + item.status + ' · 대상 ' + item.recipient_count
      + ' · 성공 ' + item.sent_count + ' · 실패 ' + item.failed_count
      + (item.removed_count ? ' · 만료 정리 ' + item.removed_count : '')
      + ' · ' + item.url;
    const body = document.createElement('div');
    body.className = 'meta';
    body.textContent = item.body;
    row.append(head, body, meta);
    pushHistoryList.appendChild(row);
  }
}

async function refreshPushBroadcastInfo() {
  try {
    const res = await fetch('api/push/broadcast', { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('조회 실패 (' + res.status + ')'));
    pushSubscriberInfo.textContent = data.configured
      ? '현재 구독자: 회원 ' + data.subscriberUsers + '명 · 기기 ' + data.subscriberDevices + '대'
      : '서버 푸시 키(VAPID)가 설정되지 않아 발송할 수 없습니다.';
    renderPushHistory(data.history, data.historyError);
  } catch (e) {
    pushSubscriberInfo.textContent = '구독자 조회 실패: ' + e.message;
  }
}

pushRefreshBtn.addEventListener('click', refreshPushBroadcastInfo);

pushSendBtn.addEventListener('click', async () => {
  const title = pushTitleInput.value.trim();
  const body = pushBodyInput.value.trim();
  const url = pushUrlSelect.value === 'custom' ? pushUrlCustomInput.value.trim() : pushUrlSelect.value;
  if (!title || !body) {
    pushResultInfo.textContent = '제목과 내용을 입력해 주세요.';
    return;
  }
  if (!url.startsWith('/') || url.startsWith('//')) {
    pushResultInfo.textContent = '연결 화면은 / 로 시작하는 앱 내부 경로여야 합니다.';
    return;
  }
  const ok = await showConfirmModal(
    '알림을 켠 회원 전체에게 이 공지를 보낼까요?\\n\\n' + title + '\\n' + body + '\\n연결: ' + url,
    { title: '공지 푸시 발송', confirmLabel: '보내기' },
  );
  if (!ok) return;
  // 같은 내용을 다시 눌러도 중복 발송되지 않게 요청 키를 유지한다.
  const payloadKey = title + '\\n' + body + '\\n' + url;
  if (payloadKey !== pushRequestPayloadKey) {
    pushRequestPayloadKey = payloadKey;
    pushRequestKey = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random());
  }
  pushSendBtn.disabled = true;
  pushResultInfo.textContent = '발송 중...';
  try {
    const data = await postJson('api/push/broadcast', {
      title, body, url, requestId: pushRequestKey,
    });
    pushResultInfo.textContent = data.duplicate
      ? '이미 발송된 공지입니다. 중복 발송하지 않았습니다. (성공 ' + data.sent + '건)'
      : '발송 완료: 대상 ' + data.recipients + '대 · 성공 ' + data.sent + ' · 실패 ' + data.failed
        + (data.removed ? ' · 만료 구독 정리 ' + data.removed : '');
    appendLog('[공지 푸시] ' + pushResultInfo.textContent);
    pushRequestKey = '';
    pushRequestPayloadKey = '';
    refreshPushBroadcastInfo();
  } catch (e) {
    pushResultInfo.textContent = '발송 실패: ' + e.message;
    appendLog('! 공지 푸시 실패: ' + e.message);
  } finally {
    pushSendBtn.disabled = false;
  }
});

tabScenarioBtn.addEventListener('click', () => switchMainTab('scenario'));
tabTtsBtn.addEventListener('click', () => switchMainTab('tts'));

// ================= 탭: 코스 현황판 =================
const STATUS_PERSONAS = [
  { key: 'story', label: '이야기' },
  { key: 'kids', label: 'KIDS' },
  { key: 'architecture', label: '심층' },
  { key: 'travelogue', label: '답사기' },
];
const STATUS_LANGS = [
  { key: 'en', label: '영어' },
  { key: 'ja', label: '일본어' },
  { key: 'zh', label: '중국어' },
  { key: 'fr', label: '프랑스어' },
];

function hasTranslatedText(value) {
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasTranslatedText);
  if (value && typeof value === 'object') return Object.values(value).some(hasTranslatedText);
  return false;
}

function computeTranslationStatus(translations) {
  return STATUS_LANGS.map((lang) => {
    const entry = translations?.[lang.key] || {};
    return {
      key: lang.key,
      label: lang.label,
      // 스팟은 해설 본문 번역까지 있어야 완료(코스는 title 기준).
      done: hasTranslatedText(entry)
        && (!entry.name || hasTranslatedText(entry.scriptBodies)),
      name: String(entry.name || entry.title || '').trim(),
      address: String(entry.address || '').trim(),
      summary: String(entry.summary || entry.subtitle || '').trim(),
    };
  });
}

function stEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function stBadge(text, state) {
  return stEl('span', 'st-badge' + (state ? ' ' + state : ''), text);
}

function statusNumberCell(done, total, extraClass) {
  const state = total === 0 ? '' : (done === total ? 'done' : (done === 0 ? 'miss' : 'partial'));
  return stEl('td', 'status-number ' + state + (extraClass ? ' ' + extraClass : ''), String(done));
}

function statusBinaryCell(done, extraClass) {
  return stEl('td', 'status-number ' + (done ? 'done' : 'miss') + (extraClass ? ' ' + extraClass : ''), done ? '1' : '0');
}

// 페르소나별 시나리오 수/TTS 수 한 칸 (예: 11/11).
function statusPairCell(scriptDone, audioDone, total) {
  // 시나리오·TTS 모두 완료: 숫자 하나, 파란색
  // 시나리오만 완료: 숫자 하나, 붉은색
  // 일부만: 시나리오/TTS 비율, 주황색
  let state = 'partial';
  let text = scriptDone + '/' + audioDone;
  if (scriptDone === 0 && audioDone === 0) { state = 'miss'; text = '-'; }
  else if (total > 0 && scriptDone === total && audioDone === total) { state = 'tts-done'; text = String(total); }
  else if (total > 0 && scriptDone === total && audioDone === 0) { state = 'script-only'; text = String(total); }
  else if (scriptDone === audioDone) { text = String(scriptDone); }
  const cell = stEl('td', 'status-number ' + state, text);
  cell.title = '시나리오 ' + scriptDone + '개 · TTS ' + audioDone + '개 (인트로 포함 전체 ' + total + '개)';
  return cell;
}

function ttsModelLabel(voiceName, audioUrl) {
  const name = String(voiceName || '').trim();
  if (name) {
    if (name.startsWith('Gemini-')) return 'Gemini TTS · ' + name.replace(/^Gemini-/, '');
    if (name.includes('-Chirp3-HD-')) return 'Chirp 3: HD · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Neural2-')) return 'Neural2 · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Wavenet-')) return 'WaveNet · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Standard-')) return 'Standard 스탠다드 · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Studio-')) return 'Studio 프리미어 · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Premier-') || name.includes('-Premium-')) return 'Premier 프리미어 · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    if (name.includes('-Polyglot-')) return 'Polyglot · ' + name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
    return name;
  }
  // 앱에서 생성한 음성은 파일명에 보이스명이 들어 있다 (docent_tts_v1_..._Charon.mp3)
  const match = String(audioUrl || '').match(/docent_tts_v1_[^/]*_([A-Za-z]+)\.(?:mp3|wav)/);
  if (match) return 'Gemini TTS · ' + match[1];
  // 스튜디오 Gemini 생성분은 파일명 접두사로 모델만 알 수 있다.
  if (String(audioUrl || '').includes('gemini_tts_v1_')) return 'Gemini TTS';
  return '';
}

// 보이스 설정에서 고른 모델명·보이스명 (조회 결과 보이스 모델명 열에 반영한다)
function configuredVoiceModelLabel() {
  const voiceName = voiceSelect ? voiceSelect.value : '';
  const model = voiceModelFilter ? voiceModelFilter.value : '';
  if (!voiceName) return model;
  const voice = allVoices.find((v) => v.name === voiceName);
  if (voice) return (model || voice.family) + ' · ' + voiceDisplayName(voice);
  return ttsModelLabel(voiceName, '') || ((model ? model + ' · ' : '') + voiceName);
}

function computePointStatus(point, isIntro, idx) {
  const scripts = point.scripts || {};
  const audio = point.dbAudioUrls || point.audioUrls || {};
  const personas = STATUS_PERSONAS.map((persona) => {
    const sc = scripts[persona.key] || {};
    const body = String(sc.body || '').trim();
    return {
      key: persona.key,
      label: persona.label,
      title: String(sc.title || '').trim(),
      body,
      chars: body.length,
      scriptDone: body.length > 0,
      audioUrl: audio[persona.key] || '',
      audioDone: Boolean(audio[persona.key]),
      voiceName: audio[persona.key + '_voice'] || '',
      ttsModel: ttsModelLabel(audio[persona.key + '_voice'], audio[persona.key]),
    };
  });
  const walk = !isIntro && point.walkingInterlude ? point.walkingInterlude : null;
  const walkPersonas = STATUS_PERSONAS.map((persona) => {
    const w = !isIntro
      ? (point.walkingInterlude?.personas?.[persona.key]
        || (persona.key === 'story' ? point.walkingInterlude : null))
      : null;
    const body = String(w?.body || '').trim();
    const audioUrl = audio['walk_' + persona.key] || (persona.key === 'story' ? (audio.walk || '') : '');
    const voiceName = audio['walk_' + persona.key + '_voice'] || (persona.key === 'story' ? (audio.walk_voice || '') : '');
    return {
      key: persona.key,
      label: persona.label,
      title: String(w?.title || '').trim(),
      body,
      scriptDone: body.length > 0,
      audioUrl,
      audioDone: Boolean(audioUrl),
      ttsModel: ttsModelLabel(voiceName, audioUrl),
    };
  });
  const imageUrl = point.imageUrl || '';
  const lat = Number(point.coords?.latitude);
  const lng = Number(point.coords?.longitude);
  return {
    point,
    isIntro,
    idx,
    id: point.id,
    name: point.name || point.id || '(이름 없음)',
    personas,
    scriptDoneCount: personas.filter((x) => x.scriptDone).length,
    audioDoneCount: personas.filter((x) => x.audioDone).length,
    walkNeeded: !isIntro,
    walkPersonas,
    walkScriptDoneCount: walkPersonas.filter((x) => x.scriptDone).length,
    walkAudioDoneCount: walkPersonas.filter((x) => x.audioDone).length,
    walkTitle: walk ? String(walk.title || '').trim() : '',
    walkBody: walk ? String(walk.body || '').trim() : '',
    walkAudioUrl: audio.walk || '',
    walkAudioDone: Boolean(audio.walk),
    walkVoiceName: audio.walk_voice || '',
    walkTtsModel: ttsModelLabel(audio.walk_voice, audio.walk),
    translations: computeTranslationStatus(point.translations),
    // 언어별 페르소나 시나리오(번역 본문)·TTS(언어별 음성 키) 완료 여부.
    langPersonas: Object.fromEntries(STATUS_LANGS.map((lang) => {
      const tr = point.translations?.[lang.key] || {};
      return [lang.key, STATUS_PERSONAS.map((persona) => ({
        key: persona.key,
        label: persona.label,
        scriptDone: Boolean(String(tr.scriptBodies?.[persona.key] || '').trim()),
        audioDone: Boolean(audio[persona.key + '_' + lang.key]),
        walkScriptDone: !isIntro
          && Boolean(String(tr.walkingBodies?.[persona.key] || '').trim()),
        walkAudioDone: !isIntro && Boolean(audio['walk_' + persona.key + '_' + lang.key]),
      }))];
    })),
    hasPhoto: Boolean(imageUrl) && !imageUrl.startsWith('data:image/svg'),
    hasCoords: Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0,
    coordsLabel: Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0
      ? lat.toFixed(5) + ', ' + lng.toFixed(5) : '',
  };
}

function computeCourseStatus(bundle) {
  const points = [
    computePointStatus(bundle.intro || {}, true, -1),
    ...(bundle.stops || []).map((sp, i) => computePointStatus(sp, false, i)),
  ];
  const personaTotal = points.length * STATUS_PERSONAS.length;
  const scriptDone = points.reduce((sum, x) => sum + x.scriptDoneCount, 0);
  const walkNeeded = points.filter((x) => x.walkNeeded).length * STATUS_PERSONAS.length;
  const walkScriptDone = points.reduce((sum, x) => sum + x.walkScriptDoneCount, 0);
  const walkDone = points.reduce((sum, x) => sum + x.walkAudioDoneCount, 0);
  const audioDone = points.reduce((sum, x) => sum + x.audioDoneCount, 0) + walkDone;
  const audioTotal = personaTotal + walkNeeded;
  const byPersona = STATUS_PERSONAS.map((persona) => ({
    key: persona.key,
    label: persona.label,
    scriptDone: points.filter((x) => x.personas.find((y) => y.key === persona.key)?.scriptDone).length,
    audioDone: points.filter((x) => x.personas.find((y) => y.key === persona.key)?.audioDone).length,
    total: points.length,
  }));
  const courseTranslations = computeTranslationStatus(bundle.course?.translations);
  const byLang = STATUS_LANGS.map((lang, langIdx) => ({
    key: lang.key,
    label: lang.label,
    done: points.filter((x) => x.translations[langIdx]?.done).length
      + (courseTranslations[langIdx]?.done ? 1 : 0),
    total: points.length + 1,
  }));
  const byLangPersona = Object.fromEntries(STATUS_LANGS.map((lang) => [
    lang.key,
    STATUS_PERSONAS.map((persona) => ({
      key: persona.key,
      label: persona.label,
      scriptDone: points.filter((x) => x.langPersonas[lang.key]
        ?.find((y) => y.key === persona.key)?.scriptDone).length,
      audioDone: points.filter((x) => x.langPersonas[lang.key]
        ?.find((y) => y.key === persona.key)?.audioDone).length,
      total: points.length,
    })),
  ]));
  const translationDone = byLang.reduce((sum, x) => sum + x.done, 0);
  const translationTotal = byLang.reduce((sum, x) => sum + x.total, 0);
  return {
    bundle,
    course: bundle.course || {},
    points,
    spotCount: (bundle.stops || []).length,
    scriptDone,
    scriptTotal: personaTotal,
    audioDone,
    audioTotal,
    walkNeeded,
    walkScriptDone,
    walkDone,
    byPersona,
    byLangPersona,
    courseTranslations,
    byLang,
    translationDone,
    translationTotal,
    complete: scriptDone === personaTotal && audioDone === audioTotal
      && translationDone === translationTotal,
  };
}

// 코스현황 매트릭스: 언어(한·영·일·중·프) 아래 페르소나(이야기/KIDS/심층/답사기),
// 칸마다 시나리오 수/TTS 수 (인트로 포함).
const STATUS_ALL_LANGS = [
  { key: 'ko', label: '한국어', shortLabel: '한' },
  { key: 'en', label: '영어', shortLabel: '영' },
  { key: 'ja', label: '일본어', shortLabel: '일' },
  { key: 'zh', label: '중국어', shortLabel: '중' },
  { key: 'fr', label: '프랑스어', shortLabel: '프' },
];

function statusPersonaLangCounts(status) {
  return STATUS_ALL_LANGS.map((lang) => ({
    key: lang.key,
    label: lang.label,
    shortLabel: lang.shortLabel,
    personas: STATUS_PERSONAS.map((persona) => {
      const row = lang.key === 'ko'
        ? status.byPersona.find((x) => x.key === persona.key)
        : (status.byLangPersona[lang.key] || []).find((x) => x.key === persona.key);
      return {
        key: persona.key,
        label: persona.label,
        scriptDone: row ? row.scriptDone : 0,
        audioDone: row ? row.audioDone : 0,
        total: row ? row.total : status.points.length,
      };
    }),
  }));
}

// 스팟 한 곳의 언어·페르소나별 시나리오/TTS 여부 (각 0/1).
function statusPointPersonaLangCounts(pointStatus) {
  return STATUS_ALL_LANGS.map((lang) => ({
    key: lang.key,
    label: lang.label,
    shortLabel: lang.shortLabel,
    personas: STATUS_PERSONAS.map((persona) => {
      const row = lang.key === 'ko'
        ? pointStatus.personas.find((x) => x.key === persona.key)
        : (pointStatus.langPersonas[lang.key] || []).find((x) => x.key === persona.key);
      return {
        key: persona.key,
        label: persona.label,
        scriptDone: row && row.scriptDone ? 1 : 0,
        audioDone: row && row.audioDone ? 1 : 0,
        total: 1,
      };
    }),
  }));
}

// 매트릭스 헤더: 앞 열(세로 병합) + 시나리오/TTS 수 그룹 + 언어 그룹 + 페르소나 열.
function buildStatusMatrixHead(frontCols, withCourseInfo = false) {
  const thead = stEl('thead');
  const groupRow = stEl('tr');
  frontCols.forEach(([label, cls]) => {
    const th = stEl('th', cls, label);
    th.rowSpan = 3;
    groupRow.appendChild(th);
  });
  if (withCourseInfo) {
    const infoTh = stEl('th', 'status-group status-divider', '코스정보');
    infoTh.colSpan = STATUS_LANGS.length + 1;
    groupRow.appendChild(infoTh);
  }
  const countTh = stEl('th', 'status-group status-divider', '시나리오/TTS 수');
  countTh.colSpan = STATUS_ALL_LANGS.length * STATUS_PERSONAS.length;
  groupRow.appendChild(countTh);
  thead.appendChild(groupRow);
  const langRow = stEl('tr');
  if (withCourseInfo) {
    const koTh = stEl('th', 'status-group status-divider', '한');
    koTh.rowSpan = 2;
    koTh.title = '코스정보 · 한국어';
    langRow.appendChild(koTh);
    STATUS_LANGS.forEach((lang) => {
      const th = stEl('th', 'status-group', lang.label.slice(0, 1));
      th.rowSpan = 2;
      th.title = '코스정보 · ' + lang.label;
      langRow.appendChild(th);
    });
  }
  STATUS_ALL_LANGS.forEach((lang) => {
    const th = stEl('th', 'status-group status-divider', lang.shortLabel);
    th.colSpan = STATUS_PERSONAS.length;
    th.title = lang.label;
    langRow.appendChild(th);
  });
  thead.appendChild(langRow);
  const personaRow = stEl('tr');
  STATUS_ALL_LANGS.forEach((lang) => {
    STATUS_PERSONAS.forEach((persona, personaIdx) => {
      const th = stEl('th',
        'status-number-head' + (personaIdx === 0 ? ' status-divider' : ''), persona.label);
      th.title = lang.label + ' · ' + persona.label;
      personaRow.appendChild(th);
    });
  });
  thead.appendChild(personaRow);
  return thead;
}

function appendStatusMatrixCells(row, langPersonas) {
  langPersonas.forEach((lang) => {
    lang.personas.forEach((persona, personaIdx) => {
      const cell = statusPairCell(persona.scriptDone, persona.audioDone, persona.total);
      if (personaIdx === 0) cell.className += ' status-divider';
      cell.title = lang.label + ' · ' + persona.label + ' · ' + cell.title;
      row.appendChild(cell);
    });
  });
}

function updateStatusNote() {
  if (statusNote) {
    statusNote.textContent = scenarioDirty
      ? 'DB 저장 기준 · 저장 안 된 시나리오 수정은 반영되지 않아요'
      : 'DB 저장 기준 · 시나리오 수/TTS 수 (인트로 포함)';
  }
}

function renderStatusSpotTable(status) {
  const wrap = stEl('div', 'status-table-wrap');
  const table = stEl('table', 'status-table status-spot-table');
  table.appendChild(buildStatusMatrixHead([
    ['구분', 'status-number-head'], ['스팟', ''], ['사진', 'status-number-head'],
    ['좌표', 'status-number-head'],
  ]));
  const tbody = stEl('tbody');
  for (const pointStatus of status.points) {
    const row = stEl('tr', 'status-spot-row'
      + (selectedStatusPoint
        && selectedStatusPoint.courseId === status.course.id
        && selectedStatusPoint.pointId === pointStatus.id ? ' selected' : ''));
    row.appendChild(stEl('td', 'status-number', pointStatus.isIntro ? '인트로' : String(pointStatus.idx + 1)));
    const nameCell = stEl('td');
    const nameBtn = stEl('button', 'status-spot-name', pointStatus.name);
    nameBtn.type = 'button';
    nameBtn.title = '세부현황 보기';
    nameBtn.addEventListener('click', async (event) => {
      event.stopPropagation();
      // 세부현황 팝업은 본문 발췌·글자수를 보여주므로 상세를 먼저 받는다.
      await ensureCourseDetail(status.course.id);
      selectedStatusPoint = { courseId: status.course.id, pointId: pointStatus.id };
      renderStatusDashboard();
    });
    nameCell.appendChild(nameBtn);
    if (pointStatus.coordsLabel) {
      nameCell.appendChild(stEl('div', 'status-sub', pointStatus.coordsLabel));
    }
    row.appendChild(nameCell);
    row.appendChild(statusBinaryCell(pointStatus.hasPhoto));
    row.appendChild(statusBinaryCell(pointStatus.hasCoords));
    appendStatusMatrixCells(row, statusPointPersonaLangCounts(pointStatus));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function renderStatusDetail(statuses) {
  if (!selectedStatusPoint) return;
  const status = statuses.find((x) => x.course.id === selectedStatusPoint.courseId);
  const pointStatus = status?.points.find((x) => x.id === selectedStatusPoint.pointId);
  if (!status || !pointStatus) return;
  const overlay = stEl('div', 'status-popup-overlay');
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      selectedStatusPoint = null;
      renderStatusDashboard();
    }
  });
  const panel = stEl('div', 'status-detail-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  const popupHead = stEl('div', 'status-popup-head');
  popupHead.appendChild(stEl('h3', '', (pointStatus.isIntro ? '인트로 · ' : (pointStatus.idx + 1) + '번 스팟 · ') + pointStatus.name));
  const popupCloseBtn = stEl('button', 'status-popup-close', '✕');
  popupCloseBtn.type = 'button';
  popupCloseBtn.title = '닫기';
  popupCloseBtn.setAttribute('aria-label', '세부현황 팝업 닫기');
  popupCloseBtn.addEventListener('click', () => {
    selectedStatusPoint = null;
    renderStatusDashboard();
  });
  const popupActions = stEl('div', 'status-popup-actions');
  const openScenarioBtn = stEl('button', 'secondary', '시나리오에서 열기');
  openScenarioBtn.type = 'button';
  openScenarioBtn.addEventListener('click', () => {
    selectedStatusPoint = null;
    selectedStatusCourseId = null;
    switchMainTab('scenario', status.course.id);
  });
  popupActions.appendChild(openScenarioBtn);
  const openTtsHeadBtn = stEl('button', 'secondary', 'TTS에서 열기');
  openTtsHeadBtn.type = 'button';
  openTtsHeadBtn.addEventListener('click', () => {
    selectedStatusPoint = null;
    selectedStatusCourseId = null;
    switchMainTab('tts', status.course.id);
  });
  popupActions.appendChild(openTtsHeadBtn);
  popupActions.appendChild(popupCloseBtn);
  popupHead.appendChild(popupActions);
  panel.appendChild(popupHead);
  panel.appendChild(stEl('div', 'status-sub',
    (status.course.title || status.course.id) + ' · 사진 ' + (pointStatus.hasPhoto ? '있음' : '없음')
    + ' · 좌표 ' + (pointStatus.coordsLabel || '없음')
    + ' · 코스 번역 ' + status.courseTranslations.map((x) => x.label + (x.done ? ' ✓' : ' ✕')).join(' ')));
  const grid = stEl('div', 'status-persona-grid');
  for (const persona of pointStatus.personas) {
    const card = stEl('div', 'status-persona-card');
    const head = stEl('div', 'st-badges');
    head.appendChild(stBadge(persona.label, ''));
    head.appendChild(stBadge(persona.scriptDone ? '시나리오 ✓ ' + persona.chars + '자' : '시나리오 없음',
      persona.scriptDone ? 'done' : 'miss'));
    head.appendChild(stBadge(persona.audioDone ? 'TTS ✓' : 'TTS 없음',
      persona.audioDone ? 'done' : 'miss'));
    head.appendChild(stBadge('TTS 모델 · ' + (persona.audioDone
      ? (persona.ttsModel || '정보 없음 (기존 생성분)')
      : '미생성'), ''));
    card.appendChild(head);
    if (persona.title) card.appendChild(stEl('div', '', persona.title));
    card.appendChild(stEl('div', 'excerpt',
      persona.scriptDone
        ? (persona.body.length > 220 ? persona.body.slice(0, 220) + '…' : persona.body)
        : '아직 시나리오가 없습니다.'));
    if (persona.audioDone) {
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = persona.audioUrl;
      card.appendChild(audio);
    }
    grid.appendChild(card);
  }
  if (pointStatus.walkNeeded) {
    for (const walkPersona of pointStatus.walkPersonas) {
      const card = stEl('div', 'status-persona-card');
      const head = stEl('div', 'st-badges');
      head.appendChild(stBadge('이동 멘트 · ' + walkPersona.label, ''));
      head.appendChild(stBadge(walkPersona.scriptDone ? '시나리오 ✓' : '시나리오 없음',
        walkPersona.scriptDone ? 'done' : 'miss'));
      head.appendChild(stBadge(walkPersona.audioDone ? 'TTS ✓' : 'TTS 없음',
        walkPersona.audioDone ? 'done' : 'miss'));
      head.appendChild(stBadge('TTS 모델 · ' + (walkPersona.audioDone
        ? (walkPersona.ttsModel || '정보 없음 (기존 생성분)')
        : '미생성'), ''));
      card.appendChild(head);
      if (walkPersona.title) card.appendChild(stEl('div', '', walkPersona.title));
      card.appendChild(stEl('div', 'excerpt', walkPersona.body || '이동 멘트 본문이 없습니다.'));
      if (walkPersona.audioDone) {
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.preload = 'none';
        audio.src = walkPersona.audioUrl;
        card.appendChild(audio);
      }
      grid.appendChild(card);
    }
  }
  panel.appendChild(grid);
  const langGrid = stEl('div', 'status-persona-grid');
  for (let langIdx = 0; langIdx < STATUS_LANGS.length; langIdx += 1) {
    const lang = pointStatus.translations[langIdx];
    const card = stEl('div', 'status-persona-card');
    const head = stEl('div', 'st-badges');
    head.appendChild(stBadge(lang.label + ' 번역', ''));
    head.appendChild(stBadge(lang.done ? '완료 ✓' : '번역 없음', lang.done ? 'done' : 'miss'));
    card.appendChild(head);
    if (lang.done) {
      if (lang.name) card.appendChild(stEl('div', '', lang.name));
      if (lang.address) card.appendChild(stEl('div', 'status-sub', lang.address));
      card.appendChild(stEl('div', 'excerpt',
        lang.summary
          ? (lang.summary.length > 220 ? lang.summary.slice(0, 220) + '…' : lang.summary)
          : '표시 문구 번역이 DB에 저장돼 있어요.'));
    } else {
      card.appendChild(stEl('div', 'excerpt', '아직 번역이 없습니다. 시나리오 생성에서 코스정보 칸과 외국어 항목을 선정해 [일괄생성]으로 만들 수 있어요.'));
    }
    langGrid.appendChild(card);
  }
  panel.appendChild(langGrid);
  const toolbar = stEl('div', 'toolbar');
  const manageBtn = stEl('button', 'secondary', '코스 관리에서 열기');
  manageBtn.type = 'button';
  manageBtn.addEventListener('click', () => {
    selectedStatusPoint = null;
    selectedStatusCourseId = null;
    switchMainTab('manage', status.course.id);
  });
  toolbar.appendChild(manageBtn);
  const closeBtn = stEl('button', 'secondary', '세부 항목 닫기');
  closeBtn.type = 'button';
  closeBtn.addEventListener('click', () => {
    selectedStatusPoint = null;
    renderStatusDashboard();
  });
  toolbar.appendChild(closeBtn);
  panel.appendChild(toolbar);
  overlay.appendChild(panel);
  statusDetail.appendChild(overlay);
}

// 코스명을 누르면 열리는 세부 스팟별 현황 팝업.
function renderStatusCoursePopup(statuses) {
  if (!selectedStatusCourseId) return;
  const status = statuses.find((x) => x.course.id === selectedStatusCourseId);
  if (!status) {
    selectedStatusCourseId = null;
    return;
  }
  const overlay = stEl('div', 'status-popup-overlay');
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      selectedStatusCourseId = null;
      selectedStatusPoint = null;
      renderStatusDashboard();
    }
  });
  const panel = stEl('div', 'status-detail-panel status-course-popup-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  const popupHead = stEl('div', 'status-popup-head');
  const headText = stEl('div');
  headText.appendChild(stEl('h3', '', status.course.title || status.course.id));
  headText.appendChild(stEl('div', 'status-sub',
    '세부 스팟별 현황 · 스팟 ' + status.spotCount + '개 · 페르소나·언어별 시나리오 수/TTS 수 (인트로 포함) · 스팟명을 누르면 세부현황'));
  popupHead.appendChild(headText);
  const popupCloseBtn = stEl('button', 'status-popup-close', '✕');
  popupCloseBtn.type = 'button';
  popupCloseBtn.title = '닫기';
  popupCloseBtn.setAttribute('aria-label', '스팟별 현황 팝업 닫기');
  popupCloseBtn.addEventListener('click', () => {
    selectedStatusCourseId = null;
    selectedStatusPoint = null;
    renderStatusDashboard();
  });
  popupHead.appendChild(popupCloseBtn);
  panel.appendChild(popupHead);
  panel.appendChild(renderStatusSpotTable(status));
  overlay.appendChild(panel);
  statusDetail.appendChild(overlay);
}

function renderStatusDashboard() {
  if (!statusTableWrap) return;
  const statuses = (coursesData || []).map(computeCourseStatus);
  updateStatusNote();
  statusTableWrap.innerHTML = '';
  statusDetail.innerHTML = '';
  if (!statuses.length) {
    statusTableWrap.appendChild(stEl('div', 'status-empty',
      '표시할 코스가 없습니다. 코스 로딩이 끝났는지 확인하거나 조회해 주세요.'));
    return;
  }
  const table = stEl('table', 'status-table status-main-table');
  table.appendChild(buildStatusMatrixHead([
    ['코스번호', 'status-number-head'], ['코스명', ''], ['스팟수', 'status-number-head'],
  ], true));
  const tbody = stEl('tbody');
  statuses.forEach((status, statusIdx) => {
    const row = stEl('tr', 'status-course-row');
    row.appendChild(stEl('td', 'status-number', String(statusIdx + 1)));
    const courseCell = stEl('td');
    const courseNameBtn = stEl('button', 'status-course-name',
      status.course.title || status.course.id);
    courseNameBtn.type = 'button';
    courseNameBtn.title = '세부 스팟별 현황 보기';
    courseNameBtn.addEventListener('click', async () => {
      await ensureCourseDetail(status.course.id);
      selectedStatusCourseId = status.course.id;
      selectedStatusPoint = null;
      renderStatusDashboard();
    });
    courseCell.appendChild(courseNameBtn);
    row.appendChild(courseCell);
    row.appendChild(stEl('td', 'status-number', String(status.spotCount)));
    const bundle = (coursesData || [])[statusIdx];
    const koCell = stEl('td', 'status-number status-divider tts-done', 'O');
    koCell.title = '코스정보 · 한국어 · 원문 있음';
    row.appendChild(koCell);
    STATUS_LANGS.forEach((lang) => {
      const missing = bundle ? courseInfoMissingFields(bundle, lang.key) : ['x'];
      const hasCore = Boolean(bundle?.course?.translations?.[lang.key]?.title);
      const state = missing.length === 0 ? 'O' : hasCore ? '△' : 'X';
      const cell = stEl('td',
        'status-number'
        + (state === 'O' ? ' tts-done' : state === '△' ? ' partial' : ' script-only'),
        state);
      cell.title = '코스정보 · ' + lang.label + ' · '
        + (state === 'O' ? '전 항목 번역 있음' : state === '△' ? '비어 있음: ' + missing.slice(0, 8).join(', ') : '핵심 번역 없음');
      row.appendChild(cell);
    });
    appendStatusMatrixCells(row, statusPersonaLangCounts(status));
    tbody.appendChild(row);
  });
  table.appendChild(tbody);
  statusTableWrap.appendChild(table);
  // 코스 팝업을 먼저, 스팟 세부 팝업을 그 위에 겹쳐 표시한다.
  renderStatusCoursePopup(statuses);
  renderStatusDetail(statuses);
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (selectedStatusPoint) {
    selectedStatusPoint = null;
    renderStatusDashboard();
  } else if (selectedStatusCourseId) {
    selectedStatusCourseId = null;
    renderStatusDashboard();
  }
});
if (statusRefreshBtn) {
  statusRefreshBtn.addEventListener('click', async () => {
    statusRefreshBtn.disabled = true;
    try {
      await loadCourses(courseSelect.value);
      renderStatusDashboard();
    } finally {
      statusRefreshBtn.disabled = false;
    }
  });
}

// 전 코스 일괄 번역: 코스 정보(표시 문구)만 번역한다. 해설 시나리오 본문은
// 제외하며, 본문 번역은 시나리오 화면 [일괄생성]으로 별도로 만든다.
// 코스·언어별로 기존 번역생성 API를 순차 호출하고, 한 번의 요청이 시간 제한에
// 걸려도 완료된 코스·언어는 이미 DB에 저장돼 있어, [이미 번역된 언어 건너뛰기]를
// 켠 채 다시 누르면 남은 것만 이어서 번역한다.
function translatedInfoFieldComplete(source, translated) {
  if (typeof source === 'string') {
    return !source.trim() || (typeof translated === 'string' && translated.trim().length > 0);
  }
  if (Array.isArray(source)) {
    // 원문이 빈 배열이면 번역할 내용이 없다. 모델이 빈 배열을 빼고 저장한
    // 기존 번역도 X로 남지 않게 완료로 본다.
    if (!source.length) return true;
    return Array.isArray(translated)
      && translated.length >= source.length
      && source.every((item, index) => translatedInfoFieldComplete(item, translated[index]));
  }
  if (source && typeof source === 'object') {
    return Object.keys(source)
      .every((key) => translatedInfoFieldComplete(source[key], translated?.[key]));
  }
  return true;
}

// 코스정보 번역이 비어 있는 항목을 사람이 읽는 이름으로 모은다.
// DB에 핵심 번역이 있어도 사진 설명·별칭 같은 보조 항목 하나가 비면
// 예전에는 X로만 보여 "번역이 있는데 없다"로 읽혔다. 부족 항목을
// 그대로 보여주고, 표시는 O(전부)·△(일부)·X(핵심 없음)로 나눈다.
const COURSE_INFO_FIELD_LABELS = {
  title: '코스명', subtitle: '부제', address: '주소', region: '지역',
  referenceBook: '참고도서', trailheadName: '출발지명', stampLabel: '스탬프명',
  name: '이름', designation: '지정', era: '시대', summary: '소개',
  approachCue: '접근 안내', imageCaption: '사진 설명', aliases: '별칭',
  checklist: '체크리스트', faqs: 'FAQ', scriptTitles: '해설 제목',
  walkingTitle: '이동 제목', label: '경로명', note: '경로 메모',
  question: '질문', answer: '답변',
  story: '이야기', kids: 'KIDS', architecture: '심층', travelogue: '답사기',
};

function collectMissingInfoFields(source, translated, path, out) {
  if (typeof source === 'string') {
    if (source.trim() && !(typeof translated === 'string' && translated.trim())) {
      out.push(path);
    }
    return;
  }
  if (Array.isArray(source)) {
    source.forEach((item, index) => {
      collectMissingInfoFields(
        item,
        Array.isArray(translated) ? translated[index] : undefined,
        path + ' ' + (index + 1),
        out
      );
    });
    return;
  }
  if (source && typeof source === 'object') {
    for (const key of Object.keys(source)) {
      const label = COURSE_INFO_FIELD_LABELS[key] || key;
      collectMissingInfoFields(
        source[key], translated?.[key], path ? path + ' ' + label : label, out);
    }
  }
}

function courseInfoTranslationSource(bundle) {
  const course = bundle?.course || {};
  const pointSource = (point) => {
    const scripts = point?.scripts || {};
    return {
      name: point?.name || '',
      address: point?.address || '',
      designation: point?.designation || '',
      era: point?.era || '',
      summary: point?.summary || '',
      approachCue: point?.approachCue || '',
      imageCaption: point?.imageCaption || '',
      aliases: Array.isArray(point?.aliases) ? point.aliases : [],
      checklist: (point?.checklist || []).map((item) => item?.text || ''),
      faqs: (point?.faqs || []).map((faq) => ({
        question: faq?.question || '',
        answer: faq?.answer || '',
      })),
      // 서버 번역 원본(spotTranslationSource)과 같은 기준. 비워 두면 해설
      // 제목 번역이 없어도 현황판이 O로 보여준다.
      scriptTitles: {
        story: scripts.story?.title || '',
        kids: scripts.kids?.title || '',
        architecture: scripts.architecture?.title || '',
        travelogue: scripts.travelogue?.title || '',
      },
      walkingTitle: point?.walkingInterlude?.title || '',
    };
  };
  const routePoints = bundle?.routePoints || course.routePoints || bundle?.intro?.routePoints || [];
  return {
    course: {
      title: course.title || '',
      address: course.address || '',
      subtitle: course.subtitle || '',
      region: course.region || '',
      referenceBook: course.referenceBook || '',
      trailheadName: course.trailheadName || '',
      stampLabel: course.stamp?.label || '',
    },
    intro: pointSource(bundle?.intro),
    stops: (bundle?.stops || []).map(pointSource),
    routePoints: routePoints.map((point) => ({
      label: point?.label || '',
      note: point?.note || '',
    })),
  };
}

function courseLanguageTranslated(bundle, code) {
  // 코스 정보(표시 문구) 기준: 원문이 있는 코스·인트로·스팟·경로 포인트
  // 필드가 해당 언어로 모두 번역돼 있어야 완료다. 해설 본문은 보지 않는다.
  if (!bundle?.course) return false;
  const source = courseInfoTranslationSource(bundle);
  const routePoints = bundle.routePoints || bundle.course.routePoints || bundle.intro?.routePoints || [];
  const translated = {
    course: bundle.course.translations?.[code] || {},
    intro: bundle.intro?.translations?.[code] || {},
    stops: (bundle.stops || []).map((stop) => stop.translations?.[code] || {}),
    routePoints: routePoints.map((point) => point.translations?.[code] || {}),
  };
  return translatedInfoFieldComplete(source, translated);
}

function courseInfoMissingLanguages(bundle) {
  if (!bundle?.course) return Object.keys(TRANSLATE_LANG_LABELS);
  return Object.keys(TRANSLATE_LANG_LABELS)
    .filter((code) => !courseLanguageTranslated(bundle, code));
}

function selectedCourseInfoLanguages() {
  if (!activeCourseBundle?.course?.id
      || courseInfoTranslationSelectedCourseId !== activeCourseBundle.course.id) return [];
  const missing = courseInfoMissingLanguages(activeCourseBundle);
  return missing.filter((code) => courseInfoTranslationSelectedLanguages.has(code));
}

function isCourseInfoTranslationSelected() {
  return selectedCourseInfoLanguages().length > 0;
}

// 코스 변경·번역 완료 뒤 선정 상태를 정리한다. 표시는 조회 결과 표의
// 코스정보 영·일·중·프 O/X 칸이 맡는다.
function renderCourseInfoTranslationStatus() {
  const courseId = activeCourseBundle?.course?.id || '';
  if (courseInfoTranslationSelectedCourseId !== courseId) {
    courseInfoTranslationSelectedCourseId = '';
    courseInfoTranslationSelectedLanguages = new Set();
    return;
  }
  const missing = new Set(courseInfoMissingLanguages(activeCourseBundle));
  courseInfoTranslationSelectedLanguages = new Set(
    [...courseInfoTranslationSelectedLanguages].filter((code) => missing.has(code))
  );
  if (!courseInfoTranslationSelectedLanguages.size) {
    courseInfoTranslationSelectedCourseId = '';
  }
}

// 스팟(인트로 포함) 단위 코스정보 원문·번역 쌍. 인트로 행은 코스·인트로·
// 경로 포인트까지, 스팟 행은 그 스팟 정보만 본다. 해설 본문은 제외한다.
function pointCourseInfoPair(pointObj, isIntro, code) {
  if (!activeCourseBundle?.course) return null;
  const source = courseInfoTranslationSource(activeCourseBundle);
  if (isIntro) {
    const routePoints = activeCourseBundle.routePoints
      || activeCourseBundle.course.routePoints
      || activeCourseBundle.intro?.routePoints || [];
    return {
      source: { course: source.course, intro: source.intro, routePoints: source.routePoints },
      translated: {
        course: activeCourseBundle.course.translations?.[code] || {},
        intro: activeCourseBundle.intro?.translations?.[code] || {},
        routePoints: routePoints.map((point) => point.translations?.[code] || {}),
      },
      // 인트로 행 핵심: 코스명·부제·인트로 이름이 번역돼 있으면 DB에
      // 코스정보 번역이 있는 것으로 본다.
      core: [
        [source.course.title, activeCourseBundle.course.translations?.[code]?.title],
        [source.course.subtitle, activeCourseBundle.course.translations?.[code]?.subtitle],
        [source.intro.name, activeCourseBundle.intro?.translations?.[code]?.name],
      ],
    };
  }
  const idx = (activeCourseBundle.stops || []).indexOf(pointObj);
  if (idx < 0) return null;
  return {
    source: source.stops[idx],
    translated: pointObj.translations?.[code] || {},
    // 스팟 행 핵심: 스팟명·소개.
    core: [
      [source.stops[idx].name, pointObj.translations?.[code]?.name],
      [source.stops[idx].summary, pointObj.translations?.[code]?.summary],
    ],
  };
}

// O: 전 항목 번역 있음. △: 핵심 번역은 DB에 있으나 일부 항목이 비어 있음
// (선정해 [일괄생성]하면 빈 항목만 채워진다). X: 핵심 번역이 없음.
function pointCourseInfoState(pointObj, isIntro, code) {
  const pair = pointCourseInfoPair(pointObj, isIntro, code);
  if (!pair) return 'X';
  if (translatedInfoFieldComplete(pair.source, pair.translated)) return 'O';
  const coreSource = pair.core.filter(([src]) => typeof src === 'string' && src.trim());
  const coreDone = coreSource.filter(
    ([, tr]) => typeof tr === 'string' && tr.trim()).length;
  return coreDone > 0 ? '△' : 'X';
}

function pointCourseInfoMissingFields(pointObj, isIntro, code) {
  const pair = pointCourseInfoPair(pointObj, isIntro, code);
  if (!pair) return [];
  const out = [];
  if (isIntro) {
    collectMissingInfoFields(pair.source.course, pair.translated.course, '코스', out);
    collectMissingInfoFields(pair.source.intro, pair.translated.intro, '인트로', out);
    pair.source.routePoints.forEach((point, index) => {
      collectMissingInfoFields(
        point, pair.translated.routePoints[index], '경로 ' + (index + 1), out);
    });
  } else {
    const idx = (activeCourseBundle.stops || []).indexOf(pointObj);
    collectMissingInfoFields(pair.source, pair.translated, '스팟 ' + (idx + 1), out);
  }
  return out;
}

// 코스 전체에서 그 언어로 비어 있는 코스정보 항목 (선정 로그용).
function courseInfoMissingFields(bundle, code) {
  if (!bundle?.course) return [];
  const source = courseInfoTranslationSource(bundle);
  const routePoints = bundle.routePoints || bundle.course.routePoints
    || bundle.intro?.routePoints || [];
  const out = [];
  collectMissingInfoFields(source.course, bundle.course.translations?.[code] || {}, '코스', out);
  collectMissingInfoFields(source.intro, bundle.intro?.translations?.[code] || {}, '인트로', out);
  (bundle.stops || []).forEach((stop, index) => {
    collectMissingInfoFields(
      source.stops[index], stop.translations?.[code] || {}, '스팟 ' + (index + 1), out);
  });
  source.routePoints.forEach((point, index) => {
    collectMissingInfoFields(
      point, routePoints[index]?.translations?.[code] || {}, '경로 ' + (index + 1), out);
  });
  return out;
}

function toggleCourseInfoLanguage(code) {
  if (!activeCourseBundle?.course?.id) return appendLog('! 코스를 먼저 선택하세요.');
  if (courseInfoTranslating || scenarioGenerating) {
    return appendLog('! 번역·생성이 이미 진행 중입니다.');
  }
  if (!courseInfoMissingLanguages(activeCourseBundle).includes(code)) {
    courseInfoStatusMessage = TRANSLATE_LANG_LABELS[code]
      + ' 코스정보는 전 항목 번역이 DB에 저장돼 있습니다.';
    renderTtsAndScenarios();
    return appendLog('[코스정보 번역현황] ' + TRANSLATE_LANG_LABELS[code]
      + ' 코스정보 번역이 DB에 저장돼 있습니다.');
  }
  courseInfoStatusMessage = '';
  const courseId = activeCourseBundle.course.id;
  if (courseInfoTranslationSelectedCourseId !== courseId) {
    courseInfoTranslationSelectedCourseId = courseId;
    courseInfoTranslationSelectedLanguages = new Set();
  }
  if (courseInfoTranslationSelectedLanguages.has(code)) {
    courseInfoTranslationSelectedLanguages.delete(code);
    if (!courseInfoTranslationSelectedLanguages.size) {
      courseInfoTranslationSelectedCourseId = '';
    }
    appendLog('[코스정보 선정 해제] ' + TRANSLATE_LANG_LABELS[code]
      + ' 코스정보 번역 선정을 해제했습니다.');
  } else {
    courseInfoTranslationSelectedLanguages.add(code);
    const missingFields = courseInfoMissingFields(activeCourseBundle, code);
    const shown = missingFields.slice(0, 8).join(', ');
    appendLog('[코스정보 선정] ' + TRANSLATE_LANG_LABELS[code]
      + ' 코스정보 번역을 선정했습니다. DB에서 비어 있는 항목 '
      + missingFields.length + '개' + (shown ? ': ' + shown : '')
      + (missingFields.length > 8 ? ' 외 ' + (missingFields.length - 8) + '개' : '')
      + '. [일괄생성]을 누르면 코스정보만 번역해 DB에 저장합니다.');
  }
  renderTtsAndScenarios();
}

// 조회 결과 스팟명 다음 코스정보 영·일·중·프 O/△/X 칸.
// O 전부 번역, △ 핵심 번역은 있으나 일부 항목 비어 있음, X 핵심 번역 없음.
// 칸을 클릭하면 그 언어의 코스정보 번역이 선정/해제된다.
function courseInfoOxCells(pointObj, isIntro) {
  const selectedLangs = new Set(selectedCourseInfoLanguages());
  return OX_LANGS.slice(1).map((lang, i) => {
    const state = pointCourseInfoState(pointObj, isIntro, lang.key);
    // 선정은 언어 단위지만, 이미 번역된 O 칸까지 전부 강조하면 전체가
    // 선택된 것처럼 보인다. 보완이 필요한 △·X 칸만 강조한다.
    const selected = selectedLangs.has(lang.key) && state !== 'O';
    const td = document.createElement('td');
    td.className = 'query-value' + (i === 0 ? ' query-group-start' : '')
      + (state === 'X' ? ' state-miss' : state === '△' ? ' state-partial' : '')
      + (selected ? ' cell-selected' : '');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'query-value-btn';
    btn.textContent = state;
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    const label = '코스정보 · ' + lang.label;
    btn.setAttribute('aria-label', label + ' ' + btn.textContent + ' · 코스정보 번역 선정');
    const missingFields = state === 'O'
      ? [] : pointCourseInfoMissingFields(pointObj, isIntro, lang.key);
    const stateText = state === 'O'
      ? '전 항목 번역 있음'
      : state === '△'
        ? '핵심 번역 있음 · 비어 있는 항목: ' + missingFields.slice(0, 6).join(', ')
          + (missingFields.length > 6 ? ' 외 ' + (missingFields.length - 6) + '개' : '')
        : '핵심 번역 없음';
    btn.title = label + ' ' + stateText + ' · ' + btn.textContent
      + (state === 'O'
        ? ''
        : selected
          ? ' · 코스정보 번역 대상으로 선정됨 (다시 클릭하면 해제)'
          : ' · 클릭해 코스정보 번역 대상으로 선정');
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      toggleCourseInfoLanguage(lang.key);
    });
    td.appendChild(btn);
    return td;
  });
}

async function translateSelectedCourseInfo() {
  if (!isCourseInfoTranslationSelected()) return true;
  if (scenarioDirty) {
    courseInfoStatusMessage = '수정 중인 시나리오가 있어 코스정보 번역을 시작하지 않았습니다. '
      + '시나리오를 저장하거나 조회로 DB 내용을 불러온 뒤 다시 시도해 주세요.';
    updateOxSelectionSummary();
    appendLog('! 수정 중인 시나리오가 있어 코스정보 번역을 시작하지 않았습니다. '
      + '시나리오를 저장하거나 조회로 DB 내용을 불러온 뒤 다시 시도해 주세요.');
    return false;
  }
  const courseId = activeCourseBundle.course.id;
  const title = activeCourseBundle.course.title || courseId;
  const missing = selectedCourseInfoLanguages();
  courseInfoTranslating = true;
  courseInfoStatusMessage = translateLanguagesLabel(missing)
    + ' 코스정보 번역 중... 잠시 기다려 주세요.';
  updateOxSelectionSummary();
  renderCourseInfoTranslationStatus();
  setScenarioGeneratingUi();
  appendLog('[코스정보 번역생성] "' + title + '" ' + translateLanguagesLabel(missing)
    + ' 코스정보 번역 시작... (해설 본문 제외 · 언어별 순차 처리)');
  let savedCount = 0;
  let failedCount = 0;
  try {
    for (const code of missing) {
      appendLog('[코스정보 번역생성] "' + title + '" '
        + TRANSLATE_LANG_LABELS[code] + ' 번역 중...');
      try {
        const result = await postJson('api/courses/translate', {
          courseId,
          languages: [code],
          includeBodies: false,
        });
        const saved = result?.savedLanguages || result?.languages || [];
        const failures = result?.failedLanguages || [];
        if (saved.includes(code) && !failures.length) {
          savedCount += 1;
          appendLog('[코스정보 번역생성] "' + title + '" '
            + TRANSLATE_LANG_LABELS[code] + ' 완료 · DB 저장됨');
        } else {
          failedCount += 1;
          appendTranslationResultLog(result, [code],
            '코스정보 칸을 선정한 채 [일괄생성]을 다시 눌러 이어서 진행해 주세요.');
        }
      } catch (e) {
        failedCount += 1;
        appendLog('! [코스정보 번역생성] "' + title + '" '
          + TRANSLATE_LANG_LABELS[code] + ' 실패: ' + e.message
          + ' — 완료분은 저장됐으니 다시 눌러 이어서 진행해 주세요.');
      }
    }
  } finally {
    courseInfoTranslating = false;
    setScenarioGeneratingUi();
  }
  appendLog('[코스정보 번역생성 종료] 완료 ' + savedCount + '개 언어'
    + (failedCount ? ' · 실패 ' + failedCount + '개 언어(다시 누르면 이어서 진행)' : ''));
  await loadCourses(courseId);
  // 조회 화면에서 바로 결과를 알 수 있게 남은 빈 항목까지 표시한다.
  const remaining = missing.flatMap((code) => courseInfoMissingFields(activeCourseBundle, code)
    .map((field) => TRANSLATE_LANG_LABELS[code] + ' ' + field));
  courseInfoStatusMessage = remaining.length
    ? '코스정보 번역 ' + (failedCount ? '일부 실패' : '저장됨')
      + ' · 아직 비어 있는 항목 ' + remaining.length + '개: '
      + remaining.slice(0, 6).join(', ')
      + (remaining.length > 6 ? ' 외 ' + (remaining.length - 6) + '개' : '')
      + ' · 선정한 채 [일괄생성]을 다시 누르면 이어서 채웁니다.'
    : translateLanguagesLabel(missing) + ' 코스정보 번역 완료 · 전 항목 O입니다.';
  renderTtsAndScenarios();
  return failedCount === 0 && !remaining.length;
}

const statusTranslateAllBtn = document.getElementById('statusTranslateAllBtn');
if (statusTranslateAllBtn) {
  statusTranslateAllBtn.addEventListener('click', async () => {
    const skipExisting = document.getElementById('statusTranslateSkipExisting')?.checked !== false;
    statusTranslateAllBtn.disabled = true;
    if (statusRefreshBtn) statusRefreshBtn.disabled = true;
    try {
      if (!coursesData.length) await loadCourses(courseSelect.value);
      const langCodes = Object.keys(TRANSLATE_LANG_LABELS);
      const jobs = [];
      let skipped = 0;
      for (const bundle of coursesData) {
        for (const code of langCodes) {
          if (skipExisting && courseLanguageTranslated(bundle, code)) {
            skipped += 1;
          } else {
            jobs.push({ bundle, code });
          }
        }
      }
      if (!jobs.length) {
        appendLog('[전 코스 번역생성] 번역할 항목이 없습니다. 전 코스 '
          + coursesData.length + '개 · 영·일·중·프 번역이 이미 DB에 저장돼 있습니다.');
        return;
      }
      const overwriteNote = skipExisting
        ? '이미 번역된 언어 ' + skipped + '개는 건너뜁니다.'
        : '이미 번역된 언어도 다시 번역해 덮어씁니다.';
      if (!(await showConfirmModal('전 코스 ' + coursesData.length + '개의 코스 정보만 영·일·중·프로 번역해 DB에 저장할까요? (해설 시나리오 본문 제외)\\n'
        + '대상 ' + jobs.length + '개(코스×언어) · ' + overwriteNote + '\\n'
        + '언어별 순차 처리라 오래 걸릴 수 있고, 중간에 멈춰도 완료분은 저장되며 다시 누르면 이어서 진행됩니다.',
        { title: '전 코스 번역생성', confirmLabel: '번역생성' }))) {
        appendLog('[전 코스 번역생성] 취소했습니다.');
        return;
      }
      appendLog('[전 코스 번역생성] 시작 · 전 코스 ' + coursesData.length + '개, 대상 '
        + jobs.length + '개(코스×언어)' + (skipped ? ', 건너뜀 ' + skipped + '개' : ''));
      let done = 0;
      let failed = 0;
      for (const [index, job] of jobs.entries()) {
        const title = job.bundle.course.title || job.bundle.course.id;
        appendLog('[전 코스 번역생성 ' + (index + 1) + '/' + jobs.length + '] "'
          + title + '" ' + TRANSLATE_LANG_LABELS[job.code] + ' 번역 중...');
        try {
          const result = await postJson('api/courses/translate', {
            courseId: job.bundle.course.id,
            languages: [job.code],
            includeBodies: false,
          });
          const saved = result?.savedLanguages || result?.languages || [];
          const failures = result?.failedLanguages || [];
          if (saved.includes(job.code) && !failures.length) {
            done += 1;
            appendLog('[전 코스 번역생성] "' + title + '" '
              + TRANSLATE_LANG_LABELS[job.code] + ' 완료 · DB 저장됨');
          } else {
            failed += 1;
            appendTranslationResultLog(result, [job.code],
              '완료분은 저장됐으니 [전 코스 번역생성]을 다시 눌러 이어서 진행해 주세요.');
          }
        } catch (e) {
          failed += 1;
          appendLog('! [전 코스 번역생성] "' + title + '" '
            + TRANSLATE_LANG_LABELS[job.code] + ' 실패: ' + e.message
            + ' — 완료분은 저장됐으니 다시 눌러 이어서 진행해 주세요.');
        }
      }
      appendLog('[전 코스 번역생성] 종료 · 완료 ' + done + '개'
        + (skipped ? ', 건너뜀 ' + skipped + '개' : '')
        + (failed ? ', 실패 ' + failed + '개(다시 누르면 이어서 진행)' : ''));
      await loadCourses(courseSelect.value);
      renderStatusDashboard();
    } finally {
      statusTranslateAllBtn.disabled = false;
      if (statusRefreshBtn) statusRefreshBtn.disabled = false;
    }
  });
}
// ================= 탭 1: 코스 생성 =================
function refreshCreateMap(fitTrigger = false, rebuildRouteList = true) {
  if (!Array.isArray(createState.routePoints)) createState.routePoints = [];
  if (rebuildRouteList) {
    renderRoutePointsEditor(createRoutePointsList, createState.routePoints, createState.spots, (needListRebuild) => {
      refreshCreateMap(false, needListRebuild);
    });
  }

  renderInteractiveCourseMap({
    key: 'create',
    canvasEl: createMapCanvas,
    badgeEl: createMapEngineBadge,
    statsBadgeEl: createWalkStatsBadge,
    noticeEl: createMapNotice,
    overrideValue: createMapEngineOverride.value,
    regionText: createRegionInput.value,
    spots: createState.spots,
    routePoints: createState.routePoints,
    isAddMode: createClickAddMode,
    fitTrigger,
    onAddRoutePointAt: (lat, lng) => {
      createState.routePoints.push(makeRoutePoint(createState.routePoints.length, lat, lng, createState.spots));
      refreshCreateMap(false, true);
    },
    onMoveSpotAt: (idx, lat, lng) => {
      if (!createState.spots[idx]) return;
      createState.spots[idx].lat = lat;
      createState.spots[idx].lng = lng;
      renderCreateSpots();
      refreshCreateMap(false, false);
    },
    onMoveRoutePointAt: (idx, lat, lng) => {
      if (!createState.routePoints[idx]) return;
      createState.routePoints[idx].lat = lat;
      createState.routePoints[idx].lng = lng;
      refreshCreateMap(false, true);
    },
  });
}

createMapEngineOverride.addEventListener('change', () => refreshCreateMap(true, false));
createRegionInput.addEventListener('input', () => {
  syncRegionCategorySelectFromRegionText(createRegionInput, createRegionCategoryInput);
  refreshCreateMap(false, false);
});
createFitMapBtn.addEventListener('click', () => refreshCreateMap(true, false));

createClickAddModeBtn.addEventListener('click', () => {
  createClickAddMode = !createClickAddMode;
  createClickAddModeBtn.className = createClickAddMode ? 'active-toggle' : 'secondary';
  createClickAddModeBtn.textContent = '📍 지도 클릭으로 경로 포인트 추가: ' + (createClickAddMode ? 'ON' : 'OFF');
  refreshCreateMap(false, false);
});

createAddRoutePtBtn.addEventListener('click', () => {
  const sLen = createState.spots.length;
  let newLat = 35.2112;
  let newLng = 129.0834;
  let defaultAfterOrder = sLen;

  if (sLen >= 2) {
    const a = createState.spots[sLen - 2];
    const b = createState.spots[sLen - 1];
    newLat = (Number(a.lat) + Number(b.lat)) / 2;
    newLng = (Number(a.lng) + Number(b.lng)) / 2;
    defaultAfterOrder = sLen - 1;
  } else if (sLen === 1) {
    newLat = Number(createState.spots[0].lat) + 0.0008;
    newLng = Number(createState.spots[0].lng) + 0.0009;
    defaultAfterOrder = 1;
  }

  createState.routePoints.push(
    makeRoutePoint(createState.routePoints.length, newLat, newLng, createState.spots, '', '', defaultAfterOrder)
  );
  refreshCreateMap(false, true);
});

createUseCoverAsStampBtn.addEventListener('click', () => {
  const coverUrl = createState.coverImageUrl || DEFAULT_COURSE_COVER;
  createState.stamp = { ...(createState.stamp || {}), imageUrl: coverUrl };
  updatePreviewImage(createStampPreview, coverUrl, DEFAULT_COURSE_COVER);
});

function syncCreateFromInputs() {
  createState.title = createTitleInput.value.trim();
  const rawId = createIdInput.value.trim();
  createState.id = rawId ? slugifyCourseId(rawId) : slugifyCourseId(createState.title);
  if (rawId && createState.id !== rawId) createIdInput.value = createState.id;
  createState.subtitle = createSubtitleInput.value.trim();
  createState.region = createRegionInput.value.trim() || '부산';
  createState.regionCategory = normalizeStudioRegionCategory(
    createRegionCategoryInput.value, createState.region, createState.title);
  createState.themes = getCheckedThemes('createTheme');
  createState.theme = createState.themes.join(',');
  createState.difficulty = normalizeStudioDifficulty(createDifficultyInput.value);
  createState.totalWalkMinutes = Number(createWalkMinutesInput.value) || 60;
  createState.coverImageUrl = createState.coverImageUrl || DEFAULT_COURSE_COVER;
  createState.stamp = { ...(createState.stamp || {}), imageUrl: createState.stamp?.imageUrl || createState.coverImageUrl };
}

function selectCreateCoverUrl(url) {
  createState.coverImageUrl = url;
  updatePreviewImage(createCoverPreview, url, DEFAULT_COURSE_COVER);
}

async function loadMoreCreateCoverCandidates() {
  syncCreateFromInputs();
  const q = ((createState.region ? createState.region + ' ' : '') + (createState.title || '문화유산')).trim();
  const result = await fetchMorePhotoCandidates(
    { query: q, name: createState.title, region: createState.region, summary: createState.subtitle },
    createState.coverCandidates,
    createState.shownCoverUrls || []
  );
  createState.shownCoverUrls = result.shown;
  return result;
}

function applyCreateStateToInputs() {
  createTitleInput.value = createState.title || '';
  createIdInput.value = createState.id || '';
  createSubtitleInput.value = createState.subtitle || '';
  createRegionInput.value = createState.region || '부산 동래구';
  createState.regionCategory = normalizeStudioRegionCategory(
    createState.regionCategory, createState.region, createState.title);
  createRegionCategoryInput.value = createState.regionCategory;
  createState.themes = setCheckedThemes('createTheme', createState.themes ?? createState.theme, createState.title);
  createState.theme = createState.themes.join(',');
  createState.difficulty = createState.difficulty
    ? normalizeStudioDifficulty(createState.difficulty)
    : inferStudioDifficulty(createState.totalWalkMinutes);
  createDifficultyInput.value = createState.difficulty;
  createWalkMinutesInput.value = String(createState.totalWalkMinutes || 60);
  updatePreviewImage(createCoverPreview, createState.coverImageUrl || DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  updatePreviewImage(createStampPreview, createState.stamp?.imageUrl || createState.coverImageUrl || DEFAULT_COURSE_COVER, DEFAULT_COURSE_COVER);
  renderCandidatePicker(createCoverPickerWrap, createState.coverCandidates, createState.coverImageUrl, selectCreateCoverUrl, null, loadMoreCreateCoverCandidates);
  renderCreateSpots();
  refreshCreateMap(true, true);
}

function renderCreateSpots() {
  ensureDistinctSpotCoords(createState.spots, createState.trailheadLat || 35.2112, createState.trailheadLng || 129.0834);
  createSpotsList.innerHTML = '';
  createState.spots.forEach((sp, idx) => {
    createSpotsList.appendChild(
      createSpotEditorRow(
        sp,
        idx,
        createState.spots,
        createState.region,
        () => {
          createState.spots.splice(idx, 1);
          renderCreateSpots();
          refreshCreateMap(false, true);
        },
        () => refreshCreateMap(false, false),
        () => refreshCreateMap(false, true)
      )
    );
  });
}

createSearchCoverBtn.addEventListener('click', async () => {
  syncCreateFromInputs();
  const q = ((createState.region ? createState.region + ' ' : '') + (createState.title || '문화유산')).trim();
  createSearchCoverBtn.disabled = true;
  appendLog('[코스 실사 검색] "' + q + '" 후보 사진 조회 중...');
  try {
    // 이미 후보가 있으면 교체하지 않고 다음 10장을 이어 붙인다.
    if (createState.coverCandidates && createState.coverCandidates.length > 0) {
      const result = await loadMoreCreateCoverCandidates();
      if (result.exhausted) createState.coverCandidates._exhausted = true;
      renderCandidatePicker(createCoverPickerWrap, createState.coverCandidates, createState.coverImageUrl, selectCreateCoverUrl, result.found, loadMoreCreateCoverCandidates, { open: true });
      appendLog('[대표 사진 검색] 후보 ' + createState.coverCandidates.length + '장');
      return;
    }
    const found = await postJson('api/photo/search', {
      query: q,
      name: createState.title,
      region: createState.region,
      summary: createState.subtitle,
      excludeUrls: createState.shownCoverUrls || [],
    });
    createState.coverCandidates = found.candidates || [];
    createState.shownCoverUrls = [...new Set([
      ...(createState.shownCoverUrls || []),
      ...createState.coverCandidates.flatMap((c) => [c.url, c.thumbUrl]).filter(Boolean),
    ])];
    createSearchCoverBtn.textContent = '🌐 추가 검색';
    if (found.exhausted) appendLog('[대표 사진 검색] 더 이상 새로운 후보 사진이 없습니다.');
    if (!createState.coverImageUrl || createState.coverImageUrl === DEFAULT_COURSE_COVER) {
      createState.coverImageUrl = found.imageUrl;
      updatePreviewImage(createCoverPreview, found.imageUrl, DEFAULT_COURSE_COVER);
    }
    renderCandidatePicker(createCoverPickerWrap, createState.coverCandidates, createState.coverImageUrl, selectCreateCoverUrl, found, loadMoreCreateCoverCandidates, { open: true });
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    createSearchCoverBtn.disabled = false;
  }
});

createUploadCoverBtn.addEventListener('click', () => createCoverFileInput.click());
createEditCoverBtn.addEventListener('click', () => {
  openPhotoEditor({
    url: createState.coverImageUrl,
    title: '코스 대표 사진',
    kind: 'cover',
    folderPrefix: 'course-covers',
    fileName: 'course-cover-edited.jpg',
    onApply: selectCreateCoverUrl,
  });
});
createCoverFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  createUploadCoverBtn.disabled = true;
  try {
    const publicUrl = await uploadImageFileToServer(file, 'course-covers');
    createState.coverImageUrl = publicUrl;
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
  refreshCreateMap(false, true);
});

generateConceptOutlineBtn.addEventListener('click', async () => {
  const concept = conceptInput.value.trim();
  if (!concept) return appendLog('! 코스 컨셉을 먼저 입력해 주세요.');
  generateConceptOutlineBtn.disabled = true;
  const transportMode = conceptTransportSelect.value === 'walk-transport' ? 'walk-transport' : 'walk-only';
  appendLog('[컨셉 코스 생성] AI가 코스 초안, 좌표, 실사 사진을 생성하는 중... (이동 방식: '
    + (transportMode === 'walk-transport' ? '도보 + 교통수단 허용' : '도보만 · 교통수단 불허') + ')');
  try {
    const data = await postJson('api/course/outline', {
      concept,
      spotCount: Number(conceptSpotCountInput.value) || 4,
      transportMode,
      allowTransport: transportMode === 'walk-transport',
      model: conceptModelSelect.value,
    });
    const outline = data.outline;
    // 코스명은 사용자가 직접 쓴 값을 유지한다. AI가 만든 코스명은 부제로 들어간다.
    const manualTitle = createTitleInput.value.trim();
    const manualId = createIdInput.value.trim();
    const generatedSubtitle = String(outline.title || outline.subtitle || '').trim();
    const spotIdPrefix = slugifyCourseId(manualTitle || generatedSubtitle);
    const newId = manualId ? slugifyCourseId(manualId) : (manualTitle ? slugifyCourseId(manualTitle) : '');
    const mappedSpots = (outline.spots || []).map((s, idx) => {
      const spot = makeEmptySpot(
        spotIdPrefix + '-spot-' + (idx + 1),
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
      title: manualTitle,
      subtitle: generatedSubtitle,
      region: outline.region,
      regionCategory: normalizeStudioRegionCategory(outline.regionCategory, outline.region, generatedSubtitle),
      theme: outline.theme,
      themes: outline.themes ?? normalizeStudioThemes(outline.theme, generatedSubtitle),
      difficulty: outline.difficulty
        ? normalizeStudioDifficulty(outline.difficulty)
        : inferStudioDifficulty(outline.totalWalkMinutes),
      totalWalkMinutes: outline.totalWalkMinutes || 60,
      trailheadLat: mappedSpots[0]?.lat ?? 35.2112,
      trailheadLng: mappedSpots[0]?.lng ?? 129.0834,
      coverImageUrl: outline.coverImageUrl || mappedSpots[0]?.imageUrl || DEFAULT_COURSE_COVER,
      coverCandidates: [],
      routePoints: [],
      spots: mappedSpots,
    };
    applyCreateStateToInputs();
    appendLog('[컨셉 코스 생성 완료] 부제 "' + createState.subtitle + '" (스팟 ' + createState.spots.length
      + '개 · 지역 구분 ' + createState.regionCategory + ' · 강도 ' + createState.difficulty + ')');
    const routeCheck = outline.routeCheck || {};
    if (routeCheck.maxSegmentMeters) {
      appendLog('[동선 점검] 전체 이동 약 ' + (routeCheck.totalMeters / 1000).toFixed(1)
        + 'km · 가장 긴 구간 약 ' + (routeCheck.maxSegmentMeters / 1000).toFixed(1) + 'km');
    }
    if (transportMode === 'walk-only' && routeCheck.longSegmentCount > 0) {
      appendLog('! 도보만 코스인데 1.5km를 넘는 구간이 ' + routeCheck.longSegmentCount
        + '곳 있습니다. 코스관리 지도에서 스팟 교체나 순서 조정을 확인해 주세요.');
    }
    if (!manualTitle) {
      appendLog('! 코스명은 직접 작성해 주세요. AI 코스명은 부제에 넣었습니다.');
      createTitleInput.focus();
    }
  } catch (e) {
    appendLog('! 컨셉 코스 생성 오류: ' + e.message);
  } finally {
    generateConceptOutlineBtn.disabled = false;
  }
});

document.getElementById('resetCreateBtn').addEventListener('click', () => {
  createState = createFreshCreateState();
  conceptInput.value = '';
  conceptTransportSelect.value = 'walk-only';
  applyCreateStateToInputs();
});

function buildCourseSavePayload({ id, title, subtitle, region, regionCategory, theme, themes, difficulty, totalWalkMinutes, coverImageUrl, stamp, spots, routePoints, intro, translations }) {
  ensureDistinctSpotCoords(spots, 35.2112, 129.0834);
  const maxSpotOrder = spots.length;
  const cleanRoutePoints = (Array.isArray(routePoints) ? routePoints : []).map((rp, idx) => ({
    id: rp.id || ('rp-' + (idx + 1)),
    label: (rp.label || ('경로 포인트 ' + (idx + 1))).trim(),
    note: (rp.note || '').trim(),
    lat: Number(Number(rp.lat).toFixed(6)),
    lng: Number(Number(rp.lng).toFixed(6)),
    insertAfterSpotOrder: Math.max(
      0,
      Math.min(maxSpotOrder, Math.floor(Number(rp.insertAfterSpotOrder ?? maxSpotOrder)))
    ),
    ...(rp.translations ? { translations: rp.translations } : {}),
  }));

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

  const firstLat = normalizedStops[0]?.coords?.latitude ?? cleanRoutePoints[0]?.lat ?? 35.2112;
  const firstLng = normalizedStops[0]?.coords?.longitude ?? cleanRoutePoints[0]?.lng ?? 129.0834;

  return {
    course: {
      id,
      title,
      subtitle: (subtitle || '').trim(),
      region: (region || '부산').trim(),
      regionCategory: normalizeStudioRegionCategory(regionCategory, region, title),
      theme: joinStudioThemes(themes ?? theme, title),
      themes: normalizeStudioThemes(themes ?? theme, title),
      difficulty: normalizeStudioDifficulty(difficulty),
      coverImageUrl: (coverImageUrl || '').trim() || DEFAULT_COURSE_COVER,
      totalWalkMinutes: Number(totalWalkMinutes) || 60,
      stamp: stamp || { label: (title || '코스') + ' 완주', icon: '✦', color: '#2563EB', imageUrl: (coverImageUrl || '').trim() || DEFAULT_COURSE_COVER },
      trailheadName: normalizedStops[0]?.name || title,
      trailheadCoords: { latitude: firstLat, longitude: firstLng },
      routePoints: cleanRoutePoints,
      ...(translations ? { translations } : {}),
    },
    routePoints: cleanRoutePoints,
    intro: {
      ...(intro || {
        id: id + '-intro',
        name: title + ' 인트로',
        scripts: { story: { title: title + ' 안내', body: ((subtitle || title).trim()) + ' 도보 해설을 시작합니다.' } },
      }),
      routePoints: cleanRoutePoints,
    },
    stops: normalizedStops,
  };
}

async function saveNewCourse(goNextTab = '') {
  syncCreateFromInputs();
  if (!createState.title) return appendLog('! 코스명을 입력해 주세요.');
  const payload = buildCourseSavePayload(createState);
  // 코스만들기 저장은 저장만 한다. 번역은 시나리오 생성에서 코스정보 칸을
  // 선정해 [일괄생성]으로 만든다.
  appendLog('[DB 코스 저장] "' + payload.course.title + '" 저장 중...');
  try {
    await postJson('api/courses/save', payload);
    appendLog('[DB 코스 저장 완료] ' + payload.course.title + ' (스팟 ' + payload.stops.length + '개, 경로포인트 ' + payload.routePoints.length + '개)');
    await loadCourses(payload.course.id);
    if (goNextTab) switchMainTab(goNextTab, payload.course.id);
  } catch (e) {
    appendLog('! 코스 DB 저장 오류: ' + e.message);
  }
}

document.getElementById('saveNewCourseBtn').addEventListener('click', () => saveNewCourse(''));

// ================= 공통 스팟 좌표/실사 사진 편집 행 =================
function createSpotEditorRow(sp, idx, spotsArray, regionContext, onRemove, onCoordChange, onNameChange, onInsert, displayMode = 'default') {
  if (!Array.isArray(sp.photoCandidates)) sp.photoCandidates = [];
  const box = document.createElement('div');
  box.className = displayMode === 'manage' ? 'spot-item manage-spot-item' : 'spot-item';

  const top = document.createElement('div');
  top.className = 'spot-header';
  const titleSpan = document.createElement('strong');
  function updateSpotTitle() {
    titleSpan.textContent = '스팟 ' + (idx + 1) + ' · ' + ((sp.name || '').trim() || '이름 없음');
  }
  updateSpotTitle();

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'danger';
  delBtn.textContent = '삭제';
  delBtn.disabled = spotsArray.length <= 1;
  delBtn.addEventListener('click', onRemove);
  if (displayMode === 'manage' && typeof onInsert === 'function') {
    const insertBtn = document.createElement('button');
    insertBtn.type = 'button';
    insertBtn.className = 'secondary spot-insert-btn';
    insertBtn.textContent = '+ 스팟 추가';
    insertBtn.addEventListener('click', onInsert);
    const actions = document.createElement('div');
    actions.className = 'spot-header-actions';
    actions.append(insertBtn, delBtn);
    top.append(titleSpan, actions);
  } else {
    top.append(titleSpan, delBtn);
  }

  const g = document.createElement('div');
  g.className = 'grid-2';

  const makeTextInp = (placeholder, key) => {
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.placeholder = placeholder;
    inp.value = sp[key] || '';
    inp.addEventListener('input', (e) => {
      sp[key] = e.target.value;
      if (key === 'name') {
        updateSpotTitle();
        if (typeof onNameChange === 'function') onNameChange();
      }
    });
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
      if (typeof onCoordChange === 'function') onCoordChange();
    });
    return inp;
  };

  // 좌표(위도·경도)는 한 줄에 나란히 표시한다.
  const coordRow = document.createElement('div');
  coordRow.className = 'spot-coord-row';
  const coordLabel = document.createElement('span');
  coordLabel.className = 'spot-coord-label';
  coordLabel.textContent = '좌표';
  coordRow.append(
    coordLabel,
    makeCoordInp('위도 (lat)', 'lat'),
    makeCoordInp('경도 (lng)', 'lng')
  );

  g.append(
    makeTextInp('스팟명 (예: 동래읍성 북문)', 'name'),
    makeTextInp('시대 (예: 조선 후기)', 'era'),
    makeTextInp('스팟 핵심 요약/특징', 'summary'),
    makeTextInp('현장 관람 포인트', 'approachCue'),
    coordRow
  );

  const photoRow = document.createElement('div');
  photoRow.className = 'photo-row';

  const previewImg = document.createElement('img');
  previewImg.className = 'thumb';
  previewImg.alt = (sp.name || ('스팟 ' + (idx + 1))) + ' 사진';
  updatePreviewImage(previewImg, sp.imageUrl, makeDefaultSpotPhoto(idx, sp.name));

  const pickerWrap = document.createElement('div');
  pickerWrap.className = 'photo-picker-wrap hidden';

  if (sp._origImageUrl === undefined) sp._origImageUrl = sp.originalImageUrl || sp.imageUrl || '';
  if (sp._origPocketUrl === undefined) sp._origPocketUrl = sp.pocketOriginalImageUrl || sp.pocketImageUrl || sp.imageUrl || '';
  if (sp._origSearchUrl === undefined) sp._origSearchUrl = sp.searchOriginalImageUrl || sp.searchImageUrl || sp.imageUrl || '';
  if (!sp.searchImageUrl) sp.searchImageUrl = sp.imageUrl || '';
  if (!sp.pocketImageUrl) sp.pocketImageUrl = sp.imageUrl || '';
  const spotRatioPreviews = makeRatioPreviews(
    [
      { key: 'search', getUrl: () => sp.searchImageUrl || sp.imageUrl, getOriginal: () => sp._origSearchUrl, onApply: (url) => { sp.searchImageUrl = url; if (!url.includes('-edited')) { sp._origSearchUrl = url; sp.searchOriginalImageUrl = url; } else if (sp._origSearchUrl) sp.searchOriginalImageUrl = sp._origSearchUrl; spotRatioPreviews.sync(); } },
      {
        key: 'pocket',
        getUrl: () => sp.pocketImageUrl || sp.imageUrl,
        getOriginal: () => sp._origPocketUrl,
        onApply: (url) => { sp.pocketImageUrl = url; sp.pocketOriginalImageUrl = sp._origPocketUrl || url; spotRatioPreviews.sync(); },
      },
      { key: 'scenery', getUrl: () => sp.imageUrl, getOriginal: () => sp._origImageUrl, onApply: (url) => { sp.imageUrl = url; if (!url.includes('-edited')) { sp._origImageUrl = url; sp.originalImageUrl = url; } else if (sp._origImageUrl) sp.originalImageUrl = sp._origImageUrl; spotRatioPreviews.sync(); } },
    ],
    () => ({
      title: (sp.name || ('스팟 ' + (idx + 1))).trim(),
      kind: 'spot',
      folderPrefix: 'spot-photos',
      fileName: 'spot-' + (idx + 1) + '-edited.jpg',
      fallback: makeDefaultSpotPhoto(idx, sp.name),
    }),
  );
  function selectSpotPhotoUrl(chosenUrl) {
    // 기본사진(검색·업로드 선택)이 정해지면 코스검색·풍경·포켓 모두
    // 그 사진을 기본으로 삼고, 각 비율 편집(리사이징)만 따로 적용한다.
    sp.searchImageUrl = chosenUrl;
    sp.imageUrl = chosenUrl;
    sp.pocketImageUrl = chosenUrl;
    if (!chosenUrl.includes('-edited')) {
      sp._origSearchUrl = chosenUrl; sp.searchOriginalImageUrl = chosenUrl;
      sp._origImageUrl = chosenUrl; sp.originalImageUrl = chosenUrl;
      sp._origPocketUrl = chosenUrl; sp.pocketOriginalImageUrl = chosenUrl;
    }
    updatePreviewImage(previewImg, chosenUrl, makeDefaultSpotPhoto(idx, sp.name));
    spotRatioPreviews.sync();
  }

  async function loadMoreSpotCandidates() {
    const spotLabel = (sp.name || ('스팟 ' + (idx + 1))).trim();
    const result = await fetchMorePhotoCandidates(
      {
        name: spotLabel,
        region: regionContext || '',
        era: sp.era || '',
        summary: sp.summary || '',
        approachCue: sp.approachCue || '',
      },
      sp.photoCandidates,
      sp.shownPhotoUrls || []
    );
    sp.shownPhotoUrls = result.shown;
    return result;
  }

  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.className = 'emerald';
  searchBtn.textContent = '검색';
  let searchAttempt = 0;
  searchBtn.addEventListener('click', async () => {
    const spotLabel = (sp.name || ('스팟 ' + (idx + 1))).trim();
    searchAttempt += 1;
    searchBtn.disabled = true;
    appendLog('[썸네일 검색] "' + spotLabel + '" 후보 사진 조회 중...');
    try {
      if (sp.photoCandidates && sp.photoCandidates.length > 0) {
        const result = await loadMoreSpotCandidates();
        if (result.exhausted) sp.photoCandidates._exhausted = true;
        renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl, result.found, loadMoreSpotCandidates, { open: true });
        appendLog('[썸네일 검색 완료] "' + spotLabel + '" 후보 ' + sp.photoCandidates.length + '장');
        return;
      }
      const found = await postJson('api/photo/search', {
        name: spotLabel,
        region: regionContext || '',
        era: sp.era || '',
        summary: sp.summary || '',
        approachCue: sp.approachCue || '',
        excludeUrls: sp.shownPhotoUrls || [],
      });
      sp.photoCandidates = found.candidates || [];
      sp.shownPhotoUrls = [...new Set([
        ...(sp.shownPhotoUrls || []),
        ...sp.photoCandidates.flatMap((c) => [c.url, c.thumbUrl]).filter(Boolean),
      ])];
      searchBtn.textContent = '검색';
      if (found.exhausted) appendLog('[썸네일 검색] 더 이상 새로운 후보 사진이 없습니다.');
      if (!sp.imageUrl || sp.imageUrl.startsWith('data:image/svg+xml')) selectSpotPhotoUrl(found.imageUrl);
      renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl, found, loadMoreSpotCandidates, { open: true });
      appendLog('[썸네일 검색 완료] "' + spotLabel + '" 후보 ' + sp.photoCandidates.length + '장');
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
  upBtn.textContent = '업로드';
  upBtn.addEventListener('click', () => fileInp.click());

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

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'secondary';
  editBtn.textContent = '편집';
  editBtn.addEventListener('click', () => {
    openPhotoEditor({
      url: sp.imageUrl,
      title: (sp.name || ('스팟 ' + (idx + 1))).trim(),
      kind: 'spot',
      folderPrefix: 'spot-photos',
      fileName: 'spot-' + (idx + 1) + '-edited.jpg',
      onApply: selectSpotPhotoUrl,
    });
  });

  const photoActions = document.createElement('div');
  photoActions.className = 'photo-overlay-actions';
  photoActions.append(searchBtn, upBtn, editBtn);
  const photoOverlay = document.createElement('div');
  photoOverlay.className = displayMode === 'manage' ? 'photo-overlay-wrap' : 'photo-overlay-wrap spot-photo-overlay';
  photoOverlay.append(previewImg);
  const searchFrame = spotRatioPreviews.querySelector('.ratio-preview.search .photo-overlay-wrap');
  if (searchFrame) {
    photoActions.addEventListener('click', (e) => e.stopPropagation());
    searchFrame.appendChild(photoActions);
  } else {
    photoOverlay.append(photoActions);
  }
  if (displayMode === 'manage') photoOverlay.style.display = 'none';
  photoRow.append(spotRatioPreviews);
  photoRow.append(fileInp);
  if (displayMode === 'manage') {
    const split = document.createElement('div');
    split.className = 'manage-spot-split';
    const visual = document.createElement('div');
    visual.className = 'manage-spot-visual';
    const info = document.createElement('div');
    info.className = 'manage-spot-info';
    visual.append(photoOverlay, photoRow);
    info.append(g, pickerWrap);
    split.append(visual, info);
    box.append(top, split);
  } else {
    box.append(top, g, photoRow, photoOverlay, pickerWrap);
  }
  if (sp.photoCandidates.length > 0) {
    renderCandidatePicker(pickerWrap, sp.photoCandidates, sp.imageUrl, selectSpotPhotoUrl, null, loadMoreSpotCandidates);
  }
  return box;
}


// ================= 코스관리 포인트 네비게이션 =================
// 지도 아래 네비게이션 바(이전/다음·포인트 칩)로 이동하면 오른쪽 프레임에
// 해당 스팟(또는 경로 포인트)만 표시한다. 지도는 고정하고 스팟만 이동한다.
function manageWaypoints() {
  if (!editingBundle) return [];
  if (!Array.isArray(editingBundle.routePoints)) editingBundle.routePoints = [];
  return buildOrderedWaypoints(editingBundle.stops, editingBundle.routePoints);
}

function resolveManageSelection(waypoints) {
  if (!Array.isArray(waypoints) || waypoints.length === 0) return null;
  let idx = waypoints.findIndex((w) => w.kind === manageSelectedPoint.kind
    && (w.kind === 'spot' ? w.spotIdx === manageSelectedPoint.spotIdx : w.routeIdx === manageSelectedPoint.routeIdx));
  if (idx < 0) idx = Math.max(0, Math.min(waypoints.length - 1, manageSelectedNavIndex));
  manageSelectedNavIndex = idx;
  const waypoint = waypoints[idx];
  manageSelectedPoint = {
    kind: waypoint.kind,
    spotIdx: waypoint.kind === 'spot' ? waypoint.spotIdx : -1,
    routeIdx: waypoint.kind === 'route' ? waypoint.routeIdx : -1,
  };
  return { waypoint, index: idx, total: waypoints.length };
}

function setManageSelection(kind, idx) {
  manageSelectedPoint = {
    kind,
    spotIdx: kind === 'spot' ? idx : -1,
    routeIdx: kind === 'route' ? idx : -1,
  };
  const waypoints = manageWaypoints();
  const navIdx = waypoints.findIndex((w) => w.kind === kind
    && (kind === 'spot' ? w.spotIdx === idx : w.routeIdx === idx));
  if (navIdx >= 0) manageSelectedNavIndex = navIdx;
}

function manageWaypointTitle(waypoint) {
  if (!waypoint || !editingBundle) return '';
  if (waypoint.kind === 'spot') {
    const sp = editingBundle.stops[waypoint.spotIdx];
    return (waypoint.spotIdx + 1) + '. ' + ((sp && sp.name) || ('스팟 ' + (waypoint.spotIdx + 1)));
  }
  const rp = editingBundle.routePoints[waypoint.routeIdx];
  return 'P' + (waypoint.routeIdx + 1) + ' ' + ((rp && rp.label) || ('경로 포인트 ' + (waypoint.routeIdx + 1)));
}

function renderManageNavBar() {
  if (!managePointNavBar) return;
  managePointNavBar.innerHTML = '';
  const waypoints = manageWaypoints();
  const sel = resolveManageSelection(waypoints);
  if (!sel) {
    const empty = document.createElement('div');
    empty.className = 'meta';
    empty.textContent = '표시할 포인트가 없습니다.';
    managePointNavBar.appendChild(empty);
    return;
  }

  const main = document.createElement('div');
  main.className = 'point-nav-main';

  const prevBtn = document.createElement('button');
  prevBtn.type = 'button';
  prevBtn.className = 'secondary point-nav-btn';
  prevBtn.textContent = '‹ 이전';
  prevBtn.disabled = sel.index <= 0;
  prevBtn.addEventListener('click', () => selectManageWaypoint(sel.index - 1));

  const center = document.createElement('div');
  center.className = 'point-nav-center';
  const titleEl = document.createElement('div');
  titleEl.className = 'point-nav-title';
  titleEl.textContent = manageWaypointTitle(sel.waypoint);
  titleEl.title = titleEl.textContent;
  center.append(titleEl);

  const nextBtn = document.createElement('button');
  nextBtn.type = 'button';
  nextBtn.className = 'secondary point-nav-btn';
  nextBtn.textContent = '다음 ›';
  nextBtn.disabled = sel.index >= sel.total - 1;
  nextBtn.addEventListener('click', () => selectManageWaypoint(sel.index + 1));

  main.append(prevBtn, center, nextBtn);
  managePointNavBar.appendChild(main);

  const chips = document.createElement('div');
  chips.className = 'point-nav-chips';
  waypoints.forEach((w, i) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'point-nav-chip' + (w.kind === 'route' ? ' route' : '') + (i === sel.index ? ' active' : '');
    chip.textContent = w.kind === 'spot' ? String(w.spotIdx + 1) : 'P' + (w.routeIdx + 1);
    chip.title = manageWaypointTitle(w);
    chip.setAttribute('aria-label', manageWaypointTitle(w) + '로 이동');
    if (i === sel.index) chip.setAttribute('aria-current', 'true');
    chip.addEventListener('click', () => selectManageWaypoint(i));
    chips.appendChild(chip);
  });
  managePointNavBar.appendChild(chips);
  const activeChip = chips.querySelector('.point-nav-chip.active');
  if (activeChip && typeof activeChip.scrollIntoView === 'function') {
    activeChip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function selectManageWaypoint(index) {
  const waypoints = manageWaypoints();
  if (!waypoints.length) return;
  const clamped = Math.max(0, Math.min(waypoints.length - 1, index));
  const waypoint = waypoints[clamped];
  manageSelectedNavIndex = clamped;
  manageSelectedPoint = {
    kind: waypoint.kind,
    spotIdx: waypoint.kind === 'spot' ? waypoint.spotIdx : -1,
    routeIdx: waypoint.kind === 'route' ? waypoint.routeIdx : -1,
  };
  // 지도는 고정한 채 마커 강조와 오른쪽 프레임의 스팟만 바꾼다.
  renderManageNavBar();
  renderManageSpots();
  refreshManageMap(false, false);
}

// 오른쪽 프레임의 경로 포인트 영역: 선택한 경로 포인트일 때만 그 하나를 표시한다.
function renderManageRouteSection(sel) {
  const selection = sel || resolveManageSelection(manageWaypoints());
  const isRoute = Boolean(selection && selection.waypoint.kind === 'route');
  if (manageRoutePointsBox) manageRoutePointsBox.classList.toggle('hidden', !isRoute);
  if (manageSpotsList) manageSpotsList.classList.toggle('hidden', isRoute);
  if (!isRoute || !editingBundle) {
    if (manageRoutePointsList) manageRoutePointsList.innerHTML = '';
    return;
  }
  const routeIdx = selection.waypoint.routeIdx;
  const selectedRouteObj = editingBundle.routePoints[routeIdx];
  if (manageRoutePointsTitle) {
    manageRoutePointsTitle.textContent = '경로 포인트 P' + (routeIdx + 1) + ' 설정';
  }
  renderRoutePointsEditor(
    manageRoutePointsList,
    editingBundle.routePoints,
    editingBundle.stops,
    (needListRebuild) => {
      // 순서변경(↑↓)으로 배열 위치가 바뀌어도 같은 포인트를 계속 선택한다.
      // 삭제된 경우엔 네비게이션 위치 기준 가장 가까운 포인트로 넘어간다.
      const at = editingBundle.routePoints.indexOf(selectedRouteObj);
      if (at >= 0) manageSelectedPoint.routeIdx = at;
      if (needListRebuild) renderManageSpots();
      refreshManageMap(false, needListRebuild);
    },
    routeIdx
  );
}

// ================= 탭 2: 코스 수정/삭제 =================
function refreshManageMap(fitTrigger = false, rebuildRouteList = true) {
  if (!editingBundle) return;
  if (!Array.isArray(editingBundle.routePoints)) editingBundle.routePoints = [];

  if (rebuildRouteList) renderManageRouteSection();
  renderManageNavBar();
  const sel = resolveManageSelection(manageWaypoints());

  renderInteractiveCourseMap({
    key: 'manage',
    canvasEl: manageMapCanvas,
    badgeEl: manageMapEngineBadge,
    statsBadgeEl: manageWalkStatsBadge,
    noticeEl: manageMapNotice,
    focusWaypoint: sel ? sel.waypoint : null,
    overrideValue: manageMapEngineOverride.value,
    regionText: editCourseRegionInput.value,
    spots: editingBundle.stops,
    routePoints: editingBundle.routePoints,
    isAddMode: false,
    fitTrigger,
    onAddRoutePointAt: (lat, lng) => {
      editingBundle.routePoints.push(makeRoutePoint(editingBundle.routePoints.length, lat, lng, editingBundle.stops));
      setManageSelection('route', editingBundle.routePoints.length - 1);
      renderManageSpots();
      refreshManageMap(false, true);
    },
    onMoveSpotAt: (idx, lat, lng) => {
      if (!editingBundle.stops[idx]) return;
      editingBundle.stops[idx].lat = lat;
      editingBundle.stops[idx].lng = lng;
      setManageSelection('spot', idx);
      renderManageSpots();
      refreshManageMap(false, false);
    },
    onMoveRoutePointAt: (idx, lat, lng) => {
      if (!editingBundle.routePoints[idx]) return;
      editingBundle.routePoints[idx].lat = lat;
      editingBundle.routePoints[idx].lng = lng;
      setManageSelection('route', idx);
      renderManageSpots();
      refreshManageMap(false, true);
    },
  });
}

manageMapEngineOverride.addEventListener('change', () => refreshManageMap(true, false));
editCourseRegionInput.addEventListener('input', () => {
  syncRegionCategorySelectFromRegionText(editCourseRegionInput, editCourseRegionCategoryInput);
  refreshManageMap(false, false);
});
manageFitMapBtn.addEventListener('click', () => refreshManageMap(true, false));

manageAddRoutePtBtn.addEventListener('click', () => {
  if (!editingBundle) return;
  const sLen = editingBundle.stops.length;
  let newLat = 35.1796;
  let newLng = 129.0756;
  let defaultAfterOrder = sLen;

  if (sLen >= 2) {
    const a = editingBundle.stops[sLen - 2];
    const b = editingBundle.stops[sLen - 1];
    newLat = (Number(a.lat) + Number(b.lat)) / 2;
    newLng = (Number(a.lng) + Number(b.lng)) / 2;
    defaultAfterOrder = sLen - 1;
  } else if (sLen === 1) {
    newLat = Number(editingBundle.stops[0].lat) + 0.0008;
    newLng = Number(editingBundle.stops[0].lng) + 0.0009;
    defaultAfterOrder = 1;
  }

  editingBundle.routePoints.push(
    makeRoutePoint(editingBundle.routePoints.length, newLat, newLng, editingBundle.stops, '', '', defaultAfterOrder)
  );
  setManageSelection('route', editingBundle.routePoints.length - 1);
  renderManageSpots();
  refreshManageMap(false, true);
});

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
    opt.textContent = b.course.title || '제목 없음';
    manageCourseSelect.appendChild(opt);
  }
  const target = preferredId && coursesData.some((b) => b.course.id === preferredId) ? preferredId : coursesData[0].course.id;
  manageCourseSelect.value = target;
  loadCourseIntoManageEditor(target);
}

function loadCourseIntoManageEditor(courseId) {
  const found = coursesData.find((b) => b.course.id === courseId);
  if (found?.light) {
    // 경량 데이터로 편집 화면을 열면 저장 시 번역 본문이 지워질 수 있어 상세부터 받는다.
    appendLog('[코스관리] 코스 상세 불러오는 중...');
    ensureCourseDetail(courseId).then((detail) => {
      if (detail && manageCourseSelect.value === courseId) loadCourseIntoManageEditor(courseId);
    });
    return;
  }
  if (!found) {
    manageEditorFields.classList.add('hidden');
    editingBundle = null;
    return;
  }
  const loadedRoutePoints = Array.isArray(found.routePoints)
    ? JSON.parse(JSON.stringify(found.routePoints))
    : Array.isArray(found.course?.routePoints)
      ? JSON.parse(JSON.stringify(found.course.routePoints))
      : [];

  editingBundle = {
    light: Boolean(found.light),
    course: {
      ...found.course,
      coverImageUrl: found.course.coverImageUrl || DEFAULT_COURSE_COVER,
      coverCandidates: [],
    },
    routePoints: loadedRoutePoints,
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
  editCourseSubtitleInput.value = editingBundle.course.subtitle || '';
  editCourseRegionInput.value = editingBundle.course.region || '';
  editingBundle.course.regionCategory = normalizeStudioRegionCategory(
    editingBundle.course.regionCategory, editingBundle.course.region, editingBundle.course.title);
  editCourseRegionCategoryInput.value = editingBundle.course.regionCategory;
  editingBundle.course.themes = setCheckedThemes(
    'editCourseTheme',
    editingBundle.course.themes ?? editingBundle.course.theme,
    editingBundle.course.title
  );
  editingBundle.course.theme = editingBundle.course.themes.join(',');
  editingBundle.course.difficulty = normalizeStudioDifficulty(editingBundle.course.difficulty);
  editCourseDifficultyInput.value = editingBundle.course.difficulty;
  editCourseWalkMinInput.value = String(editingBundle.course.totalWalkMinutes || 60);
  const stamp = editingBundle.course.stamp || { label: (editingBundle.course.title || '코스') + ' 완주', icon: '✦', color: '#2563EB' };
  editingBundle.course.stamp = stamp;
  editCourseStampColorInput.value = stamp.color || '#2563EB';
  updatePreviewImage(manageCourseCoverSummary, editingBundle.course.coverImageUrl, DEFAULT_COURSE_COVER);
  ensureEditCoverRatioPreviews();
  if (editCoverRatioPreviewsEl) editCoverRatioPreviewsEl.sync();
  editCourseCoverPickerWrap.classList.add('hidden');
  manageSelectedPoint = { kind: 'spot', spotIdx: 0, routeIdx: -1 };
  manageSelectedNavIndex = 0;
  renderManageSpots();
  refreshManageMap(true, true);
}

function selectEditCoverUrl(url) {
  if (!editingBundle) return;
  editingBundle.course.coverImageUrl = url;
  updatePreviewImage(manageCourseCoverSummary, url, DEFAULT_COURSE_COVER);
  if (editCoverRatioPreviewsEl) editCoverRatioPreviewsEl.sync();
}
let editCoverRatioPreviewsEl = null;
function ensureEditCoverRatioPreviews() {
  if (editCoverRatioPreviewsEl) return;
  const host = document.getElementById('editCoverRatioPreviews');
  if (!host) return;
  editCoverRatioPreviewsEl = makeRatioPreviews(
    [{ key: 'hero', getUrl: () => editingBundle?.course.coverImageUrl || '', onApply: selectEditCoverUrl }],
    () => ({
      title: '코스 대표 사진 (히어로 카드)',
      kind: 'cover',
      folderPrefix: 'course-covers',
      fileName: 'course-cover-edited.jpg',
      fallback: DEFAULT_COURSE_COVER,
    }),
  );
  host.appendChild(editCoverRatioPreviewsEl);
  const frame = editCoverRatioPreviewsEl.querySelector('.photo-overlay-wrap');
  const actions = document.querySelector('.cover-photo-actions');
  if (frame && actions) {
    actions.classList.add('photo-overlay-actions');
    actions.addEventListener('click', (e) => e.stopPropagation());
    frame.appendChild(actions);
  }
}

async function loadMoreEditCoverCandidates() {
  const regionVal = editCourseRegionInput.value.trim();
  const titleVal = (editingBundle.course.title || '').trim();
  const q = ((regionVal ? regionVal + ' ' : '') + (titleVal || '문화유산')).trim();
  if (!Array.isArray(editingBundle.course.coverCandidates)) editingBundle.course.coverCandidates = [];
  const result = await fetchMorePhotoCandidates(
    { query: q, name: titleVal, region: regionVal, summary: editCourseSubtitleInput.value.trim() },
    editingBundle.course.coverCandidates,
    editingBundle.course.shownCoverUrls || []
  );
  editingBundle.course.shownCoverUrls = result.shown;
  return result;
}

editSearchCoverBtn.addEventListener('click', async () => {
  if (!editingBundle) return;
  const regionVal = editCourseRegionInput.value.trim();
  const titleVal = (editingBundle.course.title || '').trim();
  const q = ((regionVal ? regionVal + ' ' : '') + (titleVal || '문화유산')).trim();
  editSearchCoverBtn.disabled = true;
  try {
    if (editingBundle.course.coverCandidates && editingBundle.course.coverCandidates.length > 0) {
      const result = await loadMoreEditCoverCandidates();
      if (result.exhausted) editingBundle.course.coverCandidates._exhausted = true;
      renderCandidatePicker(editCourseCoverPickerWrap, editingBundle.course.coverCandidates, editingBundle.course.coverImageUrl, selectEditCoverUrl, result.found, loadMoreEditCoverCandidates, { open: true });
      return;
    }
    const found = await postJson('api/photo/search', {
      query: q,
      name: titleVal,
      region: regionVal,
      summary: editCourseSubtitleInput.value.trim(),
      excludeUrls: editingBundle.course.shownCoverUrls || [],
    });
    editingBundle.course.coverCandidates = found.candidates || [];
    editingBundle.course.shownCoverUrls = [...new Set([
      ...(editingBundle.course.shownCoverUrls || []),
      ...editingBundle.course.coverCandidates.flatMap((c) => [c.url, c.thumbUrl]).filter(Boolean),
    ])];
    editSearchCoverBtn.textContent = '🌐 추가 검색';
    if (found.exhausted) appendLog('[대표 사진 검색] 더 이상 새로운 후보 사진이 없습니다.');
    renderCandidatePicker(editCourseCoverPickerWrap, editingBundle.course.coverCandidates, editingBundle.course.coverImageUrl, selectEditCoverUrl, found, loadMoreEditCoverCandidates, { open: true });
  } catch (err) {
    appendLog('! 대표 사진 조회 오류: ' + err.message);
  } finally {
    editSearchCoverBtn.disabled = false;
  }
});

editUploadCoverBtn.addEventListener('click', () => editCoverFileInput.click());
editEditCoverBtn.addEventListener('click', () => {
  if (!editingBundle) return;
  openPhotoEditor({
    url: editingBundle.course.coverImageUrl,
    title: '코스 대표 사진',
    kind: 'cover',
    folderPrefix: 'course-covers',
    fileName: 'course-cover-edited.jpg',
    onApply: selectEditCoverUrl,
  });
});
editCoverFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file || !editingBundle) return;
  editUploadCoverBtn.disabled = true;
  try {
    const publicUrl = await uploadImageFileToServer(file, 'course-covers');
    editingBundle.course.coverImageUrl = publicUrl;
    updatePreviewImage(manageCourseCoverSummary, publicUrl, DEFAULT_COURSE_COVER);
    if (editCoverRatioPreviewsEl) editCoverRatioPreviewsEl.sync();
    appendLog('[사진 업로드 완료] 코스 대표 사진 반영됨.');
  } catch (err) {
    appendLog('! 코스 대표 사진 업로드 오류: ' + err.message);
  } finally {
    editUploadCoverBtn.disabled = false;
    e.target.value = '';
  }
});

manageCourseSelect.addEventListener('change', () => loadCourseIntoManageEditor(manageCourseSelect.value));

function renderManageSpots() {
  if (!editingBundle) return;
  manageSpotsList.innerHTML = '';
  const sel = resolveManageSelection(manageWaypoints());
  renderManageRouteSection(sel);
  if (!sel) {
    const empty = document.createElement('div');
    empty.className = 'meta';
    empty.textContent = '표시할 스팟이 없습니다.';
    manageSpotsList.appendChild(empty);
    return;
  }
  // 경로 포인트를 선택한 경우 오른쪽 프레임에는 그 경로 포인트만 표시한다.
  if (sel.waypoint.kind === 'route') return;

  const idx = sel.waypoint.spotIdx;
  const sp = editingBundle.stops[idx];
  if (!sp) return;
  const regionCtx = editCourseRegionInput.value.trim() || editingBundle.course.region || '';
  manageSpotsList.appendChild(
    createSpotEditorRow(
      sp,
      idx,
      editingBundle.stops,
      regionCtx,
      () => {
        editingBundle.stops.splice(idx, 1);
        // 삭제 후에는 네비게이션 위치 기준 가장 가까운 포인트를 표시한다.
        manageSelectedPoint = { kind: 'spot', spotIdx: -1, routeIdx: -1 };
        renderManageSpots();
        refreshManageMap(false, true);
      },
      () => {
        renderManageNavBar();
        refreshManageMap(false, false);
      },
      () => {
        renderManageNavBar();
        refreshManageMap(false, false);
      },
      () => {
        const current = editingBundle.stops[idx];
        const next = editingBundle.stops[idx + 1];
        const baseLat = Number(current?.lat) || 35.1796;
        const baseLng = Number(current?.lng) || 129.0756;
        const nextLat = Number(next?.lat) || baseLat + 0.0014;
        const nextLng = Number(next?.lng) || baseLng + 0.0016;
        editingBundle.stops.splice(idx + 1, 0, makeEmptySpot(
          editingBundle.course.id + '-spot-' + Date.now().toString().slice(-6),
          idx + 1,
          Number(((baseLat + nextLat) / 2).toFixed(6)),
          Number(((baseLng + nextLng) / 2).toFixed(6))
        ));
        setManageSelection('spot', idx + 1);
        renderManageSpots();
        refreshManageMap(false, true);
      },
      'manage'
    )
  );
}

async function handleSaveEditedCourse() {
  if (!editingBundle) return;
  if (editingBundle.light) return appendLog('! 코스 상세를 아직 불러오지 못해 저장할 수 없습니다.');
  const title = (editingBundle.course.title || '').trim();
  if (!title) return appendLog('! 코스명이 없습니다.');

  const payload = buildCourseSavePayload({
    ...editingBundle.course,
    title,
    subtitle: editCourseSubtitleInput.value,
    region: editCourseRegionInput.value,
    regionCategory: editCourseRegionCategoryInput.value,
    theme: getCheckedThemes('editCourseTheme').join(','),
    themes: getCheckedThemes('editCourseTheme'),
    difficulty: editCourseDifficultyInput.value,
    totalWalkMinutes: editCourseWalkMinInput.value,
    coverImageUrl: editingBundle.course.coverImageUrl || DEFAULT_COURSE_COVER,
    stamp: {
      // 스탬프 이름·아이콘 입력칸은 제거됐지만 기존 DB 값은 그대로 보존한다.
      label: editingBundle.course.stamp?.label || (title + ' 완주'),
      icon: editingBundle.course.stamp?.icon || '✦',
      color: editCourseStampColorInput.value || '#2563EB',
      imageUrl: editingBundle.course.coverImageUrl || DEFAULT_COURSE_COVER,
    },
    spots: editingBundle.stops,
    routePoints: editingBundle.routePoints,
    intro: editingBundle.intro,
  });

  const saveBtn = document.getElementById('saveEditedCourseBtn');
  if (saveBtn) {
    clearTimeout(saveBtn._savedTimer);
    saveBtn.disabled = true;
    saveBtn.textContent = '수정/저장';
  }
  appendLog('[DB 수정 저장] "' + payload.course.title + '" 반영');
  try {
    await postJson('api/courses/save', payload);
    appendLog('[DB 수정 완료] "' + payload.course.title + '" (' + payload.stops.length + '개 스팟, 경로포인트 ' + payload.routePoints.length + '개)');
    await loadCourses(payload.course.id);
    populateManageSelect(payload.course.id);
    if (saveBtn) {
      saveBtn.textContent = '저장완료';
      saveBtn._savedTimer = setTimeout(() => {
        saveBtn.textContent = '수정/저장';
        saveBtn.disabled = false;
      }, 2000);
    }
  } catch (e) {
    appendLog('! DB 수정 저장 오류: ' + e.message);
    if (saveBtn) {
      saveBtn.textContent = '수정/저장';
      saveBtn.disabled = false;
    }
  }
}

document.getElementById('saveEditedCourseBtn').addEventListener('click', handleSaveEditedCourse);

document.getElementById('deleteCourseDbBtn').addEventListener('click', async () => {
  if (!editingBundle?.course?.id) return;
  const targetId = editingBundle.course.id;
  const targetTitle = editingBundle.course.title || targetId;
  if (!(await showConfirmModal(
    '"' + targetTitle + '" 코스를 삭제할까요?\\n'
    + '코스·스팟 정보와 시나리오·번역은 물론, 인트로·스팟·이동 멘트의 '
    + '전 페르소나·전 언어 TTS 음성 파일까지 모두 삭제됩니다.\\n'
    + '삭제한 내용은 되돌릴 수 없습니다.',
    { title: '코스 삭제', confirmLabel: '삭제', danger: true }
  ))) {
    appendLog('[DB 삭제] 취소했습니다.');
    return;
  }
  const btn = document.getElementById('deleteCourseDbBtn');
  btn.disabled = true;
  appendLog('[DB 삭제] "' + targetTitle + '" 코스 정보·시나리오·번역·TTS 음성 파일 삭제 요청 중...');
  try {
    const result = await postJson('api/courses/delete', { courseId: targetId });
    appendLog('[DB 삭제 완료] "' + targetTitle + '" 삭제됨 · 스팟 '
      + (result.deletedSpotCount ?? 0) + '개 · TTS 음성 파일 '
      + (result.deletedAudioFileCount ?? 0) + '/'
      + (result.collectedAudioFileCount ?? result.deletedAudioFileCount ?? 0) + '개 삭제');
    editingBundle = null;
    await loadCourses();
    populateManageSelect('');
  } catch (e) {
    appendLog('! DB 삭제 오류: ' + e.message);
  } finally {
    btn.disabled = false;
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
  if (found?.light) {
    appendLog('[시나리오·TTS] 코스 상세 불러오는 중...');
    ensureCourseDetail(found.course.id).then((detail) => {
      if (detail && courseSelect.value === found.course.id) {
        selectActiveCourseForTts(found.course.id);
      }
    });
    return;
  }
  activeCourseBundle = cloneBundleForTts(found);
  setScenarioDirty(false);
  renderCourseInfoTranslationStatus();
  renderTtsAndScenarios();
}

function voiceOptionLabel(v) {
  const personaPart = v.personaDefault ? ' · ' + v.personaDefault : '';
  return v.shortName + ' · ' + v.gender + ' · ' + v.trait + personaPart
    + ' (' + v.family + ')';
}

function voiceDisplayName(v) {
  if (v.family === 'Chirp 3: HD') return v.name.split('-Chirp3-HD-')[1] || v.shortName;
  if (v.family === 'Gemini TTS') return v.name.replace(/^Gemini-/, '');
  return v.shortName;
}

function renderVoiceDetail() {
  if (!voiceDetailBox) return;
  const list = window.__filteredVoices || [];
  voiceDetailBox.innerHTML = '';
  const modelFilter = voiceModelFilter ? voiceModelFilter.value : 'Neural2';
  // 모델 공통 정보는 성별 필터에 걸리거나 그 언어에 보이스가 하나도 없어도
  // (예: 한국어 Polyglot·Premier) 모델명부터 항상 보여준다.
  const familyInfo = (window.__voiceFamilyInfo || {})[modelFilter] || null;
  const summaryVoice = list[0] || allVoices.find((v) => v.family === modelFilter)
    || (familyInfo ? {
      family: modelFilter,
      quality: familyInfo.quality,
      recommended: familyInfo.recommended,
      familyTrait: familyInfo.trait,
      trait: familyInfo.trait,
      detail: familyInfo.detail,
      freeQuota: familyInfo.freeQuota,
      paidRate: familyInfo.paidRate,
    } : {
      family: modelFilter,
      quality: '',
      recommended: '미리듣기 후 선택',
      familyTrait: '특성 정보 없음',
      trait: '특성 정보 없음',
      detail: '',
      freeQuota: '무료 한도 확인 필요',
      paidRate: '유료 단가 확인 필요',
    });
  if (summaryVoice) {
    const usageGroup = (window.__ttsUsage?.groups || []).find((g) => g.families.includes(summaryVoice.family));
    const quotaWarning = Boolean(usageGroup && usageGroup.quotaChars > 0 && usageGroup.percent >= 90);
    const usageText = usageGroup && usageGroup.quotaChars > 0
      ? (usageGroup.blocked ? '⛔ 생성 차단 중 · ' : quotaWarning ? '⚠ ' : '') + usageGroup.percent + '% (' + usageGroup.usedChars.toLocaleString()
        + ' / ' + usageGroup.quotaChars.toLocaleString() + '자)'
      : usageGroup
        ? usageGroup.usedChars.toLocaleString() + '자 누적 · 일일 한도'
        : '확인 중...';
    // 모델명·추천 용도·특성·한도 소진율·유료 단가는 모델 공통이라 한 번만, 두 줄로 표시한다.
    // 1줄: 모델명 · 추천 용도 · 특성 / 2줄: 한도 소진율(막대) · 유료 단가
    const summary = document.createElement('div');
    summary.className = 'voice-model-summary';
    summary.setAttribute('aria-label', '선택한 모델 정보');
    const makeItem = (labelText, buildValue, warning) => {
      const item = document.createElement('span');
      item.className = 'summary-item' + (warning ? ' quota-warning' : '');
      const label = document.createElement('span');
      label.className = 'summary-label';
      label.textContent = labelText;
      item.appendChild(label);
      const value = document.createElement('span');
      value.className = 'summary-value';
      buildValue(value);
      item.appendChild(value);
      return item;
    };
    const textItem = (labelText, valueText, subText, strong) => makeItem(labelText, (value) => {
      if (strong) {
        const el = document.createElement('strong');
        el.textContent = valueText;
        value.appendChild(el);
      } else {
        value.appendChild(document.createTextNode(valueText));
      }
      if (subText) {
        const sub = document.createElement('span');
        sub.className = 'summary-sub';
        sub.textContent = ' (' + subText + ')';
        value.appendChild(sub);
      }
    }, false);
    const line1 = document.createElement('div');
    line1.className = 'summary-line';
    line1.appendChild(textItem('모델명', summaryVoice.family, summaryVoice.quality, true));
    line1.appendChild(textItem('추천 용도', summaryVoice.recommended, '', false));
    line1.appendChild(textItem('특성', summaryVoice.familyTrait || summaryVoice.trait, summaryVoice.detail, false));
    summary.appendChild(line1);
    const line2 = document.createElement('div');
    line2.className = 'summary-line';
    line2.appendChild(makeItem('한도 소진율', (value) => {
      if (usageGroup && usageGroup.quotaChars > 0) {
        // 모델별 한도 소진율은 가로 막대그래프 + %로 표시한다.
        const percent = Number(usageGroup.percent) || 0;
        const barWrap = document.createElement('span');
        barWrap.className = 'tts-usage-bar-wrap summary-quota-bar';
        const bar = document.createElement('span');
        bar.className = 'tts-usage-bar';
        bar.setAttribute('role', 'progressbar');
        bar.setAttribute('aria-label', summaryVoice.family + ' 한도 소진율');
        bar.setAttribute('aria-valuemin', '0');
        bar.setAttribute('aria-valuemax', '100');
        bar.setAttribute('aria-valuenow', String(Math.min(100, Math.round(percent))));
        const fill = document.createElement('span');
        fill.className = percent >= 90 ? 'warn' : (percent >= 70 ? 'mid' : '');
        fill.style.width = Math.min(100, Math.max(percent > 0 ? 0.5 : 0, percent)) + '%';
        bar.appendChild(fill);
        const pct = document.createElement('span');
        pct.className = 'pct';
        pct.textContent = (usageGroup.blocked ? '⛔ 차단 · ' : quotaWarning ? '⚠ ' : '') + percent + '%';
        barWrap.appendChild(bar);
        barWrap.appendChild(pct);
        value.appendChild(barWrap);
        const counts = document.createElement('span');
        counts.className = 'summary-sub';
        counts.textContent = ' ' + usageGroup.usedChars.toLocaleString()
          + ' / ' + usageGroup.quotaChars.toLocaleString() + '자';
        value.appendChild(counts);
      } else {
        value.appendChild(document.createTextNode(usageText));
      }
      if (summaryVoice.freeQuota) {
        const sub = document.createElement('span');
        sub.className = 'summary-sub';
        sub.textContent = ' (' + summaryVoice.freeQuota + ')';
        value.appendChild(sub);
      }
    }, quotaWarning));
    line2.appendChild(textItem('유료 단가', summaryVoice.paidRate, '', false));
    summary.appendChild(line2);
    voiceDetailBox.appendChild(summary);
  }
  if (!list.length) {
    const empty = document.createElement('div');
    empty.className = 'voice-card-empty';
    const langLabel = { ko: '한국어', en: '영어', ja: '일본어', zh: '중국어', fr: '프랑스어' }[currentTtsLanguage()] || '한국어';
    empty.textContent = '선택한 구분에 ' + langLabel + ' 보이스가 없습니다. 다른 모델·성별을 선택해 주세요.';
    voiceDetailBox.appendChild(empty);
    return;
  }
  // 보이스마다 다른 것만 버튼식 카드로 보여준다 (예: Achernar (부드러운 음성)).
  const traitVaries = new Set(list.map((v) => v.trait)).size > 1;
  const genderVaries = new Set(list.map((v) => v.gender)).size > 1;
  const grid = document.createElement('div');
  grid.className = 'voice-card-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', '보이스 선택');
  for (const v of list) {
    const selected = v.name === voiceSelect.value;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'voice-card' + (selected ? ' selected' : '');
    card.setAttribute('aria-pressed', selected ? 'true' : 'false');
    card.title = v.name;
    const nameLine = document.createElement('span');
    nameLine.className = 'voice-card-name';
    if (selected) {
      const check = document.createElement('span');
      check.className = 'voice-card-check';
      check.textContent = '✓';
      nameLine.appendChild(check);
    }
    nameLine.appendChild(document.createTextNode(
      voiceDisplayName(v) + (traitVaries ? ' (' + v.trait + ')' : '')));
    card.appendChild(nameLine);
    const subParts = [];
    // [전체] 언어에서는 같은 화자명이 언어마다 겹치므로 언어를 함께 표시한다.
    if (document.getElementById('voiceLangAllBtn')?.classList.contains('active')) {
      const prefix = (v.name.match(/^[a-z]{2,3}-[A-Z]{2}/) || [])[0] || '';
      subParts.push({ 'ko-KR': '한국어', 'en-US': '영어', 'ja-JP': '일본어', 'cmn-CN': '중국어', 'fr-FR': '프랑스어' }[prefix]
        || (v.family === 'Gemini TTS' ? '다국어' : prefix));
    }
    if (genderVaries) subParts.push(v.gender);
    if (v.personaDefault) subParts.push(v.personaDefault);
    if (subParts.length) {
      const sub = document.createElement('span');
      sub.className = 'voice-card-sub';
      sub.textContent = subParts.join(' · ');
      card.appendChild(sub);
    }
    card.addEventListener('click', () => {
      if (voiceSelect.value === v.name) return;
      voiceSelect.value = v.name;
      voiceSelect.dispatchEvent(new Event('change'));
    });
    grid.appendChild(card);
  }
  voiceDetailBox.appendChild(grid);
}

function populateVoiceSelect(preferredName, forcePreferred) {
  // 페르소나 기본값처럼 특정 보이스를 지정했는데 성별 필터에 걸리면 필터를 풀어준다.
  const preferredVoice = allVoices.find((v) => v.name === preferredName);
  if (forcePreferred && preferredVoice && voiceGenderFilter
      && voiceGenderFilter.value !== 'all'
      && voiceGenderFilter.value !== preferredVoice.gender) {
    voiceGenderFilter.value = 'all';
  }
  if (forcePreferred && preferredVoice && voiceModelFilter) {
    // 보이스 목록에는 선택한 구분 모델만 표시한다.
    voiceModelFilter.value = preferredVoice.family;
  }
  const genderFilter = voiceGenderFilter ? voiceGenderFilter.value : 'all';
  const modelFilter = voiceModelFilter ? voiceModelFilter.value : 'Neural2';
  // 모델 순서는 고품질부터 (모델 선택 팝업 순서와 동일)
  const familyOrder = ['Studio', 'Premier', 'Chirp 3: HD', 'Neural2', 'Polyglot', 'WaveNet', 'Standard', '기타', 'Gemini TTS'];
  voiceSelect.innerHTML = '';
  const filteredVoices = [];
  // 구분자: 보이스 모델(Neural2/Chirp 3: HD/WaveNet/Standard/Studio) · 성별 (유료/무료 구분 없음)
  for (const gender of ['여성', '남성', '성별 정보 없음']) {
    if (genderFilter !== 'all' && genderFilter !== gender) continue;
    for (const family of familyOrder) {
      if (modelFilter !== family) continue;
      const list = allVoices
        .filter((v) => v.gender === gender && v.family === family)
        .sort((a, b) => a.name.localeCompare(b.name));
      if (!list.length) continue;
      const optgroup = document.createElement('optgroup');
      optgroup.label = family + ' · ' + gender + ' (' + list.length + '개)';
      for (const item of list) {
        const opt = document.createElement('option');
        opt.value = item.name;
        opt.textContent = voiceOptionLabel(item);
        optgroup.appendChild(opt);
        filteredVoices.push(item);
      }
      voiceSelect.appendChild(optgroup);
    }
  }
  const target = preferredName || 'ko-KR-Neural2-B';
  voiceSelect.value = [...voiceSelect.options].some((o) => o.value === target)
    ? target
    : (voiceSelect.options[0]?.value || '');
  window.__filteredVoices = filteredVoices;
  renderVoiceDetail();
  if (activeCourseBundle) renderTtsAndScenarios();
}

if (voiceGenderFilter) {
  voiceGenderFilter.addEventListener('change', () => populateVoiceSelect(voiceSelect.value));
}
if (voiceModelFilter) {
  voiceModelFilter.addEventListener('change', () => populateVoiceSelect(voiceSelect.value));
}
// 언어별 보이스 목록을 불러온다. 예전에는 ko-KR 목록만 받아와서
// 영어를 골라도 영어 모델(Studio·Premier·Polyglot 등) 보이스가 안 보였다.
const voicesByLanguage = {};
const voiceSyncedLanguages = new Set();
let voiceLoadToken = 0;
async function loadVoicesForLanguage(language, preferredName, forceLive) {
  const lang = language || currentTtsLanguage();
  const token = ++voiceLoadToken;
  const langLabel = { ko: '한국어', en: '영어', ja: '일본어', zh: '중국어', fr: '프랑스어' }[lang] || lang;
  const applyVoices = (data) => {
    if (token !== voiceLoadToken || currentTtsLanguage() !== lang) return false;
    allVoices = data.voices || [];
    if (data.familyInfo) window.__voiceFamilyInfo = data.familyInfo;
    voicesByLanguage[lang] = data;
    const keep = preferredName || voiceSelect.value;
    populateVoiceSelect(allVoices.some((v) => v.name === keep) ? keep : undefined);
    return true;
  };
  if (!forceLive && voicesByLanguage[lang]) {
    applyVoices(voicesByLanguage[lang]);
    return true;
  }
  try {
    const res = await fetch('api/voices?language=' + encodeURIComponent(lang));
    const data = await res.json();
    if (res.ok) applyVoices(data);
  } catch (e) {
    appendLog('! ' + langLabel + ' 보이스 로드 오류: ' + e.message);
  }
  // 실제 계정 목록을 동기화해 프리셋에 없는 모델(Studio·Premier·Polyglot 등)도 보이게 한다.
  try {
    const liveRes = await fetch('api/voices?live=1&language=' + encodeURIComponent(lang));
    const liveData = await liveRes.json();
    if (!liveRes.ok) throw new Error(liveData.error || '보이스 조회 실패');
    voiceSyncedLanguages.add(lang);
    if (applyVoices(liveData)) {
      appendLog('[보이스 자동 동기화 완료] ' + langLabel + ' 총 ' + allVoices.length + '개');
    }
    return true;
  } catch (e) {
    // 인증키가 없으면 프리셋(Gemini 등)으로 계속 사용하되, 모델 요약은 그대로 보인다.
    if (forceLive) appendLog('! 보이스 자동 동기화 오류: ' + e.message + ' (프리셋 보이스로 계속 사용합니다)');
    return false;
  }
}

if (ttsLangSelect) {
  ttsLangSelect.addEventListener('change', () => {
    // 조회 언어가 바뀌면 이전 언어 선정은 버린다 (설정·완료 색상 표시는 언어별로 유지).
    oxSelections.scenario = new Set();
    oxSelections.tts = new Set();
    // 선택한 언어의 모델·보이스 목록으로 갈아끼운다 (Gemini로 강제 전환하지 않음).
    loadVoicesForLanguage(currentTtsLanguage());
    renderTtsAndScenarios();
    // 시나리오 생성 팝업에서 언어를 바꿔도 선택 요약이 따라간다.
    if (typeof refreshScenarioPopupSummary === 'function') refreshScenarioPopupSummary();
    if (typeof refreshVoicePopupSummary === 'function') refreshVoicePopupSummary();
  });
}
// 보이스 모델설정 언어 토글의 [전체]: 조회 언어는 바꾸지 않고 모든 언어
// 보이스를 합쳐서 보여준다. 언어를 다시 고르면 그 언어 목록으로 돌아간다.
const voiceLangAllBtn = document.getElementById('voiceLangAllBtn');
if (voiceLangAllBtn) {
  voiceLangAllBtn.addEventListener('click', async () => {
    voiceLangAllBtn.classList.add('active');
    voiceLangAllBtn.closest('.toggle-group')?.querySelectorAll('button[data-value]')
      .forEach((btn) => btn.classList.remove('active'));
    const token = ++voiceLoadToken;
    const merged = [];
    const seen = new Set();
    for (const lang of ['ko', 'en', 'ja', 'zh', 'fr']) {
      let data = voicesByLanguage[lang];
      // 아직 동기화 안 한 언어는 실제 계정 목록(live)까지 받아와야
      // 외국어 보이스가 프리셋(Gemini)만으로 끝나지 않는다.
      if (!voiceSyncedLanguages.has(lang)) {
        try {
          const liveRes = await fetch('api/voices?live=1&language=' + encodeURIComponent(lang));
          const liveData = await liveRes.json();
          if (liveRes.ok) {
            data = liveData;
            voicesByLanguage[lang] = liveData;
            voiceSyncedLanguages.add(lang);
          }
        } catch (e) { /* 아래 프리셋 폴백 */ }
      }
      if (!data) {
        try {
          const res = await fetch('api/voices?language=' + encodeURIComponent(lang));
          data = await res.json();
          if (res.ok) voicesByLanguage[lang] = data;
        } catch (e) { data = null; }
      }
      for (const v of (data?.voices || [])) {
        if (seen.has(v.name)) continue;
        seen.add(v.name);
        merged.push(v);
      }
    }
    if (token !== voiceLoadToken || !merged.length) return;
    allVoices = merged;
    const keep = voiceSelect.value;
    populateVoiceSelect(merged.some((v) => v.name === keep) ? keep : undefined);
    appendLog('[보이스 전체 언어] 총 ' + merged.length + '개 보이스를 함께 표시합니다.');
  });
  if (ttsLangSelect) {
    ttsLangSelect.addEventListener('change', () => voiceLangAllBtn.classList.remove('active'));
  }
}
voiceSelect.addEventListener('change', () => {
  renderVoiceDetail();
  if (activeCourseBundle) renderTtsAndScenarios();
});

personaSelect.addEventListener('change', () => {
  const p = personaSelect.value;
  // 시나리오는 페르소나 토글로 조회하므로, 페르소나가 바뀌면 이전 페르소나 선정은 버린다.
  oxSelections.scenario = new Set();
  // Gemini TTS를 고른 상태에서는 페르소나를 바꿔도 Gemini 기본 보이스로 맞춘다.
  const geminiDefaults = { story: 'Gemini-Kore', kids: 'Gemini-Puck', architecture: 'Gemini-Orus', travelogue: 'Gemini-Charon' };
  if (voiceModelFilter && voiceModelFilter.value === 'Gemini TTS') {
    populateVoiceSelect(geminiDefaults[p] || 'Gemini-Kore', true);
    rateInput.value = p === 'kids' ? '0.95' : '1.0';
  } else if (currentTtsLanguage() !== 'ko') {
    // 외국어에서는 한국어 기본 보이스로 되돌리지 않고 현재 언어 보이스를 유지한다.
    populateVoiceSelect(voiceSelect.value);
    rateInput.value = p === 'kids' ? '0.95' : '1.0';
  } else if (p === 'architecture' || p === 'travelogue') {
    populateVoiceSelect('ko-KR-Neural2-C', true);
    rateInput.value = '1.0';
  } else if (p === 'kids') {
    populateVoiceSelect('ko-KR-Neural2-A', true);
    rateInput.value = '0.95';
  } else {
    populateVoiceSelect('ko-KR-Neural2-B', true);
    rateInput.value = '1.0';
  }
  renderTtsAndScenarios();
});

courseSelect.addEventListener('change', () => selectActiveCourseForTts(courseSelect.value));

const PERSONA_LABELS = { story: '이야기', kids: 'KIDS', architecture: '심층', travelogue: '답사기' };
const ALL_PERSONAS = ['story', 'kids', 'architecture', 'travelogue'];

function ensurePointPersonaScript(pointObj, persona) {
  if (!pointObj.scripts) pointObj.scripts = {};
  if (!pointObj.scripts[persona]) {
    // 다른 페르소나 해설을 복사해 채우지 않는다. 페르소나별로 따로 생성·관리한다.
    pointObj.scripts[persona] = { title: '', body: '' };
  }
  return pointObj.scripts[persona];
}

// 이동 멘트는 페르소나별로 따로 관리한다. 기존 단일 이동 멘트는 이야기형으로 취급하고,
// 최상위 title/body는 앱 하위호환을 위해 이야기형과 동기화한다.
function ensureWalkPersona(pointObj, persona) {
  if (!pointObj.walkingInterlude) pointObj.walkingInterlude = { title: '', body: '', personas: {} };
  const walk = pointObj.walkingInterlude;
  if (!walk.personas) walk.personas = {};
  if (!walk.personas[persona]) {
    walk.personas[persona] = persona === 'story'
      ? { title: walk.title || '', body: walk.body || '' }
      : { title: '', body: '' };
  }
  return walk.personas[persona];
}

function getWalkPersona(pointObj, persona) {
  if (!pointObj.walkingInterlude) return null;
  return pointObj.walkingInterlude.personas?.[persona]
    || (persona === 'story' ? pointObj.walkingInterlude : null);
}

function syncWalkMirror(pointObj) {
  const storyWalk = pointObj.walkingInterlude?.personas?.story;
  if (storyWalk) {
    pointObj.walkingInterlude.title = storyWalk.title || '';
    pointObj.walkingInterlude.body = storyWalk.body || '';
  }
}


function scenarioLanguageLabel(lang) {
  return { ko: '한국어', en: '영어', ja: '일본어', zh: '중국어', fr: '프랑스어' }[lang] || '한국어';
}

function ensureScenarioTranslation(pointObj, lang) {
  if (!pointObj.translations || typeof pointObj.translations !== 'object') pointObj.translations = {};
  if (!pointObj.translations[lang] || typeof pointObj.translations[lang] !== 'object') pointObj.translations[lang] = {};
  const tr = pointObj.translations[lang];
  if (!tr.scriptBodies || typeof tr.scriptBodies !== 'object') tr.scriptBodies = {};
  if (!tr.walkingBodies || typeof tr.walkingBodies !== 'object') tr.walkingBodies = {};
  if (!tr.scriptGeneration || typeof tr.scriptGeneration !== 'object') tr.scriptGeneration = {};
  return tr;
}

// 조회 언어·페르소나의 본문만 정확히 읽는다. 외국어에서 이야기 본문으로
// 폴백한 TTS용 텍스트와 달리, 시나리오 수정·생성은 선택 페르소나 칸만 다룬다.
function getScenarioExactBodies(pointObj, persona, isIntro, lang) {
  if (lang === 'ko') {
    return {
      body: ensurePointPersonaScript(pointObj, persona).body || '',
      walkBody: isIntro ? '' : (getWalkPersona(pointObj, persona)?.body || ''),
    };
  }
  const tr = pointObj.translations?.[lang] || {};
  return {
    body: String(tr.scriptBodies?.[persona] || ''),
    walkBody: isIntro ? '' : String(tr.walkingBodies?.[persona] || ''),
  };
}

function setScenarioExactBodies(pointObj, persona, isIntro, lang, body, walkBody) {
  if (lang === 'ko') {
    const sc = ensurePointPersonaScript(pointObj, persona);
    sc.title = '';
    sc.body = body || '';
    if (!isIntro) {
      const walkPersona = ensureWalkPersona(pointObj, persona);
      walkPersona.title = '';
      walkPersona.body = walkBody || '';
      syncWalkMirror(pointObj);
    }
    return;
  }
  const tr = ensureScenarioTranslation(pointObj, lang);
  tr.scriptBodies[persona] = body || '';
  if (!isIntro) tr.walkingBodies[persona] = walkBody || '';
}

function currentScenarioGenerationSettings() {
  return {
    model: scenarioModelSelect ? scenarioModelSelect.value : '',
    lengthMode: scenarioLengthSelect ? scenarioLengthSelect.value : 'medium',
    toneMode: scenarioToneSelect ? scenarioToneSelect.value : 'calm',
  };
}

function scenarioOptionLabel(selectEl, value) {
  if (!selectEl) return value || '';
  const option = [...selectEl.options].find((opt) => opt.value === value);
  return option ? option.textContent.trim() : (value || '');
}

// 조회 결과의 모델·길이·분위기는 DB에 저장된 마지막 생성 설정만 보여준다.
// 저장된 생성 정보가 없는 부분은 현재 팝업 설정으로 채우지 않고 '-'로 표시한다.
// 단, SQL 등으로 본문만 먼저 넣은 시나리오는 생성 정보가 없어도 본문이 있으므로
// 없는 것처럼 '-'만 보이지 않게 '기존'과 실제 글자 수로 표시한다.
function scenarioGenerationLabels(pointObj, persona, lang) {
  const meta = lang === 'ko'
    ? ensurePointPersonaScript(pointObj, persona).generation
    : pointObj.translations?.[lang]?.scriptGeneration?.[persona];
  if (!meta || !meta.model) {
    const body = lang === 'ko'
      ? String(ensurePointPersonaScript(pointObj, persona).body || '')
      : String(pointObj.translations?.[lang]?.scriptBodies?.[persona] || '');
    if (body.trim()) {
      return {
        modelLabel: '기존',
        lengthLabel: body.trim().length + '자',
        toneLabel: '-',
        generated: true,
        existing: true,
      };
    }
    return { modelLabel: '-', lengthLabel: '-', toneLabel: '-', generated: false };
  }
  return {
    modelLabel: meta.model || '-',
    lengthLabel: meta.lengthMode
      ? scenarioOptionLabel(scenarioLengthSelect, meta.lengthMode).replace(/\\s*\\([^)]*\\)\\s*$/, '')
      : '-',
    toneLabel: meta.toneMode
      ? scenarioOptionLabel(scenarioToneSelect, meta.toneMode).replace(/\\s*톤\\s*$/, '')
      : '-',
    generated: true,
  };
}

// 조회 결과 구성:
// 시나리오: 상단 페르소나 토글(이야기/KIDS/심층/답사기)로 조회하고,
//   한국어 모델명·길이·분위기(DB 생성 정보 없으면 '-')와 번역 영·일·중·프 O/X를 표시한다.
// TTS: 상단 언어 구분으로 조회하고 페르소나별로 성별·모델·속도만 표시한다.
//   시나리오가 없으면 '-', 시나리오만 있고 음성이 없으면 '△'.
// 값 칸을 클릭하면 그 스팟·페르소나·언어 조합이 생성 대상으로 선정되고,
// 제목을 클릭하면 해당 범위가 일괄 선택/해제된다.
// 설정완료하면 설정 내용이 △ 등을 대체해 붉은색, 생성 완료되면 파란색,
// 다음 조회부터는 DB 값 검정색으로 표시된다.
const OX_LANGS = [
  { key: 'ko', label: '한국어', shortLabel: '한' },
  { key: 'en', label: '영어', shortLabel: '영' },
  { key: 'ja', label: '일본어', shortLabel: '일' },
  { key: 'zh', label: '중국어', shortLabel: '중' },
  { key: 'fr', label: '프랑스어', shortLabel: '프' },
];

function scenarioBodyExists(pointObj, persona, isIntro, lang) {
  return Boolean(getScenarioExactBodies(pointObj, persona, isIntro, lang).body.trim());
}

function ttsAudioExists(pointObj, persona, lang) {
  const audioMap = pointObj.dbAudioUrls || pointObj.audioUrls || {};
  const suffix = lang === 'ko' ? '' : '_' + lang;
  return Boolean(audioMap[persona + suffix]);
}

function currentOxMode() {
  return studioMode === 'tts' ? 'tts' : 'scenario';
}

function oxSelectionSet(mode) {
  return oxSelections[mode || currentOxMode()];
}

function oxExists(mode, pointObj, persona, isIntro, lang) {
  return mode === 'tts'
    ? ttsAudioExists(pointObj, persona, lang)
    : scenarioBodyExists(pointObj, persona, isIntro, lang);
}

function oxKey(pointId, persona, lang) {
  return [pointId, persona, lang].map((part) => encodeURIComponent(String(part))).join('|');
}

function oxPoints() {
  if (!activeCourseBundle) return [];
  return [
    { obj: activeCourseBundle.intro, isIntro: true, idx: -1 },
    ...activeCourseBundle.stops.map((sp, idx) => ({ obj: sp, isIntro: false, idx })),
  ];
}

// 행·머리 체크박스 일괄 선정 범위.
// 시나리오는 조회 페르소나 × 한·영·일·중·프, TTS는 조회 언어 전 페르소나다.
function oxAllKeys(pointId, mode) {
  const targetMode = mode || currentOxMode();
  if (targetMode === 'scenario') {
    return OX_LANGS.map((lang) => oxKey(pointId, personaSelect.value, lang.key));
  }
  const lang = currentTtsLanguage();
  return ALL_PERSONAS.map((persona) => oxKey(pointId, persona, lang));
}

// 코스가 바뀌면 이전 코스의 선정은 버리고, 사라진 스팟의 선정도 정리한다.
function pruneOxSelection(mode) {
  const targetMode = mode || currentOxMode();
  const courseId = activeCourseBundle?.course?.id || '';
  if (oxSelectionCourseIds[targetMode] !== courseId) {
    oxSelections[targetMode] = new Set();
    pendingCellStates[targetMode] = new Map();
    oxSelectionCourseIds[targetMode] = courseId;
    return;
  }
  const selection = oxSelections[targetMode];
  if (!selection.size) return;
  const pointIds = new Set(oxPoints().map((item) => String(item.obj.id)));
  [...selection].forEach((key) => {
    const pointId = decodeURIComponent(key.split('|')[0] || '');
    if (!pointIds.has(pointId)) selection.delete(key);
  });
  [...pendingCellStates[targetMode].keys()].forEach((key) => {
    const pointId = decodeURIComponent(key.split('|')[0] || '');
    if (!pointIds.has(pointId)) pendingCellStates[targetMode].delete(key);
  });
}

// 선정된 항목을 스팟·페르소나·언어 순서로 돌려준다.
function oxSelectedTargets(mode) {
  const targetMode = mode || currentOxMode();
  pruneOxSelection(targetMode);
  const selection = oxSelections[targetMode];
  const targets = [];
  oxPoints().forEach((item) => {
    ALL_PERSONAS.forEach((persona) => {
      OX_LANGS.forEach((lang) => {
        const key = oxKey(item.obj.id, persona, lang.key);
        if (!selection.has(key)) return;
        targets.push({
          ...item,
          persona,
          lang: lang.key,
          key,
          exists: oxExists(targetMode, item.obj, persona, item.isIntro, lang.key),
        });
      });
    });
  });
  return targets;
}

function updateOxSelectionSummary() {
  const summary = document.getElementById('oxSelectionSummary');
  const clearBtn = document.getElementById('oxSelectionClearBtn');
  const mode = currentOxMode();
  const targets = oxSelectedTargets(mode);
  const existingCount = targets.filter((target) => target.exists).length;
  const existingLabel = mode === 'tts' ? '기존 음성' : '기존 시나리오';
  const courseInfoSelected = mode === 'scenario' && isCourseInfoTranslationSelected();
  const courseInfoCount = courseInfoSelected ? selectedCourseInfoLanguages().length : 0;
  if (summary) {
    summary.innerHTML = targets.length || courseInfoSelected || courseInfoStatusMessage
      ? '<span class="ox-selection-count">선정 ' + (targets.length + courseInfoCount) + '개</span>'
        + (courseInfoSelected ? ' · <span class="ox-selection-count">코스정보 번역 선정 '
          + selectedCourseInfoLanguages().map((code) => TRANSLATE_LANG_LABELS[code]).join('·') + '</span>' : '')
        + (courseInfoStatusMessage
          ? ' · <span class="ox-selection-warning">' + courseInfoStatusMessage + '</span>' : '')
        + (existingCount
          ? ' · <span class="ox-selection-warning">' + existingLabel + ' ' + existingCount
            + '개 포함 — 생성하면 업데이트(덮어쓰기)됩니다</span>'
          : '')
        + (mode === 'scenario'
          ? ' · [일괄생성]을 누르면 코스정보는 코스정보만 번역하고, 한글은 생성, 외국어는 번역해 DB에 자동 저장합니다.'
          : ' · [일괄생성]을 누르면 조회 언어로 생성 후 DB에 자동 저장합니다.')
      : (mode === 'tts'
        ? '값 칸을 클릭해 생성 대상을 선정하세요. (- 시나리오 없음 · △ 시나리오만 있음) 페르소나 제목을 클릭하면 일괄 선택됩니다. 설정완료 붉은색 · 생성 완료 파란색 · 다음 조회 검정색'
        : '스팟명 다음 코스정보 영·일·중·프 칸을 클릭하면 코스정보 번역 대상이 선정됩니다. 한국어 모델명·길이·분위기 칸을 클릭해 한글 생성 대상을, 번역 영·일·중·프 O/X 칸을 클릭해 시나리오 번역 대상을 선정하세요. 선정한 뒤 [일괄생성]을 누르세요. 코스정보는 코스정보만 번역됩니다.');
  }
  if (clearBtn) clearBtn.disabled = targets.length === 0 && !courseInfoSelected;
  return targets;
}

// 행 체크박스(그 스팟 전체 조합)와 머리 체크박스(전체 조합)를 선정 상태에 맞춘다.
function syncOxCheckboxes() {
  const selection = oxSelectionSet();
  document.querySelectorAll('.point-check').forEach((cb) => {
    const keys = oxAllKeys(cb.dataset.id);
    const selectedCount = keys.filter((key) => selection.has(key)).length;
    cb.checked = keys.length > 0 && selectedCount === keys.length;
    cb.indeterminate = selectedCount > 0 && selectedCount < keys.length;
  });
  const header = document.getElementById('selectAllCheck');
  if (header) {
    const total = oxPoints().length
      * (currentOxMode() === 'scenario' ? OX_LANGS.length : ALL_PERSONAS.length);
    header.checked = total > 0 && selection.size >= total;
    header.indeterminate = selection.size > 0 && selection.size < total;
  }
}

// 선정 상태가 바뀌면 표를 다시 그리지 않고 칸·제목·체크박스 표시만 맞춘다(가로 스크롤 유지).
function syncOxSelectionUi() {
  const selection = oxSelectionSet();
  document.querySelectorAll('td.query-value[data-ox-key]').forEach((td) => {
    const selected = selection.has(td.dataset.oxKey);
    td.classList.toggle('cell-selected', selected);
    const btn = td.querySelector('button.query-value-btn');
    if (btn) {
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
      btn.title = td.dataset.oxLabel + ' ' + td.dataset.oxState
        + (selected ? ' · 생성 대상으로 선정됨 (다시 클릭하면 해제)' : ' · 클릭해 생성 대상으로 선정');
    }
  });
  const points = oxPoints();
  const lang = currentTtsLanguage();
  document.querySelectorAll('th[data-ox-scope]').forEach((th) => {
    const persona = th.dataset.oxPersona;
    const scopeLang = th.dataset.oxLang || '';
    const keys = points.flatMap((item) => {
      if (scopeLang === 'foreign') {
        return OX_LANGS.slice(1).map((l) => oxKey(item.obj.id, persona, l.key));
      }
      if (scopeLang) return [oxKey(item.obj.id, persona, scopeLang)];
      if (currentOxMode() === 'scenario') {
        return OX_LANGS.map((l) => oxKey(item.obj.id, persona, l.key));
      }
      return [oxKey(item.obj.id, persona, lang)];
    });
    const selectedCount = keys.filter((key) => selection.has(key)).length;
    th.classList.toggle('ox-head-selected', keys.length > 0 && selectedCount === keys.length);
    th.classList.toggle('ox-head-partial', selectedCount > 0 && selectedCount < keys.length);
  });
  syncOxCheckboxes();
  updateOxSelectionSummary();
}

// 클릭한 조합을 현재 페르소나로 맞춰 시나리오 수정 편집이 그 칸을 다루게 한다.
function setCurrentPersonaLang(persona, lang) {
  let changed = false;
  if (persona && personaSelect.value !== persona) { personaSelect.value = persona; changed = true; }
  if (lang && ttsLangSelect && ttsLangSelect.value !== lang) { ttsLangSelect.value = lang; changed = true; }
  if (changed) {
    syncToggleGroups();
    renderTtsAndScenarios();
  } else {
    syncOxSelectionUi();
  }
}

// 제목 일괄 선택/해제: 시나리오 한국어 제목은 한글 전체, 번역 제목은 외국어 전체,
// 언어 제목은 그 언어만, TTS 페르소나 제목은 조회 언어 전체다.
function toggleOxBulk(persona, scopeLang = '') {
  pruneOxSelection();
  const mode = currentOxMode();
  const selection = oxSelectionSet(mode);
  const lang = scopeLang && scopeLang !== 'foreign' ? scopeLang : currentTtsLanguage();
  const keys = oxPoints().flatMap((item) => {
    if (mode === 'scenario' && scopeLang === 'foreign') {
      return OX_LANGS.slice(1).map((l) => oxKey(item.obj.id, persona, l.key));
    }
    if (mode === 'scenario' && !scopeLang) {
      return OX_LANGS.map((l) => oxKey(item.obj.id, persona, l.key));
    }
    return [oxKey(item.obj.id, persona, lang)];
  });
  const allSelected = keys.length > 0 && keys.every((key) => selection.has(key));
  keys.forEach((key) => {
    if (allSelected) selection.delete(key);
    else selection.add(key);
  });
  if (allSelected) clearConfiguredForKeys(mode, keys);
  else applyConfiguredForKeys(mode, keys);
  setCurrentPersonaLang(persona, scopeLang === 'foreign' ? '' : lang);
}

function shortOptionLabel(selectEl, value) {
  return scenarioOptionLabel(selectEl, value)
    .replace(/\\s*\\([^)]*\\)\\s*$/, '')
    .replace(/\\s*톤\\s*$/, '');
}

function scenarioConfiguredValues() {
  const settings = currentScenarioGenerationSettings();
  return [
    settings.model || '-',
    shortOptionLabel(scenarioLengthSelect, settings.lengthMode),
    shortOptionLabel(scenarioToneSelect, settings.toneMode),
  ];
}

function formatRateLabel(rate) {
  const num = Number(rate);
  if (!Number.isFinite(num) || num <= 0) return '-';
  return String(Math.round(num * 100) / 100);
}

function voiceGenderLabel(voiceName) {
  const voice = allVoices.find((v) => v.name === voiceName);
  if (voice && voice.gender && voice.gender !== '성별 정보 없음') return voice.gender;
  const suffix = String(voiceName || '').split('-').pop();
  if (suffix === 'A' || suffix === 'B') return '여성';
  if (suffix === 'C' || suffix === 'D') return '남성';
  return '-';
}

function voiceModelShortLabel(voiceName) {
  const voice = allVoices.find((v) => v.name === voiceName);
  if (voice) return voice.shortName || voice.name;
  const name = String(voiceName || '').trim();
  if (!name) return '-';
  return name.replace(/^[a-z]{2,3}-[A-Z]{2}-/, '');
}

// 설정완료한 보이스로 생성될 때 표시할 성별·모델·속도 (페르소나 기본 보이스 반영)
function ttsConfiguredValues(persona, lang) {
  const voice = ttsVoiceForTarget(persona, lang);
  return [
    voiceGenderLabel(voice.voiceName),
    voiceModelShortLabel(voice.voiceName),
    formatRateLabel(voice.rate),
  ];
}

function configuredValuesFor(mode, persona, lang) {
  return mode === 'tts'
    ? ttsConfiguredValues(persona, lang)
    : scenarioConfiguredValues();
}

function settingsAppliedFor(mode, lang) {
  return mode === 'tts'
    ? Boolean(ttsVoiceSettingsByLang[lang])
    : scenarioSettingsApplied;
}

// 이미 설정완료한 상태로 항목을 선정하면 설정 내용을 붉은색으로 바로 표시한다.
function applyConfiguredForKeys(mode, keys) {
  (keys || []).forEach((key) => {
    const parts = key.split('|').map((part) => decodeURIComponent(part || ''));
    const persona = parts[1];
    const lang = parts[2];
    if (!settingsAppliedFor(mode, lang)) return;
    // 시나리오 설정(모델·길이·분위기)은 한글 생성에만 적용된다.
    if (mode === 'scenario' && lang !== 'ko') return;
    const pending = pendingCellStates[mode].get(key);
    if (pending && pending.state === 'completed') return;
    pendingCellStates[mode].set(key, {
      state: 'configured',
      values: configuredValuesFor(mode, persona, lang),
    });
  });
}

function clearConfiguredForKeys(mode, keys) {
  (keys || []).forEach((key) => {
    const pending = pendingCellStates[mode].get(key);
    if (pending && pending.state === 'configured') pendingCellStates[mode].delete(key);
  });
}

function markCellCompleted(mode, key, values) {
  pendingCellStates[mode].set(key, { state: 'completed', values });
}

// 다음 조회부터는 생성 완료(파란색) 표시를 지워 DB 값 검정색으로 보여준다.
// 아직 생성하지 않은 설정완료(붉은색) 표시는 유지한다.
function clearCompletedCellStates(mode) {
  [...pendingCellStates[mode].entries()].forEach(([key, pending]) => {
    if (pending.state === 'completed') pendingCellStates[mode].delete(key);
  });
}

// DB 기준 표시값: 시나리오는 생성모델·길이·분위기(없으면 '-'),
// TTS는 성별·모델·속도(시나리오 없으면 '-', 시나리오만 있으면 '△').
function personaBaseCellValues(mode, pointObj, isIntro, persona, lang) {
  if (mode === 'scenario') {
    const labels = scenarioGenerationLabels(pointObj, persona, lang);
    const values = [labels.modelLabel, labels.lengthLabel, labels.toneLabel];
    return {
      values,
      stateClass: values.every((value) => value === '-') ? 'state-miss' : '',
      stateLabel: labels.generated ? '시나리오 생성 정보 있음' : '시나리오 생성 정보 없음',
    };
  }
  if (!scenarioBodyExists(pointObj, persona, isIntro, lang)) {
    return { values: ['-', '-', '-'], stateClass: 'state-miss', stateLabel: '시나리오 없음' };
  }
  const audioMap = pointObj.dbAudioUrls || pointObj.audioUrls || {};
  const suffix = lang === 'ko' ? '' : '_' + lang;
  const audioUrl = audioMap[persona + suffix] || '';
  if (!audioUrl) {
    return { values: ['△', '△', '△'], stateClass: 'state-partial', stateLabel: '시나리오만 있음 · TTS 음성 없음' };
  }
  const voiceName = audioMap[persona + suffix + '_voice'] || '';
  const rate = audioMap[persona + suffix + '_rate'] || '';
  return {
    values: [
      voiceName ? voiceGenderLabel(voiceName) : '-',
      voiceName ? voiceModelShortLabel(voiceName) : (ttsModelLabel('', audioUrl) || '-'),
      formatRateLabel(rate),
    ],
    stateClass: '',
    stateLabel: 'TTS 음성 있음',
  };
}

// 페르소나별 값 3칸. 칸을 클릭하면 그 조합이 생성 대상으로 선정/해제된다.
function personaValueCells(pointObj, isIntro, persona, langKey, isGroupStart) {
  const mode = currentOxMode();
  const key = oxKey(pointObj.id, persona, langKey);
  const pending = pendingCellStates[mode].get(key);
  const base = personaBaseCellValues(mode, pointObj, isIntro, persona, langKey);
  const values = pending ? pending.values : base.values;
  const stateClass = pending ? 'state-' + pending.state : base.stateClass;
  const stateLabel = pending
    ? (pending.state === 'configured' ? '설정완료 · 생성 전' : '생성 완료')
    : base.stateLabel;
  const fieldLabels = mode === 'tts'
    ? ['성별', '모델', '속도']
    : ['생성모델', '길이', '분위기'];
  const langLabel = (OX_LANGS.find((lang) => lang.key === langKey) || {}).label || langKey;
  const selected = oxSelectionSet(mode).has(key);
  return values.map((value, i) => {
    const td = document.createElement('td');
    td.className = 'query-value ' + stateClass
      + (i === 0 && isGroupStart ? ' query-group-start' : '')
      + (selected ? ' cell-selected' : '');
    const label = (PERSONA_LABELS[persona] || persona) + ' · ' + langLabel + ' · ' + fieldLabels[i];
    td.dataset.oxKey = key;
    td.dataset.oxLabel = label;
    td.dataset.oxState = stateLabel + ' · ' + value;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'query-value-btn';
    btn.textContent = value;
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    btn.setAttribute('aria-label', label + ' ' + value + ' · ' + stateLabel + ' · 생성 대상 선정');
    btn.title = label + ' ' + stateLabel + ' · ' + value
      + (selected
        ? ' · 생성 대상으로 선정됨 (다시 클릭하면 해제)'
        : ' · 클릭해 생성 대상으로 선정');
    btn.addEventListener('click', () => {
      pruneOxSelection();
      const selection = oxSelectionSet(mode);
      if (selection.has(key)) {
        selection.delete(key);
        clearConfiguredForKeys(mode, [key]);
        renderTtsAndScenarios();
      } else {
        selection.add(key);
        applyConfiguredForKeys(mode, [key]);
        setCurrentPersonaLang(persona, langKey);
        renderTtsAndScenarios();
      }
    });
    td.appendChild(btn);
    return td;
  });
}

// 시나리오 표의 한국어 모델명·길이·분위기 3칸 (조회 페르소나 기준).
// 칸을 클릭하면 그 스팟의 한글 버전이 생성 대상으로 선정/해제된다.
// 설정완료+한글 선정이면 붉은색, 한글 생성 완료면 파란색, 그 외에는 DB 생성 정보 검정색('-' 포함).
function scenarioSettingCells(pointObj, isIntro, persona) {
  const key = oxKey(pointObj.id, persona, 'ko');
  const pending = pendingCellStates.scenario.get(key);
  const selected = oxSelectionSet('scenario').has(key);
  let values;
  let stateClass = '';
  let stateLabel;
  if (pending) {
    values = pending.values;
    stateClass = 'state-' + pending.state;
    stateLabel = pending.state === 'configured' ? '설정완료 · 한글 생성 전' : '생성 완료';
  } else if (scenarioSettingsApplied && selected) {
    values = scenarioConfiguredValues();
    stateClass = 'state-configured';
    stateLabel = '설정완료 · 한글 생성 전';
  } else {
    const labels = scenarioGenerationLabels(pointObj, persona, 'ko');
    values = [labels.modelLabel, labels.lengthLabel, labels.toneLabel];
    if (!labels.generated) stateClass = 'state-miss';
    stateLabel = labels.existing
      ? '한국어 시나리오 본문 있음 · 생성 정보 없음'
      : (labels.generated ? '한국어 시나리오 생성 정보 있음' : '한국어 시나리오 없음');
  }
  const fieldLabels = ['모델명', '길이', '분위기'];
  return values.map((value, i) => {
    const td = document.createElement('td');
    td.className = 'query-value query-setting ' + stateClass + (selected ? ' cell-selected' : '');
    const label = (PERSONA_LABELS[persona] || persona) + ' · 한국어 · ' + fieldLabels[i];
    td.dataset.oxKey = key;
    td.dataset.oxLabel = label;
    td.dataset.oxState = stateLabel + ' · ' + value;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'query-value-btn';
    btn.textContent = value;
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    btn.setAttribute('aria-label', label + ' ' + value + ' · ' + stateLabel + ' · 한글 생성 대상 선정');
    btn.title = label + ' ' + stateLabel + ' · ' + value
      + (selected
        ? ' · 한글 생성 대상으로 선정됨 (다시 클릭하면 해제)'
        : ' · 클릭해 한글 생성 대상으로 선정');
    btn.addEventListener('click', () => {
      pruneOxSelection();
      const selection = oxSelectionSet('scenario');
      if (selection.has(key)) {
        selection.delete(key);
        clearConfiguredForKeys('scenario', [key]);
        renderTtsAndScenarios();
      } else {
        selection.add(key);
        applyConfiguredForKeys('scenario', [key]);
        setCurrentPersonaLang(persona, 'ko');
        renderTtsAndScenarios();
      }
    });
    td.appendChild(btn);
    return td;
  });
}

// 시나리오 표의 번역 영·일·중·프 O/X 칸 (조회 페르소나 기준).
// O는 해당 언어 번역 본문이 있다는 뜻이고, 칸을 클릭하면 번역 대상으로 선정/해제된다.
function scenarioOxCells(pointObj, isIntro, persona, isGroupStart) {
  return OX_LANGS.slice(1).map((lang, i) => {
    const key = oxKey(pointObj.id, persona, lang.key);
    const exists = scenarioBodyExists(pointObj, persona, isIntro, lang.key);
    const pending = pendingCellStates.scenario.get(key);
    const value = exists || (pending && pending.state === 'completed') ? 'O' : 'X';
    const stateClass = pending
      ? 'state-' + pending.state
      : (exists ? '' : 'state-miss');
    const stateLabel = pending
      ? (pending.state === 'configured' ? '설정완료 · 한글 생성 전' : '생성 완료')
      : (exists ? '시나리오 있음' : '시나리오 없음');
    const selected = oxSelectionSet('scenario').has(key);
    const td = document.createElement('td');
    td.className = 'query-value ' + stateClass
      + (i === 0 && isGroupStart ? ' query-group-start' : '')
      + (selected ? ' cell-selected' : '');
    const label = (PERSONA_LABELS[persona] || persona) + ' · ' + lang.label;
    td.dataset.oxKey = key;
    td.dataset.oxLabel = label;
    td.dataset.oxState = stateLabel + ' · ' + value;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'query-value-btn';
    btn.textContent = value;
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    btn.setAttribute('aria-label', label + ' ' + value + ' · ' + stateLabel + ' · 선정');
    btn.title = label + ' ' + stateLabel + ' · ' + value
      + (selected
        ? ' · 선정됨 (다시 클릭하면 해제)'
        : (lang.key === 'ko'
          ? ' · 클릭해 한글 생성 대상으로 선정'
          : ' · 클릭해 번역 대상으로 선정'));
    btn.addEventListener('click', () => {
      pruneOxSelection();
      const selection = oxSelectionSet('scenario');
      if (selection.has(key)) {
        selection.delete(key);
        clearConfiguredForKeys('scenario', [key]);
        renderTtsAndScenarios();
      } else {
        selection.add(key);
        applyConfiguredForKeys('scenario', [key]);
        setCurrentPersonaLang(persona, lang.key);
        renderTtsAndScenarios();
      }
    });
    td.appendChild(btn);
    return td;
  });
}

function recordScenarioGeneration(pointObj, persona, lang, settings) {
  const meta = { ...settings, language: lang, generatedAt: new Date().toISOString() };
  if (lang === 'ko') {
    ensurePointPersonaScript(pointObj, persona).generation = meta;
  } else {
    ensureScenarioTranslation(pointObj, lang).scriptGeneration[persona] = meta;
  }
}

function getTtsPointSummary(pointObj, persona, isIntro, idx) {
  const sc = ensurePointPersonaScript(pointObj, persona);
  const lang = currentTtsLanguage();
  const tr = lang === 'ko' ? null : pointObj.translations?.[lang];
  const mainText = lang === 'ko'
    ? (sc.body || '').trim()
    : String(tr?.scriptBodies?.[persona] || tr?.scriptBodies?.story || '').trim();
  const walkObj = !isIntro ? getWalkPersona(pointObj, persona) : null;
  const walkText = lang === 'ko'
    ? (walkObj ? (walkObj.body || '').trim() : '')
    : (!isIntro ? String(tr?.walkingBodies?.[persona] || tr?.walkingBodies?.story || '').trim() : '');
  const lat = pointObj.coords?.latitude ?? '';
  const lng = pointObj.coords?.longitude ?? '';
  const audioMap = pointObj.dbAudioUrls || pointObj.audioUrls || {};
  const suffix = lang === 'ko' ? '' : '_' + lang;
  const audioUrl = audioMap ? (audioMap[persona + suffix] || '') : '';
  const audioDone = Boolean(audioUrl);
  const walkAudioDone = Boolean(audioMap && (audioMap['walk_' + persona + suffix]
    || (lang === 'ko' && persona === 'story' && audioMap.walk)));
  const isDone = audioDone && (!walkText || walkAudioDone);
  // DB에 이미 생성된 음성은 이동 멘트만 없어도 '미생성'으로 뭉뚱그리지 않는다.
  const statusLabel = isDone
    ? 'TTS 업로드됨'
    : (audioDone
      ? '해설 업로드됨 · 이동 미생성'
      : (walkAudioDone ? '해설 미생성 · 이동 업로드됨' : 'TTS 미생성'));
  const chars = mainText.length + walkText.length;
  const exactBodies = getScenarioExactBodies(pointObj, persona, isIntro, lang);
  const scenarioChars = exactBodies.body.trim().length + exactBodies.walkBody.trim().length;
  const scenarioStatusLabel = (exactBodies.body.trim() ? '시나리오 있음' : '시나리오 없음')
    + (isIntro ? '' : (exactBodies.walkBody.trim() ? ' · 이동 있음' : ' · 이동 없음'));
  const generationLabels = scenarioGenerationLabels(pointObj, persona, lang);

  const generatedVoice = audioMap ? (audioMap[persona + suffix + '_voice'] || '') : '';
  const generatedModel = ttsModelLabel(generatedVoice, audioUrl);
  const configuredLabel = configuredVoiceModelLabel();
  const configuredVoiceName = voiceSelect ? voiceSelect.value : '';
  // 보이스 모델명은 DB에 생성된 값이 있을 때만 표시하고, 없으면 '-'로 표시한다.
  // DB 음성이 설정과 다른 보이스로 생성돼 있으면 설정값과 DB 값을 함께 보여준다.
  const voiceModelLabel = !audioDone || !generatedModel
    ? '-'
    : (generatedVoice && generatedVoice === configuredVoiceName
      ? generatedModel
      : (configuredLabel
        ? '설정 ' + configuredLabel + ' (DB ' + generatedModel + ')'
        : generatedModel));
  return {
    id: pointObj.id,
    isIntro,
    idx,
    name: pointObj.name || pointObj.id,
    // 시나리오·TTS 조회 화면의 스팟명은 조회 언어와 무관하게 항상 한국어 원문으로 표시한다.
    displayName: pointObj.name || pointObj.id,
    voiceModelLabel,
    statusLabel,
    scenarioStatusLabel,
    scenarioChars,
    exactBody: exactBodies.body,
    exactWalkBody: exactBodies.walkBody,
    generationLabels,
    audioDone,
    walkAudioDone,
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
  const total = studioMode === 'scenario'
    ? introSum.scenarioChars + stopSums.reduce((acc, s) => acc + s.scenarioChars, 0)
    : introSum.chars + stopSums.reduce((acc, s) => acc + s.chars, 0);
  charSummary.textContent = '선택 코스 총 ' + total.toLocaleString() + '자';
}

async function generateSingleScenario(pointObj, isIntro, idx, persona, btnEl, shouldRender = true, langOverride = '') {
  if (!activeCourseBundle) return false;
  if (btnEl) btnEl.disabled = true;
  // 시나리오 생성은 한국어로만 한다. 외국어는 한국어 원문 번역([일괄생성])으로 만든다.
  if (langOverride && langOverride !== 'ko') {
    appendLog('! 외국어 시나리오는 직접 생성하지 않습니다. 한국어 원문을 만든 뒤 외국어 칸을 선정해 [일괄생성]을 눌러 주세요.');
    return false;
  }
  const lang = 'ko';
  const tr = null;
  const courseTr = null;
  const displayName = pointObj.name || ('스팟 ' + (idx + 1));
  const label = isIntro ? '인트로' : displayName;
  const settings = currentScenarioGenerationSettings();
  appendLog('[시나리오 생성] ' + label + ' (' + scenarioLanguageLabel(lang) + ' · '
    + (PERSONA_LABELS[persona] || persona) + (isIntro ? ' 인트로' : ' 해설+이동 멘트')
    + ' · ' + settings.model + ')');
  try {
    const exactBodies = getScenarioExactBodies(pointObj, persona, isIntro, lang);
    const koreanBodies = lang === 'ko' ? exactBodies : getScenarioExactBodies(pointObj, persona, isIntro, 'ko');
    const data = await postJson('api/scenario/generate', {
      courseTitle: courseTr?.title || activeCourseBundle.course.title || '',
      region: courseTr?.region || activeCourseBundle.course.region || '',
      theme: courseTr?.theme || activeCourseBundle.course.theme || '',
      pointName: displayName,
      era: tr?.era || pointObj.era || '',
      designation: tr?.designation || pointObj.designation || '',
      summary: tr?.summary || pointObj.summary || (isIntro ? (courseTr?.subtitle || activeCourseBundle.course.subtitle || '') : ''),
      approachCue: tr?.approachCue || pointObj.approachCue || '',
      persona,
      language: lang,
      model: settings.model,
      lengthMode: settings.lengthMode,
      toneMode: settings.toneMode,
      includeWalk: !isIntro,
      extraInstruction: scenarioExtraPromptInput.value.trim(),
      currentDraft: {
        title: '',
        body: exactBodies.body || koreanBodies.body || '',
        walkTitle: '',
        walkBody: exactBodies.walkBody || koreanBodies.walkBody || '',
      },
    });

    setScenarioExactBodies(
      pointObj, persona, isIntro, lang,
      data.scenario.body || '', data.scenario.walkBody || ''
    );
    recordScenarioGeneration(pointObj, persona, lang, settings);
    setScenarioDirty(true);
    if (shouldRender) renderTtsAndScenarios();
    appendLog('[시나리오 생성 완료] ' + label);
    return true;
  } catch (e) {
    appendLog('! 시나리오 생성 오류: ' + e.message);
    return false;
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

function scenarioTargetsByIds(ids) {
  if (!activeCourseBundle) return [];
  const wanted = new Set(ids || []);
  return [
    { obj: activeCourseBundle.intro, isIntro: true, idx: -1 },
    ...activeCourseBundle.stops.map((sp, idx) => ({ obj: sp, isIntro: false, idx })),
  ].filter((item) => wanted.has(item.obj.id));
}

function setScenarioGeneratingUi() {
  ['scenarioQueryBtn', 'scenarioSettingsOpenBtn', 'scenarioBulkGenerateBtn',
    'scenarioSettingsDoneBtn'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = scenarioGenerating || courseInfoTranslating;
  });
  renderCourseInfoTranslationStatus();
}

// 이미 있는 항목(O)을 골라 생성하면 기존 내용이 새 내용으로 업데이트된다는 주의경고.
// 사용자가 취소하면 생성을 시작하지 않는다.
async function confirmOxOverwrite(targets, kindLabel) {
  const existing = (targets || []).filter((target) => target.exists);
  if (!existing.length) return true;
  appendLog('[주의] 이미 생성된 ' + kindLabel + ' ' + existing.length
    + '개가 포함되어 있습니다. 생성하면 기존 내용이 새 내용으로 업데이트(덮어쓰기)됩니다.');
  return showConfirmModal(
    '이미 생성된 ' + kindLabel + ' ' + existing.length + '개가 포함되어 있습니다.\\n'
    + '생성하면 기존 내용이 새 내용으로 업데이트(덮어쓰기)됩니다.\\n계속할까요?',
    { title: '덮어쓰기 확인', confirmLabel: '계속' }
  );
}

async function generateSelectedScenarios(ids, personas, oxTargets) {
  if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
  if (scenarioGenerating) return appendLog('! 시나리오 생성이 이미 진행 중입니다.');
  // 선정한 대상이 있으면 그 스팟·페르소나·언어 조합 그대로 생성한다.
  const useOxTargets = Array.isArray(oxTargets) && oxTargets.length > 0;
  const targets = useOxTargets ? oxTargets : scenarioTargetsByIds(ids);
  if (!targets.length) return appendLog('! 생성할 스팟을 하나 이상 선택하세요.');
  const personaList = (personas && personas.length ? personas : [personaSelect.value]);
  const settings = currentScenarioGenerationSettings();
  scenarioGenerating = true;
  setScenarioGeneratingUi();
  appendLog(useOxTargets
    ? '[시나리오 일괄생성] 선정 ' + targets.length + '개 항목 · ' + settings.model + ' 생성 시작...'
    : '[시나리오 일괄생성] 한국어 · '
      + personaList.map((persona) => PERSONA_LABELS[persona] || persona).join('·')
      + ' · 선택 ' + targets.length + '개 항목 · ' + settings.model + ' 생성 시작...');
  let success = 0;
  let failed = 0;
  try {
    if (useOxTargets) {
      for (const item of targets) {
        const ok = await generateSingleScenario(
          item.obj, item.isIntro, item.idx, item.persona, null, false, item.lang
        );
        if (ok) {
          success += 1;
          // 생성 완료 항목은 파란색으로 표시하고 선정에서 뺀다. 다음 조회부터 검정색.
          markCellCompleted('scenario', item.key, scenarioConfiguredValues());
          oxSelections.scenario.delete(item.key);
        } else {
          failed += 1;
        }
      }
    } else {
      for (const persona of personaList) {
        for (const item of targets) {
          const ok = await generateSingleScenario(item.obj, item.isIntro, item.idx, persona, null, false);
          if (ok) success += 1; else failed += 1;
        }
      }
    }
    renderTtsAndScenarios();
    appendLog('[시나리오 일괄생성 완료] 성공 ' + success + '개'
      + (failed ? ' · 실패 ' + failed + '개' : ''));
    // 일괄생성이 끝나면 따로 저장 버튼을 누르지 않아도 DB에 자동 저장한다.
    if (success > 0) {
      appendLog('[자동 저장] 생성된 시나리오를 DB에 저장합니다...');
      const saved = await saveScenariosToDb();
      if (!saved) {
        appendLog('! 자동 저장에 실패했습니다. 수정 내용이 화면에 남아 있으니 다시 시도해 주세요.');
      }
    }
  } finally {
    scenarioGenerating = false;
    setScenarioGeneratingUi();
  }
}

// 외국어 시나리오는 한국어 원문을 번역해 만든다.
async function translateSingleScenario(item) {
  const korean = getScenarioExactBodies(item.obj, item.persona, item.isIntro, 'ko');
  const label = item.isIntro ? '인트로' : (item.obj.name || ('스팟 ' + (item.idx + 1)));
  if (!korean.body.trim()) {
    appendLog('! [번역 건너뜀] ' + label + ' · ' + (PERSONA_LABELS[item.persona] || item.persona)
      + ' 한국어 원문이 없습니다. 먼저 한글(한)을 선정해 [일괄생성]해 주세요.');
    return false;
  }
  const settings = currentScenarioGenerationSettings();
  appendLog('[시나리오 번역생성] ' + label + ' (' + scenarioLanguageLabel(item.lang) + ' · '
    + (PERSONA_LABELS[item.persona] || item.persona) + ' · 한국어 원문 번역 · ' + settings.model + ')');
  try {
    const data = await postJson('api/scenario/translate', {
      model: settings.model,
      language: item.lang,
      persona: item.persona,
      pointName: item.obj.name || '',
      includeWalk: !item.isIntro,
      body: korean.body,
      walkBody: korean.walkBody || '',
    });
    setScenarioExactBodies(
      item.obj, item.persona, item.isIntro, item.lang,
      data.scenario.body || '', data.scenario.walkBody || ''
    );
    recordScenarioGeneration(item.obj, item.persona, item.lang, settings);
    setScenarioDirty(true);
    appendLog('[시나리오 번역생성 완료] ' + label + ' · ' + scenarioLanguageLabel(item.lang));
    return true;
  } catch (e) {
    appendLog('! 시나리오 번역생성 오류: ' + e.message);
    return false;
  }
}

async function translateSelectedScenarios(targets) {
  if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
  if (scenarioGenerating) return appendLog('! 시나리오 생성이 이미 진행 중입니다.');
  const foreign = (targets || []).filter((target) => target.lang !== 'ko');
  if (!foreign.length) {
    return appendLog('! 번역 대상이 없습니다. 조회 결과에서 영·일·중·프 칸을 클릭해 선정하세요.');
  }
  scenarioGenerating = true;
  setScenarioGeneratingUi();
  appendLog('[시나리오 번역생성] 선정 ' + foreign.length + '개 항목 · 한국어 원문 번역 시작...');
  let success = 0;
  let failed = 0;
  try {
    // 무료 한도는 요청 건수 기준이라 스팟마다 호출하지 않는다.
    // 같은 언어·페르소나는 인트로+스팟 11개까지 한 번에 번역한다.
    // 묶음이 실패하면 절반으로 나눠 다시 시도해, 큰 묶음의 시간 초과·
    // 응답 잘림이 전체 실패로 이어지지 않게 한다.
    const settings = currentScenarioGenerationSettings();
    const groups = new Map();
    for (const item of foreign) {
      const korean = getScenarioExactBodies(item.obj, item.persona, item.isIntro, 'ko');
      if (!korean.body.trim()) {
        failed += 1;
        appendLog('! [번역 건너뜀] ' + (item.isIntro ? '인트로' : item.obj.name)
          + ' 한국어 원문이 없습니다.');
        continue;
      }
      const groupKey = item.lang + '|' + item.persona;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push({ item, korean });
    }
    const translatePart = async (part) => {
      const first = part[0].item;
      appendLog('[시나리오 번역생성] ' + scenarioLanguageLabel(first.lang)
        + ' · ' + (PERSONA_LABELS[first.persona] || first.persona)
        + ' · ' + part.length + '개 항목 묶음 번역 중...');
      try {
        const data = await postJson('api/scenario/translate', {
          model: settings.model,
          language: first.lang,
          persona: first.persona,
          items: part.map(({ item, korean }) => ({
            key: item.key,
            pointName: item.obj.name || '',
            includeWalk: !item.isIntro,
            body: korean.body,
            walkBody: korean.walkBody || '',
          })),
        });
        const byKey = new Map((data.items || []).map((entry) => [entry.key, entry]));
        const missingPart = part.filter(({ item }) => !byKey.get(item.key)?.body);
        for (const { item } of part) {
          const translated = byKey.get(item.key);
          if (!translated?.body) continue;
          setScenarioExactBodies(
            item.obj, item.persona, item.isIntro, item.lang,
            translated.body, item.isIntro ? '' : (translated.walkBody || ''));
          recordScenarioGeneration(item.obj, item.persona, item.lang, settings);
          setScenarioDirty(true);
          success += 1;
          markCellCompleted('scenario', item.key, scenarioConfiguredValues());
          oxSelections.scenario.delete(item.key);
        }
        if (missingPart.length && missingPart.length < part.length) {
          await translatePart(missingPart);
        } else if (missingPart.length) {
          failed += missingPart.length;
        }
      } catch (e) {
        if (part.length > 1) {
          appendLog('! 시나리오 번역생성 오류: ' + e.message
            + ' · 묶음을 나눠 다시 시도합니다.');
          const half = Math.ceil(part.length / 2);
          await translatePart(part.slice(0, half));
          await translatePart(part.slice(half));
        } else {
          failed += 1;
          appendLog('! 시나리오 번역생성 오류: ' + e.message);
        }
      }
    };
    for (const entries of groups.values()) {
      const chunks = [];
      let chunk = [];
      let chunkChars = 0;
      for (const entry of entries) {
        const chars = entry.korean.body.length + (entry.korean.walkBody || '').length;
        if (chunk.length && (chunkChars + chars > 10000 || chunk.length >= 11)) {
          chunks.push(chunk);
          chunk = [];
          chunkChars = 0;
        }
        chunk.push(entry);
        chunkChars += chars;
      }
      if (chunk.length) chunks.push(chunk);
      for (const part of chunks) {
        await translatePart(part);
      }
    }
    renderTtsAndScenarios();
    appendLog('[시나리오 번역생성 완료] 성공 ' + success + '개'
      + (failed ? ' · 실패/건너뜀 ' + failed + '개' : ''));
    if (success > 0) {
      appendLog('[자동 저장] 번역된 시나리오를 DB에 저장합니다...');
      const saved = await saveScenariosToDb();
      if (!saved) {
        appendLog('! 자동 저장에 실패했습니다. 수정 내용이 화면에 남아 있으니 다시 시도해 주세요.');
      }
    }
  } finally {
    scenarioGenerating = false;
    setScenarioGeneratingUi();
  }
}

async function saveScenariosToDb() {
  if (!activeCourseBundle) {
    appendLog('! 저장할 코스가 없습니다.');
    return false;
  }
  if (activeCourseBundle.light) {
    appendLog('! 코스 상세를 아직 불러오지 못해 저장할 수 없습니다.');
    return false;
  }
  const payload = buildCourseSavePayload({
    ...activeCourseBundle.course,
    spots: activeCourseBundle.stops.map((sp) => ({
      ...sp,
      lat: Number(sp.coords?.latitude ?? sp.lat ?? 35.1796),
      lng: Number(sp.coords?.longitude ?? sp.lng ?? 129.0756),
    })),
    routePoints: activeCourseBundle.routePoints || activeCourseBundle.course?.routePoints || [],
    intro: activeCourseBundle.intro,
  });

  appendLog('[시나리오 DB 저장] "' + payload.course.title + '" 시나리오 저장 중...');
  try {
    await postJson('api/courses/save', payload);
    setScenarioDirty(false);
    appendLog('[시나리오 DB 저장 완료] 최신 시나리오가 DB에 반영되었습니다.');
    await loadCourses(payload.course.id);
    return true;
  } catch (e) {
    appendLog('! 시나리오 DB 저장 오류: ' + e.message);
    return false;
  }
}


// 스팟명을 누르면 열리는 시나리오 수정 팝업. 이미지 없이 본문·이동 멘트만 수정한다.
function openScenarioEditorPopup(pointObj, isIntro, idx, persona, displayName) {
  const existing = document.getElementById('scenarioEditorPopup');
  if (existing) existing.remove();
  const lang = currentTtsLanguage();
  const exact = getScenarioExactBodies(pointObj, persona, isIntro, lang);
  const personaLabel = PERSONA_LABELS[persona] || persona;
  const langLabel = scenarioLanguageLabel(lang);

  const overlay = document.createElement('div');
  overlay.id = 'scenarioEditorPopup';
  overlay.className = 'voice-popup-overlay';
  const panel = document.createElement('div');
  panel.className = 'voice-popup-panel scenario-editor-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', displayName + ' 시나리오 수정');

  const head = document.createElement('div');
  head.className = 'voice-popup-head';
  const title = document.createElement('span');
  title.className = 'section-title';
  title.textContent = (isIntro ? '인트로' : displayName) + ' 시나리오 수정';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'voice-popup-close';
  closeBtn.textContent = '✕';
  closeBtn.title = '닫기';
  closeBtn.setAttribute('aria-label', '시나리오 수정 팝업 닫기');
  head.append(title, closeBtn);

  const meta = document.createElement('div');
  meta.className = 'badge';
  meta.style.marginTop = '10px';
  meta.textContent = (isIntro ? '인트로' : '스팟 ' + (idx + 1)) + ' · ' + personaLabel + ' · ' + langLabel;

  const bodyLbl = document.createElement('label');
  bodyLbl.textContent = (isIntro ? '인트로' : '해설') + ' 시나리오 · ' + langLabel + ' · ' + personaLabel;
  const bodyArea = document.createElement('textarea');
  bodyArea.rows = 8;
  bodyArea.placeholder = (isIntro ? '인트로' : '해설') + ' 시나리오 · ' + langLabel + ' · ' + personaLabel
    + ' (스팟명은 부제로 따로 쓰지 말고 본문 흐름에 자연스럽게 녹여 주세요)';
  bodyArea.value = exact.body || '';
  bodyArea.addEventListener('input', (e) => {
    const cur = getScenarioExactBodies(pointObj, persona, isIntro, lang);
    setScenarioExactBodies(pointObj, persona, isIntro, lang, e.target.value, cur.walkBody);
    setScenarioDirty(true);
    updateTotalCharsBadge();
  });

  panel.append(head, meta, bodyLbl, bodyArea);

  if (!isIntro) {
    const walkLbl = document.createElement('label');
    walkLbl.textContent = '이동 멘트 · ' + langLabel + ' · ' + personaLabel;
    const walkBodyArea = document.createElement('textarea');
    walkBodyArea.rows = 4;
    walkBodyArea.placeholder = '이동 멘트 시나리오 · ' + langLabel + ' · ' + personaLabel
      + ' (제목 없이 다음 장소와 이동 흐름을 문장에 녹여 주세요)';
    walkBodyArea.value = exact.walkBody || '';
    walkBodyArea.addEventListener('input', (e) => {
      const cur = getScenarioExactBodies(pointObj, persona, isIntro, lang);
      setScenarioExactBodies(pointObj, persona, isIntro, lang, cur.body, e.target.value);
      setScenarioDirty(true);
      updateTotalCharsBadge();
    });
    panel.append(walkLbl, walkBodyArea);
  }

  const foot = document.createElement('div');
  foot.className = 'voice-popup-foot';
  const spacer = document.createElement('span');
  spacer.className = 'spacer';
  const genBtn = document.createElement('button');
  genBtn.type = 'button';
  genBtn.className = 'emerald';
  genBtn.textContent = lang === 'ko' ? '시나리오 생성' : '번역 생성';
  genBtn.title = lang === 'ko'
    ? '한국어로 생성하고 DB에 자동 저장합니다'
    : '한국어 원문을 번역해 생성하고 DB에 자동 저장합니다';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'secondary';
  saveBtn.textContent = '저장';
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'secondary';
  cancelBtn.textContent = '닫기';
  foot.append(spacer, genBtn, saveBtn, cancelBtn);
  panel.appendChild(foot);
  overlay.appendChild(panel);

  const closePopup = () => {
    document.removeEventListener('keydown', onKeydown);
    overlay.remove();
    // 수정한 본문이 조회 결과에 바로 반영되게 다시 그린다.
    renderTtsAndScenarios();
  };
  const onKeydown = (e) => {
    if (e.key === 'Escape') closePopup();
  };
  closeBtn.addEventListener('click', closePopup);
  cancelBtn.addEventListener('click', closePopup);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closePopup();
  });
  document.addEventListener('keydown', onKeydown);

  genBtn.addEventListener('click', async () => {
    const target = {
      obj: pointObj, isIntro, idx, persona, lang,
      key: oxKey(pointObj.id, persona, lang),
      exists: scenarioBodyExists(pointObj, persona, isIntro, lang),
    };
    if (!(await confirmOxOverwrite([target], '시나리오'))) {
      return appendLog('[안내] 기존 시나리오 업데이트를 취소했습니다.');
    }
    genBtn.disabled = true;
    saveBtn.disabled = true;
    try {
      if (lang === 'ko') {
        await generateSelectedScenarios([], [persona], [target]);
      } else {
        await translateSelectedScenarios([target]);
      }
    } finally {
      // 생성·자동 저장 후에는 코스가 다시 불러와져 팝업의 옛 참조를 쓰면 안 되므로 닫는다.
      closePopup();
    }
  });
  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중...';
    try {
      const saved = await saveScenariosToDb();
      if (saved) closePopup();
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = '저장';
    }
  });

  document.body.appendChild(overlay);
  bodyArea.focus();
}

function buildPointTableRows(pointObj, isIntro, idx, persona) {
  const isScenarioMode = studioMode === 'scenario';
  const sum = getTtsPointSummary(pointObj, persona, isIntro, idx);
  const tr = document.createElement('tr');

  const checkTd = document.createElement('td');
  checkTd.className = 'query-check';
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.className = 'point-check';
  cb.dataset.id = sum.id;
  // 행 체크박스는 그 스팟의 전 페르소나(조회 언어) 조합을 일괄 선정/해제한다.
  const rowKeys = oxAllKeys(sum.id);
  const rowSelectedCount = rowKeys.filter((key) => oxSelectionSet().has(key)).length;
  cb.checked = rowSelectedCount === rowKeys.length;
  cb.indeterminate = rowSelectedCount > 0 && rowSelectedCount < rowKeys.length;
  cb.setAttribute('aria-label', sum.displayName + (isScenarioMode ? ' 조회 페르소나·전 언어 일괄선택' : ' 전체 페르소나 일괄선택'));
  cb.title = sum.displayName + (isScenarioMode ? ' 조회 페르소나·전 언어 일괄 선택/해제' : ' 전 페르소나 일괄 선택/해제 (조회 언어)');
  cb.addEventListener('change', () => {
    pruneOxSelection();
    const mode = currentOxMode();
    const selection = oxSelectionSet(mode);
    rowKeys.forEach((key) => {
      if (cb.checked) selection.add(key);
      else selection.delete(key);
    });
    if (cb.checked) applyConfiguredForKeys(mode, rowKeys);
    else clearConfiguredForKeys(mode, rowKeys);
    renderTtsAndScenarios();
  });
  checkTd.appendChild(cb);

  const numTd = document.createElement('td');
  numTd.className = 'query-num';
  numTd.textContent = isIntro ? '인트로' : String(idx + 1);

  const nameTd = document.createElement('td');
  const nameBtn = document.createElement('button');
  nameBtn.type = 'button';
  nameBtn.className = 'query-name query-name-btn';
  nameBtn.textContent = sum.displayName;
  nameBtn.title = '클릭해 시나리오 수정';
  nameBtn.setAttribute('aria-label', sum.displayName + ' 시나리오 수정 열기');
  nameBtn.addEventListener('click', () => {
    openScenarioEditorPopup(pointObj, isIntro, idx, persona, sum.displayName);
  });
  // 조회 결과에서는 스팟명 아래 글자 수·시나리오 상태·좌표 줄을 표시하지 않는다.
  nameTd.append(nameBtn);

  if (isScenarioMode) {
    // 체크박스 · 번호 · 스팟명 · 코스정보 영·일·중·프 O/X ·
    // 한국어 모델명·길이·분위기 · 번역 영·일·중·프 O/X
    // (조회 페르소나는 상단 토글로 고른다)
    tr.append(checkTd, numTd, nameTd,
      ...scenarioSettingCells(pointObj, isIntro, persona),
      ...scenarioOxCells(pointObj, isIntro, persona, true));
    return [tr];
  }
  // TTS: 체크박스 · 스팟번호 · 스팟명 · 페르소나별 성별·모델·속도
  const queryLang = currentTtsLanguage();
  const personaCells = ALL_PERSONAS.flatMap((p, i) => personaValueCells(
    pointObj, isIntro, p, queryLang, i > 0
  ));
  tr.append(checkTd, numTd, nameTd, ...personaCells);

  return [tr];
}

function syncSelectAllCheck() {
  syncOxCheckboxes();
}

function renderTtsAndScenarios() {
  if (!activeCourseBundle) {
    spotsContainer.innerHTML = '<div class="error-box">표시할 코스가 없습니다. [1. 코스 생성] 탭에서 코스를 만들어 저장해 보세요.</div>';
    charSummary.textContent = '총 0자';
    return;
  }

  const persona = personaSelect.value;
  pruneOxSelection();
  // 값 칸 클릭으로 다시 그릴 때 표 가로 스크롤 위치를 유지한다.
  const prevWrap = spotsContainer.querySelector('.scenario-query-wrap');
  const prevScrollLeft = prevWrap ? prevWrap.scrollLeft : 0;
  spotsContainer.innerHTML = '';

  // 시나리오 조회 결과는 상단 페르소나 토글로 조회한다:
  // 체크박스 · 번호 · 스팟명(클릭 시 수정 팝업) · 코스정보 영·일·중·프 O/X ·
  // 한국어 모델명·길이·분위기 · 번역 영·일·중·프 O/X
  // TTS 조회 결과는 상단 언어 구분으로 조회하고 페르소나별 성별·모델·속도를 표시한다.
  const isScenarioMode = studioMode === 'scenario';
  const wrap = document.createElement('div');
  wrap.className = 'scenario-query-wrap';
  const table = document.createElement('table');
  table.className = 'scenario-query-table mode-matrix';
  if (isScenarioMode) table.style.minWidth = '1180px';
  const thead = document.createElement('thead');
  const headTr = document.createElement('tr');
  const checkTh = document.createElement('th');
  checkTh.className = 'query-check';
  checkTh.rowSpan = 2;
  const selectAllCheck = document.createElement('input');
  selectAllCheck.type = 'checkbox';
  selectAllCheck.id = 'selectAllCheck';
  selectAllCheck.setAttribute('aria-label', '전체 일괄선택');
  selectAllCheck.title = isScenarioMode
    ? '전 스팟 · 조회 페르소나 · 전 언어 일괄 선택/해제'
    : '전 스팟 · 전 페르소나 일괄 선택/해제 (조회 언어)';
  selectAllCheck.addEventListener('change', () => {
    pruneOxSelection();
    const mode = currentOxMode();
    const selection = oxSelectionSet(mode);
    const keys = oxPoints().flatMap((item) => oxAllKeys(item.obj.id));
    keys.forEach((key) => {
      if (selectAllCheck.checked) selection.add(key);
      else selection.delete(key);
    });
    if (selectAllCheck.checked) applyConfiguredForKeys(mode, keys);
    else clearConfiguredForKeys(mode, keys);
    renderTtsAndScenarios();
  });
  checkTh.appendChild(selectAllCheck);
  headTr.appendChild(checkTh);
  const makeTh = (label, cls) => {
    const th = document.createElement('th');
    if (cls) th.className = cls;
    th.textContent = label;
    return th;
  };
  // 두 줄 헤더: 앞 열은 세로 병합한다.
  // 시나리오: 번호·스팟명 + 코스정보(영·일·중·프) + 한국어(모델명·길이·분위기) + 번역(영·일·중·프)
  // TTS: 스팟번호·스팟명 + 페르소나별 성별·모델·속도
  const frontCols = isScenarioMode
    ? [['번호', 'query-num'], ['스팟명', '']]
    : [['스팟번호', 'query-num'], ['스팟명', '']];
  frontCols.forEach(([label, cls]) => {
    const th = makeTh(label, cls);
    th.rowSpan = 2;
    if (isScenarioMode && label !== '스팟명') th.style.textAlign = 'center';
    headTr.appendChild(th);
  });
  const fieldLabels = ['성별', '모델', '속도'];
  const makeHeadBtn = (label, title, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'query-ox-head-btn';
    btn.textContent = label;
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick(event);
    });
    return btn;
  };
  const subHeadTr = document.createElement('tr');
  if (isScenarioMode) {
    const personaLabel = PERSONA_LABELS[persona] || persona;
    // 한국어 그룹 제목 클릭: 전 스팟 한글 일괄 선택/해제
    const koGroupTh = makeTh('', 'query-group query-ox-current');
    koGroupTh.colSpan = 3;
    koGroupTh.dataset.oxScope = 'lang';
    koGroupTh.dataset.oxPersona = persona;
    koGroupTh.dataset.oxLang = 'ko';
    koGroupTh.appendChild(makeHeadBtn('한국어',
      personaLabel + ' · 한국어 전체 일괄 선택/해제 (전 스팟 · 한글 생성 대상)',
      () => toggleOxBulk(persona, 'ko')));
    headTr.appendChild(koGroupTh);
    // 번역 그룹 제목 클릭: 전 스팟 외국어 전체 일괄 선택/해제
    const trGroupTh = makeTh('', 'query-group query-group-start');
    trGroupTh.colSpan = OX_LANGS.length - 1;
    trGroupTh.dataset.oxScope = 'lang';
    trGroupTh.dataset.oxPersona = persona;
    trGroupTh.dataset.oxLang = 'foreign';
    trGroupTh.appendChild(makeHeadBtn('번역',
      personaLabel + ' · 번역 전체 일괄 선택/해제 (전 스팟 · 영·일·중·프)',
      () => toggleOxBulk(persona, 'foreign')));
    headTr.appendChild(trGroupTh);
    // 모델명·길이·분위기 제목 클릭도 한글 전체 일괄 선택/해제
    ['모델명', '길이', '분위기'].forEach((label) => {
      const th = makeTh('', 'query-value-head query-ox-current');
      th.dataset.oxScope = 'lang';
      th.dataset.oxPersona = persona;
      th.dataset.oxLang = 'ko';
      th.style.textAlign = 'center';
      th.appendChild(makeHeadBtn(label,
        personaLabel + ' · 한국어 전체 일괄 선택/해제 (전 스팟 · 한글 생성 대상)',
        () => toggleOxBulk(persona, 'ko')));
      subHeadTr.appendChild(th);
    });
    // 영·일·중·프 제목 클릭: 그 언어 전 스팟 일괄 선택/해제
    OX_LANGS.slice(1).forEach((lang, i) => {
      const th = makeTh('', 'query-value-head' + (i === 0 ? ' query-group-start' : ''));
      th.dataset.oxScope = 'lang';
      th.dataset.oxPersona = persona;
      th.dataset.oxLang = lang.key;
      th.style.textAlign = 'center';
      th.appendChild(makeHeadBtn(lang.shortLabel,
        personaLabel + ' · ' + lang.label + ' 전체 일괄 선택/해제 (전 스팟 · 번역 대상)',
        () => toggleOxBulk(persona, lang.key)));
      subHeadTr.appendChild(th);
    });
  } else {
    // TTS 페르소나 제목 클릭: 조회 언어 일괄 선택/해제.
    ALL_PERSONAS.forEach((p, i) => {
      const personaGroupTh = makeTh(
        '',
        'query-group' + (i > 0 ? ' query-group-start' : '')
          + (p === persona ? ' query-ox-current' : '')
      );
      personaGroupTh.colSpan = fieldLabels.length;
      personaGroupTh.dataset.oxScope = 'persona';
      personaGroupTh.dataset.oxPersona = p;
      personaGroupTh.appendChild(makeHeadBtn(PERSONA_LABELS[p] || p,
        (PERSONA_LABELS[p] || p) + ' 전체 일괄 선택/해제 (전 스팟 · 조회 언어)',
        () => toggleOxBulk(p)));
      headTr.appendChild(personaGroupTh);
    });
    ALL_PERSONAS.forEach((p, pi) => {
      fieldLabels.forEach((label, i) => {
        const th = makeTh(label,
          'query-value-head' + (p === persona ? ' query-ox-current' : '')
          + (i === 0 && pi > 0 ? ' query-group-start' : ''));
        th.style.textAlign = 'center';
        subHeadTr.appendChild(th);
      });
    });
  }

  thead.append(headTr, subHeadTr);
  const tbody = document.createElement('tbody');
  buildPointTableRows(activeCourseBundle.intro, true, -1, persona)
    .forEach((row) => tbody.appendChild(row));
  activeCourseBundle.stops.forEach((sp, idx) => {
    buildPointTableRows(sp, false, idx, persona)
      .forEach((row) => tbody.appendChild(row));
  });
  table.append(thead, tbody);
  wrap.appendChild(table);
  const selectionBar = document.createElement('div');
  selectionBar.className = 'scenario-ox-selection-bar';
  const selectionSummary = document.createElement('span');
  selectionSummary.id = 'oxSelectionSummary';
  const selectionClearBtn = document.createElement('button');
  selectionClearBtn.type = 'button';
  selectionClearBtn.id = 'oxSelectionClearBtn';
  selectionClearBtn.className = 'secondary';
  selectionClearBtn.textContent = '선택 해제';
  selectionClearBtn.addEventListener('click', () => {
    const mode = currentOxMode();
    clearConfiguredForKeys(mode, [...oxSelections[mode]]);
    oxSelections[mode] = new Set();
    if (mode === 'scenario') {
      courseInfoTranslationSelectedCourseId = '';
      courseInfoTranslationSelectedLanguages = new Set();
      courseInfoStatusMessage = '';
      renderCourseInfoTranslationStatus();
    }
    renderTtsAndScenarios();
  });
  selectionBar.append(selectionSummary, selectionClearBtn);
  spotsContainer.appendChild(selectionBar);
  spotsContainer.appendChild(wrap);
  wrap.scrollLeft = prevScrollLeft;
  syncOxSelectionUi();

  updateTotalCharsBadge();
}

let browserPreviewUtterance = null;
let voicePreviewObjectUrl = '';

function setVoicePlayerStatus(message, type) {
  voicePlayerBox.innerHTML = '';
  const status = document.createElement('div');
  status.className = 'voice-player-status' + (type ? ' ' + type : '');
  status.textContent = message;
  voicePlayerBox.appendChild(status);
  return status;
}

function stopBrowserPreview() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  browserPreviewUtterance = null;
}

function speakBrowserPreview(text, label, reason) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    setVoicePlayerStatus(reason + ' 이 브라우저는 임시 음성 재생도 지원하지 않습니다.', 'error');
    return false;
  }
  stopBrowserPreview();
  const status = setVoicePlayerStatus(
    label + ' · ' + reason + ' 브라우저 기본 음성으로 임시 재생합니다. 선택한 Google 모델 음성은 아닙니다.',
    'warning'
  );
  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'secondary';
  stopBtn.textContent = '■ 임시 음성 멈춤';
  stopBtn.addEventListener('click', () => {
    stopBrowserPreview();
    setVoicePlayerStatus('임시 음성 재생을 멈췄습니다. Google 모델 음성은 GOOGLE_CREDENTIALS_JSON 설정 후 들을 수 있습니다.', 'warning');
  });
  voicePlayerBox.appendChild(stopBtn);

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN', fr: 'fr-FR' }[currentTtsLanguage()] || 'ko-KR';
  utterance.rate = Math.min(1.3, Math.max(0.7, Number(rateInput.value) || 1));
  const koreanVoices = window.speechSynthesis.getVoices().filter((voice) => /^ko(-|_)/i.test(voice.lang || ''));
  const selectedGender = voiceGenderFilter ? voiceGenderFilter.value : 'all';
  const genderHint = selectedGender === '여성' ? /female|woman|여성|여자/i
    : selectedGender === '남성' ? /male|man|남성|남자/i : null;
  utterance.voice = (genderHint && koreanVoices.find((voice) => genderHint.test(voice.name || '')))
    || koreanVoices[0]
    || null;
  utterance.onend = () => {
    if (browserPreviewUtterance === utterance) browserPreviewUtterance = null;
    status.textContent = label + ' · 브라우저 기본 음성 재생이 끝났습니다. 선택한 Google 모델 음성은 GOOGLE_CREDENTIALS_JSON 설정 후 확인할 수 있습니다.';
  };
  utterance.onerror = (event) => {
    if (event.error === 'canceled' || event.error === 'interrupted') return;
    status.className = 'voice-player-status error';
    status.textContent = '브라우저 기본 음성 재생에 실패했습니다: ' + (event.error || '알 수 없는 오류');
  };
  browserPreviewUtterance = utterance;
  window.speechSynthesis.speak(utterance);
  return true;
}

async function requestVoicePreview(text, voiceName, label) {
  stopBrowserPreview();
  setVoicePlayerStatus(label + ' 음성을 생성하는 중입니다...');
  let res;
  try {
    res = await fetch('api/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voiceName, speakingRate: rateInput.value, persona: personaSelect.value, language: currentTtsLanguage() }),
    });
  } catch (networkError) {
    const message = '미리듣기 서버에 연결하지 못했습니다: ' + networkError.message;
    appendLog('! ' + label + ' 오류: ' + message);
    speakBrowserPreview(text, label, message);
    return;
  }

  if (!res.ok) {
    let data = {};
    try { data = await res.json(); } catch { /* JSON이 아닌 오류 응답 */ }
    const message = data.error || ('미리듣기 실패 (' + res.status + ')');
    appendLog('! ' + label + ' 오류: ' + message);
    if (data.code === 'GOOGLE_TTS_CREDENTIALS_MISSING' || data.code === 'GOOGLE_TTS_CREDENTIALS_INVALID') {
      speakBrowserPreview(text, label, message);
    } else {
      setVoicePlayerStatus(message, 'error');
    }
    return;
  }

  const blob = await res.blob();
  if (!blob.size) {
    setVoicePlayerStatus('서버에서 빈 음성 파일을 받았습니다. 다시 시도해 주세요.', 'error');
    return;
  }
  if (voicePreviewObjectUrl) URL.revokeObjectURL(voicePreviewObjectUrl);
  voicePreviewObjectUrl = URL.createObjectURL(blob);
  const status = setVoicePlayerStatus(label + ' · ' + voiceName, 'success');
  const audio = document.createElement('audio');
  audio.controls = true;
  audio.preload = 'auto';
  audio.src = voicePreviewObjectUrl;
  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration)) {
      status.textContent = label + ' · ' + voiceName + ' · 실제 길이 ' + Math.round(audio.duration) + '초';
    }
  });
  audio.addEventListener('error', () => {
    status.className = 'voice-player-status error';
    status.textContent = '받은 음성 파일을 브라우저가 재생하지 못했습니다.';
  });
  voicePlayerBox.appendChild(audio);
  try {
    await audio.play();
  } catch {
    status.className = 'voice-player-status warning';
    status.textContent = label + ' 음성이 준비됐습니다. 브라우저 자동재생이 막혀 있으니 재생 버튼을 눌러 주세요.';
  }
}

previewVoiceBtn.addEventListener('click', async () => {
  const voiceName = voiceSelect.value;
  if (!voiceName) return appendLog('! 보이스를 선택하세요.');
  const persona = personaSelect.value;
  const introText = activeCourseBundle
    ? getTtsPointSummary(activeCourseBundle.intro, persona, true, -1).mainText.trim()
    : '';
  const langSamples = {
    en: 'Hello. This is the Nagildong docent voice preview.',
    ja: 'こんにちは。ナギルドン・ドーセントの音声プレビューです。',
    zh: '您好，这是那吉童讲解语音预览。',
    fr: 'Bonjour. Voici un aperçu de la voix du docent Nagildong.',
  };
  const sampleText = (introText
    || langSamples[currentTtsLanguage()]
    || '안녕하세요. 나길동 도슨트 음성 미리듣기입니다. 선택한 보이스의 발음과 호흡을 확인해 보세요.').slice(0, 140);

  previewVoiceBtn.disabled = true;
  appendLog('[보이스 미리듣기] ' + voiceName + ' (속도: ' + rateInput.value + ')');
  try {
    await requestVoicePreview(sampleText, voiceName, '미리듣기');
  } finally {
    previewVoiceBtn.disabled = false;
  }
});

// 시나리오 조회 상단은 코스·페르소나 토글과 조회·설정·일괄생성 버튼을 둔다.
// 조회 결과는 한국어 모델명·길이·분위기와 번역 영·일·중·프 O/X를 표시하고,
// 생성 설정(모델·길이·톤·추가 지시사항)은 [설정] 팝업으로만 입력한다.
const scenarioPopupOverlay = document.getElementById('scenarioGeneratePopup');
const scenarioSettingsOpenBtn = document.getElementById('scenarioSettingsOpenBtn');
const scenarioBulkGenerateBtn = document.getElementById('scenarioBulkGenerateBtn');

function refreshScenarioPopupSummary() {
  const targets = oxSelectedTargets('scenario');
  const existingCount = targets.filter((target) => target.exists).length;
  const summary = document.getElementById('scenarioPopupSummary');
  if (summary) {
    const koCount = targets.filter((target) => target.lang === 'ko').length;
    const foreignCount = targets.length - koCount;
    summary.textContent = targets.length > 0
      ? '선정 ' + targets.length + '개 · 한글 ' + koCount + '개 · 외국어 '
        + foreignCount + '개 ([일괄생성])'
        + (activeCourseBundle ? ' · ' + (activeCourseBundle.course.title || '') : '')
      : '선정 없음 · 조회 결과에서 한국어 칸이나 영·일·중·프 O/X 칸을 클릭해 선정하세요';
  }
  const warning = document.getElementById('scenarioPopupWarning');
  if (warning) {
    warning.classList.toggle('hidden', existingCount === 0);
    warning.textContent = existingCount > 0
      ? '⚠ 이미 생성된 시나리오 ' + existingCount
        + '개가 포함되어 있습니다. [일괄생성]을 누르면 기존 내용이 새 내용으로 업데이트(덮어쓰기)됩니다.'
      : '';
  }
  return targets;
}

function closeScenarioSettingsPopup() {
  if (!scenarioPopupOverlay) return;
  scenarioPopupOverlay.classList.add('hidden');
  if (scenarioSettingsOpenBtn && studioMode === 'scenario') scenarioSettingsOpenBtn.focus();
}

function openScenarioSettingsPopup() {
  if (!scenarioPopupOverlay) return;
  if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
  refreshScenarioPopupSummary();
  scenarioPopupOverlay.classList.remove('hidden');
  const closeBtn = document.getElementById('scenarioPopupCloseBtn');
  if (closeBtn) closeBtn.focus();
}

if (scenarioSettingsOpenBtn) {
  scenarioSettingsOpenBtn.addEventListener('click', openScenarioSettingsPopup);
}
if (scenarioPopupOverlay) {
  scenarioPopupOverlay.addEventListener('click', (event) => {
    if (event.target === scenarioPopupOverlay) closeScenarioSettingsPopup();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !scenarioPopupOverlay.classList.contains('hidden')) {
      closeScenarioSettingsPopup();
    }
  });
}
const scenarioPopupCloseBtn = document.getElementById('scenarioPopupCloseBtn');
if (scenarioPopupCloseBtn) scenarioPopupCloseBtn.addEventListener('click', closeScenarioSettingsPopup);
const scenarioPopupCancelBtn = document.getElementById('scenarioPopupCancelBtn');
if (scenarioPopupCancelBtn) scenarioPopupCancelBtn.addEventListener('click', closeScenarioSettingsPopup);
const scenarioSettingsDoneBtn = document.getElementById('scenarioSettingsDoneBtn');
if (scenarioSettingsDoneBtn) {
  scenarioSettingsDoneBtn.addEventListener('click', () => {
    scenarioSettingsApplied = true;
    // 선정한 항목은 설정 내용이 붉은색으로 표시된다.
    const targets = oxSelectedTargets('scenario')
      .filter((target) => target.lang === 'ko');
    targets.forEach((target) => {
      pendingCellStates.scenario.set(target.key, {
        state: 'configured',
        values: scenarioConfiguredValues(),
      });
    });
    closeScenarioSettingsPopup();
    if (activeCourseBundle) renderTtsAndScenarios();
    const settings = currentScenarioGenerationSettings();
    appendLog('[시나리오 설정] 완료 · ' + settings.model
      + ' · ' + scenarioOptionLabel(scenarioLengthSelect, settings.lengthMode)
      + ' · ' + scenarioOptionLabel(scenarioToneSelect, settings.toneMode)
      + (targets.length
        ? ' · 선정 ' + targets.length + '개 항목 붉은색 표시'
        : ' · 선정 항목 없음 (선정하면 설정 내용이 붉은색으로 표시됩니다)'));
  });
}
// [일괄생성]은 선정 항목에 따라 나눠 처리하고 DB에 자동 저장한다.
// 코스정보 선정 언어는 코스정보만 번역(includeBodies:false)하고,
// 한글 시나리오는 생성, 외국어 시나리오는 한국어 원문 번역으로 만든다.
// 외국어 번역이 방금 생성한 한글 원문을 쓸 수 있게 한글 → 외국어 →
// 코스정보 순으로 처리한다(코스정보 번역은 코스를 다시 불러오므로 마지막).
if (scenarioBulkGenerateBtn) {
  scenarioBulkGenerateBtn.addEventListener('click', async () => {
    if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
    if (scenarioGenerating || courseInfoTranslating) {
      return appendLog('! 번역·생성이 이미 진행 중입니다.');
    }
    const targets = oxSelectedTargets('scenario');
    const koTargets = targets.filter((target) => target.lang === 'ko');
    const foreign = targets.filter((target) => target.lang !== 'ko');
    const courseInfoSelected = isCourseInfoTranslationSelected();
    if (!targets.length && !courseInfoSelected) {
      courseInfoStatusMessage = '생성 대상이 없습니다. 코스정보 △·X 칸이나 '
        + '한국어·번역 칸을 클릭해 먼저 선정하세요.';
      updateOxSelectionSummary();
      return appendLog('! 생성 대상이 없습니다. 조회 결과에서 코스정보 칸, 한국어 모델명·길이·분위기 칸, '
        + '번역 영·일·중·프 칸을 클릭해 선정하세요.');
    }
    if (targets.length && !(await confirmOxOverwrite(targets, '시나리오'))) {
      return appendLog('[안내] 기존 시나리오 업데이트를 취소했습니다.');
    }
    try {
      if (koTargets.length) {
        await generateSelectedScenarios([], [personaSelect.value], koTargets);
      }
      if (foreign.length) await translateSelectedScenarios(foreign);
      const courseInfoDone = courseInfoSelected
        ? await translateSelectedCourseInfo() : true;
      if (courseInfoDone) {
        flashButtonDone(scenarioBulkGenerateBtn, '생성완료', '⚡ 일괄생성');
      }
    } catch (e) {
      appendLog('! 일괄생성 실패: ' + e.message);
    }
  });
}
// 팝업에서 고른 모델·길이·분위기는 조회 결과 열에도 바로 반영된다.
[scenarioModelSelect, scenarioLengthSelect, scenarioToneSelect].forEach((selectEl) => {
  if (!selectEl) return;
  selectEl.addEventListener('change', () => {
    if (activeCourseBundle) renderTtsAndScenarios();
    refreshScenarioPopupSummary();
  });
});

// 시나리오 조회: DB를 다시 조회한다.
// 수정 중인 내용이 있으면 덮지 않고 현재 화면을 그대로 보여준다.
const scenarioQueryBtn = document.getElementById('scenarioQueryBtn');
if (scenarioQueryBtn) {
  scenarioQueryBtn.addEventListener('click', async () => {
    if (scenarioGenerating) return appendLog('! 시나리오 생성이 진행 중입니다.');
    // 다음 조회부터는 생성 완료(파란색) 표시를 지워 검정색으로 보여준다.
    clearCompletedCellStates('scenario');
    if (scenarioDirty) {
      renderTtsAndScenarios();
      return appendLog('[시나리오 조회] 수정 중인 내용이 있어 DB 재조회 대신 현재 조회 결과를 표시합니다. 저장한 뒤 조회하면 DB 내용이 반영됩니다.');
    }
    scenarioQueryBtn.disabled = true;
    try {
      await loadCourses(courseSelect.value);
      appendLog('[시나리오 조회 완료] ' + (activeCourseBundle?.course?.title || ''));
    } finally {
      scenarioQueryBtn.disabled = false;
    }
  });
}

// TTS 조회 상단도 시나리오와 같은 구성이다: 코스·언어 구분과 조회·설정·일괄생성 버튼.
// 조회 결과는 페르소나별 성별·모델·속도만 표시한다.
// 보이스 모델설정은 [설정] 팝업으로만 열고, 언어별로 저장해 둔다.
const voicePopupOverlay = document.getElementById('voiceField');
const ttsSettingsOpenBtn = document.getElementById('ttsSettingsOpenBtn');
const ttsBulkGenerateBtn = document.getElementById('ttsBulkGenerateBtn');
const ttsQueryBtn = document.getElementById('ttsQueryBtn');
// 언어별 보이스 설정 (설정 팝업에서 설정완료한 값)
const ttsVoiceSettingsByLang = {};
let ttsGenerating = false;

const PERSONA_DEFAULT_VOICES = {
  story: 'ko-KR-Neural2-B',
  kids: 'ko-KR-Neural2-A',
  architecture: 'ko-KR-Neural2-C',
  travelogue: 'ko-KR-Neural2-C',
};
const GEMINI_PERSONA_DEFAULT_VOICES = {
  story: 'Gemini-Kore',
  kids: 'Gemini-Puck',
  architecture: 'Gemini-Orus',
  travelogue: 'Gemini-Charon',
};

// 선정 항목의 언어·페르소나에 맞는 보이스를 고른다.
// 그 언어로 설정해 둔 보이스가 있으면 모델 안에서 페르소나 기본 보이스를 우선하고,
// 없으면 설정 보이스를, 설정 자체가 없으면 페르소나 기본 보이스를 쓴다.
function ttsVoiceForTarget(persona, lang) {
  const saved = ttsVoiceSettingsByLang[lang];
  if (saved && saved.voiceName) {
    const personaDefault = saved.modelFilter === 'Gemini TTS'
      ? GEMINI_PERSONA_DEFAULT_VOICES[persona]
      : (lang === 'ko' ? PERSONA_DEFAULT_VOICES[persona] : '');
    const voiceName = personaDefault
      && allVoices.some((v) => v.name === personaDefault && v.family === saved.modelFilter)
      ? personaDefault
      : saved.voiceName;
    return { voiceName, rate: saved.rate || rateInput.value };
  }
  return {
    voiceName: lang === 'ko'
      ? PERSONA_DEFAULT_VOICES[persona]
      : GEMINI_PERSONA_DEFAULT_VOICES[persona],
    rate: persona === 'kids' ? '0.95' : '1.0',
  };
}

function refreshVoicePopupSummary() {
  const targets = oxSelectedTargets('tts');
  const existingCount = targets.filter((target) => target.exists).length;
  const summary = document.getElementById('voicePopupSummary');
  if (summary) {
    summary.textContent = targets.length > 0
      ? '선정 ' + targets.length + '개 · 조회 언어 · 각 페르소나로 생성'
      : '선정 없음 · 조회 결과에서 값 칸을 클릭해 선정하세요';
  }
  const warning = document.getElementById('voicePopupWarning');
  if (warning) {
    warning.classList.toggle('hidden', existingCount === 0);
    warning.textContent = existingCount > 0
      ? '⚠ 이미 생성된 음성 ' + existingCount
        + '개가 포함되어 있습니다. [일괄생성]을 누르면 기존 음성이 새 음성으로 업데이트(덮어쓰기)됩니다.'
      : '';
  }
  return targets;
}

function closeVoiceModelPopup() {
  if (!voicePopupOverlay) return;
  voicePopupOverlay.classList.add('hidden');
  if (ttsSettingsOpenBtn) ttsSettingsOpenBtn.focus();
}

function openVoiceModelPopup() {
  if (!voicePopupOverlay) return;
  refreshVoicePopupSummary();
  voicePopupOverlay.classList.remove('hidden');
  // 실행 시 자동 동기화가 실패했으면 팝업을 열 때 자동으로 다시 시도한다 (수동 버튼 없음).
  if (!voiceSyncedLanguages.has(currentTtsLanguage())) {
    loadVoicesForLanguage(currentTtsLanguage(), voiceSelect.value, true);
  }
  const closeBtn = document.getElementById('voicePopupCloseBtn');
  if (closeBtn) closeBtn.focus();
}

if (ttsSettingsOpenBtn) ttsSettingsOpenBtn.addEventListener('click', openVoiceModelPopup);
if (voicePopupOverlay) {
  voicePopupOverlay.addEventListener('click', (event) => {
    if (event.target === voicePopupOverlay) closeVoiceModelPopup();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !voicePopupOverlay.classList.contains('hidden')) closeVoiceModelPopup();
  });
}
const voicePopupCloseBtn = document.getElementById('voicePopupCloseBtn');
if (voicePopupCloseBtn) voicePopupCloseBtn.addEventListener('click', closeVoiceModelPopup);
const voicePopupCancelBtn = document.getElementById('voicePopupCancelBtn');
if (voicePopupCancelBtn) voicePopupCancelBtn.addEventListener('click', closeVoiceModelPopup);
const voicePopupDoneBtn = document.getElementById('voicePopupDoneBtn');
if (voicePopupDoneBtn) {
  voicePopupDoneBtn.addEventListener('click', () => {
    // 현재 언어의 보이스 설정을 저장해 두고, 다른 언어는 각자 설정할 수 있게 한다.
    const lang = currentTtsLanguage();
    ttsVoiceSettingsByLang[lang] = {
      voiceName: voiceSelect.value,
      modelFilter: voiceModelFilter ? voiceModelFilter.value : '',
      rate: rateInput.value,
    };
    // 선정한 항목은 설정 내용이 △ 등을 대체해 붉은색으로 표시된다.
    const targets = oxSelectedTargets('tts')
      .filter((target) => target.lang === lang);
    targets.forEach((target) => {
      pendingCellStates.tts.set(target.key, {
        state: 'configured',
        values: ttsConfiguredValues(target.persona, lang),
      });
    });
    closeVoiceModelPopup();
    if (activeCourseBundle) renderTtsAndScenarios();
    appendLog('[보이스 설정] 완료 · ' + scenarioLanguageLabel(lang) + ' · '
      + (configuredVoiceModelLabel() || '보이스 미선택')
      + ' (' + (voiceSelect.value || '') + ') · 속도 ' + rateInput.value
      + (targets.length
        ? ' · 선정 ' + targets.length + '개 항목 붉은색 표시'
        : ' · 선정 항목 없음 (선정하면 설정 내용이 붉은색으로 표시됩니다)'));
  });
}

// TTS 조회: DB를 다시 조회한다. 수정 중인 시나리오가 있으면 덮지 않는다.
if (ttsQueryBtn) {
  ttsQueryBtn.addEventListener('click', async () => {
    if (ttsGenerating) return appendLog('! TTS 생성이 진행 중입니다.');
    // 다음 조회부터는 생성 완료(파란색) 표시를 지워 검정색으로 보여준다.
    clearCompletedCellStates('tts');
    if (scenarioDirty) {
      renderTtsAndScenarios();
      return appendLog('[TTS 조회] 수정 중인 시나리오가 있어 DB 재조회 대신 현재 조회 결과를 표시합니다.');
    }
    ttsQueryBtn.disabled = true;
    try {
      await loadCourses(courseSelect.value);
      appendLog('[TTS 조회 완료] ' + (activeCourseBundle?.course?.title || ''));
    } finally {
      ttsQueryBtn.disabled = false;
    }
  });
}

async function generateTtsForPersona(persona, voiceName, pointIds, overwriteOverride, lang, rate) {
  const data = await postJson('api/generate', {
    courseId: activeCourseBundle.course.id,
    persona,
    voiceName,
    speakingRate: rate || rateInput.value,
    overwrite: overwriteOverride === undefined ? true : Boolean(overwriteOverride),
    pointIds,
    language: lang || currentTtsLanguage(),
  });
  (data.logs || []).forEach(appendLog);
  return data;
}

// 선정한 TTS 대상을 페르소나·언어별로 묶어 생성하고 DB에 자동 저장한다.
// (서버 /api/generate가 생성·업로드·DB 반영을 한 번에 처리한다.)
async function generateTtsOxTargets(targets, triggerBtn) {
  if (!activeCourseBundle) return appendLog('! 코스를 선택하세요.');
  if (ttsGenerating) return appendLog('! TTS 생성이 이미 진행 중입니다.');
  if (!targets.length) {
    return appendLog('! 생성 대상이 없습니다. 조회 결과에서 값 칸을 클릭해 선정하세요.');
  }
  const buttons = [triggerBtn, ttsBulkGenerateBtn, ttsSettingsOpenBtn, ttsQueryBtn]
    .filter((btn, idx, arr) => btn && arr.indexOf(btn) === idx);
  const triggerText = triggerBtn ? triggerBtn.textContent : '';
  ttsGenerating = true;
  buttons.forEach((btn) => { btn.disabled = true; });
  if (triggerBtn) triggerBtn.textContent = '생성 중...';
  let uploaded = 0;
  let failedGroups = 0;
  let ttsBulkSucceeded = false;
  try {
    if (scenarioDirty) {
      appendLog('[안내] 수정된 시나리오가 있어 먼저 DB에 저장합니다...');
      const saved = await saveScenariosToDb();
      if (!saved) throw new Error('시나리오 저장에 실패해 TTS 생성을 중단했습니다.');
    }
    // 페르소나·언어 조합별로 묶어 한 번씩 호출한다.
    const groups = new Map();
    targets.forEach((target) => {
      const groupKey = target.persona + '|' + target.lang;
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(target);
    });
    appendLog('[TTS 일괄생성] 선정 ' + targets.length + '개 항목 · '
      + groups.size + '개 페르소나·언어 조합 · 생성 후 DB 자동 저장');
    for (const groupTargets of groups.values()) {
      const { persona, lang } = groupTargets[0];
      const voice = ttsVoiceForTarget(persona, lang);
      try {
        appendLog('[TTS 생성] ' + scenarioLanguageLabel(lang) + ' · '
          + (PERSONA_LABELS[persona] || persona) + ' · ' + groupTargets.length
          + '개 스팟 (' + voice.voiceName + ')');
        const data = await generateTtsForPersona(
          persona, voice.voiceName, groupTargets.map((target) => target.obj.id), true, lang, voice.rate
        );
        uploaded += data && data.uploadedCount !== undefined ? data.uploadedCount : 0;
        // 생성 완료 항목은 파란색으로 표시하고 선정에서 뺀다. 다음 조회부터 검정색.
        // 시나리오가 없어 건너뛴 항목은 완료로 표시하지 않는다.
        groupTargets.forEach((target) => {
          if (scenarioBodyExists(target.obj, target.persona, target.isIntro, target.lang)) {
            markCellCompleted('tts', target.key, ttsConfiguredValues(target.persona, target.lang));
          }
          oxSelections.tts.delete(target.key);
        });
      } catch (e) {
        failedGroups += 1;
        appendLog('! TTS 생성 실패 (' + scenarioLanguageLabel(lang) + ' · '
          + (PERSONA_LABELS[persona] || persona) + '): ' + e.message);
      }
    }
    appendLog('[TTS 일괄생성 완료] 새로 생성·DB 저장된 음성 ' + uploaded + '개'
      + (failedGroups ? ' · 실패한 조합 ' + failedGroups + '개 (선정 유지)' : ''));
    ttsBulkSucceeded = failedGroups === 0;
    await loadCourses(activeCourseBundle.course.id);
  } catch (e) {
    appendLog('! TTS 일괄생성 실패: ' + e.message);
  } finally {
    ttsGenerating = false;
    buttons.forEach((btn) => { btn.disabled = false; });
    if (triggerBtn) triggerBtn.textContent = triggerText;
    if (ttsBulkSucceeded && triggerBtn === ttsBulkGenerateBtn) {
      flashButtonDone(ttsBulkGenerateBtn, '생성완료', '⚡ 일괄생성');
    }
    refreshTtsUsage();
  }
}

// [일괄생성]은 선정한 대상을 바로 생성하고 DB에 자동 저장한다.
if (ttsBulkGenerateBtn) {
  ttsBulkGenerateBtn.addEventListener('click', async () => {
    if (!activeCourseBundle) return appendLog('! 코스를 먼저 선택하세요.');
    if (ttsGenerating) return appendLog('! TTS 생성이 이미 진행 중입니다.');
    const targets = oxSelectedTargets('tts');
    if (!targets.length) {
      return appendLog('! 생성 대상이 없습니다. 조회 결과에서 값 칸을 클릭해 선정하세요.');
    }
    if (!(await confirmOxOverwrite(targets, '음성'))) {
      return appendLog('[안내] 기존 음성 업데이트를 취소했습니다.');
    }
    await generateTtsOxTargets(targets, ttsBulkGenerateBtn);
  });
}

function renderTtsUsageCard(data) {
  const summary = document.getElementById('ttsUsageSummary');
  const barLine = document.getElementById('ttsUsageBar');
  const grid = document.getElementById('ttsUsageGrid');
  const monthBadge = document.getElementById('ttsUsageMonthBadge');
  const note = document.getElementById('ttsUsageNote');
  if (!summary || !grid) return;
  if (!data || !Array.isArray(data.groups)) {
    summary.className = 'tts-usage-summary warn';
    summary.innerHTML = '<span class="label">사용량 조회 실패</span><span class="pct">확인 불가</span>';
    if (barLine) barLine.innerHTML = '';
    grid.innerHTML = '';
    if (monthBadge) monthBadge.textContent = '확인 실패';
    if (note) note.textContent = '사용량 새로고침을 눌러 다시 확인해 주세요.';
    return;
  }
  const quotaGroups = data.groups.filter((g) => g.quotaChars > 0);
  const totalUsed = quotaGroups.reduce((sum, g) => sum + g.usedChars, 0);
  const totalQuota = quotaGroups.reduce((sum, g) => sum + g.quotaChars, 0);
  const totalRemaining = quotaGroups.reduce((sum, g) => sum + (g.remainingChars || 0), 0);
  const totalOver = quotaGroups.reduce((sum, g) => sum + (g.overChars || 0), 0);
  const warningGroups = quotaGroups.filter((g) => g.percent >= 90);
  if (monthBadge) {
    monthBadge.textContent = data.month + ' 기준';
    monthBadge.classList.toggle('quota-warning', warningGroups.length > 0);
  }
  const totalPercentRaw = totalQuota > 0 ? (totalUsed / totalQuota) * 100 : 0;
  const totalPercent = totalPercentRaw.toFixed(1).replace(/\.0$/, '');
  const totalWarn = totalPercentRaw >= 90;
  const totalBarClass = totalWarn ? 'warn' : (totalPercentRaw >= 70 ? 'mid' : '');
  const totalBarWidth = Math.min(100, Math.max(totalUsed > 0 ? 0.5 : 0, totalPercentRaw));
  summary.className = 'tts-usage-summary' + (totalWarn ? ' warn' : '');
  summary.innerHTML =
    '<span class="label">' + (totalWarn ? '⚠ ' : '') + '전체 합산 소진율 (월 한도 모델)</span>'
    + '<span class="pct">' + totalPercent + '%</span>'
    + '<span>사용 <b>' + totalUsed.toLocaleString() + '자</b></span>'
    + '<span>한도 <b>' + totalQuota.toLocaleString() + '자</b></span>'
    + '<span>남은 무료 한도 <b>' + totalRemaining.toLocaleString() + '자</b></span>'
    + (totalOver > 0 ? '<span>초과 <b>' + totalOver.toLocaleString() + '자</b></span>' : '');
  if (barLine) {
    barLine.innerHTML =
      '<div class="tts-usage-bar" role="progressbar" aria-label="전체 합산 소진율"'
      + ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.min(100, Math.round(totalPercentRaw)) + '">'
      + '<span class="' + totalBarClass + '" style="width:' + totalBarWidth + '%"></span></div>';
  }
  grid.innerHTML = '<table class="tts-usage-table"><thead><tr>'
    + '<th>모델명</th><th class="num">한도</th><th class="num">사용</th>'
    + '<th>소진율</th><th>초과시 비용</th></tr></thead><tbody>'
    + data.groups.map((g) => {
      if (!(g.quotaChars > 0)) {
        return '<tr><td class="name">' + g.key + '</td>'
          + '<td class="num">일일 한도</td>'
          + '<td class="num">' + g.usedChars.toLocaleString() + '자 누적</td>'
          + '<td>추적 불가</td>'
          + '<td class="rate">' + g.paidRate + '</td></tr>';
      }
      const warn = g.percent >= 90;
      const barClass = warn ? 'warn' : (g.percent >= 70 ? 'mid' : '');
      const barWidth = Math.min(100, g.percent);
      const blockText = g.blocked
        ? '<br><b>⛔ 무료량 95% 도달 · 생성 차단 중</b>'
        : (g.percent >= 90 && g.remainingToBlockChars != null
          ? '<br>95% 차단선까지 ' + g.remainingToBlockChars.toLocaleString() + '자 남음'
          : '');
      const overText = g.overChars > 0
        ? '<br>초과 ' + g.overChars.toLocaleString() + '자'
          + (g.estimatedOverageUsd != null ? ' · 예상 약 $' + g.estimatedOverageUsd.toFixed(2) : ' · 단가 확인 필요')
        : '';
      return '<tr' + (warn ? ' class="warn"' : '') + '>'
        + '<td class="name">' + (warn ? '⚠ ' : '') + g.key + '</td>'
        + '<td class="num">' + g.quotaChars.toLocaleString() + '자</td>'
        + '<td class="num">' + g.usedChars.toLocaleString() + '자</td>'
        + '<td><div class="tts-usage-bar-wrap"><div class="tts-usage-bar">'
        + '<span class="' + barClass + '" style="width:' + barWidth + '%"></span></div>'
        + '<span class="pct">' + g.percent + '%</span></div></td>'
        + '<td class="rate">' + g.paidRate + overText + blockText + '</td></tr>';
    }).join('')
    + '</tbody></table>';
  if (note) {
    note.textContent = (data.note || '')
      + ' 한도 90% 이상 모델은 빨갛게 표시되고, 무료량 95%에 닿은 모델은 과금 방지를 위해 생성이 자동 차단됩니다.'
      + ' Gemini TTS 일일 요청 한도는 스튜디오에서 추적할 수 없어 누적 글자 수만 표시합니다.';
  }
}

async function refreshTtsUsage() {
  try {
    const res = await fetch('api/tts-usage');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '사용량 조회 실패');
    window.__ttsUsage = data;
    renderTtsUsageCard(data);
    const badge = document.getElementById('ttsUsageBadge');
    if (badge) {
      const quotaGroups = data.groups.filter((g) => g.quotaChars > 0);
      const warningGroups = quotaGroups.filter((g) => g.percent >= 90);
      const blockedGroups = quotaGroups.filter((g) => g.blocked);
      badge.textContent = (blockedGroups.length
          ? '⛔ 생성 차단 중(무료량 95% 도달): ' + blockedGroups.map((g) => g.key + ' ' + g.percent + '%').join(' · ') + ' · '
          : warningGroups.length
            ? '⚠ 한도 90% 이상: ' + warningGroups.map((g) => g.key + ' ' + g.percent + '%').join(' · ') + ' · '
            : '')
        + '한도 사용율 ' + data.month + ' · '
        + quotaGroups.map((g) => (g.percent >= 90 ? '⚠ ' : '') + g.key + ' ' + g.percent + '%').join(' · ');
      badge.classList.toggle('quota-warning', warningGroups.length > 0);
      badge.title = data.note || '';
    }
    renderVoiceDetail();
  } catch (e) {
    const badge = document.getElementById('ttsUsageBadge');
    if (badge) badge.textContent = '한도 사용율 확인 실패';
    renderTtsUsageCard(null);
  }
}

async function loadInitialVoices() {
  // GCP 보이스 동기화는 수동 버튼 없이 프로그램 실행(스튜디오 열기) 때마다 자동으로 한다.
  // 현재 언어(기본 한국어) 보이스를 프리셋 → 실제 계정 목록 순으로 불러오며,
  // Studio·Premier·Polyglot처럼 프리셋에 없는 모델도 계정에 있으면 바로 보인다.
  // 다른 언어는 그 언어를 처음 고를 때 자동으로 동기화된다.
  appendLog('[보이스 자동 동기화] Google Cloud 보이스 조회 중...');
  await loadVoicesForLanguage(currentTtsLanguage(), 'ko-KR-Neural2-B', true);
}

async function loadCourses(keepId, options) {
  const background = Boolean(options && options.background);
  const seq = ++loadCoursesSeq;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('api/courses', { signal: controller.signal, cache: 'no-store' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '코스 목록 조회 실패 (' + res.status + ')');
    // 늦게 도착한 옛 응답이 최신 DB 상태를 덮지 않게 한다.
    if (seq !== loadCoursesSeq) return;
    coursesData = Array.isArray(data) ? data : [];

    courseSelect.innerHTML = '';
    if (!coursesData.length) {
      courseSelect.innerHTML = '<option value="">코스 없음</option>';
      activeCourseBundle = null;
      renderCourseInfoTranslationStatus();
      spotsContainer.innerHTML = '<div class="error-box">표시할 코스가 없습니다. [1. 코스 생성] 탭에서 코스를 만들어 저장해 보세요.</div>';
      populateManageSelect('');
      renderStatusDashboard();
      return;
    }

    for (const b of coursesData) {
      const opt = document.createElement('option');
      opt.value = b.course.id;
      opt.textContent = b.course.title || '제목 없음';
      courseSelect.appendChild(opt);
    }
    const targetId = keepId && coursesData.some((b) => b.course.id === keepId) ? keepId : coursesData[0].course.id;
    courseSelect.value = targetId;
    // 현황판은 경량 목록으로 바로 그리고, 선택 코스만 상세를 받아 편집 탭에 넘긴다.
    renderStatusDashboard();
    await ensureCourseDetail(targetId);
    if (seq !== loadCoursesSeq) return;
    selectActiveCourseForTts(targetId);
    if (!courseManageView.classList.contains('hidden')) {
      populateManageSelect(targetId);
    }
    renderStatusDashboard();
    if (!background) appendLog('[코스 로드 완료] 총 ' + coursesData.length + '개 코스');
  } catch (e) {
    if (seq !== loadCoursesSeq) return;
    const msg = e.name === 'AbortError' ? '서버 응답 시간 초과 (30초)' : e.message;
    if (background && coursesData.length) {
      // 배경 새로고침 실패 시 기존 조회 화면은 그대로 둔다.
      appendLog('! 코스 새로고침 오류: ' + msg);
      return;
    }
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
document.getElementById('ttsUsageRefreshBtn')?.addEventListener('click', refreshTtsUsage);
refreshTtsUsage();
`;

// 10. HTTP 서버 라우팅 (로컬 직접 실행 + Vercel 서버 함수 공용 핸들러)
const isDirectRun = (() => {
  try {
    return Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
  } catch {
    return false;
  }
})();

function timingSafeEqualText(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// 인증: STUDIO_PASSWORD 설정 시 로그인 필수(아이디 admin 고정).
// 기본은 폼 로그인(/studio/login) + 서명 쿠키(HttpOnly), 기존 Basic Auth도 허용(하위호환).
// 미설정 시 서버 함수(웹 배포)에서는 비활성 503, 로컬 직접 실행(127.0.0.1 전용)만 허용.
const STUDIO_COOKIE = 'studio_session';
const STUDIO_SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function studioSessionToken(expiresAt) {
  const payload = Buffer.from(JSON.stringify({ u: 'admin', exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', studioPassword).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function hasValidStudioCookie(req) {
  const cookieHeader = req.headers?.cookie || '';
  const pair = cookieHeader.split(';').map((s) => s.trim())
    .find((s) => s.startsWith(STUDIO_COOKIE + '='));
  if (!pair) return false;
  const token = decodeURIComponent(pair.slice(STUDIO_COOKIE.length + 1));
  const dot = token.lastIndexOf('.');
  if (dot === -1) return false;
  const payload = token.slice(0, dot);
  const expected = crypto.createHmac('sha256', studioPassword).update(payload).digest('base64url');
  if (!timingSafeEqualText(token.slice(dot + 1), expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return data.u === 'admin' && Number(data.exp) > Date.now();
  } catch {
    return false;
  }
}

function hasValidBasicAuth(req) {
  const match = /^Basic\s+(.+)$/i.exec(req.headers?.authorization || '');
  if (!match) return false;
  const decoded = Buffer.from(match[1], 'base64').toString('utf8');
  const sep = decoded.indexOf(':');
  const user = sep === -1 ? decoded : decoded.slice(0, sep);
  const pass = sep === -1 ? '' : decoded.slice(sep + 1);
  return timingSafeEqualText(user, 'admin') && timingSafeEqualText(pass, studioPassword);
}

function studioCookieHeader(req, value, maxAgeSeconds) {
  const proto = String(req.headers?.['x-forwarded-proto'] || '').split(',')[0].trim();
  const secure = proto === 'https' || req.socket?.encrypted ? '; Secure' : '';
  return `${STUDIO_COOKIE}=${encodeURIComponent(value)}; Path=/studio; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`;
}

function studioLoginHtml(errorMessage = '') {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>나길동 스튜디오 로그인</title>
<style>
  body { margin:0; min-height:100dvh; display:flex; align-items:center; justify-content:center;
    background:#FAF6EE; color:#1F2421; font-family:'Pretendard',-apple-system,'Malgun Gothic',sans-serif; }
  .card { width:min(360px, calc(100vw - 40px)); background:#FFFDF8; border:1px solid #E7DFCE;
    border-radius:16px; padding:32px 28px; box-sizing:border-box; }
  h1 { font-size:22px; margin:0 0 4px; color:#2E4739; }
  p { margin:0 0 24px; font-size:14px; color:#6B7268; }
  label { display:block; font-size:13px; font-weight:600; margin:16px 0 6px; }
  input { width:100%; box-sizing:border-box; height:46px; padding:0 14px; font-size:16px;
    border:1px solid #D8CFB8; border-radius:10px; background:#fff; }
  input:focus { outline:2px solid #2E4739; outline-offset:1px; }
  button { width:100%; height:48px; margin-top:24px; border:0; border-radius:999px;
    background:#9E472A; color:#fff; font-size:16px; font-weight:700; cursor:pointer; }
  .error { margin-top:16px; padding:10px 12px; border-radius:10px; background:#F9E8E4;
    color:#B3261E; font-size:14px; }
</style>
</head>
<body>
  <form class="card" method="post" action="/studio/login">
    <h1>나길동 스튜디오</h1>
    <p>관리자 로그인</p>
    <label for="username">아이디</label>
    <input id="username" name="username" autocomplete="username" required />
    <label for="password">비밀번호</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required />
    ${errorMessage ? `<div class="error">${errorMessage}</div>` : ''}
    <button type="submit">로그인</button>
  </form>
</body>
</html>`;
}

function readFormBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return Promise.resolve(req.body);
    }
    return Promise.resolve(Object.fromEntries(new URLSearchParams(String(req.body))));
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 64 * 1024) req.destroy();
    });
    req.on('end', () => resolve(Object.fromEntries(new URLSearchParams(raw))));
    req.on('error', reject);
  });
}


// ================= 관리자 공지 푸시 =================
// 스튜디오 인증(위 handleStudioRequest의 로그인 검사)을 통과한 요청만
// 여기 닿는다. 발송 대상은 push_subscriptions에 있는 구독자, 즉
// 알림을 동의하고 켠 사람뿐이다. 끈 사람은 구독이 지워져 자동 제외된다.
// 발송 기록(push_broadcasts, 마이그레이션 20261223)을 먼저 남기고
// dedupe_key unique로 같은 요청의 중복 발송을 막는다.
const requireCjs = createRequire(import.meta.url);
let sendWebPushFn = null;
function getSendWebPush() {
  if (!sendWebPushFn) {
    sendWebPushFn = requireCjs('../api/push/_webpush.js').sendWebPush;
  }
  return sendWebPushFn;
}

function pushVapidConfig() {
  return {
    publicKey: (env.VAPID_PUBLIC_KEY || '').trim(),
    privateKey: (env.VAPID_PRIVATE_KEY || '').trim(),
    subject: (env.VAPID_SUBJECT || 'mailto:admin@nagildong.app').trim(),
  };
}

const PUSH_BROADCAST_MIGRATION_HINT =
  '발송 기록 테이블이 없습니다. supabase/migrations/20261223_push_broadcasts.sql 을 DB에 적용해 주세요.';

async function fetchAllPushSubscriptions() {
  const supabase = getSupabase();
  const all = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('push_subscriptions')
      .select('id,user_id,endpoint,p256dh,auth')
      .range(from, from + pageSize - 1);
    if (error) throw new Error('구독자 조회 실패: ' + error.message);
    all.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return all;
}

async function getPushBroadcastInfo() {
  const vapid = pushVapidConfig();
  const subscriptions = await fetchAllPushSubscriptions();
  const { data: history, error } = await getSupabase()
    .from('push_broadcasts')
    .select('id,title,body,url,status,recipient_count,sent_count,failed_count,removed_count,created_at,sent_at')
    .order('created_at', { ascending: false })
    .limit(20);
  return {
    configured: Boolean(vapid.publicKey && vapid.privateKey),
    subscriberDevices: subscriptions.length,
    subscriberUsers: new Set(subscriptions.map((sub) => sub.user_id)).size,
    history: error ? [] : (history || []),
    historyError: error ? PUSH_BROADCAST_MIGRATION_HINT : '',
  };
}

async function sendPushBroadcast({ title, body, url, requestId }) {
  const cleanTitle = String(title || '').trim().slice(0, 80);
  const cleanBody = String(body || '').trim().slice(0, 300);
  const cleanUrl = String(url || '/').trim();
  const dedupeKey = String(requestId || '').trim();
  if (!cleanTitle || !cleanBody) {
    const err = new Error('제목과 내용을 입력해 주세요.');
    err.statusCode = 400;
    throw err;
  }
  if (!cleanUrl.startsWith('/') || cleanUrl.startsWith('//') || cleanUrl.length > 500) {
    const err = new Error('연결 화면은 / 로 시작하는 앱 내부 경로여야 합니다.');
    err.statusCode = 400;
    throw err;
  }
  if (!dedupeKey || dedupeKey.length > 100) {
    const err = new Error('요청 키가 필요합니다.');
    err.statusCode = 400;
    throw err;
  }
  const vapid = pushVapidConfig();
  if (!vapid.publicKey || !vapid.privateKey) {
    const err = new Error('서버 푸시 키(VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY)가 설정되지 않았습니다.');
    err.statusCode = 503;
    throw err;
  }

  const supabase = getSupabase();
  // 기록을 먼저 남긴다. 같은 dedupe_key면 이미 보낸 것이므로 재발송하지 않는다.
  const { data: record, error: insertError } = await supabase
    .from('push_broadcasts')
    .insert({ dedupe_key: dedupeKey, title: cleanTitle, body: cleanBody, url: cleanUrl })
    .select('id')
    .single();
  if (insertError) {
    if (insertError.code === '23505') {
      const { data: existing } = await supabase
        .from('push_broadcasts')
        .select('id,status,recipient_count,sent_count,failed_count,removed_count')
        .eq('dedupe_key', dedupeKey)
        .single();
      return {
        duplicate: true,
        broadcastId: existing?.id || null,
        recipients: existing?.recipient_count || 0,
        sent: existing?.sent_count || 0,
        failed: existing?.failed_count || 0,
        removed: existing?.removed_count || 0,
      };
    }
    const err = new Error(
      /push_broadcasts/.test(insertError.message || '')
        ? PUSH_BROADCAST_MIGRATION_HINT
        : '발송 기록 저장 실패: ' + insertError.message,
    );
    err.statusCode = 503;
    throw err;
  }

  const subscriptions = await fetchAllPushSubscriptions();
  const payload = {
    title: cleanTitle,
    body: cleanBody,
    tag: 'nagildong-broadcast-' + record.id,
    url: cleanUrl,
  };
  let sent = 0;
  let failed = 0;
  let removed = 0;
  const sendWebPush = getSendWebPush();
  const queue = [...subscriptions];
  async function worker() {
    while (queue.length) {
      const sub = queue.shift();
      try {
        const result = await sendWebPush(sub, payload, vapid);
        if (result.ok) {
          sent += 1;
        } else {
          failed += 1;
          if (result.gone) {
            const { error } = await supabase.from('push_subscriptions').delete().eq('id', sub.id);
            if (!error) removed += 1;
          }
        }
      } catch {
        failed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(10, queue.length || 1) }, worker));

  const status = subscriptions.length === 0 || sent === subscriptions.length
    ? 'sent'
    : sent > 0 ? 'partial' : 'failed';
  await supabase
    .from('push_broadcasts')
    .update({
      status,
      recipient_count: subscriptions.length,
      sent_count: sent,
      failed_count: failed,
      removed_count: removed,
      sent_at: new Date().toISOString(),
    })
    .eq('id', record.id);

  return {
    duplicate: false,
    broadcastId: record.id,
    recipients: subscriptions.length,
    sent,
    failed,
    removed,
  };
}

export async function handleStudioRequest(req, res) {
  try {
    const fullUrl = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    // 웹 배포에서는 vercel.json 리라이트가 /studio/* 를 단일 함수
    // /api/studio?__studio_path=* 로 보내므로 그 값을 내부 경로로 쓴다.
    // (api/studio/[...path].js catch-all 함수는 Vercel 라우팅에 걸리지 않아
    //  app.js·API 요청이 SPA HTML로 떨어지며 탭이 동작하지 않았다.)
    // 로컬 직접 실행에서는 /studio 접두사를 벗겨 같은 내부 경로로 정규화한다.
    let urlPath = fullUrl.pathname;
    const studioPathParam = fullUrl.searchParams.get('__studio_path');
    if (studioPathParam !== null) {
      urlPath = '/' + studioPathParam.replace(/^\/+/, '');
    } else if (urlPath === '/studio' || urlPath === '/api/studio') {
      res.writeHead(308, { Location: '/studio/' });
      res.end();
      return;
    } else if (urlPath.startsWith('/studio/')) urlPath = urlPath.slice('/studio'.length);
    else if (urlPath.startsWith('/api/studio/')) urlPath = urlPath.slice('/api/studio'.length);

    // 비밀번호 미설정: 로컬 직접 실행만 허용, 웹 배포는 비활성.
    if (!studioPassword) {
      if (!isDirectRun) {
        res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('TTS 스튜디오가 비활성화되어 있습니다. Vercel 환경변수 STUDIO_PASSWORD를 설정하세요.');
        return;
      }
    } else if (urlPath === '/login') {
      if (req.method === 'GET') {
        if (hasValidStudioCookie(req) || hasValidBasicAuth(req)) {
          res.writeHead(303, { Location: '/studio/' });
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(studioLoginHtml());
        return;
      }
      if (req.method === 'POST') {
        const form = await readFormBody(req);
        const ok = timingSafeEqualText(String(form.username || ''), 'admin')
          && timingSafeEqualText(String(form.password || ''), studioPassword);
        if (!ok) {
          res.writeHead(401, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(studioLoginHtml('아이디 또는 비밀번호가 올바르지 않습니다.'));
          return;
        }
        const expiresAt = Date.now() + STUDIO_SESSION_MS;
        res.writeHead(303, {
          Location: '/studio/',
          'Set-Cookie': studioCookieHeader(req, studioSessionToken(expiresAt), STUDIO_SESSION_MS / 1000),
          'Cache-Control': 'no-store',
        });
        res.end();
        return;
      }
    } else if (urlPath === '/logout') {
      res.writeHead(303, {
        Location: '/studio/login',
        'Set-Cookie': studioCookieHeader(req, '', 0),
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    } else if (!hasValidStudioCookie(req) && !hasValidBasicAuth(req)) {
      // 페이지 이동은 로그인 폼으로, API는 401 JSON으로 (브라우저 인증 프롬프트 방지).
      if (req.method === 'GET' && !urlPath.startsWith('/api/')) {
        res.writeHead(303, { Location: '/studio/login', 'Cache-Control': 'no-store' });
        res.end();
        return;
      }
      return sendJson(res, 401, { error: '인증이 필요합니다. 스튜디오에 로그인해 주세요.' });
    }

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
      const reqLanguage = fullUrl.searchParams.get('language') || 'ko';
      const language = VOICE_LANGUAGE_CODES[reqLanguage] ? reqLanguage : 'ko';
      const languageCode = VOICE_LANGUAGE_CODES[language];
      // Gemini TTS 보이스는 다국어라 모든 언어에서 함께 보여준다.
      // 한국어 프리셋은 한국어일 때만, 외국어는 실제 계정 목록 동기화로 채운다.
      const baseVoices = PRESET_VOICES.filter(
        (v) => v.family === 'Gemini TTS' || (language === 'ko' && v.name.startsWith('ko-KR-'))
      );
      const payload = {
        language,
        languageCode,
        languageLabel: VOICE_LANGUAGE_LABELS[language],
        // 보이스가 하나도 없는 모델(예: 한국어 Polyglot)도 모델명·추천 용도·
        // 특성·한도·단가 요약을 표시할 수 있게 모델 공통 정보를 함께 보낸다.
        familyInfo: VOICE_FAMILY_INFO,
      };
      if (fullUrl.searchParams.get('live') !== '1') {
        return sendJson(res, 200, { ...payload, voices: baseVoices });
      }
      const [listResp] = await withTimeout(
        getTtsClient().listVoices({ languageCode }),
        10000,
        '보이스 목록 조회'
      );
      const map = new Map(baseVoices.map((v) => [v.name, v]));
      for (const v of listResp.voices || []) {
        const codes = Array.isArray(v.languageCodes) ? v.languageCodes : [];
        if (!v.name?.startsWith(languageCode + '-') && !codes.includes(languageCode)) continue;
        // 실제 성별(ssmlGender)을 우선해 무료/유료·남녀·특성 메타데이터를 붙인다.
        map.set(v.name, describeVoice(v.name, v.ssmlGender));
      }
      return sendJson(res, 200, { ...payload, voices: [...map.values()] });
    }

    if (req.method === 'GET' && urlPath === '/api/tts-usage') {
      return sendJson(res, 200, await getTtsUsageSummary());
    }

    if (req.method === 'GET' && urlPath === '/api/push/broadcast') {
      return sendJson(res, 200, await getPushBroadcastInfo());
    }

    if (req.method === 'POST' && urlPath === '/api/push/broadcast') {
      return sendJson(res, 200, await sendPushBroadcast(await readJsonBody(req)));
    }

    if (req.method === 'GET' && urlPath === '/api/courses') {
      // 전 코스 경량 목록(현황판·선택 목록용). 편집용 전체 데이터는 상세 조회로 받는다.
      const bundles = await fetchAllCourseBundlesFromDb();
      return sendJson(res, 200, bundles, req);
    }

    if (req.method === 'GET' && urlPath === '/api/courses/detail') {
      const courseId = fullUrl.searchParams.get('courseId') || '';
      if (!courseId) return sendJson(res, 400, { error: 'courseId가 필요합니다.' });
      const bundles = await fetchAllCourseBundlesFromDb(courseId);
      if (!bundles.length) return sendJson(res, 404, { error: `코스를 찾을 수 없습니다: ${courseId}` });
      return sendJson(res, 200, bundles[0], req);
    }

    if (req.method === 'POST' && urlPath === '/api/route/walking') {
      const { waypoints = [] } = await readJsonBody(req);
      const routeData = await withTimeout(fetchPedestrianWalkingRoute(waypoints), 15000, '실제 도보 경로 탐색');
      return sendJson(res, 200, routeData);
    }

    if (req.method === 'POST' && urlPath === '/api/photo/search') {
      const found = await withTimeout(fetchRealSpotPhotoCandidates(await readJsonBody(req)), 25000, '실사 사진 검색');
      return sendJson(res, 200, found);
    }

    if (req.method === 'POST' && urlPath === '/api/image/fetch') {
      // 사진 편집용: 외부 사진을 서버가 받아 데이터로 넘긴다(CORS 우회).
      const { url: imageUrl = '' } = await readJsonBody(req);
      const target = normalizePhotoUrl(imageUrl);
      if (!/^https?:\/\//.test(target)) {
        return sendJson(res, 400, { error: '편집할 사진 주소가 올바르지 않습니다.' });
      }
      const fetched = await fetchWithTimeout(target, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
          Accept: 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
        },
        redirect: 'follow',
      }, 15000);
      if (!fetched.ok) return sendJson(res, 502, { error: '사진을 불러오지 못했습니다. (HTTP ' + fetched.status + ')' });
      const buffer = Buffer.from(await fetched.arrayBuffer());
      if (buffer.length > 10 * 1024 * 1024) {
        return sendJson(res, 413, { error: '사진이 너무 커서 편집할 수 없습니다. (10MB 초과)' });
      }
      if (!sniffImageBytes(new Uint8Array(buffer.subarray(0, 64)))) {
        return sendJson(res, 502, { error: '이미지 파일이 아닙니다.' });
      }
      const contentType = String(fetched.headers.get('content-type') || 'image/jpeg').split(';')[0];
      return sendJson(res, 200, {
        dataUrl: 'data:' + contentType + ';base64,' + buffer.toString('base64'),
      });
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

      const { error: upErr } = await getSupabase().storage.from(STORAGE_BUCKET).upload(storagePath, buffer, {
        contentType: detectedMime,
        cacheControl: '31536000',
        upsert: true,
      });
      if (upErr) throw new Error(`Storage 이미지 업로드 실패: ${upErr.message}`);

      const { data: pub } = getSupabase().storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
      return sendJson(res, 200, { publicUrl: pub.publicUrl, storagePath });
    }

    if (req.method === 'POST' && urlPath === '/api/course/outline') {
      const outline = await withTimeout(generateCourseOutlineWithGemini(await readJsonBody(req)), 55000, '컨셉 코스 생성');
      return sendJson(res, 200, { outline });
    }

    if (req.method === 'POST' && urlPath === '/api/courses/save') {
      const bundle = await readJsonBody(req);
      if (!bundle?.course?.id || !bundle?.course?.title) {
        return sendJson(res, 400, { error: '코스 ID와 코스명이 필요합니다.' });
      }
      bundle.course.id = toSafeStorageSegment(bundle.course.id, 'course');
      // 코스 저장은 저장만 한다. 번역은 시나리오 생성의 코스정보 [일괄생성]이나
      // 코스 현황의 [전 코스 번역생성]으로 따로 만든다.
      delete bundle.autoTranslate;
      delete bundle.translateLanguages;
      await persistCourseBundleToDb(bundle);
      return sendJson(res, 200, { ok: true, courseId: bundle.course.id });
    }

    if (req.method === 'POST' && urlPath === '/api/courses/delete') {
      const { courseId } = await readJsonBody(req);
      if (!courseId) return sendJson(res, 400, { error: '삭제할 courseId가 필요합니다.' });
      const result = await deleteCourseFromDb(courseId);
      return sendJson(res, 200, { ok: true, ...result });
    }

    if (req.method === 'POST' && urlPath === '/api/courses/translate') {
      const { courseId, languages, includeBodies } = await readJsonBody(req);
      if (!courseId) return sendJson(res, 400, { error: '번역할 courseId가 필요합니다.' });
      const langCodes = Array.isArray(languages)
        ? languages.filter((code) => ['en', 'ja', 'zh', 'fr'].includes(code))
        : null;
      // includeBodies=false면 코스 정보만 번역(시나리오 코스정보·전 코스 일괄 번역).
      // 생략하면 기존처럼 해설 본문까지 번역한다.
      const result = await withTimeout(
        translateCourseBundleToDb(courseId, langCodes, { includeBodies: includeBodies !== false }),
        58000, '코스 번역 생성');
      return sendJson(res, 200, { ok: true, ...result });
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

    if (req.method === 'POST' && urlPath === '/api/scenario/translate') {
      const body = await readJsonBody(req);
      if (Array.isArray(body.items)) {
        const items = await withTimeout(
          translateScenariosBatchWithGemini(body),
          55000,
          '시나리오 번역생성'
        );
        return sendJson(res, 200, { items });
      }
      const scenario = await withTimeout(
        translateScenarioWithGemini({
          ...body,
          includeWalk: Boolean(body.includeWalk),
        }),
        55000,
        '시나리오 번역생성'
      );
      return sendJson(res, 200, { scenario });
    }

    if (req.method === 'POST' && urlPath === '/api/preview') {
      const preview = await withTimeout(synthesizeAudio(await readJsonBody(req)), 58000, 'TTS 미리듣기');
      res.writeHead(200, { 'Content-Type': preview.contentType });
      res.end(preview.buffer);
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
        language = 'ko',
      } = await readJsonBody(req);
      const ttsLanguage = ['en', 'ja', 'zh', 'fr'].includes(language) ? language : 'ko';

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
        // 외국어는 DB 번역 본문으로 생성하고 음성 키를 언어별로 분리한다.
        const tr = ttsLanguage === 'ko' ? null : point.translations?.[ttsLanguage];
        const mainText = ttsLanguage === 'ko'
          ? String(scriptObj.body || '').trim()
          : String(tr?.scriptBodies?.[persona] || tr?.scriptBodies?.story || '').trim();
        const kindSuffix = ttsLanguage === 'ko' ? '' : `_${ttsLanguage}`;

        jobs.push({
          point,
          isIntro,
          currentAudio,
          kind: persona + kindSuffix,
          cacheId: point.id + kindSuffix,
          text: mainText,
        });

        const walkPersona = point.walkingInterlude?.personas?.[persona]
          || (persona === 'story' ? point.walkingInterlude : null);
        const walkText = ttsLanguage === 'ko'
          ? String(walkPersona?.body || '').trim()
          : String(tr?.walkingBodies?.[persona] || tr?.walkingBodies?.story || '').trim();
        if (!isIntro && walkText) {
          jobs.push({
            point,
            isIntro,
            currentAudio,
            kind: `walk_${persona}` + kindSuffix,
            cacheId: `${point.id}_walk_${persona}` + kindSuffix,
            text: walkText,
          });
        }
      }

      // 과금 차단 사전 검사: 이번 일괄 생성 전체 글자 수가 95% 차단선을 넘으면
      // 한 건도 만들지 않고 막는다(부분 생성 후 중단 방지).
      const eligibleChars = jobs
        .filter((job) => job.text && !(job.currentAudio[job.kind] && !overwrite))
        .reduce((sum, job) => sum + job.text.length, 0);
      if (eligibleChars > 0) await assertTtsQuotaAllows(String(voiceName || ''), eligibleChars);

      const logs = [`[1/2] TTS 합성 및 업로드 시작 (언어: ${ttsLanguage}, 보이스: ${voiceName}, 속도: ${speakingRate})`];
      let uploadedCount = 0;

      await runWithConcurrency(jobs, 3, async (job) => {
        if (!job.text) {
          logs.push(`  - [건너뜀] ${job.point.name} (${job.kind}) ${ttsLanguage === 'ko' ? '시나리오' : '번역 본문'} 없음 — 먼저 ${ttsLanguage === 'ko' ? '시나리오를 생성' : '시나리오 생성에서 [일괄생성]'}해 주세요`);
          return;
        }
        if (job.currentAudio[job.kind] && !overwrite) {
          logs.push(`  - [건너뜀] ${job.point.name} (${job.kind}) 이미 업로드됨`);
          return;
        }

        const audio = await synthesizeAudio({ text: job.text, voiceName, speakingRate, persona, language: ttsLanguage });
        const safeCacheId = toSafeStorageSegment(job.cacheId, 'point');
        const prefix = audio.prefix || (audio.ext === 'wav' ? 'gemini_tts_v1' : 'gcp_tts_v1');
        const storagePath = `audio/${safeCourseId}/${prefix}_${safeCacheId}_${safePersona}.${audio.ext}`;

        const { error: upErr } = await getSupabase().storage.from(STORAGE_BUCKET).upload(storagePath, audio.buffer, {
          contentType: audio.contentType,
          cacheControl: '31536000',
          upsert: true,
        });
        if (upErr) throw new Error(`Storage 업로드 실패 (${storagePath}): ${upErr.message}`);

        const { data: pub } = getSupabase().storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
        job.currentAudio[job.kind] = pub.publicUrl;
        job.currentAudio[job.kind + '_voice'] = voiceName;
        job.currentAudio[job.kind + '_rate'] = String(speakingRate);
        // 이야기형 이동 멘트는 앱 하위호환 키(walk)에도 함께 반영한다.
        if (job.kind === 'walk_story') {
          job.currentAudio.walk = pub.publicUrl;
          job.currentAudio.walk_voice = voiceName;
          job.currentAudio.walk_rate = String(speakingRate);
        }
        uploadedCount += 1;
        logs.push(`  + [업로드 완료] ${job.point.name} (${job.kind})`);

        if (job.isIntro) {
          job.point.audioUrls = job.currentAudio;
          const { error: uErr } = await getSupabase().from('courses').update({ intro_json: job.point }).eq('id', course.id);
          if (uErr) throw new Error(`courses intro_json 갱신 실패: ${uErr.message}`);
        } else {
          const { error: uErr } = await getSupabase()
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
    sendJson(res, err.statusCode || 500, {
      error: err.message || '알 수 없는 서버 오류',
      ...(err.code ? { code: err.code } : {}),
    });
  }
}

if (isDirectRun) {
  const server = http.createServer(handleStudioRequest);
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`\n도슨트 코스 빌더 & TTS 스튜디오 실행 중: http://127.0.0.1:${PORT}\n`);
    console.log(`네이버 실사 검색 API: ${naverImageClientId && naverImageClientSecret ? '활성화됨' : '미설정 (Wikimedia 폴백)'}`);
    if (!studioPassword) console.log('STUDIO_PASSWORD 미설정: 로컬 전용으로 인증 없이 실행 중입니다.');
    if (!supabaseUrl || !secretKey) console.log('주의: EXPO_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY 미설정 — 코스 저장·조회는 동작하지 않습니다.');
  });
}
