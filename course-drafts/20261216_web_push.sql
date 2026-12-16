-- 웹푸시 구독 + 반값여행 알림 서버 발송용 예약 테이블.
-- 앱(src/services/webPush.ts)이 본인 행만 쓰고, 서버 크론
-- (api/push/send-due.js)이 service role로 읽어 발송한다.
-- 아직 DB에 적용되지 않은 상태로 준비만 된 파일이다.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

create table if not exists public.support_push_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id text not null,
  kind text not null default 'apply' check (kind in ('apply', 'settle')),
  course_title text not null default '',
  region text not null default '',
  apply_date date,
  -- 마지막으로 알림을 보낸 날(KST). 기기 알림과 서버 크론이 공유해
  -- 같은 날 중복 발송을 막는다.
  last_notified_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, course_id, kind)
);
create index if not exists support_push_reminders_due_idx
  on public.support_push_reminders (apply_date, last_notified_on);

alter table public.push_subscriptions enable row level security;
alter table public.support_push_reminders enable row level security;

drop policy if exists "push_subscriptions own" on public.push_subscriptions;
create policy "push_subscriptions own" on public.push_subscriptions
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "support_push_reminders own" on public.support_push_reminders;
create policy "support_push_reminders own" on public.support_push_reminders
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete
  on public.push_subscriptions, public.support_push_reminders
  to authenticated;
grant all
  on public.push_subscriptions, public.support_push_reminders
  to service_role;
