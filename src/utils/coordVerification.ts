import { HeritagePoint } from '@/types/heritage';

/**
 * 코스 단위 "좌표 검증 완료" 판정.
 *
 * 모든 스팟에 coordStatus='verified'와 검증일이 기록돼 있을 때만 true다.
 * 대표점 정의(representative)·미확정(unverified)·미기록(undefined)이
 * 하나라도 섞이면 표시하지 않는다. 데이터 근거 없이 배지를 붙이지 않기
 * 위한 보수적 기준이다.
 */
export function isCourseCoordVerified(stops: HeritagePoint[]): boolean {
  return (
    stops.length > 0 &&
    stops.every(
      (stop) =>
        stop.coordStatus === 'verified' &&
        typeof stop.coordVerifiedAt === 'string' &&
        stop.coordVerifiedAt.length > 0
    )
  );
}
