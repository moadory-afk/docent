-- 감천문화마을 스팟 재정의 (2026-12-17, 사용자 승인)
-- 8 마을 전경 전망 -> 별마루 전망대 / 9 마을 야경 전망 -> 전망 포인트 / 10 바다 전망 카페 계단 -> 커피잇집
-- 좌표는 지도대조 배치2 교정값(이미 적용됨, 멱등 재포함). 3 골목 미로·7 벽화 골목 거리는 중심점 출처가 없어 제외.
-- 주의: 본문 첫 문장 이름이 바뀌므로 해당 스팟 TTS 음성은 재생성 필요(한국어 4페르소나 x3 + 외국어 이야기 등).

-- 8 별마루 전망대
update public.heritage_spots set
  name='별마루 전망대',
  summary='감내 별마루체육센터 옥상에서 색색의 지붕이 겹겹이 쌓인 마을 전경을 보는 전망대',
  image_caption='별마루 전망대',
  aliases=array['마을 전경 전망'],
  lat=35.0988291, lng=129.0085476, trigger_radius_meters=100,
  scripts_json = replace(replace(scripts_json::text, '마을 전경 전망', '별마루 전망대'), '마을 전경 앞에', '별마루 전망대 앞에')::jsonb,
  translations_json = translations_json
    || jsonb_build_object('en', coalesce(translations_json->'en','{}'::jsonb) || '{"name":"Byeolmaru Observatory","imageCaption":"Byeolmaru Observatory","summary":"Rooftop observatory of the Gamnae Byeolmaru Sports Center overlooking the layered colorful rooftops"}'::jsonb)
    || jsonb_build_object('ja', coalesce(translations_json->'ja','{}'::jsonb) || '{"name":"ピョルマル展望台","imageCaption":"ピョルマル展望台","summary":"甘内ピョルマル体育センター屋上から色とりどりの屋根が重なる村の全景を見る展望台"}'::jsonb)
    || jsonb_build_object('zh', coalesce(translations_json->'zh','{}'::jsonb) || '{"name":"别马鲁观景台","imageCaption":"别马鲁观景台","summary":"位于甘内别马鲁体育中心屋顶，可俯瞰层层叠叠的彩色屋顶村庄全景"}'::jsonb)
    || jsonb_build_object('fr', coalesce(translations_json->'fr','{}'::jsonb) || '{"name":"Observatoire Byeolmaru","imageCaption":"Observatoire Byeolmaru","summary":"Observatoire sur le toit du centre sportif Gamnae Byeolmaru, vue sur les toits colorés en terrasses"}'::jsonb)
where id='busan-gamcheon-8';

-- 9 전망 포인트
update public.heritage_spots set
  name='전망 포인트',
  summary='해 질 무렵 불빛이 켜지는 마을 풍경을 보는 전망 지점',
  image_caption='전망 포인트',
  aliases=array['마을 야경 전망'],
  lat=35.097312, lng=129.010041, trigger_radius_meters=100,
  scripts_json = replace(scripts_json::text, '마을 야경 전망', '전망 포인트')::jsonb,
  translations_json = translations_json
    || jsonb_build_object('en', coalesce(translations_json->'en','{}'::jsonb) || '{"name":"Gamcheon Culture Village Viewpoint","imageCaption":"Gamcheon Culture Village Viewpoint","summary":"Viewpoint for the village lights coming on at dusk"}'::jsonb)
    || jsonb_build_object('ja', coalesce(translations_json->'ja','{}'::jsonb) || '{"name":"甘川文化村展望ポイント","imageCaption":"甘川文化村展望ポイント","summary":"夕暮れに灯りがともる村の風景を見る展望地点"}'::jsonb)
    || jsonb_build_object('zh', coalesce(translations_json->'zh','{}'::jsonb) || '{"name":"甘川文化村观景点","imageCaption":"甘川文化村观景点","summary":"观赏黄昏时分村庄灯火亮起的观景点"}'::jsonb)
    || jsonb_build_object('fr', coalesce(translations_json->'fr','{}'::jsonb) || '{"name":"Point de vue du village culturel de Gamcheon","imageCaption":"Point de vue du village culturel de Gamcheon","summary":"Point de vue sur les lumières du village au crépuscule"}'::jsonb)
