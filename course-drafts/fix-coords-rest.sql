-- 나길동 나머지 코스 좌표 교정 통합 SQL (2026-12-17)
-- B1~B4 그룹 파일 병합본. 각 그룹 실행 전/후 검증 SELECT 포함, 멱등.
-- 주의: B3 법성포 대표점 대체 구간과 반경 확대 2부는 실행 전 결정 필요(보고서 잔여-교정-2026-12-17.md 참조).

-- ===== fix-coords-rest-b1.sql =====
-- 나길동 잔여 B1 좌표 교정안 (2026-12-17) — 실행 전 검토용, 멱등 UPDATE
-- 교정 36건, 미확정 반경 확대 87건, 순서 변경 없음
-- 검증(실행 전)
select id, course_id, order_num, name, lat, lng, trigger_radius_meters, address from public.heritage_spots where id in ('andong-hahoe-2', 'andong-hahoe-3', 'andong-hahoe-5', 'andong-hahoe-7', 'andong-hahoe-8', 'andong-hahoe-9', 'andong-wolyeonggyo-3', 'andong-wolyeonggyo-4', 'andong-wolyeonggyo-5', 'andong-wolyeonggyo-6', 'andong-wolyeonggyo-7', 'andong-wolyeonggyo-8', 'andong-yekki-1', 'andong-yekki-2', 'andong-yekki-3', 'andong-yekki-4', 'andong-yekki-5', 'andong-yekki-6', 'andong-yekki-7', 'andong-yekki-8', 'andong-yekki-9', 'geochang-changpowon-1', 'geochang-changpowon-2', 'geochang-changpowon-3', 'geochang-changpowon-4', 'geochang-changpowon-5', 'geochang-changpowon-6', 'geochang-changpowon-7', 'geochang-changpowon-8', 'geochang-eupnae-4', 'geochang-eupnae-7', 'geochang-eupnae-8', 'geochang-suseungdae-1', 'geochang-suseungdae-2', 'geochang-suseungdae-3', 'geochang-suseungdae-4', 'geochang-suseungdae-5', 'geochang-suseungdae-6', 'geochang-suseungdae-7', 'geochang-suseungdae-8', 'goseong-danghangpo-2', 'goseong-danghangpo-3', 'goseong-danghangpo-4', 'goseong-danghangpo-6', 'goseong-danghangpo-7', 'goseong-danghangpo-8', 'goseong-danghangpo-9', 'goseong-sangjokam-1', 'goseong-sangjokam-2', 'goseong-sangjokam-4', 'goseong-sangjokam-5', 'goseong-sangjokam-6', 'goseong-sangjokam-8', 'goseong-songhakdong-1', 'goseong-songhakdong-10', 'goseong-songhakdong-2', 'goseong-songhakdong-3', 'goseong-songhakdong-4', 'goseong-songhakdong-5', 'goseong-songhakdong-6', 'goseong-songhakdong-7', 'goseong-songhakdong-8', 'goseong-songhakdong-9', 'hadong-agyang-1', 'hadong-agyang-10', 'hadong-agyang-2', 'hadong-agyang-3', 'hadong-agyang-4', 'hadong-agyang-6', 'hadong-agyang-7', 'hadong-agyang-8', 'hadong-agyang-9', 'hadong-hwagae-1', 'hadong-hwagae-10', 'hadong-hwagae-2', 'hadong-hwagae-3', 'hadong-hwagae-4', 'hadong-hwagae-5', 'hadong-hwagae-6', 'hadong-hwagae-7', 'hadong-hwagae-8', 'hadong-hwagae-9', 'hadong-songnim-4', 'hadong-songnim-5', 'hadong-songnim-6', 'hadong-songnim-8', 'hamyang-gaepyeong-1', 'hamyang-gaepyeong-10', 'hamyang-gaepyeong-3', 'hamyang-gaepyeong-4', 'hamyang-gaepyeong-5', 'hamyang-gaepyeong-6', 'hamyang-gaepyeong-7', 'hamyang-gaepyeong-9', 'hamyang-hwarimdong-3', 'hamyang-hwarimdong-5', 'hamyang-hwarimdong-6', 'hamyang-sangnim-1', 'hamyang-sangnim-10', 'hamyang-sangnim-2', 'hamyang-sangnim-3', 'hamyang-sangnim-4', 'hamyang-sangnim-5', 'hamyang-sangnim-6', 'hamyang-sangnim-7', 'hamyang-sangnim-8', 'hamyang-sangnim-9', 'miryang-eoreumgol-1', 'miryang-eoreumgol-4', 'miryang-eoreumgol-5', 'miryang-eoreumgol-8', 'miryang-pyeochungsa-1', 'miryang-pyeochungsa-10', 'miryang-pyeochungsa-2', 'miryang-pyeochungsa-3', 'miryang-pyeochungsa-4', 'miryang-pyeochungsa-5', 'miryang-pyeochungsa-6', 'miryang-pyeochungsa-7', 'miryang-pyeochungsa-8', 'miryang-pyeochungsa-9', 'miryang-yeongnamru-5', 'miryang-yeongnamru-7') order by course_id, order_num;

-- 좌표 교정
-- andong-hahoe #3 삼신당 느티나무 이동 82m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 36.539383, lng = 128.517437 where id = 'andong-hahoe-3' and course_id = 'andong-hahoe';
-- andong-hahoe #5 북촌댁 이동 219m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 36.539762, lng = 128.518242 where id = 'andong-hahoe-5' and course_id = 'andong-hahoe';
-- andong-hahoe #7 남촌댁 이동 74m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 36.538155, lng = 128.51876 where id = 'andong-hahoe-7' and course_id = 'andong-hahoe';
-- andong-wolyeonggyo #6 안동시립박물관 이동 363m 신뢰도 상 출처 https://forestplanet.com/tour/599326
update public.heritage_spots set lat = 36.578754, lng = 128.766394 where id = 'andong-wolyeonggyo-6' and course_id = 'andong-wolyeonggyo';
-- andong-wolyeonggyo #7 안동민속촌 이동 474m 신뢰도 중 출처 https://qbh.purpleo.kr/article/296838
update public.heritage_spots set lat = 36.5794981, lng = 128.766669 where id = 'andong-wolyeonggyo-7' and course_id = 'andong-wolyeonggyo';
-- andong-wolyeonggyo #8 낙강물길공원 이동 1736m 신뢰도 상 출처 https://forestplanet.com/tour/577838
update public.heritage_spots set lat = 36.587908, lng = 128.770971 where id = 'andong-wolyeonggyo-8' and course_id = 'andong-wolyeonggyo';
-- geochang-changpowon #1 창포원 방문자센터 이동 157m 신뢰도 중 출처 https://exa.ai/library/place/c8r0hd29p28
update public.heritage_spots set lat = 35.654823, lng = 127.939481 where id = 'geochang-changpowon-1' and course_id = 'geochang-changpowon';
-- geochang-suseungdae #2 요수정 이동 292m 신뢰도 상 출처 https://gotda.co.kr/s/geochangyosujeong
update public.heritage_spots set lat = 35.762226, lng = 127.829875 where id = 'geochang-suseungdae-2' and course_id = 'geochang-suseungdae';
-- geochang-suseungdae #4 구연서원 이동 159m 신뢰도 중 출처 https://infotravelog.com/places/9003
update public.heritage_spots set lat = 35.7627, lng = 127.8311 where id = 'geochang-suseungdae-4' and course_id = 'geochang-suseungdae';
-- geochang-suseungdae #5 수승대 출렁다리 이동 763m 신뢰도 중 출처 https://exa.ai/library/place/bxt577ml8kw
update public.heritage_spots set lat = 35.767724, lng = 127.8263 where id = 'geochang-suseungdae-5' and course_id = 'geochang-suseungdae';
-- goseong-danghangpo #2 당항포해전관 이동 794m 신뢰도 중 출처 https://qcl.purpleo.kr/article/6663
update public.heritage_spots set lat = 35.058261, lng = 128.400916 where id = 'goseong-danghangpo-2' and course_id = 'goseong-danghangpo';
-- goseong-danghangpo #6 자연사박물관 이동 460m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.054364, lng = 128.397334 where id = 'goseong-danghangpo-6' and course_id = 'goseong-danghangpo';
-- goseong-sangjokam #6 공룡박물관 이동 478m 신뢰도 상 출처 https://forestplanet.com/tour/574174
update public.heritage_spots set lat = 34.908077, lng = 128.14866 where id = 'goseong-sangjokam-6' and course_id = 'goseong-sangjokam';
-- goseong-songhakdong #1 고성박물관 이동 469m 신뢰도 상 출처 https://forestplanet.com/tour/574184
update public.heritage_spots set lat = 34.979388, lng = 128.320891 where id = 'goseong-songhakdong-1' and course_id = 'goseong-songhakdong';
-- goseong-songhakdong #2 송학동고분군 이동 639m 신뢰도 상 출처 https://www.treasuremap.co.kr/treasures/HS-0119/n-119
update public.heritage_spots set lat = 34.979667, lng = 128.320133 where id = 'goseong-songhakdong-2' and course_id = 'goseong-songhakdong';
-- goseong-songhakdong #4 고성향교 이동 523m 신뢰도 상 출처 https://gotda.co.kr/s/goseonghyanggyo
update public.heritage_spots set lat = 34.976008, lng = 128.308797 where id = 'goseong-songhakdong-4' and course_id = 'goseong-songhakdong';
-- goseong-songhakdong #5 고성시장 이동 593m 신뢰도 상 출처 https://forestplanet.com/tour/574190
update public.heritage_spots set lat = 34.976876, lng = 128.323637 where id = 'goseong-songhakdong-5' and course_id = 'goseong-songhakdong';
-- goseong-songhakdong #6 남산공원 이동 168m 신뢰도 중 출처 https://infotravelog.com/places/5569
update public.heritage_spots set lat = 34.9664, lng = 128.3273 where id = 'goseong-songhakdong-6' and course_id = 'goseong-songhakdong';
-- goseong-songhakdong #9 해지개다리 이동 519m 신뢰도 중 출처 https://forestplanet.com/tour/619781
update public.heritage_spots set lat = 34.9548, lng = 128.3305 where id = 'goseong-songhakdong-9' and course_id = 'goseong-songhakdong';
-- hadong-agyang #1 평사리공원 이동 1573m 신뢰도 상 출처 https://forestplanet.com/tour/617134
update public.heritage_spots set lat = 35.136139, lng = 127.691317 where id = 'hadong-agyang-1' and course_id = 'hadong-agyang';
-- hadong-agyang #2 부부송 이동 827m 신뢰도 상 출처 https://forestplanet.com/tour/617137
update public.heritage_spots set lat = 35.144638, lng = 127.69132 where id = 'hadong-agyang-2' and course_id = 'hadong-agyang';
-- hadong-agyang #3 동정호 이동 364m 신뢰도 상 출처 https://forestplanet.com/tour/582442
update public.heritage_spots set lat = 35.14618, lng = 127.686834 where id = 'hadong-agyang-3' and course_id = 'hadong-agyang';
-- hadong-agyang #4 고소성 이동 352m 신뢰도 상 출처 https://www.treasuremap.co.kr/treasures/HS-0151/n-151
update public.heritage_spots set lat = 35.154756, lng = 127.679057 where id = 'hadong-agyang-4' and course_id = 'hadong-agyang';
-- hadong-agyang #6 박경리문학관 이동 65m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.155355, lng = 127.686547 where id = 'hadong-agyang-6' and course_id = 'hadong-agyang';
-- hadong-agyang #8 취간림 이동 1269m 신뢰도 상 출처 https://forestplanet.com/tour/599179
update public.heritage_spots set lat = 35.16234, lng = 127.711018 where id = 'hadong-agyang-8' and course_id = 'hadong-agyang';
-- hadong-hwagae #1 화개장터 이동 534m 신뢰도 상 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.188134, lng = 127.624362 where id = 'hadong-hwagae-1' and course_id = 'hadong-hwagae';
-- hadong-hwagae #5 야생차박물관 이동 400m 신뢰도 상 출처 https://forestplanet.com/tour/618286
update public.heritage_spots set lat = 35.227751, lng = 127.642606 where id = 'hadong-hwagae-5' and course_id = 'hadong-hwagae';
-- hadong-hwagae #6 차나무 시배지 이동 138m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.228008, lng = 127.644801 where id = 'hadong-hwagae-6' and course_id = 'hadong-hwagae';
-- hadong-hwagae #9 구층석탑·팔영루 이동 78m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.232401, lng = 127.650294 where id = 'hadong-hwagae-9' and course_id = 'hadong-hwagae';
-- hadong-hwagae #10 대웅전·진감선사대공탑비 이동 109m 신뢰도 중 출처 https://www.openstreetmap.org/
update public.heritage_spots set lat = 35.23253, lng = 127.650854 where id = 'hadong-hwagae-10' and course_id = 'hadong-hwagae';
-- hamyang-sangnim #7 이은리 석불 이동 126m 신뢰도 중 출처 https://exa.ai/library/place/w7n02v8sbsn
update public.heritage_spots set lat = 35.527405, lng = 127.717871 where id = 'hamyang-sangnim-7' and course_id = 'hamyang-sangnim';
-- hamyang-sangnim #8 함화루 이동 538m 신뢰도 상 출처 https://gotda.co.kr/s/hamyang-hamhwaru
update public.heritage_spots set lat = 35.524599, lng = 127.718825 where id = 'hamyang-sangnim-8' and course_id = 'hamyang-sangnim';
-- hamyang-sangnim #9 척화비 이동 797m 신뢰도 상 출처 https://gotda.co.kr/s/hamyangcheoghwabi
update public.heritage_spots set lat = 35.523109, lng = 127.718929 where id = 'hamyang-sangnim-9' and course_id = 'hamyang-sangnim';
-- miryang-eoreumgol #1 영남알프스 얼음골 케이블카 하부승강장 이동 467m 신뢰도 상 출처 https://forestplanet.com/tour/601583
update public.heritage_spots set lat = 35.582823, lng = 128.986997 where id = 'miryang-eoreumgol-1' and course_id = 'miryang-eoreumgol';
-- miryang-pyeochungsa #6 대광전 이동 129m 신뢰도 상 출처 https://gotda.co.kr/s/milyang-pyochungsa-daegwangjeon
update public.heritage_spots set lat = 35.532714, lng = 128.961068 where id = 'miryang-pyeochungsa-6' and course_id = 'miryang-pyeochungsa';
-- miryang-pyeochungsa #9 삼층석탑과 석등 이동 65m 신뢰도 상 출처 https://gotda.co.kr/s/milyang-pyochungsa-samcheungseogtab
update public.heritage_spots set lat = 35.532677, lng = 128.960384 where id = 'miryang-pyeochungsa-9' and course_id = 'miryang-pyeochungsa';

