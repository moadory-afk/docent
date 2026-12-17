-- 나길동 불국사 코스 위치 정밀 교정 (2026-12-17)
-- 사용자 지적: 석가탑·다보탑 위치가 지도에서 어긋나 보임.
-- 기존 판정(반경 40m 안이라 유지)이 마커 정확도 기준으로는 부족해, 출처점으로 이동.
-- DB 현재값은 2026-12-17 Supabase REST 읽기로 확인. 멱등 UPDATE.
-- 보고서: workspace/goals/docent-app-development-and-deployment/files/불국사-위치-대조-2026-12-17.md

begin;

-- 실행 전 확인 (현재값)
select id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where course_id = 'gyeongju-bulguksa'
order by order_num;

-- 3 청운교·백운교와 자하문: 35.7899,129.3318 -> 35.789812,129.332138 (34m, 대표점)
-- OSM 청운교 way/949325894 중심 35.7897712,129.3321455 과 자하문 way/244539248 중심 35.7898527,129.3321298 의 중간점.
update public.heritage_spots set lat = 35.789812, lng = 129.332138
where id = 'gyeongju-bulguksa-3' and course_id = 'gyeongju-bulguksa';

-- 4 다보탑: 35.7902,129.3322 -> 35.7899959,129.3322212 (23m 남쪽)
-- OSM node/6227294715. 국가유산포털 인용 좌표 35.79000,129.33222와 일치.
update public.heritage_spots set lat = 35.7899959, lng = 129.3322212
where id = 'gyeongju-bulguksa-4' and course_id = 'gyeongju-bulguksa';

-- 5 석가탑: 35.7902,129.3317 -> 35.789968,129.331985 (36m 남동쪽)
-- 국가유산청 오픈API 인용 좌표. OSM 기반 Mapcarta node/6227294714 (35.78996,129.33198)와 일치.
update public.heritage_spots set lat = 35.789968, lng = 129.331985
where id = 'gyeongju-bulguksa-5' and course_id = 'gyeongju-bulguksa';

-- 6 대웅전: 35.7904,129.332 -> 35.7901526,129.3320643 (28m 남쪽)
-- OSM way/244539247 건물 중심.
update public.heritage_spots set lat = 35.7901526, lng = 129.3320643
where id = 'gyeongju-bulguksa-6' and course_id = 'gyeongju-bulguksa';

-- 7 무설전: 35.7907,129.332 -> 35.7904293,129.332004 (30m 남쪽)
-- OSM way/244539246 건물 중심.
update public.heritage_spots set lat = 35.7904293, lng = 129.332004
where id = 'gyeongju-bulguksa-7' and course_id = 'gyeongju-bulguksa';

-- 10 비로전·관음전: 35.791,129.3315 -> 35.790745,129.331951 (50m 남동쪽, 대표점)
-- OSM 비로전 way/244539241 중심 35.7907078,129.3317854 와 관음전 way/244539242 중심 35.7907818,129.3321161 의 중간점. 반경 60m 유지.
update public.heritage_spots set lat = 35.790745, lng = 129.331951
where id = 'gyeongju-bulguksa-10' and course_id = 'gyeongju-bulguksa';

-- 실행 후 검증: 전 스팟 현재값
select id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where course_id = 'gyeongju-bulguksa'
order by order_num;

-- 실행 후 검증: 교정 6건이 목표값과 일치하는지 (6행, ok 전부 true 기대)
select id, lat, lng,
  case id
    when 'gyeongju-bulguksa-3' then lat = 35.789812 and lng = 129.332138
    when 'gyeongju-bulguksa-4' then lat = 35.7899959 and lng = 129.3322212
    when 'gyeongju-bulguksa-5' then lat = 35.789968 and lng = 129.331985
    when 'gyeongju-bulguksa-6' then lat = 35.7901526 and lng = 129.3320643
    when 'gyeongju-bulguksa-7' then lat = 35.7904293 and lng = 129.332004
    when 'gyeongju-bulguksa-10' then lat = 35.790745 and lng = 129.331951
  end as ok
from public.heritage_spots
where id in ('gyeongju-bulguksa-3','gyeongju-bulguksa-4','gyeongju-bulguksa-5',
             'gyeongju-bulguksa-6','gyeongju-bulguksa-7','gyeongju-bulguksa-10')
order by order_num;

-- 실행 후 검증: 코스 내 동일 좌표 중복 (0행 기대)
select course_id, lat, lng, count(*)
from public.heritage_spots
where course_id = 'gyeongju-bulguksa'
group by course_id, lat, lng
having count(*) > 1;

commit;
