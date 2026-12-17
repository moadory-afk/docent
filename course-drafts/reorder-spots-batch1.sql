-- 나길동 스팟 순서 재배열 배치1 (2026-12-17) — 준비 완료, 미실행
-- 대상: 김해 가야, 해남 우수영, 진주성·남강, 동래 읍성·온천
-- 하동 악양은 코스 형태 결정이 필요해 제외.
-- 주의: 번역(영·일·중·프) 재작업과 TTS 재생성은 이 SQL에 포함되지 않음.
--       동래 본문 수정(한국어 13칸)은 보고서 문장안만 있고 SQL 미포함.
--       해남은 종착지 변경(케이블카→대첩비) 승인 후 적용할 것.
--       적용은 순서+본문+번역+TTS를 한 묶음으로 권고.

-- ===== reorder-part-gimhae.sql =====
-- 김해 가야(gyeongnam-gimhae) 스팟 순서 재배열 조각 — 준비본, 미실행
-- 새 순서: 수로왕릉 > 김해민속박물관 > 김해한옥체험관 > 봉황동유적 > 대성동고분박물관
--          > 대성동고분군 > 국립김해박물관 > 구지봉 > 수로왕비릉 > 김해읍성
-- 근거: FOSSGIS 도보 table 행렬(출발지+10스팟, 2026-12-17 조회 1회)
--       현재 8,467m -> 새 순서 5,203m (-3,265m, -38.6%)
-- walk_minutes_from_prev = FOSSGIS duration(분) 반올림, 최소 1분
-- 주의: 아래 한국어 본문 수정 15칸에 대한 번역(영·일·중·프 60칸)과
--       TTS 재생성(한국어 15칸 + 외국어 story 20칸 = 35칸)은 이 파일에 포함되지 않음.
--       번역·TTS를 함께 반영하지 않고 적용하면 외국어 본문·음성은 옛 동선으로 남음.
-- 멱등: 절대값 UPDATE + replace(옛 문장 없으면 무변경). 재실행해도 같은 결과.
BEGIN;

-- 1) order_num 충돌 방지용 임시 오프셋 (unique 제약이 있어도 안전)
UPDATE heritage_spots SET order_num = order_num + 100 WHERE course_id = 'gyeongnam-gimhae' AND order_num < 100;

-- 2) order_num / next_id / walk_minutes_from_prev 확정
UPDATE heritage_spots SET order_num = 1, next_id = 'gyeongnam-gimhae-3', walk_minutes_from_prev = 1 WHERE id = 'gyeongnam-gimhae-1' AND course_id = 'gyeongnam-gimhae'; -- 수로왕릉 (구 1번, 출발지(trailhead)에서 70m/0.9분)
UPDATE heritage_spots SET order_num = 2, next_id = 'gyeongnam-gimhae-8', walk_minutes_from_prev = 4 WHERE id = 'gyeongnam-gimhae-3' AND course_id = 'gyeongnam-gimhae'; -- 김해민속박물관 (구 3번, 수로왕릉에서 282m/3.8분)
UPDATE heritage_spots SET order_num = 3, next_id = 'gyeongnam-gimhae-9', walk_minutes_from_prev = 1 WHERE id = 'gyeongnam-gimhae-8' AND course_id = 'gyeongnam-gimhae'; -- 김해한옥체험관 (구 8번, 김해민속박물관에서 105m/1.4분)
UPDATE heritage_spots SET order_num = 4, next_id = 'gyeongnam-gimhae-4', walk_minutes_from_prev = 6 WHERE id = 'gyeongnam-gimhae-9' AND course_id = 'gyeongnam-gimhae'; -- 봉황동유적 (구 9번, 김해한옥체험관에서 423m/5.6분)
UPDATE heritage_spots SET order_num = 5, next_id = 'gyeongnam-gimhae-5', walk_minutes_from_prev = 7 WHERE id = 'gyeongnam-gimhae-4' AND course_id = 'gyeongnam-gimhae'; -- 대성동고분박물관 (구 4번, 봉황동유적에서 551m/7.3분)
UPDATE heritage_spots SET order_num = 6, next_id = 'gyeongnam-gimhae-6', walk_minutes_from_prev = 5 WHERE id = 'gyeongnam-gimhae-5' AND course_id = 'gyeongnam-gimhae'; -- 대성동고분군 (구 5번, 대성동고분박물관에서 391m/5.2분)
UPDATE heritage_spots SET order_num = 7, next_id = 'gyeongnam-gimhae-7', walk_minutes_from_prev = 23 WHERE id = 'gyeongnam-gimhae-6' AND course_id = 'gyeongnam-gimhae'; -- 국립김해박물관 (구 6번, 대성동고분군에서 1723m/23.2분)
UPDATE heritage_spots SET order_num = 8, next_id = 'gyeongnam-gimhae-2', walk_minutes_from_prev = 8 WHERE id = 'gyeongnam-gimhae-7' AND course_id = 'gyeongnam-gimhae'; -- 구지봉 (구 7번, 국립김해박물관에서 600m/8.4분)
UPDATE heritage_spots SET order_num = 9, next_id = 'gyeongnam-gimhae-10', walk_minutes_from_prev = 5 WHERE id = 'gyeongnam-gimhae-2' AND course_id = 'gyeongnam-gimhae'; -- 수로왕비릉 (구 2번, 구지봉에서 280m/4.8분)
UPDATE heritage_spots SET order_num = 10, next_id = NULL, walk_minutes_from_prev = 10 WHERE id = 'gyeongnam-gimhae-10' AND course_id = 'gyeongnam-gimhae'; -- 김해읍성 (구 10번, 수로왕비릉에서 780m/10.4분)

