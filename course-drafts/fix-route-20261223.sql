-- 나길동 동선 수정 2026-12-23 (전수점검 보고서 기준, 안전한 것만)
-- 1) 출발지 좌표 오류 11코스: trailhead를 1번 스팟 좌표에 붙임 (이름·주소 동일, 출발 좌표만 격자 추정값)
-- 2) 순서 재배열 4코스: 남해 독일마을, 고성 상족암, 푸꾸옥 남부(8<->9), 범어사 입구(1<->2)
-- 본문/사진/좌표는 건드리지 않음 (푸꾸옥 남부 접근안내 3건만 순서에 맞게 교체, 번역 포함)
-- 재실행 안전: order_num 임시 +1000 이동 후 재배정

update public.courses c set trailhead_lat=s.lat, trailhead_lng=s.lng from public.heritage_spots s where s.course_id=c.id and s.order_num=1 and c.id in ('yeonggwang-beopseongpo','wando-cheonghaejin','hadong-hwagae','goseong-songhakdong','miryang-eoreumgol','gyeongju-bulguksa','sancheong-donguibogam','gyeongnam-tongyeong','sancheong-daewonsa','wando-cheongsando','gochang-seonunsa');

-- gyeongnam-namhae: gyeongnam-namhae-1 -> gyeongnam-namhae-3 -> gyeongnam-namhae-9 -> gyeongnam-namhae-2 -> gyeongnam-namhae-8 -> gyeongnam-namhae-4 -> gyeongnam-namhae-5 -> gyeongnam-namhae-6 -> gyeongnam-namhae-7 -> gyeongnam-namhae-10
update public.heritage_spots set order_num=order_num+1000 where course_id='gyeongnam-namhae' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='gyeongnam-namhae-3', walk_minutes_from_prev=0 where id='gyeongnam-namhae-1' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=2, next_id='gyeongnam-namhae-9', walk_minutes_from_prev=3 where id='gyeongnam-namhae-3' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=3, next_id='gyeongnam-namhae-2', walk_minutes_from_prev=2 where id='gyeongnam-namhae-9' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=4, next_id='gyeongnam-namhae-8', walk_minutes_from_prev=4 where id='gyeongnam-namhae-2' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=5, next_id='gyeongnam-namhae-4', walk_minutes_from_prev=2 where id='gyeongnam-namhae-8' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=6, next_id='gyeongnam-namhae-5', walk_minutes_from_prev=8 where id='gyeongnam-namhae-4' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=7, next_id='gyeongnam-namhae-6', walk_minutes_from_prev=3 where id='gyeongnam-namhae-5' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=8, next_id='gyeongnam-namhae-7', walk_minutes_from_prev=20 where id='gyeongnam-namhae-6' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=9, next_id='gyeongnam-namhae-10', walk_minutes_from_prev=8 where id='gyeongnam-namhae-7' and course_id='gyeongnam-namhae';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=15 where id='gyeongnam-namhae-10' and course_id='gyeongnam-namhae';

-- goseong-sangjokam: goseong-sangjokam-1 -> goseong-sangjokam-5 -> goseong-sangjokam-2 -> goseong-sangjokam-3 -> goseong-sangjokam-6 -> goseong-sangjokam-7 -> goseong-sangjokam-4 -> goseong-sangjokam-8 -> goseong-sangjokam-9
update public.heritage_spots set order_num=order_num+1000 where course_id='goseong-sangjokam' and order_num between 1 and 9;
update public.heritage_spots set order_num=1, next_id='goseong-sangjokam-5', walk_minutes_from_prev=0 where id='goseong-sangjokam-1' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=2, next_id='goseong-sangjokam-2', walk_minutes_from_prev=3 where id='goseong-sangjokam-5' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=3, next_id='goseong-sangjokam-3', walk_minutes_from_prev=5 where id='goseong-sangjokam-2' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=4, next_id='goseong-sangjokam-6', walk_minutes_from_prev=7 where id='goseong-sangjokam-3' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=5, next_id='goseong-sangjokam-7', walk_minutes_from_prev=8 where id='goseong-sangjokam-6' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=6, next_id='goseong-sangjokam-4', walk_minutes_from_prev=20 where id='goseong-sangjokam-7' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=7, next_id='goseong-sangjokam-8', walk_minutes_from_prev=6 where id='goseong-sangjokam-4' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=8, next_id='goseong-sangjokam-9', walk_minutes_from_prev=5 where id='goseong-sangjokam-8' and course_id='goseong-sangjokam';
update public.heritage_spots set order_num=9, next_id=null, walk_minutes_from_prev=10 where id='goseong-sangjokam-9' and course_id='goseong-sangjokam';

