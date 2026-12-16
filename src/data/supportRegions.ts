// 지역사랑 휴가지원(반값여행) 참여 지역. 2026년 25곳 기준, 2027년 확대 시 갱신.
export const SUPPORT_REGIONS = [
  '평창', '영월', '횡성', '화천', '제천', '서천', '태안', '고창',
  '강진', '영광', '해남', '고흥', '완도', '영암', '장흥',
  '안동', '영천', '밀양', '하동', '합천', '거창', '남해', '고성', '산청', '함양',
];

export function isSupportCourse(course: { title: string; region: string; id: string }) {
  const hay = `${course.id} ${course.title} ${course.region}`;
  return SUPPORT_REGIONS.some((r) => hay.includes(r));
}

export function supportRegionName(course: { title: string; region: string; id: string }): string {
  const hay = `${course.id} ${course.title} ${course.region}`;
  return SUPPORT_REGIONS.find((r) => hay.includes(r)) || '';
}

// 반값여행 신청 일정·링크. 지역별 차수 운영이라 오픈일·마감일이 다르고,
// 2027년 일정은 아직 발표 전이다(2026-12-15 확인). 공식 안내에서 지역을 고르면
// 지역별 신청 페이지로 이동한다.
export const SUPPORT_OFFICIAL_URL = 'https://m.visitkorea.or.kr/dgtourcard/tour50.do';

export type SupportProgram = {
  region: string;
  openDate?: string; // 신청 오픈일 YYYY-MM-DD
  closeDate?: string; // 신청 마감일
  travelStart?: string;
  travelEnd?: string;
  note?: string;
};

export const SUPPORT_PROGRAMS: SupportProgram[] = [
  { region: '화천', openDate: '2026-10-29', closeDate: '2026-12-31', travelStart: '2026-11-01', travelEnd: '2026-12-31', note: '출발 이틀 전 17시까지 신청' },
  { region: '거창', openDate: '2026-11-27', closeDate: '2026-12-16', travelStart: '2026-12-01', travelEnd: '2026-12-20', note: '출발 3일 전까지 신청' },
  { region: '강진', openDate: '2026-11-30', closeDate: '2027-01-02', travelStart: '2026-12-01', travelEnd: '2027-01-03', note: '출발 하루 전까지, 선착순' },
  { region: '밀양', openDate: '2026-12-07', closeDate: '2026-12-14', travelStart: '2026-12-08', travelEnd: '2026-12-21', note: '출발 하루 전까지, 1,000팀 선착순' },
];

export function supportProgramFor(region: string): SupportProgram | undefined {
  return SUPPORT_PROGRAMS.find((p) => p.region === region);
}

export type SupportPeriod = 'open' | 'nextMonth' | 'preparing';

// 반값 구분은 지역마다 셋 중 하나에만 속한다(전체 = 신청중+다음달+준비중).
// 마감된 지역과 일정 미정·먼 미래 오픈 지역은 준비중으로 본다.
export function supportPeriodFor(region: string, todayStr = new Date().toISOString().slice(0, 10)): SupportPeriod {
  const program = supportProgramFor(region);
  if (program && (!program.openDate || program.openDate <= todayStr) && (!program.closeDate || program.closeDate >= todayStr)) {
    return 'open';
  }
  if (program?.openDate && program.openDate > todayStr) {
    const [y, m] = todayStr.split('-').map(Number);
    const nmStart = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`;
    const nmEndDate = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 0));
    const nmEnd = nmEndDate.toISOString().slice(0, 10);
    if (program.openDate >= nmStart && program.openDate <= nmEnd) return 'nextMonth';
  }
  return 'preparing';
}

// 지원처 표기(시·군)
export const SUPPORT_OFFICE: Record<string, string> = {
  평창: '평창군', 영월: '영월군', 횡성: '횡성군', 화천: '화천군',
  제천: '제천시', 서천: '서천군', 태안: '태안군', 고창: '고창군',
  강진: '강진군', 영광: '영광군', 해남: '해남군', 고흥: '고흥군',
  완도: '완도군', 영암: '영암군', 장흥: '장흥군', 안동: '안동시',
  영천: '영천시', 밀양: '밀양시', 하동: '하동군', 합천: '합천군',
  거창: '거창군', 남해: '남해군', 고성: '고성군', 산청: '산청군',
  함양: '함양군',
};

// 지역별 반값여행 문의전화 (한국관광공사 공식 안내 기준, 2026-12-15 확인)
export const SUPPORT_PHONES: Record<string, string> = {
  평창: '033-333-0252', 영월: '1660-3609', 횡성: '033-340-5975', 화천: '1660-1738',
  제천: '043-647-2187', 서천: '1660-1746', 태안: '1660-1726', 고창: '1660-3062',
  강진: '061-433-3349', 영광: '061-350-6796', 해남: '061-535-6290', 고흥: '061-830-5305',
  완도: '1660-3061', 영암: '061-470-2492', 장흥: '1660-3064', 안동: '1660-1748',
  영천: '1660-1745', 밀양: '055-359-5785', 하동: '070-5217-2408', 합천: '1660-3067',
  거창: '1660-3042', 남해: '055-860-8606', 고성: '055-670-2806', 산청: '1660-1749',
  함양: '1660-1736',
};

// 지역별 특이사항 (확인된 것만)
export const SUPPORT_NOTES: Record<string, string> = {
  화천: '최소 7만원 이상 사용, 대표자 명의 카드 1장으로 결제',
  거창: 'AI 상담센터 24시간 운영',
  강진: '개인 최소 3만원 이상 사용',
  밀양: '1,000팀 선착순',
};
