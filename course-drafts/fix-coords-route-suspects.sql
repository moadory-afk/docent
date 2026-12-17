-- 확정 좌표 교정 3건 (2026-12-17 좌표 의심 4코스 점검)
-- 1) 하동 악양 출발지 -> 1번 스팟 평사리공원 좌표
update public.courses set trailhead_lat = 35.136139, trailhead_lng = 127.691317
where id = (select course_id from public.heritage_spots where name like '%조씨고가%' limit 1);
-- 2) 하동 조씨고가
update public.heritage_spots set lat = 35.171331, lng = 127.707012
where name like '%조씨고가%';
-- 3) 남해 파독전시관
update public.heritage_spots set lat = 34.799131, lng = 128.039235
where name like '%파독전시관%';
-- 검증
select id, name, lat, lng from public.heritage_spots where name like '%조씨고가%' or name like '%파독전시관%';
select id, title, trailhead_lat, trailhead_lng from public.courses where id = (select course_id from public.heritage_spots where name like '%조씨고가%' limit 1);
