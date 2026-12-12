// 답사 노트 디자인 언어 — 종이 크림 + 딥그린 + 테라코타 낙관색.
// 기존 THEME 키는 호환을 위해 유지하되 값은 새 팔레트로 교체했다.
// 코발트 블루(#2563EB)는 은퇴. 골드는 장식 전용(글자/버튼 배경 금지).
export const THEME = {
  bg: '#FAF6EE', // 종이 크림
  card: '#FFFDF8',
  cardWarm: '#F4EFE3', // 한 단계 진한 종이
  ink: '#1F2421', // 먹색
  inkMuted: '#5A6157', // 크림 위 대비 5.94:1
  inkLight: '#7A8074', // 큰 글자/보조 전용 (대비 3.77:1)
  primary: '#2E4739', // 딥그린, 흰 글자 대비 10.11:1
  primarySoft: '#E9EFE7',
  onPrimary: '#FFFFFF',
  accent: '#9E472A', // 테라코타/낙관 레드, 흰 글자 대비 6.2:1
  accentSoft: '#F7E9E2',
  onAccent: '#FFFFFF',
  mint: '#2E4739', // 완료/GPS 활성 = 딥그린으로 통일
  mintSoft: '#E9EFE7',
  gold: '#B98A2F', // 장식 전용
  goldSoft: '#F3EAD3',
  border: '#E7DFCE', // 웜 보더
  danger: '#B3261E',
  dangerSoft: '#F9E7E4',
  scrim: 'rgba(24,28,24,0.55)',
} as const;

// 사진 위 텍스트용 하단 그라데이션 스크림 (항상 이 토큰 사용)
export const PHOTO_SCRIM = [
  'rgba(24,28,24,0)',
  'rgba(24,28,24,0.45)',
  'rgba(24,28,24,0.78)',
] as const;

// 글꼴 선택지 — 설정(내 산책 > 설정)에서 사용자가 고른다.
// serif = 제목/기록 요소, sans = 본문/UI. 고딕 하나로 가는 안은 둘 다 같은 패밀리.
const PRETENDARD =
  "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
const SUIT = "'SUIT Variable', SUIT, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";
const PLEX = "'IBM Plex Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif";

export const FONT_OPTIONS = [
  {
    id: 'pretendard',
    label: 'Pretendard 하나로',
    description: '제목·본문 모두 Pretendard, 깔끔한 요즘 앱 느낌',
    serif: PRETENDARD,
    sans: PRETENDARD,
    headingWeight: '800',
  },
  {
    id: 'noto-serif',
    label: '본명조 + Pretendard',
    description: '제목은 단단한 본명조, 본문은 Pretendard',
    serif: "'Noto Serif KR', 'Nanum Myeongjo', serif",
    sans: PRETENDARD,
    headingWeight: '900',
  },
  {
    id: 'gowun-batang',
    label: '고운바탕 + Pretendard',
    description: '제목은 부드러운 고운바탕, 본문은 Pretendard',
    serif: "'Gowun Batang', 'Nanum Myeongjo', serif",
    sans: PRETENDARD,
    headingWeight: '700',
  },
  {
    id: 'suit',
    label: 'SUIT 하나로',
    description: '제목·본문 모두 SUIT, 또렷하고 현대적인 고딕',
    serif: SUIT,
    sans: SUIT,
    headingWeight: '800',
  },
  {
    id: 'plex',
    label: 'IBM Plex Sans KR 하나로',
    description: '제목·본문 모두 Plex, 차분한 기록물 느낌',
    serif: PLEX,
    sans: PLEX,
    headingWeight: '700',
  },
  {
    id: 'nanum-myeongjo',
    label: '나눔명조 + Pretendard',
    description: '제목은 익숙한 나눔명조, 본문은 Pretendard',
    serif: "'Nanum Myeongjo', serif",
    sans: PRETENDARD,
    headingWeight: '800',
  },
  {
    id: 'maruburi',
    label: '마루부리 + Pretendard',
    description: '제목은 마루부리 명조, 본문은 Pretendard',
    serif: "'MaruBuri', 'Nanum Myeongjo', 'Apple SD Gothic Neo', serif",
    sans: PRETENDARD,
    headingWeight: '700',
  },
] as const;

export type FontOptionId = (typeof FONT_OPTIONS)[number]['id'];

export const FONT_STORAGE_KEY = 'docent-font';
export const DEFAULT_FONT_ID: FontOptionId = 'pretendard';