-- 3) 한국어 본문 동선 서술 수정 (scripts_json / intro_json)
-- 인트로 kids: 왕비릉이 2번→9번, 구지봉 8번으로 이동
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,kids,body}', to_jsonb(replace(intro_json #>> '{scripts,kids,body}', '우리는 왕과 왕비의 커다란 무덤을 보고, 박물관에서는 철검과 갑옷, 반짝이는 금동관을 만날 거예요.', '우리는 왕의 커다란 무덤에서 시작해 옛사람들의 살림과 마을 유적을 보고, 박물관에서는 철검과 갑옷, 반짝이는 금동관을 만날 거예요. 구지봉과 왕비의 무덤은 산책 후반에 만나요.'))) WHERE id = 'gyeongnam-gimhae';
-- 인트로 story: 구지봉 시작 서술이 새 순서와 정반대
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,story,body}', to_jsonb(replace(intro_json #>> '{scripts,story,body}', '전설 속 수로왕이 나라를 세운 구지봉에서 시작해 왕과 왕비의 능, 대성동 고분군과 박물관들을 차례로 걸으면 가야가 결코 작은 나라가 아니었음을 실감하게 됩니다.', '수로왕릉에서 시작해 민속박물관과 봉황동 마을 유적, 대성동 고분군과 박물관들을 차례로 거쳐, 전설 속 수로왕이 나라를 세운 구지봉과 왕비릉에 닿으면 가야가 결코 작은 나라가 아니었음을 실감하게 됩니다.'))) WHERE id = 'gyeongnam-gimhae';
-- 인트로 travelogue: 구지봉→한옥→봉황 순서 서술 역전
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,travelogue,body}', to_jsonb(replace(intro_json #>> '{scripts,travelogue,body}', '커다란 봉분과 소나무 그늘을 지나 박물관의 철검과 금동관 앞에 서면, 흙 속에 잠든 왕국이 손에 잡히는 실물로 다가옵니다. 고분군 언덕에서 시내를 내려다보면 왕들이 왜 이 자리를 골랐는지 짐작하게 됩니다. 구지봉의 전설과 한옥의 마루, 봉황동 마을 유적의 생활 흔적이 이어지며 이야기는 왕에서 사람들의 살림으로 넓어집니다.', '커다란 봉분과 소나무 그늘을 지나 민속박물관과 한옥의 마루, 봉황동 마을 유적의 생활 흔적을 만나면 이야기는 왕에서 사람들의 살림으로 넓어집니다. 박물관의 철검과 금동관 앞에 서고 고분군 언덕에서 시내를 내려다보면, 흙 속에 잠든 왕국이 손에 잡히는 실물로 다가오고 왕들이 왜 이 자리를 골랐는지 짐작하게 됩니다. 이어 구지봉의 전설과 왕비릉을 거치며 건국 이야기의 처음으로 되돌아갑니다.'))) WHERE id = 'gyeongnam-gimhae';
-- 수로왕릉 travelogue: 다음 스팟 명시 오류
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}', to_jsonb(replace(scripts_json #>> '{travelogue,body}', '그 고요를 마음에 담고 다음 왕비릉으로 걸음을 옮겨 보세요.', '그 고요를 마음에 담고 다음 김해민속박물관으로 걸음을 옮겨 보세요.'))) WHERE id = 'gyeongnam-gimhae-1' AND course_id = 'gyeongnam-gimhae';
-- 김해민속박물관 kids: 고분군은 아직 방문 전(6번)
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}', to_jsonb(replace(scripts_json #>> '{kids,body}', '김해민속박물관은 왕과 고분 이야기에서 잠시 눈을 돌려', '김해민속박물관은 왕릉 이야기에서 잠시 눈을 돌려'))) WHERE id = 'gyeongnam-gimhae-3' AND course_id = 'gyeongnam-gimhae';
-- 김해민속박물관 story: 고분군은 아직 방문 전(6번)
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}', to_jsonb(replace(scripts_json #>> '{story,body}', '김해민속박물관은 왕과 고분의 이야기에서 잠시 눈을 돌려', '김해민속박물관은 왕릉 이야기에서 잠시 눈을 돌려'))) WHERE id = 'gyeongnam-gimhae-3' AND course_id = 'gyeongnam-gimhae';
-- 김해한옥체험관 kids: 8번→3번, 중간·고분 경유 서술 부적합
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}', to_jsonb(replace(replace(replace(scripts_json #>> '{kids,body}', '산책 중간에 숨을 고르기 좋은 곳이랍니다.', '산책 초반에 숨을 고르기 좋은 곳이랍니다.'), '왕릉과 고분을 오가며 쌓인 역사 이야기에', '왕릉과 민속박물관에서 쌓인 역사 이야기에'), '잠시 쉬며 오늘 걸은 길과 남은 길을 가늠해 보세요.', '잠시 쉬며 앞으로 걸을 길을 가늠해 보세요.'))) WHERE id = 'gyeongnam-gimhae-8' AND course_id = 'gyeongnam-gimhae';
-- 김해한옥체험관 story: 8번→3번
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}', to_jsonb(replace(replace(replace(scripts_json #>> '{story,body}', '산책 중간에 숨을 고르기 좋은 곳입니다', '산책 초반에 숨을 고르기 좋은 곳입니다'), '왕릉과 고분을 오가며 쌓인 역사 이야기에', '왕릉과 민속박물관에서 쌓인 역사 이야기에'), '잠시 쉬어 가며 오늘 걸은 길과 남은 길을 가늠해 보세요.', '잠시 쉬어 가며 앞으로 걸을 길을 가늠해 보세요.'))) WHERE id = 'gyeongnam-gimhae-8' AND course_id = 'gyeongnam-gimhae';
-- 김해한옥체험관 travelogue: 8번→3번, 고분 경유 전
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}', to_jsonb(replace(replace(scripts_json #>> '{travelogue,body}', '왕릉과 고분을 오가며 쌓인 역사 이야기에 생활의 온기가 더해지는 순간입니다.', '왕릉과 민속박물관에서 쌓인 역사 이야기에 생활의 온기가 더해지는 순간입니다.'), '오늘 걸은 길과 남은 길을 가늠하며,', '앞으로 걸을 길을 가늠하며,'))) WHERE id = 'gyeongnam-gimhae-8' AND course_id = 'gyeongnam-gimhae';
-- 봉황동유적 story: 9번→4번, 읍성 직전 아님
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}', to_jsonb(replace(scripts_json #>> '{story,body}', '마지막 장소인 김해읍성으로 향하기 전, 삶의 온기를 한 번 더 새기는 자리입니다.', '다음으로 대성동고분박물관과 고분군을 향해 가기 전, 삶의 온기를 한 번 더 새기는 자리입니다.'))) WHERE id = 'gyeongnam-gimhae-9' AND course_id = 'gyeongnam-gimhae';
-- 봉황동유적 travelogue: 9번→4번
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}', to_jsonb(replace(scripts_json #>> '{travelogue,body}', '마지막 김해읍성으로 향하기 전, 삶의 온기를 한 번 더 새기는 자리에서 잠시 쉬어 가세요.', '다음으로 대성동고분박물관과 고분군을 향해 가기 전, 삶의 온기를 한 번 더 새기는 자리에서 잠시 쉬어 가세요.'))) WHERE id = 'gyeongnam-gimhae-9' AND course_id = 'gyeongnam-gimhae';
-- 수로왕비릉 travelogue: 2번→9번, 다음 스팟 명시 오류
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}', to_jsonb(replace(scripts_json #>> '{travelogue,body}', '그 열린 세계를 품고 다음 민속박물관으로 걸음을 옮겨 보세요.', '그 열린 세계를 품고 마지막 장소인 김해읍성으로 걸음을 옮겨 보세요.'))) WHERE id = 'gyeongnam-gimhae-2' AND course_id = 'gyeongnam-gimhae';
-- 김해읍성 kids: 회고 순서가 새 동선과 다름
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}', to_jsonb(replace(scripts_json #>> '{kids,body}', '수로왕 전설에서 시작해 고분과 박물관, 마을 유적을 거쳐 조선 성벽에 닿는 길이에요.', '수로왕릉에서 시작해 마을 유적과 고분, 박물관, 구지봉과 왕비릉을 거쳐 조선 성벽에 닿는 길이에요.'))) WHERE id = 'gyeongnam-gimhae-10' AND course_id = 'gyeongnam-gimhae';
-- 김해읍성 story: 회고 순서
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}', to_jsonb(replace(scripts_json #>> '{story,body}', '수로왕의 전설에서 시작해 고분과 박물관, 마을 유적을 거쳐 조선의 성벽에 닿는 길은', '수로왕릉에서 시작해 마을 유적과 고분, 박물관, 구지봉과 왕비릉을 거쳐 조선의 성벽에 닿는 길은'))) WHERE id = 'gyeongnam-gimhae-10' AND course_id = 'gyeongnam-gimhae';
-- 김해읍성 travelogue: 회고 순서 + 마지막 스팟인데 다음 장소 안내(기존 결함, 같은 칸 수정 시 함께 정리)
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}', to_jsonb(replace(replace(scripts_json #>> '{travelogue,body}', '수로왕 전설에서 시작해 왕릉과 고분, 박물관과 마을 유적을 거쳐 조선 성벽에 닿는 길은', '수로왕릉에서 시작해 마을 유적과 고분, 박물관, 구지봉과 왕비릉을 거쳐 조선 성벽에 닿는 길은'), '다음 장소를 향해 발걸음을 옮기며 방금 본 장면을 마음속에 한 번 더 되새겨 보세요.', '오늘 걸은 길을 마음속에 한 번 더 되새기며 산책을 마무리해 보세요.'))) WHERE id = 'gyeongnam-gimhae-10' AND course_id = 'gyeongnam-gimhae';

