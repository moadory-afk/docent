import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT, THEME, TYPE } from '@/constants/theme';

type TabKey = 'home' | 'live' | 'course' | 'notes';

const TAB_ITEMS: {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconFocused: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'home', label: '홈', icon: 'home-outline', iconFocused: 'home' },
  { key: 'live', label: '투어 플레이', icon: 'compass-outline', iconFocused: 'compass' },
  { key: 'course', label: '답사 코스', icon: 'map-outline', iconFocused: 'map' },
  { key: 'notes', label: '내 산책', icon: 'journal-outline', iconFocused: 'journal' },
];

/**
 * 홈(index)은 (tabs) 밖 라우트라 기본 탭바에는 홈 탭이 없다.
 * 홈 수제 탭바와 동일한 4개 구성으로 맞추기 위해 커스텀 탭바를 쓴다.
 */
function FieldNoteTabBar({ state }: any) {
  const insets = useSafeAreaInsets();
  const activeRoute: string | undefined = state?.routes?.[state.index]?.name;

  const onPress = (key: TabKey) => {
    // navigation.navigate(key)는 expo-router 탭 라우트명과 어긋나 무반응이라 경로로 이동한다.
    if (key === 'home') {
      router.navigate('/');
      return;
    }
    if (key !== activeRoute) {
      router.navigate(`/${key}`);
    }
  };

  return (
    <View
      style={[
        styles.tabBar,
        { height: 64 + insets.bottom, paddingBottom: Math.max(insets.bottom, 10) },
      ]}
    >
      {TAB_ITEMS.map((item) => {
        const focused = item.key === activeRoute;
        return (
          <Pressable
            key={item.key}
            onPress={() => onPress(item.key)}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: focused }}
            style={({ pressed }) => [styles.tabItem, pressed && styles.pressed]}
          >
            <Ionicons
              name={focused ? item.iconFocused : item.icon}
              size={23}
              color={focused ? THEME.primary : THEME.inkLight}
            />
            <Text
              numberOfLines={1}
              style={[styles.tabLabel, focused && styles.tabLabelActive]}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      tabBar={(props) => <FieldNoteTabBar {...props} />}
      screenOptions={{
        headerStyle: {
          backgroundColor: THEME.bg,
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          color: THEME.ink,
          fontWeight: '800',
          fontSize: 18,
        },
        headerLeft: () => (
          <Pressable
            onPress={() => router.navigate('/')}
            style={{ paddingLeft: 14, paddingRight: 6, paddingVertical: 6 }}
            accessibilityLabel="메인 홈으로"
          >
            <Ionicons name="home-outline" size={21} color={THEME.primary} />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="live"
        options={{ title: '투어 플레이', headerShown: false }}
      />
      <Tabs.Screen name="course" options={{ title: '답사 코스' }} />
      <Tabs.Screen name="notes" options={{ title: '내 산책' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: THEME.card,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingTop: 8,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    ...TYPE.caption,
    lineHeight: 15,
    fontFamily: FONT.sans,
    color: THEME.inkLight,
  },
  tabLabelActive: { fontWeight: '600', color: THEME.primary },
});
