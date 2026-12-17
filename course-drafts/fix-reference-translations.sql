-- 나길동 참고도서 번역 128개 정비 (2026-12-17 준비, DB 미실행)
-- 대상: 한국어 reference_book이 있고 translations_json.<lang>.referenceBook이 비어 있는
--       32코스 × 영·일·중·프 = 128칸.
-- 표기: 번역 제목 뒤에 한국어 원제를 병기하고 저자·출판사·연도를 함께 적었다.
-- 제외: hwacheon-sancheoneo는 한국어 reference_book 자체가 비어 있어 번역 대상이 아니다.
--       원문이 비어 있으면 현황판 판정에서도 참고도서 번역 누락으로 세지 않는다.
-- 멱등: 같은 값을 절대값으로 다시 넣으며, 언어 객체의 다른 번역 필드는 보존한다.
--       한국어 원문이 준비 당시 값과 다르면 해당 행은 건드리지 않는다.
-- 완료 후 기대값: 대상 32코스의 참고도서 번역 누락 0칸,
--                 한국어 원문이 있는 전체 코스의 참고도서 번역 누락 0칸,
--                 참고도서 때문에 생기는 코스정보 △ 0칸(현황판 △ 0 기대).

begin;

with target(id, reference_book, en, ja, zh, fr) as (
  values
    ('bangkok-pinehurst-ayutthaya', '『리얼 방콕』 배나영 (한빛라이프)', '“Real Bangkok” (『리얼 방콕』) by Bae Na-yeong (Hanbit Life)', '『リアル・バンコク』（原題『리얼 방콕』）ペ・ナヨン著（ハンビットライフ）', '《真实曼谷》（原题『리얼 방콕』），Bae Na-yeong 著（Hanbit Life）', '« Bangkok authentique » (『리얼 방콕』), Bae Na-yeong (Hanbit Life)'),
    ('bangkok-rattanakosin', '『프렌즈 방콕』 안진헌 (중앙books)', '“Friends Bangkok” (『프렌즈 방콕』) by An Jin-heon (Jungang Books)', '『フレンズ・バンコク』（原題『프렌즈 방콕』）アン・ジンホン著（中央books）', '《Friends 曼谷》（原题『프렌즈 방콕』），An Jin-heon 著（Jungang Books）', '« Friends Bangkok » (『프렌즈 방콕』), An Jin-heon (Jungang Books)'),
    ('bangkok-thonburi-canal', '『방콕 이야기』 전대완 (실천문학사, 2002)', '“The Story of Bangkok” (『방콕 이야기』) by Jeon Dae-wan (Silcheon Munhaksa, 2002)', '『バンコク物語』（原題『방콕 이야기』）チョン・デワン著（実践文学社、2002）', '《曼谷故事》（原题『방콕 이야기』），Jeon Dae-wan 著（实践文学社，2002）', '« Histoires de Bangkok » (『방콕 이야기』), Jeon Dae-wan (Silcheon Munhaksa, 2002)'),
    ('bangkok-yaowarat-talatnoi', '『무작정 따라하기 방콕』 이진경·김경현 (길벗)', '“Just Follow Along: Bangkok” (『무작정 따라하기 방콕』) by Lee Jin-gyeong and Kim Gyeong-hyeon (Gilbut)', '『とにかくついて行く バンコク』（原題『무작정 따라하기 방콕』）イ・ジンギョン、キム・ギョンヒョン著（キルボット）', '《跟着走就对了：曼谷》（原题『무작정 따라하기 방콕』），Lee Jin-gyeong、Kim Gyeong-hyeon 著（Gilbut）', '« Bangkok, suivez le guide » (『무작정 따라하기 방콕』), Lee Jin-gyeong et Kim Gyeong-hyeon (Gilbut)'),
    ('bts-busan', '『BTS: THE REVIEW』 김영대 (알에이치코리아, 2019)', '“BTS: THE REVIEW” (『BTS: THE REVIEW』) by Kim Yeong-dae (RH Korea, 2019)', '『BTS: THE REVIEW』（原題『BTS: THE REVIEW』）キム・ヨンデ著（RHコリア、2019）', '《BTS: THE REVIEW》（原题『BTS: THE REVIEW』），Kim Yeong-dae 著（RH Korea，2019）', '« BTS: THE REVIEW » (『BTS: THE REVIEW』), Kim Yeong-dae (RH Korea, 2019)'),
    ('busan-beomeosa', '『범어사의 불교미술』 박은경·정은우 외 (선인, 2011)', '“The Buddhist Art of Beomeosa Temple” (『범어사의 불교미술』) by Park Eun-gyeong, Jeong Eun-u, et al. (Seonin, 2011)', '『梵魚寺の仏教美術』（原題『범어사의 불교미술』）パク・ウンギョン、チョン・ウヌほか著（ソニン、2011）', '《梵鱼寺的佛教美术》（原题『범어사의 불교미술』），Park Eun-gyeong、Jeong Eun-u 等著（Seonin，2011）', '« L’art bouddhique du temple Beomeosa » (『범어사의 불교미술』), Park Eun-gyeong, Jeong Eun-u et al. (Seonin, 2011)'),
    ('busan-dongnae', '『시민을 위한 부산의 역사』 부산경남역사연구소 (늘함께, 1999)', '“A History of Busan for Its Citizens” (『시민을 위한 부산의 역사』) by the Busan–Gyeongnam Institute of History (Neulhamkke, 1999)', '『市民のための釜山の歴史』（原題『시민을 위한 부산의 역사』）釜山慶南歴史研究所著（ヌルハムケ、1999）', '《为市民而写的釜山历史》（原题『시민을 위한 부산의 역사』），釜山庆南历史研究所著（Neulhamkke，1999）', '« Une histoire de Busan pour ses habitants » (『시민을 위한 부산의 역사』), Institut d’histoire de Busan-Gyeongnam (Neulhamkke, 1999)'),
    ('busan-gamcheon', '『감천문화마을 산책』 임회숙 (해피북미디어, 2016)', '“A Walk through Gamcheon Culture Village” (『감천문화마을 산책』) by Im Hoe-suk (Happy Book Media, 2016)', '『甘川文化村散策』（原題『감천문화마을 산책』）イム・フェスク著（ハッピーブックメディア、2016）', '《漫步甘川文化村》（原题『감천문화마을 산책』），Im Hoe-suk 著（Happy Book Media，2016）', '« Promenade dans le village culturel de Gamcheon » (『감천문화마을 산책』), Im Hoe-suk (Happy Book Media, 2016)'),
    ('busan-gwangalli', '『부산: 여행자를 위한 도시 인문학』 유승훈 (도서출판 가지, 2017)', '“Busan: Urban Humanities for Travelers” (『부산: 여행자를 위한 도시 인문학』) by Yu Seung-hun (Gaji Publishing, 2017)', '『釜山：旅行者のための都市人文学』（原題『부산: 여행자를 위한 도시 인문학』）ユ・スンフン著（カジ出版、2017）', '《釜山：写给旅行者的城市人文学》（原题『부산: 여행자를 위한 도시 인문학』），Yu Seung-hun 著（Gaji 出版社，2017）', '« Busan : humanités urbaines pour les voyageurs » (『부산: 여행자를 위한 도시 인문학』), Yu Seung-hun (Gaji, 2017)'),
    ('busan-jagalchi', '『부산은 넓다』 유승훈 (글항아리)', '“Busan Is Vast” (『부산은 넓다』) by Yu Seung-hun (Geulhangari)', '『釜山は広い』（原題『부산은 넓다』）ユ・スンフン著（クルハンアリ）', '《釜山很辽阔》（原题『부산은 넓다』），Yu Seung-hun 著（Geulhangari）', '« Busan est vaste » (『부산은 넓다』), Yu Seung-hun (Geulhangari)'),
    ('busan-yeongdo', '『영도: 타향에서 고향으로』 하은지 (영도디스커버리총서 1)', '“Yeongdo: From an Unfamiliar Place to Home” (『영도: 타향에서 고향으로』) by Ha Eun-ji (Yeongdo Discovery Series 1)', '『影島：異郷から故郷へ』（原題『영도: 타향에서 고향으로』）ハ・ウンジ著（影島ディスカバリー叢書1）', '《影岛：从异乡到故乡》（原题『영도: 타향에서 고향으로』），Ha Eun-ji 著（影岛发现丛书1）', '« Yeongdo : d’une terre étrangère au pays natal » (『영도: 타향에서 고향으로』), Ha Eun-ji (collection Yeongdo Discovery, vol. 1)'),
    ('gangjin-cheongja', '『깨달음의 빛, 청자』 정찬주 (불광출판사, 2024, 소설)', '“Celadon, Light of Enlightenment” (『깨달음의 빛, 청자』), a novel by Jeong Chan-ju (Bulkwang Publishing, 2024)', '『悟りの光、青磁』（原題『깨달음의 빛, 청자』）チョン・チャンジュ著（仏光出版社、2024、小説）', '《觉悟之光，青瓷》（原题『깨달음의 빛, 청자』），Jeong Chan-ju 著（佛光出版社，2024，小说）', '« Le céladon, lumière de l’éveil » (『깨달음의 빛, 청자』), roman de Jeong Chan-ju (Bulkwang, 2024)'),
    ('gangjin-dasan', '『유배지에서 보낸 편지』 정약용 (창비)', '“Letters Written in Exile” (『유배지에서 보낸 편지』) by Jeong Yak-yong (Changbi)', '『流配地から送った手紙』（原題『유배지에서 보낸 편지』）丁若鏞著（チャンビ）', '《流放地寄出的书信》（原题『유배지에서 보낸 편지』），丁若镛著（Changbi）', '« Lettres écrites en exil » (『유배지에서 보낸 편지』), Jeong Yak-yong (Changbi)'),
    ('gangjin-eup', '『영랑시집』 김영랑 (시문학사, 1935)', '“Poems of Yeongrang” (『영랑시집』) by Kim Yeong-rang (Simunhaksa, 1935)', '『永郎詩集』（原題『영랑시집』）金永郎著（詩文学社、1935）', '《永郎诗集》（原题『영랑시집』），金永郎著（诗文学社，1935）', '« Recueil de poèmes de Yeongrang » (『영랑시집』), Kim Yeong-rang (Simunhaksa, 1935)'),
    ('geochang-changpowon', '『거창이 좋아』 신진호', '“I Love Geochang” (『거창이 좋아』) by Shin Jin-ho', '『居昌が好き』（原題『거창이 좋아』）シン・ジンホ著', '《我喜欢居昌》（原题『거창이 좋아』），Shin Jin-ho 著', '« J’aime Geochang » (『거창이 좋아』), Shin Jin-ho'),
    ('geochang-eupnae', '『거창이 좋아』 신진호', '“I Love Geochang” (『거창이 좋아』) by Shin Jin-ho', '『居昌が好き』（原題『거창이 좋아』）シン・ジンホ著', '《我喜欢居昌》（原题『거창이 좋아』），Shin Jin-ho 著', '« J’aime Geochang » (『거창이 좋아』), Shin Jin-ho'),
    ('geochang-suseungdae', '『나의 문화유산답사기 6: 인생도처유상수』 유홍준 (창비, 2011)', '“My Cultural Heritage Travelogue 6: Beautiful Scenery Wherever Life Leads” (『나의 문화유산답사기 6: 인생도처유상수』) by Yu Hong-jun (Changbi, 2011)', '『私の文化遺産踏査記6：人生のいたるところに美しい景色あり』（原題『나의 문화유산답사기 6: 인생도처유상수』）ユ・ホンジュン著（チャンビ、2011）', '《我的文化遗产踏查记6：人生处处有美景》（原题『나의 문화유산답사기 6: 인생도처유상수』），Yu Hong-jun 著（Changbi，2011）', '« Mon carnet de voyage du patrimoine culturel 6 : de beaux paysages partout dans la vie » (『나의 문화유산답사기 6: 인생도처유상수』), Yu Hong-jun (Changbi, 2011)'),
    ('gyeongbokgung-banquet-garden', '『나의 문화유산답사기 6: 인생도처유상수』 유홍준 (창비, 2011)', '“My Cultural Heritage Travelogue 6: Beautiful Scenery Wherever Life Leads” (『나의 문화유산답사기 6: 인생도처유상수』) by Yu Hong-jun (Changbi, 2011)', '『私の文化遺産踏査記6：人生のいたるところに美しい景色あり』（原題『나의 문화유산답사기 6: 인생도처유상수』）ユ・ホンジュン著（チャンビ、2011）', '《我的文化遗产踏查记6：人生处处有美景》（原题『나의 문화유산답사기 6: 인생도처유상수』），Yu Hong-jun 著（Changbi，2011）', '« Mon carnet de voyage du patrimoine culturel 6 : de beaux paysages partout dans la vie » (『나의 문화유산답사기 6: 인생도처유상수』), Yu Hong-jun (Changbi, 2011)'),
    ('gyeongbokgung-royal-life', '『나의 문화유산답사기 6: 인생도처유상수』 유홍준 (창비, 2011)', '“My Cultural Heritage Travelogue 6: Beautiful Scenery Wherever Life Leads” (『나의 문화유산답사기 6: 인생도처유상수』) by Yu Hong-jun (Changbi, 2011)', '『私の文化遺産踏査記6：人生のいたるところに美しい景色あり』（原題『나의 문화유산답사기 6: 인생도처유상수』）ユ・ホンジュン著（チャンビ、2011）', '《我的文化遗产踏查记6：人生处处有美景》（原题『나의 문화유산답사기 6: 인생도처유상수』），Yu Hong-jun 著（Changbi，2011）', '« Mon carnet de voyage du patrimoine culturel 6 : de beaux paysages partout dans la vie » (『나의 문화유산답사기 6: 인생도처유상수』), Yu Hong-jun (Changbi, 2011)'),
    ('jeonnam-seonamsa', '『나의 문화유산답사기 6: 인생도처유상수』 유홍준 (창비, 2011)', '“My Cultural Heritage Travelogue 6: Beautiful Scenery Wherever Life Leads” (『나의 문화유산답사기 6: 인생도처유상수』) by Yu Hong-jun (Changbi, 2011)', '『私の文化遺産踏査記6：人生のいたるところに美しい景色あり』（原題『나의 문화유산답사기 6: 인생도처유상수』）ユ・ホンジュン著（チャンビ、2011）', '《我的文化遗产踏查记6：人生处处有美景》（原题『나의 문화유산답사기 6: 인생도처유상수』），Yu Hong-jun 著（Changbi，2011）', '« Mon carnet de voyage du patrimoine culturel 6 : de beaux paysages partout dans la vie » (『나의 문화유산답사기 6: 인생도처유상수』), Yu Hong-jun (Changbi, 2011)'),
    ('gyeongnam-gimhae', '『철의 제국 가야』 김종성 (역사의아침, 2010)', '“Gaya, the Iron Empire” (『철의 제국 가야』) by Kim Jong-seong (Yeoksaui Achim, 2010)', '『鉄の帝国・伽耶』（原題『철의 제국 가야』）キム・ジョンソン著（歴史の朝、2010）', '《铁之帝国伽倻》（原题『철의 제국 가야』），Kim Jong-seong 著（历史的清晨，2010）', '« Gaya, l’empire du fer » (『철의 제국 가야』), Kim Jong-seong (Yeoksaui Achim, 2010)'),
    ('gyeongnam-haein', '『우리말 팔만대장경』 대한불교청년회 편저 (모시는사람들, 2011)', '“The Tripitaka Koreana in Modern Korean” (『우리말 팔만대장경』), edited by the Buddhist Youth Association of Korea (Mosinneun Saramdeul, 2011)', '『韓国語版 八万大蔵経』（原題『우리말 팔만대장경』）大韓仏教青年会編著（モシヌン・サラムドゥル、2011）', '《韩文版八万大藏经》（原题『우리말 팔만대장경』），大韩佛教青年会编著（Mosinneun Saramdeul，2011）', '« Le Tripitaka Koreana en coréen moderne » (『우리말 팔만대장경』), Association de la jeunesse bouddhiste de Corée (dir.) (Mosinneun Saramdeul, 2011)'),
    ('gyeongnam-jinju', '『징비록』 유성룡 (을유문화사)', '“Jingbirok (Book of Corrections)” (『징비록』) by Yu Seong-ryong (Eulyu Publishing)', '『懲毖録』（原題『징비록』）柳成龍著（乙酉文化社）', '《惩毖录》（原题『징비록』），柳成龙著（乙酉文化社）', '« Jingbirok (Livre des corrections) » (『징비록』), Yu Seong-ryong (Eulyu)'),
    ('gyeongnam-namhae', '『독일로 간 한인 간호여성』 나혜심 (산과글, 2012)', '“Korean Women Nurses Who Went to Germany” (『독일로 간 한인 간호여성』) by Na Hye-sim (Sangwageul, 2012)', '『ドイツへ行った韓人看護女性』（原題『독일로 간 한인 간호여성』）ナ・ヘシム著（サンとグル、2012）', '《前往德国的韩国女性护士》（原题『독일로 간 한인 간호여성』），Na Hye-sim 著（Sangwageul，2012）', '« Les infirmières coréennes parties en Allemagne » (『독일로 간 한인 간호여성』), Na Hye-sim (Sangwageul, 2012)'),
    ('gyeongnam-tongyeong', '『김약국의 딸들』 박경리 (다산책방)', '“The Daughters of Kim Yakguk” (『김약국의 딸들』) by Park Kyong-ni (Dasan Books)', '『金薬局の娘たち』（原題『김약국의 딸들』）朴景利著（タサン書房）', '《金药局的女儿们》（原题『김약국의 딸들』），朴景利著（Dasan Books）', '« Les filles de Kim Yakguk » (『김약국의 딸들』), Park Kyong-ni (Dasan Books)'),
    ('hwacheon-peace-dam', '『한국의 명승지와 유적: 강원도』 김인덕 (가락국사적개발연구원, 2005)', '“Famous Scenic Sites and Historic Relics of Korea: Gangwon-do” (『한국의 명승지와 유적: 강원도』) by Kim In-deok (Garakguk Historical Development Institute, 2005)', '『韓国の名勝地と遺跡：江原道』（原題『한국의 명승지와 유적: 강원도』）キム・インドク著（駕洛国史跡開発研究院、2005）', '《韩国名胜与遗迹：江原道》（原题『한국의 명승지와 유적: 강원도』），Kim In-deok 著（驾洛国史迹开发研究院，2005）', '« Sites pittoresques et vestiges historiques de Corée : Gangwon-do » (『한국의 명승지와 유적: 강원도』), Kim In-deok (Institut de développement historique de Garakguk, 2005)'),
    ('miryang-eoreumgol', '『大(확장) 영남알프스 명산등산로 200선 상』 김원 (아라, 2015)', '“200 Famous Mountain Trails of the Yeongnam Alps, Expanded Edition, Vol. 1” (『大(확장) 영남알프스 명산등산로 200선 상』) by Kim Won (Ara, 2015)', '『大（拡張版）嶺南アルプス名山登山路200選 上』（原題『大(확장) 영남알프스 명산등산로 200선 상』）キム・ウォン著（アラ、2015）', '《大（扩展版）岭南阿尔卑斯名山登山路线200选（上）》（原题『大(확장) 영남알프스 명산등산로 200선 상』），Kim Won 著（Ara，2015）', '« 200 itinéraires de montagne des Alpes de Yeongnam, édition augmentée, vol. 1 » (『大(확장) 영남알프스 명산등산로 200선 상』), Kim Won (Ara, 2015)'),
    ('miryang-pyeochungsa', '『송운대사 분충서난록』 유정(사명대사)', '“Bunchung Seonanrok by Great Master Songun” (『송운대사 분충서난록』) by Yu-jeong (Great Master Samyeong)', '『松雲大師奮忠紓難録』（原題『송운대사 분충서난록』）惟政（四溟大師）著', '《松云大师奋忠纾难录》（原题『송운대사 분충서난록』），惟政（四溟大师）著', '« Bunchung Seonanrok du grand maître Songun » (『송운대사 분충서난록』), Yu-jeong (grand maître Samyeong)'),
    ('miryang-yeongnamru', '『이야기가 흐르는 대한민국 소도시 기행 2』 심우장 외 (나무자전거, 2020)', '“Small-City Journeys in Korea, Where Stories Flow 2” (『이야기가 흐르는 대한민국 소도시 기행 2』) by Sim U-jang et al. (Namujajeongeo, 2020)', '『物語が流れる大韓民国小都市紀行2』（原題『이야기가 흐르는 대한민국 소도시 기행 2』）シム・ウジャンほか著（ナムジャジョンゴ、2020）', '《故事流淌的韩国小城市之旅2》（原题『이야기가 흐르는 대한민국 소도시 기행 2』），Sim U-jang 等著（Namujajeongeo，2020）', '« Voyages dans les petites villes de Corée, au fil des histoires 2 » (『이야기가 흐르는 대한민국 소도시 기행 2』), Sim U-jang et al. (Namujajeongeo, 2020)'),
    ('phuquoc-north', '『해시태그 푸꾸옥』 조대현·김동혁 (해시태그, 2023)', '“Hashtag Phu Quoc” (『해시태그 푸꾸옥』) by Cho Dae-hyeon and Kim Dong-hyeok (Hashtag, 2023)', '『ハッシュタグ・フーコック』（原題『해시태그 푸꾸옥』）チョ・デヒョン、キム・ドンヒョク著（ハッシュタグ、2023）', '《Hashtag 富国岛》（原题『해시태그 푸꾸옥』），Cho Dae-hyeon、Kim Dong-hyeok 著（Hashtag，2023）', '« Hashtag Phu Quoc » (『해시태그 푸꾸옥』), Cho Dae-hyeon et Kim Dong-hyeok (Hashtag, 2023)'),
    ('phuquoc-south', '『푸꾸옥·나트랑 셀프트래블』 정승원 (상상출판)', '“Phu Quoc & Nha Trang Self-Travel” (『푸꾸옥·나트랑 셀프트래블』) by Jeong Seung-won (Sangsang Publishing)', '『フーコック・ニャチャン セルフトラベル』（原題『푸꾸옥·나트랑 셀프트래블』）チョン・スンウォン著（サンサン出版）', '《富国岛·芽庄自助旅行》（原题『푸꾸옥·나트랑 셀프트래블』），Jeong Seung-won 著（Sangsang 出版社）', '« Phu Quoc et Nha Trang en voyage autonome » (『푸꾸옥·나트랑 셀프트래블』), Jeong Seung-won (Sangsang)'),
    ('seoul-gyeongbokgung', '『한 권으로 읽는 경복궁』 정표채 (리얼북스, 2022)', '“Gyeongbokgung in a Single Volume” (『한 권으로 읽는 경복궁』) by Jeong Pyo-chae (Real Books, 2022)', '『一冊で読む景福宮』（原題『한 권으로 읽는 경복궁』）チョン・ピョチェ著（リアルブックス、2022）', '《一本书读懂景福宫》（原题『한 권으로 읽는 경복궁』），Jeong Pyo-chae 著（Real Books，2022）', '« Gyeongbokgung en un volume » (『한 권으로 읽는 경복궁』), Jeong Pyo-chae (Real Books, 2022)')
)
update public.courses as c
   set translations_json =
       jsonb_set(
         jsonb_set(
           jsonb_set(
             jsonb_set(
               case
                 when jsonb_typeof(c.translations_json) = 'object'
                 then c.translations_json
                 else '{}'::jsonb
               end,
               '{en}',
               case
                   when jsonb_typeof(c.translations_json -> 'en') = 'object'
                   then c.translations_json -> 'en'
                   else '{}'::jsonb
                 end
                 || jsonb_build_object('referenceBook', t.en),
               true
             ),
             '{ja}',
             case
                   when jsonb_typeof(c.translations_json -> 'ja') = 'object'
                   then c.translations_json -> 'ja'
                   else '{}'::jsonb
                 end
               || jsonb_build_object('referenceBook', t.ja),
             true
           ),
           '{zh}',
           case
                   when jsonb_typeof(c.translations_json -> 'zh') = 'object'
                   then c.translations_json -> 'zh'
                   else '{}'::jsonb
                 end
             || jsonb_build_object('referenceBook', t.zh),
           true
         ),
         '{fr}',
         case
                   when jsonb_typeof(c.translations_json -> 'fr') = 'object'
                   then c.translations_json -> 'fr'
                   else '{}'::jsonb
                 end
           || jsonb_build_object('referenceBook', t.fr),
         true
       )
  from target as t
 where c.id = t.id
   and c.reference_book = t.reference_book;

