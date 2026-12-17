-- 나길동 지도 대조 배치3 (2026-12-17) — 바다 위 6 + 횡성호수길 2 + 법성포 중복 6 + 감천 2 = 16스팟
-- verified 3 · representative 11 · 미확정 유지 2(횡성호수길 4·9, SQL 제외). UPDATE 14건, 멱등.
-- coord_status 필드는 DB에 없어 미포함(좌표·반경만). 실행 전 검증 SELECT로 DB 현재값 대조 필요.
begin;

-- goheung-sorokdo-3 마리안느·마가렛 기념공원 [verified] 이동 1016m 반경 80m
-- 출처: OSM 이름 일치 건물 폴리곤 way/542076709(소록도마리안느와마가렛 나눔연수원, 기념관·기념공원 소재) 중심
--   https://www.openstreetmap.org/way/542076709 / 주소 목넘가는길 149-17 (고흥군 관광·법인 공식)
-- 주의: DB 주소·요약(소록선창길 13, 옛 선창 자리)과 실제 소재지가 달라 본문·주소 정정 별도 필요
update public.heritage_spots set lat = 34.5331235, lng = 127.1268537, trigger_radius_meters = 80
where id = 'goheung-sorokdo-3' and (lat is distinct from 34.5331235 or lng is distinct from 127.1268537 or trigger_radius_meters is distinct from 80);

-- goheung-sorokdo-5 송림 산책로 [representative] 이동 128m 반경 150m
-- 출처: OSM 소록해안길 way/470485000 노드 (주차장~중앙공원 송림 구간 대표점)
--   https://www.openstreetmap.org/way/470485000
update public.heritage_spots set lat = 34.512356, lng = 127.1204067, trigger_radius_meters = 150
where id = 'goheung-sorokdo-5' and (lat is distinct from 34.512356 or lng is distinct from 127.1204067 or trigger_radius_meters is distinct from 150);

-- goseong-danghangpo-8 바다광장 [representative] 이동 96m 반경 120m
-- 출처: OSM 당항마을 방파제 진입로 way/572691370 노드 (바다광장은 당항마을 방파제 소재)
--   https://www.openstreetmap.org/way/572691370
update public.heritage_spots set lat = 35.0497388, lng = 128.3834449, trigger_radius_meters = 120
where id = 'goseong-danghangpo-8' and (lat is distinct from 35.0497388 or lng is distinct from 128.3834449 or trigger_radius_meters is distinct from 120);

-- goseong-sangjokam-4 병풍바위 전망 [verified] 이동 335m 반경 60m
-- 출처: 한국관광공사 병풍바위 전망대 좌표 34.904116,128.160155 (월흥리 산3-1)
--   https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=68b61ccd-c833-4fd7-84da-9b03e1c850f6
-- 교차확인: OSM 전망대 노드 13946537851 (34.9039959,128.1601122, 약 14m 차이)
update public.heritage_spots set lat = 34.904116, lng = 128.160155, trigger_radius_meters = 60
where id = 'goseong-sangjokam-4' and (lat is distinct from 34.904116 or lng is distinct from 128.160155 or trigger_radius_meters is distinct from 60);

-- wando-cheonghaejin-2 장좌마을 [verified] 이동 477m 반경 120m
-- 출처: 한국관광공사 TourAPI 장좌마을 좌표 34.359746,126.729321 (장좌길 8 마을회관)
--   https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=dadb5c66-8cf9-4d70-b2c7-ba1834bf5fc1
update public.heritage_spots set lat = 34.359746, lng = 126.729321, trigger_radius_meters = 120
where id = 'wando-cheonghaejin-2' and (lat is distinct from 34.359746 or lng is distinct from 126.729321 or trigger_radius_meters is distinct from 120);

-- yeonggwang-baeksu-4 전망쉼터 [representative] 이동 95m 반경 100m
-- 출처: OSM 노을길 데크 footway way/732078797 노드 (건강365계단~노을종 구간 대표점)
--   https://www.openstreetmap.org/way/732078797
update public.heritage_spots set lat = 35.3580111, lng = 126.3928511, trigger_radius_meters = 100
where id = 'yeonggwang-baeksu-4' and (lat is distinct from 35.3580111 or lng is distinct from 126.3928511 or trigger_radius_meters is distinct from 100);

-- yeonggwang-beopseongpo-1 굴비거리 [representative] 이동 36m 반경 100m (중복 분리)
-- 출처: OSM 굴비로2길 way/562422576 노드 (굴비로2길 11-10 일원 거리 대표점)
--   https://www.openstreetmap.org/way/562422576
update public.heritage_spots set lat = 35.3612941, lng = 126.4468137, trigger_radius_meters = 100
where id = 'yeonggwang-beopseongpo-1' and (lat is distinct from 35.3612941 or lng is distinct from 126.4468137 or trigger_radius_meters is distinct from 100);

