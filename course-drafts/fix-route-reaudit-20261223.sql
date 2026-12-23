-- 나길동 동선 재점검 수정 SQL 2026-12-23 (2차, 안전한 것만)
-- 기준: 2026-12-23 현재 DB 공개 120코스·1,138스팟 스냅샷 (1차 동선 SQL 적용 후)
-- 포함: 출발지 붙이기 5코스, 명백한 좌표 역할 교정 3곳(통영·도갑사·송학동), 순서 재배열 7코스, 루브르 모나리자 walk_minutes 0->3
-- 제외: 동의보감촌·감천·창포원 등 좌표 미확정 코스 재배열, 차량/서사/시간대 의도 코스, cue·시나리오 동반 재작성 필요 코스
-- 재실행 안전: 재배열은 order_num 임시 +1000 후 ID 기준 재배정, 좌표·출발지는 절대값/1번 스팟 기준

-- 1) 출발지와 1번 스팟 이름이 같고 출발 좌표만 격자 추정값인 5코스: trailhead를 1번 스팟 좌표에 붙임
update public.courses c set trailhead_lat=s.lat, trailhead_lng=s.lng from public.heritage_spots s where s.course_id=c.id and s.order_num=1 and c.id in ('gyeongnam-haein','gyeongnam-namhae','yeongcheon-imgoseowon','gyeongnam-gimhae','hamyang-gaepyeong');

-- 2) 통영 동피랑: 6번 입구는 중앙시장 쪽 진입점(기존 7번 좌표), 7번 벽화골목은 동피랑마을 대표점(동피랑1길 6-18)으로 역할 교정
-- 출처 확인 2026-12-23: 동피랑마을 주소 동피랑1길 6-18, 대표좌표 34.845346,128.427647; 기존 6번은 시장 위도와 마을 경도가 섞인 값
update public.heritage_spots set lat=34.8449, lng=128.4264, walk_minutes_from_prev=3 where id='gyeongnam-tongyeong-6' and course_id='gyeongnam-tongyeong';
update public.heritage_spots set lat=34.845346, lng=128.427647, address='경상남도 통영시 동피랑1길 6-18', walk_minutes_from_prev=3 where id='gyeongnam-tongyeong-7' and course_id='gyeongnam-tongyeong';
update public.heritage_spots set walk_minutes_from_prev=2 where id='gyeongnam-tongyeong-8' and course_id='gyeongnam-tongyeong';

-- 3) 영암 도갑사: 1번 일주문 좌표가 해탈문 북서쪽으로 튀어 있어, 실제 진입 방향인 trailhead 대표점으로 교정 (정확한 일주문 실측점은 미확정)
update public.heritage_spots set lat=34.7519, lng=126.6623 where id='yeongam-dogapsa-1' and course_id='yeongam-dogapsa';
update public.heritage_spots set walk_minutes_from_prev=2 where id='yeongam-dogapsa-2' and course_id='yeongam-dogapsa';

-- 4) 고성 송학동: 3번 고분군 산책로가 고분군에서 약 763m 동쪽 격자점이라 TourAPI 고분군 대표점 범위로 교정 (산책로 실측점 아님)
update public.heritage_spots set lat=34.9803, lng=128.3214, walk_minutes_from_prev=3 where id='goseong-songhakdong-3' and course_id='goseong-songhakdong';

-- 5) 루브르 작품 코스 내부 walk_minutes 누락 1건
update public.heritage_spots set walk_minutes_from_prev=3 where id='paris-louvre-works-1' and course_id='paris-louvre-works' and order_num=9;

-- 6) 순서 재배열 7코스 (order_num·next_id·walk_minutes_from_prev 동시 갱신)
-- andong-wolyeonggyo: andong-wolyeonggyo-1 -> andong-wolyeonggyo-2 -> andong-wolyeonggyo-5 -> andong-wolyeonggyo-3 -> andong-wolyeonggyo-4 -> andong-wolyeonggyo-6 -> andong-wolyeonggyo-7 -> andong-wolyeonggyo-8
update public.heritage_spots set order_num=order_num+1000 where course_id='andong-wolyeonggyo' and order_num between 1 and 8;
update public.heritage_spots set order_num=1, next_id='andong-wolyeonggyo-2', walk_minutes_from_prev=0 where id='andong-wolyeonggyo-1' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=2, next_id='andong-wolyeonggyo-5', walk_minutes_from_prev=5 where id='andong-wolyeonggyo-2' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=3, next_id='andong-wolyeonggyo-3', walk_minutes_from_prev=25 where id='andong-wolyeonggyo-5' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=4, next_id='andong-wolyeonggyo-4', walk_minutes_from_prev=4 where id='andong-wolyeonggyo-3' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=5, next_id='andong-wolyeonggyo-6', walk_minutes_from_prev=5 where id='andong-wolyeonggyo-4' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=6, next_id='andong-wolyeonggyo-7', walk_minutes_from_prev=6 where id='andong-wolyeonggyo-6' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=7, next_id='andong-wolyeonggyo-8', walk_minutes_from_prev=5 where id='andong-wolyeonggyo-7' and course_id='andong-wolyeonggyo';
update public.heritage_spots set order_num=8, next_id=null, walk_minutes_from_prev=20 where id='andong-wolyeonggyo-8' and course_id='andong-wolyeonggyo';

