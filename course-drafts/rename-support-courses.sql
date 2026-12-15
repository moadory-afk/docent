update public.courses set title = v.title from (values
 ('hwacheon-sancheoneo','(화천) 산천어'),
 ('hwacheon-peace-dam','(화천) 평화의댐'),
 ('geochang-suseungdae','(거창) 수승대'),
 ('geochang-eupnae','(거창) 읍내'),
 ('geochang-changpowon','(거창) 창포원'),
 ('gangjin-eup','(강진) 영랑·사의재'),
 ('gangjin-dasan','(강진) 다산초당'),
 ('gangjin-cheongja','(강진) 청자촌'),
 ('miryang-yeongnamru','(밀양) 영남루'),
 ('miryang-pyeochungsa','(밀양) 표충사'),
 ('miryang-eoreumgol','(밀양) 얼음골')
) as v(id, title) where public.courses.id = v.id;
select id, title from public.courses where id like 'hwacheon-%' or id like 'geochang-%' or id like 'gangjin-%' or id like 'miryang-%' order by id;
