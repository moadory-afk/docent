-- 나길동 광안리·민락(busan-gwangalli) 스팟 순서 재배열 (2026-12-17)
-- 근거: 좌표-교정-필수50-2026-12-17.md 8절
-- 민락회타운 좌표 교정(약 700m 서쪽)으로 현행 순서 6 민락수변공원 -> 7 민락회타운이
-- 서쪽으로 되돌아가므로, 회타운을 광안해변공원 다음(5번)으로 이동한다.
-- 기존: 1 남천동 벚꽃길 -> 2 광안리해수욕장 -> 3 광안대교 전망 -> 4 광안해변공원
--       -> 5 밀락더마켓 -> 6 민락수변공원 -> 7 민락회타운 -> 8 민락항
--       -> 9 수영강·민락교 -> 10 수영사적공원   (구간 직선거리 합 약 6,422m)
-- 신규: 1 남천동 벚꽃길 -> 2 광안리해수욕장 -> 3 광안대교 전망 -> 4 광안해변공원
--       -> 5 민락회타운 -> 6 밀락더마켓 -> 7 민락수변공원 -> 8 민락항
--       -> 9 수영강·민락교 -> 10 수영사적공원   (구간 직선거리 합 약 5,256m, 약 1,166m 단축)
--
-- 스키마 확인(2026-12-17): 순서 컬럼은 heritage_spots.order_num(integer).
-- (course_id, order_num) 인덱스는 유니크가 아니지만, 단일 UPDATE 문으로 한 번에
-- 바꿔 중간 상태 충돌이 없고 재실행해도 같은 결과다(멱등).
-- next_id는 현재 이 코스 전 스팟이 null이라 앱이 order_num 순으로 정렬한다.
-- 다른 코스 관례(606/900 스팟이 next_id 보유)와 앱의 orderSpotsByRoute가
-- next_id 체인을 우선하므로, 새 순서에 맞는 체인도 함께 채운다.
-- walk_minutes_from_prev는 순서가 바뀐 구간만 직선거리 기준(약 80m/분)으로 갱신한다.
-- spot_memos는 spot_id 기준이라 순서 변경의 영향을 받지 않는다(아래 검증 SELECT 참조).

-- 실행 전 확인
select id, order_num, name, lat, lng, next_id, walk_minutes_from_prev
from public.heritage_spots
where course_id = 'busan-gwangalli'
order by order_num;

select spot_id, count(*) as memo_count
from public.spot_memos
where course_id = 'busan-gwangalli'
group by spot_id
order by spot_id;

-- 순서 재배열 (단일 문장, 멱등)
update public.heritage_spots
set
  order_num = case id
    when 'busan-gwangalli-1'  then 1
    when 'busan-gwangalli-2'  then 2
    when 'busan-gwangalli-3'  then 3
    when 'busan-gwangalli-4'  then 4
    when 'busan-gwangalli-7'  then 5
    when 'busan-gwangalli-5'  then 6
    when 'busan-gwangalli-6'  then 7
    when 'busan-gwangalli-8'  then 8
    when 'busan-gwangalli-9'  then 9
    when 'busan-gwangalli-10' then 10
  end,
  next_id = case id
    when 'busan-gwangalli-1'  then 'busan-gwangalli-2'
    when 'busan-gwangalli-2'  then 'busan-gwangalli-3'
    when 'busan-gwangalli-3'  then 'busan-gwangalli-4'
    when 'busan-gwangalli-4'  then 'busan-gwangalli-7'
    when 'busan-gwangalli-7'  then 'busan-gwangalli-5'
    when 'busan-gwangalli-5'  then 'busan-gwangalli-6'
    when 'busan-gwangalli-6'  then 'busan-gwangalli-8'
    when 'busan-gwangalli-8'  then 'busan-gwangalli-9'
    when 'busan-gwangalli-9'  then 'busan-gwangalli-10'
    when 'busan-gwangalli-10' then null
  end,
  walk_minutes_from_prev = case id
    when 'busan-gwangalli-7' then 1  -- 광안해변공원 -> 민락회타운 약 41m
    when 'busan-gwangalli-5' then 4  -- 민락회타운 -> 밀락더마켓 약 328m
    when 'busan-gwangalli-6' then 7  -- 밀락더마켓 -> 민락수변공원 약 546m
    when 'busan-gwangalli-8' then 3  -- 민락수변공원 -> 민락항 약 258m
    else walk_minutes_from_prev
  end
where course_id = 'busan-gwangalli'
  and id in (
    'busan-gwangalli-1','busan-gwangalli-2','busan-gwangalli-3','busan-gwangalli-4',
    'busan-gwangalli-5','busan-gwangalli-6','busan-gwangalli-7','busan-gwangalli-8',
    'busan-gwangalli-9','busan-gwangalli-10'
  );

-- 실행 후 검증 (order_num 1~10이 신규 순서와 일치해야 함)
select id, order_num, name, lat, lng, next_id, walk_minutes_from_prev
from public.heritage_spots
where course_id = 'busan-gwangalli'
order by order_num;

-- 메모가 스팟 ID 기준으로 그대로인지 재확인 (실행 전과 같은 건수여야 함)
select spot_id, count(*) as memo_count
from public.spot_memos
where course_id = 'busan-gwangalli'
group by spot_id
order by spot_id;