-- hadong-agyang: hadong-agyang-1 -> hadong-agyang-2 -> hadong-agyang-3 -> hadong-agyang-4 -> hadong-agyang-5 -> hadong-agyang-6 -> hadong-agyang-7 -> hadong-agyang-8 -> hadong-agyang-10 -> hadong-agyang-9
update public.heritage_spots set order_num=order_num+1000 where course_id='hadong-agyang' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='hadong-agyang-2', walk_minutes_from_prev=0 where id='hadong-agyang-1' and course_id='hadong-agyang';
update public.heritage_spots set order_num=2, next_id='hadong-agyang-3', walk_minutes_from_prev=15 where id='hadong-agyang-2' and course_id='hadong-agyang';
update public.heritage_spots set order_num=3, next_id='hadong-agyang-4', walk_minutes_from_prev=12 where id='hadong-agyang-3' and course_id='hadong-agyang';
update public.heritage_spots set order_num=4, next_id='hadong-agyang-5', walk_minutes_from_prev=25 where id='hadong-agyang-4' and course_id='hadong-agyang';
update public.heritage_spots set order_num=5, next_id='hadong-agyang-6', walk_minutes_from_prev=25 where id='hadong-agyang-5' and course_id='hadong-agyang';
update public.heritage_spots set order_num=6, next_id='hadong-agyang-7', walk_minutes_from_prev=5 where id='hadong-agyang-6' and course_id='hadong-agyang';
update public.heritage_spots set order_num=7, next_id='hadong-agyang-8', walk_minutes_from_prev=30 where id='hadong-agyang-7' and course_id='hadong-agyang';
update public.heritage_spots set order_num=8, next_id='hadong-agyang-10', walk_minutes_from_prev=10 where id='hadong-agyang-8' and course_id='hadong-agyang';
update public.heritage_spots set order_num=9, next_id='hadong-agyang-9', walk_minutes_from_prev=20 where id='hadong-agyang-10' and course_id='hadong-agyang';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=35 where id='hadong-agyang-9' and course_id='hadong-agyang';

-- goseong-danghangpo: goseong-danghangpo-1 -> goseong-danghangpo-3 -> goseong-danghangpo-4 -> goseong-danghangpo-2 -> goseong-danghangpo-5 -> goseong-danghangpo-6 -> goseong-danghangpo-7 -> goseong-danghangpo-8 -> goseong-danghangpo-9
update public.heritage_spots set order_num=order_num+1000 where course_id='goseong-danghangpo' and order_num between 1 and 9;
update public.heritage_spots set order_num=1, next_id='goseong-danghangpo-3', walk_minutes_from_prev=0 where id='goseong-danghangpo-1' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=2, next_id='goseong-danghangpo-4', walk_minutes_from_prev=6 where id='goseong-danghangpo-3' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=3, next_id='goseong-danghangpo-2', walk_minutes_from_prev=6 where id='goseong-danghangpo-4' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=4, next_id='goseong-danghangpo-5', walk_minutes_from_prev=10 where id='goseong-danghangpo-2' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=5, next_id='goseong-danghangpo-6', walk_minutes_from_prev=5 where id='goseong-danghangpo-5' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=6, next_id='goseong-danghangpo-7', walk_minutes_from_prev=10 where id='goseong-danghangpo-6' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=7, next_id='goseong-danghangpo-8', walk_minutes_from_prev=35 where id='goseong-danghangpo-7' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=8, next_id='goseong-danghangpo-9', walk_minutes_from_prev=5 where id='goseong-danghangpo-8' and course_id='goseong-danghangpo';
update public.heritage_spots set order_num=9, next_id=null, walk_minutes_from_prev=40 where id='goseong-danghangpo-9' and course_id='goseong-danghangpo';

