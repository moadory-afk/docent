-- 반값여행 support_programs anon 읽기 허용 + 밀양 마감일 정합
-- 배경(2026-12-19 전수점검): RLS 정책("support_programs public read")은 있으나
-- 테이블 grant가 없어 anon 조회가 401로 막히고, 앱은 조용히 로컬 기본값으로
-- 폴백해 DB 값이 한 번도 읽히지 않았다. 정책만으로는 부족하고 grant가 필요하다.
-- 실행: Supabase SQL Editor에서 이 파일 전체를 실행 (앱 배포와 순서 무관).

grant select on public.support_programs to anon, authenticated;

-- 정책이 지워진 DB에서도 읽히게 보장한다(있으면 그대로 둔다).
alter table public.support_programs enable row level security;
drop policy if exists "support_programs public read" on public.support_programs;
create policy "support_programs public read"
  on public.support_programs for select
  to anon, authenticated
  using (true);

-- 밀양: 공식 신청 마감 2026-12-18이었으나 1,000팀 선착순 예산 소진으로
-- 2026-12-14 11시에 조기 마감됐다. 앱 로컬 일정(closeDate 12-14)과 맞추고,
-- 비어 있던 신청 오픈일(12-07)도 채운다. selection은 화면 라벨이 '선착순'이라
-- 값에서 중복 표기를 뺀다.
update public.support_programs
set open_date = '2026-12-07',
    close_date = '2026-12-14',
    selection = '1,000팀',
    updated_at = now()
where region = '밀양';

-- 거창: 신청 오픈일이 비어 있어 앱 로컬 일정(2026-11-27)으로 채운다.
update public.support_programs
set open_date = '2026-11-27',
    updated_at = now()
where region = '거창' and open_date is null;

-- 강진: selection '선착순'은 화면 라벨과 중복이라 비운다.
update public.support_programs
set selection = null,
    updated_at = now()
where region = '강진' and selection = '선착순';

-- 확인용: anon 권한과 지역별 일정이 기대값인지 본다.
select region, open_date, close_date, travel_start, travel_end, selection
from public.support_programs
order by region;

select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name = 'support_programs'
order by grantee, privilege_type;