// 웹에서는 모듈 초기화 시 저장된 선택을 읽어 토큰을 확정한다.
// 네이티브/SSR에서는 기본값 폴백 (빌드 안전).
function resolveFontOption() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(FONT_STORAGE_KEY);
      const found = FONT_OPTIONS.find((option) => option.id === saved);
      if (found) return found;
    }
  } catch {
    // localStorage 접근 불가 환경은 기본값 사용
  }
  return FONT_OPTIONS.find((option) => option.id === DEFAULT_FONT_ID) ?? FONT_OPTIONS[0];
}

export const CURRENT_FONT = resolveFontOption();

export const FONT = {
  serif: CURRENT_FONT.serif,
  sans: CURRENT_FONT.sans,
} as const;

// 선택 저장 후 웹 리로드 — 전 화면 스타일이 모듈 토큰 기준이라 가장 확실한 적용 방식.
export function applyFontSelection(id: FontOptionId) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(FONT_STORAGE_KEY, id);
      window.location.reload();
    }
  } catch {
    // 저장 실패 시 아무것도 하지 않음
  }
}

// 타이포 스케일 12/14/16/20/28, 굵기 400/600/800
export const TYPE = {
  caption: { fontSize: 12, lineHeight: 17, fontWeight: '400', letterSpacing: -0.1 },
  body: { fontSize: 14, lineHeight: 22, fontWeight: '400', letterSpacing: -0.2 },
  bodyStrong: { fontSize: 14, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600', letterSpacing: -0.3 },
  // 제목: 자간 살짝 음수, 행간 넉넉히. 굵기는 선택한 글꼴에 맞춤
  // (명조 700~900, 고딕 800 등 — FONT_OPTIONS.headingWeight)
  heading: { fontSize: 20, lineHeight: 29, fontWeight: CURRENT_FONT.headingWeight, letterSpacing: -0.4 },
  // 전 화면 상단 페이지 제목 통일 크기 (홈/내 산책/투어 플레이 등)
  pageTitle: { fontSize: 24, lineHeight: 32, fontWeight: CURRENT_FONT.headingWeight, letterSpacing: -0.5 },
  display: { fontSize: 28, lineHeight: 38, fontWeight: CURRENT_FONT.headingWeight, letterSpacing: -0.7 },
  // 숫자/날짜/스탬프 기록 요소 포인트
  record: { fontSize: 14, lineHeight: 20, fontWeight: '600', letterSpacing: 0.4 },
} as const;

// 4pt 간격 스케일
export const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const RADIUS = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const SHADOW = {
  card: {
    shadowColor: '#3A3428',
    shadowOpacity: 0.07,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#3A3428',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

export const NIGHT_THEME = {
  bg: '#16211B',
  card: '#223129',
  ink: '#F4EFE3',
  inkMuted: '#B9BFAE',
  primary: '#D9B45C',
  border: '#33453A',
} as const;

export const PERSONA_META = {
  story: {
    label: '이야기형',
    shortLabel: '이야기',
    icon: 'book-outline',
    characterName: '다정한 이야기꾼',
    description: '걸으며 듣는 풍경과 사람 중심의 도슨트',
    sampleGreeting: '오늘 저와 함께 옛사람들의 이야기를 들으며 천천히 걸어볼까요?',
  },
  kids: {
    label: 'KIDS 눈높이',
    shortLabel: 'KIDS',
    icon: 'compass-outline',
    characterName: '꼬마 탐험대장',
    description: '쉽고 재미있는 전설과 퀴즈식 해설',
    sampleGreeting: '안녕! 오늘은 나랑 같이 보물찾기처럼 신나는 탐험을 떠나보자!',
  },
  architecture: {
    label: '건축·역사 심화',
    shortLabel: '심층',
    icon: 'business-outline',
    characterName: '수석 큐레이터',
    description: '구조·시대·현판과 양식을 짚어주는 해설',
    sampleGreeting: '건축의 비례와 시대의 흔적을 차분하게 짚어드리겠습니다.',
  },
  travelogue: {
    label: '답사기 버전',
    shortLabel: '답사기',
    icon: 'leaf-outline',
    characterName: '인문 답사가',
    description: '『나의 문화유산 답사기』 감성의 인문 에세이형 해설 (테스트용 창작 대본)',
    sampleGreeting: '아는 만큼 보인다는 말처럼, 오늘 길 위에서 깊은 여운을 만나보세요.',
  },
} as const;
