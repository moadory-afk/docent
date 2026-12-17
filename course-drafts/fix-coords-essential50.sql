-- 나길동 런칭 필수 50개 스팟 좌표 교정 (2026-12-17)
-- 근거: 좌표-교정-필수50-2026-12-17.md 수정보고서
-- 교정 11개 스팟 + 선암사 region_category 오분류 수정. 멱등(재실행 안전).

-- 실행 전 확인
select id, course_id, order_num, name, lat, lng, trigger_radius_meters, address
from public.heritage_spots
where id in (
  'busan-gwangalli-4','busan-gwangalli-5','busan-gwangalli-6','busan-gwangalli-7',
  'busan-gwangalli-8','busan-gwangalli-9','busan-gwangalli-10',
  'gangjin-cheongja-8','hwacheon-peace-dam-4','hwacheon-peace-dam-5','hwacheon-peace-dam-8'
)
order by course_id, order_num;

select id, title, region, region_category, address
from public.courses
where id = 'jeonnam-seonamsa';

-- 광안리·민락 (반경 40m)
-- 광안해변공원: TourAPI 민락해변공원 좌표, 약 99m 서쪽 이동
update public.heritage_spots set lat = 35.155399, lng = 129.12342
where id = 'busan-gwangalli-4' and course_id = 'busan-gwangalli';
-- 밀락더마켓: TourAPI (민락수변로17번길 56), 약 129m 남서 이동
update public.heritage_spots set lat = 35.15422, lng = 129.127037
where id = 'busan-gwangalli-5' and course_id = 'busan-gwangalli';
-- 민락수변공원: 한국관광공사 데이터 공원 중심점 (민락수변로 129), 약 276m 동쪽 이동
update public.heritage_spots set lat = 35.154538, lng = 129.133027
where id = 'busan-gwangalli-6' and course_id = 'busan-gwangalli';
-- 민락회타운: 공공데이터·주소(민락수변로 1) 좌표, 약 700m 서쪽 이동 (기존 좌표 오류)
update public.heritage_spots set lat = 35.155559, lng = 129.123821
where id = 'busan-gwangalli-7' and course_id = 'busan-gwangalli';
-- 민락항: 해양수산부 여행지 데이터 (민락수변로 92 육상 접근점), 약 350m 남쪽 이동
update public.heritage_spots set lat = 35.154363, lng = 129.130192
where id = 'busan-gwangalli-8' and course_id = 'busan-gwangalli';
-- 수영강·민락교: 전국교량표준데이터 민락교 시작점 (민락 쪽 다리 입구), 약 256m 북동 이동
update public.heritage_spots set lat = 35.160389, lng = 129.129248
where id = 'busan-gwangalli-9' and course_id = 'busan-gwangalli';
-- 수영사적공원: TourAPI (수영성로 43), 약 330m 남서 이동
update public.heritage_spots set lat = 35.170654, lng = 129.114474
where id = 'busan-gwangalli-10' and course_id = 'busan-gwangalli';

-- 강진 청자촌 (반경 50m)
-- 강진청자판매장: OSM 건물점, 약 80m 동남 이동 + 주소 정정 (청자촌길 33 -> 42-6, 강진군청)
update public.heritage_spots
set lat = 34.5071266, lng = 126.8022491, address = '전라남도 강진군 대구면 청자촌길 42-6'
where id = 'gangjin-cheongja-8' and course_id = 'gangjin-cheongja';

-- 화천 평화의댐 (반경 60m)
-- 평화의댐 물문화관: TourAPI 좌표, 약 90m 북쪽 이동
-- (기존값은 공공데이터 '세계평화의종' 좌표와 동일해 혼선으로 판단)
update public.heritage_spots set lat = 38.213665, lng = 127.846159
where id = 'hwacheon-peace-dam-4' and course_id = 'hwacheon-peace-dam';
-- 세계평화의종: 공공데이터 좌표 (동촌리 2921-6), 약 75m 남서 이동
update public.heritage_spots set lat = 38.212859, lng = 127.846062
where id = 'hwacheon-peace-dam-5' and course_id = 'hwacheon-peace-dam';
-- 평화의댐 오토캠핑장 호반: 캠핑 공공데이터 중심점, 약 225m 남쪽 이동
update public.heritage_spots set lat = 38.206529, lng = 127.850107
where id = 'hwacheon-peace-dam-8' and course_id = 'hwacheon-peace-dam';

-- 선암사 지역 오분류 수정: busan -> 전라 (전남 순천, 앱 표준 분류 기준)
update public.courses set region_category = '전라'
where id = 'jeonnam-seonamsa';

-- 실행 후 검증 (교정값과 일치해야 함)
select id, course_id, order_num, name, lat, lng, trigger_radius_meters, address
from public.heritage_spots
where id in (
  'busan-gwangalli-4','busan-gwangalli-5','busan-gwangalli-6','busan-gwangalli-7',
  'busan-gwangalli-8','busan-gwangalli-9','busan-gwangalli-10',
  'gangjin-cheongja-8','hwacheon-peace-dam-4','hwacheon-peace-dam-5','hwacheon-peace-dam-8'
)
order by course_id, order_num;

select id, title, region, region_category, address
from public.courses
where id = 'jeonnam-seonamsa';
