import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, THEME } from '@/constants/theme';
import { getSignedInUser } from '@/services/auth';
import { useT } from '@/i18n';

// 홈 우측 상단과 같은 프로필 원 버튼 (아바타/이니셜, 누르면 /profile)
export default function ProfileButton() {
  const t = useT();
  const [initial, setInitial] = useState('');
  const [avatar, setAvatar] = useState('');
  useEffect(() => {
    getSignedInUser().then((u) => {
      const name = u?.displayName || u?.username || u?.email || '';
      setInitial(name.trim().charAt(0).toUpperCase());
      setAvatar(u?.avatarUrl || '');
    }).catch(() => {});
  }, []);
  return (
    <Pressable
      onPress={() => router.push('/profile')}
      accessibilityRole="button"
      accessibilityLabel={t('프로필')}
      hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
      style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
    >
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.avatar} />
      ) : initial ? (
        <Text style={styles.initial}>{initial}</Text>
      ) : (
        <Ionicons name="person-outline" size={20} color={THEME.onPrimary} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: THEME.primary,
    alignItems: 'center', justifyContent: 'center',
    // 프로필 원 테두리는 앱 붉은색(테라코타 낙관색) 계통으로 그린다.
    borderWidth: 2.5, borderColor: THEME.accent, overflow: 'hidden',
  },
  pressed: { opacity: 0.8 },
  initial: { color: THEME.onPrimary, fontSize: 18, fontWeight: '800', fontFamily: FONT.sans },
  avatar: { width: 37, height: 37, borderRadius: 18.5 },
});
