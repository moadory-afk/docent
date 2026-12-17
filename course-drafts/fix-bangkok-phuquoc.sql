-- 방콕·푸꾸옥 전면 재점검 수정안 (2026-12-17)
-- 멱등 UPDATE + 검증 SELECT. 본문 변경분은 TTS 재생성 필요(주석 참조).

-- ============================================================
-- 나길동 방콕·아유타야 4코스 재점검 수정안 (2026-12-17 점검)
-- 대상: bangkok-rattanakosin, bangkok-pinehurst-ayutthaya,
--       bangkok-yaowarat-talatnoi, bangkok-thonburi-canal
-- 주의: 아직 실행하지 않음. 멱등 UPDATE(현재 값 가드) + 검증 SELECT 포함.
-- 본문(scripts/intro) 변경분은 해당 한국어 TTS 재생성이 필요함(아래 각 항목 주석).
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- [상-1] 왓프라담마까야 좌표: DB점(14.06738,100.6475)은 위키/구글 핀인
-- 남쪽 입구 부근이고, 사진·본문의 주인공인 마하담마까야 체디 실좌표는
-- OSM 노드 4423858694 기준 14.0824901,100.6474406 으로 약 1,680m 북쪽.
-- 반경 100m로는 체디 앞에서 스탬프가 찍히지 않음 → 체디 좌표로 이동, 반경 150m.
-- 출처: OSM Nominatim "Maha Dhammakaya Cetiya" (2026-12-17 조회)
-- ------------------------------------------------------------
UPDATE heritage_spots
SET lat = 14.0824901, lng = 100.6474406, trigger_radius_meters = 150
WHERE id = 'bangkok-pinehurst-ayutthaya-4'
  AND lat = 14.06738 AND lng = 100.6475;

-- ------------------------------------------------------------
-- [중-1] 왓야이차이몽콘 좌표: DB점은 사원 입구 택시승강장(역지오코딩 확인),
-- OSM 사원 중심 14.3442694,100.5939860 과 298m 차이. 반경 80m로는
-- 대형 체디 앞에서 스탬프가 안 찍힐 수 있음 → 중심 좌표 + 반경 100m.
-- 출처: OSM Nominatim "Wat Yai Chai Mongkhon" (2026-12-17 조회)
-- ------------------------------------------------------------
UPDATE heritage_spots
SET lat = 14.3442694, lng = 100.5939860, trigger_radius_meters = 100
WHERE id = 'bangkok-pinehurst-ayutthaya-7'
  AND lat = 14.34616 AND lng = 100.59203;

-- ------------------------------------------------------------
-- [중-2] 태국 국립과학박물관 좌표: DB점(14.0486,100.7172, 소수 4자리)은
-- 단지 안이긴 하나 OSM 박물관 중심 14.0485836,100.715557 과 177m 차이.
-- 출처: OSM Nominatim "National Science Museum, Khlong Luang" (2026-12-17)
-- ------------------------------------------------------------
UPDATE heritage_spots
SET lat = 14.0485836, lng = 100.715557
WHERE id = 'bangkok-pinehurst-ayutthaya-3'
  AND lat = 14.0486 AND lng = 100.7172;

-- ------------------------------------------------------------
-- [상-2] 성모승천성당 명칭 오류: 왓깔라와는 Holy Rosary Church
-- (วัดแม่พระลูกประคำ, Our Lady of the Rosary)이며 성모승천(Assumption)
-- 대성당은 방락의 별도 성당. 영·일·중·프 번역명은 이미 Rosary로 정확하고
-- 한국어 스팟명·캡션·이야기 본문·코스 인트로(architecture)만 잘못됨.
-- 출처: en.wikipedia Holy Rosary Church, Bangkok (2026-12-17 확인)
-- ※ 이야기 본문 변경 → bangkok-yaowarat-talatnoi-9 story TTS 재생성 필요
-- ※ 인트로 본문 변경 → yaowarat 인트로 architecture TTS 재생성 필요
-- ------------------------------------------------------------
UPDATE heritage_spots
SET name = '로사리오 성모 성당(왓깔라와)',
    image_caption = replace(image_caption, '성모승천성당', '로사리오 성모 성당'),
    scripts_json = replace(scripts_json::text, '성모승천성당', '로사리오 성모 성당')::jsonb