-- beomeosa-entrance: beomeosa-entrance-1 -> beomeosa-entrance-2 -> beomeosa-entrance-3 -> beomeosa-entrance-4 -> beomeosa-entrance-5 -> beomeosa-entrance-6 -> beomeosa-entrance-7 -> beomeosa-entrance-8 -> beomeosa-entrance-9 -> beomeosa-entrance-10
update public.heritage_spots set order_num=order_num+1000 where course_id='beomeosa-entrance' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='beomeosa-entrance-2', walk_minutes_from_prev=0 where id='beomeosa-entrance-1' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=2, next_id='beomeosa-entrance-3', walk_minutes_from_prev=4 where id='beomeosa-entrance-2' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=3, next_id='beomeosa-entrance-4', walk_minutes_from_prev=4 where id='beomeosa-entrance-3' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=4, next_id='beomeosa-entrance-5', walk_minutes_from_prev=3 where id='beomeosa-entrance-4' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=5, next_id='beomeosa-entrance-6', walk_minutes_from_prev=2 where id='beomeosa-entrance-5' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=6, next_id='beomeosa-entrance-7', walk_minutes_from_prev=2 where id='beomeosa-entrance-6' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=7, next_id='beomeosa-entrance-8', walk_minutes_from_prev=2 where id='beomeosa-entrance-7' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=8, next_id='beomeosa-entrance-9', walk_minutes_from_prev=2 where id='beomeosa-entrance-8' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=9, next_id='beomeosa-entrance-10', walk_minutes_from_prev=2 where id='beomeosa-entrance-9' and course_id='beomeosa-entrance';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=2 where id='beomeosa-entrance-10' and course_id='beomeosa-entrance';

