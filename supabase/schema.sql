-- ============================================================================
-- 문화유산 도슨트 앱 Supabase 스키마 & 스토리지 & RLS 정책
-- Supabase Dashboard -> SQL Editor 에 붙여넣어 실행하세요.
-- ============================================================================

-- 1. 사용자 프로필 (일반 회원 / 관리자 권한 구분)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own display_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 회원가입 시 자동으로 profiles 행 생성
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. 답사 코스 테이블
create table if not exists public.courses (
  id text primary key,
  title text not null,
  subtitle text not null default '',
  region text not null default '',
  region_category text not null default '기타',
  theme text not null default '산사·불교',
  difficulty text not null default '보통 답사',
  cover_image_url text not null default '',
  total_walk_minutes integer not null default 30,
  reference_book text not null default '',
  trailhead_name text not null default '',
  address text not null default '',
  trailhead_lat double precision not null,
  trailhead_lng double precision not null,
  intro_json jsonb not null default '{}'::jsonb,
  translations_json jsonb not null default '{}'::jsonb,
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.courses enable row level security;

create policy "Anyone can read published courses"
  on public.courses for select
  using (is_published = true);

create policy "Admins can insert courses"
  on public.courses for insert
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can update courses"
  on public.courses for update
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can delete courses"
  on public.courses for delete
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- 3. 문화유산 스팟 테이블
create table if not exists public.heritage_spots (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  order_num integer not null,
  name text not null,
  address text not null default '',
  hanja text not null default '',
  designation text not null default '',
  era text not null default '',
  lat double precision not null,
  lng double precision not null,
  trigger_radius_meters integer not null default 40,
  walk_minutes_from_prev integer not null default 3,
  summary text not null default '',
  approach_cue text not null default '',
  image_url text not null default '',
  image_caption text not null default '',
  aliases text[] not null default '{}',
  scripts_json jsonb not null default '{}'::jsonb,
  walking_interlude_json jsonb,
  checklist_json jsonb not null default '[]'::jsonb,
  faqs_json jsonb not null default '[]'::jsonb,
  audio_urls_json jsonb not null default '{}'::jsonb,
  translations_json jsonb not null default '{}'::jsonb,
  next_id text,
  created_at timestamptz not null default now()
);

create index if not exists idx_heritage_spots_course_order
  on public.heritage_spots (course_id, order_num);

alter table public.heritage_spots enable row level security;

create policy "Anyone can read heritage spots of published courses"
  on public.heritage_spots for select
  using (
    exists (
      select 1 from public.courses c
      where c.id = course_id and c.is_published = true
    )
  );

create policy "Admins can manage heritage spots"
  on public.heritage_spots for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- 4. 사용자 답사 기록 (스탬프, 체크리스트, 한 줄 메모)
create table if not exists public.user_journals (
  user_id uuid not null references auth.users(id) on delete cascade,
  heritage_id text not null,
  stamped_at timestamptz,
  note text not null default '',
  checked_items jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, heritage_id)
);

alter table public.user_journals enable row level security;

create policy "Users can manage own journals"
  on public.user_journals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4-1. 사용자별 선호/예정/완료 코스 목록
create table if not exists public.user_course_plans (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null,
  status text not null default 'planned' check (status in ('planned', 'completed')),
  route_order jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

alter table public.user_course_plans
  add column if not exists route_order jsonb not null default '[]'::jsonb;

alter table public.user_course_plans enable row level security;

create policy "Users can manage own course plans"
  on public.user_course_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 5. 사진 및 AI 나레이션 오디오용 Storage 버킷
insert into storage.buckets (id, name, public)
values ('docent-media', 'docent-media', true)
on conflict (id) do nothing;

create policy "Public read access for docent-media"
  on storage.objects for select
  using (bucket_id = 'docent-media');

create policy "Admins can upload to docent-media"
  on storage.objects for insert
  with check (
    bucket_id = 'docent-media'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can update docent-media"
  on storage.objects for update
  using (
    bucket_id = 'docent-media'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

create policy "Admins can delete docent-media"
  on storage.objects for delete
  using (
    bucket_id = 'docent-media'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin'
    )
  );

-- 6. API 역할(anon / authenticated) 테이블 권한 부여 (RLS와 함께 동작)
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;
grant select on public.heritage_spots to anon, authenticated;
grant insert, update, delete on public.heritage_spots to authenticated;
grant select, insert, update, delete on public.user_journals to authenticated;
grant select, insert, update, delete on public.user_course_plans to authenticated;

-- ============================================================================
-- [관리자 지정 방법]
-- 회원가입 후 아래 쿼리의 이메일만 본인 이메일로 바꿔 실행하면 관리자 권한이 부여됩니다.
-- update public.profiles set role = 'admin' where email = 'your-email@example.com';
-- ============================================================================