-- 미확정 스팟 반경 확대(좌표 유지)
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-hahoe-2' and course_id = 'andong-hahoe' and trigger_radius_meters < 120; -- 마을 입구
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-hahoe-8' and course_id = 'andong-hahoe' and trigger_radius_meters < 120; -- 만송정 솔숲
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-hahoe-9' and course_id = 'andong-hahoe' and trigger_radius_meters < 120; -- 강변 부용대 조망
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-wolyeonggyo-3' and course_id = 'andong-wolyeonggyo' and trigger_radius_meters < 120; -- 월영교
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-wolyeonggyo-4' and course_id = 'andong-wolyeonggyo' and trigger_radius_meters < 120; -- 월영정
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-wolyeonggyo-5' and course_id = 'andong-wolyeonggyo' and trigger_radius_meters < 120; -- 개목나루
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-1' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 선성현문화단지 아문
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-2' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 동헌
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-3' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 내아
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-4' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 형리청
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-5' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 객사
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-6' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 예끼마을 벽화 골목
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-7' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 선성수상길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-8' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 수상길 쉼터
update public.heritage_spots set trigger_radius_meters = 120 where id = 'andong-yekki-9' and course_id = 'andong-yekki' and trigger_radius_meters < 120; -- 안동호반자연휴양림
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-2' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 열대식물원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-3' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 자연에너지학습관
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-4' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 전통정원·문화정원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-5' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 꽃창포습지
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-6' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 연꽃원·수련원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-7' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 황강 수변 산책로
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-changpowon-8' and course_id = 'geochang-changpowon' and trigger_radius_meters < 100; -- 문화광장·국화원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-eupnae-4' and course_id = 'geochang-eupnae' and trigger_radius_meters < 100; -- 죽전공원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-eupnae-7' and course_id = 'geochang-eupnae' and trigger_radius_meters < 100; -- 거창전수교육관·삼베길쌈
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-eupnae-8' and course_id = 'geochang-eupnae' and trigger_radius_meters < 100; -- 거창문화원
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-suseungdae-1' and course_id = 'geochang-suseungdae' and trigger_radius_meters < 100; -- 수승대 거북바위
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-suseungdae-3' and course_id = 'geochang-suseungdae' and trigger_radius_meters < 100; -- 구연서원 관수루
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-suseungdae-6' and course_id = 'geochang-suseungdae' and trigger_radius_meters < 100; -- 황산마을 옛 담장
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-suseungdae-7' and course_id = 'geochang-suseungdae' and trigger_radius_meters < 100; -- 황산리 신씨고가
update public.heritage_spots set trigger_radius_meters = 100 where id = 'geochang-suseungdae-8' and course_id = 'geochang-suseungdae' and trigger_radius_meters < 100; -- 황산마을 안정좌 느티나무
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-danghangpo-3' and course_id = 'goseong-danghangpo' and trigger_radius_meters < 120; -- 숭충사
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-danghangpo-4' and course_id = 'goseong-danghangpo' and trigger_radius_meters < 120; -- 거북선 모형
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-danghangpo-7' and course_id = 'goseong-danghangpo' and trigger_radius_meters < 120; -- 당항마을
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-danghangpo-8' and course_id = 'goseong-danghangpo' and trigger_radius_meters < 120; -- 바다광장
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-danghangpo-9' and course_id = 'goseong-danghangpo' and trigger_radius_meters < 120; -- 거북선마중길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-sangjokam-1' and course_id = 'goseong-sangjokam' and trigger_radius_meters < 120; -- 제전항
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-sangjokam-2' and course_id = 'goseong-sangjokam' and trigger_radius_meters < 120; -- 공룡·새발자국 화석산지
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-sangjokam-4' and course_id = 'goseong-sangjokam' and trigger_radius_meters < 120; -- 병풍바위 전망
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-sangjokam-5' and course_id = 'goseong-sangjokam' and trigger_radius_meters < 120; -- 몽돌해변
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-sangjokam-8' and course_id = 'goseong-sangjokam' and trigger_radius_meters < 120; -- 해안데크
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-songhakdong-3' and course_id = 'goseong-songhakdong' and trigger_radius_meters < 120; -- 고분군 산책로
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-songhakdong-7' and course_id = 'goseong-songhakdong' and trigger_radius_meters < 120; -- 보광사
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-songhakdong-8' and course_id = 'goseong-songhakdong' and trigger_radius_meters < 120; -- 해안둘레길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'goseong-songhakdong-10' and course_id = 'goseong-songhakdong' and trigger_radius_meters < 120; -- 수남유수지
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-agyang-7' and course_id = 'hadong-agyang' and trigger_radius_meters < 120; -- 조씨고가
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-agyang-9' and course_id = 'hadong-agyang' and trigger_radius_meters < 120; -- 문암송
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-agyang-10' and course_id = 'hadong-agyang' and trigger_radius_meters < 120; -- 악양천 제방길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-hwagae-2' and course_id = 'hadong-hwagae' and trigger_radius_meters < 120; -- 십리벚꽃길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-hwagae-3' and course_id = 'hadong-hwagae' and trigger_radius_meters < 120; -- 가탄마을
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-hwagae-4' and course_id = 'hadong-hwagae' and trigger_radius_meters < 120; -- 정금차밭
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-hwagae-7' and course_id = 'hadong-hwagae' and trigger_radius_meters < 120; -- 쌍계석문
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-hwagae-8' and course_id = 'hadong-hwagae' and trigger_radius_meters < 120; -- 쌍계사 일주문
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-songnim-4' and course_id = 'hadong-songnim' and trigger_radius_meters < 120; -- 송림공원
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-songnim-5' and course_id = 'hadong-songnim' and trigger_radius_meters < 120; -- 송림 산책로
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-songnim-6' and course_id = 'hadong-songnim' and trigger_radius_meters < 120; -- 섬진강 백사장
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hadong-songnim-8' and course_id = 'hadong-songnim' and trigger_radius_meters < 120; -- 정호승 시인길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-1' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 일두홍보관
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-3' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 하동정씨고가
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-4' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 오담고택
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-5' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 노참판댁
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-6' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 솔송주문화관
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-7' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 돌담길
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-9' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 명성당
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-gaepyeong-10' and course_id = 'hamyang-gaepyeong' and trigger_radius_meters < 120; -- 사당·소나무숲
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-hwarimdong-3' and course_id = 'hamyang-hwarimdong' and trigger_radius_meters < 120; -- 영귀정
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-hwarimdong-5' and course_id = 'hamyang-hwarimdong' and trigger_radius_meters < 120; -- 경모정
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-hwarimdong-6' and course_id = 'hamyang-hwarimdong' and trigger_radius_meters < 120; -- 람천정
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-1' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 상림 안내소
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-2' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 연리목
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-3' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 연꽃단지
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-4' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 물레방아
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-5' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 역사인물공원
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-6' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 사운정
update public.heritage_spots set trigger_radius_meters = 120 where id = 'hamyang-sangnim-10' and course_id = 'hamyang-sangnim' and trigger_radius_meters < 120; -- 최치원역사공원
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-eoreumgol-4' and course_id = 'miryang-eoreumgol' and trigger_radius_meters < 120; -- 얼음골 입구·탐방안내
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-eoreumgol-5' and course_id = 'miryang-eoreumgol' and trigger_radius_meters < 120; -- 얼음골계곡
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-eoreumgol-8' and course_id = 'miryang-eoreumgol' and trigger_radius_meters < 120; -- 가마불협곡
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-1' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 수충루
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-2' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 밀양 표충서원
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-3' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 표충사당
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-4' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 표충사 유물관·박물관
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-5' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 사천왕문
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-7' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 팔상전
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-8' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 명부전·관음전
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-pyeochungsa-10' and course_id = 'miryang-pyeochungsa' and trigger_radius_meters < 120; -- 만일루
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-yeongnamru-5' and course_id = 'miryang-yeongnamru' and trigger_radius_meters < 120; -- 아랑각
update public.heritage_spots set trigger_radius_meters = 120 where id = 'miryang-yeongnamru-7' and course_id = 'miryang-yeongnamru' and trigger_radius_meters < 120; -- 밀양읍성

-- 검증(실행 후)
select id, course_id, order_num, name, lat, lng, trigger_radius_meters, address from public.heritage_spots where id in ('andong-hahoe-2', 'andong-hahoe-3', 'andong-hahoe-5', 'andong-hahoe-7', 'andong-hahoe-8', 'andong-hahoe-9', 'andong-wolyeonggyo-3', 'andong-wolyeonggyo-4', 'andong-wolyeonggyo-5', 'andong-wolyeonggyo-6', 'andong-wolyeonggyo-7', 'andong-wolyeonggyo-8', 'andong-yekki-1', 'andong-yekki-2', 'andong-yekki-3', 'andong-yekki-4', 'andong-yekki-5', 'andong-yekki-6', 'andong-yekki-7', 'andong-yekki-8', 'andong-yekki-9', 'geochang-changpowon-1', 'geochang-changpowon-2', 'geochang-changpowon-3', 'geochang-changpowon-4', 'geochang-changpowon-5', 'geochang-changpowon-6', 'geochang-changpowon-7', 'geochang-changpowon-8', 'geochang-eupnae-4', 'geochang-eupnae-7', 'geochang-eupnae-8', 'geochang-suseungdae-1', 'geochang-suseungdae-2', 'geochang-suseungdae-3', 'geochang-suseungdae-4', 'geochang-suseungdae-5', 'geochang-suseungdae-6', 'geochang-suseungdae-7', 'geochang-suseungdae-8', 'goseong-danghangpo-2', 'goseong-danghangpo-3', 'goseong-danghangpo-4', 'goseong-danghangpo-6', 'goseong-danghangpo-7', 'goseong-danghangpo-8', 'goseong-danghangpo-9', 'goseong-sangjokam-1', 'goseong-sangjokam-2', 'goseong-sangjokam-4', 'goseong-sangjokam-5', 'goseong-sangjokam-6', 'goseong-sangjokam-8', 'goseong-songhakdong-1', 'goseong-songhakdong-10', 'goseong-songhakdong-2', 'goseong-songhakdong-3', 'goseong-songhakdong-4', 'goseong-songhakdong-5', 'goseong-songhakdong-6', 'goseong-songhakdong-7', 'goseong-songhakdong-8', 'goseong-songhakdong-9', 'hadong-agyang-1', 'hadong-agyang-10', 'hadong-agyang-2', 'hadong-agyang-3', 'hadong-agyang-4', 'hadong-agyang-6', 'hadong-agyang-7', 'hadong-agyang-8', 'hadong-agyang-9', 'hadong-hwagae-1', 'hadong-hwagae-10', 'hadong-hwagae-2', 'hadong-hwagae-3', 'hadong-hwagae-4', 'hadong-hwagae-5', 'hadong-hwagae-6', 'hadong-hwagae-7', 'hadong-hwagae-8', 'hadong-hwagae-9', 'hadong-songnim-4', 'hadong-songnim-5', 'hadong-songnim-6', 'hadong-songnim-8', 'hamyang-gaepyeong-1', 'hamyang-gaepyeong-10', 'hamyang-gaepyeong-3', 'hamyang-gaepyeong-4', 'hamyang-gaepyeong-5', 'hamyang-gaepyeong-6', 'hamyang-gaepyeong-7', 'hamyang-gaepyeong-9', 'hamyang-hwarimdong-3', 'hamyang-hwarimdong-5', 'hamyang-hwarimdong-6', 'hamyang-sangnim-1', 'hamyang-sangnim-10', 'hamyang-sangnim-2', 'hamyang-sangnim-3', 'hamyang-sangnim-4', 'hamyang-sangnim-5', 'hamyang-sangnim-6', 'hamyang-sangnim-7', 'hamyang-sangnim-8', 'hamyang-sangnim-9', 'miryang-eoreumgol-1', 'miryang-eoreumgol-4', 'miryang-eoreumgol-5', 'miryang-eoreumgol-8', 'miryang-pyeochungsa-1', 'miryang-pyeochungsa-10', 'miryang-pyeochungsa-2', 'miryang-pyeochungsa-3', 'miryang-pyeochungsa-4', 'miryang-pyeochungsa-5', 'miryang-pyeochungsa-6', 'miryang-pyeochungsa-7', 'miryang-pyeochungsa-8', 'miryang-pyeochungsa-9', 'miryang-yeongnamru-5', 'miryang-yeongnamru-7') order by course_id, order_num;

-- ===== fix-coords-rest-b2.sql =====
-- 나길동 잔여 코스 좌표 교정 B2그룹 (17코스) — 2026-12-17 준비, 미실행
-- 좌표/반경만 변경. 순서(order_num) 변경 없음. 멱등: 절대값 UPDATE라 재실행해도 동일.
-- 교정 59건 + 반경만 조정 58건

-- [실행 전 검증] 대상 스팟 현재 값
select id, course_id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where id in ('gochang-moyangseong-1', 'gochang-moyangseong-10', 'gochang-moyangseong-2', 'gochang-moyangseong-3', 'gochang-moyangseong-4', 'gochang-moyangseong-6', 'gochang-moyangseong-7', 'gochang-moyangseong-8', 'gochang-moyangseong-9', 'gochang-seonunsa-1', 'gochang-seonunsa-10', 'gochang-seonunsa-2', 'gochang-seonunsa-3', 'gochang-seonunsa-7', 'gochang-ungok-2', 'gochang-ungok-3', 'gochang-ungok-4', 'gochang-ungok-5', 'gochang-ungok-6', 'gochang-ungok-7', 'gochang-ungok-8', 'gochang-ungok-9', 'goheung-naero-7', 'goheung-naero-8', 'goheung-paryeongsan-10', 'goheung-paryeongsan-2', 'goheung-paryeongsan-3', 'goheung-paryeongsan-4', 'goheung-paryeongsan-5', 'goheung-paryeongsan-6', 'goheung-paryeongsan-7', 'goheung-paryeongsan-8', 'goheung-paryeongsan-9', 'goheung-sorokdo-2', 'goheung-sorokdo-3', 'goheung-sorokdo-4', 'goheung-sorokdo-5', 'goheung-sorokdo-7', 'goheung-sorokdo-8', 'goheung-sorokdo-9', 'gyeongju-bulguksa-1', 'gyeongju-bulguksa-10', 'gyeongju-bulguksa-2', 'gyeongju-bulguksa-8', 'gyeongju-bulguksa-9', 'gyeongnam-gimhae-1', 'gyeongnam-gimhae-10', 'gyeongnam-gimhae-2', 'gyeongnam-gimhae-3', 'gyeongnam-gimhae-4', 'gyeongnam-gimhae-5', 'gyeongnam-gimhae-6', 'gyeongnam-gimhae-7', 'gyeongnam-gimhae-8', 'gyeongnam-gimhae-9', 'gyeongnam-haein-1', 'gyeongnam-haein-10', 'gyeongnam-haein-2', 'gyeongnam-haein-3', 'gyeongnam-haein-8', 'gyeongnam-haein-9', 'gyeongnam-namhae-1', 'gyeongnam-namhae-10', 'gyeongnam-namhae-2', 'gyeongnam-namhae-3', 'gyeongnam-namhae-4', 'gyeongnam-namhae-5', 'gyeongnam-namhae-6', 'gyeongnam-namhae-7', 'gyeongnam-namhae-8', 'gyeongnam-namhae-9', 'gyeongnam-tongyeong-1', 'gyeongnam-tongyeong-10', 'gyeongnam-tongyeong-2', 'gyeongnam-tongyeong-3', 'gyeongnam-tongyeong-4', 'gyeongnam-tongyeong-5', 'gyeongnam-tongyeong-6', 'gyeongnam-tongyeong-7', 'gyeongnam-tongyeong-8', 'gyeongnam-tongyeong-9', 'sancheong-daewonsa-1', 'sancheong-daewonsa-2', 'sancheong-daewonsa-3', 'sancheong-daewonsa-4', 'sancheong-daewonsa-8', 'sancheong-daewonsa-9', 'sancheong-donguibogam-1', 'sancheong-donguibogam-2', 'sancheong-donguibogam-3', 'sancheong-donguibogam-4', 'sancheong-donguibogam-5', 'sancheong-donguibogam-6', 'sancheong-donguibogam-7', 'sancheong-donguibogam-8', 'sancheong-donguibogam-9', 'sancheong-namsa-1', 'sancheong-namsa-2', 'sancheong-namsa-3', 'sancheong-namsa-4', 'sancheong-namsa-5', 'sancheong-namsa-6', 'sancheong-namsa-7', 'sancheong-namsa-8', 'yeongcheon-eunhaesa-1', 'yeongcheon-eunhaesa-2', 'yeongcheon-eunhaesa-3', 'yeongcheon-eunhaesa-4', 'yeongcheon-eunhaesa-9', 'yeongcheon-imgoseowon-7', 'yeongcheon-imgoseowon-8', 'yeongcheon-imgoseowon-9', 'yeongcheon-mahyeonsan-1', 'yeongcheon-mahyeonsan-5', 'yeongcheon-mahyeonsan-6', 'yeongcheon-mahyeonsan-8', 'yeongcheon-mahyeonsan-9')
order by course_id, order_num;

