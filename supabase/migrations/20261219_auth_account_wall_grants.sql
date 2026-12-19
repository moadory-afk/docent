-- 배치 C 준비 SQL (2026-12-19 전수점검 4절) — 아직 DB에 적용되지 않은 파일이다.
-- 적용 순서와 무관하게 앱 코드는 이 파일 없이도 동작하되, 아래 3가지가 켜진다.
--   1) 아이디 가입 자동 확인 (이메일 확인이 켜진 프로젝트에서 아이디 가입 막힘 해소)
--   2) 계정 삭제 RPC (프로필 화면 '계정 삭제' 버튼이 실제로 동작)
--   3) 담벼락 grant 보강 (DB 재생성 시 권한 누락으로 저장 실패 재발 방지)
--
-- 별도로 대시보드에서 해야 하는 것 (SQL로 못 함):
--   - Authentication > URL Configuration > Redirect URLs에
--     https://docent1.vercel.app/auth (비밀번호 재설정 메일 복귀 주소) 추가.
--     없으면 재설정 메일이 Site URL로만 돌아와 새 비밀번호 화면이 안 열린다.

-- ---------------------------------------------------------------------------
-- 1) 아이디 가입 자동 확인
-- 아이디 가입은 {아이디}@id.nagildong.app 내부 이메일이라 확인 메일을 받을 수 없다.
-- 프로젝트 이메일 확인(mailer_autoconfirm=false)을 끄지 않고도 아이디 가입만
-- 자동 확인되도록, 내부 도메인 계정은 가입 시점에 확인 완료로 표시한다.
-- 실제 이메일 가입은 기존대로 확인 메일을 거쳐야 한다.
-- ---------------------------------------------------------------------------
create or replace function public.auto_confirm_username_signup()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.email is not null
     and lower(new.email) like '%@id.nagildong.app'
     and new.email_confirmed_at is null then
    new.email_confirmed_at := now();
    new.confirmation_sent_at := null;
    new.confirmation_token := '';
  end if;
  return new;
end;
$$;

drop trigger if exists auto_confirm_username_signup on auth.users;
create trigger auto_confirm_username_signup
  before insert on auth.users
  for each row execute procedure public.auto_confirm_username_signup();

-- 이미 가입했지만 확인이 안 돼 로그인 못 하는 아이디 계정 구제.
update auth.users
   set email_confirmed_at = now(),
       confirmation_sent_at = null,
       confirmation_token = ''
 where email_confirmed_at is null
   and lower(email) like '%@id.nagildong.app';

-- ---------------------------------------------------------------------------
-- 2) 계정 삭제 RPC
-- anon/authenticated 키로는 auth.users를 직접 지울 수 없어 security definer
-- 함수로 본인 계정만 지운다. 앱은 supabase.rpc('delete_own_account')를 부르고,
-- 함수가 없으면(적용 전) '준비 중' 안내만 보여준다.
-- 종속 행은 FK cascade가 있는 테이블도 있지만, cascade 없는 테이블
-- (spot_memos.user_id 등)이 삭제를 막지 않도록 먼저 지운다.
-- 테이블이 아직 없는 환경에서도 깨지지 않게 존재 여부를 확인한다.
-- ---------------------------------------------------------------------------
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  t text;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  foreach t in array array[
    'spot_memo_likes', 'spot_memos',
    'push_subscriptions', 'support_push_reminders',
    'user_journals', 'user_course_plans', 'profiles'
  ] loop
    if to_regclass('public.' || t) is not null then
      if t = 'profiles' then
        execute 'delete from public.profiles where id = $1' using uid;
      else
        execute format('delete from public.%I where user_id = $1', t) using uid;
      end if;
    end if;
  end loop;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;

-- ---------------------------------------------------------------------------
-- 3) 담벼락 grant 보강
-- 20261215_spot_memos.sql에는 grant가 없어, DB를 새로 만들면 RLS 정책이 있어도
-- 테이블 권한이 없어 저장·조회가 permission denied로 실패한다.
-- (기존 DB는 수동 grant로 동작 중이라 이 파일은 재실행해도 안전하다.)
-- 읽기: 비로그인 포함 공개. 쓰기: 로그인 사용자 본인 행만(RLS가 행 단위 제한).
-- like_count 갱신은 security definer 트리거가 하므로 update는 본인 메모 수정용.
-- ---------------------------------------------------------------------------
grant select on public.spot_memos, public.spot_memo_likes to anon, authenticated;
grant insert, update, delete on public.spot_memos to authenticated;
grant insert, delete on public.spot_memo_likes to authenticated;
grant all on public.spot_memos, public.spot_memo_likes to service_role;
