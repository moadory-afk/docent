// 지역사랑 휴가지원(반값여행) 참여 지역. 2026년 25곳 기준, 2027년 확대 시 갱신.
export const SUPPORT_REGIONS = [
  '평창', '영월', '횡성', '화천', '제천', '서천', '태안', '고창',
  '강진', '영광', '해남', '고흥', '완도', '영암', '장흥',
  '안동', '영천', '밀양', '하동', '합천', '거창', '남해', '고성', '산청', '함양',
];

// 코스 id의 로마자 지역 토큰. 표시 언어가 바뀌어도 id는 그대로라
// supportRegion이 없는 번들(옛 캐시 등)에서도 판정이 유지된다.
const SUPPORT_REGION_ID_TOKENS: Record<string, string> = {
  평창: 'pyeongchang', 영월: 'yeongwol', 횡성: 'hoengseong', 화천: 'hwacheon',
  제천: 'jecheon', 서천: 'seocheon', 태안: 'taean', 고창: 'gochang',
  강진: 'gangjin', 영광: 'yeonggwang', 해남: 'haenam', 고흥: 'goheung',
  완도: 'wando', 영암: 'yeongam', 장흥: 'jangheung', 안동: 'andong',
  영천: 'yeongcheon', 밀양: 'miryang', 하동: 'hadong', 합천: 'hapcheon',
  거창: 'geochang', 남해: 'namhae', 고성: 'goseong', 산청: 'sancheong',
  함양: 'hamyang',
};

export type SupportCourseLike = {
  title: string;
  region: string;
  id: string;
  supportRegion?: string;
};

// 반값 판정은 표시 언어와 무관해야 한다. 외국어 번들은 title/region이
// 번역돼 한국어 지역명이 없으므로, 한국어 원본에서 판정한 supportRegion을
// 먼저 보고, 없으면 한국어 제목·지역, 마지막으로 id 로마자 토큰 순으로 본다.
export function supportRegionName(course: SupportCourseLike): string {
  if (course.supportRegion && SUPPORT_REGIONS.includes(course.supportRegion)) {
    return course.supportRegion;
  }
  const hay = `${course.title} ${course.region}`;
  const byName = SUPPORT_REGIONS.find((r) => hay.includes(r));
  if (byName) return byName;
  const tokens = new Set(course.id.toLowerCase().split(/[^a-z0-9]+/));
  return (
    SUPPORT_REGIONS.find((r) => tokens.has(SUPPORT_REGION_ID_TOKENS[r])) || ''
  );
}

export function isSupportCourse(course: SupportCourseLike) {
  return supportRegionName(course) !== '';
}

// 반값여행 신청 일정·링크. 지역별 차수 운영이라 오픈일·마감일이 다르고,
// 2027년 일정은 아직 발표 전이다(2026-12-15 확인). 공식 안내에서 지역을 고르면
// 지역별 신청 페이지로 이동한다.
export const SUPPORT_OFFICIAL_URL = 'https://m.visitkorea.or.kr/dgtourcard/tour50.do';

// 지역별 지자체 반값여행 신청 화면 (2026-12-16 지자체 공고·전용 누리집 확인).
// 홈페이지 버튼은 포털이 아니라 해당 지역 신청 화면으로 바로 연결한다.
export const SUPPORT_APPLY_URLS: Record<string, string> = {
  평창: 'https://pc.halftrip.kr/',
  영월: 'https://halftour.kr',
  횡성: 'https://hs.halftrip.kr',
  화천: 'https://ihctour.kr/',
  제천: 'http://www.jctour.kr',
  서천: 'https://seocheontour.kr/',
  태안: 'https://taeantour.kr',
  고창: 'https://gochangtrip.co.kr/',
  강진: 'https://www.gangjintour.com/',
  영광: 'https://www.yeonggwang.go.kr/travel',
  해남: 'https://www.haenam50.kr',
  고흥: 'https://tour.goheung.go.kr/front/M0000361/content/view.do',
  완도: 'https://www.wandotrip.kr',
  영암: 'https://www.yeongam.go.kr/oneplusone',
  장흥: 'https://www.jangheung.go.kr/travel',
  안동: 'https://andonghalftour.kr',
  영천: 'https://yctour.kr',
  밀양: 'https://mybanhada.com/',
  하동: 'https://hadongtrip.kr',
  합천: 'https://hctour.kr/intro/1',
  거창: 'https://www.geochangtour.kr/',
  남해: 'https://www.namhae.go.kr/tour/01057/01059.web',
  고성: 'https://healinggoseong.kr/',
  산청: 'https://sancheongtour.kr/',
  함양: 'https://hytour.kr',
};

