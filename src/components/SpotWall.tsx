import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { getSignedInUser } from '@/services/auth';
import {
  currentUserId, fetchMemos, postMemo, toggleLike,
  type MemoSort, type SpotMemo,
} from '@/services/spotMemos';
import { useT } from '@/i18n';

function dateLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  if (sameDay) return '오늘';
  return `${d.getMonth() + 1}.${d.getDate()}`;
}

export default function SpotWall({ courseId, spotId }: { courseId: string; spotId: string }) {
  const t = useT();
  const [sort, setSort] = useState<MemoSort>('latest');
  const [memos, setMemos] = useState<SpotMemo[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    const [list, uid] = await Promise.all([
      fetchMemos(courseId, spotId, sort),
      currentUserId(),
    ]);
    setMe(uid);
    // 내 메모 맨 위
    setMemos(uid ? [...list.filter((m) => m.userId === uid), ...list.filter((m) => m.userId !== uid)] : list);
  }, [courseId, spotId, sort]);

  useEffect(() => { void load(); }, [load]);

  const requireAuth = async (): Promise<boolean> => {
    const uid = await currentUserId();
    if (!uid) { router.push('/auth' as never); return false; }
    setMe(uid);
    return true;
  };

  const onPost = async () => {
    if (!draft.trim() || posting) return;
    if (!(await requireAuth())) return;
    setPosting(true);
    const user = await getSignedInUser();
    const nickname = user?.displayName || user?.username || '길동무';
    const saved = await postMemo(courseId, spotId, nickname, draft);
    setPosting(false);
    if (saved) { setDraft(''); void load(); }
  };

  const onLike = async (memo: SpotMemo) => {
    if (!(await requireAuth())) return;
    setMemos((prev) => prev.map((m) => m.id === memo.id
      ? { ...m, likedByMe: !m.likedByMe, likeCount: m.likeCount + (m.likedByMe ? -1 : 1) }
      : m));
    const ok = await toggleLike(memo);
    if (!ok) void load();
  };

  return (
    <View>
      <View style={styles.sortRow}>
        {(['latest', 'best'] as MemoSort[]).map((key) => (
          <Pressable
            key={key}
            onPress={() => setSort(key)}
            style={[styles.sortBtn, sort === key && styles.sortBtnActive]}
            accessibilityRole="button"
          >
            <Text style={[styles.sortText, sort === key && styles.sortTextActive]}>
              {t(key === 'latest' ? '최신' : '베스트')}
            </Text>
          </Pressable>
        ))}
        <Text style={styles.count}>{t('{n}개', { n: memos.length })}</Text>
      </View>

      <ScrollView style={styles.list} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {memos.length === 0 ? (
          <Text style={styles.empty}>{t('아직 메모가 없어요. 첫 메모를 남겨 보세요.')}</Text>
        ) : memos.map((memo) => {
          const mine = me && memo.userId === me;
          return (
            <View key={memo.id} style={[styles.card, mine && styles.cardMine]}>
              <View style={styles.cardHead}>
                <Text style={styles.name} numberOfLines={1}>
                  {mine ? t('내 메모') : memo.nickname}
                  <Text style={styles.date}>{`  ${dateLabel(memo.createdAt)}`}</Text>
                </Text>
                <Pressable onPress={() => void onLike(memo)} hitSlop={8} accessibilityRole="button">
                  <Text style={[styles.like, memo.likedByMe && styles.likeActive]}>
                    {memo.likedByMe ? '♥' : '♡'} {memo.likeCount}
                  </Text>
                </Pressable>
              </View>
              <Text style={styles.body}>{memo.body}</Text>
            </View>
          );
        })}
      </ScrollView>

      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder={t('이곳에 메모 남기기')}
        placeholderTextColor={THEME.inkLight}
        multiline
        maxLength={500}
        style={styles.input}
        accessibilityLabel={t('현장 담벼락 메모 입력')}
      />
      <Pressable
        onPress={() => void onPost()}
        disabled={!draft.trim() || posting}
        style={[styles.postBtn, (!draft.trim() || posting) && styles.postBtnDim]}
        accessibilityRole="button"
      >
        <Ionicons name="create-outline" size={16} color={THEME.onPrimary} />
        <Text style={styles.postText}>{t('담벼락에 남기기')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, marginBottom: SPACE.sm },
  sortBtn: {
    paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14,
    borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card,
  },
  sortBtnActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  sortText: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, fontWeight: '700' },
  sortTextActive: { color: THEME.onPrimary },
  count: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkLight, marginLeft: 'auto' },
  list: { maxHeight: 240 },
  empty: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, paddingVertical: SPACE.sm },
  card: {
    backgroundColor: THEME.card, borderRadius: RADIUS.md, padding: SPACE.sm,
    marginBottom: SPACE.xs, borderWidth: 1, borderColor: THEME.border,
  },
  cardMine: { backgroundColor: THEME.primarySoft, borderColor: THEME.primary },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.sm },
  name: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '800', color: THEME.ink, flex: 1 },
  date: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '400', color: THEME.inkLight },
  like: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '700', color: THEME.inkLight },
  likeActive: { color: THEME.danger },
  body: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink, marginTop: 2 },
  input: {
    ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink,
    backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border,
    borderRadius: RADIUS.md, padding: SPACE.sm, minHeight: 56, marginTop: SPACE.sm,
    textAlignVertical: 'top',
  },
  postBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    alignSelf: 'flex-end', backgroundColor: THEME.primary, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 12, marginTop: SPACE.sm,
  },
  postBtnDim: { opacity: 0.45 },
  postText: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '800', color: THEME.onPrimary },
});
