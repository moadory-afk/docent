export const THEME = {
  bg: '#F7F3EB',
  card: '#FFFFFF',
  cardWarm: '#FCF9F2',
  ink: '#1F2421',
  inkMuted: '#5C645E',
  inkLight: '#8B918C',
  primary: '#2D5A4C', // 청자빛 깊은 녹색
  primarySoft: '#E6EFEA',
  accent: '#9E472A', // 사찰 목재·단청 테라코타
  accentSoft: '#F8EAE4',
  gold: '#B6862C',
  goldSoft: '#FBF3DF',
  border: '#E5DEC9',
  danger: '#B83A3A',
} as const;

export const PERSONA_META = {
  story: {
    label: '이야기형',
    shortLabel: '이야기',
    description: '걸으며 듣는 풍경과 사람 중심의 도슨트',
  },
  kids: {
    label: '어린이 눈높이',
    shortLabel: '어린이',
    description: '쉽고 재미있는 전설과 퀴즈식 해설',
  },
  architecture: {
    label: '건축·역사 심화',
    shortLabel: '건축심화',
    description: '구조·시대·현판과 양식을 짚어주는 해설',
  },
  travelogue: {
    label: '답사기 버전',
    shortLabel: '답사기',
    description: '『나의 문화유산 답사기』 감성의 인문 에세이형 해설 (테스트용 창작 대본)',
  },
} as const;
