import { getSupabase } from '@/services/supabaseClient';

export type SpotMemo = {
  id: string;
  courseId: string;
  spotId: string;
  userId: string;
  nickname: string;
  body: string;
  likeCount: number;
  likedByMe: boolean;
  createdAt: string;
};

export type MemoSort = 'latest' | 'best';

// 저장·수정·삭제 실패를 화면에 알리기 위한 결과. messageKey는 한국어 원문 키.
export type MemoResult<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; messageKey: string };

function memoErrorKey(error: { code?: string; message?: string } | null): string {
  const m = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase();
  if (m.includes('42501') || m.includes('permission denied') || m.includes('row-level security')) {
    return '메모 저장 권한이 없어요. 다시 로그인한 뒤 시도해 주세요.';
  }
  if (m.includes('fetch') || m.includes('network') || m.includes('failed to fetch')) {
    return '네트워크 연결을 확인해 주세요. 메모는 아직 저장되지 않았어요.';
  }
  return '메모 저장에 실패했어요. 잠시 뒤 다시 시도해 주세요.';
}

export async function currentUserId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

// 스팟별 메모리 캐시: 담벼락을 다시 열 때 네트워크(왕복 약 1초)를 기다리지
// 않고 직전 목록을 먼저 보여준 뒤 최신으로 교체한다.
const memoCache = new Map<string, SpotMemo[]>();
export function getCachedMemos(courseId: string, spotId: string, sort: MemoSort): SpotMemo[] {
  return memoCache.get(`${courseId}|${spotId}|${sort}`) ?? [];
}

export async function fetchMemos(
  courseId: string,
  spotId: string,
  sort: MemoSort
): Promise<SpotMemo[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const me = await currentUserId();
  // 좋아요 여부를 임베드로 함께 받아 왕복을 2회 -> 1회로 줄인다.
  // 내 좋아요만 필요하므로 임베드 행을 내 user_id로 거른다.
  let query = supabase
    .from('spot_memos')
    .select(
      'id,course_id,spot_id,user_id,nickname,body,like_count,created_at,spot_memo_likes(user_id)'
    )
    .eq('course_id', courseId)
    .eq('spot_id', spotId)
    .limit(50);
  if (me) query = query.eq('spot_memo_likes.user_id', me);
  query =
    sort === 'best'
      ? query.order('like_count', { ascending: false }).order('created_at', { ascending: false })
      : query.order('created_at', { ascending: false });
  const { data, error } = await query;
  if (error || !data) return getCachedMemos(courseId, spotId, sort);
  const list = data.map((r) => {
    const row = r as typeof r & { spot_memo_likes?: { user_id: string }[] };
    return {
      id: r.id,
      courseId: r.course_id,
      spotId: r.spot_id,
      userId: r.user_id,
      nickname: r.nickname || '길동무',
      body: r.body,
      likeCount: r.like_count ?? 0,
      likedByMe: Boolean(me && row.spot_memo_likes?.length),
      createdAt: r.created_at,
    };
  });
  memoCache.set(`${courseId}|${spotId}|${sort}`, list);
  return list;
}

export async function postMemo(
  courseId: string,
  spotId: string,
  nickname: string,
  body: string
): Promise<MemoResult<SpotMemo>> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  if (!me) return { ok: false, messageKey: '로그인이 필요해요.' };
  if (!body.trim()) return { ok: false, messageKey: '메모 내용을 입력해 주세요.' };
  const { data, error } = await supabase
    .from('spot_memos')
    .insert({ course_id: courseId, spot_id: spotId, user_id: me, nickname, body: body.trim() })
    .select('id,course_id,spot_id,user_id,nickname,body,like_count,created_at')
    .single();
  if (error || !data) return { ok: false, messageKey: memoErrorKey(error) };
  return {
    ok: true,
    value: {
      id: data.id, courseId: data.course_id, spotId: data.spot_id, userId: data.user_id,
      nickname: data.nickname || '길동무', body: data.body, likeCount: 0,
      likedByMe: false, createdAt: data.created_at,
    },
  };
}

export async function updateMemo(memoId: string, body: string): Promise<MemoResult> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  if (!me) return { ok: false, messageKey: '로그인이 필요해요.' };
  if (!body.trim()) return { ok: false, messageKey: '메모 내용을 입력해 주세요.' };
  // RLS에 막히면 오류 없이 0행이 되므로, 실제 반영 행을 확인한다.
  const { data, error } = await supabase
    .from('spot_memos').update({ body: body.trim() }).eq('id', memoId).eq('user_id', me)
    .select('id');
  if (error) return { ok: false, messageKey: memoErrorKey(error) };
  if (!data?.length) {
    return { ok: false, messageKey: '메모를 수정하지 못했어요. 내 메모인지 확인해 주세요.' };
  }
  return { ok: true, value: undefined };
}

export async function deleteMemo(memoId: string): Promise<MemoResult> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  if (!me) return { ok: false, messageKey: '로그인이 필요해요.' };
  const { data, error } = await supabase
    .from('spot_memos').delete().eq('id', memoId).eq('user_id', me)
    .select('id');
  if (error) return { ok: false, messageKey: memoErrorKey(error) };
  if (!data?.length) {
    return { ok: false, messageKey: '메모를 삭제하지 못했어요. 내 메모인지 확인해 주세요.' };
  }
  return { ok: true, value: undefined };
}

export async function toggleLike(memo: SpotMemo): Promise<MemoResult> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase) return { ok: false, messageKey: '아직 로그인 서버가 연결되지 않았어요.' };
  if (!me) return { ok: false, messageKey: '로그인이 필요해요.' };
  const { error } = memo.likedByMe
    ? await supabase
        .from('spot_memo_likes').delete().eq('memo_id', memo.id).eq('user_id', me)
    : await supabase
        .from('spot_memo_likes').insert({ memo_id: memo.id, user_id: me });
  if (error) return { ok: false, messageKey: memoErrorKey(error) };
  return { ok: true, value: undefined };
}

// 스탬프북 하단용: 내가 현장 담벼락에 남긴 메모 전체(최신순).
export async function fetchMyMemos(limit = 50): Promise<SpotMemo[]> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase || !me) return [];
  const { data, error } = await supabase
    .from('spot_memos')
    .select('id,course_id,spot_id,user_id,nickname,body,like_count,created_at')
    .eq('user_id', me)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    courseId: r.course_id,
    spotId: r.spot_id,
    userId: r.user_id,
    nickname: r.nickname || '길동무',
    body: r.body,
    likeCount: r.like_count ?? 0,
    likedByMe: false,
    createdAt: r.created_at,
  }));
}
