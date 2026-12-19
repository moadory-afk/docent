-- 좌표 출처·검증 상태 기록용 필드 (2026-12-17 준비, 아직 DB 미적용).
-- 목적: 미확정 311개 정리 과정에서 스팟마다 검증 상태를 남기고,
-- 코스 단위 "좌표 검증 완료" 표시의 근거 데이터로 쓴다.
-- 기존 행은 전부 'unverified'로 시작한다. 검증 작업에서 출처를 확인한
-- 스팟만 'verified' + coord_source + coord_verified_at을 채운다.
-- 구간형·일반명 스팟의 대표점 정의는 'representative'로 구분한다.

alter table public.heritage_spots
  add column if not exists coord_status text not null default 'unverified'
    check (coord_status in ('verified', 'representative', 'unverified')),
  add column if not exists coord_source text,
  add column if not exists coord_verified_at timestamptz;

create index if not exists heritage_spots_coord_status_idx
  on public.heritage_spots (coord_status);

comment on column public.heritage_spots.coord_status is
  '좌표 검증 상태: verified(출처 대조 완료) / representative(대표점 정의 완료) / unverified(미확정)';
comment on column public.heritage_spots.coord_source is
  '좌표 출처(기관·데이터셋·지도 등). 화면에 그대로 노출하지 않는다.';
comment on column public.heritage_spots.coord_verified_at is
  '좌표 검증일시. verified/representative로 바꿀 때 함께 기록한다.';

-- 적용 후 확인용 (실행 시 결과 확인):
-- select coord_status, count(*) from public.heritage_spots group by coord_status;
-- 코스별 검증 완료 판정: 전 스팟 verified + coord_verified_at not null 인 코스만.
-- select course_id, count(*) as spots,
--        count(*) filter (where coord_status = 'verified'
--                         and coord_verified_at is not null) as verified_spots
-- from public.heritage_spots group by course_id
-- having count(*) = count(*) filter (where coord_status = 'verified'
--                         and coord_verified_at is not null);