-- 4) 검증 (적용 후 같은 트랜잭션에서 확인; 이상하면 ROLLBACK)
SELECT order_num, id, name, next_id, walk_minutes_from_prev
FROM heritage_spots WHERE course_id = 'gyeongnam-gimhae' ORDER BY order_num;
-- 기대: 10행, order_num 1..10, next_id가 다음 행 id와 일치, 10번 next_id NULL,
--       walk_minutes 합계 70
SELECT count(*) AS spot_count,
       sum(walk_minutes_from_prev) AS walk_minutes_sum,
       count(*) FILTER (WHERE order_num >= 100) AS offset_leftovers
FROM heritage_spots WHERE course_id = 'gyeongnam-gimhae';
-- 옛 동선 문장이 남지 않았는지 (기대: 전부 0)
SELECT
  (SELECT count(*) FROM heritage_spots WHERE course_id='gyeongnam-gimhae'
     AND scripts_json::text LIKE '%다음 왕비릉으로%') AS old_next_queen,
  (SELECT count(*) FROM heritage_spots WHERE course_id='gyeongnam-gimhae'
     AND scripts_json::text LIKE '%다음 민속박물관으로%') AS old_next_folk,
  (SELECT count(*) FROM courses WHERE id='gyeongnam-gimhae'
     AND intro_json::text LIKE '%구지봉에서 시작해 왕과 왕비의 능%') AS old_intro_story;
COMMIT;


-- ===== reorder-part-haenam.sql =====
-- (해남) 우수영 울돌목 명량대첩 (haenam-ulsuyeong) 스팟 순서 재배열 조각
-- 작성: 2026-12-17 / 상태: 준비만, 미실행. 적용 전 사용자 승인 필요.
-- 추천안(차선안): 1-2-3-4-5-7-8-9-6 (기존 번호 기준, 대첩비만 맨 뒤로)
--   도보 7,251m -> 4,115m (-3,136m, -43.2%). 정확 최적 3,535m는 서사 붕괴로 제외(보고서 참조).
-- 주의: 절감은 '대첩비에서 종료, 출발지 복귀 미포함' 기준. 복귀(약 3,089m) 포함 시 7,204m로 절감은 122m뿐.
--       종착지가 케이블카 승강장에서 대첩비로 바뀌므로 승인 없이 적용 금지.
-- 멱등: 절대값 SET + replace(구문장 없으면 무변경) + 삽입문은 마커 가드.
-- 번역 scriptBodies(영·일·중·프 76칸)는 이 조각에 없음: 한국어 확정 후 별도 재생성 필요(보고서 참조).
-- TTS: 음성 있는 칸 중 본문 변경 10칸 재생성 필요(보고서 참조).

BEGIN;

-- 1) order_num 충돌 방지용 임시 이동 (재실행해도 최종값으로 수렴)
UPDATE heritage_spots SET order_num = order_num + 100
WHERE course_id = 'haenam-ulsuyeong' AND order_num < 100;

-- 2) 순서·next_id·walk_minutes_from_prev (FOSSGIS 도보 duration/60 반올림, 출발지 동일 지점 0)
UPDATE heritage_spots AS s
SET order_num = v.new_order,
    next_id = v.next_id,
    walk_minutes_from_prev = v.walk_min
FROM (VALUES
  ('haenam-ulsuyeong-1', 1, 'haenam-ulsuyeong-2', 0),
  ('haenam-ulsuyeong-2', 2, 'haenam-ulsuyeong-3', 4),
  ('haenam-ulsuyeong-3', 3, 'haenam-ulsuyeong-4', 2),
  ('haenam-ulsuyeong-4', 4, 'haenam-ulsuyeong-5', 2),
  ('haenam-ulsuyeong-5', 5, 'haenam-ulsuyeong-7', 2),
  ('haenam-ulsuyeong-7', 6, 'haenam-ulsuyeong-8', 1),
  ('haenam-ulsuyeong-8', 7, 'haenam-ulsuyeong-9', 1),
  ('haenam-ulsuyeong-9', 8, 'haenam-ulsuyeong-6', 1),
  ('haenam-ulsuyeong-6', 9, NULL, 41)
) AS v(id, new_order, next_id, walk_min)
WHERE s.id = v.id AND s.course_id = 'haenam-ulsuyeong';

