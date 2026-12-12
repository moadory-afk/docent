import React from 'react';
import { Tabs } from 'expo-router';
import { BottomTabBar, type BottomTabKey } from '@/components/ui';
import { useT } from '@/i18n';

/**
 * 홈(index)은 (tabs) 밖 라우트라 기본 탭바에는 홈 탭이 없다.
 * 홈과 공용 BottomTabBar를 공유해 메뉴 높이·모양이 전환 시 바뀌지 않는다.
 * 답사 코스는 투어 플레이 '코스 모드'로 통합돼 탭에서 빠졌다.
 * 각 화면 제목은 화면 안 PageTitle 하나로만 표시한다(네이티브 헤더 숨김).
 */
function FieldNoteTabBar({ state }: any) {
  const activeRoute: string | undefined = state?.routes?.[state.index]?.name;
  const active: BottomTabKey =
    activeRoute === 'notes' ? 'notes' : 'live';
  return <BottomTabBar active={active} />;
}

export default function TabLayout() {
  const t = useT();
  return (
    <Tabs
      tabBar={(props) => <FieldNoteTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="live" options={{ title: t('투어 플레이') }} />
      {/* /course 딥링크는 투어 플레이 코스 모드로 리다이렉트 (탭에는 없음) */}
      <Tabs.Screen name="course" options={{ title: t('답사 코스') }} />
      <Tabs.Screen name="notes" options={{ title: t('내 산책') }} />
    </Tabs>
  );
}