-- busan-gwangalli: busan-gwangalli-1 -> busan-gwangalli-2 -> busan-gwangalli-3 -> busan-gwangalli-4 -> busan-gwangalli-7 -> busan-gwangalli-5 -> busan-gwangalli-8 -> busan-gwangalli-6 -> busan-gwangalli-9 -> busan-gwangalli-10
update public.heritage_spots set order_num=order_num+1000 where course_id='busan-gwangalli' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='busan-gwangalli-2', walk_minutes_from_prev=5 where id='busan-gwangalli-1' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=2, next_id='busan-gwangalli-3', walk_minutes_from_prev=12 where id='busan-gwangalli-2' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=3, next_id='busan-gwangalli-4', walk_minutes_from_prev=6 where id='busan-gwangalli-3' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=4, next_id='busan-gwangalli-7', walk_minutes_from_prev=8 where id='busan-gwangalli-4' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=5, next_id='busan-gwangalli-5', walk_minutes_from_prev=1 where id='busan-gwangalli-7' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=6, next_id='busan-gwangalli-8', walk_minutes_from_prev=4 where id='busan-gwangalli-5' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=7, next_id='busan-gwangalli-6', walk_minutes_from_prev=4 where id='busan-gwangalli-8' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=8, next_id='busan-gwangalli-9', walk_minutes_from_prev=4 where id='busan-gwangalli-6' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=9, next_id='busan-gwangalli-10', walk_minutes_from_prev=10 where id='busan-gwangalli-9' and course_id='busan-gwangalli';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=30 where id='busan-gwangalli-10' and course_id='busan-gwangalli';

-- busan-jagalchi: busan-jagalchi-1 -> busan-jagalchi-2 -> busan-jagalchi-4 -> busan-jagalchi-3 -> busan-jagalchi-5 -> busan-jagalchi-6 -> busan-jagalchi-7 -> busan-jagalchi-8 -> busan-jagalchi-9 -> busan-jagalchi-10
update public.heritage_spots set order_num=order_num+1000 where course_id='busan-jagalchi' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='busan-jagalchi-2', walk_minutes_from_prev=5 where id='busan-jagalchi-1' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=2, next_id='busan-jagalchi-4', walk_minutes_from_prev=7 where id='busan-jagalchi-2' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=3, next_id='busan-jagalchi-3', walk_minutes_from_prev=9 where id='busan-jagalchi-4' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=4, next_id='busan-jagalchi-5', walk_minutes_from_prev=4 where id='busan-jagalchi-3' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=5, next_id='busan-jagalchi-6', walk_minutes_from_prev=5 where id='busan-jagalchi-5' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=6, next_id='busan-jagalchi-7', walk_minutes_from_prev=5 where id='busan-jagalchi-6' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=7, next_id='busan-jagalchi-8', walk_minutes_from_prev=5 where id='busan-jagalchi-7' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=8, next_id='busan-jagalchi-9', walk_minutes_from_prev=10 where id='busan-jagalchi-8' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=9, next_id='busan-jagalchi-10', walk_minutes_from_prev=5 where id='busan-jagalchi-9' and course_id='busan-jagalchi';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=8 where id='busan-jagalchi-10' and course_id='busan-jagalchi';

-- paris-marais: paris-marais-1 -> paris-marais-2 -> paris-marais-4 -> paris-marais-3 -> paris-marais-5 -> paris-marais-6 -> paris-marais-7 -> paris-marais-8 -> paris-marais-9 -> paris-marais-10
update public.heritage_spots set order_num=order_num+1000 where course_id='paris-marais' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='paris-marais-2', walk_minutes_from_prev=0 where id='paris-marais-1' and course_id='paris-marais';
update public.heritage_spots set order_num=2, next_id='paris-marais-4', walk_minutes_from_prev=3 where id='paris-marais-2' and course_id='paris-marais';
update public.heritage_spots set order_num=3, next_id='paris-marais-3', walk_minutes_from_prev=3 where id='paris-marais-4' and course_id='paris-marais';
update public.heritage_spots set order_num=4, next_id='paris-marais-5', walk_minutes_from_prev=6 where id='paris-marais-3' and course_id='paris-marais';
update public.heritage_spots set order_num=5, next_id='paris-marais-6', walk_minutes_from_prev=5 where id='paris-marais-5' and course_id='paris-marais';
update public.heritage_spots set order_num=6, next_id='paris-marais-7', walk_minutes_from_prev=6 where id='paris-marais-6' and course_id='paris-marais';
update public.heritage_spots set order_num=7, next_id='paris-marais-8', walk_minutes_from_prev=9 where id='paris-marais-7' and course_id='paris-marais';
update public.heritage_spots set order_num=8, next_id='paris-marais-9', walk_minutes_from_prev=7 where id='paris-marais-8' and course_id='paris-marais';
update public.heritage_spots set order_num=9, next_id='paris-marais-10', walk_minutes_from_prev=7 where id='paris-marais-9' and course_id='paris-marais';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=7 where id='paris-marais-10' and course_id='paris-marais';

