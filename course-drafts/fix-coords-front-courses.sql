-- 나길동 전면 코스 좌표 전수 교정 (2026-12-17)
-- 보고서: 좌표-교정-전면코스-2026-12-17.md
-- 주의: DB 현재값 미확인 상태(REST 조회 승인 시간 초과). 실행 전 아래 검증 SELECT(실행 전)로
--       DB 현재값이 보고서 '기존'값과 같은지 먼저 대조할 것. 멱등 UPDATE만 포함.
-- 본문(scripts_json) 변경 없음. 선암사 본문 수정안은 보고서 별도 절 참조.

-- ===== 실행 전 확인 (대상 코스 스팟 현재값) =====
select course_id, order_num, id, name, lat, lng, trigger_radius_meters, next_id
from public.heritage_spots
where course_id in (
  'gyeongbokgung-jeongjeon','gyeongbokgung-royal-life','gyeongbokgung-banquet-garden',
  'gyeongbokgung-east-north','seoul-gyeongbokgung',
  'beomeosa-entrance','beomeosa-pagoda','beomeosa-geumjeongsan','busan-beomeosa','jeonnam-seonamsa',
  'busan-gamcheon','busan-dongnae','busan-jagalchi','busan-yeongdo',
  'gyeongnam-jinju','busan-gwangalli','bts-busan'
)
order by course_id, order_num;



-- ===== gyeongbokgung.sql =====

-- 경복궁 5코스 좌표 교정 (멱등 UPDATE만, 검증 조회문 없음)
-- 기존값은 로컬 원본 기준. DB 현재값 미확인(REST 조회 승인 시간 초과)이라 실행 전 대조 필요.

