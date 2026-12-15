-- 현장 담벼락: 스팟별 공개 메모 + 좋아요
create table if not exists public.spot_memos (
  id uuid primary key default gen_random_uuid(),
  course_id text not null,
  spot_id text not null,
  user_id uuid not null default auth.uid(),
  nickname text,
  body text not null check (char_length(body) between 1 and 500),
  like_count int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists spot_memos_spot_idx
  on public.spot_memos (course_id, spot_id, created_at desc);

create table if not exists public.spot_memo_likes (
  memo_id uuid not null references public.spot_memos(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (memo_id, user_id)
);

alter table public.spot_memos enable row level security;
alter table public.spot_memo_likes enable row level security;

drop policy if exists "spot_memos public read" on public.spot_memos;
create policy "spot_memos public read" on public.spot_memos
  for select using (true);
drop policy if exists "spot_memos insert own" on public.spot_memos;
create policy "spot_memos insert own" on public.spot_memos
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "spot_memos delete own" on public.spot_memos;
create policy "spot_memos delete own" on public.spot_memos
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists "spot_memo_likes public read" on public.spot_memo_likes;
create policy "spot_memo_likes public read" on public.spot_memo_likes
  for select using (true);
drop policy if exists "spot_memo_likes insert own" on public.spot_memo_likes;
create policy "spot_memo_likes insert own" on public.spot_memo_likes
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "spot_memo_likes delete own" on public.spot_memo_likes;
create policy "spot_memo_likes delete own" on public.spot_memo_likes
  for delete to authenticated using (user_id = auth.uid());

-- 좋아요 수 동기화
create or replace function public.sync_spot_memo_like_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.spot_memos set like_count = like_count + 1 where id = new.memo_id;
    return new;
  else
    update public.spot_memos set like_count = greatest(like_count - 1, 0) where id = old.memo_id;
    return old;
  end if;
end $$;
drop trigger if exists spot_memo_likes_sync on public.spot_memo_likes;
create trigger spot_memo_likes_sync
  after insert or delete on public.spot_memo_likes
  for each row execute function public.sync_spot_memo_like_count();