-- paris-opera-passages: paris-opera-passages-1 -> paris-opera-passages-2 -> paris-opera-passages-3 -> paris-opera-passages-5 -> paris-opera-passages-6 -> paris-opera-passages-4 -> paris-opera-passages-7 -> paris-opera-passages-8 -> paris-opera-passages-9 -> paris-opera-passages-10
update public.heritage_spots set order_num=order_num+1000 where course_id='paris-opera-passages' and order_num between 1 and 10;
update public.heritage_spots set order_num=1, next_id='paris-opera-passages-2', walk_minutes_from_prev=0 where id='paris-opera-passages-1' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=2, next_id='paris-opera-passages-3', walk_minutes_from_prev=12 where id='paris-opera-passages-2' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=3, next_id='paris-opera-passages-5', walk_minutes_from_prev=4 where id='paris-opera-passages-3' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=4, next_id='paris-opera-passages-6', walk_minutes_from_prev=4 where id='paris-opera-passages-5' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=5, next_id='paris-opera-passages-4', walk_minutes_from_prev=6 where id='paris-opera-passages-6' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=6, next_id='paris-opera-passages-7', walk_minutes_from_prev=2 where id='paris-opera-passages-4' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=7, next_id='paris-opera-passages-8', walk_minutes_from_prev=3 where id='paris-opera-passages-7' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=8, next_id='paris-opera-passages-9', walk_minutes_from_prev=6 where id='paris-opera-passages-8' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=9, next_id='paris-opera-passages-10', walk_minutes_from_prev=4 where id='paris-opera-passages-9' and course_id='paris-opera-passages';
update public.heritage_spots set order_num=10, next_id=null, walk_minutes_from_prev=6 where id='paris-opera-passages-10' and course_id='paris-opera-passages';

-- 검증 1: 출발지 붙이기 5코스 + 도갑사 trailhead=1번 좌표 (기대 matched=6)
select count(*) as matched from public.courses c join public.heritage_spots s on s.course_id=c.id and s.order_num=1 where c.id in ('gyeongnam-haein','gyeongnam-namhae','yeongcheon-imgoseowon','gyeongnam-gimhae','hamyang-gaepyeong','yeongam-dogapsa') and c.trailhead_lat=s.lat and c.trailhead_lng=s.lng;
-- 검증 2: 변경 코스 순서·연결 (기대 bad_next=0, order 1..n 연속, next_links=spots-1)
select s.course_id, count(*) as spots, count(s.next_id) as next_links, min(s.order_num) as min_order, max(s.order_num) as max_order, count(distinct s.order_num) as distinct_orders, count(*) filter (where s.next_id is not null and s.next_id not in (select id from public.heritage_spots where course_id=s.course_id)) as bad_next from public.heritage_spots s where s.course_id in ('gyeongnam-haein','gyeongnam-namhae','yeongcheon-imgoseowon','gyeongnam-gimhae','hamyang-gaepyeong','gyeongnam-tongyeong','yeongam-dogapsa','goseong-songhakdong','paris-louvre-works','andong-wolyeonggyo','hadong-agyang','goseong-danghangpo','busan-gwangalli','busan-jagalchi','paris-marais','paris-opera-passages') group by s.course_id order by s.course_id;
-- 검증 3: 변경 코스 최종 순서·좌표
select course_id, order_num, id, name, lat, lng, next_id, walk_minutes_from_prev from public.heritage_spots where course_id in ('gyeongnam-haein','gyeongnam-namhae','yeongcheon-imgoseowon','gyeongnam-gimhae','hamyang-gaepyeong','gyeongnam-tongyeong','yeongam-dogapsa','goseong-songhakdong','paris-louvre-works','andong-wolyeonggyo','hadong-agyang','goseong-danghangpo','busan-gwangalli','busan-jagalchi','paris-marais','paris-opera-passages') order by course_id, order_num;