update public.courses set trailhead_lat=37.57602, trailhead_lng=126.9769 where id='gyeongbokgung-jeongjeon';
update public.heritage_spots set lat=37.57602, lng=126.9769, trigger_radius_meters=40 where id='gyeongbokgung-jeongjeon-1'; -- 광화문 이동 2m 높음
update public.heritage_spots set lat=37.57695, lng=126.9769, trigger_radius_meters=30 where id='gyeongbokgung-jeongjeon-2'; -- 흥례문 이동 95m 높음
update public.heritage_spots set lat=37.5776, lng=126.97691, trigger_radius_meters=30 where id='gyeongbokgung-jeongjeon-3'; -- 영제교 이동 101m 중간
update public.heritage_spots set lat=37.57773, lng=126.97695, trigger_radius_meters=25 where id='gyeongbokgung-jeongjeon-4'; -- 근정문·행각 이동 175m 높음
update public.heritage_spots set lat=37.57834, lng=126.97695, trigger_radius_meters=35 where id='gyeongbokgung-jeongjeon-5'; -- 근정전 월대·품계석 이동 174m 중간
update public.heritage_spots set lat=37.57855, lng=126.97699, trigger_radius_meters=30 where id='gyeongbokgung-jeongjeon-6'; -- 근정전 이동 229m 높음
update public.heritage_spots set lat=37.57888, lng=126.977, trigger_radius_meters=25 where id='gyeongbokgung-jeongjeon-7'; -- 사정문 이동 270m 높음
update public.heritage_spots set lat=37.57907, lng=126.97701, trigger_radius_meters=25 where id='gyeongbokgung-jeongjeon-8'; -- 사정전 이동 315m 높음
update public.heritage_spots set lat=37.57911, lng=126.97666, trigger_radius_meters=25 where id='gyeongbokgung-jeongjeon-9'; -- 천추전 이동 316m 중간
update public.heritage_spots set lat=37.57905, lng=126.97747, trigger_radius_meters=25 where id='gyeongbokgung-jeongjeon-10'; -- 만춘전 이동 317m 중간
update public.courses set trailhead_lat=37.5793, trailhead_lng=126.97702 where id='gyeongbokgung-royal-life';
update public.heritage_spots set lat=37.5793, lng=126.97702, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-1'; -- 강녕문 이동 67m 중간
update public.heritage_spots set lat=37.57953, lng=126.97702, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-2'; -- 강녕전 이동 86m 높음
update public.heritage_spots set lat=37.57917, lng=126.97722, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-3'; -- 연생전 이동 136m 중간
update public.heritage_spots set lat=37.57917, lng=126.97639, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-4'; -- 경성전 이동 127m 중간
update public.heritage_spots set lat=37.57992, lng=126.97706, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-5'; -- 교태전 이동 109m 높음
update public.heritage_spots set lat=37.58011, lng=126.97692, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-6'; -- 아미산·교태전 굴뚝 이동 133m 높음
update public.heritage_spots set lat=37.57972, lng=126.97639, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-7'; -- 흠경각 이동 134m 중간
update public.heritage_spots set lat=37.58, lng=126.9766, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-8'; -- 함원전 이동 165m 중간
update public.heritage_spots set lat=37.58032, lng=126.97808, trigger_radius_meters=30 where id='gyeongbokgung-royal-life-9'; -- 자경전 이동 65m 높음
update public.heritage_spots set lat=37.58047, lng=126.97811, trigger_radius_meters=25 where id='gyeongbokgung-royal-life-10'; -- 자경전 십장생 굴뚝 이동 78m 높음
update public.courses set trailhead_lat=37.57897, trailhead_lng=126.97595 where id='gyeongbokgung-banquet-garden';
update public.heritage_spots set lat=37.57897, lng=126.97595, trigger_radius_meters=35 where id='gyeongbokgung-banquet-garden-1'; -- 수정전 이동 23m 높음
update public.heritage_spots set lat=37.5792, lng=126.97557, trigger_radius_meters=50 where id='gyeongbokgung-banquet-garden-2'; -- 경회루 연못 이동 60m 중간
update public.heritage_spots set lat=37.57975, lng=126.97597, trigger_radius_meters=40 where id='gyeongbokgung-banquet-garden-3'; -- 경회루 이동 6m 높음
update public.heritage_spots set lat=37.58, lng=126.975, trigger_radius_meters=30 where id='gyeongbokgung-banquet-garden-4'; -- 하향정 이동 168m 중간
update public.heritage_spots set lat=37.5834, lng=126.97598, trigger_radius_meters=20 where id='gyeongbokgung-banquet-garden-5'; -- 집옥재 이동 112m 중간
update public.heritage_spots set lat=37.58329, lng=126.9759, trigger_radius_meters=20 where id='gyeongbokgung-banquet-garden-6'; -- 팔우정 이동 125m 중간
update public.heritage_spots set lat=37.58333, lng=126.97611, trigger_radius_meters=20 where id='gyeongbokgung-banquet-garden-7'; -- 협길당 이동 122m 중간
update public.heritage_spots set lat=37.58255, lng=126.97702, trigger_radius_meters=30 where id='gyeongbokgung-banquet-garden-8'; -- 취향교 이동 114m 중간
update public.heritage_spots set lat=37.58233, lng=126.97702, trigger_radius_meters=35 where id='gyeongbokgung-banquet-garden-9'; -- 향원정 이동 76m 높음
update public.heritage_spots set lat=37.58205, lng=126.97702, trigger_radius_meters=50 where id='gyeongbokgung-banquet-garden-10'; -- 향원지 이동 92m 중간
update public.courses set trailhead_lat=37.57902, trailhead_lng=126.97794 where id='gyeongbokgung-east-north';
update public.heritage_spots set lat=37.57902, lng=126.97794, trigger_radius_meters=30 where id='gyeongbokgung-east-north-1'; -- 자선당 이동 136m 높음
update public.heritage_spots set lat=37.57889, lng=126.97833, trigger_radius_meters=30 where id='gyeongbokgung-east-north-2'; -- 비현각 이동 173m 중간
update public.heritage_spots set lat=37.57813, lng=126.97929, trigger_radius_meters=35 where id='gyeongbokgung-east-north-3'; -- 건춘문 이동 184m 중간
update public.heritage_spots set lat=37.58139, lng=126.97667, trigger_radius_meters=35 where id='gyeongbokgung-east-north-4'; -- 함화당·집경당 이동 32m 중간
update public.heritage_spots set lat=37.58073, lng=126.97704, trigger_radius_meters=30 where id='gyeongbokgung-east-north-5'; -- 흥복전 이동 16m 높음
update public.heritage_spots set lat=37.5825, lng=126.97417, trigger_radius_meters=40 where id='gyeongbokgung-east-north-6'; -- 태원전 이동 97m 중간
update public.heritage_spots set lat=37.58314, lng=126.97705, trigger_radius_meters=25 where id='gyeongbokgung-east-north-7'; -- 건청궁 장안당 이동 27m 중간
update public.heritage_spots set lat=37.58318, lng=126.97722, trigger_radius_meters=25 where id='gyeongbokgung-east-north-8'; -- 곤녕합 이동 11m 높음
update public.heritage_spots set trigger_radius_meters=60 where id='gyeongbokgung-east-north-9'; -- 녹산 좌표 미확정, 기존값 유지
update public.heritage_spots set lat=37.58354, lng=126.97552, trigger_radius_meters=35 where id='gyeongbokgung-east-north-10'; -- 신무문 이동 162m 높음
update public.courses set trailhead_lat=37.57602, trailhead_lng=126.9769 where id='seoul-gyeongbokgung';
update public.heritage_spots set lat=37.57602, lng=126.9769, trigger_radius_meters=40 where id='seoul-gyeongbokgung-1'; -- 광화문 이동 13m 높음
update public.heritage_spots set lat=37.57695, lng=126.9769, trigger_radius_meters=40 where id='seoul-gyeongbokgung-2'; -- 흥례문·영제교 이동 72m 높음
update public.heritage_spots set lat=37.57855, lng=126.97699, trigger_radius_meters=30 where id='seoul-gyeongbokgung-3'; -- 근정전 이동 117m 높음
update public.heritage_spots set lat=37.57975, lng=126.97597, trigger_radius_meters=40 where id='seoul-gyeongbokgung-4'; -- 경회루 이동 16m 높음
update public.heritage_spots set lat=37.57907, lng=126.97701, trigger_radius_meters=25 where id='seoul-gyeongbokgung-5'; -- 사정전 이동 137m 높음
update public.heritage_spots set lat=37.57953, lng=126.97702, trigger_radius_meters=25 where id='seoul-gyeongbokgung-6'; -- 강녕전 이동 163m 높음
update public.heritage_spots set lat=37.57992, lng=126.97706, trigger_radius_meters=35 where id='seoul-gyeongbokgung-7'; -- 교태전·아미산 이동 198m 높음
update public.heritage_spots set lat=37.58032, lng=126.97808, trigger_radius_meters=30 where id='seoul-gyeongbokgung-8'; -- 자경전 이동 133m 높음
update public.heritage_spots set lat=37.58233, lng=126.97702, trigger_radius_meters=35 where id='seoul-gyeongbokgung-9'; -- 향원정 이동 78m 높음
update public.heritage_spots set lat=37.58314, lng=126.97724, trigger_radius_meters=50 where id='seoul-gyeongbokgung-10'; -- 건청궁·신무문 이동 74m 중간

