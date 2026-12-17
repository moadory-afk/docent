-- 나길동 지도 대조 배치2 (2026-12-17) — 전면 잔여 34 + 밀집 추가 11 = 45스팟
-- verified 19 · representative 17 · 미확정 유지 9(SQL 제외). UPDATE 36건, 멱등.
-- 주의: 감천 8·9·10은 재정의(별마루 전망대/전망 포인트/커피잇집) 승인 후 명칭·설명 수정과 함께 적용할 것.
-- coord_status 필드는 DB에 없어 미포함(좌표·반경만). 실행 전 검증 SELECT로 DB 현재값 대조 필요.
begin;
-- 나길동 지도 대조 배치2 그룹 A 교정 SQL 조각 (2026-12-17) — 실행 전 검토용, 멱등, DB 실행/배포 금지(교정안만)
-- 대상 6스팟: verified 5(선암사 강선루·삼인당·일주문·범종루·만세루), representative 1(경복궁 녹산), 미확정 0
-- 좌표는 OSM 이름 일치 폴리곤의 면적 중심(centroid). coord_status 필드는 넣지 않음(좌표·반경만).

-- jeonnam-seonamsa-2 강선루 [verified] 이동 280m 반경 30m 출처 https://www.openstreetmap.org/way/1523365650
update public.heritage_spots set lat = 34.9943843, lng = 127.3331058, trigger_radius_meters = 30 where id = 'jeonnam-seonamsa-2' and (lat is distinct from 34.9943843 or lng is distinct from 127.3331058 or trigger_radius_meters is distinct from 30);
-- jeonnam-seonamsa-3 삼인당 [verified] 이동 175m 반경 40m 출처 https://www.openstreetmap.org/way/1523365645 (교차확인 국가유산청 오픈API 34.994782,127.332147 https://gotda.co.kr/s/seonamsasamindang)
update public.heritage_spots set lat = 34.9947885, lng = 127.3322449, trigger_radius_meters = 40 where id = 'jeonnam-seonamsa-3' and (lat is distinct from 34.9947885 or lng is distinct from 127.3322449 or trigger_radius_meters is distinct from 40);
-- jeonnam-seonamsa-4 일주문 [verified] 이동 51m 반경 20m 출처 https://www.openstreetmap.org/way/1523365642
update public.heritage_spots set lat = 34.9960285, lng = 127.3315637, trigger_radius_meters = 20 where id = 'jeonnam-seonamsa-4' and (lat is distinct from 34.9960285 or lng is distinct from 127.3315637 or trigger_radius_meters is distinct from 20);
-- jeonnam-seonamsa-5 범종루 [verified] 이동 21m 반경 20m 출처 https://www.openstreetmap.org/way/787852419 (동쪽 범종각 way/1523365643과 별개, 중심축 누하진입 건물)
update public.heritage_spots set lat = 34.9961576, lng = 127.3314581, trigger_radius_meters = 20 where id = 'jeonnam-seonamsa-5' and (lat is distinct from 34.9961576 or lng is distinct from 127.3314581 or trigger_radius_meters is distinct from 20);
-- jeonnam-seonamsa-6 만세루 [verified] 이동 41m 반경 20m 출처 https://www.openstreetmap.org/way/786401119
update public.heritage_spots set lat = 34.9963199, lng = 127.3313082, trigger_radius_meters = 20 where id = 'jeonnam-seonamsa-6' and (lat is distinct from 34.9963199 or lng is distinct from 127.3313082 or trigger_radius_meters is distinct from 20);
-- gyeongbokgung-east-north-9 녹산 [representative] 이동 95m 반경 100m 출처 https://www.openstreetmap.org/way/424080003 (natural=wood 이름 일치 폴리곤 면적 중심을 대표점으로 정의)
update public.heritage_spots set lat = 37.5829470, lng = 126.9784982, trigger_radius_meters = 100 where id = 'gyeongbokgung-east-north-9' and (lat is distinct from 37.5829470 or lng is distinct from 126.9784982 or trigger_radius_meters is distinct from 100);
-- 나길동 지도 대조 배치2 그룹 B (범어사 경내 13스팟) 교정안 — DB 미실행, 검토 후 적용
-- 근거: OSM 건물 폴리곤 중심점 (api.openstreetmap.org map bbox 129.0660,35.2820,129.0715,35.2865)
--       기준점 대조: 조계문/보제루/대웅전/비로전/삼층석탑 OSM 중심점이 교정 완료값과 0.3~1.8m 이내 일치
-- verified: OSM name 태그 건물 폴리곤 / representative: 조사전(무명 건물+공식 배치도), 범어사 계곡(하천선 대표점)
-- 멱등: id 기준 절대값 UPDATE (재실행 안전)

