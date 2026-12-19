import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { getSignedInUser } from '@/services/auth';
import {
  currentUserId, deleteMemo, fetchMemos, getCachedMemos, postMemo, toggleLike, updateMemo,
  type MemoSort, type SpotMemo,
} from '@/services/spotMemos';
import { useT } from '@/i18n';
import { formatRecordDate } from '@/utils/dateFormat';

function dateLabel(iso: string): string {
  return formatRecordDate(iso);
}

// 입력칸이 키보드에 가려지지 않게: 웹은 키보드가 올라온 뒤 입력칸을
// 화면 중앙으로 스크롤하고, 네이티브는 KeyboardAvoidingView가 받는다.
function scrollInputIntoView(event: { target?: unknown }) {
  if (Platform.OS !== 'web') return;
  const el = event.target as { scrollIntoView?: (opts: object) => void } | undefined;
  if (!el?.scrollIntoView) return;
  setTimeout(() => el.scrollIntoView?.({ block: 'center', behavior: 'smooth' }), 350);
}

export default function SpotWall({ courseId, spotId, sort = 'latest' }: { courseId: string; spotId: string; sort?: MemoSort }) {
  const t = useT();
  const [memos, setMemos] = useState<SpotMemo[]>(() => getCachedMemos(courseId, spotId, sort));
  const [me, setMe] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [wallError, setWallError] = useState('');
  const [pageWidth, setPageWidth] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const carouselIndexRef = useRef(0);
  const pausedUntilRef = useRef(0);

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

  // 내 메모는 상단에 고정하고, 다른 사람 게시물만 아래에서 회전시킨다.
  const myMemos = useMemo(
    () => (me ? memos.filter((m) => m.userId === me) : []),
    [memos, me]
  );
  const otherMemos = useMemo(
    () => (me ? memos.filter((m) => m.userId !== me) : memos),
    [memos, me]
  );
  // 뱃지 대상: 좋아요가 가장 많은 게시물(베스트)과 가장 최근 게시물(최신).
  const bestId = useMemo(() => {
    let best: SpotMemo | null = null;
    for (const m of otherMemos) {
      if (m.likeCount > 0 && (!best || m.likeCount > best.likeCount)) best = m;
    }
    return best?.id ?? null;
  }, [otherMemos]);
  const latestId = useMemo(() => {
    let latest: SpotMemo | null = null;
    for (const m of otherMemos) {
      if (!latest || m.createdAt > latest.createdAt) latest = m;
    }
    return latest?.id ?? null;
  }, [otherMemos]);

  const goToSlide = useCallback((index: number, animated = true) => {
    carouselIndexRef.current = index;
    setCarouselIndex(index);
    if (pageWidth > 0) {
      carouselRef.current?.scrollTo({ x: index * pageWidth, animated });
    }
  }, [pageWidth]);

  // 스팟·정렬이 바뀌면 캐러셀을 처음으로 되돌린다.
  const resetKey = `${courseId}|${spotId}|${sort}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    setCarouselIndex(0);
    setMemos(getCachedMemos(courseId, spotId, sort));
  }
  useEffect(() => {
    carouselIndexRef.current = 0;
    carouselRef.current?.scrollTo({ x: 0, animated: false });
  }, [resetKey]);

  // 다른 사람 게시물 자동 회전(4초 간격). 손으로 만지면 잠시 멈춘다.
  useEffect(() => {
    if (otherMemos.length < 2 || pageWidth <= 0) return;
    const timer = setInterval(() => {
      if (Date.now() < pausedUntilRef.current) return;
      const next = (carouselIndexRef.current + 1) % otherMemos.length;
      goToSlide(next);
    }, 4000);
    return () => clearInterval(timer);
  }, [otherMemos.length, pageWidth, goToSlide]);

  const pauseCarousel = useCallback(() => {
    pausedUntilRef.current = Date.now() + 8000;
  }, []);

  const requireAuth = async (): Promise<boolean> => {
    if (me) return true;
    const uid = await currentUserId();
    if (!uid) { router.push('/auth' as never); return false; }
    setMe(uid);
    return true;
  };

  const onPost = async (draft: string): Promise<boolean> => {
    if (!draft.trim() || posting) return false;
    if (!(await requireAuth())) return false;
    setPosting(true);
    setWallError('');
    const user = await getSignedInUser();
    const nickname = user?.displayName || user?.username || '길동무';
    const result = await postMemo(courseId, spotId, nickname, draft);
    setPosting(false);
    if (result.ok) {
      const saved = result.value;
      // 재조회(왕복 1회) 없이 내 메모 고정 영역에 바로 붙인다.
      setMemos((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)]);
      return true;
    }
    // 실패하면 입력 내용을 지우지 않고 이유를 보여준다(조용한 실패 방지).
    setWallError(t(result.messageKey));
    return false;
  };

  const onLike = async (memo: SpotMemo) => {
    if (!(await requireAuth())) return;
    setMemos((prev) => prev.map((m) => m.id === memo.id
      ? { ...m, likedByMe: !m.likedByMe, likeCount: m.likeCount + (m.likedByMe ? -1 : 1) }
      : m));
    const result = await toggleLike(memo);
    if (!result.ok) {
      setWallError(t(result.messageKey));
      void load();
    }
  };

  const onSaveEdit = async (memo: SpotMemo) => {
    if (!editDraft.trim() || savingEdit) return;
    setSavingEdit(true);
    setWallError('');
    const result = await updateMemo(memo.id, editDraft);
    setSavingEdit(false);
    if (result.ok) {
      setMemos((prev) => prev.map((m) => m.id === memo.id ? { ...m, body: editDraft.trim() } : m));
      setEditingId(null);
    } else {
      // 수정 칸을 닫지 않고 이유를 보여줘 다시 시도할 수 있게 한다.
      setWallError(t(result.messageKey));
    }
  };

  const onDelete = (memo: SpotMemo) => {
    const doDelete = async () => {
      setWallError('');
      const result = await deleteMemo(memo.id);
      if (result.ok) {
        setMemos((prev) => prev.filter((m) => m.id !== memo.id));
      } else {
        setWallError(t(result.messageKey));
        void load();
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t('이 메모를 삭제할까요?'))) void doDelete();
    } else {
      Alert.alert(t('이 메모를 삭제할까요?'), '', [
        { text: t('취소'), style: 'cancel' },
        { text: t('삭제'), style: 'destructive', onPress: () => void doDelete() },
      ]);
    }
  };

  const renderCard = (memo: SpotMemo, mine: boolean) => (
    <View key={memo.id} style={[styles.card, mine && styles.cardMine, !mine && styles.cardCarousel]}>
      <View style={styles.cardHead}>
        <View style={styles.nameRow}>
          {mine ? <Ionicons name="pin" size={13} color={THEME.primary} /> : null}
          <Text style={styles.name} numberOfLines={1}>
            {mine ? t('내 메모') : memo.nickname}
            <Text style={styles.date}>{`  ${dateLabel(memo.createdAt)}`}</Text>
          </Text>
          {!mine && memo.id === bestId ? (
            <View style={[styles.badge, styles.badgeBest]}>
              <Text style={styles.badgeText}>{t('베스트')}</Text>
            </View>
          ) : null}
          {!mine && memo.id === latestId ? (
            <View style={[styles.badge, styles.badgeLatest]}>
              <Text style={styles.badgeText}>{t('최신')}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.headActions}>
          {mine && editingId !== memo.id ? (
            <>
              <Pressable onPress={() => { setEditingId(memo.id); setEditDraft(memo.body); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('메모 수정')}>
                <Ionicons name="pencil-outline" size={17} color={THEME.inkMuted} />
              </Pressable>
              <Pressable onPress={() => onDelete(memo)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('메모 삭제')}>
                <Ionicons name="trash-outline" size={17} color={THEME.danger} />
              </Pressable>
            </>
          ) : null}
          <Pressable onPress={() => void onLike(memo)} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.like, memo.likedByMe && styles.likeActive]}>
              {memo.likedByMe ? '♥' : '♡'} {memo.likeCount}
            </Text>
          </Pressable>
        </View>
      </View>
      {mine && editingId === memo.id ? (
        <>
          <TextInput
            value={editDraft}
            onChangeText={setEditDraft}
            multiline
            maxLength={500}
            autoFocus
            onFocus={scrollInputIntoView}
            style={[styles.input, styles.editInput]}
            accessibilityLabel={t('메모 수정')}
          />
          <View style={styles.editActions}>
            <Pressable onPress={() => setEditingId(null)} style={styles.editBtn} accessibilityRole="button">
              <Text style={styles.editBtnText}>{t('취소')}</Text>
            </Pressable>
            <Pressable
              onPress={() => void onSaveEdit(memo)}
              disabled={!editDraft.trim() || savingEdit}
              style={[styles.editBtn, styles.editBtnSave, (!editDraft.trim() || savingEdit) && styles.postBtnDim]}
              accessibilityRole="button"
            >
              <Text style={[styles.editBtnText, styles.editBtnSaveText]}>{t('저장')}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable
          onPress={() => { pauseCarousel(); setExpandedId(expandedId === memo.id ? null : memo.id); }}
          accessibilityRole="button"
          accessibilityLabel={t(expandedId === memo.id ? '메모 접기' : '메모 펼치기')}
          accessibilityState={{ expanded: expandedId === memo.id }}
        >
          <Text style={styles.body} numberOfLines={mine || expandedId === memo.id ? undefined : 3}>{memo.body}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View>

      {memos.length === 0 ? (
        <Text style={styles.empty}>{t('아직 메모가 없어요. 첫 메모를 남겨 보세요.')}</Text>
      ) : (
        <>
          {/* 내 메모 고정 */}
          {myMemos.map((memo) => renderCard(memo, true))}

          {/* 다른 사람 게시물 자동 회전 캐러셀 */}
          {otherMemos.length > 0 ? (
            <View
              onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}
            >
              <ScrollView
                ref={carouselRef}
                horizontal
                pagingEnabled
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                onTouchStart={pauseCarousel}
                onScrollBeginDrag={pauseCarousel}
                onMomentumScrollEnd={(e) => {
                  if (pageWidth <= 0) return;
                  const index = Math.min(
                    otherMemos.length - 1,
                    Math.max(0, Math.round(e.nativeEvent.contentOffset.x / pageWidth))
                  );
                  carouselIndexRef.current = index;
                  setCarouselIndex(index);
                }}
              >
                {otherMemos.map((memo) => (
                  <View
                    key={memo.id}
                    style={{ width: pageWidth > 0 ? pageWidth : undefined }}
                  >
                    {renderCard(memo, false)}
                  </View>
                ))}
              </ScrollView>
              {otherMemos.length > 1 ? (
                <View style={styles.dots}>
                  {otherMemos.map((memo, i) => (
                    <Pressable
                      key={memo.id}
                      onPress={() => { pauseCarousel(); goToSlide(i); }}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`${i + 1} / ${otherMemos.length}`}
                    >
                      <View style={[styles.dot, i === carouselIndex && styles.dotActive]} />
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}
        </>
      )}

      {wallError ? (
        <Text style={styles.wallError} accessibilityLiveRegion="polite">{wallError}</Text>
      ) : null}
      <MemoComposer posting={posting} onPost={onPost} />
    </View>
  );
}

function MemoComposer({ posting, onPost }: { posting: boolean; onPost: (draft: string) => Promise<boolean> }) {
  const t = useT();
  const [draft, setDraft] = useState('');
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        onFocus={scrollInputIntoView}
        placeholder={t('이곳에 메모 남기기')}
        placeholderTextColor={THEME.inkLight}
        multiline
        maxLength={500}
        style={styles.input}
        accessibilityLabel={t('현장 담벼락 메모 입력')}
      />
      <Pressable
        onPress={() => { void onPost(draft).then((ok) => { if (ok) setDraft(''); }); }}
        disabled={!draft.trim() || posting}
        style={[styles.postBtn, (!draft.trim() || posting) && styles.postBtnDim]}
        accessibilityRole="button"
      >
        <Ionicons name="create-outline" size={16} color={THEME.onPrimary} />
        <Text style={styles.postText} numberOfLines={1}>{t('담벼락에 남기기')}</Text>
      </Pressable>
    </KeyboardAvoidingView>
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
  empty: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, paddingVertical: SPACE.sm },
  wallError: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.danger, marginTop: SPACE.sm },
  card: {
    backgroundColor: THEME.card, borderRadius: RADIUS.md, padding: SPACE.sm,
    marginBottom: SPACE.xs, borderWidth: 1, borderColor: THEME.border,
  },
  cardMine: { backgroundColor: THEME.primarySoft, borderColor: THEME.primary },
  cardCarousel: { minHeight: 88, marginBottom: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
  badge: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, flexShrink: 0 },
  badgeBest: { backgroundColor: THEME.accent },
  badgeLatest: { backgroundColor: THEME.primary },
  badgeText: { fontSize: 10, fontFamily: FONT.sans, fontWeight: '800', color: '#fff' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: SPACE.xs },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: THEME.border },
  dotActive: { backgroundColor: THEME.primary, width: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACE.sm },
  name: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '800', color: THEME.ink, flexShrink: 1, minWidth: 0 },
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
  headActions: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, flexShrink: 0 },
  editInput: { marginTop: SPACE.xs, minHeight: 48 },
  editActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACE.xs, marginTop: SPACE.xs },
  editBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.md, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  editBtnSave: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  editBtnText: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '800', color: THEME.inkMuted },
  editBtnSaveText: { color: THEME.onPrimary },
});