commit;

-- 검증 1: 대상 32코스 언어별 채움 수와 누락 칸
-- 기대: target_courses=32, en_filled=32, ja_filled=32, zh_filled=32,
--       fr_filled=32, missing_cells=0
select count(*) as target_courses,
       count(*) filter (
         where btrim(coalesce(translations_json -> 'en' ->> 'referenceBook', '')) <> ''
       ) as en_filled,
       count(*) filter (
         where btrim(coalesce(translations_json -> 'ja' ->> 'referenceBook', '')) <> ''
       ) as ja_filled,
       count(*) filter (
         where btrim(coalesce(translations_json -> 'zh' ->> 'referenceBook', '')) <> ''
       ) as zh_filled,
       count(*) filter (
         where btrim(coalesce(translations_json -> 'fr' ->> 'referenceBook', '')) <> ''
       ) as fr_filled,
       (count(*) filter (
          where btrim(coalesce(translations_json -> 'en' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'ja' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'zh' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'fr' ->> 'referenceBook', '')) = ''
        )) as missing_cells
  from public.courses
 where id in (
   'bangkok-pinehurst-ayutthaya',
   'bangkok-rattanakosin',
   'bangkok-thonburi-canal',
   'bangkok-yaowarat-talatnoi',
   'bts-busan',
   'busan-beomeosa',
   'busan-dongnae',
   'busan-gamcheon',
   'busan-gwangalli',
   'busan-jagalchi',
   'busan-yeongdo',
   'gangjin-cheongja',
   'gangjin-dasan',
   'gangjin-eup',
   'geochang-changpowon',
   'geochang-eupnae',
   'geochang-suseungdae',
   'gyeongbokgung-banquet-garden',
   'gyeongbokgung-royal-life',
   'jeonnam-seonamsa',
   'gyeongnam-gimhae',
   'gyeongnam-haein',
   'gyeongnam-jinju',
   'gyeongnam-namhae',
   'gyeongnam-tongyeong',
   'hwacheon-peace-dam',
   'miryang-eoreumgol',
   'miryang-pyeochungsa',
   'miryang-yeongnamru',
   'phuquoc-north',
   'phuquoc-south',
   'seoul-gyeongbokgung'
 );

