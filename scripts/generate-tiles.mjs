import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

// 지역·테마 타일 사진(960px JPG 합계 957KB)을 카드 표시 크기에 맞는
// 480px WebP로 변환한다(합계 약 149KB, -84%). 생성된 .webp는 바이너리라
// 저장소에 올리지 않고 빌드 때 만든다(아이콘 PNG와 같은 방식).
// 네이티브 빌드(EAS) 전에도 이 스크립트를 한 번 실행해야 한다.
const TILES = ['seoul', 'busan', 'gyeongju', 'jeolla'];
const dir = path.resolve('assets', 'tiles');

for (const name of TILES) {
  const src = path.join(dir, `${name}.jpg`);
  const dest = path.join(dir, `${name}.webp`);
  if (!fs.existsSync(src)) {
    console.error(`missing tile source: ${src}`);
    process.exit(1);
  }
  // 원본이 더 새것일 때만 다시 변환한다.
  if (
    fs.existsSync(dest) &&
    fs.statSync(dest).mtimeMs >= fs.statSync(src).mtimeMs
  ) {
    continue;
  }
  await sharp(src)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 72 })
    .toFile(dest);
  console.log(`generated ${path.relative(process.cwd(), dest)}`);
}