-- 동궁·북쪽 순서: 흥복전을 함화당·집경당 앞으로 (북상 일방향)
update public.heritage_spots set order_num=4 where id='gyeongbokgung-east-north-5'; -- 흥복전
update public.heritage_spots set order_num=5 where id='gyeongbokgung-east-north-4'; -- 함화당·집경당
-- seoul-gyeongbokgung 빈 designation 보완
update public.heritage_spots set designation='사적 제117호 경복궁' where id='seoul-gyeongbokgung-2';
update public.heritage_spots set designation='사적 제117호 경복궁' where id='seoul-gyeongbokgung-6';
update public.heritage_spots set designation='보물 제811호(경복궁 교태전 아미산 굴뚝)' where id='seoul-gyeongbokgung-7';
update public.heritage_spots set designation='보물 제1761호' where id='seoul-gyeongbokgung-9';
update public.heritage_spots set designation='사적 제117호 경복궁' where id='seoul-gyeongbokgung-10';



-- ===== beomeosa-seonamsa.sql =====

-- 범어사+선암사 좌표 교정안 (멱등 UPDATE만, 실행 전 DB 현재값 대조 필요)
-- 출처 있는 좌표만 반영. 미확정 스팟은 반경만 조정. 본문(scripts_json) 미포함.

-- ===== beomeosa-entrance: 등나무(1) -> 조계문(2) 순서 교체 포함 =====
update public.heritage_spots set order_num=1, lat=35.282479, lng=129.072295, trigger_radius_meters=100, designation='천연기념물 제176호' where id='beomeosa-entrance-2';
update public.heritage_spots set order_num=2, lat=35.283725, lng=129.069669, trigger_radius_meters=40, designation='보물 제1461호' where id='beomeosa-entrance-1';
update public.heritage_spots set trigger_radius_meters=60 where id in ('beomeosa-entrance-3','beomeosa-entrance-4','beomeosa-entrance-6','beomeosa-entrance-8','beomeosa-entrance-10');
update public.heritage_spots set lat=35.28384, lng=129.06869, trigger_radius_meters=30 where id='beomeosa-entrance-5';
update public.heritage_spots set lat=35.283934, lng=129.068144, trigger_radius_meters=30, designation='보물 제434호' where id='beomeosa-entrance-7';
update public.heritage_spots set lat=35.28421, lng=129.06838, trigger_radius_meters=30 where id='beomeosa-entrance-9';
update public.courses set trailhead_lat=35.283725, trailhead_lng=129.069669 where id='beomeosa-entrance';

