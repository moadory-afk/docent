// 코스 공유 링크: 카카오톡 등 미리보기(OG 태그)를 코스별로 내주고 앱으로 넘긴다.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://haahkptfgfkqyhazoqmu.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_V45drvESg44_5ZMtkt4X-Q_P5IB3hGI';

const SUPPORT_REGIONS = ['평창','영월','횡성','화천','제천','서천','태안','고창','강진','영광','해남','고흥','완도','영암','장흥','안동','영천','밀양','하동','합천','거창','남해','고성','산청','함양'];
// BTS 코스는 앱 속 그래픽 타이포 커버가 대표 이미지다. DB 대표사진(일반
// 사진)으로 나가면 앱 화면과 달라, 자체 주소(api/og-image)로 그래픽을 낸다.
const BTS_COURSES = new Set(['bts-seoul', 'bts-daegu', 'bts-gwangju', 'bts-busan', 'bts-goyang', 'bts-busan-2']);
const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 주소에 겹친 슬래시(//)가 있으면 Vercel 이미지 프록시가 400을 낸다
// (해남 대흥사 대표사진 실측). 스킴 뒤를 빼고 하나로 줄인다.
const normalizeUrl = (url) => String(url || '').replace(/([^:])\/{2,}/g, '$1/');
// 카카오 스크래퍼는 외부 사이트 핫링크(차단·느린 응답·비표준 헤더)를
// 자주 실패해 카드 이미지가 빈칸이 된다. 자체 도메인의 Vercel 이미지
// 프록시로 800px로 줄여 내주면 스크랩이 안정적이고 용량도 작다.
const ogImageUrl = (url) => {
  if (!/^https?:\/\//i.test(String(url || ''))) return url;
  return `https://docent1.vercel.app/_vercel/image?url=${encodeURIComponent(normalizeUrl(url))}&w=800&q=75`;
};
// 대표사진이 있어도 프록시에서 안 열리면(원본 느림·차단 등) 카드는
// 빈칸이 된다. 2026-12-19 전수 확인: 102코스 중 고성 송학동 대표사진이
// 프록시에서 시간 초과, 3코스는 WebP로 변환돼 카카오 카드에서 빠질 수
// 있었다. 그래서 내보내기 전에 실제로 열리는지 확인하고, 안 열리거나
// WebP면 다음 스팟 사진으로 넘어간다. 확인 자체가 프록시 캐시를 데워
// 카카오 스크래퍼가 바로 가져갈 수 있게도 한다.
const checkImage = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const r = await fetch(ogImageUrl(url), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; KakaoTalkBot/1.0; +https://www.kakaocorp.com)',
        Accept: 'image/jpeg,image/png,image/gif,image/*',
      },
      signal: controller.signal,
    });
    const type = String(r.headers.get('content-type') || '').toLowerCase();
    try { await r.body?.cancel(); } catch {}
    if (!r.ok || !type.startsWith('image/')) return 'bad';
    return type.includes('webp') ? 'webp' : 'ok';
  } catch {
    return 'bad';
  } finally {
    clearTimeout(timer);
  }
};
// 후보를 순서대로 확인해 처음 열리는 JPEG·PNG를 고른다. 전부 WebP뿐이면
// 그중 첫째를, 전부 실패하면 빈 문자열(초대 이미지 폴백)을 돌려준다.
const pickImage = async (candidates) => {
  let firstWebp = '';
  for (const url of candidates.slice(0, 5)) {
    const result = await checkImage(url);
    if (result === 'ok') return url;
    if (result === 'webp' && !firstWebp) firstWebp = url;
  }
  return firstWebp;
};

