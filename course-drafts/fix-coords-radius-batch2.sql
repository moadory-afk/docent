-- 반경유지 지도보정 배치2 (2026-12-17)
-- 후보 54개 중 채택 16개. 반경 변경 없음. 멱등 UPDATE.
-- 보고서: 반경유지-지도보정-배치2-2026-12-17.md
begin;

-- 이사재 59.3m, 국가유산 공간정보 https://gotda.co.kr/s/sancheong-isajae (반경 60m, 적용 전 확인 권장)
update public.heritage_spots set lat=35.276539, lng=127.935152 where id='sancheong-namsa-6';
-- 보조선사 창성탑비 16.1m, 국가유산청 문화재공간정보 https://gotda.co.kr/s/jangheung-borimsa-bojoseonsatabbi
update public.heritage_spots set lat=34.808265, lng=126.897365 where id='jangheung-borimsa-7';
-- 고인돌박물관 12.7m, OSM 건물 중심 https://mapcarta.com/W1524923460
update public.heritage_spots set lat=35.44169, lng=126.65254 where id='gochang-ungok-1';
-- 시문학파기념관 12.4m, 지도 장소점 https://exa.ai/library/place/mhzwg4pwz5q
update public.heritage_spots set lat=34.642244, lng=126.765955 where id='gangjin-eup-1';
-- 화천향교 12.1m, 국가유산청 문화재공간정보 https://gotda.co.kr/s/hwacheonhyanggyo
update public.heritage_spots set lat=38.105695, lng=127.698013 where id='hwacheon-sancheoneo-2';
-- 꽃지해변 8.0m, TourAPI https://forestplanet.com/tour/577435
update public.heritage_spots set lat=36.501366, lng=126.334664 where id='taean-kkotji-6';
-- 천황탐방지원센터 7.5m, OSM node https://mapcarta.com/ko/N11072513478
update public.heritage_spots set lat=34.77532, lng=126.72166 where id='yeongam-wolchulsan-1';
-- 최참판댁 6.4m, OSM 건물 중심 https://mapcarta.com/ko/W796155653
update public.heritage_spots set lat=35.15556, lng=127.68798 where id='hadong-agyang-5';
-- 화천물레방아공원 4.7m, 지도 장소점 https://exa.ai/library/place/64293hb1r0d
update public.heritage_spots set lat=38.109315, lng=127.704299 where id='hwacheon-sancheoneo-7';
-- 중앙역 입구 4.6m, TourAPI https://forestplanet.com/tour/580426
update public.heritage_spots set lat=37.707173, lng=128.71884 where id='pyeongchang-haneul-1';
-- 모락모락마을 4.2m, TourAPI https://forestplanet.com/tour/599557
update public.heritage_spots set lat=37.41003, lng=128.155072 where id='hoengseong-anheung-1';
-- 섬호정 4.1m, 지도 장소정보 https://exa.ai/library/place/h42xj4w0vl4
update public.heritage_spots set lat=35.069468, lng=127.742777 where id='hadong-songnim-3';
-- 다산박물관 4.1m, TourAPI https://forestplanet.com/tour/579613
update public.heritage_spots set lat=34.576447, lng=126.749970 where id='gangjin-dasan-1';
-- 풍수원성당 2.9m, OSM 건물 중심 https://mapcarta.com/W1055946406
update public.heritage_spots set lat=37.52921, lng=127.81873 where id='hoengseong-pungsuwon-3';
-- 꽃지해안공원 노을 조망점 2.8m, TourAPI https://forestplanet.com/tour/577436
update public.heritage_spots set lat=36.495325, lng=126.336594 where id='taean-kkotji-8';
-- 운곡습지 홍보관·생태공원 2.6m, 공공데이터 https://qbh.purpleo.kr/article/262825
update public.heritage_spots set lat=35.469319, lng=126.654016 where id='gochang-ungok-10';

commit;

-- 실행 후 검증: 16행, 아래 좌표와 일치해야 한다
select id, course_id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where id in ('sancheong-namsa-6','jangheung-borimsa-7','gochang-ungok-1','gangjin-eup-1','hwacheon-sancheoneo-2','taean-kkotji-6','yeongam-wolchulsan-1','hadong-agyang-5','hwacheon-sancheoneo-7','pyeongchang-haneul-1','hoengseong-anheung-1','hadong-songnim-3','gangjin-dasan-1','hoengseong-pungsuwon-3','taean-kkotji-8','gochang-ungok-10')
order by id;
