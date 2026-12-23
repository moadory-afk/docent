import type { Translate } from '@/i18n';
import type { CourseInfo } from '@/types/heritage';

/**
 * 코스 소요시간 표시.
 * - walkingMinutes: 순수 도보 구간 합계
 * - totalMinutes: 걷기+차량 이동+해설+체류를 합친 전체
 * 새 컬럼이 없는 옛 캐시·미마이그레이션 DB에서는 기존 totalWalkMinutes만
 * 있어 전체 시간으로만 표시한다(걷기를 지어내지 않는다).
 */
export function courseDurationLabel(
  course: Pick<CourseInfo, 'walkingMinutes' | 'totalMinutes' | 'totalWalkMinutes'>,
  t: Translate
): string {
  const total = course.totalMinutes ?? course.totalWalkMinutes;
  if (!total || total <= 0) return '';
  const walking = course.walkingMinutes;
  if (walking && walking > 0 && walking < total) {
    return t('걷기 약 {walking}분 · 전체 약 {total}분', { walking, total });
  }
  return t('약 {minutes}분', { minutes: total });
}
