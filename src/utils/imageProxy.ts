import { Platform } from 'react-native';

/**
 * 원격 사진 리사이즈 프록시.
 *
 * 스팟·커버 사진은 네이버·위키미디어 등 외부 사이트 원본(평균 1MB)을
 * 핫링크하고 있어 첫 로딩 전송량의 대부분을 차지했다. Vercel 이미지
 * 최적화(`/_vercel/image`)를 경유하면 사용처별 너비로 줄이고 WebP로
 * 변환해 전송량이 80~90% 줄어든다. 허용 너비는 vercel.json의
 * `images.sizes`와 맞춰야 하며, 그 외 너비는 400이 된다.
 *
 * 자체 API 프록시 대신 Vercel 내장을 고른 이유: sharp 등 변환 서버를
 * 직접 운영·캐싱할 필요가 없고, CDN 캐시와 WebP 협상이 기본 제공된다.
 * 실패 시(한도 초과·원본 404 등) 호출 쪽 onError 폴백으로 원본을
 * 다시 시도하므로 사진이 사라지지는 않는다.
 */
export const IMAGE_WIDTHS = [160, 320, 480, 800, 1080] as const;
export type ImageWidth = (typeof IMAGE_WIDTHS)[number];

// 네이티브 앱에는 상대 경로가 없어 프로덕션 도메인의 프록시를 쓴다.
const PROXY_BASE =
  Platform.OS === 'web' ? '' : 'https://docent1.vercel.app';

export function optimizedImageUrl(
  url: string | undefined | null,
  width: ImageWidth
): string {
  if (!url) return '';
  // 로컬 개발 서버에는 /_vercel/image가 없어 원본을 그대로 쓴다.
  if (__DEV__) return url;
  if (!/^https?:\/\//i.test(url)) return url;
  if (url.includes('/_vercel/image')) return url;
  // 위키미디어 원본은 수십 MB인 경우가 있어(경복궁 19MB) Vercel 프록시가
  // 첫 변환 때 원본을 통째로 받느라 수 초 걸렸다. 위키미디어 자체
  // 썸네일(허용 너비 500·960px)로 바로 받으면 가볍고 빠르다.
  const wiki = url.match(
    /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/([0-9a-f]\/[0-9a-f]{2}\/([^/?#]+))$/i
  );
  if (wiki) {
    const thumbWidth = width <= 480 ? 500 : 960;
    return `${wiki[1]}/thumb/${wiki[2]}/${thumbWidth}px-${wiki[3]}`;
  }
  return `${PROXY_BASE}/_vercel/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