WHERE id = 'bangkok-yaowarat-talatnoi-9'
  AND name = '성모승천성당(왓깔라와)';

UPDATE courses
SET intro_json = replace(intro_json::text, '성모승천성당', '로사리오 성모 성당')::jsonb
WHERE id = 'bangkok-yaowarat-talatnoi'
  AND intro_json::text LIKE '%성모승천성당%';

-- ------------------------------------------------------------
-- [상-3] 내부 필드명 walk_minutes_from_prev 가 사용자용 접근안내에 그대로
-- 노출됨(한국어+영·일·중·프 번역 전부). 자연스러운 문장으로 교체.
-- ------------------------------------------------------------
UPDATE heritage_spots
SET approach_cue = replace(approach_cue,
      'walk_minutes_from_prev는 BTS 이동과 도보를 합친 시간이다.',
      '표시 시간은 BTS 이동과 도보를 합친 시간이다.'),
    translations_json = replace(replace(replace(replace(
      translations_json::text,
      'walk_minutes_from_prev combines the BTS ride and walking.',
      'The time shown combines the BTS ride and walking.'),
      'walk_minutes_from_prevはBTS移動と徒歩を合わせた時間。',
      '表示時間はBTS移動と徒歩を合わせた時間。'),
      'walk_minutes_from_prev为BTS与步行合计时间。',
      '所示时间为BTS与步行合计时间。'),
      'walk_minutes_from_prev combine le trajet BTS et la marche.',
      'Le temps indiqué combine le trajet BTS et la marche.')::jsonb
WHERE id = 'bangkok-thonburi-canal-8'
  AND approach_cue LIKE '%walk_minutes_from_prev%';

-- ------------------------------------------------------------
-- [중-3] 야오와랏 인트로(이야기) 스팟 순서 서술이 실제 순서와 다름.
-- 실제: 왓트라이밋→게이트→쏘이나나→야오와랏로드→왓망콘→삼펭→송왓→탈랏노이→성당→리버시티
-- 인트로는 왓망콘→삼펭→쏘이나나 순으로 서술 → 실제 순서로 교체.
-- ※ 인트로 본문 변경 → yaowarat 인트로 story TTS 재생성 필요.
--   (영·일·중·프 인트로 번역도 같은 순서 오류가 있는지 확인 후 동기화 필요)
-- ------------------------------------------------------------
UPDATE courses
SET intro_json = replace(intro_json::text,
  '붉은 차이나타운 게이트를 지나 금은방과 먹거리로 유명한 야오와랏 로드를 걷습니다. 중국 대승불교 사원 왓망콘과 도매 골목 삼펭, 약재 골목에서 바 골목으로 변한 쏘이 나나를 거쳐, 강변 무역의 기억이 남은 송왓 로드로 내려갑니다.',
  '붉은 차이나타운 게이트와 약재 골목에서 바 골목으로 변한 쏘이 나나를 지나, 금은방과 먹거리로 유명한 야오와랏 로드를 걷습니다. 중국 대승불교 사원 왓망콘과 도매 골목 삼펭을 거쳐, 강변 무역의 기억이 남은 송왓 로드로 내려갑니다.')::jsonb
WHERE id = 'bangkok-yaowarat-talatnoi'
  AND intro_json::text LIKE '%왓망콘과 도매 골목 삼펭, 약재 골목%';

-- ------------------------------------------------------------
-- [하-1] 왓쁘라윤 "메모 리얼 브리지" 띄어쓰기 오류 → 메모리얼 브리지
-- (summary + 이야기 본문). ※ 이야기 본문 변경 → thonburi-5 story TTS 재생성
-- ------------------------------------------------------------
UPDATE heritage_spots
SET summary = replace(summary, '메모 리얼 브리지', '메모리얼 브리지'),
    scripts_json = replace(scripts_json::text, '메모 리얼 브리지', '메모리얼 브리지')::jsonb
WHERE id = 'bangkok-thonburi-canal-5'
  AND (summary LIKE '%메모 리얼%' OR scripts_json::text LIKE '%메모 리얼%');

