update public.heritage_spots set image_url = case order_num
when 1 then 'https://www.korea.kr/goNewsRes/attaches/innods/images/000284/Type1_%EA%B0%90%EC%B2%9C%EB%AC%B8%ED%99%94%EB%A7%88%EC%9D%84_(2022)_%EB%B6%80%EC%82%B0%EA%B4%80%EA%B4%91%EA%B3%B5%EC%82%AC_Vh7wNK_720.jpg'
when 2 then 'https://enterenter.co.kr/news/data/2024/08/02/AKR20240802042400055_01_i_P4.jpg'
when 3 then 'https://img.thetravelnews.co.kr/2026/11/busan-citizens-park-aerial.webp'
when 4 then 'https://ldb-phinf.pstatic.net/20240814_282/17236133530846RyPI_JPEG/20240814_135730.jpg'
when 5 then 'https://flexible.img.hani.co.kr/flexible/normal/829/339/imgdb/resize/2017/0421/00502220_20170421.webp'
when 6 then 'https://mblogthumb-phinf.pstatic.net/MjAyMzA3MTlfMTkz/MDAxNjg5NzM0MzIzNTI1.CiIZEPVRrwk_sQwUaLTOqoS3ZG_FgOC9uAE0cBiFXisg.wWRWxLDETyIUNZAz7xPrqgw0wAgvQyeEZ4cPaH3s_8kg.JPEG.pinkpudding/IMG_6061.JPG?type=w800'
when 7 then 'https://www.issuemaker.kr/news/photo/201911/28907_20905_3633.jpg'
when 8 then 'https://image.news1.kr/system/photos/2026/3/19/7806438/high.jpg'
when 9 then 'https://www.visitbusan.net/uploadImgs/files/cntnts/20220923140147522_wufrotr'
when 10 then 'https://tong.visitkorea.or.kr/cms/resource/16/3109116_image2_1.jpg'
end where course_id = 'bts-busan';
update public.courses set cover_image_url = 'https://www.korea.kr/goNewsRes/attaches/innods/images/000284/Type1_%EA%B0%90%EC%B2%9C%EB%AC%B8%ED%99%94%EB%A7%88%EC%9D%84_(2022)_%EB%B6%80%EC%82%B0%EA%B4%80%EA%B4%91%EA%B3%B5%EC%82%AC_Vh7wNK_720.jpg' where id = 'bts-busan';
select order_num, name, image_url from public.heritage_spots where course_id = 'bts-busan' order by order_num;
