import type { TranslationDict } from '../types';

// 홈(src/app/index.tsx) · 주변(src/app/nearby.tsx) · 지도(HeritageMap) 문구.
const dict: TranslationDict = {
  // 홈 머리글·상태
  '길동무가 들려주는 여행 이야기': {
    en: 'Travel stories told by your walking companion',
    ja: '道連れが語る旅の物語',
    zh: '旅伴讲述的旅行故事',
    fr: 'Des histoires de voyage racontées par votre compagnon de route',
  },
  '답사 코스를 불러오지 못했습니다': {
    en: "Couldn't load the tour courses",
    ja: 'コースを読み込めませんでした',
    zh: '无法加载探访路线',
    fr: 'Impossible de charger les parcours',
  },
  '확인 중': {
    en: 'Checking…',
    ja: '確認中…',
    zh: '正在确认…',
    fr: 'Vérification…',
  },
  '다시 확인': {
    en: 'Try again',
    ja: '再度確認',
    zh: '重新确认',
    fr: 'Réessayer',
  },
  '코스를 불러오는 중…': {
    en: 'Loading courses…',
    ja: 'コースを読み込み中…',
    zh: '正在加载路线…',
    fr: 'Chargement des parcours…',
  },

  // 추천 코스 히어로
  '{title} 코스 열기': {
    en: 'Open the {title} course',
    ja: '{title}コースを開く',
    zh: '打开{title}路线',
    fr: 'Ouvrir le parcours {title}',
  },
  '오늘의 답사': {
    en: "Today's walk",
    ja: '今日の探訪',
    zh: '今日探访',
    fr: 'La balade du jour',
  },
  '천천히 걷는 길': {
    en: 'A path to walk slowly',
    ja: 'ゆっくり歩く道',
    zh: '慢慢走的路',
    fr: 'Un chemin à parcourir lentement',
  },
  '기록해 둘 풍경': {
    en: 'Scenery worth recording',
    ja: '記録しておきたい風景',
    zh: '值得记录的风景',
    fr: 'Un paysage à immortaliser',
  },
  '바람 좋은 길': {
    en: 'A breezy path',
    ja: '風の心地よい道',
    zh: '微风宜人的路',
    fr: 'Un chemin à la brise agréable',
  },
  '오래 머무는 길': {
    en: 'A path to linger on',
    ja: '長く留まりたくなる道',
    zh: '让人久留的路',
    fr: "Un chemin où l'on s'attarde",
  },
  '약 {minutes}분': {
    en: 'About {minutes} min',
    ja: '約{minutes}分',
    zh: '约{minutes}分钟',
    fr: 'Environ {minutes} min',
  },
  '이전 추천 코스': {
    en: 'Previous recommended course',
    ja: '前のおすすめコース',
    zh: '上一条推荐路线',
    fr: 'Parcours recommandé précédent',
  },
  '다음 추천 코스': {
    en: 'Next recommended course',
    ja: '次のおすすめコース',
    zh: '下一条推荐路线',
    fr: 'Parcours recommandé suivant',
  },

  // 코스 찾기 · 지역/테마 분류 라벨
  '코스 찾기': {
    en: 'Find a course',
    ja: 'コースを探す',
    zh: '查找路线',
    fr: 'Trouver un parcours',
  },
  '지역': {
    en: 'Region',
    ja: '地域',
    zh: '地区',
    fr: 'Région',
  },
  '테마': {
    en: 'Theme',
    ja: 'テーマ',
    zh: '主题',
    fr: 'Thème',
  },
  // 토글 라벨 '전체'·'지역'·'테마' 번역은 common/explore 조각에 있다.
  '나의 주변, 가까운 문화유산 찾기': {
    en: 'Find heritage around me',
    ja: '私の周辺の文化遺産を探す',
    zh: '查找我周边的文化遗产',
    fr: 'Trouver le patrimoine autour de moi',
  },
  '나의 주변': {
    en: 'Around me',
    ja: '私の周辺',
    zh: '我的周边',
    fr: 'Autour de moi',
  },
  '지금 여기': {
    en: 'Right here',
    ja: '今ここ',
    zh: '就在这里',
    fr: 'Ici même',
  },
  '{label} 코스 보기': {
    en: 'View {label} courses',
    ja: '{label}のコースを見る',
    zh: '查看{label}路线',
    fr: 'Voir les parcours {label}',
  },
  '대한민국': {
    en: 'South Korea',
    ja: '大韓民国',
    zh: '韩国',
    fr: 'Corée du Sud',
  },
  '서울·경기': {
    en: 'Seoul & Gyeonggi',
    ja: 'ソウル・京畿',
    zh: '首尔·京畿',
    fr: 'Séoul et Gyeonggi',
  },
  '부산·경상': {
    en: 'Busan & Gyeongsang',
    ja: '釜山・慶尚',
    zh: '釜山·庆尚',
    fr: 'Busan et Gyeongsang',
  },
  '경주·신라': {
    en: 'Gyeongju & Silla',
    ja: '慶州・新羅',
    zh: '庆州·新罗',
    fr: 'Gyeongju et Silla',
  },
  '전라·산사': {
    en: 'Jeolla & mountain temples',
    ja: '全羅・山寺',
    zh: '全罗·山寺',
    fr: 'Jeolla et temples de montagne',
  },
  '전라': {
    en: 'Jeolla',
    ja: '全羅',
    zh: '全罗',
    fr: 'Jeolla',
  },
  '경상': {
    en: 'Gyeongsang',
    ja: '慶尚',
    zh: '庆尚',
    fr: 'Gyeongsang',
  },
  '충청': {
    en: 'Chungcheong',
    ja: '忠清',
    zh: '忠清',
    fr: 'Chungcheong',
  },
  '강원·제주': {
    en: 'Gangwon & Jeju',
    ja: '江原・済州',
    zh: '江原·济州',
    fr: 'Gangwon et Jeju',
  },
  '기타': {
    en: 'Other',
    ja: 'その他',
    zh: '其他',
    fr: 'Autres',
  },
  '산사·불교': {
    en: 'Mountain temples & Buddhism',
    ja: '山寺・仏教',
    zh: '山寺·佛教',
    fr: 'Temples de montagne et bouddhisme',
  },
  '고궁·왕실': {
    en: 'Palaces & royalty',
    ja: '古宮・王室',
    zh: '古宫·王室',
    fr: 'Palais et famille royale',
  },
  '서원·유교': {
    en: 'Seowon & Confucianism',
    ja: '書院・儒教',
    zh: '书院·儒教',
    fr: 'Seowon et confucianisme',
  },
  '성곽·마을': {
    en: 'Fortresses & villages',
    ja: '城郭・村',
    zh: '城郭·村落',
    fr: 'Forteresses et villages',
  },

  // 내 답사 현황
  '내 답사 현황': {
    en: 'My tour progress',
    ja: '私の探訪状況',
    zh: '我的探访进度',
    fr: "L'avancement de ma visite",
  },
  '완주한 코스 {title}, 스팟 {done}/{total}, 코스 시작 화면 열기': {
    en: 'Completed course {title}, {done}/{total} spots, open course start',
    ja: '完走したコース{title}、スポット{done}/{total}、コース開始画面を開く',
    zh: '已完成的路线{title}，景点{done}/{total}，打开路线开始页面',
    fr: 'Parcours terminé {title}, {done}/{total} lieux, ouvrir le départ du parcours',
  },
  '진행 중인 코스 {title}, 스팟 {done}/{total}, 코스 시작 화면 열기': {
    en: 'Course in progress {title}, {done}/{total} spots, open course start',
    ja: '進行中のコース{title}、スポット{done}/{total}、コース開始画面を開く',
    zh: '进行中的路线{title}，景点{done}/{total}，打开路线开始页面',
    fr: 'Parcours en cours {title}, {done}/{total} lieux, ouvrir le départ du parcours',
  },
  '완주한 코스': {
    en: 'Completed course',
    ja: '完走したコース',
    zh: '已完成的路线',
    fr: 'Parcours terminé',
  },
  '진행 중인 코스': {
    en: 'Course in progress',
    ja: '進行中のコース',
    zh: '进行中的路线',
    fr: 'Parcours en cours',
  },
  '다음: {name}': {
    en: 'Next: {name}',
    ja: '次：{name}',
    zh: '下一个：{name}',
    fr: 'Suivant : {name}',
  },
  '모든 스팟을 둘러봤어요': {
    en: "You've visited every spot",
    ja: 'すべてのスポットを巡りました',
    zh: '已游览全部景点',
    fr: 'Vous avez visité tous les lieux',
  },
  '스팟 {done}/{total}': {
    en: '{done}/{total} spots',
    ja: 'スポット{done}/{total}',
    zh: '景点{done}/{total}',
    fr: '{done}/{total} lieux',
  },
  '답사 코스 고르기': {
    en: 'Choose a tour course',
    ja: '探訪コースを選ぶ',
    zh: '选择探访路线',
    fr: 'Choisir un parcours',
  },
  '아직 고른 코스가 없어요': {
    en: "You haven't chosen a course yet",
    ja: 'まだコースを選んでいません',
    zh: '还没有选择路线',
    fr: "Vous n'avez pas encore choisi de parcours",
  },
  '마음에 드는 코스를 골라 첫 답사를 시작해 보세요': {
    en: 'Pick a course you like and start your first tour',
    ja: '気に入ったコースを選んで、最初の探訪を始めてみましょう',
    zh: '选择喜欢的路线，开始第一次探访吧',
    fr: 'Choisissez un parcours qui vous plaît et commencez votre première visite',
  },

  // 오늘의 풍경 (날짜마다 바뀌는 스팟 사진)
  '오늘의 풍경': {
    en: "Today's scenery",
    ja: '今日の風景',
    zh: '今日风景',
    fr: 'Le paysage du jour',
  },
  '눈여겨볼 풍경': {
    en: 'Scenery to look out for',
    ja: '見どころの風景',
    zh: '值得一看的风景',
    fr: 'Paysages à ne pas manquer',
  },
  '{name} 자세히 보기': {
    en: 'View details for {name}',
    ja: '{name}の詳細を見る',
    zh: '查看{name}详情',
    fr: 'Voir les détails de {name}',
  },
  '오늘의 문화유산': {
    en: "Today's heritage",
    ja: '今日の文化遺産',
    zh: '今日文化遗产',
    fr: 'Le patrimoine du jour',
  },
  '사진으로 남길 자리': {
    en: 'A spot worth photographing',
    ja: '写真に残したい場所',
    zh: '值得拍照留念的地方',
    fr: 'Un lieu à photographier',
  },

  // 주변(지금 나의 주변)
  '실시간 GPS 추적 중': {
    en: 'Tracking GPS in real time',
    ja: 'リアルタイムGPS追跡中',
    zh: '正在实时GPS定位',
    fr: 'Suivi GPS en temps réel',
  },
  'GPS 위치 확인 중…': {
    en: 'Locating GPS…',
    ja: 'GPS位置を確認中…',
    zh: '正在确认GPS位置…',
    fr: 'Localisation GPS en cours…',
  },
  '가상 답사 위치': {
    en: 'Virtual tour location',
    ja: 'バーチャル探訪位置',
    zh: '虚拟探访位置',
    fr: 'Position de visite virtuelle',
  },
  '뒤로 가기': {
    en: 'Go back',
    ja: '戻る',
    zh: '返回',
    fr: 'Retour',
  },
  '지금 나의 주변': {
    en: 'Around me now',
    ja: '今の私の周辺',
    zh: '现在我的周边',
    fr: 'Autour de moi maintenant',
  },
  '가상 모드': {
    en: 'Virtual mode',
    ja: 'バーチャルモード',
    zh: '虚拟模式',
    fr: 'Mode virtuel',
  },
  'GPS 켜기': {
    en: 'Turn on GPS',
    ja: 'GPSをオン',
    zh: '开启GPS',
    fr: 'Activer le GPS',
  },
  '전체 코스 보기, 현재 {title} 선택됨': {
    en: 'View all courses, {title} currently selected',
    ja: 'すべてのコースを見る、現在{title}を選択中',
    zh: '查看全部路线，当前已选择{title}',
    fr: 'Voir tous les parcours, {title} actuellement sélectionné',
  },
  '전체 코스 보기 · {title}': {
    en: 'All courses · {title}',
    ja: 'すべてのコース · {title}',
    zh: '全部路线 · {title}',
    fr: 'Tous les parcours · {title}',
  },
  '주변 목록 접기': {
    en: 'Collapse nearby list',
    ja: '周辺リストを閉じる',
    zh: '收起周边列表',
    fr: 'Réduire la liste à proximité',
  },
  '주변 목록 펼치기': {
    en: 'Expand nearby list',
    ja: '周辺リストを開く',
    zh: '展开周边列表',
    fr: 'Développer la liste à proximité',
  },
  '아래로 스와이프하여 지도 넓게 보기': {
    en: 'Swipe down to see more of the map',
    ja: '下にスワイプして地図を広く見る',
    zh: '向下滑动查看更大的地图',
    fr: 'Balayez vers le bas pour agrandir la carte',
  },
  '위로 스와이프하여 주변 코스 · 스팟 보기': {
    en: 'Swipe up to see nearby courses and spots',
    ja: '上にスワイプして周辺コース・スポットを見る',
    zh: '向上滑动查看周边路线和景点',
    fr: 'Balayez vers le haut pour voir les parcours et lieux à proximité',
  },
  '주변 코스 {n}개': {
    en: '{n} nearby courses',
    ja: '周辺コース{n}件',
    zh: '周边路线{n}条',
    fr: '{n} parcours à proximité',
  },
  '주변 스팟 {n}개': {
    en: '{n} nearby spots',
    ja: '周辺スポット{n}件',
    zh: '周边景点{n}个',
    fr: '{n} lieux à proximité',
  },
  '주변 코스 ({n})': {
    en: 'Nearby courses ({n})',
    ja: '周辺コース（{n}）',
    zh: '周边路线（{n}）',
    fr: 'Parcours à proximité ({n})',
  },
  '주변 스팟 ({n})': {
    en: 'Nearby spots ({n})',
    ja: '周辺スポット（{n}）',
    zh: '周边景点（{n}）',
    fr: 'Lieux à proximité ({n})',
  },
  '{title}, {distance}, 눌러서 답사 시작': {
    en: '{title}, {distance}, tap to start the tour',
    ja: '{title}、{distance}、タップして探訪開始',
    zh: '{title}，{distance}，点按开始探访',
    fr: '{title}, {distance}, touchez pour commencer la visite',
  },
  '{region} · 스팟 {n}곳': {
    en: '{region} · {n} spots',
    ja: '{region}・スポット{n}か所',
    zh: '{region} · {n}个景点',
    fr: '{region} · {n} lieux',
  },
  '주변 코스 없음': {
    en: 'No nearby courses',
    ja: '周辺コースなし',
    zh: '没有周边路线',
    fr: 'Aucun parcours à proximité',
  },
  '반경 10km 이내에 답사 코스가 없습니다.': {
    en: 'There are no tour courses within 10 km.',
    ja: '半径10km以内に探訪コースがありません。',
    zh: '半径10公里内没有探访路线。',
    fr: "Il n'y a aucun parcours de visite dans un rayon de 10 km.",
  },
  '{name}, {distance}, 해설 보기': {
    en: '{name}, {distance}, view the guide',
    ja: '{name}、{distance}、解説を見る',
    zh: '{name}，{distance}，查看讲解',
    fr: '{name}, {distance}, voir le commentaire',
  },
  '주변 스팟 없음': {
    en: 'No nearby spots',
    ja: '周辺スポットなし',
    zh: '没有周边景点',
    fr: 'Aucun lieu à proximité',
  },
  '반경 10km 이내에 문화유산 스팟이 없습니다.': {
    en: 'There are no heritage spots within 10 km.',
    ja: '半径10km以内に文化遺産スポットがありません。',
    zh: '半径10公里内没有文化遗产景点。',
    fr: "Il n'y a aucun lieu patrimonial dans un rayon de 10 km.",
  },

  // 지도(HeritageMap.web / HeritageMap)
  '한 번 더 누르면 스팟 보기': {
    en: 'Tap again to see the spots',
    ja: 'もう一度タップでスポット表示',
    zh: '再点一次查看景点',
    fr: 'Touchez à nouveau pour voir les lieux',
  },
  '출발': {
    en: 'Start',
    ja: '出発',
    zh: '出发',
    fr: 'Départ',
  },
  '지도 확대': {
    en: 'Zoom in on the map',
    ja: '地図を拡大',
    zh: '放大地图',
    fr: 'Zoomer sur la carte',
  },
  '지도 축소': {
    en: 'Zoom out on the map',
    ja: '地図を縮小',
    zh: '缩小地图',
    fr: 'Dézoomer la carte',
  },
  '지도 방향 회전': {
    en: 'Rotate map with heading',
    ja: '地図の方向回転',
    zh: '地图方向旋转',
    fr: 'Rotation de la carte selon le cap',
  },
  '내 위치로 이동하고 따라가기': {
    en: 'Move to my location and follow',
    ja: '現在地へ移動して追跡',
    zh: '移动到我的位置并跟随',
    fr: 'Aller à ma position et la suivre',
  },
  '내 가상 위치': {
    en: 'My virtual location',
    ja: '私のバーチャル位置',
    zh: '我的虚拟位置',
    fr: 'Ma position virtuelle',
  },
  '지도를 탭하면 이 위치로 이동합니다': {
    en: 'Tap the map to move to that location',
    ja: '地図をタップするとその位置へ移動します',
    zh: '点按地图可移动到该位置',
    fr: 'Touchez la carte pour vous déplacer à cet endroit',
  },
  '선암사 매표소 · 출발지': {
    en: 'Seonamsa ticket office · Starting point',
    ja: '仙巌寺チケット売り場・出発地',
    zh: '仙岩寺售票处·出发地',
    fr: 'Billetterie de Seonamsa · Point de départ',
  },
  // 2026-12-17 전 화면 점검 누락분 (홈 반값)
  "대한민국 반값여행 코스 검색": { en: "Search Half-Price Travel courses in Korea", ja: "韓国半額旅行コース検索", zh: "搜索韩国半价旅行路线", fr: "Rechercher des parcours de voyage à moitié prix en Corée" },
  "대한민국 방방곡곡 반값 Tour": { en: "Half-Price Tour across Korea", ja: "韓国各地を巡る半額Tour", zh: "韩国各地半价Tour", fr: "Tour à moitié prix à travers la Corée" },
  "여행지원금": { en: "Travel subsidy", ja: "旅行支援金", zh: "旅行补贴", fr: "Aide au voyage" },
  "지원대상": { en: "Eligible areas", ja: "支援対象地域", zh: "支援对象地区", fr: "Zones éligibles" },
  "해외": { en: "Overseas", ja: "海外", zh: "海外", fr: "Étranger" },
  "현재 {n}곳 접수중 · 바로가기": { en: "Now accepting applications in {n} places · Go", ja: "現在{n}か所で受付中・すぐ見る", zh: "目前{n}处正在受理 · 前往", fr: "{n} lieux acceptent actuellement les demandes · Voir" },
  "{region} 반값여행 신청일이 {date}예요. 사전신청을 확인하세요.": { en: "The application date for the {region} Half-Price Travel program is {date}. Please check the pre-application.", ja: "{region}半額旅行の申請日は{date}です。事前申請をご確認ください。", zh: "{region}半价旅行申请日为{date}。请确认预申请。", fr: "La date de demande du voyage à moitié prix à {region} est le {date}. Veuillez vérifier la pré-demande." },
  "{region} 반값여행 정산 마감일이 {date}예요. 정산 신청을 확인하세요.": { en: "The settlement deadline for the {region} Half-Price Travel program is {date}. Please check your settlement request.", ja: "{region}半額旅行の精算締切日は{date}です。精算申請をご確認ください。", zh: "{region}半价旅行结算截止日为{date}。请确认结算申请。", fr: "La date limite de règlement du voyage à moitié prix à {region} est le {date}. Veuillez vérifier votre demande de règlement." },
};

export default dict;