-- [1] 좌표 교정
-- sancheong-daewonsa 1 계곡 입구·흔들다리: 35.348,127.8185 -> 35.349991,127.816245 (301m, 신뢰도 중) https://www.openstreetmap.org/node/10923353459 OSM 대원사계곡길입구
update public.heritage_spots set lat = 35.349991, lng = 127.816245, trigger_radius_meters = 80 where id = 'sancheong-daewonsa-1' and course_id = 'sancheong-daewonsa';
-- sancheong-daewonsa 9 유평마을: 35.363,127.799 -> 35.361613,127.798929 (154m, 신뢰도 중) https://www.openstreetmap.org/node/1004978697 OSM 유평마을 중심
update public.heritage_spots set lat = 35.361613, lng = 127.798929, trigger_radius_meters = 100 where id = 'sancheong-daewonsa-9' and course_id = 'sancheong-daewonsa';
-- sancheong-donguibogam 2 엑스포주제관: 35.4398,127.8298 -> 35.441066,127.829361 (146m, 신뢰도 중) https://cna.purpleo.co.kr/view/70609 공공데이터 인용
update public.heritage_spots set lat = 35.441066, lng = 127.829361 where id = 'sancheong-donguibogam-2' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 3 한의학박물관: 35.4406,127.831 -> 35.441105,127.827847 (291m, 신뢰도 고) https://www.openstreetmap.org/way/1217000598 TourAPI 35.441152,127.827856과 일치 https://forestplanet.com/tour/592467
update public.heritage_spots set lat = 35.441105, lng = 127.827847 where id = 'sancheong-donguibogam-3' and course_id = 'sancheong-donguibogam';
-- sancheong-namsa 2 부부회화나무·이씨고가: 35.2746,127.936 -> 35.274967,127.93504 (96m, 신뢰도 고) https://forestplanet.com/tour/592436 TourAPI 이씨고가. 회화나무(OSM 35.273987,127.935522)까지 반경으로 커버
update public.heritage_spots set lat = 35.274967, lng = 127.93504, trigger_radius_meters = 100 where id = 'sancheong-namsa-2' and course_id = 'sancheong-namsa';
-- yeongcheon-imgoseowon 7 조옹대: 36.0178,128.9745 -> 36.017653,128.973768 (68m, 신뢰도 중) https://www.openstreetmap.org/node/12757061095 OSM 정자 지물(조옹대·무괴정으로 추정). 확정 아님
update public.heritage_spots set lat = 36.017653, lng = 128.973768, trigger_radius_meters = 60 where id = 'yeongcheon-imgoseowon-7' and course_id = 'yeongcheon-imgoseowon';
-- gyeongju-bulguksa 1 일주문: 35.7893,129.3295 -> 35.787191,129.332421 (353m, 신뢰도 고) https://www.openstreetmap.org/way/786233267 OSM 일주문 건물
update public.heritage_spots set lat = 35.787191, lng = 129.332421 where id = 'gyeongju-bulguksa-1' and course_id = 'gyeongju-bulguksa';
-- gyeongju-bulguksa 2 천왕문: 35.7898,129.3306 -> 35.788435,129.332427 (224m, 신뢰도 고) https://www.openstreetmap.org/way/382655136 OSM 천왕문 건물
update public.heritage_spots set lat = 35.788435, lng = 129.332427 where id = 'gyeongju-bulguksa-2' and course_id = 'gyeongju-bulguksa';
-- gyeongju-bulguksa 8 연화교·칠보교와 안양문: 35.79,129.3312 -> 35.789783,129.331621 (45m, 신뢰도 중) https://www.openstreetmap.org/way/949325902 OSM 안양문. 연화·칠보교는 남쪽 10~20m
update public.heritage_spots set lat = 35.789783, lng = 129.331621, trigger_radius_meters = 60 where id = 'gyeongju-bulguksa-8' and course_id = 'gyeongju-bulguksa';
-- gyeongju-bulguksa 9 극락전: 35.7903,129.3312 -> 35.789975,129.331582 (50m, 신뢰도 중) https://www.openstreetmap.org/way/244539240 OSM 극락전 건물
update public.heritage_spots set lat = 35.789975, lng = 129.331582 where id = 'gyeongju-bulguksa-9' and course_id = 'gyeongju-bulguksa';
-- gyeongnam-gimhae 1 수로왕릉: 35.2359,128.8786 -> 35.235389,128.878283 (64m, 신뢰도 중) https://www.openstreetmap.org/relation/5699905 OSM 능역 중심. 능역이 넓어 반경 확대
update public.heritage_spots set lat = 35.235389, lng = 128.878283, trigger_radius_meters = 80 where id = 'gyeongnam-gimhae-1' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 2 수로왕비릉: 35.2346,128.8743 -> 35.242885,128.877533 (967m, 신뢰도 고) https://forestplanet.com/tour/577222 TourAPI. OSM 능역 중심 35.243507,128.877641, 국가유산 공간정보 35.244477,128.877609도 북쪽 구산동
update public.heritage_spots set lat = 35.242885, lng = 128.877533, trigger_radius_meters = 80 where id = 'gyeongnam-gimhae-2' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 4 대성동고분박물관: 35.2325,128.8775 -> 35.236297,128.873612 (550m, 신뢰도 고) https://www.openstreetmap.org/node/368734291 TourAPI 35.236069,128.8731과 근접
update public.heritage_spots set lat = 35.236297, lng = 128.873612 where id = 'gyeongnam-gimhae-4' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 5 대성동고분군: 35.2318,128.8768 -> 35.237469,128.873927 (682m, 신뢰도 고) https://www.openstreetmap.org/way/471317626 TourAPI·국가유산 공간정보와 일치. 구릉 전체가 길어 반경 확대
update public.heritage_spots set lat = 35.237469, lng = 128.873927, trigger_radius_meters = 100 where id = 'gyeongnam-gimhae-5' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 6 국립김해박물관: 35.2423,128.8724 -> 35.242792,128.873542 (117m, 신뢰도 중) https://www.openstreetmap.org/relation/13274528 OSM 김해박물관 건물
update public.heritage_spots set lat = 35.242792, lng = 128.873542 where id = 'gyeongnam-gimhae-6' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 7 구지봉: 35.241,128.8705 -> 35.243011,128.875814 (532m, 신뢰도 고) https://www.openstreetmap.org/node/10250310920 OSM peak. 국가유산 공간정보 35.243349,128.875929
update public.heritage_spots set lat = 35.243011, lng = 128.875814, trigger_radius_meters = 80 where id = 'gyeongnam-gimhae-7' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 8 김해한옥체험관: 35.2368,128.8805 -> 35.234053,128.876821 (453m, 신뢰도 고) https://www.openstreetmap.org/way/529149220 TourAPI 35.234077,128.877236
update public.heritage_spots set lat = 35.234053, lng = 128.876821 where id = 'gyeongnam-gimhae-8' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 9 봉황동유적: 35.2288,128.882 -> 35.232351,128.874175 (813m, 신뢰도 중) https://www.treasuremap.co.kr/treasures/HS-0002/n-2 국가유산 기반 좌표. 유적 범위형이라 반경 확대
update public.heritage_spots set lat = 35.232351, lng = 128.874175, trigger_radius_meters = 100 where id = 'gyeongnam-gimhae-9' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-gimhae 10 김해읍성: 35.2305,128.8855 -> 35.237788,128.881897 (874m, 신뢰도 중) https://forestplanet.com/tour/577243 TourAPI. 성곽 구간형이라 반경 확대
update public.heritage_spots set lat = 35.237788, lng = 128.881897, trigger_radius_meters = 100 where id = 'gyeongnam-gimhae-10' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-haein 1 해인사 일주문: 35.7988,128.0968 -> 35.800057,128.09645 (143m, 신뢰도 고) https://www.openstreetmap.org/way/617307076 OSM 일주문 건물
update public.heritage_spots set lat = 35.800057, lng = 128.09645 where id = 'gyeongnam-haein-1' and course_id = 'gyeongnam-haein';
-- gyeongnam-haein 2 봉황문: 35.7998,128.0973 -> 35.800581,128.097148 (88m, 신뢰도 고) https://www.openstreetmap.org/way/617343771 OSM 봉황문 건물
update public.heritage_spots set lat = 35.800581, lng = 128.097148 where id = 'gyeongnam-haein-2' and course_id = 'gyeongnam-haein';
-- gyeongnam-haein 3 해탈문: 35.8005,128.0977 -> 35.800764,128.097376 (41m, 신뢰도 중) https://www.openstreetmap.org/way/377549974 OSM 해탈문 건물. 소폭 교정
update public.heritage_spots set lat = 35.800764, lng = 128.097376 where id = 'gyeongnam-haein-3' and course_id = 'gyeongnam-haein';
-- gyeongnam-haein 8 독성각: 35.8016,128.0992 -> 35.801826,128.097927 (118m, 신뢰도 고) https://www.openstreetmap.org/way/1512014371 OSM 독성각 건물
update public.heritage_spots set lat = 35.801826, lng = 128.097927 where id = 'gyeongnam-haein-8' and course_id = 'gyeongnam-haein';
-- gyeongnam-haein 9 홍제암: 35.8002,128.1015 -> 35.802719,128.094958 (653m, 신뢰도 고) https://www.openstreetmap.org/way/786419201 국가유산 기반 35.802557,128.095169와 일치. 실제 주소 해인사길 154
update public.heritage_spots set lat = 35.802719, lng = 128.094958 where id = 'gyeongnam-haein-9' and course_id = 'gyeongnam-haein';
-- gyeongnam-haein 10 성철스님 사리탑: 35.7998,128.1022 -> 35.798547,128.097296 (464m, 신뢰도 고) https://www.openstreetmap.org/node/7353099880 OSM 사리탑. 일주문 밖 약 100m 서술과 일치
update public.heritage_spots set lat = 35.798547, lng = 128.097296 where id = 'gyeongnam-haein-10' and course_id = 'gyeongnam-haein';
-- gyeongnam-namhae 2 독일마을 광장: 34.7992,128.0402 -> 34.799861,128.0382 (197m, 신뢰도 중) https://www.openstreetmap.org/way/1249473374 OSM 독일광장. 기존점은 마을 대표점 근처였음
update public.heritage_spots set lat = 34.799861, lng = 128.0382, trigger_radius_meters = 80 where id = 'gyeongnam-namhae-2' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 3 파독전시관: 34.7996,128.0406 -> 34.799799,128.038227 (218m, 신뢰도 중) https://www.openstreetmap.org/way/1249473377 OSM 파독박물관 건물. 독일광장과 인접해 반경 겹침
update public.heritage_spots set lat = 34.799799, lng = 128.038227 where id = 'gyeongnam-namhae-3' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 4 원예예술촌 입구: 34.8005,128.0415 -> 34.803633,128.036282 (590m, 신뢰도 중) https://forestplanet.com/tour/606025 TourAPI 원예예술촌 대표점(북쪽 입구 방면)
update public.heritage_spots set lat = 34.803633, lng = 128.036282, trigger_radius_meters = 80 where id = 'gyeongnam-namhae-4' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 5 원예예술촌 정원: 34.801,128.0422 -> 34.802731,128.036631 (544m, 신뢰도 중) https://www.openstreetmap.org/way/1418834443 OSM 원예예술촌 부지 중심
update public.heritage_spots set lat = 34.802731, lng = 128.036631, trigger_radius_meters = 100 where id = 'gyeongnam-namhae-5' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 6 물건방조어부림: 34.8025,128.045 -> 34.795887,128.050506 (891m, 신뢰도 중) https://forestplanet.com/tour/578314 TourAPI. 길이 약 1.5km 선형 숲이라 반경 확대. 국가유산 공간정보 34.797522,128.050908
update public.heritage_spots set lat = 34.795887, lng = 128.050506, trigger_radius_meters = 150 where id = 'gyeongnam-namhae-6' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 7 물건항: 34.8035,128.047 -> 34.792936,128.054536 (1361m, 신뢰도 중) https://www.openstreetmap.org/node/5179285590 OSM 물건항. 항만 수역 가장자리일 수 있어 육상 접근 확인 필요
update public.heritage_spots set lat = 34.792936, lng = 128.054536, trigger_radius_meters = 80 where id = 'gyeongnam-namhae-7' and course_id = 'gyeongnam-namhae';
-- gyeongnam-tongyeong 1 통영 세병관: 34.845,128.4236 -> 34.847758,128.423118 (310m, 신뢰도 고) https://www.openstreetmap.org/node/5065236976 TourAPI 34.847743,128.423164와 일치
update public.heritage_spots set lat = 34.847758, lng = 128.423118 where id = 'gyeongnam-tongyeong-1' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 2 삼도수군통제영: 34.8456,128.4242 -> 34.848219,128.423015 (311m, 신뢰도 중) https://www.openstreetmap.org/way/1425182144 OSM 통제영 건물. 세병관과 약 55m라 반경 겹침
update public.heritage_spots set lat = 34.848219, lng = 128.423015 where id = 'gyeongnam-tongyeong-2' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 3 통영 충렬사: 34.8413,128.4249 -> 34.846947,128.417506 (922m, 신뢰도 고) https://www.openstreetmap.org/node/5065236977 TourAPI 34.846646,128.417434와 근접
update public.heritage_spots set lat = 34.846947, lng = 128.417506 where id = 'gyeongnam-tongyeong-3' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 4 강구안: 34.8422,128.4231 -> 34.843646,128.424205 (190m, 신뢰도 중) https://forestplanet.com/tour/572392 TourAPI 강구안 대표점. 항구·문화마당 범위형
update public.heritage_spots set lat = 34.843646, lng = 128.424205, trigger_radius_meters = 80 where id = 'gyeongnam-tongyeong-4' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 5 통영중앙시장: 34.8427,128.4224 -> 34.845295,128.424619 (353m, 신뢰도 고) https://qbh.purpleo.kr/article/327004 공공데이터 통영중앙전통시장
update public.heritage_spots set lat = 34.845295, lng = 128.424619, trigger_radius_meters = 80 where id = 'gyeongnam-tongyeong-5' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 6 동피랑 벽화마을 입구: 34.8443,128.4257 -> 34.845295,128.427647 (209m, 신뢰도 중) https://tht.purpleo.kr/article/958 공공데이터 동피랑 안내소(동피랑1길 6-18). 마을 대표점과 동일
update public.heritage_spots set lat = 34.845295, lng = 128.427647, trigger_radius_meters = 80 where id = 'gyeongnam-tongyeong-6' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 8 동포루: 34.8462,128.4274 -> 34.845824,128.427767 (54m, 신뢰도 중) https://www.openstreetmap.org/way/1424942504 OSM 동포루
update public.heritage_spots set lat = 34.845824, lng = 128.427767 where id = 'gyeongnam-tongyeong-8' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 9 남망산조각공원: 34.8376,128.4288 -> 34.840856,128.429276 (365m, 신뢰도 중) https://www.openstreetmap.org/way/517115216 OSM 공원 중심. TourAPI 34.841297,128.429455
update public.heritage_spots set lat = 34.840856, lng = 128.429276, trigger_radius_meters = 100 where id = 'gyeongnam-tongyeong-9' and course_id = 'gyeongnam-tongyeong';
-- gyeongnam-tongyeong 10 통영항 여객선터미널: 34.8396,128.4166 -> 34.839775,128.420266 (335m, 신뢰도 중) https://www.openstreetmap.org/way/517115217 OSM 터미널 건물 중심. TourAPI 34.840322,128.421406
update public.heritage_spots set lat = 34.839775, lng = 128.420266 where id = 'gyeongnam-tongyeong-10' and course_id = 'gyeongnam-tongyeong';
-- gochang-moyangseong 2 고창 전통시장: 35.4338,126.7018 -> 35.432421,126.698378 (346m, 신뢰도 중) https://www.openstreetmap.org/way/1573949488 OSM 고창전통시장 건물
update public.heritage_spots set lat = 35.432421, lng = 126.698378, trigger_radius_meters = 80 where id = 'gochang-moyangseong-2' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 3 신재효 고택: 35.4326,126.7035 -> 35.432211,126.703061 (59m, 신뢰도 중) https://www.openstreetmap.org/way/1551507527 OSM 고택 건물. 소폭 교정
update public.heritage_spots set lat = 35.432211, lng = 126.703061 where id = 'gochang-moyangseong-3' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 4 고창 판소리박물관: 35.4329,126.7042 -> 35.432353,126.702653 (153m, 신뢰도 고) https://www.openstreetmap.org/way/765305410 TourAPI와 근접
update public.heritage_spots set lat = 35.432353, lng = 126.702653 where id = 'gochang-moyangseong-4' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 6 동문 등양루: 35.4295,126.7075 -> 35.43008,126.706764 (93m, 신뢰도 고) https://www.openstreetmap.org/way/1551170325 OSM 동문 건물
update public.heritage_spots set lat = 35.43008, lng = 126.706764 where id = 'gochang-moyangseong-6' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 7 서문 진서루: 35.4298,126.7008 -> 35.4296,126.70222 (131m, 신뢰도 고) https://www.openstreetmap.org/way/1551170323 OSM 서문 건물
update public.heritage_spots set lat = 35.4296, lng = 126.70222 where id = 'gochang-moyangseong-7' and course_id = 'gochang-moyangseong';
-- gochang-seonunsa 1 선운산 생태숲·잔디광장: 35.5008,126.5865 -> 35.500685,126.584388 (192m, 신뢰도 중) https://www.openstreetmap.org/way/1591823268 OSM 선운산생태숲공원 중심. 공원이 넓어 반경 확대
update public.heritage_spots set lat = 35.500685, lng = 126.584388, trigger_radius_meters = 120 where id = 'gochang-seonunsa-1' and course_id = 'gochang-seonunsa';
-- gochang-ungok 2 유적 탐방안내소: 35.4465,126.6505 -> 35.448132,126.650287 (182m, 신뢰도 중) https://www.openstreetmap.org/way/1524923488 OSM 운곡습지 고인돌탐방안내소
update public.heritage_spots set lat = 35.448132, lng = 126.650287 where id = 'gochang-ungok-2' and course_id = 'gochang-ungok';
-- goheung-naero 7 시름재: 34.4485,127.5015 -> 34.437511,127.51573 (1788m, 신뢰도 중) https://www.openstreetmap.org/node/12602861882 OSM 시름재(natural=saddle)
update public.heritage_spots set lat = 34.437511, lng = 127.51573, trigger_radius_meters = 80 where id = 'goheung-naero-7' and course_id = 'goheung-naero';
-- goheung-naero 8 봉래산 정상·봉화대: 34.4445,127.4975 -> 34.43549,127.50582 (1259m, 신뢰도 고) https://www.openstreetmap.org/node/10250078320 OSM 봉래산 peak(ele 410.9). TourAPI 34.434904,127.505874 https://forestplanet.com/tour/590342
update public.heritage_spots set lat = 34.43549, lng = 127.50582, trigger_radius_meters = 80 where id = 'goheung-naero-8' and course_id = 'goheung-naero';
-- goheung-paryeongsan 2 능가사 대웅전: 34.6393,127.4146 -> 34.638801,127.414095 (72m, 신뢰도 고) https://gotda.co.kr/s/goheung-neunggasa-daeungjeon 국가유산 공간정보 인용
update public.heritage_spots set lat = 34.638801, lng = 127.414095 where id = 'goheung-paryeongsan-2' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 5 1봉 유영봉: 34.628,127.424 -> 34.628067,127.430327 (579m, 신뢰도 고) https://www.openstreetmap.org/node/6226666446 OSM 유영봉 peak
update public.heritage_spots set lat = 34.628067, lng = 127.430327, trigger_radius_meters = 80 where id = 'goheung-paryeongsan-5' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 6 2·3봉 성주봉·생황봉: 34.6255,127.427 -> 34.626822,127.430788 (376m, 신뢰도 고) https://www.openstreetmap.org/node/10250086919 OSM 성주봉 peak. 생황봉은 약 85m 남쪽이라 반경으로 커버
update public.heritage_spots set lat = 34.626822, lng = 127.430788, trigger_radius_meters = 100 where id = 'goheung-paryeongsan-6' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 7 4·5봉 사자봉·오로봉: 34.623,127.4295 -> 34.625656,127.430637 (313m, 신뢰도 고) https://www.openstreetmap.org/node/7972724248 OSM 사자봉 peak. 오로봉 약 41m 남쪽
update public.heritage_spots set lat = 34.625656, lng = 127.430637, trigger_radius_meters = 60 where id = 'goheung-paryeongsan-7' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 8 6·7봉 두류봉·칠성봉: 34.6205,127.432 -> 34.624458,127.430862 (452m, 신뢰도 중) https://www.openstreetmap.org/node/11454153619 OSM 두류봉 peak. 칠성봉은 약 220m 남쪽이라 반경 확대
update public.heritage_spots set lat = 34.624458, lng = 127.430862, trigger_radius_meters = 150 where id = 'goheung-paryeongsan-8' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 9 8봉 적취봉: 34.6185,127.4345 -> 34.619713,127.431624 (296m, 신뢰도 고) https://www.openstreetmap.org/node/11454153607 OSM 적취봉 peak. 국립공원 경관자원 34.6173,127.436과는 차이 있어 OSM 능선점 채택
update public.heritage_spots set lat = 34.619713, lng = 127.431624, trigger_radius_meters = 80 where id = 'goheung-paryeongsan-9' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 10 탑재: 34.626,127.421 -> 34.623408,127.425581 (509m, 신뢰도 고) https://www.openstreetmap.org/node/10731724155 OSM 탑재(natural=saddle)
update public.heritage_spots set lat = 34.623408, lng = 127.425581, trigger_radius_meters = 80 where id = 'goheung-paryeongsan-10' and course_id = 'goheung-paryeongsan';
-- goheung-sorokdo 7 중앙공원: 34.5105,127.117 -> 34.509597,127.122431 (508m, 신뢰도 중) https://www.openstreetmap.org/way/470486538 OSM 소록도 중앙공원 중심. 공공데이터 34.510039,127.121699
update public.heritage_spots set lat = 34.509597, lng = 127.122431, trigger_radius_meters = 100 where id = 'goheung-sorokdo-7' and course_id = 'goheung-sorokdo';
-- goheung-sorokdo 8 감금실·검시실: 34.5113,127.118 -> 34.510694,127.120975 (281m, 신뢰도 고) https://www.openstreetmap.org/node/4650455844 OSM 감금실. 국가유산 공간정보 감금실 34.510754,127.120909·검시실 34.510936,127.120901
update public.heritage_spots set lat = 34.510694, lng = 127.120975, trigger_radius_meters = 60 where id = 'goheung-sorokdo-8' and course_id = 'goheung-sorokdo';
-- goheung-sorokdo 9 구라탑·시비: 34.5098,127.1162 -> 34.510003,127.121361 (473m, 신뢰도 중) https://www.openstreetmap.org/node/4646630373 OSM 구라탑. 보리피리시비는 약 83m 동쪽
update public.heritage_spots set lat = 34.510003, lng = 127.121361, trigger_radius_meters = 100 where id = 'goheung-sorokdo-9' and course_id = 'goheung-sorokdo';