-- 검증 2: 대상 중 하나라도 비어 있는 코스 목록 (기대: 0행)
select id, title, reference_book,
       translations_json -> 'en' ->> 'referenceBook' as en_reference_book,
       translations_json -> 'ja' ->> 'referenceBook' as ja_reference_book,
       translations_json -> 'zh' ->> 'referenceBook' as zh_reference_book,
       translations_json -> 'fr' ->> 'referenceBook' as fr_reference_book
  from public.courses
 where id in (
   'bangkok-pinehurst-ayutthaya',
   'bangkok-rattanakosin',
   'bangkok-thonburi-canal',
   'bangkok-yaowarat-talatnoi',
   'bts-busan',
   'busan-beomeosa',
   'busan-dongnae',
   'busan-gamcheon',
   'busan-gwangalli',
   'busan-jagalchi',
   'busan-yeongdo',
   'gangjin-cheongja',
   'gangjin-dasan',
   'gangjin-eup',
   'geochang-changpowon',
   'geochang-eupnae',
   'geochang-suseungdae',
   'gyeongbokgung-banquet-garden',
   'gyeongbokgung-royal-life',
   'jeonnam-seonamsa',
   'gyeongnam-gimhae',
   'gyeongnam-haein',
   'gyeongnam-jinju',
   'gyeongnam-namhae',
   'gyeongnam-tongyeong',
   'hwacheon-peace-dam',
   'miryang-eoreumgol',
   'miryang-pyeochungsa',
   'miryang-yeongnamru',
   'phuquoc-north',
   'phuquoc-south',
   'seoul-gyeongbokgung'
 )
   and (
        btrim(coalesce(translations_json -> 'en' ->> 'referenceBook', '')) = ''
     or btrim(coalesce(translations_json -> 'ja' ->> 'referenceBook', '')) = ''
     or btrim(coalesce(translations_json -> 'zh' ->> 'referenceBook', '')) = ''
     or btrim(coalesce(translations_json -> 'fr' ->> 'referenceBook', '')) = ''
   )
 order by id;

