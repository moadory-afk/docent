-- 나길동 지도 대조 배치1 교정 SQL (2026-12-17) — 실행 전 검토용, 멱등
-- 대상 39스팟: verified 후보 14, representative 13, 미확정 유지 12(SQL 미반영)
-- coord_status 필드는 아직 DB에 없어 넣지 않음(좌표·반경만). 상태 분류는 보고서 참조.
-- 보고서: 지도대조-배치1-2026-12-17.md

-- 검증(실행 전)
select id, course_id, order_num, name, lat, lng, trigger_radius_meters from public.heritage_spots where id in ('andong-yekki-1', 'andong-yekki-2', 'andong-yekki-3', 'andong-yekki-4', 'andong-yekki-5', 'andong-yekki-6', 'andong-yekki-7', 'andong-yekki-8', 'andong-yekki-9', 'hamyang-gaepyeong-1', 'hamyang-gaepyeong-3', 'hamyang-gaepyeong-4', 'hamyang-gaepyeong-5', 'hamyang-gaepyeong-6', 'hamyang-gaepyeong-7', 'hamyang-gaepyeong-9', 'hamyang-gaepyeong-10', 'miryang-pyeochungsa-1', 'miryang-pyeochungsa-2', 'miryang-pyeochungsa-3', 'miryang-pyeochungsa-4', 'miryang-pyeochungsa-5', 'miryang-pyeochungsa-7', 'miryang-pyeochungsa-8', 'miryang-pyeochungsa-10', 'geochang-changpowon-2', 'geochang-changpowon-3', 'geochang-changpowon-4', 'geochang-changpowon-5', 'geochang-changpowon-6', 'geochang-changpowon-7', 'geochang-changpowon-8', 'hamyang-sangnim-1', 'hamyang-sangnim-2', 'hamyang-sangnim-3', 'hamyang-sangnim-4', 'hamyang-sangnim-5', 'hamyang-sangnim-6', 'hamyang-sangnim-10') order by course_id, order_num;