export function supportApplyUrlFor(region: string): string {
  return SUPPORT_APPLY_URLS[region] || SUPPORT_OFFICIAL_URL;
}

// 숙박 조건은 공식 공고로 확인된 지역만 표시한다(미확인은 undefined로 두고 표시하지 않음).
export type SupportLodging = 'daytrip' | 'overnight-required';

export type SupportProgram = {
  region: string;
  openDate?: string; // 신청 오픈일 YYYY-MM-DD
  closeDate?: string; // 신청 마감일
  travelStart?: string;
  travelEnd?: string;
  lodging?: SupportLodging;
  note?: string;
};

export const SUPPORT_PROGRAMS: SupportProgram[] = [
  // 화천: 공식 사업안내 '숙박은 필수가 아니며 당일 여행팀도 지원 가능'(2026-12-17 확인, ihctour.kr/intro/1)
  { region: '화천', openDate: '2026-10-29', closeDate: '2026-12-31', travelStart: '2026-11-01', travelEnd: '2026-12-31', lodging: 'daytrip', note: '출발 이틀 전 17시까지 신청' },
  // 거창·강진: 공식 페이지에서 숙박 필수/당일 가능을 명시한 문구를 확인하지 못해 미표시
  { region: '거창', openDate: '2026-11-27', closeDate: '2026-12-16', travelStart: '2026-12-01', travelEnd: '2026-12-20', note: '출발 3일 전까지 신청' },
  { region: '강진', openDate: '2026-11-30', closeDate: '2027-01-02', travelStart: '2026-12-01', travelEnd: '2027-01-03', note: '출발 하루 전까지, 선착순' },
  // 밀양: 공식 신청 마감은 12-18이었으나 1,000팀 선착순 예산 소진으로
  // 12-14 11시에 조기 마감됐다(2026-12-19 확인). DB(support_programs)의
  // 12-18은 공식 마감일이라 실제 신청 가능일과 어긋나, 아래 SQL로 맞춘다.
  // 공식 안내 '여행기간 4일(3박) 이상인 경우 숙박 필수'로 당일 가능(2026-12-17 확인, mybanhada.com)
  { region: '밀양', openDate: '2026-12-07', closeDate: '2026-12-14', travelStart: '2026-12-08', travelEnd: '2026-12-21', lodging: 'daytrip', note: '출발 하루 전까지, 1,000팀 선착순' },
];

export function supportProgramFor(region: string): SupportProgram | undefined {
  return SUPPORT_PROGRAMS.find((p) => p.region === region);
}

export type SupportPeriod = 'open' | 'nextMonth' | 'preparing';