-- ------------------------------------------------------------
-- [하-2] 왓마하탓 불두는 보리수가 아니라 반얀나무(banyan) 뿌리에 감긴 것.
-- 한국어 summary·캡션·본문(3페르소나)과 영·일·중·프 summary/캡션/본문 동시 교체.
-- ※ 본문 변경 → pinehurst-8 story/kids/travelogue TTS 재생성 필요
-- ------------------------------------------------------------
UPDATE heritage_spots
SET summary = replace(summary, '보리수 뿌리', '반얀나무 뿌리'),
    image_caption = replace(image_caption, '보리수 뿌리', '반얀나무 뿌리'),
    scripts_json = replace(replace(scripts_json::text,
      '보리수 뿌리', '반얀나무 뿌리'),
      '보리수 나무뿌리', '반얀나무 뿌리')::jsonb,
    translations_json = replace(replace(replace(replace(replace(
      translations_json::text,
      'bodhi-tree roots', 'banyan-tree roots'),
      '菩提樹の根', 'ガジュマルの根'),
      '菩提树根', '榕树根'),
      'racines d''un bodhi', 'racines d''un banian'),
      'bodhi tree', 'banyan tree')::jsonb
WHERE id = 'bangkok-pinehurst-ayutthaya-8'
  AND summary LIKE '%보리수%';

-- ------------------------------------------------------------
-- [중-4] 캡션-사진 불일치 3건 (사진 실물 확인 완료)
--  - 라타나코신#3 사진은 황금 체디가 아니라 킨나리 수호신상
--  - 라타나코신#8 사진에 채소는 없음(꽃만)
--  - 톤부리#6 사진은 입구가 아니라 왕태후 동상
-- ------------------------------------------------------------
UPDATE heritage_spots
SET image_caption = '왕궁·왓프라깨우 경내의 킨나리 수호신상',
    translations_json = replace(replace(replace(replace(
      translations_json::text,
      'The golden chedi and tiered roofs of Wat Phra Kaew',
      'A kinnari guardian statue inside the Grand Palace and Wat Phra Kaew'),
      'ワット・プラケオの金色の仏塔と多層屋根の殿舎',
      '王宮・ワット・プラケオ境内のキンナリー守護神像'),
      '玉佛寺的金色佛塔与多层屋顶殿宇',
      '大皇宫与玉佛寺内的金翅鸟守卫像'),
      'Le chedi doré et les toits étagés de Wat Phra Kaew',
      'Statue gardienne kinnari dans l''enceinte du Grand Palais et de Wat Phra Kaew')::jsonb
WHERE id = 'bangkok-rattanakosin-3'
  AND image_caption = '왓프라깨우의 황금 체디와 다층 지붕 전각들';

UPDATE heritage_spots
SET image_caption = '빡클롱딸랏 꽃시장에 쌓인 꽃',
    translations_json = replace(replace(replace(replace(
      translations_json::text,
      'Flowers and vegetables piled up at Pak Khlong Talat',
      'Flowers piled up at Pak Khlong Talat'),
      'パーククローンタラート花市場に積まれた花と野菜',
      'パーククローンタラート花市場に積まれた花'),
      'Pak Khlong Talat 花市堆放的鲜花与蔬菜',
      'Pak Khlong Talat 花市堆放的鲜花'),
      'Fleurs et légumes entassés à Pak Khlong Talat',
      'Fleurs entassées à Pak Khlong Talat')::jsonb
WHERE id = 'bangkok-rattanakosin-8'
  AND image_caption = '빡클롱딸랏 꽃시장에 쌓인 꽃과 채소';

UPDATE heritage_spots
SET image_caption = '프린세스 마더 메모리얼 파크의 왕태후 동상',
    translations_json = replace(replace(replace(replace(
      translations_json::text,
      'Entrance of Princess Mother Memorial Park',
      'Statue of the Princess Mother in the memorial park'),
      'プリンセス・マザー・メモリアル・パーク入口',
      'プリンセス・マザー・メモリアル・パークの王太后像'),
      '太后纪念公园入口',
      '太后纪念公园内的王太后像'),
      'Entrée du Princess Mother Memorial Park',
      'Statue de la Princesse Mère dans le parc mémorial')::jsonb
WHERE id = 'bangkok-thonburi-canal-6'
  AND image_caption = '프린세스 마더 메모리얼 파크 입구';