-- andong-yekki-6 예끼마을 벽화 골목 [representative] 이동 109m 반경 100m 출처 https://exa.ai/library/place/b7vd8grw143
update public.heritage_spots set lat = 36.698158, lng = 128.813425, trigger_radius_meters = 100 where id = 'andong-yekki-6' and course_id = 'andong-yekki' and (lat is distinct from 36.698158 or lng is distinct from 128.813425 or trigger_radius_meters is distinct from 100);
-- andong-yekki-7 선성수상길 [representative] 이동 408m 반경 80m 출처 https://www.openstreetmap.org/way/1209909113
update public.heritage_spots set lat = 36.6981253, lng = 128.8147227, trigger_radius_meters = 80 where id = 'andong-yekki-7' and course_id = 'andong-yekki' and (lat is distinct from 36.6981253 or lng is distinct from 128.8147227 or trigger_radius_meters is distinct from 80);
-- andong-yekki-8 수상길 쉼터 [representative] 이동 567m 반경 100m 출처 https://www.openstreetmap.org/way/1209909113
update public.heritage_spots set lat = 36.6970145, lng = 128.8199665, trigger_radius_meters = 100 where id = 'andong-yekki-8' and course_id = 'andong-yekki' and (lat is distinct from 36.6970145 or lng is distinct from 128.8199665 or trigger_radius_meters is distinct from 100);
-- andong-yekki-9 안동호반자연휴양림 [verified] 이동 4m 반경 150m 출처 https://www.data.go.kr/data/15013111/standard.do
update public.heritage_spots set lat = 36.70343807, lng = 128.8288547, trigger_radius_meters = 150 where id = 'andong-yekki-9' and course_id = 'andong-yekki' and (lat is distinct from 36.70343807 or lng is distinct from 128.8288547 or trigger_radius_meters is distinct from 150);
-- hamyang-gaepyeong-1 일두홍보관 [verified] 이동 61m 반경 50m 출처 https://tht.purpleo.kr/article/912
update public.heritage_spots set lat = 35.566484, lng = 127.768574, trigger_radius_meters = 50 where id = 'hamyang-gaepyeong-1' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.566484 or lng is distinct from 127.768574 or trigger_radius_meters is distinct from 50);
-- hamyang-gaepyeong-3 하동정씨고가 [verified] 이동 39m 반경 50m 출처 https://gotda.co.kr/s/hamyanggaepyeongrihadongjeongssigoga
update public.heritage_spots set lat = 35.566734, lng = 127.767222, trigger_radius_meters = 50 where id = 'hamyang-gaepyeong-3' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.566734 or lng is distinct from 127.767222 or trigger_radius_meters is distinct from 50);
-- hamyang-gaepyeong-4 오담고택 [verified] 이동 94m 반경 50m 출처 https://gotda.co.kr/s/hamyangodamgotaeg
update public.heritage_spots set lat = 35.566581, lng = 127.766902, trigger_radius_meters = 50 where id = 'hamyang-gaepyeong-4' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.566581 or lng is distinct from 127.766902 or trigger_radius_meters is distinct from 50);
-- hamyang-gaepyeong-5 노참판댁 [verified] 이동 43m 반경 50m 출처 https://gotda.co.kr/s/hamyang-nochampandaeg-goga
update public.heritage_spots set lat = 35.565195, lng = 127.769612, trigger_radius_meters = 50 where id = 'hamyang-gaepyeong-5' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.565195 or lng is distinct from 127.769612 or trigger_radius_meters is distinct from 50);
-- hamyang-gaepyeong-6 솔송주문화관 [verified] 이동 30m 반경 50m 출처 https://forestplanet.com/tour/595495
update public.heritage_spots set lat = 35.565787, lng = 127.768469, trigger_radius_meters = 50 where id = 'hamyang-gaepyeong-6' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.565787 or lng is distinct from 127.768469 or trigger_radius_meters is distinct from 50);
-- hamyang-gaepyeong-7 돌담길 [representative] 이동 76m 반경 150m 출처 https://forestplanet.com/tour/572925
update public.heritage_spots set lat = 35.565814, lng = 127.767372, trigger_radius_meters = 150 where id = 'hamyang-gaepyeong-7' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.565814 or lng is distinct from 127.767372 or trigger_radius_meters is distinct from 150);
-- hamyang-gaepyeong-9 명성당 [representative] 이동 0m 반경 60m 출처 https://www.openstreetmap.org/way/1166004351
update public.heritage_spots set lat = 35.5489, lng = 127.7836, trigger_radius_meters = 60 where id = 'hamyang-gaepyeong-9' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.5489 or lng is distinct from 127.7836 or trigger_radius_meters is distinct from 60);
-- hamyang-gaepyeong-10 사당·소나무숲 [representative] 이동 0m 반경 80m 출처 https://www.openstreetmap.org/way/1166004351
update public.heritage_spots set lat = 35.5493, lng = 127.784, trigger_radius_meters = 80 where id = 'hamyang-gaepyeong-10' and course_id = 'hamyang-gaepyeong' and (lat is distinct from 35.5493 or lng is distinct from 127.784 or trigger_radius_meters is distinct from 80);
-- miryang-pyeochungsa-1 수충루 [verified] 이동 22m 반경 40m 출처 https://www.openstreetmap.org/way/1283225360
update public.heritage_spots set lat = 35.532094, lng = 128.959125, trigger_radius_meters = 40 where id = 'miryang-pyeochungsa-1' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.532094 or lng is distinct from 128.959125 or trigger_radius_meters is distinct from 40);
-- miryang-pyeochungsa-2 밀양 표충서원 [verified] 이동 70m 반경 50m 출처 https://www.openstreetmap.org/way/791972275
update public.heritage_spots set lat = 35.532815, lng = 128.959166, trigger_radius_meters = 50 where id = 'miryang-pyeochungsa-2' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.532815 or lng is distinct from 128.959166 or trigger_radius_meters is distinct from 50);
-- miryang-pyeochungsa-3 표충사당 [verified] 이동 89m 반경 50m 출처 https://www.openstreetmap.org/way/791972274
update public.heritage_spots set lat = 35.533150, lng = 128.959401, trigger_radius_meters = 50 where id = 'miryang-pyeochungsa-3' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.533150 or lng is distinct from 128.959401 or trigger_radius_meters is distinct from 50);
-- miryang-pyeochungsa-4 표충사 유물관·박물관 [verified] 이동 78m 반경 60m 출처 https://www.openstreetmap.org/way/660266784
update public.heritage_spots set lat = 35.533038, lng = 128.959750, trigger_radius_meters = 60 where id = 'miryang-pyeochungsa-4' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.533038 or lng is distinct from 128.959750 or trigger_radius_meters is distinct from 60);
-- miryang-pyeochungsa-5 사천왕문 [verified] 이동 33m 반경 40m 출처 https://www.openstreetmap.org/way/1283225361
update public.heritage_spots set lat = 35.532725, lng = 128.959847, trigger_radius_meters = 40 where id = 'miryang-pyeochungsa-5' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.532725 or lng is distinct from 128.959847 or trigger_radius_meters is distinct from 40);
-- miryang-pyeochungsa-7 팔상전 [verified] 이동 91m 반경 40m 출처 https://gotda.co.kr/s/milyang-pyochungsa-palsangjeon
update public.heritage_spots set lat = 35.532722, lng = 128.960858, trigger_radius_meters = 40 where id = 'miryang-pyeochungsa-7' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.532722 or lng is distinct from 128.960858 or trigger_radius_meters is distinct from 40);
-- miryang-pyeochungsa-8 명부전·관음전 [representative] 이동 155m 반경 50m 출처 https://gotda.co.kr/s/milyang-pyochungsa-myeongbujeon
update public.heritage_spots set lat = 35.53250, lng = 128.96150, trigger_radius_meters = 50 where id = 'miryang-pyeochungsa-8' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.53250 or lng is distinct from 128.96150 or trigger_radius_meters is distinct from 50);
-- miryang-pyeochungsa-10 만일루 [verified] 이동 121m 반경 40m 출처 https://gotda.co.kr/s/milyang-pyochungsa-manilru
update public.heritage_spots set lat = 35.533091, lng = 128.960391, trigger_radius_meters = 40 where id = 'miryang-pyeochungsa-10' and course_id = 'miryang-pyeochungsa' and (lat is distinct from 35.533091 or lng is distinct from 128.960391 or trigger_radius_meters is distinct from 40);
-- geochang-changpowon-2 열대식물원 [representative] 이동 0m 반경 60m 출처 https://www.geochang.go.kr/01415/01425.web
update public.heritage_spots set lat = 35.6550, lng = 127.9395, trigger_radius_meters = 60 where id = 'geochang-changpowon-2' and course_id = 'geochang-changpowon' and (lat is distinct from 35.6550 or lng is distinct from 127.9395 or trigger_radius_meters is distinct from 60);
-- geochang-changpowon-3 자연에너지학습관 [representative] 이동 232m 반경 150m 출처 https://www.geochang.go.kr/01415/01425.web
update public.heritage_spots set lat = 35.6533, lng = 127.9406, trigger_radius_meters = 150 where id = 'geochang-changpowon-3' and course_id = 'geochang-changpowon' and (lat is distinct from 35.6533 or lng is distinct from 127.9406 or trigger_radius_meters is distinct from 150);
-- geochang-changpowon-5 꽃창포습지 [representative] 이동 534m 반경 150m 출처 https://www.geochang.go.kr/01415/01425.web
update public.heritage_spots set lat = 35.6526, lng = 127.9419, trigger_radius_meters = 150 where id = 'geochang-changpowon-5' and course_id = 'geochang-changpowon' and (lat is distinct from 35.6526 or lng is distinct from 127.9419 or trigger_radius_meters is distinct from 150);
-- geochang-changpowon-6 연꽃원·수련원 [representative] 이동 681m 반경 150m 출처 https://www.geochang.go.kr/01415/01425.web
update public.heritage_spots set lat = 35.6500, lng = 127.9417, trigger_radius_meters = 150 where id = 'geochang-changpowon-6' and course_id = 'geochang-changpowon' and (lat is distinct from 35.6500 or lng is distinct from 127.9417 or trigger_radius_meters is distinct from 150);
-- geochang-changpowon-7 황강 수변 산책로 [representative] 이동 964m 반경 150m 출처 https://www.openstreetmap.org/way/1008777551
update public.heritage_spots set lat = 35.6520, lng = 127.9435, trigger_radius_meters = 150 where id = 'geochang-changpowon-7' and course_id = 'geochang-changpowon' and (lat is distinct from 35.6520 or lng is distinct from 127.9435 or trigger_radius_meters is distinct from 150);
-- hamyang-sangnim-1 상림 안내소 [verified] 이동 42m 반경 40m 출처 https://tht.purpleo.kr/article/910
update public.heritage_spots set lat = 35.523732, lng = 127.721833, trigger_radius_meters = 40 where id = 'hamyang-sangnim-1' and course_id = 'hamyang-sangnim' and (lat is distinct from 35.523732 or lng is distinct from 127.721833 or trigger_radius_meters is distinct from 40);
-- hamyang-sangnim-10 최치원역사공원 [representative] 이동 181m 반경 120m 출처 https://exa.ai/library/place/mvr060gkscx
update public.heritage_spots set lat = 35.525335, lng = 127.721789, trigger_radius_meters = 120 where id = 'hamyang-sangnim-10' and course_id = 'hamyang-sangnim' and (lat is distinct from 35.525335 or lng is distinct from 127.721789 or trigger_radius_meters is distinct from 120);