-- ===== beomeosa-pagoda =====
update public.heritage_spots set lat=35.283934, lng=129.068144, trigger_radius_meters=30, designation='보물 제434호' where id='beomeosa-pagoda-1';
update public.heritage_spots set lat=35.28423, lng=129.068795, trigger_radius_meters=30, designation='부산광역시 유형문화유산 제16호' where id='beomeosa-pagoda-2';
update public.heritage_spots set lat=35.284026, lng=129.068417, trigger_radius_meters=30, designation='보물 제250호' where id='beomeosa-pagoda-3';
update public.heritage_spots set trigger_radius_meters=25 where id in ('beomeosa-pagoda-4','beomeosa-pagoda-5','beomeosa-pagoda-6');
update public.heritage_spots set trigger_radius_meters=60 where id in ('beomeosa-pagoda-7','beomeosa-pagoda-8');
update public.heritage_spots set lat=35.287218, lng=129.068521, trigger_radius_meters=50 where id='beomeosa-pagoda-9';
update public.heritage_spots set lat=35.27688, lng=129.06608, trigger_radius_meters=50 where id='beomeosa-pagoda-10';
update public.courses set trailhead_lat=35.283934, trailhead_lng=129.068144 where id='beomeosa-pagoda';

-- ===== beomeosa-geumjeongsan: 금샘(7) -> 고당봉(8) 순서 교체 포함 =====
update public.heritage_spots set lat=35.283725, lng=129.069669, trigger_radius_meters=40, designation='보물 제1461호' where id='beomeosa-geumjeongsan-1';
update public.heritage_spots set trigger_radius_meters=100 where id in ('beomeosa-geumjeongsan-2','beomeosa-geumjeongsan-3','beomeosa-geumjeongsan-5','beomeosa-geumjeongsan-6','beomeosa-geumjeongsan-9','beomeosa-geumjeongsan-10');
update public.heritage_spots set lat=35.275482, lng=129.05751, trigger_radius_meters=50, designation='사적 제215호(금정산성)' where id='beomeosa-geumjeongsan-4';
update public.heritage_spots set order_num=7, lat=35.280528, lng=129.054565, trigger_radius_meters=50, designation='부산광역시 자연유산' where id='beomeosa-geumjeongsan-8';
update public.heritage_spots set order_num=8, lat=35.280139, lng=129.050583, trigger_radius_meters=50 where id='beomeosa-geumjeongsan-7';
update public.courses set trailhead_lat=35.283725, trailhead_lng=129.069669 where id='beomeosa-geumjeongsan';

-- ===== busan-beomeosa =====
update public.heritage_spots set lat=35.283725, lng=129.069669, trigger_radius_meters=40, designation='보물 제1461호', hanja='曹溪門' where id='busan-beomeosa-1';
update public.heritage_spots set lat=35.282479, lng=129.072295, trigger_radius_meters=100, designation='천연기념물 제176호' where id='busan-beomeosa-2';
update public.heritage_spots set trigger_radius_meters=60 where id in ('busan-beomeosa-3','busan-beomeosa-7','busan-beomeosa-9');
update public.heritage_spots set lat=35.28384, lng=129.06869, trigger_radius_meters=30 where id='busan-beomeosa-4';
update public.heritage_spots set lat=35.283934, lng=129.068144, trigger_radius_meters=30, designation='보물 제434호', hanja='大雄殿' where id='busan-beomeosa-5';
update public.heritage_spots set lat=35.284026, lng=129.068417, trigger_radius_meters=30, designation='보물 제250호', hanja='三層石塔' where id='busan-beomeosa-6';
update public.heritage_spots set lat=35.287218, lng=129.068521, trigger_radius_meters=50 where id='busan-beomeosa-8';
update public.heritage_spots set lat=35.275482, lng=129.05751, trigger_radius_meters=50, designation='사적 제215호(금정산성)', hanja='金井山城北門' where id='busan-beomeosa-10';
update public.courses set trailhead_lat=35.283725, trailhead_lng=129.069669 where id='busan-beomeosa';

