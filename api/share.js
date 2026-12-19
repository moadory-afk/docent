// 코스 공유 링크: 카카오톡 등 미리보기(OG 태그)를 코스별로 내주고 앱으로 넘긴다.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://haahkptfgfkqyhazoqmu.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_V45drvESg44_5ZMtkt4X-Q_P5IB3hGI';

const SUPPORT_REGIONS = ['평창','영월','횡성','화천','제천','서천','태안','고창','강진','영광','해남','고흥','완도','영암','장흥','안동','영천','밀양','하동','합천','거창','남해','고성','산청','함양'];
const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async (req, res) => {
  const courseId = String((req.query && req.query.courseId) || '').slice(0, 80);
  // 초대/홈 공유: 경복궁 근정전 사진 카드가 미리보기로 뜬다.
  const INVITE_IMAGE = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg/1280px-Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg';
  let title = '우리 같이 걸을래요? · 나길동';
  let desc = '길동무가 들려주는 여행 이야기, 반값여행 지원금 정보까지 챙겨주는 나길동이에요.';
  let image = INVITE_IMAGE;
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
        try {
          const sr = await fetch(
            `${SUPABASE_URL}/rest/v1/heritage_spots?course_id=eq.${encodeURIComponent(courseId)}&select=name,order_num&order=order_num.asc`,
            { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
          );
          const spots = await sr.json();
          if (Array.isArray(spots)) {
            spotCount = spots.length;
            if (spots[0]?.name && spots[spots.length - 1]?.name) {
              const shortName = (n) => String(n).replace(/\([^)]*\)/g, '').trim().split(' ')[0];
              c.subtitle = `${shortName(spots[0].name)}에서 ${shortName(spots[spots.length - 1].name)}까지`;
            }
          }
        } catch {}
        const mins = Number(c.total_walk_minutes) || 0;
        const duration = mins >= 60
          ? `${Math.floor(mins / 60)}시간${mins % 60 ? ` ${mins % 60}분` : ''}`
          : mins ? `${mins}분` : '';
        const isSupport = SUPPORT_REGIONS.some(
          (r) => String(c.title || '').includes(r) || String(c.region || '').includes(r));
        const visit = [duration, spotCount ? `${spotCount}곳` : ''].filter(Boolean).join('·');
        const ending = isSupport && spotCount
          ? '여행도 하고 지원금도 받아요!'
          : '함께 여행해요!';
        const shortSub = c.subtitle && c.subtitle.length > 22 ? c.subtitle.slice(0, 22) + '…' : c.subtitle;
        desc = [shortSub, ending].filter(Boolean).join(' ') || desc;
        if (c.cover_image_url) image = c.cover_image_url;
      }
    } catch {}
  }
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
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="https://docent1.vercel.app/${courseId === 'invite' ? 'invite' : `share/${esc(courseId)}`}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta property="og:image:alt" content="경복궁 근정전">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)});</script>
<a href="${esc(target)}">${esc(title)} 열기</a></body></html>`);
};
