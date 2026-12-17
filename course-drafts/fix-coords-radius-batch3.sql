-- 반경유지 지도보정 배치3 (2026-12-17)
-- 대상: 미기록 유지 밀집 코스 6개 49스팟 재대조 중 채택 2건. 반경 변경 없음. 멱등.
begin;

-- 석조여래입상: 국가유산 공간정보 인용 좌표 (40.2m 이동)
update public.heritage_spots set lat = 37.004048, lng = 128.171799
 where id = 'jecheon-cheongpung-9';

-- 전나무숲길: OSM footway 최근접점, 구간 대표점 (114.2m 이동)
update public.heritage_spots set lat = 37.728514, lng = 128.596297
 where id = 'pyeongchang-seonjaegil-2';

commit;

-- 검증 SELECT (실행 후)
select id, course_id, order_num, name, lat, lng, trigger_radius_meters
  from public.heritage_spots
 where id in ('jecheon-cheongpung-9', 'pyeongchang-seonjaegil-2')
 order by course_id, order_num;

-- 동일좌표 중복 점검
select course_id, lat, lng, count(*)
  from public.heritage_spots
 group by course_id, lat, lng
having count(*) > 1;