-- ------------------------------------------------------------
-- [중-5] 위키미디어 원본 대용량 사진 → 1280px 썸네일 교체
-- (아래 URL 전부 2026-12-17 HEAD 200 확인. 원본 2.7~9.7MB → 0.2~1.0MB)
-- 톤부리#4(4.7MB)는 썸네일 URL이 429/400이라 제외, 별도 확인 필요.
-- ------------------------------------------------------------
UPDATE courses SET cover_image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Wat_Arun_1.jpg/1280px-Wat_Arun_1.jpg'
WHERE id = 'bangkok-rattanakosin'
  AND cover_image_url = 'https://upload.wikimedia.org/wikipedia/commons/3/3d/Wat_Arun_1.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Wat_Arun_1.jpg/1280px-Wat_Arun_1.jpg'
WHERE id = 'bangkok-rattanakosin-6'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/3/3d/Wat_Arun_1.jpg';

UPDATE courses SET stamp_json = jsonb_set(stamp_json, '{imageUrl}',
  '"https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg/1280px-Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg"')
WHERE id = 'bangkok-rattanakosin'
  AND stamp_json->>'imageUrl' = 'https://upload.wikimedia.org/wikipedia/commons/3/39/Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg/1280px-Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg'
WHERE id = 'bangkok-rattanakosin-3'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/3/39/Gran_Palacio%2C_Bangkok%2C_Tailandia%2C_2013-08-22%2C_DD_34.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/Atmosphere_of_Tha_Tian_Market_.jpg/1280px-Atmosphere_of_Tha_Tian_Market_.jpg'
WHERE id = 'bangkok-rattanakosin-5'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/e/e7/Atmosphere_of_Tha_Tian_Market_.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Museum_Siam.jpg/1280px-Museum_Siam.jpg'
WHERE id = 'bangkok-rattanakosin-7'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/b/b2/Museum_Siam.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Wat_Ratchabophit_%281%29.jpg/1280px-Wat_Ratchabophit_%281%29.jpg'
WHERE id = 'bangkok-rattanakosin-9'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/41/Wat_Ratchabophit_%281%29.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/Sao_Ching_Cha_%28The_Giant_Swing%29.jpg/1280px-Sao_Ching_Cha_%28The_Giant_Swing%29.jpg'
WHERE id = 'bangkok-rattanakosin-10'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/9/98/Sao_Ching_Cha_%28The_Giant_Swing%29.jpg';

UPDATE courses SET cover_image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/4/48/Bangkok_Yaowarat1.jpg/1280px-Bangkok_Yaowarat1.jpg'
WHERE id = 'bangkok-yaowarat-talatnoi'
  AND cover_image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/48/Bangkok_Yaowarat1.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/4/48/Bangkok_Yaowarat1.jpg/1280px-Bangkok_Yaowarat1.jpg'
WHERE id = 'bangkok-yaowarat-talatnoi-4'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/4/48/Bangkok_Yaowarat1.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1a/Phra_Buddha_Maha_Suvarna_Patimakorn%2C_Wat_Trai_Mit%2C_Bangkok.jpg/1280px-Phra_Buddha_Maha_Suvarna_Patimakorn%2C_Wat_Trai_Mit%2C_Bangkok.jpg'
WHERE id = 'bangkok-yaowarat-talatnoi-1'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/1/1a/Phra_Buddha_Maha_Suvarna_Patimakorn%2C_Wat_Trai_Mit%2C_Bangkok.jpg';

UPDATE heritage_spots SET image_url =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/River_City_Bangkok_Day.jpg/1280px-River_City_Bangkok_Day.jpg'
WHERE id = 'bangkok-yaowarat-talatnoi-10'
  AND image_url = 'https://upload.wikimedia.org/wikipedia/commons/c/cc/River_City_Bangkok_Day.jpg';

-- ------------------------------------------------------------
-- [하-3] 인접 스팟 반경 겹침 완화(선택): 타티엔 시장#5 ↔ 왓아룬 조망#6
-- 직선 56m에 양쪽 반경 60m라 한 자리에서 두 스탬프가 동시에 찍힐 수 있음.
-- ------------------------------------------------------------
UPDATE heritage_spots SET trigger_radius_meters = 40
WHERE id IN ('bangkok-rattanakosin-5', 'bangkok-rattanakosin-6')
  AND trigger_radius_meters = 60;

