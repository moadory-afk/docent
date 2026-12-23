import type { TranslationDict } from '../types';

// 공통/탭/공용 컴포넌트 문구 + theme.ts(PERSONA_META·FONT_OPTIONS)·geo.ts(방위) 고정 문자열.
// 브랜드명 '나길동'은 번역하지 않는다.
const dict: TranslationDict = {
  // 탭
  '홈': { en: 'Home', ja: 'ホーム', zh: '首页', fr: 'Accueil' },
  '투어 플레이': { en: 'Tour Play', ja: 'ツアープレイ', zh: '导览播放', fr: 'Visite guidée' },
  '내 산책': { en: 'My Walks', ja: '私の散歩', zh: '我的散步', fr: 'Mes balades' },
  '답사 코스': { en: 'Heritage Routes', ja: '探訪コース', zh: '探访路线', fr: 'Parcours de découverte' },

  // 공용 UI 단어
  '확인': { en: 'OK', ja: '確認', zh: '确定', fr: 'OK' },
  '취소': { en: 'Cancel', ja: 'キャンセル', zh: '取消', fr: 'Annuler' },
  '닫기': { en: 'Close', ja: '閉じる', zh: '关闭', fr: 'Fermer' },
  '저장': { en: 'Save', ja: '保存', zh: '保存', fr: 'Enregistrer' },
  '삭제': { en: 'Delete', ja: '削除', zh: '删除', fr: 'Supprimer' },
  '완료': { en: 'Done', ja: '完了', zh: '完成', fr: 'Terminé' },
  '다음': { en: 'Next', ja: '次へ', zh: '下一步', fr: 'Suivant' },
  '이전': { en: 'Previous', ja: '前へ', zh: '上一步', fr: 'Précédent' },
  '전체': { en: 'All', ja: 'すべて', zh: '全部', fr: 'Tout' },
  '검색': { en: 'Search', ja: '検索', zh: '搜索', fr: 'Rechercher' },
  '설정': { en: 'Settings', ja: '設定', zh: '设置', fr: 'Réglages' },
  '공유': { en: 'Share', ja: '共有', zh: '分享', fr: 'Partager' },
  '다시 시도': { en: 'Try again', ja: '再試行', zh: '重试', fr: 'Réessayer' },
  '준비 중': { en: 'Coming soon', ja: '準備中', zh: '准备中', fr: 'Bientôt disponible' },
  '걷기 약 {walking}분 · 전체 약 {total}분': {
    en: 'Walk about {walking} min · Total about {total} min',
    ja: '徒歩約{walking}分・全体約{total}分',
    zh: '步行约{walking}分钟 · 全程约{total}分钟',
    fr: 'Marche environ {walking} min · Total environ {total} min',
  },

  // PWA 설치 안내
  '설치 없이 링크 하나로 바로 시작해요. 홈 화면에 추가하면 앱처럼 열리고, 새 코스·개선도 바로 반영돼요.': {
    en: 'Start right away from a single link, no install needed. Add it to your home screen to open it like an app, and new courses and improvements appear instantly.',
    ja: 'インストール不要、リンクひとつですぐ始められます。ホーム画面に追加すればアプリのように開き、新コースや改善もすぐ反映されます。',
    zh: '无需安装，一个链接即可开始。添加到主屏幕后可像应用一样打开，新路线和改进也会立即生效。',
    fr: "Commencez tout de suite avec un seul lien, sans installation. Ajoutez-le à l'écran d'accueil pour l'ouvrir comme une app ; les nouveaux parcours et améliorations apparaissent aussitôt.",
  },
  '나길동을 홈 화면에 추가해 보세요': {
    en: 'Add 나길동 to your home screen',
    ja: '나길동をホーム画面に追加してみましょう',
    zh: '将 나길동 添加到主屏幕',
    fr: "Ajoutez 나길동 à votre écran d'accueil",
  },
  '주소창 없이 전체 화면으로, 답사 노트를 바로 펼칠 수 있어요.': {
    en: 'Full-screen without the address bar, so your field notes are always one tap away.',
    ja: 'アドレスバーのない全画面で、踏査ノートをすぐに開けます。',
    zh: '无地址栏全屏显示，可随时打开您的踏查笔记。',
    fr: "En plein écran, sans barre d'adresse, pour ouvrir votre carnet de visite en un instant.",
  },
  '설치 안내 닫기': {
    en: 'Dismiss install prompt',
    ja: 'インストール案内を閉じる',
    zh: '关闭安装提示',
    fr: "Fermer le message d'installation",
  },
  '공유 버튼': { en: 'Share button', ja: '共有ボタン', zh: '分享按钮', fr: 'bouton Partager' },
  '메뉴 버튼': { en: 'Menu button', ja: 'メニューボタン', zh: '菜单按钮', fr: 'bouton Menu' },
  '‘홈 화면에 추가’': {
    en: '‘Add to Home Screen’',
    ja: '「ホーム画面に追加」',
    zh: '“添加到主屏幕”',
    fr: "« Ajouter à l'écran d'accueil »",
  },
  '‘앱 설치’': {
    en: '‘Install app’',
    ja: '「アプリをインストール」',
    zh: '“安装应用”',
    fr: "« Installer l'application »",
  },
  '1. Safari 아래쪽 {bold}을 눌러 주세요.': {
    en: '1. Tap the {bold} at the bottom of Safari.',
    ja: '1. Safariの下部にある{bold}を押してください。',
    zh: '1. 请点按 Safari 底部的{bold}。',
    fr: '1. Touchez le {bold} en bas de Safari.',
  },
  '2. 메뉴에서 {bold}를 선택하면 설치가 완료됩니다.': {
    en: '2. Choose {bold} from the menu to finish installing.',
    ja: '2. メニューから{bold}を選ぶとインストールが完了します。',
    zh: '2. 在菜单中选择{bold}即可完成安装。',
    fr: "2. Choisissez {bold} dans le menu pour terminer l'installation.",
  },
  '1. 브라우저 오른쪽 위 {bold}을 눌러 주세요.': {
    en: '1. Tap the {bold} at the top right of your browser.',
    ja: '1. ブラウザ右上の{bold}を押してください。',
    zh: '1. 请点按浏览器右上角的{bold}。',
    fr: '1. Touchez le {bold} en haut à droite du navigateur.',
  },
  '2. {bold} 또는 {bold2}를 선택해 주세요.': {
    en: '2. Choose {bold} or {bold2}.',
    ja: '2. {bold}または{bold2}を選んでください。',
    zh: '2. 请选择{bold}或{bold2}。',
    fr: '2. Choisissez {bold} ou {bold2}.',
  },
  '앱 설치하기': {
    en: 'Install the app',
    ja: 'アプリをインストール',
    zh: '安装应用',
    fr: "Installer l'application",
  },
  '설치 방법 접기': {
    en: 'Hide installation steps',
    ja: 'インストール方法を閉じる',
    zh: '收起安装方法',
    fr: "Masquer les étapes d'installation",
  },
  '설치 방법 보기': {
    en: 'See how to install',
    ja: 'インストール方法を見る',
    zh: '查看安装方法',
    fr: 'Voir comment installer',
  },
  '방법 접기': { en: 'Hide steps', ja: '方法を閉じる', zh: '收起方法', fr: 'Masquer les étapes' },
  '다시 보지 않기': {
    en: "Don't show again",
    ja: '今後表示しない',
    zh: '不再显示',
    fr: 'Ne plus afficher',
  },
  '설치 안내 다시 보지 않기': {
    en: "Don't show the install prompt again",
    ja: 'インストール案内を今後表示しない',
    zh: '不再显示安装提示',
    fr: "Ne plus afficher le message d'installation",
  },

  // 오디오 가이드 바
  'AI 성우 나레이션을 만들고 있어요': {
    en: 'Creating AI voice narration…',
    ja: 'AI音声ナレーションを作成しています',
    zh: '正在生成 AI 语音讲解',
    fr: 'Création de la narration par voix IA…',
  },
  'AI 성우 나레이션 재생 중': {
    en: 'Playing AI voice narration',
    ja: 'AI音声ナレーション再生中',
    zh: '正在播放 AI 语音讲解',
    fr: 'Lecture de la narration par voix IA',
  },
  '기기 음성으로 재생 중': {
    en: 'Playing with device voice',
    ja: '端末の音声で再生中',
    zh: '正在使用设备语音播放',
    fr: "Lecture avec la voix de l'appareil",
  },
  '나레이션 생성 취소': {
    en: 'Cancel narration creation',
    ja: 'ナレーション作成をキャンセル',
    zh: '取消生成讲解',
    fr: 'Annuler la création de la narration',
  },
  '음성 멈추기': { en: 'Stop audio', ja: '音声を止める', zh: '停止语音', fr: "Arrêter l'audio" },
  '도슨트 듣기': { en: 'Listen to the guide', ja: 'ガイドを聴く', zh: '聆听讲解', fr: 'Écouter le guide' },
  '저장됨': { en: 'Saved', ja: '保存済み', zh: '已保存', fr: 'Enregistré' },
  '재생 속도 {rate}배, 눌러서 변경': {
    en: 'Playback speed {rate}x, tap to change',
    ja: '再生速度{rate}倍、タップして変更',
    zh: '播放速度 {rate} 倍，点按更改',
    fr: 'Vitesse de lecture {rate}x, touchez pour modifier',
  },

  // 스팟 사진 카드
  '사진을 불러올 수 없습니다': {
    en: "Couldn't load the photo",
    ja: '写真を読み込めません',
    zh: '无法加载照片',
    fr: 'Impossible de charger la photo',
  },

  // 방위 (geo.ts getBearingDirection 반환값 — 호출부에서 t() 적용)
  '북쪽': { en: 'North', ja: '北', zh: '北', fr: 'Nord' },
  '북동쪽': { en: 'Northeast', ja: '北東', zh: '东北', fr: 'Nord-est' },
  '동쪽': { en: 'East', ja: '東', zh: '东', fr: 'Est' },
  '남동쪽': { en: 'Southeast', ja: '南東', zh: '东南', fr: 'Sud-est' },
  '남쪽': { en: 'South', ja: '南', zh: '南', fr: 'Sud' },
  '남서쪽': { en: 'Southwest', ja: '南西', zh: '西南', fr: 'Sud-ouest' },
  '서쪽': { en: 'West', ja: '西', zh: '西', fr: 'Ouest' },
  '북서쪽': { en: 'Northwest', ja: '北西', zh: '西北', fr: 'Nord-ouest' },

  // 페르소나 (theme.ts PERSONA_META — 사용처에서 t() 적용)
  '이야기형': { en: 'Story', ja: '物語', zh: '故事型', fr: 'Récit' },
  '이야기': { en: 'Story', ja: '物語', zh: '故事', fr: 'Récit' },
  '다정한 이야기꾼': {
    en: 'The Warm Storyteller',
    ja: '優しい語り手',
    zh: '温暖的讲述者',
    fr: 'Conteur bienveillant',
  },
  '걸으며 듣는 풍경과 사람 중심의 도슨트': {
    en: 'A guide centered on scenery and people, made for listening as you walk',
    ja: '歩きながら聴く、風景と人を中心にしたガイド',
    zh: '以风景与人物为中心、边走边听的讲解',
    fr: 'Une visite centrée sur les paysages et les gens, à écouter en marchant',
  },
  '오늘 저와 함께 옛사람들의 이야기를 들으며 천천히 걸어볼까요?': {
    en: 'Shall we stroll together today, listening to stories of people from long ago?',
    ja: '今日は私と一緒に、昔の人々の物語を聞きながらゆっくり歩いてみませんか？',
    zh: '今天和我一起，听着古人的故事，慢慢走一走好吗？',
    fr: "Et si nous marchions tranquillement aujourd'hui en écoutant les histoires des gens d'autrefois ?",
  },
  'KIDS 눈높이': { en: 'For Kids', ja: 'キッズ向け', zh: '儿童版', fr: 'Pour les enfants' },
  '꼬마 탐험대장': {
    en: 'The Little Explorer Captain',
    ja: 'ちびっこ探検隊長',
    zh: '小小探险队长',
    fr: 'Le petit chef explorateur',
  },
  '쉽고 재미있는 전설과 퀴즈식 해설': {
    en: 'Easy, fun legends and quiz-style commentary',
    ja: '分かりやすく楽しい伝説とクイズ形式の解説',
    zh: '简单有趣的传说与问答式讲解',
    fr: 'Des légendes faciles et amusantes, racontées comme un quiz',
  },
  '안녕! 오늘은 나랑 같이 보물찾기처럼 신나는 탐험을 떠나보자!': {
    en: "Hi! Today, let's set off on an exciting treasure-hunt adventure together!",
    ja: 'こんにちは！今日は一緒に、宝探しみたいなワクワクする冒険に出かけよう！',
    zh: '你好！今天和我一起出发，像寻宝一样开启一场刺激的探险吧！',
    fr: "Salut ! Aujourd'hui, partons ensemble pour une aventure passionnante, comme une chasse au trésor !",
  },
  '건축·역사 심화': {
    en: 'Architecture & History, In Depth',
    ja: '建築・歴史の深掘り',
    zh: '建筑·历史深度讲解',
    fr: 'Architecture et histoire en profondeur',
  },
  '심층': { en: 'In Depth', ja: '深掘り', zh: '深度', fr: 'Approfondi' },
  '수석 큐레이터': {
    en: 'Chief Curator',
    ja: '主任キュレーター',
    zh: '首席策展人',
    fr: 'Conservateur en chef',
  },
  '구조·시대·현판과 양식을 짚어주는 해설': {
    en: 'Commentary that walks you through structure, era, plaques, and style',
    ja: '構造・時代・扁額・様式を丁寧に解説します',
    zh: '细致讲解结构、时代、匾额与风格',
    fr: "Un commentaire qui détaille la structure, l'époque, les plaques et les styles",
  },
  '건축의 비례와 시대의 흔적을 차분하게 짚어드리겠습니다.': {
    en: 'I will calmly walk you through the proportions of the architecture and the traces of its era.',
    ja: '建築の比例と時代の痕跡を、落ち着いてご案内いたします。',
    zh: '我将沉稳地为您讲解建筑的比例与时代的痕迹。',
    fr: "Je vous présenterai calmement les proportions de l'architecture et les traces de son époque.",
  },
  '답사기 버전': {
    en: 'Travelogue Edition',
    ja: '踏査記バージョン',
    zh: '踏查记版',
    fr: 'Version carnet de voyage',
  },
  '답사기': { en: 'Travelogue', ja: '踏査記', zh: '踏查记', fr: 'Carnet de voyage' },
  '인문 답사가': {
    en: 'The Humanities Explorer',
    ja: '人文踏査家',
    zh: '人文踏查者',
    fr: "L'explorateur des humanités",
  },
  '『나의 문화유산 답사기』 감성의 인문 에세이형 해설 (테스트용 창작 대본)': {
    en: 'A humanities-essay guide in the spirit of 『나의 문화유산 답사기』 (test script)',
    ja: '『나의 문화유산 답사기』の感性で綴る人文エッセイ風ガイド（テスト用創作台本）',
    zh: '带有《나의 문화유산 답사기》韵味的人文随笔式讲解（测试用创作稿）',
    fr: "Un guide en forme d'essai humaniste, dans l'esprit de 『나의 문화유산 답사기』 (texte de test)",
  },
  '아는 만큼 보인다는 말처럼, 오늘 길 위에서 깊은 여운을 만나보세요.': {
    en: "As the saying goes, we see as much as we know — may today's road leave a deep impression on you.",
    ja: '知っている分だけ見えるという言葉のように、今日の道で深い余韻に出会ってください。',
    zh: '正如“所知越多，所见越深”，愿您在今天的路上遇见深深的回味。',
    fr: "Comme on dit, on ne voit que ce que l'on connaît : que la route d'aujourd'hui vous laisse une impression profonde.",
  },

  // 글꼴 선택지 (theme.ts FONT_OPTIONS — 사용처에서 t() 적용)
  'Pretendard 하나로': {
    en: 'Pretendard only',
    ja: 'Pretendardのみ',
    zh: '仅 Pretendard',
    fr: 'Pretendard uniquement',
  },
  '제목·본문 모두 Pretendard, 깔끔한 요즘 앱 느낌': {
    en: 'Pretendard for both headings and body — a clean, modern app feel',
    ja: '見出しも本文もPretendard、すっきりした今風のアプリの雰囲気',
    zh: '标题与正文都使用 Pretendard，清爽的现代应用感',
    fr: "Pretendard pour les titres et le texte, un rendu d'application moderne et épuré",
  },
  '본명조 + Pretendard': {
    en: 'Noto Serif KR + Pretendard',
    ja: '本明朝 + Pretendard',
    zh: '本明朝 + Pretendard',
    fr: 'Noto Serif KR + Pretendard',
  },
  '제목은 단단한 본명조, 본문은 Pretendard': {
    en: 'Solid Noto Serif KR headings with Pretendard body',
    ja: '見出しはしっかりした本明朝、本文はPretendard',
    zh: '标题使用沉稳的本明朝，正文使用 Pretendard',
    fr: 'Titres en Noto Serif KR affirmé, texte en Pretendard',
  },
  '고운바탕 + Pretendard': {
    en: 'Gowun Batang + Pretendard',
    ja: 'ゴウン・バタン + Pretendard',
    zh: 'Gowun Batang + Pretendard',
    fr: 'Gowun Batang + Pretendard',
  },
  '제목은 부드러운 고운바탕, 본문은 Pretendard': {
    en: 'Gentle Gowun Batang headings with Pretendard body',
    ja: '見出しは柔らかいゴウン・バタン、本文はPretendard',
    zh: '标题使用柔和的 Gowun Batang，正文使用 Pretendard',
    fr: 'Titres en Gowun Batang tout en douceur, texte en Pretendard',
  },
  'SUIT 하나로': { en: 'SUIT only', ja: 'SUITのみ', zh: '仅 SUIT', fr: 'SUIT uniquement' },
  '제목·본문 모두 SUIT, 또렷하고 현대적인 고딕': {
    en: 'SUIT throughout — a crisp, modern sans',
    ja: '見出しも本文もSUIT、くっきりした現代的なゴシック',
    zh: '标题与正文都使用 SUIT，清晰现代的无衬线体',
    fr: 'SUIT partout, un sans-serif net et moderne',
  },
  'IBM Plex Sans KR 하나로': {
    en: 'IBM Plex Sans KR only',
    ja: 'IBM Plex Sans KRのみ',
    zh: '仅 IBM Plex Sans KR',
    fr: 'IBM Plex Sans KR uniquement',
  },
  '제목·본문 모두 Plex, 차분한 기록물 느낌': {
    en: 'Plex throughout — the calm feel of an archival record',
    ja: '見出しも本文もPlex、落ち着いた記録物の雰囲気',
    zh: '标题与正文都使用 Plex，沉稳的档案记录感',
    fr: "Plex partout, l'ambiance posée d'un document d'archive",
  },
  '나눔명조 + Pretendard': {
    en: 'Nanum Myeongjo + Pretendard',
    ja: 'ナヌム明朝 + Pretendard',
    zh: 'Nanum Myeongjo + Pretendard',
    fr: 'Nanum Myeongjo + Pretendard',
  },
  '제목은 익숙한 나눔명조, 본문은 Pretendard': {
    en: 'Familiar Nanum Myeongjo headings with Pretendard body',
    ja: '見出しは馴染みのあるナヌム明朝、本文はPretendard',
    zh: '标题使用熟悉的 Nanum Myeongjo，正文使用 Pretendard',
    fr: 'Titres en Nanum Myeongjo familier, texte en Pretendard',
  },
  '마루부리 + Pretendard': {
    en: 'MaruBuri + Pretendard',
    ja: 'マルブリ + Pretendard',
    zh: 'MaruBuri + Pretendard',
    fr: 'MaruBuri + Pretendard',
  },
  '제목은 마루부리 명조, 본문은 Pretendard': {
    en: 'MaruBuri serif headings with Pretendard body',
    ja: '見出しはマルブリ明朝、本文はPretendard',
    zh: '标题使用 MaruBuri 明朝体，正文使用 Pretendard',
    fr: 'Titres en MaruBuri, texte en Pretendard',
  },
  '뒤로': { en: 'Back', ja: '戻る', zh: '返回', fr: 'Retour' },
  '돌아가기': { en: 'Go back', ja: '戻る', zh: '返回', fr: 'Retour' },
  '안내': { en: 'Notice', ja: 'お知らせ', zh: '提示', fr: 'Information' },
  '출발지': { en: 'Trailhead', ja: '出発地点', zh: '出发地', fr: 'Point de départ' },
  '회원': { en: 'Member', ja: '会員', zh: '会员', fr: 'Membre' },
};

export default dict;