-- 검증 3: 한국어 원문이 있는 전체 코스 기준 참고도서 번역 누락
-- 기대: courses_with_korean_reference=95, missing_courses=0, missing_cells=0
--       (hwacheon-sancheoneo 1코스는 한국어 원문이 비어 있어 분모에서 제외)
select count(*) as courses_with_korean_reference,
       count(*) filter (
         where btrim(coalesce(translations_json -> 'en' ->> 'referenceBook', '')) = ''
            or btrim(coalesce(translations_json -> 'ja' ->> 'referenceBook', '')) = ''
            or btrim(coalesce(translations_json -> 'zh' ->> 'referenceBook', '')) = ''
            or btrim(coalesce(translations_json -> 'fr' ->> 'referenceBook', '')) = ''
       ) as missing_courses,
       (count(*) filter (
          where btrim(coalesce(translations_json -> 'en' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'ja' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'zh' ->> 'referenceBook', '')) = ''
        )
        + count(*) filter (
          where btrim(coalesce(translations_json -> 'fr' ->> 'referenceBook', '')) = ''
        )) as missing_cells
  from public.courses
 where btrim(coalesce(reference_book, '')) <> '';

-- 검증 4: 적용값 확인 (기대: 32행, 네 언어 모두 비어 있지 않음)
select id, reference_book,
       translations_json -> 'en' ->> 'referenceBook' as en_reference_book,
       translations_json -> 'ja' ->> 'referenceBook' as ja_reference_book,
       translations_json -> 'zh' ->> 'referenceBook' as zh_reference_book,
       translations_json -> 'fr' ->> 'referenceBook' as fr_reference_book
  from public.courses
 where id in (
   'bangkok-pinehurst-ayutthaya',
   'bangkok-rattanakosin',
   'bangkok-thonburi-canal',
   'bangkok-yaowarat-talatnoi',
   'bts-busan',
   'busan-beomeosa',
   'busan-dongnae',
   'busan-gamcheon',
   'busan-gwangalli',
   'busan-jagalchi',
   'busan-yeongdo',
   'gangjin-cheongja',
   'gangjin-dasan',
   'gangjin-eup',
   'geochang-changpowon',
   'geochang-eupnae',
   'geochang-suseungdae',
   'gyeongbokgung-banquet-garden',
   'gyeongbokgung-royal-life',
   'jeonnam-seonamsa',
   'gyeongnam-gimhae',
   'gyeongnam-haein',
   'gyeongnam-jinju',
   'gyeongnam-namhae',
   'gyeongnam-tongyeong',
   'hwacheon-peace-dam',
   'miryang-eoreumgol',
   'miryang-pyeochungsa',
   'miryang-yeongnamru',
   'phuquoc-north',
   'phuquoc-south',
   'seoul-gyeongbokgung'
 )
 order by id;
