import { Redirect, useLocalSearchParams } from 'expo-router';

// 코스소개 화면은 제거됐다. 옛 공유·푸시 링크(/course-start?courseId=…)가
// 깨지지 않게 투어 포켓 모드로 바로 넘긴다. 간단한 사용 방법 안내는
// 함께 제거했고, 사용법은 나중에 따로 정한다.
export default function CourseStartRedirect() {
  const { courseId } = useLocalSearchParams<{ courseId?: string }>();
  return (
    <Redirect
      href={{
        pathname: '/live',
        params: { mode: 'pocket', ...(courseId ? { courseId } : {}) },
      }}
    />
  );
}