-- ===== jeonnam-seonamsa: 각황전·선암매(8) -> 원통전(9) 순서 교체 + 메타 채우기 =====
update public.heritage_spots set lat=34.993968, lng=127.333322, trigger_radius_meters=40, designation='보물 제400호', era='조선 후기(1713 완공 전승)', hanja='昇仙橋' where id='jeonnam-seonamsa-1';
update public.heritage_spots set trigger_radius_meters=60, designation='선암사 경내 누각', era='조선 후기', hanja='降仙樓' where id='jeonnam-seonamsa-2';
update public.heritage_spots set trigger_radius_meters=60, designation='전라남도 기념물 제46호', era='통일신라 전승(862)', hanja='三印塘' where id='jeonnam-seonamsa-3';
update public.heritage_spots set trigger_radius_meters=60, designation='보물 제2201호', era='조선시대(1540 중창 기록)', hanja='一柱門' where id='jeonnam-seonamsa-4';
update public.heritage_spots set trigger_radius_meters=60, designation='선암사 경내 누각', era='조선 후기', hanja='梵鐘樓' where id='jeonnam-seonamsa-5';
update public.heritage_spots set trigger_radius_meters=60, designation='선암사 강당', era='조선 후기', hanja='萬歲樓' where id='jeonnam-seonamsa-6';
update public.heritage_spots set lat=34.996546, lng=127.331069, trigger_radius_meters=40, designation='보물 제1311호', era='조선 후기(1824 중건)', hanja='大雄殿' where id='jeonnam-seonamsa-7';
update public.heritage_spots set order_num=8, lat=34.99752, lng=127.33116, trigger_radius_meters=60, designation='천연기념물 제488호(선암매 2주)', era='수령 350~650년 추정', hanja='覺皇殿·仙巖梅' where id='jeonnam-seonamsa-9';
update public.heritage_spots set order_num=9, lat=34.99611, lng=127.33056, trigger_radius_meters=40, designation='보물(2026 지정)', era='조선 후기(1698 중창·1824 재중수)', hanja='圓通殿' where id='jeonnam-seonamsa-8';
update public.heritage_spots set lat=34.995785, lng=127.330926, trigger_radius_meters=40, designation='국가민속문화유산(순천 선암사 측간)', era='1920년대 이전(1928 수리)', hanja='厠間' where id='jeonnam-seonamsa-10';
update public.courses set trailhead_lat=34.993968, trailhead_lng=127.333322 where id='jeonnam-seonamsa';


-- ===== busan.sql =====

-- 부산 대표 4코스 좌표 교정 (2026-12-17) — 멱등 UPDATE만, 검증 SELECT 제외
-- 주의: 기존값은 로컬 원본 기준(DB 현재값 미확인). 적용 전 DB 대조 필수. 컬럼명 lat/lng/trigger_radius_meters/trailhead_lat/trailhead_lng는 로컬 SQL 원본 기준.
begin;

-- busan-gamcheon 감천문화마을
update public.heritage_spots set lat=35.097461, lng=129.010597, trigger_radius_meters=60 where id='busan-gamcheon-1'; -- 감천문화마을 입구, 이동 67m, 신뢰도 상
update public.heritage_spots set lat=35.09797, lng=129.01045, trigger_radius_meters=40 where id='busan-gamcheon-2'; -- 작은박물관, 이동 54m, 신뢰도 중
update public.heritage_spots set trigger_radius_meters=120 where id='busan-gamcheon-3'; -- 골목 미로, 좌표 미확정 유지, 반경만 확대
update public.heritage_spots set lat=35.0978, lng=129.0086, trigger_radius_meters=50 where id='busan-gamcheon-4'; -- 어린왕자와 사막여우, 이동 95m, 신뢰도 중하
update public.heritage_spots set lat=35.098674, lng=129.010322, trigger_radius_meters=40 where id='busan-gamcheon-5'; -- 하늘마루 전망대, 이동 260m, 신뢰도 중
update public.heritage_spots set lat=35.0963, lng=129.0094, trigger_radius_meters=50 where id='busan-gamcheon-6'; -- 감내어울터, 이동 81m, 신뢰도 중상
update public.heritage_spots set trigger_radius_meters=120 where id='busan-gamcheon-7'; -- 벽화 골목 거리, 좌표 미확정 유지, 반경만 확대
update public.heritage_spots set trigger_radius_meters=150 where id='busan-gamcheon-8'; -- 마을 전경 전망, 좌표 미확정 유지, 반경만 확대
update public.heritage_spots set trigger_radius_meters=150 where id='busan-gamcheon-9'; -- 마을 야경 전망, 좌표 미확정 유지, 반경만 확대
update public.heritage_spots set trigger_radius_meters=150 where id='busan-gamcheon-10'; -- 바다 전망 카페 계단, 좌표 미확정 유지, 반경만 확대
update public.courses set trailhead_lat=35.097461, trailhead_lng=129.010597 where id='busan-gamcheon'; -- trailhead 감천문화마을 입구