-- [2] 반경만 조정 (유지/미확정 스팟, 좌표는 그대로)
-- sancheong-daewonsa 2 세심대 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-daewonsa-2' and course_id = 'sancheong-daewonsa';
-- sancheong-daewonsa 3 선녀탕 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-daewonsa-3' and course_id = 'sancheong-daewonsa';
-- sancheong-daewonsa 4 대원교 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-daewonsa-4' and course_id = 'sancheong-daewonsa';
-- sancheong-daewonsa 8 맹세이골 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-daewonsa-8' and course_id = 'sancheong-daewonsa';
-- sancheong-donguibogam 1 동의폭포·불로문 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-1' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 4 약초테마공원 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-4' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 5 약초관·풍차전망대 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-5' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 6 사슴목장 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-6' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 7 한방기체험장 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-7' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 8 허준순례길 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-8' and course_id = 'sancheong-donguibogam';
-- sancheong-donguibogam 9 한방미로공원 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-donguibogam-9' and course_id = 'sancheong-donguibogam';
-- sancheong-namsa 1 남학정 전망대 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-1' and course_id = 'sancheong-namsa';
-- sancheong-namsa 3 최씨고가 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-3' and course_id = 'sancheong-namsa';
-- sancheong-namsa 4 사양정사 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-4' and course_id = 'sancheong-namsa';
-- sancheong-namsa 5 하씨고가 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-5' and course_id = 'sancheong-namsa';
-- sancheong-namsa 6 이사재 (유지) 반경 40 -> 60m
update public.heritage_spots set trigger_radius_meters = 60 where id = 'sancheong-namsa-6' and course_id = 'sancheong-namsa';
-- sancheong-namsa 7 이동서당 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-7' and course_id = 'sancheong-namsa';
-- sancheong-namsa 8 남사천 예담길 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'sancheong-namsa-8' and course_id = 'sancheong-namsa';
-- yeongcheon-eunhaesa 1 천왕문 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'yeongcheon-eunhaesa-1' and course_id = 'yeongcheon-eunhaesa';
-- yeongcheon-eunhaesa 2 금포정 솔숲길 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'yeongcheon-eunhaesa-2' and course_id = 'yeongcheon-eunhaesa';
-- yeongcheon-eunhaesa 3 사랑나무 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'yeongcheon-eunhaesa-3' and course_id = 'yeongcheon-eunhaesa';
-- yeongcheon-eunhaesa 4 부도전 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'yeongcheon-eunhaesa-4' and course_id = 'yeongcheon-eunhaesa';
-- yeongcheon-eunhaesa 9 지장전·산신각 (유지) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-eunhaesa-9' and course_id = 'yeongcheon-eunhaesa';
-- yeongcheon-imgoseowon 8 충효문화수련원 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-imgoseowon-8' and course_id = 'yeongcheon-imgoseowon';
-- yeongcheon-imgoseowon 9 자호천 강변 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'yeongcheon-imgoseowon-9' and course_id = 'yeongcheon-imgoseowon';
-- yeongcheon-mahyeonsan 1 조양각 (유지) 반경 40 -> 60m
update public.heritage_spots set trigger_radius_meters = 60 where id = 'yeongcheon-mahyeonsan-1' and course_id = 'yeongcheon-mahyeonsan';
-- yeongcheon-mahyeonsan 5 마현산 충혼탑 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-mahyeonsan-5' and course_id = 'yeongcheon-mahyeonsan';
-- yeongcheon-mahyeonsan 6 마현산 꽃동산 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-mahyeonsan-6' and course_id = 'yeongcheon-mahyeonsan';
-- yeongcheon-mahyeonsan 8 유의기념관 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-mahyeonsan-8' and course_id = 'yeongcheon-mahyeonsan';
-- yeongcheon-mahyeonsan 9 한옥체험관 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'yeongcheon-mahyeonsan-9' and course_id = 'yeongcheon-mahyeonsan';
-- gyeongju-bulguksa 10 비로전·관음전 (유지) 반경 40 -> 60m
update public.heritage_spots set trigger_radius_meters = 60 where id = 'gyeongju-bulguksa-10' and course_id = 'gyeongju-bulguksa';
-- gyeongnam-gimhae 3 김해민속박물관 (유지) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gyeongnam-gimhae-3' and course_id = 'gyeongnam-gimhae';
-- gyeongnam-namhae 1 독일마을 입구 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gyeongnam-namhae-1' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 8 독일마을 전망대 (유지) 반경 40 -> 60m
update public.heritage_spots set trigger_radius_meters = 60 where id = 'gyeongnam-namhae-8' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 9 맥주축제 광장 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gyeongnam-namhae-9' and course_id = 'gyeongnam-namhae';
-- gyeongnam-namhae 10 바래길 전망 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gyeongnam-namhae-10' and course_id = 'gyeongnam-namhae';
-- gyeongnam-tongyeong 7 동피랑 벽화골목 (미확정) 반경 40 -> 120m
update public.heritage_spots set trigger_radius_meters = 120 where id = 'gyeongnam-tongyeong-7' and course_id = 'gyeongnam-tongyeong';
-- gochang-moyangseong 1 오거리당산 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-moyangseong-1' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 8 맹종죽림 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-moyangseong-8' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 9 동헌 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-moyangseong-9' and course_id = 'gochang-moyangseong';
-- gochang-moyangseong 10 객사·풍화루 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-moyangseong-10' and course_id = 'gochang-moyangseong';
-- gochang-seonunsa 2 선운사 일주문 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-seonunsa-2' and course_id = 'gochang-seonunsa';
-- gochang-seonunsa 3 꽃무릇길·도솔천 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-seonunsa-3' and course_id = 'gochang-seonunsa';
-- gochang-seonunsa 7 선운사 동백나무숲 (유지) 반경 40 -> 60m
update public.heritage_spots set trigger_radius_meters = 60 where id = 'gochang-seonunsa-7' and course_id = 'gochang-seonunsa';
-- gochang-seonunsa 10 도솔암·마애여래좌상 (유지) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gochang-seonunsa-10' and course_id = 'gochang-seonunsa';
-- gochang-ungok 3 거대 고인돌 (유지) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-ungok-3' and course_id = 'gochang-ungok';
-- gochang-ungok 4 고인돌 채석장 (유지) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-ungok-4' and course_id = 'gochang-ungok';
-- gochang-ungok 5 고인돌 군집 (유지) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-ungok-5' and course_id = 'gochang-ungok';
-- gochang-ungok 6 운곡습지 생태연못 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gochang-ungok-6' and course_id = 'gochang-ungok';
-- gochang-ungok 7 생태둠벙 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gochang-ungok-7' and course_id = 'gochang-ungok';
-- gochang-ungok 8 조류관찰대 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'gochang-ungok-8' and course_id = 'gochang-ungok';
-- gochang-ungok 9 소망의 종 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'gochang-ungok-9' and course_id = 'gochang-ungok';
-- goheung-paryeongsan 3 능가사 부도 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'goheung-paryeongsan-3' and course_id = 'goheung-paryeongsan';
-- goheung-paryeongsan 4 흔들바위 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'goheung-paryeongsan-4' and course_id = 'goheung-paryeongsan';
-- goheung-sorokdo 2 녹동항·장어거리 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'goheung-sorokdo-2' and course_id = 'goheung-sorokdo';
-- goheung-sorokdo 3 마리안느·마가렛 기념공원 (미확정) 반경 40 -> 80m
update public.heritage_spots set trigger_radius_meters = 80 where id = 'goheung-sorokdo-3' and course_id = 'goheung-sorokdo';
-- goheung-sorokdo 4 소록대교 (미확정) 반경 40 -> 150m
update public.heritage_spots set trigger_radius_meters = 150 where id = 'goheung-sorokdo-4' and course_id = 'goheung-sorokdo';
-- goheung-sorokdo 5 송림 산책로 (미확정) 반경 40 -> 100m
update public.heritage_spots set trigger_radius_meters = 100 where id = 'goheung-sorokdo-5' and course_id = 'goheung-sorokdo';

-- [실행 후 검증] 교정/조정 대상 최종 값 + 동일 좌표 중복 점검
select id, course_id, order_num, name, lat, lng, trigger_radius_meters
from public.heritage_spots
where id in ('gochang-moyangseong-1', 'gochang-moyangseong-10', 'gochang-moyangseong-2', 'gochang-moyangseong-3', 'gochang-moyangseong-4', 'gochang-moyangseong-6', 'gochang-moyangseong-7', 'gochang-moyangseong-8', 'gochang-moyangseong-9', 'gochang-seonunsa-1', 'gochang-seonunsa-10', 'gochang-seonunsa-2', 'gochang-seonunsa-3', 'gochang-seonunsa-7', 'gochang-ungok-2', 'gochang-ungok-3', 'gochang-ungok-4', 'gochang-ungok-5', 'gochang-ungok-6', 'gochang-ungok-7', 'gochang-ungok-8', 'gochang-ungok-9', 'goheung-naero-7', 'goheung-naero-8', 'goheung-paryeongsan-10', 'goheung-paryeongsan-2', 'goheung-paryeongsan-3', 'goheung-paryeongsan-4', 'goheung-paryeongsan-5', 'goheung-paryeongsan-6', 'goheung-paryeongsan-7', 'goheung-paryeongsan-8', 'goheung-paryeongsan-9', 'goheung-sorokdo-2', 'goheung-sorokdo-3', 'goheung-sorokdo-4', 'goheung-sorokdo-5', 'goheung-sorokdo-7', 'goheung-sorokdo-8', 'goheung-sorokdo-9', 'gyeongju-bulguksa-1', 'gyeongju-bulguksa-10', 'gyeongju-bulguksa-2', 'gyeongju-bulguksa-8', 'gyeongju-bulguksa-9', 'gyeongnam-gimhae-1', 'gyeongnam-gimhae-10', 'gyeongnam-gimhae-2', 'gyeongnam-gimhae-3', 'gyeongnam-gimhae-4', 'gyeongnam-gimhae-5', 'gyeongnam-gimhae-6', 'gyeongnam-gimhae-7', 'gyeongnam-gimhae-8', 'gyeongnam-gimhae-9', 'gyeongnam-haein-1', 'gyeongnam-haein-10', 'gyeongnam-haein-2', 'gyeongnam-haein-3', 'gyeongnam-haein-8', 'gyeongnam-haein-9', 'gyeongnam-namhae-1', 'gyeongnam-namhae-10', 'gyeongnam-namhae-2', 'gyeongnam-namhae-3', 'gyeongnam-namhae-4', 'gyeongnam-namhae-5', 'gyeongnam-namhae-6', 'gyeongnam-namhae-7', 'gyeongnam-namhae-8', 'gyeongnam-namhae-9', 'gyeongnam-tongyeong-1', 'gyeongnam-tongyeong-10', 'gyeongnam-tongyeong-2', 'gyeongnam-tongyeong-3', 'gyeongnam-tongyeong-4', 'gyeongnam-tongyeong-5', 'gyeongnam-tongyeong-6', 'gyeongnam-tongyeong-7', 'gyeongnam-tongyeong-8', 'gyeongnam-tongyeong-9', 'sancheong-daewonsa-1', 'sancheong-daewonsa-2', 'sancheong-daewonsa-3', 'sancheong-daewonsa-4', 'sancheong-daewonsa-8', 'sancheong-daewonsa-9', 'sancheong-donguibogam-1', 'sancheong-donguibogam-2', 'sancheong-donguibogam-3', 'sancheong-donguibogam-4', 'sancheong-donguibogam-5', 'sancheong-donguibogam-6', 'sancheong-donguibogam-7', 'sancheong-donguibogam-8', 'sancheong-donguibogam-9', 'sancheong-namsa-1', 'sancheong-namsa-2', 'sancheong-namsa-3', 'sancheong-namsa-4', 'sancheong-namsa-5', 'sancheong-namsa-6', 'sancheong-namsa-7', 'sancheong-namsa-8', 'yeongcheon-eunhaesa-1', 'yeongcheon-eunhaesa-2', 'yeongcheon-eunhaesa-3', 'yeongcheon-eunhaesa-4', 'yeongcheon-eunhaesa-9', 'yeongcheon-imgoseowon-7', 'yeongcheon-imgoseowon-8', 'yeongcheon-imgoseowon-9', 'yeongcheon-mahyeonsan-1', 'yeongcheon-mahyeonsan-5', 'yeongcheon-mahyeonsan-6', 'yeongcheon-mahyeonsan-8', 'yeongcheon-mahyeonsan-9')
order by course_id, order_num;

