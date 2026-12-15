alter table public.heritage_spots add column if not exists search_image_url text;
alter table public.heritage_spots add column if not exists search_original_image_url text;
update public.heritage_spots set search_image_url = image_url where search_image_url is null;
update public.heritage_spots set pocket_image_url = image_url where pocket_image_url is null;