-- busan-dongnae 동래 읍성·온천
update public.heritage_spots set lat=35.209692, lng=129.089989, trigger_radius_meters=60 where id='busan-dongnae-1'; -- 동래읍성 북문, 이동 907m, 신뢰도 상
update public.heritage_spots set lat=35.20772, lng=129.084122, trigger_radius_meters=60 where id='busan-dongnae-2'; -- 동래향교, 이동 272m, 신뢰도 상
update public.heritage_spots set lat=35.203813, lng=129.085934, trigger_radius_meters=100 where id='busan-dongnae-3'; -- 동래시장, 이동 348m, 신뢰도 상
update public.heritage_spots set lat=35.20331, lng=129.086167, trigger_radius_meters=50 where id='busan-dongnae-4'; -- 동래부동헌, 이동 153m, 신뢰도 상
update public.heritage_spots set lat=35.202157, lng=129.084134, trigger_radius_meters=50 where id='busan-dongnae-5'; -- 동래읍성 임진왜란역사관, 이동 514m, 신뢰도 중상
update public.heritage_spots set lat=35.21879, lng=129.08517, trigger_radius_meters=150 where id='busan-dongnae-6'; -- 온천천 산책로, 이동 465m, 신뢰도 중
update public.heritage_spots set lat=35.219998, lng=129.081445, trigger_radius_meters=40 where id='busan-dongnae-7'; -- 온천장 노천 족욕탕, 이동 122m, 신뢰도 상
update public.heritage_spots set lat=35.220035, lng=129.076219, trigger_radius_meters=150 where id='busan-dongnae-8'; -- 금강공원, 이동 178m, 신뢰도 상
update public.heritage_spots set lat=35.219563, lng=129.074513, trigger_radius_meters=50 where id='busan-dongnae-9'; -- 금강공원 케이블카, 이동 285m, 신뢰도 상
update public.heritage_spots set lat=35.2013, lng=129.096, trigger_radius_meters=100 where id='busan-dongnae-10'; -- 충렬사, 이동 415m, 신뢰도 상
update public.courses set trailhead_lat=35.209692, trailhead_lng=129.089989 where id='busan-dongnae'; -- trailhead 동래읍성 북문

-- busan-jagalchi 자갈치·남포동
update public.heritage_spots set lat=35.096614, lng=129.030582, trigger_radius_meters=100 where id='busan-jagalchi-1'; -- 자갈치시장, 이동 2m, 신뢰도 상
update public.heritage_spots set lat=35.095562, lng=129.036506, trigger_radius_meters=80 where id='busan-jagalchi-2'; -- 영도대교, 이동 149m, 신뢰도 상
update public.heritage_spots set lat=35.09862, lng=129.028759, trigger_radius_meters=80 where id='busan-jagalchi-3'; -- BIFF광장, 이동 27m, 신뢰도 상
update public.heritage_spots set lat=35.099313, lng=129.031438, trigger_radius_meters=120 where id='busan-jagalchi-4'; -- 광복로 패션거리, 이동 135m, 신뢰도 중
update public.heritage_spots set lat=35.101642, lng=129.028579, trigger_radius_meters=150 where id='busan-jagalchi-5'; -- 국제시장, 이동 304m, 신뢰도 상
update public.heritage_spots set lat=35.101854, lng=129.025872, trigger_radius_meters=100 where id='busan-jagalchi-6'; -- 부평깡통시장, 이동 96m, 신뢰도 중상
update public.heritage_spots set lat=35.103174, lng=129.027284, trigger_radius_meters=100 where id='busan-jagalchi-7'; -- 보수동 책방골목, 이동 247m, 신뢰도 상
update public.heritage_spots set lat=35.102684, lng=129.031201, trigger_radius_meters=50 where id='busan-jagalchi-8'; -- 부산근대역사관, 이동 111m, 신뢰도 상
update public.heritage_spots set lat=35.103972, lng=129.034629, trigger_radius_meters=80 where id='busan-jagalchi-9'; -- 40계단, 이동 288m, 신뢰도 상
update public.heritage_spots set lat=35.101195, lng=129.03236, trigger_radius_meters=80 where id='busan-jagalchi-10'; -- 용두산공원·부산타워, 이동 66m, 신뢰도 상
update public.courses set trailhead_lat=35.096614, trailhead_lng=129.030582 where id='busan-jagalchi'; -- trailhead 자갈치시장

