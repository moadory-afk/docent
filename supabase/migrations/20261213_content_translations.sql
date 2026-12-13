-- 코스·스팟 표시 문구 번역 저장 (en/ja/zh/fr)
-- Supabase Dashboard -> SQL Editor 에 붙여넣어 한 번 실행하세요.
-- 구조: { "en": { "title": "...", ... }, "ja": { ... }, "zh": { ... }, "fr": { ... } }
-- 인트로 번역은 courses.intro_json.translations, 경로 포인트 번역은
-- intro_json.routePoints[].translations 에 함께 저장되므로 별도 컬럼이 없습니다.
alter table public.courses
  add column if not exists translations_json jsonb not null default '{}'::jsonb;

alter table public.heritage_spots
  add column if not exists translations_json jsonb not null default '{}'::jsonb;
alter table public.courses
  add column if not exists address text not null default '';

alter table public.heritage_spots
  add column if not exists address text not null default '';
