import React, { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { applyFontSelection, CURRENT_FONT, FONT, FONT_OPTIONS, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { Card, PageTitle } from '@/components/ui';
import { LANGUAGE_OPTIONS, useLanguage, useT } from '@/i18n';
import { getSignedInUser, signOutAccount, updateAvatarUrl, updateDisplayName, type SignedInUser } from '@/services/auth';
import { useDocent } from '@/context/DocentContext';

// 프로필: 닉네임·계정관리·언어·글꼴, 관리자에게만 관리자 메뉴.
export default function ProfileScreen() {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const { resetAllProgress } = useDocent();
  const [confirmReset, setConfirmReset] = useState(false);
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [checked, setChecked] = useState(false);
  const [nickname, setNickname] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSignedInUser().then((u) => {
      setUser(u);
      setNickname(u?.displayName || '');
      setChecked(true);
    });
  }, []);

  const name = user?.displayName || user?.username || user?.email || '';
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  const saveNickname = async () => {
    if (busy || !nickname.trim()) return;
    setBusy(true);
    const result = await updateDisplayName(nickname);
    setBusy(false);
    if (result.ok) {
      setUser((prev) => (prev ? { ...prev, displayName: nickname.trim() } : prev));
      setMessage(t('닉네임을 저장했어요.'));
    } else {
      setMessage(t(result.messageKey || '닉네임 저장에 실패했어요.'));
    }
  };

  // 원 누르면 사진 업로드·편집(중앙 정사각 크롭). 카카오·구글 프로필 사진은 그대로 표시된다.
  const pickAvatar = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setMessage(t('프로필 사진은 웹에서 올릴 수 있어요.'));
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new window.Image();
        img.onload = async () => {
          const side = Math.min(img.width, img.height);
          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          canvas.getContext('2d')?.drawImage(
            img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256,
          );
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const result = await updateAvatarUrl(dataUrl);
          if (result.ok) {
            setUser((prev) => (prev ? { ...prev, avatarUrl: dataUrl } : prev));
            setMessage(t('프로필 사진을 바꿨어요.'));
          } else {
            setMessage(t(result.messageKey || '프로필 사진 저장에 실패했어요.'));
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handleSignOut = async () => {
    if (busy) return;
    setBusy(true);
    const result = await signOutAccount();
    setBusy(false);
    if (result.ok) router.replace('/welcome');
    else setMessage(t(result.messageKey || '로그아웃에 실패했어요.'));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.profileHead}>
            <Pressable
              onPress={pickAvatar}
              disabled={!user}
              accessibilityRole="button"
              accessibilityLabel={t('프로필 사진 변경')}
              style={({ pressed }) => [styles.avatar, pressed && styles.pressed]}
            >
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{user ? initial : '?'}</Text>
              )}
              {user ? (
                <View style={styles.avatarBadge}>
                  <Ionicons name="camera" size={12} color={THEME.onPrimary} />
                </View>
              ) : null}
            </Pressable>
            <View style={styles.profileHeadText}>
              <Text style={styles.profileName}>{user ? name : t('게스트')}</Text>
              <Text style={styles.helper}>
                {user
                  ? user.username || user.email
                  : checked
                    ? t('로그인하면 스탬프와 내 코스를 안전하게 보관할 수 있어요.')
                    : t('로그인 정보를 확인하고 있어요.')}
              </Text>
            </View>
          </View>

          {user ? (
            <>
              <Text style={styles.label}>{t('닉네임')}</Text>
              <View style={styles.nicknameRow}>
                <TextInput
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder={t('닉네임을 입력하세요')}
                  placeholderTextColor={THEME.inkMuted}
                  style={styles.input}
                  maxLength={20}
                />
                <Pressable onPress={saveNickname} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}>
                  <Text style={styles.saveBtnText}>{t('저장')}</Text>
                </Pressable>
              </View>
              {message ? <Text style={styles.helper}>{message}</Text> : null}
              <Pressable onPress={handleSignOut} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="log-out-outline" size={20} color={THEME.danger} />
                <Text style={[styles.rowTitle, { color: THEME.danger }]}>{t('로그아웃')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable onPress={() => router.push('/auth?mode=login')} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="person-outline" size={20} color={THEME.primary} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t('로그인')}</Text>
                  <Text style={styles.helper}>{t('이미 계정이 있어요')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
              </Pressable>
              <Pressable onPress={() => router.push('/auth?mode=signup')} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="person-add-outline" size={20} color={THEME.primary} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t('회원가입')}</Text>
                  <Text style={styles.helper}>{t('스탬프와 내 코스를 안전하게 보관해요')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
              </Pressable>
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeading}>{t('기록 관리')}</Text>
          <Text style={styles.helper}>{t('이 기기에 저장된 스탬프, 체크, 답사 메모를 관리합니다.')}</Text>
          <Pressable
            onPress={() => {
              if (!confirmReset) { setConfirmReset(true); return; }
              resetAllProgress();
              setConfirmReset(false);
              setMessage(t('기록을 초기화했어요.'));
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={20} color={THEME.danger} />
            <Text style={[styles.rowTitle, { color: THEME.danger }]}>
              {confirmReset ? t('정말 초기화할까요? 한 번 더 누르세요') : t('스탬프 · 체크 · 메모 초기화')}
            </Text>
          </Pressable>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeading}>{t('언어')}</Text>
          <Text style={styles.helper}>{t('앱 화면 문구의 언어를 바꿉니다. 해설 음성은 코스 데이터 언어를 따릅니다.')}</Text>
          <View style={styles.chipRow}>
            {LANGUAGE_OPTIONS.map((option) => {
              const selected = option.code === language;
              return (
                <Pressable
                  key={option.code}
                  onPress={() => setLanguage(option.code)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.cardHeading, styles.fontHeading]}>{t('글꼴')}</Text>
          <View style={styles.chipRow}>
            {FONT_OPTIONS.map((option) => {
              const selected = option.id === CURRENT_FONT.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => applyFontSelection(option.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{t(option.label)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {user?.isAdmin ? (
          <Card style={styles.card}>
            <Text style={styles.cardHeading}>{t('관리자')}</Text>
            <Text style={styles.helper}>{t('TTS 스튜디오는 관리자용입니다. 스튜디오는 비밀번호로 보호돼요.')}</Text>
            <Pressable
              onPress={() => {
                const studioUrl = 'https://docent1.vercel.app/studio/';
                if (Platform.OS === 'web' && typeof window !== 'undefined') {
                  window.open(studioUrl, '_blank', 'noopener,noreferrer');
                } else {
                  void Linking.openURL(studioUrl);
                }
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Ionicons name="mic-outline" size={20} color={THEME.primary} />
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{t('코스 빌더 · TTS 스튜디오')}</Text>
                <Text style={styles.helper}>{t('어느 PC에서든 docent1.vercel.app/studio 로 접속할 수 있어요.')}</Text>
              </View>
              <Ionicons name="open-outline" size={18} color={THEME.inkMuted} />
            </Pressable>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: THEME.bg },
  content: { padding: SPACE.lg, paddingBottom: SPACE.xl, gap: SPACE.md, maxWidth: 640, width: '100%', alignSelf: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  backBtn: { padding: 4 },
  card: { gap: SPACE.sm },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  avatar: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: THEME.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: THEME.onPrimary, fontSize: 24, fontWeight: '800', fontFamily: FONT.sans },
  avatarImage: { width: 56, height: 56, borderRadius: 28 },
  avatarBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10,
    backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: THEME.card,
  },
  profileHeadText: { flex: 1, gap: 2 },
  profileName: { ...TYPE.heading, fontFamily: FONT.sans, color: THEME.ink },
  cardHeading: { ...TYPE.heading, fontFamily: FONT.sans, color: THEME.ink },
  fontHeading: { marginTop: SPACE.md },
  helper: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  label: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink, marginTop: SPACE.sm },
  nicknameRow: { flexDirection: 'row', gap: SPACE.sm },
  input: {
    flex: 1, borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 10, fontSize: 15,
    fontFamily: FONT.sans, color: THEME.ink, backgroundColor: THEME.card,
  },
  saveBtn: {
    backgroundColor: THEME.primary, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.lg, alignItems: 'center', justifyContent: 'center',
  },
  saveBtnText: { color: THEME.onPrimary, fontWeight: '700', fontFamily: FONT.sans },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingVertical: SPACE.sm },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.pill,
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: THEME.card,
  },
  chipSelected: { borderColor: THEME.primary, backgroundColor: THEME.primarySoft },
  chipText: { fontSize: 14, fontFamily: FONT.sans, color: THEME.inkMuted },
  chipTextSelected: { color: THEME.primary, fontWeight: '700' },
  pressed: { opacity: 0.75 },
});