select course_id, lat, lng, count(*) as dup_count
from public.heritage_spots
where course_id in ('sancheong-daewonsa', 'sancheong-donguibogam', 'sancheong-namsa', 'yeongcheon-eunhaesa', 'yeongcheon-imgoseowon', 'yeongcheon-mahyeonsan', 'gyeongju-bulguksa', 'gyeongnam-gimhae', 'gyeongnam-haein', 'gyeongnam-namhae', 'gyeongnam-tongyeong', 'gochang-moyangseong', 'gochang-seonunsa', 'gochang-ungok', 'goheung-naero', 'goheung-paryeongsan', 'goheung-sorokdo')
group by course_id, lat, lng having count(*) > 1;

-- ===== fix-coords-rest-b3.sql =====
-- 나길동 B3그룹(18코스) 좌표 교정안 — 2026-12-17
-- DB 실행 전 보고서(잔여-교정-부분-B3.md)의 결정사항 확인 필요. 멱등 UPDATE, 좌표/반경만 변경.
BEGIN;

-- 실행 전 검증: 대상 스팟 수와 현재 값
SELECT count(*) AS target_spots FROM heritage_spots WHERE id IN ('haenam-daeheungsa-1','haenam-daeheungsa-10','haenam-daeheungsa-2','haenam-daeheungsa-3','haenam-daeheungsa-4','haenam-daeheungsa-5','haenam-daeheungsa-7','haenam-daeheungsa-8','haenam-ttangkkeut-10','haenam-ttangkkeut-4','haenam-ttangkkeut-7','haenam-ttangkkeut-8','haenam-ttangkkeut-9','haenam-ulsuyeong-3','haenam-ulsuyeong-4','haenam-ulsuyeong-5','haenam-ulsuyeong-7','hoengseong-anheung-2','hoengseong-anheung-3','hoengseong-anheung-4','hoengseong-anheung-5','hoengseong-anheung-6','hoengseong-anheung-7','hoengseong-anheung-8','hoengseong-anheung-9','hoengseong-hosu-10','hoengseong-hosu-2','hoengseong-hosu-3','hoengseong-hosu-4','hoengseong-hosu-5','hoengseong-hosu-6','hoengseong-hosu-7','hoengseong-hosu-8','hoengseong-hosu-9','hoengseong-pungsuwon-1','hoengseong-pungsuwon-2','hoengseong-pungsuwon-4','hoengseong-pungsuwon-5','hoengseong-pungsuwon-6','hoengseong-pungsuwon-7','hoengseong-pungsuwon-8','hoengseong-pungsuwon-9','jangheung-borimsa-1','jangheung-borimsa-10','jangheung-borimsa-2','jangheung-borimsa-8','jangheung-borimsa-9','jangheung-tamjin-1','jangheung-tamjin-10','jangheung-tamjin-2','jangheung-tamjin-3','jangheung-tamjin-4','jangheung-tamjin-5','jangheung-tamjin-7','jangheung-tamjin-8','jangheung-tamjin-9','jangheung-woodland-1','jangheung-woodland-2','jangheung-woodland-3','jangheung-woodland-4','jangheung-woodland-5','jangheung-woodland-6','jangheung-woodland-7','jangheung-woodland-8','wando-bogildo-1','wando-bogildo-10','wando-bogildo-3','wando-bogildo-4','wando-bogildo-6','wando-bogildo-7','wando-bogildo-8','wando-cheonghaejin-1','wando-cheonghaejin-2','wando-cheonghaejin-3','wando-cheonghaejin-5','wando-cheonghaejin-6','wando-cheonghaejin-7','wando-cheonghaejin-8','wando-cheonghaejin-9','wando-cheongsando-1','wando-cheongsando-10','wando-cheongsando-2','wando-cheongsando-3','wando-cheongsando-5','wando-cheongsando-6','wando-cheongsando-7','wando-cheongsando-8','wando-cheongsando-9','yeongam-dogapsa-1','yeongam-dogapsa-2','yeongam-dogapsa-4','yeongam-dogapsa-5','yeongam-dogapsa-6','yeongam-dogapsa-7','yeongam-dogapsa-8','yeongam-dogapsa-9','yeongam-gurim-10','yeongam-gurim-3','yeongam-gurim-4','yeongam-gurim-5','yeongam-gurim-6','yeongam-gurim-7','yeongam-gurim-8','yeongam-gurim-9','yeongam-wolchulsan-2','yeongam-wolchulsan-3','yeongam-wolchulsan-4','yeongam-wolchulsan-7','yeongam-wolchulsan-8','yeonggwang-baeksu-2','yeonggwang-baeksu-4','yeonggwang-baeksu-5','yeonggwang-beopseongpo-1','yeonggwang-beopseongpo-10','yeonggwang-beopseongpo-2','yeonggwang-beopseongpo-3','yeonggwang-beopseongpo-4','yeonggwang-beopseongpo-5','yeonggwang-beopseongpo-6','yeonggwang-beopseongpo-7','yeonggwang-beopseongpo-8','yeonggwang-beopseongpo-9','yeonggwang-bulgapsa-10','yeonggwang-bulgapsa-2','yeonggwang-bulgapsa-3','yeonggwang-bulgapsa-4','yeonggwang-bulgapsa-5','yeonggwang-bulgapsa-6');

-- ===== 1부: 좌표 교정 32건 =====
-- haenam-daeheungsa 5. 해탈문 (신뢰도 중상, OSM 건물 way 중심)
UPDATE heritage_spots SET lat=34.476577, lng=126.615432 WHERE id='haenam-daeheungsa-5' AND (lat IS DISTINCT FROM 34.476577 OR lng IS DISTINCT FROM 126.615432);
-- haenam-daeheungsa 7. 금당천·가허루 (신뢰도 중, OSM 건물 way 중심)
UPDATE heritage_spots SET lat=34.476649, lng=126.616397 WHERE id='haenam-daeheungsa-7' AND (lat IS DISTINCT FROM 34.476649 OR lng IS DISTINCT FROM 126.616397);
-- haenam-daeheungsa 8. 침계루 (신뢰도 중상, OSM 건물 way 중심)
UPDATE heritage_spots SET lat=34.477137, lng=126.616616 WHERE id='haenam-daeheungsa-8' AND (lat IS DISTINCT FROM 34.477137 OR lng IS DISTINCT FROM 126.616616);
-- haenam-daeheungsa 10. 표충사 (신뢰도 중상, OSM 건물 way 중심)
UPDATE heritage_spots SET lat=34.474958, lng=126.616839 WHERE id='haenam-daeheungsa-10' AND (lat IS DISTINCT FROM 34.474958 OR lng IS DISTINCT FROM 126.616839);
-- jangheung-tamjin 2. 탐진강 둔치 (신뢰도 중, OSM 탐진강둔치공원 way 중심)
UPDATE heritage_spots SET lat=34.67555, lng=126.904876, trigger_radius_meters=100 WHERE id='jangheung-tamjin-2' AND (lat IS DISTINCT FROM 34.67555 OR lng IS DISTINCT FROM 126.904876 OR trigger_radius_meters IS DISTINCT FROM 100);
-- jangheung-tamjin 3. 예양교 (신뢰도 중상, OSM 예양교 way 중심)
UPDATE heritage_spots SET lat=34.676672, lng=126.90468 WHERE id='jangheung-tamjin-3' AND (lat IS DISTINCT FROM 34.676672 OR lng IS DISTINCT FROM 126.90468);
-- jangheung-tamjin 4. 정남진 물과학관 (신뢰도 상, TourAPI 인용(행원강변길 20))
UPDATE heritage_spots SET lat=34.686026, lng=126.900132 WHERE id='jangheung-tamjin-4' AND (lat IS DISTINCT FROM 34.686026 OR lng IS DISTINCT FROM 126.900132);
-- wando-bogildo 7. 낙서재 (신뢰도 중, OSM 건물 way 중심)
UPDATE heritage_spots SET lat=34.146252, lng=126.544767 WHERE id='wando-bogildo-7' AND (lat IS DISTINCT FROM 34.146252 OR lng IS DISTINCT FROM 126.544767);
-- wando-cheonghaejin 1. 장보고기념관 (신뢰도 상, TourAPI 인용(청해진로 1455))
UPDATE heritage_spots SET lat=34.355144, lng=126.73018 WHERE id='wando-cheonghaejin-1' AND (lat IS DISTINCT FROM 34.355144 OR lng IS DISTINCT FROM 126.73018);
-- wando-cheongsando 1. 도청항 (신뢰도 중상, OSM 청산도항 node)
UPDATE heritage_spots SET lat=34.181117, lng=126.854094, trigger_radius_meters=80 WHERE id='wando-cheongsando-1' AND (lat IS DISTINCT FROM 34.181117 OR lng IS DISTINCT FROM 126.854094 OR trigger_radius_meters IS DISTINCT FROM 80);
-- wando-cheongsando 5. 봄의 왈츠 세트장 (신뢰도 중상, OSM 봄의왈츠촬영지 node)
UPDATE heritage_spots SET lat=34.170091, lng=126.862414 WHERE id='wando-cheongsando-5' AND (lat IS DISTINCT FROM 34.170091 OR lng IS DISTINCT FROM 126.862414);
-- yeongam-dogapsa 1. 일주문 (신뢰도 중, OSM 일주문 건물 way 중심)
UPDATE heritage_spots SET lat=34.753814, lng=126.661062 WHERE id='yeongam-dogapsa-1' AND (lat IS DISTINCT FROM 34.753814 OR lng IS DISTINCT FROM 126.661062);
-- yeongam-dogapsa 4. 광제루 (신뢰도 중상, OSM 광제루 건물 way 중심)
UPDATE heritage_spots SET lat=34.752792, lng=126.66258 WHERE id='yeongam-dogapsa-4' AND (lat IS DISTINCT FROM 34.752792 OR lng IS DISTINCT FROM 126.66258);
-- yeongam-dogapsa 5. 오층석탑 (신뢰도 중상, 국가유산 공간정보 인용)
UPDATE heritage_spots SET lat=34.752822, lng=126.662876 WHERE id='yeongam-dogapsa-5' AND (lat IS DISTINCT FROM 34.752822 OR lng IS DISTINCT FROM 126.662876);
-- yeongam-dogapsa 6. 대웅보전 (신뢰도 중상, OSM 대웅보전 건물 way 중심)
UPDATE heritage_spots SET lat=34.752823, lng=126.663272 WHERE id='yeongam-dogapsa-6' AND (lat IS DISTINCT FROM 34.752823 OR lng IS DISTINCT FROM 126.663272);
-- yeongam-gurim 3. 하정웅미술관 (신뢰도 상, TourAPI 인용(구림로 96))
UPDATE heritage_spots SET lat=34.760647, lng=126.621769 WHERE id='yeongam-gurim-3' AND (lat IS DISTINCT FROM 34.760647 OR lng IS DISTINCT FROM 126.621769);
-- yeongam-gurim 4. 죽정서원 (신뢰도 중상, OSM 죽정서원 건물 way 중심)
UPDATE heritage_spots SET lat=34.763076, lng=126.622977 WHERE id='yeongam-gurim-4' AND (lat IS DISTINCT FROM 34.763076 OR lng IS DISTINCT FROM 126.622977);
-- yeongam-gurim 7. 왕인박사유적지 영월관 (신뢰도 중상, 공공데이터 왕인박사기념관 좌표)
UPDATE heritage_spots SET lat=34.75653, lng=126.629121 WHERE id='yeongam-gurim-7' AND (lat IS DISTINCT FROM 34.75653 OR lng IS DISTINCT FROM 126.629121);
-- yeongam-wolchulsan 2. 천황사 (신뢰도 중상, OSM 천황사 node)
UPDATE heritage_spots SET lat=34.771588, lng=126.71631 WHERE id='yeongam-wolchulsan-2' AND (lat IS DISTINCT FROM 34.771588 OR lng IS DISTINCT FROM 126.71631);
-- yeongam-wolchulsan 3. 구름다리 (신뢰도 중상, OSM 구름다리 viewpoint node)
UPDATE heritage_spots SET lat=34.768847, lng=126.711828 WHERE id='yeongam-wolchulsan-3' AND (lat IS DISTINCT FROM 34.768847 OR lng IS DISTINCT FROM 126.711828);
-- yeonggwang-beopseongpo 1. 굴비거리 (신뢰도 상, TourAPI 인용(굴비로2길 11-10))
UPDATE heritage_spots SET lat=35.361582, lng=126.446644, trigger_radius_meters=80 WHERE id='yeonggwang-beopseongpo-1' AND (lat IS DISTINCT FROM 35.361582 OR lng IS DISTINCT FROM 126.446644 OR trigger_radius_meters IS DISTINCT FROM 80);
-- yeonggwang-beopseongpo 2. 한두름교 (신뢰도 하(대체), 굴비거리 대표점 대체)
UPDATE heritage_spots SET lat=35.361582, lng=126.446644, trigger_radius_meters=120 WHERE id='yeonggwang-beopseongpo-2' AND (lat IS DISTINCT FROM 35.361582 OR lng IS DISTINCT FROM 126.446644 OR trigger_radius_meters IS DISTINCT FROM 120);
-- yeonggwang-beopseongpo 3. 법성항 (신뢰도 상, 해양수산부 공공데이터 인용(굴비로1길 37))
UPDATE heritage_spots SET lat=35.361435, lng=126.439939, trigger_radius_meters=80 WHERE id='yeonggwang-beopseongpo-3' AND (lat IS DISTINCT FROM 35.361435 OR lng IS DISTINCT FROM 126.439939 OR trigger_radius_meters IS DISTINCT FROM 80);
-- yeonggwang-beopseongpo 4. 숲쟁이공원 (신뢰도 중, 국가유산 공간정보 인용(법성진 숲쟁이))
UPDATE heritage_spots SET lat=35.363792, lng=126.440502, trigger_radius_meters=100 WHERE id='yeonggwang-beopseongpo-4' AND (lat IS DISTINCT FROM 35.363792 OR lng IS DISTINCT FROM 126.440502 OR trigger_radius_meters IS DISTINCT FROM 100);
-- yeonggwang-beopseongpo 5. 법성진성 (신뢰도 중상, 국가유산 공간정보 인용)
UPDATE heritage_spots SET lat=35.364197, lng=126.440264, trigger_radius_meters=100 WHERE id='yeonggwang-beopseongpo-5' AND (lat IS DISTINCT FROM 35.364197 OR lng IS DISTINCT FROM 126.440264 OR trigger_radius_meters IS DISTINCT FROM 100);
-- yeonggwang-beopseongpo 6. 단오제전수교육관 (신뢰도 중상, 지도 장소값(단오마당/전수교육관))
UPDATE heritage_spots SET lat=35.362736, lng=126.436004, trigger_radius_meters=60 WHERE id='yeonggwang-beopseongpo-6' AND (lat IS DISTINCT FROM 35.362736 OR lng IS DISTINCT FROM 126.436004 OR trigger_radius_meters IS DISTINCT FROM 60);
-- yeonggwang-beopseongpo 7. 백제불교최초도래지 상징문 (신뢰도 하(대체), TourAPI 백제불교최초도래지 대표점 대체)
UPDATE heritage_spots SET lat=35.361998, lng=126.430307, trigger_radius_meters=150 WHERE id='yeonggwang-beopseongpo-7' AND (lat IS DISTINCT FROM 35.361998 OR lng IS DISTINCT FROM 126.430307 OR trigger_radius_meters IS DISTINCT FROM 150);
-- yeonggwang-beopseongpo 8. 간다라유물관 (신뢰도 하(대체), TourAPI 백제불교최초도래지 대표점 대체)
UPDATE heritage_spots SET lat=35.361998, lng=126.430307, trigger_radius_meters=150 WHERE id='yeonggwang-beopseongpo-8' AND (lat IS DISTINCT FROM 35.361998 OR lng IS DISTINCT FROM 126.430307 OR trigger_radius_meters IS DISTINCT FROM 150);
-- yeonggwang-beopseongpo 9. 만다라광장 (신뢰도 하(대체), TourAPI 백제불교최초도래지 대표점 대체)
UPDATE heritage_spots SET lat=35.361998, lng=126.430307, trigger_radius_meters=150 WHERE id='yeonggwang-beopseongpo-9' AND (lat IS DISTINCT FROM 35.361998 OR lng IS DISTINCT FROM 126.430307 OR trigger_radius_meters IS DISTINCT FROM 150);
-- yeonggwang-beopseongpo 10. 사면대불상 (신뢰도 하(대체), TourAPI 백제불교최초도래지 대표점 대체)
UPDATE heritage_spots SET lat=35.361998, lng=126.430307, trigger_radius_meters=150 WHERE id='yeonggwang-beopseongpo-10' AND (lat IS DISTINCT FROM 35.361998 OR lng IS DISTINCT FROM 126.430307 OR trigger_radius_meters IS DISTINCT FROM 150);
-- hoengseong-anheung 8. 실미교 (신뢰도 중상, OSM 실미교 way 중심)
UPDATE heritage_spots SET lat=37.410305, lng=128.154159 WHERE id='hoengseong-anheung-8' AND (lat IS DISTINCT FROM 37.410305 OR lng IS DISTINCT FROM 128.154159);
-- hoengseong-pungsuwon 5. 구 사제관·유물전시관 (신뢰도 중, 국가유산 공간정보 인용(구 사제관))
UPDATE heritage_spots SET lat=37.529436, lng=127.818829 WHERE id='hoengseong-pungsuwon-5' AND (lat IS DISTINCT FROM 37.529436 OR lng IS DISTINCT FROM 127.818829);

