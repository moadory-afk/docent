import React, { useEffect, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { applyFontSelection, CURRENT_FONT, FONT, FONT_OPTIONS, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { Card, PageTitle } from '@/components/ui';
import { LANGUAGE_OPTIONS, useLanguage, useT } from '@/i18n';
import { deleteOwnAccount, getSignedInUser, signOutAccount, updateAvatarUrl, updateDisplayName, type SignedInUser } from '@/services/auth';
import { useDocent } from '@/context/DocentContext';
import { ensureWebPushSubscription, getWebPushStatus, removeWebPushSubscription, type WebPushStatus } from '@/services/webPush';

// 프로필: 닉네임·계정관리·언어·글꼴, 관리자에게만 관리자 메뉴.
export default function ProfileScreen() {
  const t = useT();
  const { language, setLanguage } = useLanguage();
  const { resetAllProgress, hapticsEnabled, setHapticsEnabled } = useDocent();
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [user, setUser] = useState<SignedInUser | null>(null);
  const [checked, setChecked] = useState(false);
  const [nickname, setNickname] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingNickname, setEditingNickname] = useState(false);
  const [pushStatus, setPushStatus] = useState<WebPushStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState('');

  useEffect(() => {
    getSignedInUser().then((u) => {
      setUser(u);
      setNickname(u?.displayName || '');
      setChecked(true);
    });
    void getWebPushStatus().then(setPushStatus);
  }, []);

  // 알림 켜기/끄기: 켜면 권한 요청+구독, 끄면 이 기기 구독 해지.
  // 예약 자체는 남아 있어 꺼도 앱을 열면 배너·기기 알림은 뜬다.
  const togglePush = async (on: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    if (on) {
      const status = await ensureWebPushSubscription();
      setPushStatus(status);
      setPushMessage(t(
        status === 'subscribed'
          ? '알림을 켰어요. 새 코스·공지 소식도 앱을 열지 않아도 알려드려요.'
          : status === 'denied'
            ? '알림 권한이 꺼져 있어요. 기기 설정에서 알림을 허용해 주세요.'
            : status === 'unsupported'
              ? '이 기기는 푸시 알림을 지원하지 않아요. 아이폰은 홈 화면에 추가한 앱에서 켤 수 있어요.'
              : status === 'no-user'
                ? '로그인하면 알림을 켤 수 있어요.'
                : '알림을 켜지 못했어요. 잠시 뒤 다시 시도해 주세요.',
      ));
    } else {
      await removeWebPushSubscription();
      setPushStatus(await getWebPushStatus());
      setPushMessage(t('알림을 껐어요. 공지 푸시도 오지 않고, 앱을 열 때만 보여요.'));
    }
    setPushBusy(false);
  };

  const name = user?.displayName || user?.username || user?.email || '';
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  const saveNickname = async () => {
    if (busy || !nickname.trim()) return;
    setBusy(true);
    const result = await updateDisplayName(nickname);
    setBusy(false);
    if (result.ok) {
      setUser((prev) => (prev ? { ...prev, displayName: nickname.trim() } : prev));
      setEditingNickname(false);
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
            // 소셜 기본 사진이 목록 끝에서 잘려 나가지 않게 로컬에서는 자르지 않는다(서버 이력은 8장 제한).
            setUser((prev) => (prev ? { ...prev, avatarUrl: dataUrl, avatarHistory: [dataUrl, ...prev.avatarHistory.filter((v) => v !== dataUrl)] } : prev));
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

  // 예전에 등록한 사진(소셜 사진 포함)을 골라 다시 프로필 사진으로 쓴다.
  const selectAvatar = async (url: string) => {
    if (busy || !user || url === user.avatarUrl) return;
    setBusy(true);
    const result = await updateAvatarUrl(url);
    setBusy(false);
    if (result.ok) {
      setUser((prev) => (prev
        ? { ...prev, avatarUrl: url, avatarHistory: [url, ...prev.avatarHistory.filter((v) => v !== url)] }
        : prev));
      setMessage(t('프로필 사진을 바꿨어요.'));
    } else {
      setMessage(t(result.messageKey || '프로필 사진 저장에 실패했어요.'));
    }
  };

  // 초대하기: 앱 링크를 공유 시트로 보내고, 웹에서 공유가 안 되면 링크를 복사한다.
  const invite = async () => {
    const url = 'https://docent1.vercel.app/invite?v=2'; // 근정전 사진 카드 미리보기(OG)가 붙는 초대 링크
    const text = t('우리 같이 걸을래요? 길동무가 들려주는 여행 이야기, 반값여행 지원금 정보까지 챙겨주는 나길동이에요.');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: t('나길동 초대'), text, url });
      } else if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setMessage(t('초대 링크를 복사했어요.'));
      } else {
        await Share.share({ title: t('나길동 초대'), message: `${text}\n${url}`, url });
      }
    } catch {
      // 공유 취소는 조용히 넘긴다.
    }
  };

  // 계정 삭제: 서버 RPC(마이그레이션 20261219)가 적용돼야 실제로 지워진다.
  // 적용 전이면 준비 중 안내만 뜨고 계정은 그대로다.
  const handleDeleteAccount = async () => {
    if (busy) return;
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setBusy(true);
    const result = await deleteOwnAccount();
    setBusy(false);
    setConfirmDelete(false);
    if (result.ok) router.replace('/welcome');
    else setMessage(t(result.messageKey || '계정 삭제에 실패했어요. 잠시 뒤 다시 시도해 주세요.'));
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
              {user && editingNickname ? (
                <View style={styles.nicknameRow}>
                  <TextInput
                    value={nickname}
                    onChangeText={setNickname}
                    placeholder={t('닉네임을 입력하세요')}
                    placeholderTextColor={THEME.inkMuted}
                    style={styles.input}
                    maxLength={20}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={() => void saveNickname()}
                  />
                  <Pressable onPress={() => void saveNickname()} disabled={busy} accessibilityRole="button" accessibilityLabel={t('닉네임 저장')} style={({ pressed }) => [styles.saveBtn, pressed && styles.pressed]}>
                    <Text style={styles.saveBtnText}>{t('저장')}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.nameRow}>
                  <Text style={styles.profileName} numberOfLines={1}>{user ? name : t('게스트')}</Text>
                  {user ? (
                    <Pressable
                      onPress={() => { setNickname(user.displayName || ''); setEditingNickname(true); }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={t('닉네임 수정')}
                      style={({ pressed }) => [styles.penBtn, pressed && styles.pressed]}
                    >
                      <Ionicons name="pencil" size={16} color={THEME.accent} />
                    </Pressable>
                  ) : null}
                </View>
              )}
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
              <Text style={styles.label}>{t('프로필 사진')}</Text>
              <View style={styles.avatarHistoryRow}>
                {user.avatarHistory.map((url, index) => {
                  const selected = url === user.avatarUrl;
                  return (
                    <Pressable
                      key={`${index}-${url.length}-${url.slice(-24)}`}
                      onPress={() => void selectAvatar(url)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={t(selected ? '현재 프로필 사진' : '예전 프로필 사진으로 바꾸기')}
                      style={({ pressed }) => [styles.avatarThumbWrap, selected && styles.avatarThumbSelected, pressed && styles.pressed]}
                    >
                      <Image source={{ uri: url }} style={styles.avatarThumb} />
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={pickAvatar}
                  accessibilityRole="button"
                  accessibilityLabel={t('새 프로필 사진 올리기')}
                  style={({ pressed }) => [styles.avatarThumbWrap, styles.avatarAdd, pressed && styles.pressed]}
                >
                  <Ionicons name="camera-outline" size={20} color={THEME.primary} />
                </Pressable>
              </View>
              <Text style={styles.helper}>{t('예전에 등록한 사진과 가입 때 가져온 기본 사진을 눌러 다시 쓸 수 있어요.')}</Text>
              <Pressable onPress={() => void invite()} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="person-add-outline" size={20} color={THEME.accent} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t('초대하기')}</Text>
                  <Text style={styles.helper}>{t('친구에게 나길동 링크를 보내요')}</Text>
                </View>
                <Ionicons name="share-outline" size={18} color={THEME.inkMuted} />
              </Pressable>
              {message ? <Text style={styles.helper}>{message}</Text> : null}
              <Pressable onPress={handleSignOut} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="log-out-outline" size={20} color={THEME.danger} />
                <Text style={[styles.rowTitle, { color: THEME.danger }]}>{t('로그아웃')}</Text>
              </Pressable>
              <Pressable onPress={() => void handleDeleteAccount()} disabled={busy} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="person-remove-outline" size={20} color={THEME.danger} />
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: THEME.danger }]}>
                    {confirmDelete ? t('정말 삭제할까요? 한 번 더 누르세요') : t('계정 삭제')}
                  </Text>
                  <Text style={styles.helper}>
                    {t('계정과 스탬프·담긴 코스·담벼락 메모가 모두 지워지고 되돌릴 수 없어요.')}
                  </Text>
                </View>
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
              <Pressable onPress={() => void invite()} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Ionicons name="person-add-outline" size={20} color={THEME.accent} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{t('초대하기')}</Text>
                  <Text style={styles.helper}>{t('친구에게 나길동 링크를 보내요')}</Text>
                </View>
                <Ionicons name="share-outline" size={18} color={THEME.inkMuted} />
              </Pressable>
              {message ? <Text style={styles.helper}>{message}</Text> : null}
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <Text style={styles.cardHeading}>{t('기록 관리')}</Text>
          <Text style={styles.helper}>{t('이 기기에 저장된 스탬프, 체크, 답사 메모를 관리합니다.')}</Text>
          <Pressable
            onPress={() => {
              if (!confirmReset) { setConfirmReset(true); return; }
              setConfirmReset(false);
              void resetAllProgress().then((ok) => {
                setMessage(
                  ok
                    ? t('기록을 초기화했어요.')
                    : t('이 기기 기록은 지웠지만 서버 기록 삭제에 실패했어요. 다시 로그인하면 돌아올 수 있어요.'),
                );
              });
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
          <Text style={[styles.cardHeading, styles.fontHeading]}>{t('진동')}</Text>
          <Text style={styles.helper}>{t('스팟 도착·스탬프·담기·방향 안내 때 진동으로 알려요. 기기가 지원하지 않으면 화면 안내만 나와요.')}</Text>
          <View style={styles.chipRow}>
            {[
              { value: true, label: t('진동 켜기') },
              { value: false, label: t('진동 끄기') },
            ].map((option) => {
              const selected = option.value === hapticsEnabled;
              return (
                <Pressable
                  key={String(option.value)}
                  onPress={() => setHapticsEnabled(option.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.cardHeading, styles.fontHeading]}>{t('알림')}</Text>
          <Text style={styles.helper}>{t('반값여행 신청·정산 알림과 새 코스·공지 소식을 앱이 꺼져 있어도 푸시로 받아요. 끄면 공지 푸시도 오지 않아요.')}</Text>
          <View style={styles.chipRow}>
            {[
              { value: true, label: t('알림 켜기') },
              { value: false, label: t('알림 끄기') },
            ].map((option) => {
              const selected = pushStatus !== null && option.value === (pushStatus === 'subscribed');
              return (
                <Pressable
                  key={String(option.value)}
                  onPress={() => void togglePush(option.value)}
                  disabled={pushBusy}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, disabled: pushBusy }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
          {pushMessage ? <Text style={styles.helper}>{pushMessage}</Text> : null}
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
    borderWidth: 3, borderColor: THEME.accent,
  },
  avatarText: { color: THEME.onPrimary, fontSize: 24, fontWeight: '800', fontFamily: FONT.sans },
  avatarImage: { width: 50, height: 50, borderRadius: 25 },
  avatarBadge: {
    position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10,
    backgroundColor: THEME.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: THEME.card,
  },
  profileHeadText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  penBtn: { padding: 4 },
  avatarHistoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
  avatarThumbWrap: {
    width: 48, height: 48, borderRadius: 24, overflow: 'hidden',
    borderWidth: 2, borderColor: THEME.border,
    alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.cardWarm,
  },
  avatarThumbSelected: { borderColor: THEME.accent, borderWidth: 3 },
  avatarThumb: { width: 48, height: 48 },
  avatarAdd: { borderStyle: 'dashed', borderColor: THEME.primary },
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