-- busan-yeongdo 영도
update public.heritage_spots set lat=35.096838, lng=129.034728, trigger_radius_meters=100 where id='busan-yeongdo-1'; -- 유라리광장·영도다리 만남의 자리, 이동 8m, 신뢰도 상
update public.heritage_spots set lat=35.095562, lng=129.036506, trigger_radius_meters=80 where id='busan-yeongdo-2'; -- 영도대교 도개교, 이동 7m, 신뢰도 상
update public.heritage_spots set trigger_radius_meters=200 where id='busan-yeongdo-3'; -- 봉래동 물양장, 좌표 미확정 유지, 반경만 확대
update public.heritage_spots set lat=35.093204, lng=129.034221, trigger_radius_meters=150 where id='busan-yeongdo-4'; -- 깡깡이예술마을, 이동 441m, 신뢰도 상
update public.heritage_spots set lat=35.0924, lng=129.0335, trigger_radius_meters=150 where id='busan-yeongdo-5'; -- 대평동 조선소 거리, 이동 574m, 신뢰도 중상
update public.heritage_spots set lat=35.0783, lng=129.0453, trigger_radius_meters=150 where id='busan-yeongdo-6'; -- 흰여울문화마을, 이동 76m, 신뢰도 상
update public.heritage_spots set lat=35.077959, lng=129.04532, trigger_radius_meters=80 where id='busan-yeongdo-7'; -- 절영해안산책로·흰여울 해안터널, 이동 223m, 신뢰도 상
update public.heritage_spots set lat=35.069238, lng=129.064327, trigger_radius_meters=150 where id='busan-yeongdo-8'; -- 중리해변, 이동 681m, 신뢰도 중상
update public.heritage_spots set lat=35.062534, lng=129.07649, trigger_radius_meters=150 where id='busan-yeongdo-9'; -- 감지해변 산책로, 이동 413m, 신뢰도 상
update public.heritage_spots set lat=35.052354, lng=129.092335, trigger_radius_meters=60 where id='busan-yeongdo-10'; -- 영도등대, 이동 487m, 신뢰도 상
update public.courses set trailhead_lat=35.096838, trailhead_lng=129.034728 where id='busan-yeongdo'; -- trailhead 유라리광장

commit;


-- ===== jinju-gwangalli-bts.sql =====

-- 나길동 전면 코스 좌표 교정 조각: 진주성 + 광안리 잔여 + BTS (2026-12-17)
-- 멱등 UPDATE만 포함. 검증 SELECT 제외. 실행 전 DB 현재값이 보고서의 기존값과 같은지 확인할 것.
-- 근거: jinju-gwangalli-bts.md (같은 폴더)

-- 1) 진주성 (gyeongnam-jinju): 9스팟 교정 + 출발점
update public.heritage_spots set lat = 35.19036, lng = 128.0797
  where id = 'gyeongnam-jinju-1'; -- 공북문: OSM 공북문매표소 접근점 (기존 35.1899,128.0785, 120m)
update public.heritage_spots set lat = 35.189439, lng = 128.081856
  where id = 'gyeongnam-jinju-3'; -- 촉석루 (기존 35.1881,128.0749, 649m)
update public.heritage_spots set lat = 35.189417, lng = 128.0815
  where id = 'gyeongnam-jinju-4'; -- 의기사 (기존 35.1879,128.0753, 588m)
update public.heritage_spots set lat = 35.18972, lng = 128.08222
  where id = 'gyeongnam-jinju-5'; -- 쌍충사적비 (기존 35.1884,128.0756, 619m)
update public.heritage_spots set lat = 35.190163, lng = 128.078095
  where id = 'gyeongnam-jinju-6'; -- 북장대: 국가유산청 문화재공간정보 (기존 35.1913,128.0788, 142m)
update public.heritage_spots set lat = 35.187113, lng = 128.075447
  where id = 'gyeongnam-jinju-7'; -- 서장대: 국가유산청 문화재공간정보 (기존 35.1896,128.0722, 404m)