-- phuquoc-south: phuquoc-south-1 -> phuquoc-south-2 -> phuquoc-south-3 -> phuquoc-south-4 -> phuquoc-south-5 -> phuquoc-south-6 -> phuquoc-south-7 -> phuquoc-south-9 -> phuquoc-south-8 -> phuquoc-south-10
update public.heritage_spots set order_num=order_num+1000 where course_id='phuquoc-south' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='phuquoc-south-2', walk_minutes_from_prev=5 where id='phuquoc-south-1' and course_id='phuquoc-south';
update public.heritage_spots set order_num=2, next_id='phuquoc-south-3', walk_minutes_from_prev=6 where id='phuquoc-south-2' and course_id='phuquoc-south';
update public.heritage_spots set order_num=3, next_id='phuquoc-south-4', walk_minutes_from_prev=4 where id='phuquoc-south-3' and course_id='phuquoc-south';
update public.heritage_spots set order_num=4, next_id='phuquoc-south-5', walk_minutes_from_prev=5 where id='phuquoc-south-4' and course_id='phuquoc-south';
update public.heritage_spots set order_num=5, next_id='phuquoc-south-6', walk_minutes_from_prev=6 where id='phuquoc-south-5' and course_id='phuquoc-south';
update public.heritage_spots set order_num=6, next_id='phuquoc-south-7', walk_minutes_from_prev=7 where id='phuquoc-south-6' and course_id='phuquoc-south';
update public.heritage_spots set order_num=7, next_id='phuquoc-south-9', walk_minutes_from_prev=6 where id='phuquoc-south-7' and course_id='phuquoc-south';
update public.heritage_spots set order_num=8, next_id='phuquoc-south-8', walk_minutes_from_prev=55, approach_cue='선셋타운에서 차량으로 약 15분 이동을 권합니다. 도보 환산 약 55분 구간입니다.', translations_json=jsonb_set(jsonb_set(jsonb_set(jsonb_set(coalesce(translations_json,'{}'::jsonb), array['en','approachCue'], to_jsonb('We recommend about 15 minutes by car from Sunset Town. This is roughly a 55-minute walk.'::text), true), array['ja','approachCue'], to_jsonb('サンセットタウンから車で約15分の移動をおすすめします。徒歩換算で約55分の区間です。'::text), true), array['zh','approachCue'], to_jsonb('建议从日落小镇乘车约15分钟。步行换算约55分钟。'::text), true), array['fr','approachCue'], to_jsonb('Nous recommandons environ 15 minutes en voiture depuis Sunset Town. Cela représente environ 55 minutes à pied.'::text), true) where id='phuquoc-south-9' and course_id='phuquoc-south';
update public.heritage_spots set order_num=9, next_id='phuquoc-south-10', walk_minutes_from_prev=65, approach_cue='수용소 유적에서 차량으로 약 15분 이동을 권합니다. 도보 환산 약 65분 구간입니다.', translations_json=jsonb_set(jsonb_set(jsonb_set(jsonb_set(coalesce(translations_json,'{}'::jsonb), array['en','approachCue'], to_jsonb('We recommend about 15 minutes by car from the prison relic site. This is roughly a 65-minute walk.'::text), true), array['ja','approachCue'], to_jsonb('収容所遺跡から車で約15分の移動をおすすめします。徒歩換算で約65分の区間です。'::text), true), array['zh','approachCue'], to_jsonb('建议从监狱遗址乘车约15分钟。步行换算约65分钟。'::text), true), array['fr','approachCue'], to_jsonb('Nous recommandons environ 15 minutes en voiture depuis l''ancienne prison. Cela représente environ 65 minutes à pied.'::text), true) where id='phuquoc-south-8' and course_id='phuquoc-south';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=35, approach_cue='켐비치에서 차량으로 약 10분 이동을 권합니다. 스팟 좌표는 북쪽 진입점(체즈두공·파라디소 방면) 기준입니다. 중앙·남쪽 입구로 들어가면 GPS 스탬프가 찍히지 않을 수 있습니다.', translations_json=jsonb_set(jsonb_set(jsonb_set(jsonb_set(coalesce(translations_json,'{}'::jsonb), array['en','approachCue'], to_jsonb('We recommend about 10 minutes by car from Khem Beach. The spot coordinates are based on the northern entrance (toward Chez Dugong and Paradiso). Entering through the central or southern entrance may prevent the GPS stamp from registering.'::text), true), array['ja','approachCue'], to_jsonb('ケムビーチから車で約10分の移動をおすすめします。スポット座標は北側入口（シェ・ドゥゴン、パラディソ方面）基準です。中央・南側入口から入るとGPSスタンプが押せない場合があります。'::text), true), array['zh','approachCue'], to_jsonb('建议从克姆海滩乘车约10分钟。地点坐标以北侧入口（Chez Dugong、Paradiso方向）为准。从中央或南侧入口进入可能无法打上GPS印章。'::text), true), array['fr','approachCue'], to_jsonb('Nous recommandons environ 10 minutes en voiture depuis la plage de Khem. Les coordonnées du lieu correspondent à l''entrée nord (vers Chez Dugong et Paradiso). En entrant par le centre ou le sud, le tampon GPS risque de ne pas s''enregistrer.'::text), true) where id='phuquoc-south-10' and course_id='phuquoc-south';

-- 검증 1: 출발지 붙이기 11코스에서 trailhead = 1번 스팟 좌표인지 (기대 matched=11)
select count(*) as matched from public.courses c join public.heritage_spots s on s.course_id=c.id and s.order_num=1 where c.id in ('yeonggwang-beopseongpo','wando-cheonghaejin','hadong-hwagae','goseong-songhakdong','miryang-eoreumgol','gyeongju-bulguksa','sancheong-donguibogam','gyeongnam-tongyeong','sancheong-daewonsa','wando-cheongsando','gochang-seonunsa') and c.trailhead_lat=s.lat and c.trailhead_lng=s.lng;
-- 검증 2: 재배열 4코스 순서·연결 (기대 bad_next=0, order 1..n 연속)
select s.course_id, count(*) as spots, count(s.next_id) as next_links, min(s.order_num) as min_order, max(s.order_num) as max_order, count(*) filter (where s.next_id is not null and s.next_id not in (select id from public.heritage_spots where course_id=s.course_id)) as bad_next from public.heritage_spots s where s.course_id in ('gyeongnam-namhae','goseong-sangjokam','beomeosa-entrance','phuquoc-south') group by s.course_id order by s.course_id;
select course_id, order_num, id, name, next_id, walk_minutes_from_prev from public.heritage_spots where course_id in ('gyeongnam-namhae','goseong-sangjokam','beomeosa-entrance','phuquoc-south') order by course_id, order_num;
