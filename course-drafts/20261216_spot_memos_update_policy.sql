-- 현장 담벼락: 내 메모 수정 허용
-- 20261215_spot_memos.sql에는 select/insert/delete 정책만 있어
-- update grant가 있어도 RLS에 막혀 수정이 0행으로 조용히 실패했다.
grant update on public.spot_memos to authenticated;

drop policy if exists "spot_memos update own" on public.spot_memos;
create policy "spot_memos update own" on public.spot_memos
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
