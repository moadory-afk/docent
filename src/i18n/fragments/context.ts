import type { TranslationDict } from '../types';

// DocentContext 전역 상태 메시지·로딩 폴백 번들 문구.
const dict: TranslationDict = {
  // 로딩/폴백 코스 번들
  '코스를 불러오는 중입니다': {
    en: 'Loading the course',
    ja: 'コースを読み込んでいます',
    zh: '正在加载路线',
    fr: 'Chargement du parcours',
  },
  'Supabase에서 답사 코스 목록을 불러오고 있습니다.': {
    en: 'Loading the list of heritage walk courses from Supabase.',
    ja: 'Supabaseから探訪コース一覧を読み込んでいます。',
    zh: '正在从 Supabase 加载探访路线列表。',
    fr: 'Chargement de la liste des parcours de visite depuis Supabase.',
  },
  '답사 코스 불러오는 중...': {
    en: 'Loading heritage walk courses...',
    ja: '探訪コースを読み込み中...',
    zh: '正在加载探访路线...',
    fr: 'Chargement des parcours de visite...',
  },
  '잠시만 기다려 주세요.': {
    en: 'Please wait a moment.',
    ja: '少々お待ちください。',
    zh: '请稍候。',
    fr: 'Veuillez patienter un instant.',
  },
  기타: { en: 'Other', ja: 'その他', zh: '其他', fr: 'Autre' },
  '산사·불교': {
    en: 'Temples & Buddhism',
    ja: '山寺・仏教',
    zh: '山寺·佛教',
    fr: 'Temples et bouddhisme',
  },
  '가벼운 산책': {
    en: 'Easy stroll',
    ja: '気軽な散歩',
    zh: '轻松漫步',
    fr: 'Promenade facile',
  },
  출발지: {
    en: 'Starting point',
    ja: '出発地',
    zh: '出发点',
    fr: 'Point de départ',
  },
  '코스 준비 중': {
    en: 'Preparing the course',
    ja: 'コースを準備中',
    zh: '正在准备路线',
    fr: 'Préparation du parcours',
  },
  '등록된 코스를 불러오고 있습니다.': {
    en: 'Loading the registered courses.',
    ja: '登録されたコースを読み込んでいます。',
    zh: '正在加载已登记的路线。',
    fr: 'Chargement des parcours enregistrés.',
  },
  '답사 코스를 불러오지 못했습니다': {
    en: "Couldn't load the heritage walk courses",
    ja: '探訪コースを読み込めませんでした',
    zh: '无法加载探访路线',
    fr: 'Impossible de charger les parcours de visite',
  },
  'Supabase 연결 확인 필요': {
    en: 'Check the Supabase connection',
    ja: 'Supabase接続の確認が必要です',
    zh: '需要检查 Supabase 连接',
    fr: 'Vérifiez la connexion à Supabase',
  },

  // 클라우드 동기화·인증
  회원: { en: 'Member', ja: '会員', zh: '会员', fr: 'Membre' },
  '공개된 답사 코스가 없습니다. courses.is_published 값을 확인해 주세요.': {
    en: 'No published heritage walk courses. Please check the courses.is_published value.',
    ja: '公開された探訪コースがありません。courses.is_published の値を確認してください。',
    zh: '没有已发布的探访路线。请检查 courses.is_published 的值。',
    fr: 'Aucun parcours de visite publié. Veuillez vérifier la valeur de courses.is_published.',
  },
  '클라우드 동기화를 완료했습니다.': {
    en: 'Cloud sync completed.',
    ja: 'クラウド同期が完了しました。',
    zh: '云同步已完成。',
    fr: 'Synchronisation cloud terminée.',
  },
  'Supabase 코스 조회에 실패했습니다.': {
    en: 'Failed to fetch courses from Supabase.',
    ja: 'Supabaseのコース取得に失敗しました。',
    zh: '从 Supabase 获取路线失败。',
    fr: 'Échec de la récupération des parcours depuis Supabase.',
  },
  'Supabase가 연결되지 않았습니다. Vercel 빌드 환경변수를 확인해 주세요.': {
    en: 'Supabase is not connected. Please check the Vercel build environment variables.',
    ja: 'Supabaseが接続されていません。Vercelのビルド環境変数を確認してください。',
    zh: 'Supabase 未连接。请检查 Vercel 构建环境变量。',
    fr: "Supabase n'est pas connecté. Veuillez vérifier les variables d'environnement de build Vercel.",
  },
  'Supabase가 설정되지 않았습니다.': {
    en: 'Supabase is not configured.',
    ja: 'Supabaseが設定されていません。',
    zh: 'Supabase 未配置。',
    fr: "Supabase n'est pas configuré.",
  },
  '로그인되었습니다.': {
    en: 'Signed in.',
    ja: 'ログインしました。',
    zh: '已登录。',
    fr: 'Connecté.',
  },
  '회원가입이 완료되었습니다. (이메일 인증 설정 시 메일을 확인해 주세요)': {
    en: 'Sign-up complete. (If email verification is enabled, please check your mail.)',
    ja: '会員登録が完了しました。（メール認証が設定されている場合はメールを確認してください）',
    zh: '注册完成。（如已设置邮箱验证，请查收邮件）',
    fr: "Inscription terminée. (Si la vérification par e-mail est activée, veuillez consulter vos e-mails.)",
  },
  '로그아웃되었습니다.': {
    en: 'Signed out.',
    ja: 'ログアウトしました。',
    zh: '已登出。',
    fr: 'Déconnecté.',
  },
  '사용자 추가 코스가 Supabase에 저장되었습니다.': {
    en: 'The user-added course was saved to Supabase.',
    ja: 'ユーザー追加コースがSupabaseに保存されました。',
    zh: '用户添加的路线已保存到 Supabase。',
    fr: "Le parcours ajouté par l'utilisateur a été enregistré dans Supabase.",
  },
  '이 기기에는 저장했지만 Supabase 저장에 실패했습니다: {error}': {
    en: 'Saved on this device, but saving to Supabase failed: {error}',
    ja: 'このデバイスには保存しましたが、Supabaseへの保存に失敗しました: {error}',
    zh: '已保存到此设备，但保存到 Supabase 失败：{error}',
    fr: "Enregistré sur cet appareil, mais l'enregistrement dans Supabase a échoué : {error}",
  },
  '기기에는 저장했지만 Supabase 저장에 실패했습니다: {error}': {
    en: 'Saved on the device, but saving to Supabase failed: {error}',
    ja: 'デバイスには保存しましたが、Supabaseへの保存に失敗しました: {error}',
    zh: '已保存到设备，但保存到 Supabase 失败：{error}',
    fr: "Enregistré sur l'appareil, mais l'enregistrement dans Supabase a échoué : {error}",
  },
  '알 수 없는 오류': {
    en: 'Unknown error',
    ja: '不明なエラー',
    zh: '未知错误',
    fr: 'Erreur inconnue',
  },
  '관리자 계정으로 로그인해야 다른 기기에서도 사용자 추가 코스를 볼 수 있습니다.': {
    en: 'Sign in with an admin account to see user-added courses on other devices.',
    ja: '他のデバイスでもユーザー追加コースを見るには、管理者アカウントでログインする必要があります。',
    zh: '需以管理员账号登录，才能在其他设备上查看用户添加的路线。',
    fr: "Connectez-vous avec un compte administrateur pour voir les parcours ajoutés sur d'autres appareils.",
  },
  '나만의 코스 순서를 이 사용자에게 저장했습니다.': {
    en: 'Saved your custom course order for this user.',
    ja: 'あなた専用のコース順序をこのユーザーに保存しました。',
    zh: '已为此用户保存您的专属路线顺序。',
    fr: 'Ordre de parcours personnalisé enregistré pour cet utilisateur.',
  },
  '이 기기에 사용자 전용 코스 순서를 저장했습니다.': {
    en: 'Saved the user-specific course order on this device.',
    ja: 'このデバイスにユーザー専用のコース順序を保存しました。',
    zh: '已在此设备上保存用户专属路线顺序。',
    fr: "Ordre de parcours propre à l'utilisateur enregistré sur cet appareil.",
  },

  // GPS
  '위치 권한이 거부되어 가상 답사 시뮬레이션 좌표를 표시합니다.': {
    en: 'Location permission was denied, so virtual tour simulation coordinates are shown.',
    ja: '位置情報の許可が拒否されたため、仮想探訪シミュレーションの座標を表示しています。',
    zh: '位置权限被拒绝，正在显示虚拟探访模拟坐标。',
    fr: "L'autorisation de localisation a été refusée ; les coordonnées de simulation de visite virtuelle sont affichées.",
  },
  'GPS 신호를 수신하지 못했습니다.': {
    en: "Couldn't receive a GPS signal.",
    ja: 'GPS信号を受信できませんでした。',
    zh: '无法接收 GPS 信号。',
    fr: 'Impossible de recevoir le signal GPS.',
  },
  '현재 기기에서 GPS 신호를 가져올 수 없습니다. 시뮬레이션 모드를 이용해 주세요.': {
    en: "Can't get a GPS signal on this device. Please use simulation mode.",
    ja: '現在のデバイスではGPS信号を取得できません。シミュレーションモードをご利用ください。',
    zh: '当前设备无法获取 GPS 信号。请使用模拟模式。',
    fr: "Impossible d'obtenir un signal GPS sur cet appareil. Veuillez utiliser le mode simulation.",
  },

  // 음성 재생
  '기기에서 한국어 음성(TTS)을 재생할 수 없습니다. 기기 음량과 무음 모드를 확인해 주세요.': {
    en: "Can't play Korean voice (TTS) on this device. Please check the device volume and silent mode.",
    ja: 'デバイスで韓国語音声（TTS）を再生できません。デバイスの音量とサイレントモードを確認してください。',
    zh: '设备无法播放韩语语音（TTS）。请检查设备音量和静音模式。',
    fr: "Impossible de lire la voix coréenne (TTS) sur cet appareil. Vérifiez le volume et le mode silencieux.",
  },
  'Gemini 무료 티어 일일 음성 한도(10회)에 도달해 기기 음성으로 이어서 안내합니다.': {
    en: 'Reached the Gemini free-tier daily voice limit (10); continuing with the device voice.',
    ja: 'Gemini無料枠の1日の音声上限（10回）に達したため、デバイス音声で続けて案内します。',
    zh: '已达到 Gemini 免费版每日语音限额（10次），将使用设备语音继续讲解。',
    fr: "Limite quotidienne de voix du niveau gratuit Gemini atteinte (10) ; poursuite avec la voix de l'appareil.",
  },
  'API 키 인증에 실패했습니다. [기록·설정]에서 키를 확인해 주세요.': {
    en: 'API key authentication failed. Please check the key in [Notes & Settings].',
    ja: 'APIキーの認証に失敗しました。[記録・設定]でキーを確認してください。',
    zh: 'API 密钥认证失败。请在[记录·设置]中检查密钥。',
    fr: "Échec de l'authentification de la clé API. Vérifiez la clé dans [Notes et réglages].",
  },
  'AI 나레이션 연결이 원활하지 않아 기기 음성으로 재생합니다.': {
    en: "The AI narration connection isn't smooth, so playing with the device voice.",
    ja: 'AIナレーションの接続が不安定なため、デバイス音声で再生します。',
    zh: 'AI 解说连接不畅，正在使用设备语音播放。',
    fr: "La connexion à la narration IA n'est pas fluide ; lecture avec la voix de l'appareil.",
  },
  '음성 재생 중 오류가 발생했습니다.': {
    en: 'An error occurred during voice playback.',
    ja: '音声再生中にエラーが発生しました。',
    zh: '语音播放时发生错误。',
    fr: "Une erreur s'est produite pendant la lecture vocale.",
  },

  // 음성 다운로드·업로드
  '[기록·설정]에서 Gemini API 키를 먼저 저장해 주세요.': {
    en: 'Please save your Gemini API key first in [Notes & Settings].',
    ja: 'まず[記録・設定]でGemini APIキーを保存してください。',
    zh: '请先在[记录·设置]中保存 Gemini API 密钥。',
    fr: "Veuillez d'abord enregistrer votre clé API Gemini dans [Notes et réglages].",
  },
  '무료 API 일일 한도(하루 10회)에 도달해 {count}개까지 저장되었습니다. 나머지 구간은 기기 음성으로 재생됩니다.': {
    en: 'Reached the free API daily limit (10 per day); saved up to {count} items. The remaining segments will play with the device voice.',
    ja: '無料APIの1日の上限（1日10回）に達し、{count}件まで保存されました。残りの区間はデバイス音声で再生されます。',
    zh: '已达到免费 API 每日限额（每天10次），已保存 {count} 项。其余部分将使用设备语音播放。',
    fr: "Limite quotidienne de l'API gratuite atteinte (10 par jour) ; {count} éléments enregistrés. Les segments restants seront lus avec la voix de l'appareil.",
  },
  '{count}개 항목을 받지 못했습니다. API 키 또는 네트워크를 확인해 주세요.': {
    en: "Couldn't download {count} items. Please check your API key or network.",
    ja: '{count}件の項目を取得できませんでした。APIキーまたはネットワークを確認してください。',
    zh: '有 {count} 项未能下载。请检查 API 密钥或网络。',
    fr: 'Impossible de télécharger {count} éléments. Vérifiez votre clé API ou votre réseau.',
  },
  '관리자 계정으로 로그인해야 클라우드 음성을 업로드할 수 있습니다.': {
    en: 'Sign in with an admin account to upload cloud voice audio.',
    ja: 'クラウド音声をアップロードするには、管理者アカウントでログインする必要があります。',
    zh: '需以管理员账号登录才能上传云端语音。',
    fr: "Connectez-vous avec un compte administrateur pour téléverser l'audio vocal cloud.",
  },
  '무료 API 일일 한도에 도달해 {count}개까지 Supabase에 업로드되었습니다. 다음 날 이어서 업로드할 수 있습니다.': {
    en: 'Reached the free API daily limit; uploaded up to {count} items to Supabase. You can continue uploading tomorrow.',
    ja: '無料APIの1日の上限に達し、{count}件までSupabaseにアップロードされました。翌日に続きをアップロードできます。',
    zh: '已达到免费 API 每日限额，已向 Supabase 上传 {count} 项。次日可继续上传。',
    fr: 'Limite quotidienne de l’API gratuite atteinte ; {count} éléments téléversés dans Supabase. Vous pourrez continuer demain.',
  },
  '{count}개 항목 업로드에 실패했습니다. 네트워크 및 관리자 권한을 확인해 주세요.': {
    en: 'Failed to upload {count} items. Please check your network and admin permissions.',
    ja: '{count}件の項目のアップロードに失敗しました。ネットワークと管理者権限を確認してください。',
    zh: '有 {count} 项上传失败。请检查网络和管理员权限。',
    fr: "Échec du téléversement de {count} éléments. Vérifiez votre réseau et vos droits d'administrateur.",
  },
};

export default dict;