-- ===== 2부: 반경 확대 (미확정 95 + 유지 1) — 선택 실행 =====
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='haenam-daeheungsa-1' AND trigger_radius_meters IS DISTINCT FROM 80; -- haenam-daeheungsa 1. 장춘숲길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='haenam-daeheungsa-2' AND trigger_radius_meters IS DISTINCT FROM 80; -- haenam-daeheungsa 2. 피안교
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='haenam-daeheungsa-3' AND trigger_radius_meters IS DISTINCT FROM 60; -- haenam-daeheungsa 3. 일주문
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='haenam-daeheungsa-4' AND trigger_radius_meters IS DISTINCT FROM 60; -- haenam-daeheungsa 4. 부도전
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='haenam-ttangkkeut-4' AND trigger_radius_meters IS DISTINCT FROM 100; -- haenam-ttangkkeut 4. 땅끝마을
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='haenam-ttangkkeut-7' AND trigger_radius_meters IS DISTINCT FROM 60; -- haenam-ttangkkeut 7. 갈두산 봉수대터
UPDATE heritage_spots SET trigger_radius_meters=150 WHERE id='haenam-ttangkkeut-8' AND trigger_radius_meters IS DISTINCT FROM 150; -- haenam-ttangkkeut 8. 땅끝탑
UPDATE heritage_spots SET trigger_radius_meters=150 WHERE id='haenam-ttangkkeut-9' AND trigger_radius_meters IS DISTINCT FROM 150; -- haenam-ttangkkeut 9. 땅끝탑 스카이워크
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='haenam-ttangkkeut-10' AND trigger_radius_meters IS DISTINCT FROM 100; -- haenam-ttangkkeut 10. 땅끝 해안산책로
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='haenam-ulsuyeong-3' AND trigger_radius_meters IS DISTINCT FROM 60; -- haenam-ulsuyeong 3. 기념전시관 전망시설
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='haenam-ulsuyeong-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- haenam-ulsuyeong 4. 명량대첩탑
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='haenam-ulsuyeong-5' AND trigger_radius_meters IS DISTINCT FROM 60; -- haenam-ulsuyeong 5. 충무공 유물전시관
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='haenam-ulsuyeong-7' AND trigger_radius_meters IS DISTINCT FROM 80; -- haenam-ulsuyeong 7. 우수영 전망대
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='jangheung-borimsa-1' AND trigger_radius_meters IS DISTINCT FROM 80; -- jangheung-borimsa 1. 보림사 입구
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-borimsa-2' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-borimsa 2. 사천왕문
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-borimsa-8' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-borimsa 8. 동·서 승탑
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-borimsa-9' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-borimsa 9. 비자나무숲
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-borimsa-10' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-borimsa 10. 야생 차밭
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-tamjin-1' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-tamjin 1. 정남진 장흥 토요시장
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-tamjin-5' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-tamjin 5. 탐진강 강변 산책로
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-tamjin-7' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-tamjin 7. 장흥교도소 아카이브관
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-tamjin-8' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-tamjin 8. 접견실
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-tamjin-9' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-tamjin 9. 연무관·영화로운 책방
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-tamjin-10' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-tamjin 10. 여사동·교정역사전시관
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='jangheung-woodland-1' AND trigger_radius_meters IS DISTINCT FROM 80; -- jangheung-woodland 1. 우드랜드 입구
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-woodland-2' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-woodland 2. 억불대
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-woodland-3' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-woodland 3. 목재문화체험관
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-woodland-4' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-woodland 4. 생태건축체험장
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='jangheung-woodland-5' AND trigger_radius_meters IS DISTINCT FROM 60; -- jangheung-woodland 5. 편백소금집
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-woodland-6' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-woodland 6. 치유의숲
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='jangheung-woodland-7' AND trigger_radius_meters IS DISTINCT FROM 100; -- jangheung-woodland 7. 말레길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='jangheung-woodland-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- jangheung-woodland 8. 며느리바위
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-bogildo-1' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-bogildo 1. 고산문학체험공원
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='wando-bogildo-3' AND trigger_radius_meters IS DISTINCT FROM 60; -- wando-bogildo 3. 판석보·칠암
UPDATE heritage_spots SET trigger_radius_meters=120 WHERE id='wando-bogildo-4' AND trigger_radius_meters IS DISTINCT FROM 120; -- wando-bogildo 4. 낭음계 계류길
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='wando-bogildo-6' AND trigger_radius_meters IS DISTINCT FROM 60; -- wando-bogildo 6. 무민당
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-bogildo-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-bogildo 8. 소은병·병풍바위
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-bogildo-10' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-bogildo 10. 부용동 돌담길
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheonghaejin-2' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheonghaejin 2. 장좌마을
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-cheonghaejin-3' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-cheonghaejin 3. 장도 목교
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='wando-cheonghaejin-5' AND trigger_radius_meters IS DISTINCT FROM 60; -- wando-cheonghaejin 5. 내성문
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='wando-cheonghaejin-6' AND trigger_radius_meters IS DISTINCT FROM 60; -- wando-cheonghaejin 6. 고대
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='wando-cheonghaejin-7' AND trigger_radius_meters IS DISTINCT FROM 60; -- wando-cheonghaejin 7. 청해정 우물
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-cheonghaejin-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-cheonghaejin 8. 장도 정상부·토성
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheonghaejin-9' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheonghaejin 9. 목책 해안
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheongsando-2' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheongsando 2. 갤러리길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-cheongsando-3' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-cheongsando 3. 동구정·노송길
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheongsando-6' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheongsando 6. 화랑포 갯돌밭
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheongsando-7' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheongsando 7. 읍리앞개
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='wando-cheongsando-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- wando-cheongsando 8. 서편제 촬영가옥
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheongsando-9' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheongsando 9. 청산진성·고인돌공원
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='wando-cheongsando-10' AND trigger_radius_meters IS DISTINCT FROM 100; -- wando-cheongsando 10. 읍리 해변
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeongam-dogapsa-2' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeongam-dogapsa 2. 해탈문 가는 숲길
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='yeongam-dogapsa-7' AND trigger_radius_meters IS DISTINCT FROM 60; -- yeongam-dogapsa 7. 미륵전 석조여래좌상
UPDATE heritage_spots SET trigger_radius_meters=150 WHERE id='yeongam-dogapsa-8' AND trigger_radius_meters IS DISTINCT FROM 150; -- yeongam-dogapsa 8. 명부전·국사전
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='yeongam-dogapsa-9' AND trigger_radius_meters IS DISTINCT FROM 60; -- yeongam-dogapsa 9. 도선국사·수미선사비
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='yeongam-gurim-5' AND trigger_radius_meters IS DISTINCT FROM 60; -- yeongam-gurim 5. 회사정
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='yeongam-gurim-6' AND trigger_radius_meters IS DISTINCT FROM 60; -- yeongam-gurim 6. 죽림정
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='yeongam-gurim-8' AND trigger_radius_meters IS DISTINCT FROM 100; -- yeongam-gurim 8. 왕인묘
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='yeongam-gurim-9' AND trigger_radius_meters IS DISTINCT FROM 100; -- yeongam-gurim 9. 천인천자문·태극정원
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='yeongam-gurim-10' AND trigger_radius_meters IS DISTINCT FROM 100; -- yeongam-gurim 10. 성천·유허비
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeongam-wolchulsan-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeongam-wolchulsan 4. 사자봉
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeongam-wolchulsan-7' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeongam-wolchulsan 7. 광암터
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeongam-wolchulsan-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeongam-wolchulsan 8. 바람폭포
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-baeksu-2' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-baeksu 2. 칠산정
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-baeksu-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-baeksu 4. 전망쉼터
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-baeksu-5' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-baeksu 5. 노을종
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='yeonggwang-bulgapsa-2' AND trigger_radius_meters IS DISTINCT FROM 100; -- yeonggwang-bulgapsa 2. 불갑저수지 생태탐방로
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-bulgapsa-3' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-bulgapsa 3. 불갑테마공원 천년방아
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-bulgapsa-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-bulgapsa 4. 불갑테마공원 연못·데크
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='yeonggwang-bulgapsa-5' AND trigger_radius_meters IS DISTINCT FROM 100; -- yeonggwang-bulgapsa 5. 불갑사 꽃무릇길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-bulgapsa-6' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-bulgapsa 6. 불갑사 천왕문
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='yeonggwang-bulgapsa-10' AND trigger_radius_meters IS DISTINCT FROM 80; -- yeonggwang-bulgapsa 10. 동백골
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-anheung-2' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-anheung 2. 찐빵관·공방
UPDATE heritage_spots SET trigger_radius_meters=120 WHERE id='hoengseong-anheung-3' AND trigger_radius_meters IS DISTINCT FROM 120; -- hoengseong-anheung 3. 찐빵거리
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-anheung-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-anheung 4. 안흥찐빵 기념비
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='hoengseong-anheung-5' AND trigger_radius_meters IS DISTINCT FROM 100; -- hoengseong-anheung 5. 주천강변길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-anheung-6' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-anheung 6. 섶다리
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-anheung-7' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-anheung 7. 관말공원
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='hoengseong-anheung-9' AND trigger_radius_meters IS DISTINCT FROM 100; -- hoengseong-anheung 9. 안흥 골목
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-hosu-2' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-hosu 2. 화성옛터 전시관
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-hosu-3' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-hosu 3. 가족 조형물
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-hosu-4' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-hosu 4. 나무놀이터·노을쉼터
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-hosu-5' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-hosu 5. 원두막쉼터
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-hosu-6' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-hosu 6. 목교
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='hoengseong-hosu-7' AND trigger_radius_meters IS DISTINCT FROM 100; -- hoengseong-hosu 7. 호수 쉼터
UPDATE heritage_spots SET trigger_radius_meters=100 WHERE id='hoengseong-hosu-8' AND trigger_radius_meters IS DISTINCT FROM 100; -- hoengseong-hosu 8. 산림욕장
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-hosu-9' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-hosu 9. 타이타닉 전망대
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-hosu-10' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-hosu 10. 오솔길 전망대
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-pungsuwon-1' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-pungsuwon 1. 입구 비석
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-pungsuwon-2' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-pungsuwon 2. 느티나무·마당
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-pungsuwon-4' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-pungsuwon 4. 정규하 신부 동상
UPDATE heritage_spots SET trigger_radius_meters=60 WHERE id='hoengseong-pungsuwon-6' AND trigger_radius_meters IS DISTINCT FROM 60; -- hoengseong-pungsuwon 6. 예수성심상
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-pungsuwon-7' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-pungsuwon 7. 십자가의 길
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-pungsuwon-8' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-pungsuwon 8. 성체현양동산
UPDATE heritage_spots SET trigger_radius_meters=80 WHERE id='hoengseong-pungsuwon-9' AND trigger_radius_meters IS DISTINCT FROM 80; -- hoengseong-pungsuwon 9. 게세마니동산

-- ===== 순서 변경안 (주석 처리, 결정 후 해제) =====
-- 우수영 명량대첩비를 마지막으로: 시나리오 영향 확인 후 order_num 재배열 필요 (unique 제약 여부 확인)
-- UPDATE heritage_spots SET order_num=10 WHERE id='haenam-ulsuyeong-6';
-- UPDATE heritage_spots SET order_num=order_num-1 WHERE course_id='haenam-ulsuyeong' AND order_num BETWEEN 7 AND 9;

-- 실행 후 검증
SELECT id, course_id, order_num, name, lat, lng, trigger_radius_meters FROM heritage_spots WHERE id IN ('haenam-daeheungsa-1','haenam-daeheungsa-10','haenam-daeheungsa-2','haenam-daeheungsa-3','haenam-daeheungsa-4','haenam-daeheungsa-5','haenam-daeheungsa-7','haenam-daeheungsa-8','haenam-ttangkkeut-10','haenam-ttangkkeut-4','haenam-ttangkkeut-7','haenam-ttangkkeut-8','haenam-ttangkkeut-9','haenam-ulsuyeong-3','haenam-ulsuyeong-4','haenam-ulsuyeong-5','haenam-ulsuyeong-7','hoengseong-anheung-2','hoengseong-anheung-3','hoengseong-anheung-4','hoengseong-anheung-5','hoengseong-anheung-6','hoengseong-anheung-7','hoengseong-anheung-8','hoengseong-anheung-9','hoengseong-hosu-10','hoengseong-hosu-2','hoengseong-hosu-3','hoengseong-hosu-4','hoengseong-hosu-5','hoengseong-hosu-6','hoengseong-hosu-7','hoengseong-hosu-8','hoengseong-hosu-9','hoengseong-pungsuwon-1','hoengseong-pungsuwon-2','hoengseong-pungsuwon-4','hoengseong-pungsuwon-5','hoengseong-pungsuwon-6','hoengseong-pungsuwon-7','hoengseong-pungsuwon-8','hoengseong-pungsuwon-9','jangheung-borimsa-1','jangheung-borimsa-10','jangheung-borimsa-2','jangheung-borimsa-8','jangheung-borimsa-9','jangheung-tamjin-1','jangheung-tamjin-10','jangheung-tamjin-2','jangheung-tamjin-3','jangheung-tamjin-4','jangheung-tamjin-5','jangheung-tamjin-7','jangheung-tamjin-8','jangheung-tamjin-9','jangheung-woodland-1','jangheung-woodland-2','jangheung-woodland-3','jangheung-woodland-4','jangheung-woodland-5','jangheung-woodland-6','jangheung-woodland-7','jangheung-woodland-8','wando-bogildo-1','wando-bogildo-10','wando-bogildo-3','wando-bogildo-4','wando-bogildo-6','wando-bogildo-7','wando-bogildo-8','wando-cheonghaejin-1','wando-cheonghaejin-2','wando-cheonghaejin-3','wando-cheonghaejin-5','wando-cheonghaejin-6','wando-cheonghaejin-7','wando-cheonghaejin-8','wando-cheonghaejin-9','wando-cheongsando-1','wando-cheongsando-10','wando-cheongsando-2','wando-cheongsando-3','wando-cheongsando-5','wando-cheongsando-6','wando-cheongsando-7','wando-cheongsando-8','wando-cheongsando-9','yeongam-dogapsa-1','yeongam-dogapsa-2','yeongam-dogapsa-4','yeongam-dogapsa-5','yeongam-dogapsa-6','yeongam-dogapsa-7','yeongam-dogapsa-8','yeongam-dogapsa-9','yeongam-gurim-10','yeongam-gurim-3','yeongam-gurim-4','yeongam-gurim-5','yeongam-gurim-6','yeongam-gurim-7','yeongam-gurim-8','yeongam-gurim-9','yeongam-wolchulsan-2','yeongam-wolchulsan-3','yeongam-wolchulsan-4','yeongam-wolchulsan-7','yeongam-wolchulsan-8','yeonggwang-baeksu-2','yeonggwang-baeksu-4','yeonggwang-baeksu-5','yeonggwang-beopseongpo-1','yeonggwang-beopseongpo-10','yeonggwang-beopseongpo-2','yeonggwang-beopseongpo-3','yeonggwang-beopseongpo-4','yeonggwang-beopseongpo-5','yeonggwang-beopseongpo-6','yeonggwang-beopseongpo-7','yeonggwang-beopseongpo-8','yeonggwang-beopseongpo-9','yeonggwang-bulgapsa-10','yeonggwang-bulgapsa-2','yeonggwang-bulgapsa-3','yeonggwang-bulgapsa-4','yeonggwang-bulgapsa-5','yeonggwang-bulgapsa-6') ORDER BY course_id, order_num;