-- 검증(실행 후): 교정 대상 좌표·반경 확인
select id, course_id, order_num, name, lat, lng, trigger_radius_meters from public.heritage_spots where id in ('andong-yekki-1', 'andong-yekki-2', 'andong-yekki-3', 'andong-yekki-4', 'andong-yekki-5', 'andong-yekki-6', 'andong-yekki-7', 'andong-yekki-8', 'andong-yekki-9', 'hamyang-gaepyeong-1', 'hamyang-gaepyeong-3', 'hamyang-gaepyeong-4', 'hamyang-gaepyeong-5', 'hamyang-gaepyeong-6', 'hamyang-gaepyeong-7', 'hamyang-gaepyeong-9', 'hamyang-gaepyeong-10', 'miryang-pyeochungsa-1', 'miryang-pyeochungsa-2', 'miryang-pyeochungsa-3', 'miryang-pyeochungsa-4', 'miryang-pyeochungsa-5', 'miryang-pyeochungsa-7', 'miryang-pyeochungsa-8', 'miryang-pyeochungsa-10', 'geochang-changpowon-2', 'geochang-changpowon-3', 'geochang-changpowon-4', 'geochang-changpowon-5', 'geochang-changpowon-6', 'geochang-changpowon-7', 'geochang-changpowon-8', 'hamyang-sangnim-1', 'hamyang-sangnim-2', 'hamyang-sangnim-3', 'hamyang-sangnim-4', 'hamyang-sangnim-5', 'hamyang-sangnim-6', 'hamyang-sangnim-10') order by course_id, order_num;
-- 동일좌표 중복 점검(0행 기대)
select course_id, lat, lng, count(*) from public.heritage_spots group by course_id, lat, lng having count(*) > 1;
