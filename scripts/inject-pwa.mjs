import fs from 'node:fs';
import path from 'node:path';

const indexPath = path.resolve('dist', 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('dist/index.html not found');
  process.exit(1);
}

let html = fs.readFileSync(indexPath, 'utf8');

// Ensure viewport-fit=cover and prevent accidental pinch-zoom in standalone app mode
html = html.replace(
  /<meta name="viewport" content="[^"]*"\s*\/?>/i,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />'
);
html = html.replace('<html lang="en">', '<html lang="ko">');
// 웹 문서 제목을 앱 이름으로 고정
html = html.replace(/<title>[^<]*<\/title>/i, '<title>나길동 · 길동무가 들려주는 여행 이야기</title>');

const pwaHead = `
    <meta name="description" content="길동무가 들려주는 여행 이야기, 반값여행 지원금 정보까지 챙겨주는 나길동이에요." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="나길동" />
    <meta property="og:title" content="우리 같이 걸을래요? · 나길동" />
    <meta property="og:description" content="길동무가 들려주는 여행 이야기, 반값여행 지원금 정보까지 챙겨주는 나길동이에요." />
    <meta property="og:image" content="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg/1280px-Front_view_of_the_Imperial_Throne_Hall_Geunjeongjeon_at_Gyeongbokgung_Palace_with_blue_sky_in_Seoul.jpg" />
    <meta property="og:image:alt" content="경복궁 근정전" />
    <meta property="og:url" content="https://docent1.vercel.app/invite" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="나길동" />
    <meta name="theme-color" content="#F4EFE6" />
    <script>
      // 선택된 글꼴 CSS를 JS 번들 실행 전에 미리 받는다. 기존에는
      // 번들 실행 -> useEffect -> @import -> woff2 순차 체인이라
      // 글꼴이 늦게 바뀌었다(FOUT). 목록은 src/app/_layout.tsx의
      // FONT_CSS와 맞춰야 한다.
      (function () {
        var PRETENDARD = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css';
        var FONT_CSS = {
          pretendard: [PRETENDARD],
          suit: ['https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css'],
          plex: ['https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap'],
          'noto-serif': [PRETENDARD, 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;700;900&display=swap'],
          'gowun-batang': [PRETENDARD, 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap'],
          'nanum-myeongjo': [PRETENDARD, 'https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;700;800&display=swap'],
          maruburi: [PRETENDARD, 'https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css']
        };
        var selected = 'pretendard';
        try { selected = localStorage.getItem('docent-font') || 'pretendard'; } catch (e) {}
        var urls = FONT_CSS[selected] || FONT_CSS.pretendard;
        var origins = {};
        urls.forEach(function (u) { origins[new URL(u).origin] = true; });
        // 구글 폰트 CSS가 가리키는 woff2 호스트도 미리 연결한다.
        if (origins['https://fonts.googleapis.com']) origins['https://fonts.gstatic.com'] = true;
        Object.keys(origins).forEach(function (origin) {
          var pre = document.createElement('link');
          pre.rel = 'preconnect';
          pre.href = origin;
          pre.crossOrigin = 'anonymous';
          document.head.appendChild(pre);
        });
        urls.forEach(function (u) {
          var link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = u;
          link.setAttribute('data-docent-font', '1');
          document.head.appendChild(link);
        });
      })();
    </script>
    <script>
      (function () {
        if (typeof window === 'undefined') return;
        window.__deferredInstallPrompt = null;
        window.addEventListener('beforeinstallprompt', function (e) {
          e.preventDefault();
          window.__deferredInstallPrompt = e;
          window.dispatchEvent(new Event('docent-install-ready'));
        });
        if ('serviceWorker' in navigator) {
          // 새 배포가 올라오면 열려 있던 PWA가 옛 번들을 계속 붙잡지 않게
          // 서비스워커 교체를 감지해 한 번만 새로고침한다. 첫 설치
          // (기존 컨트롤러 없음)에서는 새로고침하지 않는다.
          var hadController = !!navigator.serviceWorker.controller;
          var reloadingForUpdate = false;
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            if (!hadController || reloadingForUpdate) return;
            reloadingForUpdate = true;
            window.location.reload();
          });
          window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').then(function (registration) {
              registration.update().catch(function () {});
              document.addEventListener('visibilitychange', function () {
                if (document.visibilityState === 'visible') {
                  registration.update().catch(function () {});
                }
              });
            }).catch(function () {});
            // 사진 캐시가 저장 공간 압박으로 통째로 지워지지 않게
            // 영구 저장을 요청한다. 허용 여부는 브라우저가 정한다.
            if (navigator.storage && navigator.storage.persist) {
              navigator.storage.persist().catch(function () {});
            }
          });
        }
      })();
    </script>`;

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaHead}\n  </head>`);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Injected PWA manifest, meta tags, and SW registration into dist/index.html');