COMMIT;

-- ===== fix-coords-rest-b4.sql =====
-- 나길동 B4그룹(21코스) 좌표 교정안 — 2026-12-17 작성, 미실행
-- 좌표/반경만 변경, 멱등 UPDATE. 실행 전후 검증 SELECT 포함.

-- [실행 전] 현재 값 확인
select id, course_id, order_num, name, lat, lng, trigger_radius_meters from public.heritage_spots where id in ('jecheon-baeron-1','jecheon-baeron-2','jecheon-baeron-3','jecheon-baeron-4','jecheon-baeron-5','jecheon-baeron-6','jecheon-baeron-7','jecheon-baeron-8','jecheon-baeron-9','jecheon-baeron-10','jecheon-cheongpung-10','jecheon-uirimji-2','jecheon-uirimji-3','jecheon-uirimji-4','jecheon-uirimji-5','jecheon-uirimji-6','jecheon-uirimji-7','jecheon-uirimji-8','jecheon-uirimji-9','seocheon-ecology-3','seocheon-ecology-4','seocheon-ecology-6','seocheon-ecology-9','seocheon-ecology-10','seocheon-hansan-2','seocheon-hansan-3','seocheon-hansan-4','seocheon-hansan-5','seocheon-hansan-7','seocheon-hansan-8','seocheon-hansan-9','seocheon-janghang-2','seocheon-janghang-3','seocheon-janghang-4','seocheon-janghang-5','seocheon-janghang-6','seocheon-janghang-8','taean-kkotji-1','taean-kkotji-2','taean-kkotji-4','taean-kkotji-6','taean-kkotji-7','taean-kkotji-8','taean-manripo-1','taean-manripo-3','taean-manripo-4','taean-manripo-5','taean-manripo-7','taean-manripo-8','taean-sinduri-2','taean-sinduri-3','taean-sinduri-4','taean-sinduri-5','taean-sinduri-6','taean-sinduri-7','pyeongchang-bongpyeong-2','pyeongchang-bongpyeong-3','pyeongchang-bongpyeong-4','pyeongchang-bongpyeong-5','pyeongchang-bongpyeong-6','pyeongchang-bongpyeong-7','pyeongchang-bongpyeong-8','pyeongchang-haneul-1','pyeongchang-haneul-2','pyeongchang-haneul-3','pyeongchang-haneul-4','pyeongchang-haneul-5','pyeongchang-haneul-6','pyeongchang-haneul-7','pyeongchang-haneul-8','pyeongchang-haneul-9','pyeongchang-seonjaegil-2','pyeongchang-seonjaegil-3','pyeongchang-seonjaegil-5','pyeongchang-seonjaegil-7','yeongwol-cheongnyeongpo-1','yeongwol-cheongnyeongpo-4','yeongwol-cheongnyeongpo-5','yeongwol-cheongnyeongpo-6','yeongwol-cheongnyeongpo-7','yeongwol-cheongnyeongpo-8','yeongwol-hanbando-1','yeongwol-hanbando-2','yeongwol-hanbando-3','yeongwol-hanbando-5','yeongwol-hanbando-7','yeongwol-hanbando-8','yeongwol-hanbando-9','yeongwol-kimsatgat-2','yeongwol-kimsatgat-3','yeongwol-kimsatgat-4','yeongwol-kimsatgat-7','yeongwol-kimsatgat-8','yeongwol-kimsatgat-9','bangkok-rattanakosin-6','bangkok-pinehurst-ayutthaya-1','bangkok-pinehurst-ayutthaya-4','bangkok-pinehurst-ayutthaya-8','phuquoc-north-1','phuquoc-north-2','phuquoc-north-3','phuquoc-north-4','phuquoc-north-5','phuquoc-north-6','phuquoc-north-7','phuquoc-north-8','phuquoc-north-9','phuquoc-north-10','phuquoc-south-3','phuquoc-south-4','phuquoc-south-5','phuquoc-south-7','phuquoc-south-8','phuquoc-south-10') order by course_id, order_num;

