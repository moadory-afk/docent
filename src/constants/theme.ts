export const THEME = {
  bg: '#FAF8F5', // 웜 아이보리 (야외 시인성 강화)
  card: '#FFFFFF',
  cardWarm: '#FCF9F2',
  ink: '#1F2421',
  inkMuted: '#5C645E',
  inkLight: '#8B918C',
  primary: '#1B4332', // 딥 포레스트
  primarySoft: '#E6EFEA',
  accent: '#9E472A', // 사찰 목재·단청 테라코타
  accentSoft: '#F8EAE4',
  gold: '#B6862C',
  goldSoft: '#FBF3DF',
  border: '#E5DEC9',
  danger: '#B83A3A',
} as const;

export const NIGHT_THEME = {
  bg: '#0F172A', // 다크 네이비 (야간/야경 모드)
  card: '#1E293B',
  ink: '#F8FAFC',
  inkMuted: '#94A3B8',
  primary: '#F59E0B', // 앰버 골드
  border: '#334155',
} as const;

export const PERSONA_META = {
  story: {
    label: '이야기형',
    shortLabel: '이야기',
    avatar: '📖',
    characterName: '다정한 이야기꾼',
    description: '걸으며 듣는 풍경과 사람 중심의 도슨트',
    sampleGreeting: '오늘 저와 함께 옛사람들의 이야기를 들으며 천천히 걸어볼까요?',
  },
  kids: {
    label: '어린이 눈높이',
    shortLabel: '어린이',
    avatar: '🧭',
    characterName: '꼬마 탐험대장',
    description: '쉽고 재미있는 전설과 퀴즈식 해설',
    sampleGreeting: '안녕! 오늘은 나랑 같이 보물찾기처럼 신나는 탐험을 떠나보자!',
  },
  architecture: {
    label: '건축·역사 심화',
    shortLabel: '건축심화',
    avatar: '🏛️',
    characterName: '수석 큐레이터',
    description: '구조·시대·현판과 양식을 짚어주는 해설',
    sampleGreeting: '건축의 비례와 시대의 흔적을 차분하게 짚어드리겠습니다.',
  },
  travelogue: {
    label: '답사기 버전',
    shortLabel: '답사기',
    avatar: '🌿',
    characterName: '인문 답사가',
    description: '『나의 문화유산 답사기』 감성의 인문 에세이형 해설 (테스트용 창작 대본)',
    sampleGreeting: '아는 만큼 보인다는 말처럼, 오늘 길 위에서 깊은 여운을 만나보세요.',
  },
} as const;