// 반값 날짜 판정은 한국시간 날짜 기준(UTC 날짜를 쓰면 자정~오전 9시 사이 하루 어긋난다).
export function kstTodayStr(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

// 반값 구분은 지역마다 셋 중 하나에만 속한다(전체 = 신청중+다음달+준비중).
// 마감된 지역과 일정 미정·먼 미래 오픈 지역은 준비중으로 본다.
export function supportPeriodFor(region: string, todayStr = kstTodayStr()): SupportPeriod {
  const program = supportProgramFor(region);
  if (program && (!program.openDate || program.openDate <= todayStr) && (!program.closeDate || program.closeDate >= todayStr)) {
    return 'open';
  }
  if (program?.openDate && program.openDate > todayStr) {
    const [y, m] = todayStr.split('-').map(Number);
    const nmStart = `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`;
    const nmYear = m === 12 ? y + 1 : y;
    const nmMonth = m === 12 ? 1 : m + 1;
    const nmLastDay = [31, nmYear % 4 === 0 && (nmYear % 100 !== 0 || nmYear % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][nmMonth - 1];
    const nmEnd = `${nmYear}-${String(nmMonth).padStart(2, '0')}-${nmLastDay}`;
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

// ── 신청 도우미용 지역 규칙 (2026년 공고 기준, 확인된 지역만 명시) ──
// 명시 안 된 지역은 공통 기본값으로 표시하고 2026년 기준 주의 문구를 유지한다.
export type SupportPayment = 'zeropay' | 'chak' | 'card' | 'designated';

export type SupportRule = {
  payment: SupportPayment;
  paymentLabel: string;
  applyLeadDays: number; // 출발 며칠 전까지 신청
  photoCount: number; // 지정 관광지 인증사진 장수
  minSpendPersonal: number;
  minSpendTeam: number;
  refundCapPersonal: number;
  refundCapTeam: number;
  refundRate: number; // 0.5
  settleDays: number; // 여행 종료 후 정산 신청 기한(일)
  documents: string;
  confirmed: boolean; // 지역 공고로 확인된 규칙인지
};

const DEFAULT_RULE: SupportRule = {
  payment: 'designated',
  paymentLabel: '지자체 지정 결제수단 (제로페이 정책발행용·착·카드 중 지역별 상이)',
  applyLeadDays: 1,
  photoCount: 2,
  minSpendPersonal: 30000,
  minSpendTeam: 50000,
  refundCapPersonal: 100000,
  refundCapTeam: 200000,
  refundRate: 0.5,
  settleDays: 7,
  documents: '신분증 사본 (주민번호 뒷자리 가림, 관외 거주 확인)',
  confirmed: false,
};

const ZEROPAY_LABEL = '제로페이 정책발행용 상품권 (숙박만 카드 예외)';
const SUPPORT_RULES: Record<string, Partial<SupportRule>> = {
  밀양: { payment: 'zeropay', paymentLabel: ZEROPAY_LABEL, photoCount: 2, settleDays: 10, documents: '참여자 전원 신분증 앞뒷면 (미성년자는 주민등록등본)', confirmed: true },
  고성: { payment: 'zeropay', paymentLabel: ZEROPAY_LABEL, settleDays: 10, confirmed: true },
  하동: { payment: 'zeropay', paymentLabel: ZEROPAY_LABEL, settleDays: 10, confirmed: true },
  강진: { payment: 'chak', paymentLabel: '착(Chak) 모바일 상품권', photoCount: 2, minSpendPersonal: 30000, settleDays: 7, confirmed: true },
  횡성: { payment: 'card', paymentLabel: '대표자 명의 카드 1장', photoCount: 1, settleDays: 7, confirmed: true },
  화천: { payment: 'card', paymentLabel: '대표자 명의 카드 1장', applyLeadDays: 2, minSpendPersonal: 70000, minSpendTeam: 70000, confirmed: true },
  거창: { applyLeadDays: 3, confirmed: true },
};

export function supportRuleFor(region: string): SupportRule {
  return { ...DEFAULT_RULE, ...(SUPPORT_RULES[region] || {}) };
}

export const SUPPORT_PAYMENT_OPTIONS: { value: SupportPayment | 'cash'; label: string }[] = [
  { value: 'zeropay', label: '제로페이 정책발행용' },
  { value: 'chak', label: '착(Chak)' },
  { value: 'card', label: '카드' },
  { value: 'cash', label: '현금·기타' },
];

// 영수증 결제수단이 지역 규칙과 맞는지. 지정(designated) 지역은 판정하지 않는다.
export function paymentMatchesRule(rule: SupportRule, payment?: string): boolean {
  if (!payment || rule.payment === 'designated') return true;
  return payment === rule.payment;
}