-- 천왕문 = OSM 사천왕문 way 375861194
update public.heritage_spots set lat = 35.283746, lng = 129.069330, trigger_radius_meters = 40 where id = 'beomeosa-entrance-3';
update public.heritage_spots set lat = 35.283746, lng = 129.069330, trigger_radius_meters = 40 where id = 'busan-beomeosa-3';
-- 불이문 = OSM way 375861192
update public.heritage_spots set lat = 35.283774, lng = 129.069036, trigger_radius_meters = 40 where id = 'beomeosa-entrance-4';
-- 종루 = OSM way 787546576
update public.heritage_spots set lat = 35.284084, lng = 129.068690, trigger_radius_meters = 40 where id = 'beomeosa-entrance-6';
-- 관음전 = OSM way 375861186
update public.heritage_spots set lat = 35.284103, lng = 129.068196, trigger_radius_meters = 40 where id = 'beomeosa-entrance-8';
-- 미륵전 = OSM way 375863686
update public.heritage_spots set lat = 35.284195, lng = 129.068495, trigger_radius_meters = 40 where id = 'beomeosa-entrance-10';
-- 팔상·독성·나한전 = 한 건물, OSM way 375861191 (name=팔상전, name:en=Palsang, Dokseong, Nahanjeon Halls)
update public.heritage_spots set lat = 35.283504, lng = 129.067867, trigger_radius_meters = 25 where id = 'beomeosa-pagoda-4';
update public.heritage_spots set lat = 35.283504, lng = 129.067867, trigger_radius_meters = 25 where id = 'beomeosa-pagoda-5';
update public.heritage_spots set lat = 35.283504, lng = 129.067867, trigger_radius_meters = 25 where id = 'beomeosa-pagoda-6';
update public.heritage_spots set lat = 35.283504, lng = 129.067867, trigger_radius_meters = 25 where id = 'busan-beomeosa-7';
-- 산령각 = OSM way 375863688
update public.heritage_spots set lat = 35.283636, lng = 129.067838, trigger_radius_meters = 40 where id = 'beomeosa-pagoda-7';
-- 조사전 (representative): OSM 무명 건물 way 375861187 중심점.
--   공식 전각안내도(beomeo.kr/about/sub8.php, map1.jpg)에서 조사전은 관음전 동쪽·금어선원 북쪽 인접 건물이며
--   그 위치의 OSM 건물은 이 폴리곤뿐. 이름 태그가 없어 verified 아님, 반경 50m로 인접 후보(way 375861197, 중심 24m)까지 포함.
update public.heritage_spots set lat = 35.284552, lng = 129.068478, trigger_radius_meters = 50 where id = 'beomeosa-pagoda-8';
-- 범어사 계곡 (representative, 구간형): OSM 하천 way 475761837(온천천 상류=범어천) 노드 35.285226,129.069582.
--   경내 북동쪽 계곡 구간 대표점, 반경 150m가 북쪽 다리(35.2857,129.0691)·동쪽 주차장 접근 구간(35.284738,129.069994)까지 포함.
update public.heritage_spots set lat = 35.285226, lng = 129.069582, trigger_radius_meters = 150 where id = 'busan-beomeosa-9';
-- 나길동 지도 대조 배치2 그룹 C 교정안 (미실행, 검토용)
-- verified/representative만 포함. 좌표+trigger_radius_meters만 멱등 UPDATE.
-- beomeosa-geumjeongsan 구간형: OSM 탐방로 웨이 노드를 구간 대표점으로 사용
update public.heritage_spots set lat=35.2816505, lng=129.0673785, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-2'; -- 범어사 계곡, representative, OSM way 375138977 노드(범어사~북문 탐방로 초입), 이동 430m
update public.heritage_spots set lat=35.2785241, lng=129.0630047, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-3'; -- 북문 가는 숲길, representative, OSM way 375138977 중간 노드, 이동 1024m
update public.heritage_spots set lat=35.2778153, lng=129.054979, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-5'; -- 성곽길, representative, OSM way 995149599 노드(북문~금샘 구간), 이동 1578m
update public.heritage_spots set lat=35.2808447, lng=129.0526853, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-6'; -- 고당봉 오름길, representative, OSM way 818685701 노드(정상 동쪽 오름 구간), 이동 1354m
update public.heritage_spots set lat=35.2801431, lng=129.0472823, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-9'; -- 금정산성 서문 방향 능선, representative, OSM way 132051240 노드(고당봉 서쪽 능선), 이동 1060m
update public.heritage_spots set lat=35.2810496, lng=129.0662563, trigger_radius_meters=150 where id='beomeosa-geumjeongsan-10'; -- 범어사 하산길 전망, representative, OSM way 375138977 노드(하산 탐방로 범어사 방면), 이동 930m
-- busan-gamcheon 일반명 재정의 제안 (명칭/설명 수정은 별도 승인 필요, 여기서는 좌표만)
update public.heritage_spots set lat=35.0988291, lng=129.0085476, trigger_radius_meters=100 where id='busan-gamcheon-8'; -- 마을 전경 전망 -> 별마루 전망대(감내 별마루체육센터 옥상) 재정의, representative, OSM node 13887485948, 이동 294m
update public.heritage_spots set lat=35.097312, lng=129.010041, trigger_radius_meters=100 where id='busan-gamcheon-9'; -- 마을 야경 전망 -> 감천문화마을 전망 포인트 재정의, representative, 이동 146m
update public.heritage_spots set lat=35.09653, lng=129.01003, trigger_radius_meters=80 where id='busan-gamcheon-10'; -- 바다 전망 카페 계단 -> 커피잇집(옥천로 115) 재정의, representative, 이동 116m
-- busan-yeongdo
update public.heritage_spots set lat=35.09453882, lng=129.0387524, trigger_radius_meters=150 where id='busan-yeongdo-3'; -- 봉래동 물양장, representative, 영도관광안내센터(봉래나루로 79, 안내소위치명 봉래동 물양장) 공공데이터 좌표, 이동 410m, 반경 200->150
-- bts-busan
update public.heritage_spots set lat=35.1671352, lng=129.0588416, trigger_radius_meters=120 where id='bts-busan-3'; -- 부산시민공원 뷔로드, representative, OSM 시민마루 way 1335350969 중심(남문->시민마루 오른쪽 길), 이동 169m
update public.heritage_spots set lat=35.138745, lng=129.080266, trigger_radius_meters=60 where id='bts-busan-4'; -- 지밀레니얼 카페, verified, 진남로 135 공공데이터 좌표, 이동 15m
update public.heritage_spots set lat=35.207674, lng=129.039815, trigger_radius_meters=60 where id='bts-busan-8'; -- 만덕 레고마을, verified 유지(은행나무로23번길 40), 이동 0m
-- 미확정 유지 (SQL 없음): busan-gamcheon-3 골목 미로, busan-gamcheon-7 벽화 골목 거리
-- batch2 group D: sancheong-donguibogam / sancheong-daewonsa (교정안, 미실행)
-- verified/representative만, 좌표+trigger_radius_meters만, 멱등 UPDATE
-- sancheong-donguibogam-1 동의폭포·불로문 representative: 대표점=정문 주차장(공공데이터 좌표 35.4415,127.8295), 폭포·불로문은 정문 주차장 앞/맞은편
update public.heritage_spots set lat = 35.4415, lng = 127.8295, trigger_radius_meters = 120 where id = 'sancheong-donguibogam-1' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam-5 약초관·풍차전망대 representative: 대표점=풍차전망대(풍차카페) 건물, 약초관은 풍차 가는 길 인접
update public.heritage_spots set lat = 35.439879, lng = 127.825261, trigger_radius_meters = 120 where id = 'sancheong-donguibogam-5' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam-7 한방기체험장 representative: 대표점=동의전(기체험장 중심 전각, wikimapia 35°26'15"N 127°49'34"E)
update public.heritage_spots set lat = 35.4375, lng = 127.826111, trigger_radius_meters = 100 where id = 'sancheong-donguibogam-7' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam-9 한방미로공원 verified: 이름 일치 장소 좌표
update public.heritage_spots set lat = 35.439035, lng = 127.825744, trigger_radius_meters = 100 where id = 'sancheong-donguibogam-9' and course_id = 'sancheong-donguibogam';
commit;
-- 실행 후 검증: 교정 대상 36스팟 현재값
select id, name, lat, lng, trigger_radius_meters from public.heritage_spots
where id in ('jeonnam-seonamsa-2','jeonnam-seonamsa-3','jeonnam-seonamsa-4','jeonnam-seonamsa-5','jeonnam-seonamsa-6','gyeongbokgung-east-north-9',
'beomeosa-entrance-3','beomeosa-entrance-4','beomeosa-entrance-6','beomeosa-entrance-8','beomeosa-entrance-10',
'beomeosa-pagoda-4','beomeosa-pagoda-5','beomeosa-pagoda-6','beomeosa-pagoda-7','beomeosa-pagoda-8',
'busan-beomeosa-3','busan-beomeosa-7','busan-beomeosa-9',
'beomeosa-geumjeongsan-2','beomeosa-geumjeongsan-3','beomeosa-geumjeongsan-5','beomeosa-geumjeongsan-6','beomeosa-geumjeongsan-9','beomeosa-geumjeongsan-10',
'busan-gamcheon-8','busan-gamcheon-9','busan-gamcheon-10','busan-yeongdo-3','bts-busan-3','bts-busan-4','bts-busan-8',
'sancheong-donguibogam-1','sancheong-donguibogam-5','sancheong-donguibogam-7','sancheong-donguibogam-9')
order by course_id, order_num;
-- 동일 좌표 중복 점검(팔상·독성·나한 동일 건물 공유는 정상)
select course_id, lat, lng, count(*) from public.heritage_spots
where course_id in ('beomeosa-entrance','beomeosa-pagoda','busan-beomeosa','jeonnam-seonamsa')
group by course_id, lat, lng having count(*) > 1;
