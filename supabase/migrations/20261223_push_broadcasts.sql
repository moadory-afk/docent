-- 관리자 공지 푸시 발송 기록.
-- 스튜디오(서버, service role)만 쓰고 읽는다. dedupe_key unique로
-- 같은 요청이 재전송돼도 두 번 발송되지 않게 막는다.
-- 아직 DB에 적용되지 않은 상태로 준비만 된 파일이다.

create table if not exists public.push_broadcasts (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  title text not null,
  body text not null,
  url text not null default '/',
  status text not null default 'sending'
    check (status in ('sending', 'sent', 'partial', 'failed')),
  recipient_count integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  removed_count integer not null default 0,
  created_by text not null default 'admin',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists push_broadcasts_created_idx
  on public.push_broadcasts (created_at desc);

alter table public.push_broadcasts enable row level security;
-- 정책 없음: anon/authenticated는 접근 불가, service role만 사용한다.
grant all on public.push_broadcasts to service_role;