COMMIT;

-- ============================================================
-- 검증 SELECT (실행 후 확인용)
-- ============================================================
SELECT id, name, lat, lng, trigger_radius_meters
FROM heritage_spots
WHERE id IN ('bangkok-pinehurst-ayutthaya-3','bangkok-pinehurst-ayutthaya-4',
             'bangkok-pinehurst-ayutthaya-7','bangkok-yaowarat-talatnoi-9',
             'bangkok-rattanakosin-5','bangkok-rattanakosin-6')
ORDER BY id;

SELECT id, approach_cue FROM heritage_spots WHERE id = 'bangkok-thonburi-canal-8';

-- 남은 오류 문자열이 없어야 함 (0행 기대)
SELECT id FROM heritage_spots
WHERE course_id LIKE 'bangkok-%'
  AND (name LIKE '%성모승천%' OR summary LIKE '%메모 리얼%' OR summary LIKE '%보리수%'
       OR approach_cue LIKE '%walk_minutes%'
       OR scripts_json::text LIKE '%성모승천%' OR scripts_json::text LIKE '%메모 리얼%');

SELECT id FROM courses
WHERE id LIKE 'bangkok-%' AND intro_json::text LIKE '%성모승천%';

-- ===== 푸꾸옥 =====
-- 푸꾸옥 남·북부 2코스 수정안 (2026-12-17 점검, 미실행)
-- 멱등 UPDATE: 여러 번 실행해도 같은 결과. 실행 전 보고서 /tmp/bpq-phuquoc.md 참조.
begin;

-- [상] 북부 출발지 격자 좌표(10.3305,103.856, 정문 아치에서 579m) -> 스팟1 정문 아치 좌표
-- 출처: OSM city_gate node/13706395650 = 10.3255207,103.8575543 (DB 스팟1과 동일)
update courses
set trailhead_lat = 10.325521, trailhead_lng = 103.857554
where id = 'phuquoc-north';

-- [상] 북부 5·6·7 클러스터 반경 축소 (상호 43~84m, 기존 80/80/100 -> 동시 트리거 방지)
update heritage_spots set trigger_radius_meters = 50 where id = 'phuquoc-north-5';
update heritage_spots set trigger_radius_meters = 60 where id = 'phuquoc-north-6';
update heritage_spots set trigger_radius_meters = 60 where id = 'phuquoc-north-7';

-- 북부 4 운하 거리: 남안 도보 시 40m 경계 -> 60
update heritage_spots set trigger_radius_meters = 60 where id = 'phuquoc-north-4';

-- 북부 10 라끄벰 해변: 넓은 해변 -> 150 (주차장은 407m 이격이라 여전히 범위 밖, 의도된 동작)
update heritage_spots set trigger_radius_meters = 150 where id = 'phuquoc-north-10';

-- 남부 반경 확대: 키스브릿지(해상·유료입장) 40->60, 야시장(약 400m 길이) 80->150,
-- 켐비치 80->120, 수용소(넓은 부지) 40->80, 사오비치(북쪽 진입점 핀) 80->150
update heritage_spots set trigger_radius_meters = 60  where id = 'phuquoc-south-6';
update heritage_spots set trigger_radius_meters = 150 where id = 'phuquoc-south-7';
update heritage_spots set trigger_radius_meters = 120 where id = 'phuquoc-south-8';
update heritage_spots set trigger_radius_meters = 80  where id = 'phuquoc-south-9';
update heritage_spots set trigger_radius_meters = 150 where id = 'phuquoc-south-10';

-- 사오비치 진입점 명시 (좌표는 북쪽 진입점 구글 핀, 주 해변 클러스터는 548m 남쪽)
update heritage_spots
set approach_cue = '수용소 유적에서 차량으로 약 10분 이동을 권합니다. 스팟 좌표는 북쪽 진입점(체즈두공·파라디소 방면) 기준입니다. 중앙·남쪽 입구로 들어가면 GPS 스탬프가 찍히지 않을 수 있습니다.'
where id = 'phuquoc-south-10';

