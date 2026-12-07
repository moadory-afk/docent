export const THEME = {
  bg: '#F7F6F2', // 따뜻한 오프화이트 (에디토리얼 갤러리 톤)
  card: '#FFFFFF',
  cardWarm: '#F7F6F2',
  ink: '#18181B', // 딥 차콜
  inkMuted: '#52525B',
  inkLight: '#71717A',
  primary: '#1E3A2F', // 단일 포인트: 딥 포레스트 그린
  primarySoft: '#EAF0EC',
  accent: '#1E3A2F',
  accentSoft: '#EAF0EC',
  gold: '#A16207',
  goldSoft: '#FEF9C3',
  border: '#E4E4E7',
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
