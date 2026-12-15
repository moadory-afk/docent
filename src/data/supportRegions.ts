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