module.exports = async (req, res) => {
  const courseId = String((req.query && req.query.courseId) || '').slice(0, 80);
  // 공유 URL의 버전 쿼리(?v=4)를 og:url에도 그대로 실어야 한다.
  // og:url이 버전 없는 옛 주소면 카카오 스크래퍼가 그 주소를
  // 정본으로 보고, 빈 이미지로 캐시된 옛 카드를 재사용한다.
  // vercel.json rewrite가 쿼리를 넘기지 않을 수도 있어, 버전이 없으면
  // 현재 공유 버전(4)으로 고정한다. 그래야 og:url이 옛 캐시 주소와 갈린다.
  const version = String((req.query && req.query.v) || '').replace(/[^0-9]/g, '').slice(0, 8) || '4';
  // 초대/홈 공유: 경복궁 근정전 사진 카드가 미리보기로 뜬다.
  const INVITE_IMAGE = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg/1280px-Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg';
  let title = '우리 같이 걸을래요? · 나길동';
  let desc = '길동무가 들려주는 여행 이야기, 반값여행 지원금 정보까지 챙겨주는 나길동이에요.';
  let image = INVITE_IMAGE;
  let imageAlt = '경복궁 근정전';
  if (courseId && courseId !== 'invite') {
    try {
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/courses?id=eq.${encodeURIComponent(courseId)}&select=title,subtitle,cover_image_url,region,difficulty,total_walk_minutes`,
        { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
      );
      const rows = await r.json();
      if (Array.isArray(rows) && rows[0]) {
        const c = rows[0];
        title = `"${c.title}" 길동무와 함께 걸어요`;
        // 간단한 코스정보: 부제 · 스팟 수 · 소요시간 · 강도
        let spotCount = 0;
        let spotImages = [];
        try {
          const sr = await fetch(
            `${SUPABASE_URL}/rest/v1/heritage_spots?course_id=eq.${encodeURIComponent(courseId)}&select=name,order_num,image_url&order=order_num.asc`,
            { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
          );
          const spots = await sr.json();
          if (Array.isArray(spots)) {
            spotCount = spots.length;
            spotImages = spots.map((s) => s.image_url).filter((u) => /^https?:\/\//i.test(String(u || '')));
            if (spots[0]?.name && spots[spots.length - 1]?.name) {
              // 첫 단어만 쓰면 '옛에서 경복궁까지'처럼 어색해진다. '옛·구'를
              // 떼고 짧은 첫 단어는 다음 단어까지 붙인다.
              const shortName = (n) => {
                const tokens = String(n).replace(/\([^)]*\)/g, '').trim().split(/\s+/).filter(Boolean);
                if (tokens[0] === '옛' || tokens[0] === '구') tokens.shift();
                if (!tokens.length) return '';
                return tokens[0].length <= 3 && tokens[1] ? `${tokens[0]} ${tokens[1]}` : tokens[0];
              };
              c.subtitle = `${shortName(spots[0].name)}에서 ${shortName(spots[spots.length - 1].name)}까지`;
            }
          }
        } catch {}
        const isSupport = SUPPORT_REGIONS.some(
          (r) => String(c.title || '').includes(r) || String(c.region || '').includes(r));
        const ending = isSupport && spotCount
          ? '여행도 하고 지원금도 받아요!'
          : '함께 여행해요!';
        const shortSub = c.subtitle && c.subtitle.length > 22 ? c.subtitle.slice(0, 22) + '…' : c.subtitle;
        desc = [shortSub, ending].filter(Boolean).join(' ') || desc;
        imageAlt = c.title || imageAlt;
        if (BTS_COURSES.has(courseId)) {
          image = `https://docent1.vercel.app/api/og-image?courseId=${encodeURIComponent(courseId)}`;
        } else {
          // 대표사진 → 스팟 사진 순으로, 실제로 열리는 첫 사진을 쓴다.
          const candidates = [...new Set([c.cover_image_url, ...spotImages].filter((u) => /^https?:\/\//i.test(String(u || ''))))];
          image = (await pickImage(candidates)) || INVITE_IMAGE;
        }
      }
    } catch {}
  }
  // BTS 그래픽은 자체 주소라 프록시를 거치지 않는다. 그 외 사진은 프록시로 낸다.
  const ogImage = image.includes('/api/og-image') ? image : ogImageUrl(image);
  const target = courseId && courseId !== 'invite' ? `/live?mode=pocket&courseId=${encodeURIComponent(courseId)}` : '/';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.status(200).send(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="나길동">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:secure_url" content="${esc(ogImage)}">
<meta property="og:url" content="https://docent1.vercel.app/${courseId === 'invite' ? 'invite' : `share/${esc(courseId)}${version ? `?v=${version}` : ''}`}">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)});</script>
<a href="${esc(target)}">${esc(title)} 열기</a></body></html>`);
};
