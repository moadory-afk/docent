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

export async function currentUserId(): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

export async function fetchMemos(
  courseId: string,
  spotId: string,
  sort: MemoSort
): Promise<SpotMemo[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  let query = supabase
    .from('spot_memos')
    .select('id,course_id,spot_id,user_id,nickname,body,like_count,created_at')
    .eq('course_id', courseId)
    .eq('spot_id', spotId)
    .limit(100);
  query =
    sort === 'best'
      ? query.order('like_count', { ascending: false }).order('created_at', { ascending: false })
      : query.order('created_at', { ascending: false });
  const { data, error } = await query;
  if (error || !data) return [];
  const me = await currentUserId();
  let liked = new Set<string>();
  if (me && data.length) {
    const { data: likes } = await supabase
      .from('spot_memo_likes')
      .select('memo_id')
      .eq('user_id', me)
      .in('memo_id', data.map((r) => r.id));
    liked = new Set((likes ?? []).map((r) => r.memo_id as string));
  }
  return data.map((r) => ({
    id: r.id,
    courseId: r.course_id,
    spotId: r.spot_id,
    userId: r.user_id,
    nickname: r.nickname || '길동무',
    body: r.body,
    likeCount: r.like_count ?? 0,
    likedByMe: liked.has(r.id),
    createdAt: r.created_at,
  }));
}

export async function postMemo(
  courseId: string,
  spotId: string,
  nickname: string,
  body: string
): Promise<SpotMemo | null> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase || !me || !body.trim()) return null;
  const { data, error } = await supabase
    .from('spot_memos')
    .insert({ course_id: courseId, spot_id: spotId, user_id: me, nickname, body: body.trim() })
    .select('id,course_id,spot_id,user_id,nickname,body,like_count,created_at')
    .single();
  if (error || !data) return null;
  return {
    id: data.id, courseId: data.course_id, spotId: data.spot_id, userId: data.user_id,
    nickname: data.nickname || '길동무', body: data.body, likeCount: 0,
    likedByMe: false, createdAt: data.created_at,
  };
}

export async function updateMemo(memoId: string, body: string): Promise<boolean> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase || !me || !body.trim()) return false;
  const { error } = await supabase
    .from('spot_memos').update({ body: body.trim() }).eq('id', memoId).eq('user_id', me);
  return !error;
}

export async function deleteMemo(memoId: string): Promise<boolean> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase || !me) return false;
  const { error } = await supabase
    .from('spot_memos').delete().eq('id', memoId).eq('user_id', me);
  return !error;
}

export async function toggleLike(memo: SpotMemo): Promise<boolean> {
  const supabase = getSupabase();
  const me = await currentUserId();
  if (!supabase || !me) return false;
  if (memo.likedByMe) {
    const { error } = await supabase
      .from('spot_memo_likes').delete().eq('memo_id', memo.id).eq('user_id', me);
    return !error;
  }
  const { error } = await supabase
    .from('spot_memo_likes').insert({ memo_id: memo.id, user_id: me });
  return !error;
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