where id='busan-gamcheon-9';

-- 10 커피잇집
update public.heritage_spots set
  name='커피잇집',
  summary='옥천로 115, 감천항 바다를 바라보며 쉬어 가는 카페',
  address='부산 사하구 옥천로 115',
  image_caption='커피잇집',
  aliases=array['바다 전망 카페 계단'],
  lat=35.09653, lng=129.01003, trigger_radius_meters=80,
  scripts_json = replace(scripts_json::text, '바다 전망 카페 계단', '커피잇집')::jsonb,
  translations_json = translations_json
    || jsonb_build_object('en', coalesce(translations_json->'en','{}'::jsonb) || '{"name":"Coffee Itjip","imageCaption":"Coffee Itjip","summary":"Cafe at 115 Okcheon-ro overlooking Gamcheon Port"}'::jsonb)
    || jsonb_build_object('ja', coalesce(translations_json->'ja','{}'::jsonb) || '{"name":"コーヒーイッチプ","imageCaption":"コーヒーイッチプ","summary":"玉川路115、甘川港の海を眺めながら休めるカフェ"}'::jsonb)
    || jsonb_build_object('zh', coalesce(translations_json->'zh','{}'::jsonb) || '{"name":"咖啡Itjip","imageCaption":"咖啡Itjip","summary":"位于玉川路115号，可眺望甘川港海景的咖啡馆"}'::jsonb)
    || jsonb_build_object('fr', coalesce(translations_json->'fr','{}'::jsonb) || '{"name":"Coffee Itjip","imageCaption":"Coffee Itjip","summary":"Café au 115 Okcheon-ro avec vue sur le port de Gamcheon"}'::jsonb)
where id='busan-gamcheon-10';

-- 검증
select id, order_num, name, lat, lng, trigger_radius_meters,
  translations_json->'en'->>'name' as en_name,
  translations_json->'ja'->>'name' as ja_name,
  translations_json->'zh'->>'name' as zh_name,
  translations_json->'fr'->>'name' as fr_name,
  (scripts_json::text like '%마을 전경 전망%' or scripts_json::text like '%마을 야경 전망%' or scripts_json::text like '%바다 전망 카페 계단%') as old_name_in_scripts
from public.heritage_spots
where id in ('busan-gamcheon-8','busan-gamcheon-9','busan-gamcheon-10')
order by order_num;

-- 외국어 본문 속 옛 이름 치환 (위 검증 SELECT와 별개로 실행 순서 무관, 멱등)
update public.heritage_spots set translations_json =
  replace(replace(replace(replace(translations_json::text,
    'Village Panorama View','Byeolmaru Observatory'),
    '村の全景展望','ピョルマル展望台'),
    '村庄全景远眺','别马鲁观景台'),
    'Vue panoramique du village','Observatoire Byeolmaru')::jsonb
where id='busan-gamcheon-8';
update public.heritage_spots set translations_json =
  replace(replace(replace(replace(translations_json::text,
    'Village Night View','Gamcheon Culture Village Viewpoint'),
    '村の夜景展望','甘川文化村展望ポイント'),
    '村庄夜景远眺','甘川文化村观景点'),
    'Vue nocturne du village','Point de vue du village culturel de Gamcheon')::jsonb
where id='busan-gamcheon-9';
update public.heritage_spots set translations_json =
  replace(replace(replace(replace(translations_json::text,
    'Sea View Cafe Stairs','Coffee Itjip'),
    '海が見えるカフェの階段','コーヒーイッチプ'),
    '海景咖啡厅阶梯','咖啡Itjip'),
    'Escalier du café avec vue sur la mer','Coffee Itjip')::jsonb
where id='busan-gamcheon-10';
