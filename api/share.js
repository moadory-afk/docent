// 코스 공유 링크: 카카오톡 등 미리보기(OG 태그)를 코스별로 내주고 앱으로 넘긴다.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://haahkptfgfkqyhazoqmu.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_V45drvESg44_5ZMtkt4X-Q_P5IB3hGI';

const SUPPORT_REGIONS = ['평창','영월','횡성','화천','제천','서천','태안','고창','강진','영광','해남','고흥','완도','영암','장흥','안동','영천','밀양','하동','합천','거창','남해','고성','산청','함양'];
const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async (req, res) => {
  const courseId = String((req.query && req.query.courseId) || '').slice(0, 80);
  let title = '나길동 - 문화유산 오디오 도슨트';
  let desc = '나의 길동무, 위치 기반으로 작동하는 대한민국 문화유산 답사 도슨트 앱';
  let image = 'https://docent1.vercel.app/icon-512.png';
  if (courseId) {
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
  const target = courseId ? `/course-start?courseId=${encodeURIComponent(courseId)}` : '/';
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
<meta property="og:url" content="https://docent1.vercel.app/share/${esc(courseId)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(target)}">
</head><body><script>location.replace(${JSON.stringify(target)});</script>
<a href="${esc(target)}">${esc(title)} 열기</a></body></html>`);
};