begin;
-- jecheon-baeron 1 입구 다리 미확정 반경만 40->60 (입구 다리 개별 피처 없음, 성지 진입로 인근)
update public.heritage_spots set trigger_radius_meters=60 where id='jecheon-baeron-1' and course_id='jecheon-baeron';
-- jecheon-baeron 2 은총의 성모마리아 기도학교 미확정 반경만 40->80 (OSM 개별 피처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-baeron-2' and course_id='jecheon-baeron';
-- jecheon-baeron 3 정원·마음을 비우는 연못 이동 76m 신뢰도 높음 https://www.openstreetmap.org/way/1390746246
update public.heritage_spots set lat=37.161108, lng=128.083429, trigger_radius_meters=40 where id='jecheon-baeron-3' and course_id='jecheon-baeron';
-- jecheon-baeron 4 최양업 신부 기념성당 이동 147m 신뢰도 높음 https://www.openstreetmap.org/way/1390746232
update public.heritage_spots set lat=37.160547, lng=128.082544, trigger_radius_meters=40 where id='jecheon-baeron-4' and course_id='jecheon-baeron';
-- jecheon-baeron 5 성모상·로사리오길 미확정 반경만 40->80 (OSM 개별 피처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-baeron-5' and course_id='jecheon-baeron';
-- jecheon-baeron 6 성모동굴 미확정 반경만 40->80 (OSM 개별 피처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-baeron-6' and course_id='jecheon-baeron';
-- jecheon-baeron 7 황사영 백서 토굴 미확정 반경만 40->80 (OSM 개별 피처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-baeron-7' and course_id='jecheon-baeron';
-- jecheon-baeron 8 성 요셉 신학당 터 이동 164m 신뢰도 높음 https://www.openstreetmap.org/way/1390746214
update public.heritage_spots set lat=37.161706, lng=128.08306, trigger_radius_meters=40 where id='jecheon-baeron-8' and course_id='jecheon-baeron';
-- jecheon-baeron 9 십자가의 길 미확정 반경만 40->80 (OSM 개별 피처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-baeron-9' and course_id='jecheon-baeron';
-- jecheon-baeron 10 최양업 신부 묘소 이동 191m 신뢰도 높음 https://www.openstreetmap.org/node/12873497292
update public.heritage_spots set lat=37.161888, lng=128.083968, trigger_radius_meters=40 where id='jecheon-baeron-10' and course_id='jecheon-baeron';
-- jecheon-cheongpung 10 망월루·망월산성 미확정 반경만 40->100 (망월루 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=100 where id='jecheon-cheongpung-10' and course_id='jecheon-cheongpung';
-- jecheon-uirimji 2 제림 노송 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-uirimji-2' and course_id='jecheon-uirimji';
-- jecheon-uirimji 3 영호정 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-uirimji-3' and course_id='jecheon-uirimji';
-- jecheon-uirimji 4 경호루 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-uirimji-4' and course_id='jecheon-uirimji';
-- jecheon-uirimji 5 용추폭포 전망대 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-uirimji-5' and course_id='jecheon-uirimji';
-- jecheon-uirimji 6 솔밭공원 이동 350m 신뢰도 중간 https://www.openstreetmap.org/way/471754916
update public.heritage_spots set lat=37.183282, lng=128.205344, trigger_radius_meters=100 where id='jecheon-uirimji-6' and course_id='jecheon-uirimji';
-- jecheon-uirimji 7 비룡담저수지 이동 477m 신뢰도 중간 https://www.openstreetmap.org/way/466045520
update public.heritage_spots set lat=37.187666, lng=128.203221, trigger_radius_meters=120 where id='jecheon-uirimji-7' and course_id='jecheon-uirimji';
-- jecheon-uirimji 8 비룡담 전망대 미확정 반경만 40->60 (전망대 개별 출처 없음(주차장 25m 인근))
update public.heritage_spots set trigger_radius_meters=60 where id='jecheon-uirimji-8' and course_id='jecheon-uirimji';
-- jecheon-uirimji 9 한방치유숲길 유지 반경만 40->80 (지도 장소와 동일, 숲길 구간형이라 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='jecheon-uirimji-9' and course_id='jecheon-uirimji';
-- seocheon-ecology 3 한반도숲·DMZ전시원 미확정 반경만 40->120 (한반도숲 면형, 출처 대표점 서로 200m 이상 차이)
update public.heritage_spots set trigger_radius_meters=120 where id='seocheon-ecology-3' and course_id='seocheon-ecology';
-- seocheon-ecology 4 습지생태원 이동 354m 신뢰도 중간 https://www.openstreetmap.org/way/812554194
update public.heritage_spots set lat=36.038564, lng=126.718712, trigger_radius_meters=80 where id='seocheon-ecology-4' and course_id='seocheon-ecology';
-- seocheon-ecology 6 열대관 이동 55m 신뢰도 높음 https://www.openstreetmap.org/way/812554153
update public.heritage_spots set lat=36.038032, lng=126.719895, trigger_radius_meters=40 where id='seocheon-ecology-6' and course_id='seocheon-ecology';
-- seocheon-ecology 9 온대관 이동 78m 신뢰도 높음 https://www.openstreetmap.org/way/812554152
update public.heritage_spots set lat=36.036425, lng=126.719902, trigger_radius_meters=40 where id='seocheon-ecology-9' and course_id='seocheon-ecology';
-- seocheon-ecology 10 극지관 미확정 반경만 40->60 (극지관 OSM 피처 없음, 에코리움 내부)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-ecology-10' and course_id='seocheon-ecology';
-- seocheon-hansan 2 시연공방 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-2' and course_id='seocheon-hansan';
-- seocheon-hansan 3 토속관·모시각 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-3' and course_id='seocheon-hansan';
-- seocheon-hansan 4 전수교육관 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-4' and course_id='seocheon-hansan';
-- seocheon-hansan 5 모시풀 재배지 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-5' and course_id='seocheon-hansan';
-- seocheon-hansan 7 지현리 삼층석탑 미확정 반경만 40->80 (삼층석탑 개별 좌표 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='seocheon-hansan-7' and course_id='seocheon-hansan';
-- seocheon-hansan 8 소곡주갤러리 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-8' and course_id='seocheon-hansan';
-- seocheon-hansan 9 소곡주체험장 미확정 반경만 40->60 (부지 내부/인근 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-hansan-9' and course_id='seocheon-hansan';
-- seocheon-janghang 2 생명의탑 미확정 반경만 40->60 (생명의탑 개별 출처 없음, 1번과 14m 간격)
update public.heritage_spots set trigger_radius_meters=60 where id='seocheon-janghang-2' and course_id='seocheon-janghang';
-- seocheon-janghang 3 장항송림 입구 미확정 반경만 40->80 (구간/조망형, 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='seocheon-janghang-3' and course_id='seocheon-janghang';
-- seocheon-janghang 4 맥문동길 미확정 반경만 40->80 (구간/조망형, 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='seocheon-janghang-4' and course_id='seocheon-janghang';
-- seocheon-janghang 5 해송 산책로 조망점 미확정 반경만 40->80 (구간/조망형, 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='seocheon-janghang-5' and course_id='seocheon-janghang';
-- seocheon-janghang 6 갯벌 조망점 미확정 반경만 40->100 (갯벌 조망점, 해안선 바다쪽 6m(갯벌 위 정상 범위))
update public.heritage_spots set trigger_radius_meters=100 where id='seocheon-janghang-6' and course_id='seocheon-janghang';
-- seocheon-janghang 8 기벌포해전 전망대 미확정 반경만 40->80 (구간/조망형, 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='seocheon-janghang-8' and course_id='seocheon-janghang';
-- taean-kkotji 1 밧개해변 미확정 반경만 40->120 (해변 구간형, OSM 해변 폴리곤 중심 252m 남쪽)
update public.heritage_spots set trigger_radius_meters=120 where id='taean-kkotji-1' and course_id='taean-kkotji';
-- taean-kkotji 2 두여전망대 이동 271m 신뢰도 높음 https://www.openstreetmap.org/node/12619902431
update public.heritage_spots set lat=36.538026, lng=126.327128, trigger_radius_meters=40 where id='taean-kkotji-2' and course_id='taean-kkotji';
-- taean-kkotji 4 방포항 미확정 반경만 40->80 (방포항 개별 출처 없음, 해안선 바다쪽 25m(항구 범위))
update public.heritage_spots set trigger_radius_meters=80 where id='taean-kkotji-4' and course_id='taean-kkotji';
-- taean-kkotji 6 꽃지해변 유지 반경만 40->80 (꽃지해수욕장 대표점 일치, 해변 구간형 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-kkotji-6' and course_id='taean-kkotji';
-- taean-kkotji 7 할미·할아비바위 유지 반경만 40->80 (출처 대표점 57~140m 차이, 바위 관람 지점으로 유지+반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-kkotji-7' and course_id='taean-kkotji';
-- taean-kkotji 8 꽃지해안공원 노을 조망점 유지 반경만 40->80 (꽃지해안공원 대표점 일치, 공원 면형 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-kkotji-8' and course_id='taean-kkotji';
-- taean-manripo 1 모항항 미확정 반경만 40->80 (모항항 개별 출처 없음, 정밀 좌표이나 미대조)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-1' and course_id='taean-manripo';
-- taean-manripo 3 만리포해변 중앙 미확정 반경만 40->80 (해변/송림 구간형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-3' and course_id='taean-manripo';
-- taean-manripo 4 만리포해변 송림 미확정 반경만 40->80 (해변/송림 구간형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-4' and course_id='taean-manripo';
-- taean-manripo 5 뭍닭섬 데크길 유지 반경만 40->80 (뭍닭섬 지도 장소와 동일, 데크 구간형 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-5' and course_id='taean-manripo';
-- taean-manripo 7 천리포수목원 유지 반경만 40->80 (수목원 대표점 75~98m 차이, 입구/중심 차이로 유지+반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-7' and course_id='taean-manripo';
-- taean-manripo 8 천리포해변 미확정 반경만 40->80 (해변/송림 구간형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='taean-manripo-8' and course_id='taean-manripo';
-- taean-sinduri 2 모래언덕 전망데크 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-2' and course_id='taean-sinduri';
-- taean-sinduri 3 초종용군락지 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-3' and course_id='taean-sinduri';
-- taean-sinduri 4 고라니동산 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-4' and course_id='taean-sinduri';
-- taean-sinduri 5 염랑게·달랑게 지점 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-5' and course_id='taean-sinduri';
-- taean-sinduri 6 순비기언덕 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-6' and course_id='taean-sinduri';
-- taean-sinduri 7 신두리해변 미확정 반경만 40->100 (사구 내부 지점 개별 출처 없음, 해안선 바다쪽 판정(아래 해안 점검))
update public.heritage_spots set trigger_radius_meters=100 where id='taean-sinduri-7' and course_id='taean-sinduri';
-- pyeongchang-bongpyeong 2 효석달빛언덕 이동 169m 신뢰도 높음 https://forestplanet.com/tour/621564
update public.heritage_spots set lat=37.612236, lng=128.366927, trigger_radius_meters=40 where id='pyeongchang-bongpyeong-2' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 3 이효석 생가 미확정 반경만 40->60 (달빛언덕 내부 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='pyeongchang-bongpyeong-3' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 4 푸른집 미확정 반경만 40->60 (달빛언덕 내부 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='pyeongchang-bongpyeong-4' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 5 당나귀장 미확정 반경만 40->60 (달빛언덕 내부 시설 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='pyeongchang-bongpyeong-5' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 6 물레방앗간 미확정 반경만 40->80 (구간/면형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='pyeongchang-bongpyeong-6' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 7 문학의 숲 미확정 반경만 40->80 (구간/면형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='pyeongchang-bongpyeong-7' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-bongpyeong 8 메밀꽃밭 미확정 반경만 40->80 (구간/면형 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='pyeongchang-bongpyeong-8' and course_id='pyeongchang-bongpyeong';
-- pyeongchang-haneul 1 중앙역 입구 유지 반경만 40->60 (TourAPI 대표점 일치, OSM 매표소는 183m 남서)
update public.heritage_spots set trigger_radius_meters=60 where id='pyeongchang-haneul-1' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 2 목우원 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-2' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 3 가장자리숲길 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-3' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 4 너른풍경길 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-4' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 5 하늘마루전망대 미확정 반경만 40->100 (하늘마루전망대 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='pyeongchang-haneul-5' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 6 이만평초원 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-6' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 7 별맞이언덕 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-7' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 8 동막골 공원 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-8' and course_id='pyeongchang-haneul';
-- pyeongchang-haneul 9 숲속여울길 미확정 반경만 40->120 (목장 내부 지점 개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-haneul-9' and course_id='pyeongchang-haneul';
-- pyeongchang-seonjaegil 2 전나무숲길 유지 반경만 40->100 (전나무숲길 구간형, OSM 길 중심 123m)
update public.heritage_spots set trigger_radius_meters=100 where id='pyeongchang-seonjaegil-2' and course_id='pyeongchang-seonjaegil';
-- pyeongchang-seonjaegil 3 금강교·오대천 미확정 반경만 40->60 (금강교 개별 피처 없음)
update public.heritage_spots set trigger_radius_meters=60 where id='pyeongchang-seonjaegil-3' and course_id='pyeongchang-seonjaegil';
-- pyeongchang-seonjaegil 5 팔각구층석탑 이동 48m 신뢰도 높음 https://www.openstreetmap.org/node/4643603432
update public.heritage_spots set lat=37.731566, lng=128.592048, trigger_radius_meters=40 where id='pyeongchang-seonjaegil-5' and course_id='pyeongchang-seonjaegil';
-- pyeongchang-seonjaegil 7 선재길·동피골 미확정 반경만 40->120 (선재길 구간형, 동피골 대표점 출처 없음)
update public.heritage_spots set trigger_radius_meters=120 where id='pyeongchang-seonjaegil-7' and course_id='pyeongchang-seonjaegil';
-- yeongwol-cheongnyeongpo 1 청령포 선착장 미확정 반경만 40->80 (선착장 개별 출처 없음, 매표소 141m 북동)
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-cheongnyeongpo-1' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-cheongnyeongpo 4 노산대 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-cheongnyeongpo-4' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-cheongnyeongpo 5 망향탑 미확정 반경만 40->80 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-cheongnyeongpo-5' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-cheongnyeongpo 6 금표비 미확정 반경만 40->60 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=60 where id='yeongwol-cheongnyeongpo-6' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-cheongnyeongpo 7 소나무숲·서강 전망 미확정 반경만 40->60 (개별 출처 없음, 격자 좌표)
update public.heritage_spots set trigger_radius_meters=60 where id='yeongwol-cheongnyeongpo-7' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-cheongnyeongpo 8 장릉 이동 128m 신뢰도 높음 https://www.treasuremap.co.kr/treasures/HS-0196/n-196
update public.heritage_spots set lat=37.195144, lng=128.454931, trigger_radius_meters=40 where id='yeongwol-cheongnyeongpo-8' and course_id='yeongwol-cheongnyeongpo';
-- yeongwol-hanbando 1 한반도지형 탐방안내소 미확정 반경만 40->80 (개별 출처 없음(관광안내도 61m 인근))
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-hanbando-1' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 2 지질탐방로 미확정 반경만 40->80 (개별 출처 없음(관광안내도 61m 인근))
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-hanbando-2' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 3 서강전망대 이동 253m 신뢰도 높음 https://www.openstreetmap.org/node/12452606658
update public.heritage_spots set lat=37.217222, lng=128.353914, trigger_radius_meters=40 where id='yeongwol-hanbando-3' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 5 선암마을 미확정 반경만 40->80 (선암마을 면형, 대표점 충돌)
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-hanbando-5' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 7 한반도교 미확정 반경만 40->100 (다리/습지/합수부 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-hanbando-7' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 8 한반도습지 탐방로 미확정 반경만 40->100 (다리/습지/합수부 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-hanbando-8' and course_id='yeongwol-hanbando';
-- yeongwol-hanbando 9 합수부 전망대 미확정 반경만 40->100 (다리/습지/합수부 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-hanbando-9' and course_id='yeongwol-hanbando';
-- yeongwol-kimsatgat 2 김삿갓 묘역 이동 222m 신뢰도 중간 https://www.openstreetmap.org/way/1256430427
update public.heritage_spots set lat=37.083136, lng=128.602053, trigger_radius_meters=60 where id='yeongwol-kimsatgat-2' and course_id='yeongwol-kimsatgat';
-- yeongwol-kimsatgat 3 김삿갓계곡 미확정 반경만 40->100 (계곡/물레방아/못/봉 입구 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-kimsatgat-3' and course_id='yeongwol-kimsatgat';
-- yeongwol-kimsatgat 4 물레방아 미확정 반경만 40->100 (계곡/물레방아/못/봉 입구 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-kimsatgat-4' and course_id='yeongwol-kimsatgat';
-- yeongwol-kimsatgat 7 메기못 미확정 반경만 40->100 (계곡/물레방아/못/봉 입구 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-kimsatgat-7' and course_id='yeongwol-kimsatgat';
-- yeongwol-kimsatgat 8 가랑이봉 입구 미확정 반경만 40->100 (계곡/물레방아/못/봉 입구 개별 출처 없음)
update public.heritage_spots set trigger_radius_meters=100 where id='yeongwol-kimsatgat-8' and course_id='yeongwol-kimsatgat';
-- yeongwol-kimsatgat 9 옥동장터 미확정 반경만 40->80 (주소 기준점(면사무소)과 장터 노드 256m 차이, 대표점 재정의 필요)
update public.heritage_spots set trigger_radius_meters=80 where id='yeongwol-kimsatgat-9' and course_id='yeongwol-kimsatgat';
-- bangkok-rattanakosin 6 짜오프라야 강변 왓아룬 조망 이동 246m 신뢰도 중간 https://www.openstreetmap.org/way/1020887825
update public.heritage_spots set lat=13.745786, lng=100.490401, trigger_radius_meters=60 where id='bangkok-rattanakosin-6' and course_id='bangkok-rattanakosin';
-- bangkok-pinehurst-ayutthaya 1 파인허스트 골프클럽&호텔 (출발) 미확정 반경만 80->100 (골프장 폴리곤 중심 231m, DB는 남쪽 진입부 추정)
update public.heritage_spots set trigger_radius_meters=100 where id='bangkok-pinehurst-ayutthaya-1' and course_id='bangkok-pinehurst-ayutthaya';
-- bangkok-pinehurst-ayutthaya 4 왓프라담마까야 미확정 반경만 80->100 (대형 사원, DB는 안내센터 80m 인근, 본당 대표점과 730m 이상 차이)
update public.heritage_spots set trigger_radius_meters=100 where id='bangkok-pinehurst-ayutthaya-4' and course_id='bangkok-pinehurst-ayutthaya';
-- bangkok-pinehurst-ayutthaya 8 왓마하탓 이동 126m 신뢰도 중간 https://www.openstreetmap.org/node/7518747710
update public.heritage_spots set lat=14.356351, lng=100.568527, trigger_radius_meters=80 where id='bangkok-pinehurst-ayutthaya-8' and course_id='bangkok-pinehurst-ayutthaya';
-- phuquoc-north 1 그랜드월드 정문 아치 이동 579m 신뢰도 중간 https://www.openstreetmap.org/node/13706395650
update public.heritage_spots set lat=10.325521, lng=103.857554, trigger_radius_meters=40 where id='phuquoc-north-1' and course_id='phuquoc-north';
-- phuquoc-north 2 대나무 전설 건물 이동 980m 신뢰도 높음 https://www.openstreetmap.org/way/1270360775
update public.heritage_spots set lat=10.328246, lng=103.862821, trigger_radius_meters=40 where id='phuquoc-north-2' and course_id='phuquoc-north';
-- phuquoc-north 3 테디베어 박물관 이동 1356m 신뢰도 높음 https://www.openstreetmap.org/way/1270360767
update public.heritage_spots set lat=10.325604, lng=103.86235, trigger_radius_meters=40 where id='phuquoc-north-3' and course_id='phuquoc-north';
-- phuquoc-north 4 운하 거리·곤돌라 선착장 이동 1406m 신뢰도 중간 https://exa.ai/library/place/rq6wwswk2kw
update public.heritage_spots set lat=10.327528, lng=103.862537, trigger_radius_meters=40 where id='phuquoc-north-4' and course_id='phuquoc-north';
-- phuquoc-north 5 운하 아치 다리 이동 1337m 신뢰도 중하 https://exa.ai/library/place/hjp0vc27vcr
update public.heritage_spots set lat=10.326211, lng=103.859058, trigger_radius_meters=80 where id='phuquoc-north-5' and course_id='phuquoc-north';
-- phuquoc-north 6 분수쇼 호수 광장 이동 1461m 신뢰도 중간 https://exa.ai/library/place/h0wnh31xkxk
update public.heritage_spots set lat=10.325997, lng=103.858729, trigger_radius_meters=80 where id='phuquoc-north-6' and course_id='phuquoc-north';
-- phuquoc-north 7 운하 야경·카페 거리 이동 1276m 신뢰도 중하 https://www.openstreetmap.org/way/936712302
update public.heritage_spots set lat=10.32563, lng=103.8594, trigger_radius_meters=100 where id='phuquoc-north-7' and course_id='phuquoc-north';
-- phuquoc-north 8 빈원더스 푸꾸옥 입구 이동 1287m 신뢰도 중간 https://www.openstreetmap.org/way/660104575
update public.heritage_spots set lat=10.338401, lng=103.854675, trigger_radius_meters=80 where id='phuquoc-north-8' and course_id='phuquoc-north';
-- phuquoc-north 9 빈펄 사파리 입구 이동 6133m 신뢰도 중간 https://www.openstreetmap.org/way/753491820
update public.heritage_spots set lat=10.337095, lng=103.891436, trigger_radius_meters=80 where id='phuquoc-north-9' and course_id='phuquoc-north';
-- phuquoc-north 10 라끄벰 불가사리 해변 이동 1661m 신뢰도 중간 https://www.openstreetmap.org/way/1493885005
update public.heritage_spots set lat=10.369427, lng=103.935728, trigger_radius_meters=100 where id='phuquoc-north-10' and course_id='phuquoc-north';
-- phuquoc-south 3 선셋타운 지중해 거리 미확정 반경만 40->60 (개별 피처 없음, 정밀 좌표이나 미대조)
update public.heritage_spots set trigger_radius_meters=60 where id='phuquoc-south-3' and course_id='phuquoc-south';
-- phuquoc-south 4 루남 카페 선셋타운 미확정 반경만 40->60 (개별 피처 없음, 정밀 좌표이나 미대조)
update public.heritage_spots set trigger_radius_meters=60 where id='phuquoc-south-4' and course_id='phuquoc-south';
-- phuquoc-south 5 아폴로 카페 미확정 반경만 40->60 (개별 피처 없음, 정밀 좌표이나 미대조)
update public.heritage_spots set trigger_radius_meters=60 where id='phuquoc-south-5' and course_id='phuquoc-south';
-- phuquoc-south 7 부이페스트 바자 야시장 미확정 반경만 40->80 (부이페스트 바자 개별 피처 없음)
update public.heritage_spots set trigger_radius_meters=80 where id='phuquoc-south-7' and course_id='phuquoc-south';
-- phuquoc-south 8 켐비치 유지 반경만 40->80 (켐비치 폴리곤 인근 77m, 해변 구간형 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='phuquoc-south-8' and course_id='phuquoc-south';
-- phuquoc-south 10 사오비치 유지 반경만 40->80 (사오비치 대표점과 29m, 해변 구간형 반경 확대)
update public.heritage_spots set trigger_radius_meters=80 where id='phuquoc-south-10' and course_id='phuquoc-south';
commit;

-- [실행 후] 검증: 교정 좌표와 일치하는지, 동일좌표 중복이 없는지
select id, course_id, order_num, name, lat, lng, trigger_radius_meters from public.heritage_spots where id in ('jecheon-baeron-1','jecheon-baeron-2','jecheon-baeron-3','jecheon-baeron-4','jecheon-baeron-5','jecheon-baeron-6','jecheon-baeron-7','jecheon-baeron-8','jecheon-baeron-9','jecheon-baeron-10','jecheon-cheongpung-10','jecheon-uirimji-2','jecheon-uirimji-3','jecheon-uirimji-4','jecheon-uirimji-5','jecheon-uirimji-6','jecheon-uirimji-7','jecheon-uirimji-8','jecheon-uirimji-9','seocheon-ecology-3','seocheon-ecology-4','seocheon-ecology-6','seocheon-ecology-9','seocheon-ecology-10','seocheon-hansan-2','seocheon-hansan-3','seocheon-hansan-4','seocheon-hansan-5','seocheon-hansan-7','seocheon-hansan-8','seocheon-hansan-9','seocheon-janghang-2','seocheon-janghang-3','seocheon-janghang-4','seocheon-janghang-5','seocheon-janghang-6','seocheon-janghang-8','taean-kkotji-1','taean-kkotji-2','taean-kkotji-4','taean-kkotji-6','taean-kkotji-7','taean-kkotji-8','taean-manripo-1','taean-manripo-3','taean-manripo-4','taean-manripo-5','taean-manripo-7','taean-manripo-8','taean-sinduri-2','taean-sinduri-3','taean-sinduri-4','taean-sinduri-5','taean-sinduri-6','taean-sinduri-7','pyeongchang-bongpyeong-2','pyeongchang-bongpyeong-3','pyeongchang-bongpyeong-4','pyeongchang-bongpyeong-5','pyeongchang-bongpyeong-6','pyeongchang-bongpyeong-7','pyeongchang-bongpyeong-8','pyeongchang-haneul-1','pyeongchang-haneul-2','pyeongchang-haneul-3','pyeongchang-haneul-4','pyeongchang-haneul-5','pyeongchang-haneul-6','pyeongchang-haneul-7','pyeongchang-haneul-8','pyeongchang-haneul-9','pyeongchang-seonjaegil-2','pyeongchang-seonjaegil-3','pyeongchang-seonjaegil-5','pyeongchang-seonjaegil-7','yeongwol-cheongnyeongpo-1','yeongwol-cheongnyeongpo-4','yeongwol-cheongnyeongpo-5','yeongwol-cheongnyeongpo-6','yeongwol-cheongnyeongpo-7','yeongwol-cheongnyeongpo-8','yeongwol-hanbando-1','yeongwol-hanbando-2','yeongwol-hanbando-3','yeongwol-hanbando-5','yeongwol-hanbando-7','yeongwol-hanbando-8','yeongwol-hanbando-9','yeongwol-kimsatgat-2','yeongwol-kimsatgat-3','yeongwol-kimsatgat-4','yeongwol-kimsatgat-7','yeongwol-kimsatgat-8','yeongwol-kimsatgat-9','bangkok-rattanakosin-6','bangkok-pinehurst-ayutthaya-1','bangkok-pinehurst-ayutthaya-4','bangkok-pinehurst-ayutthaya-8','phuquoc-north-1','phuquoc-north-2','phuquoc-north-3','phuquoc-north-4','phuquoc-north-5','phuquoc-north-6','phuquoc-north-7','phuquoc-north-8','phuquoc-north-9','phuquoc-north-10','phuquoc-south-3','phuquoc-south-4','phuquoc-south-5','phuquoc-south-7','phuquoc-south-8','phuquoc-south-10') order by course_id, order_num;
select course_id, lat, lng, count(*) as dup from public.heritage_spots where course_id in ('jecheon-baeron','jecheon-cheongpung','jecheon-uirimji','seocheon-ecology','seocheon-hansan','seocheon-janghang','taean-kkotji','taean-manripo','taean-sinduri','pyeongchang-bongpyeong','pyeongchang-haneul','pyeongchang-seonjaegil','yeongwol-cheongnyeongpo','yeongwol-hanbando','yeongwol-kimsatgat','bangkok-rattanakosin','bangkok-yaowarat-talatnoi','bangkok-thonburi-canal','bangkok-pinehurst-ayutthaya','phuquoc-north','phuquoc-south') group by course_id, lat, lng having count(*)>1;