-- 3) 시나리오 본문 동선 서술 수정 (한국어, replace 기반 멱등)
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,kids,body}',
  to_jsonb(replace(intro_json#>>'{scripts,kids,body}', $haenam$오늘 우리는 배 모양으로 지은 전시관을 구경하고, 높은 대첩탑과 옛날 비석을 만나고, 유리 바닥 스카이워크에서 발아래 소용돌이치는 바다를 내려다볼 거예요. 마지막에는 케이블카 승강장까지 걸어가요.$haenam$, $haenam$오늘 우리는 배 모양으로 지은 전시관을 구경하고, 높은 대첩탑을 오르고, 유리 바닥 스카이워크에서 발아래 소용돌이치는 바다를 내려다본 뒤 케이블카 승강장을 지나, 마지막에는 북쪽으로 걸어가 옛날 비석인 명량대첩비를 만날 거예요. 비석까지는 조금 멀리 걸어야 하니 편한 신발이 좋아요.$haenam$)))
WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,story,body}',
  to_jsonb(replace(intro_json#>>'{scripts,story,body}', $haenam$오늘의 답사는 우수영 입구에서 시작해 판옥선을 본뜬 기념전시관과 전망시설, 대첩탑과 유물전시관을 지나 보물 명량대첩비를 만나고, 전망대와 스카이워크에서 물살을 내려다본 뒤 케이블카 승강장에서 마칩니다.$haenam$, $haenam$오늘의 답사는 우수영 입구에서 시작해 판옥선을 본뜬 기념전시관과 전망시설, 대첩탑과 유물전시관을 지나 전망대와 스카이워크에서 물살을 내려다보고 케이블카 승강장을 거친 뒤, 북쪽으로 약 3km를 걸어 보물 명량대첩비에서 마칩니다. 마지막 구간은 우수영관광지를 벗어나는 긴 도보이니 시간과 체력을 살펴보세요.$haenam$)))
WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,travelogue,body}',
  to_jsonb(replace(intro_json#>>'{scripts,travelogue,body}', $haenam$북쪽 대첩비까지 걸어 비문을 마주하고 돌아와 스카이워크 유리 바닥 아래 회오리를 내려다보는 동안, 역사는 책 속 문장이 아니라 발밑에서 울리는 소리가 되었습니다.$haenam$, $haenam$스카이워크 유리 바닥 아래 회오리를 내려다보고 케이블카 승강장을 지나 북쪽 대첩비까지 걸어 비문을 마주하는 동안, 역사는 책 속 문장이 아니라 발밑에서 울리는 소리가 되었습니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{scripts,architecture,body}',
  to_jsonb(replace(intro_json#>>'{scripts,architecture,body}', $haenam$코스는 입구에서 명량대첩해전사기념전시관과 그 3층 전망시설, 높이 17m의 명량대첩탑, 충무공 유물전시관을 거쳐 1688년에 세운 보물 해남 명량대첩비까지 이어지며, 이후 공원 전망대와 2021년 준공된 울돌목 스카이워크, 명량해상케이블카 해남 승강장으로 연결됩니다. 전시·기념·조망 시설이 해협을 향해 층층이 배치된 구조이며, 대첩비는 북쪽 우수영안길에 따로 있어 왕복 도보 구간이 포함됩니다.$haenam$, $haenam$코스는 입구에서 명량대첩해전사기념전시관과 그 3층 전망시설, 높이 17m의 명량대첩탑, 충무공 유물전시관, 공원 전망대와 2021년 준공된 울돌목 스카이워크, 명량해상케이블카 해남 승강장을 거쳐 1688년에 세운 보물 해남 명량대첩비에서 마칩니다. 전시·기념·조망 시설이 해협을 향해 층층이 배치된 구조이며, 대첩비는 북쪽 우수영안길에 따로 있어 마지막에 약 3km의 도보 구간이 포함되고, 출발지로 돌아오는 길은 별도로 살펴야 합니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$오늘의 답사는 이 입구에서 시작해 기록을 읽고, 탑에 오르고, 마침내 발아래 물살을 내려다보는 순서로 이어집니다.$haenam$, $haenam$오늘의 답사는 이 입구에서 시작해 기록을 읽고, 탑에 오르고, 발아래 물살을 내려다본 뒤 북쪽 대첩비에서 마치는 순서로 이어집니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-1';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}',
  to_jsonb(replace(scripts_json#>>'{travelogue,body}', $haenam$전시관에서 그날의 기록을 읽고, 대첩탑 계단을 오르고, 북쪽 대첩비까지 다녀온 뒤 스카이워크에서 발아래 회오리를 보는 여정입니다.$haenam$, $haenam$전시관에서 그날의 기록을 읽고, 대첩탑 계단을 오르고, 스카이워크에서 발아래 회오리를 본 뒤 북쪽 대첩비까지 걸어가는 여정입니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-1';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$다음 지점인 보물 대첩비는 북쪽으로 조금 걸어야 합니다.$haenam$, $haenam$다음 지점은 공원 전망대입니다. 보물 대첩비는 답사의 마지막에 북쪽으로 약 3km를 걸어 만나게 됩니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}',
  to_jsonb(replace(scripts_json#>>'{kids,body}', $haenam$다음에는 진짜 보물인 명량대첩비를 만나러 북쪽으로 조금 걸어갈 거예요. 편한 신발 끈을 다시 묶고 출발해 볼까요?$haenam$, $haenam$다음에는 전망대에 올라 바다를 한눈에 볼 거예요. 진짜 보물인 명량대첩비는 마지막에 북쪽으로 멀리 걸어가서 만나요. 편한 신발 끈을 다시 묶고 출발해 볼까요?$haenam$)))
WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{architecture,body}',
  to_jsonb(replace(scripts_json#>>'{architecture,body}', $haenam$다음 지점 대첩비는 우수영안길에 따로 위치합니다.$haenam$, $haenam$다음 지점은 공원 전망대이며, 대첩비는 답사의 마지막 지점으로 우수영안길에 따로 위치합니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}',
  to_jsonb(replace(scripts_json#>>'{travelogue,body}', $haenam$전시관을 나와 북쪽 대첩비로 향하기 전, 전망 쪽으로 눈을 돌려 울돌목의 물빛을 한 번 더 확인했습니다.$haenam$, $haenam$전시관을 나와 전망대로 향하기 전, 바다 쪽으로 눈을 돌려 울돌목의 물빛을 한 번 더 확인했습니다. 북쪽 대첩비는 답사의 마지막에 만나게 됩니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$대첩비에서 돌아와 우수영 전망대에 서면, 오늘 걸어온 길과 바다가 한 장의 그림으로 겹쳐집니다.$haenam$, $haenam$유물전시관을 지나 우수영 전망대에 서면, 오늘 걸어온 길과 바다가 한 장의 그림으로 겹쳐집니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-7';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$전시관에서 읽은 기록, 탑 아래서 느낀 숙연함, 비석에서 확인한 문장이 이 자리에서 하나의 풍경으로 완성됩니다.$haenam$, $haenam$전시관에서 읽은 기록과 탑 아래서 느낀 숙연함이 이 자리에서 하나의 풍경으로 완성되고, 비석의 문장은 답사의 마지막에 확인하게 됩니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-7';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}',
  to_jsonb(replace(scripts_json#>>'{travelogue,body}', $haenam$대첩비에서 돌아오는 길, 전망대에 다시 서니 아까와는 다른 바다가 보였습니다. 기록을 읽고 비문을 확인한 뒤라, 소용돌이치는 물살 하나하나가 그날의 장면으로 겹쳐졌습니다.$haenam$, $haenam$유물전시관을 지나 전망대에 서니, 기록을 읽은 뒤라 소용돌이치는 물살 하나하나가 그날의 장면으로 겹쳐졌습니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-7';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$명량해상케이블카 승강장은 오늘 답사의 마지막 지점입니다.$haenam$, $haenam$명량해상케이블카 승강장은 오늘 답사의 여덟 번째 지점으로, 마지막 지점인 북쪽 명량대첩비로 향하기 전에 거치는 곳입니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-9';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$탑승은 선택이지만, 운행 시간과 막차, 기상에 따른 운휴 여부를 먼저 확인하세요. 하늘에서 바라본 울돌목으로 답사를 마무리하는 것도 좋습니다.$haenam$, $haenam$탑승은 선택이지만, 케이블카를 타면 진도로 건너가 마지막 지점인 대첩비로 가는 동선에서 벗어나니, 운행 시간과 막차, 기상에 따른 운휴 여부와 함께 남은 일정을 먼저 확인하세요.$haenam$)))
WHERE id = 'haenam-ulsuyeong-9';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}',
  to_jsonb(replace(scripts_json#>>'{kids,body}', $haenam$마지막 지점은 명량해상케이블카 승강장이에요!$haenam$, $haenam$여기는 명량해상케이블카 승강장이에요! 마지막 지점은 아니고, 북쪽 비석으로 가기 전에 거치는 곳이랍니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-9';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}',
  to_jsonb(replace(scripts_json#>>'{kids,body}', $haenam$타지 않아도 괜찮아요. 승강장에서 케이블카가 바다를 건너는 모습을 구경하며 탐험을 마쳐도 좋아요!$haenam$, $haenam$타지 않아도 괜찮아요. 케이블카를 타면 진도로 건너가 버리니, 마지막 비석까지 걸어갈 거라면 승강장에서 케이블카가 바다를 건너는 모습을 구경하고 북쪽으로 출발해요!$haenam$)))
WHERE id = 'haenam-ulsuyeong-9';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}',
  to_jsonb(replace(scripts_json#>>'{travelogue,body}', $haenam$오늘 걸어온 전시관과 대첩탑, 대첩비와 전망대가 모두 이 바닷목을 향해 있었다는 사실이, 하늘을 건너는 케이블카를 보며 하나로 정리되었습니다. 운행 시간과 막차를 확인하고 캐빈에 오르니, 발아래 물살이 회오리치며 흘렀고 진도대교와 스카이워크가 한 폭의 그림처럼 펼쳐졌습니다. 열두 척의 배가 지켰던 물길을 이제는 하늘에서 건너는 시대가 되었지만, 바다가 우는 소리는 그날과 다르지 않았습니다. 답사는 이렇게 바다 위에서 마무리되었습니다.$haenam$, $haenam$오늘 걸어온 전시관과 대첩탑, 전망대가 모두 이 바닷목을 향해 있었다는 사실이, 하늘을 건너는 케이블카를 보며 하나로 정리되었습니다. 케이블카를 타면 진도로 건너가 마지막 지점인 대첩비 동선에서 벗어나므로, 오늘은 승강장에서 캐빈이 오가는 모습을 바라보는 것으로 대신했습니다. 열두 척의 배가 지켰던 물길을 이제는 하늘에서 건너는 시대가 되었지만, 바다가 우는 소리는 그날과 다르지 않았습니다. 이제 북쪽 대첩비를 향해 긴 걸음을 시작합니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-9';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{story,body}',
  to_jsonb(replace(scripts_json#>>'{story,body}', $haenam$1969년 보물로 지정된 이 비 앞에서, 승리의 기록이 돌에 새겨져 전해지는 무게를 느껴 보세요.$haenam$, $haenam$1969년 보물로 지정된 이 비 앞에서, 승리의 기록이 돌에 새겨져 전해지는 무게를 느껴 보세요. 이곳이 오늘 답사의 마지막 지점입니다. 출발지인 우수영 입구까지는 약 3km를 되돌아가야 하니, 돌아가는 길과 시간을 미리 살펴보세요.$haenam$)))
WHERE id = 'haenam-ulsuyeong-6'
  AND scripts_json#>>'{story,body}' NOT LIKE '%오늘 답사의 마지막 지점입니다%';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{kids,body}',
  to_jsonb(replace(scripts_json#>>'{kids,body}', $haenam$돌에 새긴 기록은 수백 년이 지나도 사라지지 않아요.$haenam$, $haenam$돌에 새긴 기록은 수백 년이 지나도 사라지지 않아요. 여기가 오늘 탐험의 마지막 지점이에요. 돌아가는 길이 멀 수 있으니 어른과 함께 길을 확인하세요.$haenam$)))
WHERE id = 'haenam-ulsuyeong-6'
  AND scripts_json#>>'{kids,body}' NOT LIKE '%오늘 탐험의 마지막 지점%';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{architecture,body}',
  to_jsonb(replace(scripts_json#>>'{architecture,body}', $haenam$주변은 비각 영역과 강강술래마당, 사당 영역으로 정비되어 있습니다.$haenam$, $haenam$주변은 비각 영역과 강강술래마당, 사당 영역으로 정비되어 있습니다. 이곳이 코스의 마지막 지점이며, 출발지 우수영 입구까지의 복귀 구간은 코스 도보 거리에 포함되지 않습니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-6'
  AND scripts_json#>>'{architecture,body}' NOT LIKE '%코스의 마지막 지점%';
UPDATE heritage_spots SET scripts_json = jsonb_set(scripts_json, '{travelogue,body}',
  to_jsonb(replace(scripts_json#>>'{travelogue,body}', $haenam$강강술래마당을 한 바퀴 돌며 바람을 맞고, 다시 남쪽 전망대를 향해 발걸음을 돌렸습니다. 기록을 읽은 뒤의 바다는 더 깊어 보였습니다.$haenam$, $haenam$강강술래마당을 한 바퀴 돌며 바람을 맞았습니다. 이곳이 오늘 답사의 마지막 지점입니다. 기록을 읽은 뒤의 바다는 더 깊어 보였고, 남쪽 우수영으로 돌아가는 길은 그 여운을 안고 천천히 걸어야 할 길이었습니다.$haenam$)))
WHERE id = 'haenam-ulsuyeong-6';

-- 4) 부제(한국어+번역) 순서 서술 수정
UPDATE courses SET subtitle = '우수영 입구에서 전시관·대첩탑·스카이워크와 케이블카 승강장을 지나 북쪽 명량대첩비까지 걷는 명량대첩 답사'
WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET translations_json = jsonb_set(translations_json, '{en,subtitle}', to_jsonb('Walking from the Usuyeong entrance past the memorial hall, victory tower, skywalk and cable car station to the Myeongnyang stele in the north'::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET translations_json = jsonb_set(translations_json, '{fr,subtitle}', to_jsonb($haenam$Marcher de l'entrée d'Usuyeong au hall commémoratif, à la tour de la victoire, à la passerelle et au téléphérique, jusqu'à la stèle de Myeongnyang au nord$haenam$::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET translations_json = jsonb_set(translations_json, '{ja,subtitle}', to_jsonb('右水営入口から展示館・大捷塔・スカイウォークとケーブルカー乗り場を経て北の大捷碑まで歩く鳴梁大捷踏査'::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET translations_json = jsonb_set(translations_json, '{zh,subtitle}', to_jsonb('从右水营入口经展示馆、大捷塔、空中步道与缆车站，步行至北边的大捷碑'::text)) WHERE id = 'haenam-ulsuyeong';

-- 5) 인트로 FAQ 번역: '승강장이 마지막 지점' 정정 (영·프·일·중)
UPDATE courses SET intro_json = jsonb_set(intro_json, '{translations,en,faqs,1,answer}', to_jsonb('No. Riding is optional, and the course continues on foot from the station to the Myeongnyang stele in the north; service may stop for weather, so check same-day notices.'::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{translations,fr,faqs,1,answer}', to_jsonb($haenam$Non. Le trajet est facultatif et le parcours continue à pied de la gare vers la stèle de Myeongnyang au nord ; le service peut s'arrêter selon la météo, vérifiez les avis du jour.$haenam$::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{translations,ja,faqs,1,answer}', to_jsonb('いいえ。乗車は任意で、乗り場からは北の鳴梁大捷碑まで歩いて進みます。天候で運休する場合があるため当日の案内を確認してください。'::text)) WHERE id = 'haenam-ulsuyeong';
UPDATE courses SET intro_json = jsonb_set(intro_json, '{translations,zh,faqs,1,answer}', to_jsonb('不必。乘坐为自选，从缆车站还要步行前往北边的鸣梁大捷碑；可能因天气停运，请确认当日公告。'::text)) WHERE id = 'haenam-ulsuyeong';

-- 6) 유물전시관 체크리스트 3번: '다음 지점 대첩비' 정정 (한국어+번역)
UPDATE heritage_spots SET checklist_json = jsonb_set(checklist_json, '{2,text}', to_jsonb('전망대와 마지막 지점 명량대첩비까지 거리 확인하기'::text)) WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET translations_json = jsonb_set(translations_json, '{en,checklist,2}', to_jsonb('Check the distance to the observatory and the final stele'::text)) WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET translations_json = jsonb_set(translations_json, '{fr,checklist,2}', to_jsonb($haenam$Vérifier la distance jusqu'à l'observatoire et à la stèle finale$haenam$::text)) WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET translations_json = jsonb_set(translations_json, '{ja,checklist,2}', to_jsonb('展望台と最後の地点・鳴梁大捷碑までの距離を確認する'::text)) WHERE id = 'haenam-ulsuyeong-5';
UPDATE heritage_spots SET translations_json = jsonb_set(translations_json, '{zh,checklist,2}', to_jsonb('确认到观景台与最后一站鸣梁大捷碑的距离'::text)) WHERE id = 'haenam-ulsuyeong-5';

-- 7) 총 소요시간: 도보 실측 54.9분 + 관람 여유. 기존 90분(도보 저장값 합 65분 기준)에서 80분으로.
--    도보만 표기하는 정책이면 55분으로 바꿀 것. (선택 항목: 승인 시 확인)
UPDATE courses SET total_walk_minutes = 80 WHERE id = 'haenam-ulsuyeong';

COMMIT;

-- 검증 1) 순서·next 체인·도보분
SELECT order_num, id, name, next_id, walk_minutes_from_prev
FROM heritage_spots WHERE course_id = 'haenam-ulsuyeong' ORDER BY order_num;
-- 기대: 1입구->2전시관(4) 3전망시설(2) 4대첩탑(2) 5유물전시관(2) 6전망대(1) 7스카이워크(1) 8케이블카(1) 9대첩비(41,next NULL)

-- 검증 2) 옛 동선 서술 잔존 여부 (전부 false 기대)
SELECT
  (intro_json#>>'{scripts,story,body}') LIKE '%케이블카 승강장에서 마칩니다%' AS intro_story_old,
  (intro_json#>>'{scripts,architecture,body}') LIKE '%왕복 도보 구간%' AS intro_arch_old,
  subtitle LIKE '%대첩비를 지나 스카이워크%' AS subtitle_old,
  total_walk_minutes
FROM courses WHERE id = 'haenam-ulsuyeong';
SELECT id,
  (scripts_json#>>'{story,body}') LIKE '%다음 지점인 보물 대첩비%' AS s5_story_old,
  (scripts_json#>>'{story,body}') LIKE '%대첩비에서 돌아와%' AS s7_story_old,
  (scripts_json#>>'{story,body}') LIKE '%오늘 답사의 마지막 지점입니다%' AS last_marker
FROM heritage_spots WHERE course_id = 'haenam-ulsuyeong' ORDER BY order_num;
-- 기대: s5_story_old/s7_story_old 전부 false, last_marker는 haenam-ulsuyeong-6만 true


-- ===== reorder-part-jinju.sql =====
-- 진주성·남강 (gyeongnam-jinju) 스팟 순서 재배열 — 준비본, 미실행
-- 근거: FOSSGIS 도보 표 2026-12-17, 현재 4,316.8m/57.5분 → 새 순서 3,111.4m/41.5분 (-1,205.4m, -27.9%)
-- 새 순서: 공북문→북장대→서장대→호국사→국립진주박물관→의기사→촉석루→쌍충사적비→진주교·남강→진주중앙시장
-- walk_minutes_from_prev = FOSSGIS duration(4.5km/h) 올림, 첫 스팟은 출발지=공북문 동일 좌표라 0
-- courses.total_walk_minutes(120)는 관람·박물관 포함 안내값이라 유지 (인트로 '두 시간' 서술과 일치)
-- 멱등: 재실행해도 같은 결과. 시나리오 문장 교체는 replace()라 이미 바뀐 뒤에는 no-op.
-- 주의: 아래 한국어 문장 교체 10칸에 대응하는 번역(영·일·중·프 40칸)과 TTS(한국어 10칸+외국어 story 12칸=22칸)는 이 SQL에 없음. 별도 반영 필요.

BEGIN;

-- 1) order_num 유니크 제약이 있어도 충돌하지 않도록 임시 오프셋
UPDATE public.heritage_spots
SET order_num = order_num + 100
WHERE course_id = 'gyeongnam-jinju' AND order_num < 100;

-- 2) 새 순서·next_id·walk_minutes_from_prev
UPDATE public.heritage_spots AS s
SET order_num = v.new_order,
    next_id = v.next_id,
    walk_minutes_from_prev = v.walk_minutes
FROM (VALUES
    ('gyeongnam-jinju-1', 1, 'gyeongnam-jinju-6', 0),
    ('gyeongnam-jinju-6', 2, 'gyeongnam-jinju-7', 5),
    ('gyeongnam-jinju-7', 3, 'gyeongnam-jinju-8', 7),
    ('gyeongnam-jinju-8', 4, 'gyeongnam-jinju-2', 3),
    ('gyeongnam-jinju-2', 5, 'gyeongnam-jinju-4', 5),
    ('gyeongnam-jinju-4', 6, 'gyeongnam-jinju-3', 7),
    ('gyeongnam-jinju-3', 7, 'gyeongnam-jinju-5', 2),
    ('gyeongnam-jinju-5', 8, 'gyeongnam-jinju-9', 1),
    ('gyeongnam-jinju-9', 9, 'gyeongnam-jinju-10', 9),
    ('gyeongnam-jinju-10', 10, NULL, 8)
) AS v(id, new_order, next_id, walk_minutes)
WHERE s.id = v.id AND s.course_id = 'gyeongnam-jinju';

-- 3) 한국어 시나리오 동선 문장 교체 (인트로 3칸)
UPDATE public.courses
SET intro_json = replace(intro_json::text, $old$우리는 성문으로 들어가 박물관과 높은 누각을 보고, 소나무 길을 따라 걸을 거예요.$old$, $new$우리는 성문으로 들어가 소나무 성벽 길을 따라 높은 장대와 조용한 절을 지나고, 박물관과 강 위의 높은 누각을 볼 거예요.$new$)::jsonb
WHERE id = 'gyeongnam-jinju';
UPDATE public.courses
SET intro_json = replace(intro_json::text, $old$오늘 코스는 공북문에서 성 안으로 들어가 박물관과 촉석루, 의기사와 쌍충사적비를 차례로 만나고, 북장대와 서장대를 지나 호국사까지 성곽 능선을 따라 걷습니다.$old$, $new$오늘 코스는 공북문에서 성 안으로 들어가 북장대와 서장대, 호국사까지 서쪽 성곽 능선을 따라 걷고, 국립진주박물관을 지나 의기사와 촉석루, 쌍충사적비를 차례로 만납니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju';
UPDATE public.courses
SET intro_json = replace(intro_json::text, $old$공북문을 지나 성 안으로 들어서면 도심의 소음이 한 겹 멀어지고, 촉석루 아래 절벽에서는 강바람이 옷자락을 흔듭니다. 장대를 향해 능선을 오르는 길은 숨이 조금 차지만, 돌아볼 때마다 강과 시장과 지붕들이 새로운 각도로 펼쳐집니다. 호국사의 고요를 지나 진주교에 서면, 방금 걸은 성이 강 건너 그림처럼 물러나 있습니다.$old$, $new$공북문을 지나 성 안으로 들어서면 도심의 소음이 한 겹 멀어지고, 북장대와 서장대를 향해 능선을 오르는 길에서는 돌아볼 때마다 강과 시장과 지붕들이 새로운 각도로 펼쳐집니다. 호국사의 고요와 박물관의 기록을 지나 촉석루 아래 절벽에 서면 강바람이 옷자락을 흔들고, 진주교에 오르면 방금 걸은 성이 강 건너 그림처럼 물러나 있습니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju';

-- 4) 한국어 시나리오 동선 문장 교체 (스팟 7칸)
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$조용히 합장하고 마음을 가다듬은 뒤, 남강 쪽으로 걸어가 보세요.$old$, $new$조용히 합장하고 마음을 가다듬은 뒤, 성 안 동쪽 길로 박물관을 향해 걸어가 보세요.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-8' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$잠시 합장하고 마음을 가다듬은 뒤, 성을 나서 남강 쪽으로 발걸음을 옮겨 보시기 바랍니다.$old$, $new$잠시 합장하고 마음을 가다듬은 뒤, 성 안 동쪽 길로 국립진주박물관을 향해 발걸음을 옮겨 보시기 바랍니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-8' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$박물관과 누각과 사당을 지나온 발걸음이 이곳에서 잠시 멈추는 것은 자연스러운 일입니다.$old$, $new$북장대와 서장대, 성벽 길을 지나온 발걸음이 이곳에서 잠시 멈추는 것은 자연스러운 일입니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-8' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$합장하고 마음을 가다듬은 뒤 성을 나서면, 남강의 빛이 한층 맑게 보일 것입니다.$old$, $new$합장하고 마음을 가다듬은 뒤 경내를 나서 동쪽으로 걸으면, 박물관 너머 촉석루 쪽 강바람이 한층 맑게 느껴질 것입니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-8' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$시간이 허락한다면 상설전시를 한 바퀴 둘러보고, 밖으로 나와 다시 성곽 길로 이어 가 보시기 바랍니다.$old$, $new$시간이 허락한다면 상설전시를 한 바퀴 둘러보고, 밖으로 나와 동쪽 길로 의기사와 촉석루를 향해 이어 가 보시기 바랍니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-2' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$촉석루의 바람을 뒤로하고 조금 내려오면 의기사의 단정한 마당이 나타납니다.$old$, $new$박물관에서 동쪽으로 걸어오면 촉석루 아래 의기사의 단정한 마당이 나타납니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-4' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$다음 장대를 향해 걸음을 옮기며, 방금 읽은 두 이름을 마음속에 함께 데려가 보시기 바랍니다.$old$, $new$진주교를 향해 걸음을 옮기며, 방금 읽은 두 이름을 마음속에 함께 데려가 보시기 바랍니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-5' AND course_id = 'gyeongnam-jinju';
UPDATE public.heritage_spots
SET scripts_json = replace(scripts_json::text, $old$공북문에서 호국사까지의 길이 한 장면 안에 정리되며, 진주 산책의 전반부가 비로소 완성됩니다.$old$, $new$공북문에서 쌍충사적비까지 걸어온 길이 한 장면 안에 정리되며, 진주 산책의 성곽 구간이 비로소 완성됩니다.$new$)::jsonb
WHERE id = 'gyeongnam-jinju-9' AND course_id = 'gyeongnam-jinju';

COMMIT;

-- 검증 1) 새 순서 목록 (기대: 10행, order_num 1~10, walk 합 47)
SELECT order_num, id, name, next_id, walk_minutes_from_prev
FROM public.heritage_spots
WHERE course_id = 'gyeongnam-jinju'
ORDER BY order_num;

-- 검증 2) next_id 체인·순번 무결성 (기대: spot_count=10, distinct_orders=10, chain_breaks=0, walk_sum=47)
SELECT count(*) AS spot_count,
       count(DISTINCT order_num) AS distinct_orders,
       sum(walk_minutes_from_prev) AS walk_sum,
       count(*) FILTER (
         WHERE (order_num < 10 AND next_id IS DISTINCT FROM
                (SELECT n.id FROM public.heritage_spots n
                 WHERE n.course_id = 'gyeongnam-jinju' AND n.order_num = s.order_num + 1))
            OR (order_num = 10 AND next_id IS NOT NULL)
       ) AS chain_breaks
FROM public.heritage_spots s
WHERE course_id = 'gyeongnam-jinju';

-- 검증 3) 옛 동선 문장 잔존 여부 (기대: 모두 0)
SELECT
  (SELECT count(*) FROM public.courses WHERE id='gyeongnam-jinju'
     AND intro_json::text LIKE '%박물관과 촉석루, 의기사와 쌍충사적비를 차례로 만나고%') AS intro_old_left,
  (SELECT count(*) FROM public.heritage_spots WHERE course_id='gyeongnam-jinju'
     AND scripts_json::text LIKE '%다음 장대를 향해%') AS spot_old_left;

-- ===== reorder-part-dongnae.sql =====
-- 나길동 동래 읍성·온천(busan-dongnae) 스팟 재배열 준비 조각
-- 작성: 2026-12-17 / 상태: 미실행 (승인 후 실행)
-- 근거: FOSSGIS 도보 경로 표(routed-foot table) 1회 조회, 출발지(동래읍성 북문) 고정 전수 탐색
--   현행 9,895m(131.9분) -> 재배열 7,986m(106.5분), 절감 1,909m(19.3%) / 25.5분
-- 새 순서: 북문 -> 온천천 -> 족욕탕 -> 금강공원 -> 케이블카 -> 향교 -> 시장 -> 동헌 -> 임진왜란역사관 -> 충렬사
-- walk_minutes_from_prev: FOSSGIS duration(75m/분) 올림. 1번 북문은 출발지와 동일 좌표(0분)이나 기존 표기 5분 유지.
-- total_walk_minutes: 140 -> 116 (walk_minutes_from_prev 합계와 일치시킴)
-- 주의: 시나리오 본문·번역·TTS 수정은 이 조각에 포함하지 않음 (보고서 재배열-부분-동래.md 참조, 별도 승인·작업)
-- 멱등: 몇 번 실행해도 같은 결과. order_num 유니크 제약 충돌을 피하려 +100 경유 2단계로 갱신.

BEGIN;

WITH new_order(id, new_order_num, new_next_id, new_walk_minutes) AS (
  VALUES
    ('busan-dongnae-1',  1,  'busan-dongnae-6',  5),
    ('busan-dongnae-6',  2,  'busan-dongnae-7',  19),
    ('busan-dongnae-7',  3,  'busan-dongnae-8',  7),
    ('busan-dongnae-8',  4,  'busan-dongnae-9',  9),
    ('busan-dongnae-9',  5,  'busan-dongnae-2',  4),
    ('busan-dongnae-2',  6,  'busan-dongnae-3',  29),
    ('busan-dongnae-3',  7,  'busan-dongnae-4',  10),
    ('busan-dongnae-4',  8,  'busan-dongnae-5',  3),
    ('busan-dongnae-5',  9,  'busan-dongnae-10', 6),
    ('busan-dongnae-10', 10, NULL,               24)
)
UPDATE heritage_spots s
SET order_num = n.new_order_num + 100,
    next_id = n.new_next_id,
    walk_minutes_from_prev = n.new_walk_minutes
FROM new_order n
WHERE s.id = n.id
  AND s.course_id = 'busan-dongnae';

UPDATE heritage_spots
SET order_num = order_num - 100
WHERE course_id = 'busan-dongnae'
  AND order_num > 100;

UPDATE courses
SET total_walk_minutes = 116
WHERE id = 'busan-dongnae'
  AND total_walk_minutes IS DISTINCT FROM 116;

COMMIT;

-- 검증 1: 최종 순서·next_id·도보 시간 (10행, order_num 1..10, 마지막 next_id NULL 기대)
SELECT order_num, id, name, next_id, walk_minutes_from_prev
FROM heritage_spots
WHERE course_id = 'busan-dongnae'
ORDER BY order_num;

-- 검증 2: 무결성 요약 (spots=10, distinct_orders=10, min=1, max=10, null_next=1, walk_sum=116 기대)
SELECT count(*) AS spots,
       count(DISTINCT order_num) AS distinct_orders,
       min(order_num) AS min_order,
       max(order_num) AS max_order,
       count(*) FILTER (WHERE next_id IS NULL) AS null_next,
       sum(walk_minutes_from_prev) AS walk_sum
FROM heritage_spots
WHERE course_id = 'busan-dongnae';

-- 검증 3: next_id 체인이 order_num+1 스팟을 가리키는지 (0행 기대)
SELECT s.order_num, s.id, s.next_id, n.order_num AS next_order_num
FROM heritage_spots s
LEFT JOIN heritage_spots n ON n.id = s.next_id
WHERE s.course_id = 'busan-dongnae'
  AND ((s.order_num < 10 AND (n.id IS NULL OR n.order_num <> s.order_num + 1))
       OR (s.order_num = 10 AND s.next_id IS NOT NULL));

-- 검증 4: 코스 총 도보 시간 (116 기대)
SELECT id, title, total_walk_minutes
FROM courses
WHERE id = 'busan-dongnae';

