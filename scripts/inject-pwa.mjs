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
html = html.replace(/<title>[^<]*<\/title>/i, '<title>나길동 · 문화유산 답사 도슨트</title>');

const pwaHead = `
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="나길동" />
    <meta name="theme-color" content="#F4EFE6" />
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
          window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').catch(function () {});
          });
        }
      })();
    </script>`;

if (!html.includes('rel="manifest"')) {
  html = html.replace('</head>', `${pwaHead}\n  </head>`);
}

fs.writeFileSync(indexPath, html, 'utf8');
console.log('Injected PWA manifest, meta tags, and SW registration into dist/index.html');
