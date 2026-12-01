import React from 'react';
import { Pressable } from 'react-native';
import { router, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: THEME.primary,
        tabBarInactiveTintColor: THEME.inkLight,
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: THEME.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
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
        name="explore"
        options={{
          title: '코스 선택',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'trail-sign' : 'trail-sign-outline'}
              size={22}
              color={focused ? THEME.primary : THEME.inkLight}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="live"
        options={{
          title: '현장 도슨트',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              size={23}
              color={focused ? THEME.primary : THEME.inkLight}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="course"
        options={{
          title: '답사 코스',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'map' : 'map-outline'}
              size={22}
              color={focused ? THEME.primary : THEME.inkLight}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notes"
        options={{
          title: '기록 · 설정',
          tabBarIcon: ({ focused }) => (
            <Ionicons
              name={focused ? 'journal' : 'journal-outline'}
              size={22}
              color={focused ? THEME.primary : THEME.inkLight}
            />
          ),
        }}
      />
    </Tabs>
  );
}
