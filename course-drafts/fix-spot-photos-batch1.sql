-- 스팟 사진 교체 배치1 (2026-12-17) 검증 채택 23건. 출처는 보고서 사진교체-배치1-2026-12-17.md
update public.heritage_spots set image_url='https://www.ajinternet.co.kr/assets/photos/haeundae-dongbaekseom-busan/gwangandaegyo-bridge.jpg' where id='busan-gwangalli-3';
update public.heritage_spots set image_url='https://hanok.ugyo.net/media/hanok/siteMenu/49_9.jpg' where id='andong-hahoe-3';
update public.heritage_spots set image_url='https://t1.daumcdn.net/cfile/tistory/99BC95335A2664EB22' where id='gangjin-dasan-2';
update public.heritage_spots set image_url='https://storage.doopedia.co.kr/upload/_upload/image2/1010/30/101013015965032/101013015965032_thumb_400.jpg' where id='busan-dongnae-1';
update public.heritage_spots set image_url='https://www.telltrip.com/wp-content/uploads/2025/08/goseong-haesigae-coastal-trail-namparang-gil-2.webp' where id='goseong-songhakdong-8';
update public.heritage_spots set image_url='https://img.tmhub.co.kr/carprism/jjs01_wk_bukjangdae.webp' where id='gyeongnam-jinju-6';
update public.heritage_spots set image_url='https://travelmapjourney.com/wp-content/uploads/2026/05/taean-kkotji-beach-sunset-halmihalabirock-2026.jpg' where id='taean-kkotji-8';
update public.heritage_spots set image_url='https://cdn.ccdailynews.com/news/photo/202405/2271735_714012_1227.jpg' where id='jecheon-uirimji-5';
update public.heritage_spots set image_url='https://www.telltrip.com/wp-content/uploads/2025/08/jecheon-uirimji-solbat-park-3.webp' where id='jecheon-uirimji-6';
update public.heritage_spots set image_url='https://www.ardentnews.co.kr/news/photo/202512/9376_43005_556.jpg' where id='jecheon-uirimji-7';
update public.heritage_spots set image_url='https://img.hankyung.com/photo/202305/AKR20230517073500064_01_i_P4.jpg' where id='jecheon-uirimji-8';
update public.heritage_spots set image_url='https://www.gnfilm.or.kr/data/location/photo/Gimhae-RoyalTombof-King-Suro-01.jpg' where id='gyeongnam-gimhae-1';
update public.heritage_spots set image_url='https://jokboworld.com/heritage/img/gimhae-suro-wangbireung-500.jpg' where id='gyeongnam-gimhae-2';
update public.heritage_spots set image_url='https://ojsfile.ohmynews.com/STD_IMG_FILE/2025/0924/IE003526931_STD.jpg' where id='miryang-pyeochungsa-3';
update public.heritage_spots set image_url='https://ojsfile.ohmynews.com/STD_IMG_FILE/2025/0830/IE003516194_STD.jpg' where id='miryang-pyeochungsa-5';
update public.heritage_spots set image_url='https://storage.doopedia.co.kr/upload/_upload/image/1205/05/120505017724951/120505017724951_thumb_400.jpg' where id='miryang-pyeochungsa-8';
update public.heritage_spots set image_url='https://dh.aks.ac.kr/~heritage/wiki/images/8/8a/%ED%91%9C%EC%B6%A9%EC%84%9C%EC%9B%90.jpg' where id='miryang-pyeochungsa-2';
update public.heritage_spots set image_url='https://dh.aks.ac.kr/~heritage/wiki/images/b/b8/%EB%B0%88%EC%96%91%ED%91%9C%EC%B6%A9%EC%82%AC%EB%A7%8C%EC%9D%BC%EB%A3%A8.jpg' where id='miryang-pyeochungsa-10';
update public.heritage_spots set image_url='https://www.elle.co.kr/resources_old/online/org_online_image/el/e625b1a3-9035-4afb-86dc-7c0a4b8fc667.jpg' where id='hamyang-gaepyeong-2';
update public.heritage_spots set image_url='https://cdn.welfarehello.com/naver-blog/production/jdream153/2025-03/223807137738/jdream153_223807137738_0.jpg' where id='geochang-eupnae-8';
update public.heritage_spots set image_url='https://img.seoul.co.kr//img/upload/2015/02/27/SSI_20150227185507.jpg' where id='seocheon-janghang-2';
update public.heritage_spots set image_url='https://hangaram75.com/wp-content/uploads/dp/bd/imgs/h/sm_h14721909892995_%EC%82%AC%EC%A7%84_502.jpg' where id='pyeongchang-seonjaegil-8';
update public.heritage_spots set image_url='https://img.thetravelnews.co.kr/2026/07/jecheon-uirimji-jerim-pine-forest-path-1.png' where id='jecheon-uirimji-2';
-- 검증
select id, name, image_url from public.heritage_spots where id in ('busan-gwangalli-3','andong-hahoe-3','gangjin-dasan-2','busan-dongnae-1','goseong-songhakdong-8','gyeongnam-jinju-6','taean-kkotji-8','jecheon-uirimji-5','jecheon-uirimji-6','jecheon-uirimji-7','jecheon-uirimji-8','gyeongnam-gimhae-1','gyeongnam-gimhae-2','miryang-pyeochungsa-3','miryang-pyeochungsa-5','miryang-pyeochungsa-8','miryang-pyeochungsa-2','miryang-pyeochungsa-10','hamyang-gaepyeong-2','geochang-eupnae-8','seocheon-janghang-2','pyeongchang-seonjaegil-8','jecheon-uirimji-2') order by id;
