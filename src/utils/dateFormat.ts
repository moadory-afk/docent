// 메모·기록 날짜 표기 — 언어 설정과 무관하게 연월일 '26/12/15' 형식으로 통일한다.
// 신청 기간처럼 기존 형식을 유지하는 곳에는 쓰지 않는다.
export function formatRecordDate(value?: string | null): string {
  if (!value) return '—';
  // 'YYYY-MM-DD' 저장값은 시간대 변환 없이 그대로 연월일을 뽑는다.
  const plain = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (plain && !value.includes('T')) {
    return `${plain[1].slice(2)}/${plain[2]}/${plain[3]}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const yy = String(date.getFullYear()).slice(2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}/${mm}/${dd}`;
}
