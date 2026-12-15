// 코스 공유 링크: 카카오톡 등 미리보기(OG 태그)를 코스별로 내주고 앱으로 넘긴다.
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://haahkptfgfkqyhazoqmu.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_V45drvESg44_5ZMtkt4X-Q_P5IB3hGI';

const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async (req, res) => {
  const courseId = String((req.query && req.query.courseId) || '').slice(0, 80);
  let title = '나길동 - 문화유산 오디오 도슨트';
  let desc = '나의 길동무, 위치 기반으로 작동하는 대한민국 문화유산 답사 도슨트 앱';
  let image = 'https://docent1.vercel.app/icon-512.png';
  if (courseId) {
    try {
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/courses?id=eq.${encodeURIComponent(courseId)}&select=title,subtitle,cover_image_url`,
        { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
      );
      const rows = await r.json();
      if (Array.isArray(rows) && rows[0]) {
        title = `${rows[0].title} - 나길동`;
        desc = rows[0].subtitle || desc;
        if (rows[0].cover_image_url) image = rows[0].cover_image_url;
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
