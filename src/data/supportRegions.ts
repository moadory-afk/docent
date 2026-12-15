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
  travelEnd?: string;
  note?: string;
};

export const SUPPORT_PROGRAMS: SupportProgram[] = [
  { region: '화천', closeDate: '2026-12-31', travelEnd: '2026-12-31', note: '출발 이틀 전 17시까지 신청' },
  { region: '거창', closeDate: '2026-12-16', travelEnd: '2026-12-20', note: '출발 3일 전까지 신청' },
  { region: '강진', openDate: '2026-11-30', closeDate: '2027-01-02', travelEnd: '2027-01-03', note: '출발 하루 전까지, 선착순' },
  { region: '밀양', closeDate: '2026-12-18', travelEnd: '2026-12-21', note: '출발 하루 전까지, 1,000팀 선착순' },
];

export function supportProgramFor(region: string): SupportProgram | undefined {
  return SUPPORT_PROGRAMS.find((p) => p.region === region);
}
