// 앱 아이콘 PNG를 빌드 시점에 assets/icon-roof.svg에서 생성한다.
// 바이너리 PNG를 저장소에 푸시하지 않아도 배포본 아이콘이 항상 SVG 원본과 일치하게 하기 위함.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const svgPath = path.join(root, 'assets', 'icon-roof.svg');
const svg = fs.readFileSync(svgPath, 'utf8');

// 배경 사각형(첫 번째 <rect .../>)을 분리해 변형본을 만든다.
const bgRectMatch = svg.match(/<rect[^>]*\/>/);
if (!bgRectMatch) {
  console.error('icon-roof.svg에서 배경 rect를 찾지 못했습니다.');
  process.exit(1);
}
const bgRect = bgRectMatch[0];
const inner = svg
  .replace(/<svg[^>]*>/, '')
  .replace(/<\/svg>/, '')
  .replace(bgRect, '')
  .trim();

const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${body}</svg>`;

// Android adaptive 아이콘은 가장자리가 잘리므로 모티프를 중앙 안전영역(약 66%)에 넣는다.
const safeZone = (body) =>
  `<g transform="translate(174 174) scale(0.66)">${body}</g>`;

const variants = {
  // 전체 디자인 (크림 바탕 + 지붕선)
  full: svg,
  // adaptive foreground: 투명 바탕 + 안전영역 모티프
  foreground: wrap(safeZone(inner)),
  // adaptive monochrome: 단색 실루엣 + 안전영역
  monochrome: wrap(
    safeZone(inner.replaceAll('#2E4739', '#000000').replaceAll('#9E472A', '#000000')),
  ),
  // adaptive background: 크림 단색
  background: wrap(bgRect),
};

const targets = [
  // PWA / 웹 (expo export가 public/을 dist/로 복사하므로 export 전에 생성해야 한다)
  ['full', 'public/icon-192.png', 192],
  ['full', 'public/icon-512.png', 512],
  ['full', 'public/apple-touch-icon.png', 180],
  ['full', 'public/favicon.png', 192],
  // Expo 앱 아이콘 / 파비콘 / 스플래시
  ['full', 'assets/icon.png', 1024],
  ['full', 'assets/favicon.png', 192],
  ['full', 'assets/splash-icon.png', 1024],
  // Android adaptive 아이콘
  ['foreground', 'assets/android-icon-foreground.png', 1024],
  ['background', 'assets/android-icon-background.png', 1024],
  ['monochrome', 'assets/android-icon-monochrome.png', 1024],
];

for (const [variant, relPath, size] of targets) {
  const resvg = new Resvg(variants[variant], {
    fitTo: { mode: 'width', value: size },
  });
  const png = resvg.render().asPng();
  const outPath = path.join(root, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, png);
  console.log(`generated ${relPath} (${size}x${size}, ${variant})`);
}