-- 북부 approach_cue 전무(10/10) 보완: 차량 구간 명시 중심
update heritage_spots set approach_cue = '그랜드월드 정문 아치 아래가 출발점입니다. 늦은 오후에 시작해 야경을 보는 동선을 권합니다.' where id = 'phuquoc-north-1';
update heritage_spots set approach_cue = '정문 아치에서 단지 안쪽으로 약 650m 걸어 들어갑니다.' where id = 'phuquoc-north-2';
update heritage_spots set approach_cue = '대나무 전설 건물에서 남쪽으로 약 300m 이동합니다.' where id = 'phuquoc-north-3';
update heritage_spots set approach_cue = '테디베어 박물관에서 북쪽 운하 동쪽 구간으로 이동합니다. 운하 양안 어디서든 스탬프가 찍힙니다.' where id = 'phuquoc-north-4';
update heritage_spots set approach_cue = '운하를 따라 서쪽 호수 방향으로 걸어 다리 위에 서세요.' where id = 'phuquoc-north-5';
update heritage_spots set approach_cue = '호수 광장 가장자리에서 분수쇼를 봅니다. 공연 시간은 현장 안내판을 확인하세요.' where id = 'phuquoc-north-6';
update heritage_spots set approach_cue = '운하변 카페 거리에서 쉬어 가는 구간입니다. 다음 빈원더스까지는 약 1.5km로 차량 이동을 권합니다.' where id = 'phuquoc-north-7';
update heritage_spots set approach_cue = '그랜드월드에서 차량으로 약 5분 이동을 권합니다. 도보 환산 약 20분 구간입니다. 낮 시간 방문을 권합니다.' where id = 'phuquoc-north-8';
update heritage_spots set approach_cue = '빈원더스에서 차량으로 약 10분 이동을 권합니다. 도보 환산 약 50분 구간입니다. 동물 활동이 활발한 오전 방문을 권합니다.' where id = 'phuquoc-north-9';
update heritage_spots set approach_cue = '사파리에서 차량으로 약 20분 이동을 권합니다. 도보 환산 약 80분 구간입니다. 주차장에서 해변 모래사장까지 걸어 들어가야 스탬프가 찍힙니다. 불가사리는 물속 그대로 사진만 찍어 주세요.' where id = 'phuquoc-north-10';

-- 남부 스팟1 approach_cue 보완
update heritage_spots set approach_cue = '케이블카 스테이션 건물 앞 광장이 출발점입니다. 노을 시간에 맞춰 늦은 오후 출발을 권합니다.' where id = 'phuquoc-south-1';

-- [중] courses.translations_json scriptBodies.story 누락(4언어) -> intro_json.translations 값으로 채움
update courses c
set translations_json = (
  select jsonb_object_agg(lang, c.translations_json -> lang || jsonb_build_object(
    'scriptBodies',
    coalesce(c.translations_json -> lang -> 'scriptBodies', '{}'::jsonb)
      || jsonb_build_object('story', c.intro_json -> 'translations' -> lang -> 'scriptBodies' -> 'story')
  ))
  from unnest(array['en','ja','zh','fr']) as lang
)
where c.id in ('phuquoc-north', 'phuquoc-south');

-- 선택 사항(검토 후 주석 해제): 북부 난이도/도보시간 표기 현실화
-- update courses set difficulty = '보통 답사' where id = 'phuquoc-north';
-- update heritage_spots set walk_minutes_from_prev = 50 where id = 'phuquoc-north-9';
-- update heritage_spots set walk_minutes_from_prev = 80 where id = 'phuquoc-north-10';
-- update heritage_spots set walk_minutes_from_prev = 45 where id = 'phuquoc-south-8';
-- update heritage_spots set walk_minutes_from_prev = 25 where id = 'phuquoc-south-9';

commit;

-- 검증 SELECT
select id, trailhead_name, trailhead_lat, trailhead_lng,
       translations_json -> 'en' -> 'scriptBodies' ? 'story' as en_story_filled,
       translations_json -> 'ja' -> 'scriptBodies' ? 'story' as ja_story_filled
from courses where id in ('phuquoc-north', 'phuquoc-south');

select course_id, order_num, id, name, lat, lng, trigger_radius_meters,
       (approach_cue <> '') as has_approach_cue
from heritage_spots
where course_id in ('phuquoc-north', 'phuquoc-south')
order by course_id, order_num;