-- yeonggwang-beopseongpo-2 한두름교 [representative] 이동 268m 반경 80m (중복 분리)
-- 출처: OSM 법성포로2길 교량 way/592182793 중심 (굴비거리 구간 중간 교량, 굴비 조형물 다리로 추정)
--   https://www.openstreetmap.org/way/592182793
-- 주의: 교량 명칭 대조 미확정. 법성1교(way/592182790)가 한두름교일 가능성 있어 현장·지도 확인 권장
update public.heritage_spots set lat = 35.3615757, lng = 126.4436951, trigger_radius_meters = 80
where id = 'yeonggwang-beopseongpo-2' and (lat is distinct from 35.3615757 or lng is distinct from 126.4436951 or trigger_radius_meters is distinct from 80);

-- yeonggwang-beopseongpo-7 상징문 [representative] 이동 18m 반경 80m (중복 분리)
-- 출처: OSM 백제불교문화최초도래지 폴리곤 way/624631335 북서 진입부 정점 (백제문화로 진입로 접점)
--   https://www.openstreetmap.org/way/624631335
update public.heritage_spots set lat = 35.362152, lng = 126.430255, trigger_radius_meters = 80
where id = 'yeonggwang-beopseongpo-7' and (lat is distinct from 35.362152 or lng is distinct from 126.430255 or trigger_radius_meters is distinct from 80);

-- yeonggwang-beopseongpo-8 간다라유물관 [representative] 이동 147m 반경 80m (중복 분리)
-- 출처: OSM 도래지 폴리곤 way/624631335 북동부 정점 (상징문 지나 안쪽 전시관 구역 대표점, 건물 폴리곤 미등록)
update public.heritage_spots set lat = 35.361941, lng = 126.43192, trigger_radius_meters = 80
where id = 'yeonggwang-beopseongpo-8' and (lat is distinct from 35.361941 or lng is distinct from 126.43192 or trigger_radius_meters is distinct from 80);

-- yeonggwang-beopseongpo-9 만다라광장 [representative] 이동 81m 반경 100m (중복 분리)
-- 출처: OSM 도래지 폴리곤 way/624631335 중심 (경내 중앙 광장 대표점)
update public.heritage_spots set lat = 35.3616597, lng = 126.4311004, trigger_radius_meters = 100
where id = 'yeonggwang-beopseongpo-9' and (lat is distinct from 35.3616597 or lng is distinct from 126.4311004 or trigger_radius_meters is distinct from 100);

-- yeonggwang-beopseongpo-10 사면대불상 [representative] 이동 210m 반경 100m (중복 분리)
-- 출처: OSM 도래지 폴리곤 way/624631335 남부 정점 (가장 높은 곳·부용루 위 대불 구역 대표점, 건물 폴리곤 미등록)
update public.heritage_spots set lat = 35.360613, lng = 126.43188, trigger_radius_meters = 100
where id = 'yeonggwang-beopseongpo-10' and (lat is distinct from 35.360613 or lng is distinct from 126.43188 or trigger_radius_meters is distinct from 100);

-- busan-gamcheon-3 골목 미로 [representative] 이동 8m 반경 120m
-- 출처: OSM 감내1로 way/165455065 노드 (골목 구간 대표점, 기존점과 사실상 동일 위치를 길 위로 확정)
--   https://www.openstreetmap.org/way/165455065
update public.heritage_spots set lat = 35.0979478, lng = 129.009858, trigger_radius_meters = 120
where id = 'busan-gamcheon-3' and (lat is distinct from 35.0979478 or lng is distinct from 129.009858 or trigger_radius_meters is distinct from 120);

-- busan-gamcheon-7 벽화 골목 거리 [representative] 이동 25m 반경 120m
-- 출처: OSM 감내2로 way/165455062 노드 (공방·가게 중심 거리 구간 대표점)
--   https://www.openstreetmap.org/way/165455062
update public.heritage_spots set lat = 35.0974002, lng = 129.0105412, trigger_radius_meters = 120
where id = 'busan-gamcheon-7' and (lat is distinct from 35.0974002 or lng is distinct from 129.0105412 or trigger_radius_meters is distinct from 120);

commit;

-- 검증 SELECT (적용 후 실행): 대상 14스팟 좌표·반경, 법성포 중복 잔존 0 확인
select id, course_id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where id in ('goheung-sorokdo-3','goheung-sorokdo-5','goseong-danghangpo-8','goseong-sangjokam-4',
             'wando-cheonghaejin-2','yeonggwang-baeksu-4','yeonggwang-beopseongpo-1','yeonggwang-beopseongpo-2',
             'yeonggwang-beopseongpo-7','yeonggwang-beopseongpo-8','yeonggwang-beopseongpo-9','yeonggwang-beopseongpo-10',
             'busan-gamcheon-3','busan-gamcheon-7')
order by course_id, order_num;

select lat, lng, count(*) as dup_count
from public.heritage_spots
where course_id = 'yeonggwang-beopseongpo'
group by lat, lng
having count(*) > 1;