update public.heritage_spots set lat = 35.187415, lng = 128.075885,
  address = '경상남도 진주시 남강로 626-71'
  where id = 'gyeongnam-jinju-8'; -- 호국사: TourAPI (기존 35.1898,128.0738, 326m)
update public.heritage_spots set lat = 35.189556, lng = 128.085901, trigger_radius_meters = 100
  where id = 'gyeongnam-jinju-9'; -- 진주교·남강: 다리 구간형 반경 100m (기존 35.1858,128.0825, 520m)
update public.heritage_spots set lat = 35.193919, lng = 128.084881, trigger_radius_meters = 80,
  address = '경상남도 진주시 진양호로547번길 8-1'
  where id = 'gyeongnam-jinju-10'; -- 진주중앙시장: TourAPI, 주소 정정 (기존 35.1942,128.0834, 138m)
update public.courses set trailhead_lat = 35.19036, trailhead_lng = 128.0797
  where id = 'gyeongnam-jinju'; -- 출발점 공북문 매표소점 (기존 35.189,128.077)

-- 2) 광안리 잔여 (busan-gwangalli): 바다 위 좌표 + 벚꽃길 구간점 + 출발점
update public.heritage_spots set lat = 35.1551657503, lng = 129.1221363273
  where id = 'busan-gwangalli-3'; -- 광안대교 전망: 후보 A 테마거리 대표점 (기존 바다 위 35.1518,129.1215, 379m)
update public.heritage_spots set lat = 35.142606, lng = 129.115189, trigger_radius_meters = 100
  where id = 'busan-gwangalli-1'; -- 남천동 벚꽃길: 광안해변로 100 기준점, 구간형 반경 100m (기존 35.1465,129.113, 477m)
update public.courses set trailhead_lat = 35.142606, trailhead_lng = 129.115189
  where id = 'busan-gwangalli'; -- 출발점 벚꽃길 기준점과 동일

-- 3) BTS (bts-busan): 2스팟 교정 + 반경 3건 + 출발점
update public.heritage_spots set lat = 35.09875, lng = 129.009262
  where id = 'bts-busan-1'; -- 지민·정국 벽화 지점 (기존 35.097461,129.010597, 188m, 신뢰도 중간)
update public.heritage_spots set lat = 35.216435, lng = 129.10067
  where id = 'bts-busan-6'; -- 맛나분식 (기존 35.21587,129.102466, 175m, 신뢰도 중간)
update public.heritage_spots set trigger_radius_meters = 100
  where id = 'bts-busan-3'; -- 부산시민공원 뷔로드: 넓은 공원 대표점
update public.heritage_spots set trigger_radius_meters = 80
  where id = 'bts-busan-8'; -- 만덕 레고마을: 마을 구간형
update public.heritage_spots set trigger_radius_meters = 100
  where id = 'bts-busan-10'; -- 부산아시아드주경기장: 넓은 부지
update public.courses set trailhead_lat = 35.09875, trailhead_lng = 129.009262
  where id = 'bts-busan'; -- 출발점 벽화 지점과 동일


-- ===== 실행 후 검증 =====
select course_id, order_num, id, name, lat, lng, trigger_radius_meters, next_id
from public.heritage_spots
where course_id in (
  'gyeongbokgung-jeongjeon','gyeongbokgung-royal-life','gyeongbokgung-banquet-garden',
  'gyeongbokgung-east-north','seoul-gyeongbokgung',
  'beomeosa-entrance','beomeosa-pagoda','beomeosa-geumjeongsan','busan-beomeosa','jeonnam-seonamsa',
  'busan-gamcheon','busan-dongnae','busan-jagalchi','busan-yeongdo',
  'gyeongnam-jinju','busan-gwangalli','bts-busan'
)
order by course_id, order_num;

-- 동일 좌표 중복 잔존 확인 (같은 코스 내)
select course_id, lat, lng, count(*) as n, string_agg(id, ', ') as ids
from public.heritage_spots
where course_id in (
  'gyeongbokgung-jeongjeon','gyeongbokgung-royal-life','gyeongbokgung-banquet-garden',
  'gyeongbokgung-east-north','seoul-gyeongbokgung',
  'beomeosa-entrance','beomeosa-pagoda','beomeosa-geumjeongsan','busan-beomeosa','jeonnam-seonamsa',
  'busan-gamcheon','busan-dongnae','busan-jagalchi','busan-yeongdo',
  'gyeongnam-jinju','busan-gwangalli','bts-busan'
)
group by course_id, lat, lng
having count(*) > 1
order by course_id;
