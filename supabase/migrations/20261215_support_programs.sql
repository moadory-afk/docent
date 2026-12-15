-- 반값여행(지역사랑 휴가지원) 지역별 지원 안내 DB화
create table if not exists public.support_programs (
  region text primary key,
  office text,
  phone text,
  max_amount text,
  rate text,
  method text,
  apply_method text,
  selection text,
  open_date date,
  close_date date,
  travel_start date,
  travel_end date,
  conditions text[] default '{}',
  apply_url text,
  updated_at timestamptz default now()
);

alter table public.support_programs enable row level security;

drop policy if exists "support_programs public read" on public.support_programs;
create policy "support_programs public read"
  on public.support_programs for select
  using (true);

insert into public.support_programs
  (region, office, phone, max_amount, rate, method, apply_method, selection,
   open_date, close_date, travel_start, travel_end, conditions, apply_url)
values
  ('화천','화천군','1660-1738','최대 10만원 (2인 이상 20만원)','여행경비의 50% (청년 70%)','모바일 지역사랑상품권','사전신청 후 여행, 사후 정산 신청','예산 소진 시 마감',
   '2026-10-29','2026-12-31','2026-11-01','2026-12-31',
   array['최소 7만원 이상 사용','대표자 명의 카드 1장으로 결제','영수증 제출','거주지 인접지역 신청 불가'],
   'https://m.visitkorea.or.kr/dgtourcard/tour50.do'),
  ('거창','거창군','1660-3042','최대 10만원 (2인 이상 20만원)','여행경비의 50% (청년 70%)','모바일 지역사랑상품권','사전신청 후 여행, 사후 정산 신청','예산 소진 시 마감',
   null,'2026-12-16','2026-12-01','2026-12-20',
   array['출발 3일 전까지 신청','영수증 제출','거주지 인접지역 신청 불가'],
   'https://m.visitkorea.or.kr/dgtourcard/tour50.do'),
  ('강진','강진군','061-433-3349','최대 10만원 (2인 이상 20만원)','여행경비의 50% (청년 70%)','모바일 지역사랑상품권','사전신청 후 여행, 사후 정산 신청','선착순',
   '2026-11-30','2027-01-02','2026-12-01','2027-01-03',
   array['개인 최소 3만원 이상 사용','출발 하루 전까지 신청','영수증 제출','거주지 인접지역 신청 불가'],
   'https://m.visitkorea.or.kr/dgtourcard/tour50.do'),
  ('밀양','밀양시','055-359-5785','최대 10만원 (2인 이상 20만원)','여행경비의 50% (청년 70%)','모바일 지역사랑상품권','사전신청 후 여행, 사후 정산 신청','선착순 1,000팀',
   null,'2026-12-18','2026-12-08','2026-12-21',
   array['출발 하루 전까지 신청','영수증 제출','거주지 인접지역 신청 불가'],
   'https://m.visitkorea.or.kr/dgtourcard/tour50.do')
on conflict (region) do update set
  office = excluded.office,
  phone = excluded.phone,
  max_amount = excluded.max_amount,
  rate = excluded.rate,
  method = excluded.method,
  apply_method = excluded.apply_method,
  selection = excluded.selection,
  open_date = excluded.open_date,
  close_date = excluded.close_date,
  travel_start = excluded.travel_start,
  travel_end = excluded.travel_end,
  conditions = excluded.conditions,
  apply_url = excluded.apply_url,
  updated_at = now();

select region, office, phone, close_date from public.support_programs order by region;
