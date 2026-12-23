import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { BottomTabBar, Button, CoverImage, PageTitle, PhotoScrim, SectionTitle, SegmentedControl } from '@/components/ui';
import { DocentIcon } from '@/components/icons';
import { useDocent } from '@/context/DocentContext';
import {
  getCourseThemes,
  matchesOverseasPlace,
  normalizeRegionCategory,
  OVERSEAS_FILTERS,
  type OverseasPlace,
} from '@/data/courses';
import { isSupportCourse, supportPeriodFor, supportRegionName, SUPPORT_REGIONS } from '@/data/supportRegions';
import { EXHIBITIONS } from '@/data/exhibitions';
import { SUPPORT_HERO_IMAGE } from '../data/supportHero';
import { claimDueSupportRemindersForNotification, dueSupportReminders, loadSupportReminders, supportNotificationTag, type SupportReminder } from '@/services/supportReminder';
import { ensureWebPushSubscription, fetchServerNotifiedToday, markServerNotified, serverNotifiedKey, syncSupportReminderToServer } from '@/services/webPush';
import { formatDistance, getDistanceMeters } from '@/utils/geo';
import { optimizedImageUrl } from '@/utils/imageProxy';
import { useT } from '@/i18n';
import { getSignedInUser } from '@/services/auth';
import type { CourseInfo, HeritageCourseBundle } from '@/types/heritage';

const FALLBACK_COURSE_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

// 치수는 모듈 로드 시점에 고정하지 않는다. 회전·태블릿에서 히어로 비율이
// 벌어지고 풍경카드가 긴 띠가 되던 문제 — 렌더에서 useWindowDimensions로
// 계산하고 높이·폭에 상한을 둔다.
const HERO_GAP = SPACE.md;
const PHOTO_GAP = SPACE.sm;
function homeMetrics(windowWidth: number, windowHeight: number) {
  const contentWidth = Math.min(windowWidth, 640);
  const heroWidth = contentWidth - SPACE.lg * 2;
  return {
    HERO_WIDTH: heroWidth,
    HERO_HEIGHT: Math.max(248, Math.min(340, Math.round(windowHeight / 3))),
    HERO_INTERVAL: heroWidth + HERO_GAP,
    PHOTO_CARD_WIDTH: Math.min(420, Math.max(220, contentWidth - 60)),
  };
}

// 자동 넘김 간격은 6초 이상, 사용자가 만지면 한동안 멈춘다.
const AUTO_ADVANCE_MS = 7000;
const PAUSE_AFTER_TOUCH_MS = 12000;

const PHOTO_SPOT_LABELS = ['오늘의 풍경', '오늘의 문화유산', '사진으로 남길 자리'];

type BrowseTile = {
  key: string;
  label: string;
  regionFilter?: '서울·경기' | '경상' | '전라';
  themeFilter?: CourseInfo['theme'];
  overseasFilter?: OverseasPlace;
  // 해외 타일은 코스 대표사진 대신 도시를 바로 알아보는 랜드마크 스팟 사진을 쓴다.
  landmarkSpotId?: string;
  supportFilter?: boolean;
  // 실제 코스와의 일치도. 0이면 해당 지역·테마 코스가 아니다.
  matchScore: (course: CourseInfo) => number;
};

function courseHaystack(course: CourseInfo) {
  return `${course.id} ${course.title} ${course.region} ${course.regionCategory} ${getCourseThemes(course).join(' ')}`.toLowerCase();
}

function includesAny(haystack: string, aliases: string[]) {
  return aliases.some((alias) => haystack.includes(alias.toLowerCase()));
}

// 타일 사진은 정적 이미지를 쓰지 않는다. 불러온 실제 코스 중
// 해당 지역·테마를 대표하는 코스의 coverImageUrl을 골라 쓴다.
const REGION_TILES: BrowseTile[] = [
  {
    key: 'seoul',
    label: '서울·경기',
    regionFilter: '서울·경기',
    matchScore: (course) => {
      if (course.regionCategory === '서울·경기') return 100;
      return includesAny(courseHaystack(course), [
        '서울', '경기', '인천', '수원', '강화', '파주', 'seoul', 'gyeonggi', 'incheon', 'suwon',
      ])
        ? 80
        : 0;
    },
  },
  {
    key: 'busan',
    label: '부산·경상',
    regionFilter: '경상',
    matchScore: (course) => {
      const haystack = courseHaystack(course);
      if (includesAny(haystack, ['부산', 'busan'])) return 120;
      if (course.regionCategory === '경상') return 60;
      return includesAny(haystack, ['경상', '경남', '경북', 'gyeongsang']) ? 50 : 0;
    },
  },
  {
    key: 'gyeongju',
    label: '경주·신라',
    // 탐색 화면의 지역 분류는 '경상' 하나로 통일되어 있다.
    regionFilter: '경상',
    matchScore: (course) => {
      const haystack = courseHaystack(course);
      if (
        includesAny(haystack, [
          '경주', '신라', '불국사', 'gyeongju', 'silla', 'bulguksa',
        ])
      ) {
        return 120;
      }
      return course.regionCategory === '경상' ? 50 : 0;
    },
  },
  {
    key: 'jeolla',
    label: '전라·산사',
    regionFilter: '전라',
    matchScore: (course) => {
      if (course.regionCategory === '전라') return 100;
      return includesAny(courseHaystack(course), [
        '전라', '호남', '전남', '전북', '순천', '광주', '전주', 'jeolla', 'suncheon', 'gwangju', 'jeonju',
      ])
        ? 80
        : 0;
    },
  },
];

// 테마 타일은 새 테마 분류 8개. 옛 테마 코스는 정규화 매핑으로 잡힌다.
const THEME_TILES: BrowseTile[] = [
  {
    key: 'support-theme',
    label: '여행지원금',
    supportFilter: true,
    matchScore: (course: CourseInfo) => (isSupportCourse(course) ? 100 : 0),
  },
  ...(
  [
    '사찰·신앙',
    '역사·유적',
    '항구·바다',
    '마을·골목',
    '자연·산책',
    '근대·도시',
    '시장·먹거리',
    '야경·전망',
  ] as const
).map((theme) => ({
  key: theme,
  label: theme,
  themeFilter: theme,
  matchScore: (course: CourseInfo) =>
    getCourseThemes(course).includes(theme) ? 100 : 0,
})),
];

// 해외 타일은 국가·도시별(프랑스·파리 등). 판정은 courses.ts 키워드 표 재사용.
const OVERSEAS_LANDMARK_SPOT_IDS: Partial<Record<OverseasPlace, string>> = {
  '프랑스·파리': 'paris-eiffel-invalides-3', // 에펠탑
  '일본·오사카': 'osaka-castle-4', // 오사카성 천수각
  '일본·교토': 'kyoto-northwest-1', // 킨카쿠지 사리전
  '태국·방콕': 'bangkok-rattanakosin-6', // 왓아룬
  '베트남·푸꾸옥': 'phuquoc-south-2', // 선셋타운 시계탑
};

const OVERSEAS_TILES: BrowseTile[] = OVERSEAS_FILTERS.filter(
  (place): place is OverseasPlace => place !== '해외 전체'
).map((place) => ({
  key: place,
  label: place,
  overseasFilter: place,
  landmarkSpotId: OVERSEAS_LANDMARK_SPOT_IDS[place],
  matchScore: (course: CourseInfo) =>
    matchesOverseasPlace(course, place) ? 100 : 0,
}));

/**
 * 타일마다 대표 코스 이미지를 고른다.
 * 가능하면 타일끼리 같은 코스 사진을 겹쳐 쓰지 않고,
 * 맞는 실제 코스가 없으면 null을 반환해 엉뚱한 사진을 보여주지 않는다.
 */
function pickTileImages(
  tiles: BrowseTile[],
  bundles: HeritageCourseBundle[]
): Record<string, string | null> {
  const usedCourseIds = new Set<string>();
  const result: Record<string, string | null> = {};
  for (const tile of tiles) {
    const landmarkImageUrl = tile.landmarkSpotId
      ? bundles
          .flatMap((bundle) => bundle.stops)
          .find((spot) => spot.id === tile.landmarkSpotId)?.imageUrl
      : undefined;
    if (landmarkImageUrl) {
      result[tile.key] = landmarkImageUrl;
      continue;
    }
    const candidates = bundles
      .map((bundle, index) => ({ course: bundle.course, index, score: tile.matchScore(bundle.course) }))
      .filter(({ course, score }) => score > 0 && !!course.coverImageUrl)
      .sort((a, b) => b.score - a.score || a.index - b.index);
    const picked =
      candidates.find(({ course }) => !usedCourseIds.has(course.id)) ??
      candidates[0];
    if (picked) {
      usedCourseIds.add(picked.course.id);
      result[tile.key] = picked.course.coverImageUrl;
    } else {
      result[tile.key] = null;
    }
  }
  return result;
}

type PhotoSpotEntry = {
  courseId: string;
  courseTitle: string;
  regionKey: string;
  spot: HeritageCourseBundle['stops'][number];
};

/** 오늘 날짜(KST 기준, YYYY-MM-DD). 시간대 변환이 안 되면 기기 로컬 날짜로 폴백. */
function getKstDateKey(now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? '';
    const key = `${get('year')}-${get('month')}-${get('day')}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  } catch {
    // 아래 로컬 날짜 폴백으로 진행
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 문자열 시드 해시(FNV-1a). 같은 날짜면 항상 같은 값이라 하루 동안 고정된다. */
function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** 결정적 의사난수(mulberry32). 날짜 시드가 같으면 섞인 순서도 같다. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rand: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * '오늘의 풍경' 6개 선택.
 * - 사진 있는 스팟만 후보, 같은 스팟 중복 제외
 * - 날짜(KST)를 시드로 결정적 셔플: 같은 날 고정, 날짜가 바뀌면 교체
 * - 지역 분류별로 나눠 라운드로빈으로 뽑아 한 지역에 몰리지 않게 한다
 * - 같은 코스에서는 최대 1개(후보가 부족하면 단계적으로 완화),
 *   같은 사진 재사용도 먼저 피하고 부족할 때만 허용
 */
function pickDailyPhotoSpots(
  bundles: HeritageCourseBundle[],
  dateKey: string,
  count = 6
): PhotoSpotEntry[] {
  const seenSpotIds = new Set<string>();
  const candidates: PhotoSpotEntry[] = [];
  for (const bundle of bundles) {
    const regionKey = normalizeRegionCategory(
      bundle.course.regionCategory,
      bundle.course.region,
      bundle.course.title
    );
    for (const spot of bundle.stops) {
      if (!spot.imageUrl?.trim() || seenSpotIds.has(spot.id)) continue;
      seenSpotIds.add(spot.id);
      candidates.push({
        courseId: bundle.course.id,
        courseTitle: bundle.course.title,
        regionKey,
        spot,
      });
    }
  }
  if (candidates.length <= count) return candidates;

  const rand = mulberry32(hashSeed(`daily-photo-spots:${dateKey}`));
  const byRegion = new Map<string, PhotoSpotEntry[]>();
  for (const entry of candidates) {
    const group = byRegion.get(entry.regionKey) ?? [];
    group.push(entry);
    byRegion.set(entry.regionKey, group);
  }
  // 지역 순서와 지역 안 순서를 모두 날짜 시드로 섞는다.
  const queues = seededShuffle([...byRegion.keys()], rand).map((key) =>
    seededShuffle(byRegion.get(key) ?? [], rand)
  );

  const picked: PhotoSpotEntry[] = [];
  const usedSpotIds = new Set<string>();
  const usedCourseIds = new Set<string>();
  const usedImageUrls = new Set<string>();
  const passes = [
    { uniqueCourse: true, uniqueImage: true },
    { uniqueCourse: true, uniqueImage: false },
    { uniqueCourse: false, uniqueImage: false },
  ];
  for (const pass of passes) {
    let progressed = true;
    while (picked.length < count && progressed) {
      progressed = false;
      // 지역마다 한 바퀴에 1개씩 뽑아 지역이 고르게 섞이게 한다.
      for (const queue of queues) {
        if (picked.length >= count) break;
        const index = queue.findIndex(
          (entry) =>
            !usedSpotIds.has(entry.spot.id) &&
            (!pass.uniqueCourse || !usedCourseIds.has(entry.courseId)) &&
            (!pass.uniqueImage || !usedImageUrls.has(entry.spot.imageUrl))
        );
        if (index < 0) continue;
        const [entry] = queue.splice(index, 1);
        picked.push(entry);
        usedSpotIds.add(entry.spot.id);
        usedCourseIds.add(entry.courseId);
        usedImageUrls.add(entry.spot.imageUrl);
        progressed = true;
      }
    }
    if (picked.length >= count) break;
  }
  return picked;
}

export default function MainHomeScreen() {
  const t = useT();
  const [profileInitial, setProfileInitial] = useState('');
  const [profileAvatar, setProfileAvatar] = useState('');
  const [dueReminders, setDueReminders] = useState<SupportReminder[]>([]);
  useEffect(() => {
    getSignedInUser().then((u) => {
      const name = u?.displayName || u?.username || u?.email || '';
      setProfileInitial(name.trim().charAt(0).toUpperCase());
      setProfileAvatar(u?.avatarUrl || '');
    });
    loadSupportReminders().then((list) => {
      // 배너는 기한 구간 내내 보여주되, OS 알림은 하루 한 번만 띄운다.
      // 예전에는 표시 기록이 없어 앱을 열 때마다 푸시가 다시 떴다.
      setDueReminders(dueSupportReminders(list));
      // 웹푸시 도입 전에 만든 예약도 서버로 옮긴다. 권한이 이미 있으면
      // 구독도 조용히 확인한다(권한 요청은 여기서 하지 않는다).
      if (list.length) {
        list.forEach((r) => void syncSupportReminderToServer(r).catch(() => {}));
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          void ensureWebPushSubscription().catch(() => {});
        }
      }
      if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
      void (async () => {
        const todayStr = getKstDateKey();
        const claimed = await claimDueSupportRemindersForNotification(todayStr);
        if (claimed.length === 0) return;
        // 서버 크론이 오늘 이미 보낸 건 기기에서 또 띄우지 않는다.
        const serverNotified = await fetchServerNotifiedToday(todayStr);
        const toShow = claimed.filter((r) => !serverNotified.has(serverNotifiedKey(r)));
        for (const r of toShow) {
          const title = r.kind === 'settle' ? '반값여행 정산 알림' : '반값여행 신청 알림';
          const options: NotificationOptions = {
            body: r.kind === 'settle' ? `${r.region} 반값여행 정산 마감일이 ${r.applyDate}예요. 정산 신청을 확인하세요.` : `${r.region} ${r.courseTitle} 신청일이 ${r.applyDate}예요. 사전신청을 확인하세요.`,
            // 서버 푸시와 같은 태그라 겹쳐도 쌓이지 않고 교체된다.
            tag: supportNotificationTag(r),
            icon: '/icon-192.png',
            data: { url: `/live?mode=pocket&courseId=${encodeURIComponent(r.courseId)}` },
          };
          try {
            // 설치형 PWA(iOS 포함)는 서비스워커를 거쳐야 알림이 뜬다.
            const registration = 'serviceWorker' in navigator
              ? await navigator.serviceWorker.getRegistration()
              : undefined;
            if (registration) await registration.showNotification(title, options);
            else new Notification(title, options);
          } catch {
            try { new Notification(title, options); } catch { /* 배너로 대신 보인다 */ }
          }
        }
        // 기기에서 먼저 띄웠으면 서버에도 표시해 크론 중복 발송을 막는다.
        if (toShow.length) void markServerNotified(toShow, todayStr);
      })().catch(() => {});
    });
  }, []);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const { HERO_WIDTH, HERO_HEIGHT, HERO_INTERVAL, PHOTO_CARD_WIDTH } =
    homeMetrics(windowWidth, windowHeight);
  const [browseMode, setBrowseMode] = useState<'region' | 'theme' | 'overseas'>('region');
  const [activeSlide, setActiveSlide] = useState(0);
  const mainScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const photoSpotRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const [photoSpotSlide, setPhotoSpotSlide] = useState(0);
  const heroPausedUntilRef = useRef(0);
  const photoPausedUntilRef = useRef(0);
  const {
    allCourses,
    activeBundle,
    selectCourse,
    stamps,
    currentCoords,
    locationMode,
    gpsStatus,
    remoteCoursesError,
    syncCloudNow,
    cloudSyncing,
  } = useDocent();

  // 코스가 아직 안 왔으면 폴백 이미지를 보여주지 않는다.
  // 먼저 보였다가 실제 코스로 바뀌는 현상의 원인이었다.
  // 홈 히어로는 코스 하나가 아니라 시즌·대상 기획전 카드 5개다.
  const heroSlideCount = EXHIBITIONS.length;
  const exhibitionImage = (exhibition: (typeof EXHIBITIONS)[number]) =>
    exhibition.imageUrl ||
    (exhibition.kind === 'support'
      ? SUPPORT_HERO_IMAGE
      : allCourses.find((b) => b.course.id === exhibition.courseIds[0])?.course.coverImageUrl || '');

  const pauseHero = () => {
    heroPausedUntilRef.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  };
  const pausePhotoSpots = () => {
    photoPausedUntilRef.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  };

  // 화면 밖 슬라이드 이미지는 브라우저가 늦게 로드해 전환 순간 빈 카드가
  // 보인다. 기획전 히어로 이미지는 전부(7장) 코스가 도착하는 즉시 미리
  // 받아 둔다. 프록시 첫 변환이 수 초 걸리는 원본이 있어, 다음 1장만
  // 받으면 자동 넘김(7초)을 못 따라잡는 경우가 있었다.
  const heroImageUrls = useMemo(() => {
    const urls = new Set<string>();
    for (const exhibition of EXHIBITIONS) {
      const url = exhibitionImage(exhibition);
      if (url) urls.add(optimizedImageUrl(url, 800));
    }
    return [...urls];
    // exhibitionImage는 allCourses에 의존한다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allCourses]);
  useEffect(() => {
    for (const url of heroImageUrls) {
      void Image.prefetch(url).catch(() => undefined);
    }
  }, [heroImageUrls]);

  // 기획전 목록 썸네일(160 너비)을 홈이 뜬 뒤 미리 받아 둔다. 원본이
  // 큰 사진은 프록시 첫 변환이 수 초 걸려, 기획전에 들어가서야 받으면
  // 빈 썸네일이 오래 보인다. 첫 화면 사진과 대역폭을 다투지 않게
  // 잠시 늦춰서 받는다.
  const exhibitionThumbUrls = useMemo(() => {
    const urls = new Set<string>();
    for (const exhibition of EXHIBITIONS) {
      if (exhibition.kind !== 'courses') continue;
      for (const courseId of exhibition.courseIds.slice(0, 4)) {
        const cover = allCourses.find((b) => b.course.id === courseId)?.course.coverImageUrl;
        if (cover) urls.add(optimizedImageUrl(cover, 160));
      }
    }
    // 반값 기획전은 접수중 지역 코스부터 보이므로 그 첫 4개만 미리 받는다.
    const openRegions = SUPPORT_REGIONS.filter((r) => supportPeriodFor(r) === 'open');
    allCourses
      .filter((b) => isSupportCourse(b.course) && openRegions.includes(supportRegionName(b.course)))
      .slice(0, 4)
      .forEach((b) => {
        if (b.course.coverImageUrl) urls.add(optimizedImageUrl(b.course.coverImageUrl, 160));
      });
    return [...urls];
  }, [allCourses]);
  useEffect(() => {
    if (exhibitionThumbUrls.length === 0) return;
    const timer = setTimeout(() => {
      for (const url of exhibitionThumbUrls) {
        void Image.prefetch(url).catch(() => undefined);
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [exhibitionThumbUrls]);

  useEffect(() => {
    if (heroSlideCount < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < heroPausedUntilRef.current) return;
      setActiveSlide((current) => {
        const next = (current + 1) % heroSlideCount;
        carouselRef.current?.scrollTo({ x: next * HERO_INTERVAL, animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [heroSlideCount, HERO_INTERVAL]);

  // 내 답사 현황 카드: 진행 중 코스의 다음 스팟과 스탬프 도장 표시
  const activeStops = activeBundle.stops;
  const hasActiveCourse = allCourses.length > 0 && activeStops.length > 0;
  const activeStampedCount = activeStops.filter((stop) => stamps[stop.id]).length;
  const nextSpot = activeStops.find((stop) => !stamps[stop.id]);
  const courseCompleted =
    hasActiveCourse && activeStampedCount >= activeStops.length;
  // 거리는 실제 GPS가 잡혔을 때만 표시한다. 가상 위치 기준 거리는 오해를 준다.
  const nextSpotDistance =
    nextSpot && locationMode === 'gps' && gpsStatus === 'active'
      ? formatDistance(getDistanceMeters(currentCoords, nextSpot.coords))
      : null;

  // 오늘의 풍경: 날짜(KST) 시드로 매일 바뀌고 같은 날엔 고정되는 스팟 6개.
  const todayKey = getKstDateKey();
  const photoSpots = useMemo(
    () => pickDailyPhotoSpots(allCourses, todayKey),
    [allCourses, todayKey]
  );

  useEffect(() => {
    if (photoSpots.length < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < photoPausedUntilRef.current) return;
      setPhotoSpotSlide((current) => {
        const next = current + 1;
        if (next >= photoSpots.length) {
          photoSpotRef.current?.scrollTo({ x: 0, animated: false });
          return 0;
        }
        photoSpotRef.current?.scrollTo({
          x: next * (PHOTO_CARD_WIDTH + PHOTO_GAP),
          animated: true,
        });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [photoSpots.length, PHOTO_CARD_WIDTH]);

  const handleOpenCourse = (courseId: string) => {
    if (courseId && courseId !== 'loading') {
      selectCourse(courseId);
    }
    router.push({ pathname: '/live', params: { mode: 'pocket', courseId } });
  };

  const goToSlide = (index: number) => {
    pauseHero();
    const clamped = Math.max(0, Math.min(heroSlideCount - 1, index));
    setActiveSlide(clamped);
    carouselRef.current?.scrollTo({
      x: clamped * HERO_INTERVAL,
      animated: true,
    });
  };

  const tiles =
    browseMode === 'theme'
      ? THEME_TILES
      : browseMode === 'overseas'
        ? OVERSEAS_TILES
        : REGION_TILES;
  const tileImages = useMemo(
    () => pickTileImages(tiles, allCourses),
    [tiles, allCourses]
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        ref={mainScrollRef}
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.inner}>
          {/* 머리글 */}
          <View style={styles.topHeader}>
            <View style={styles.topHeaderText}>
              <PageTitle title="나길동" icon="home" />
              <Text style={styles.brandSub} numberOfLines={2}>{t('길동무가 들려주는 여행 이야기')}</Text>
            </View>
            <Pressable
              onPress={() => router.push('/profile')}
              accessibilityRole="button"
              accessibilityLabel={t('프로필')}
              style={({ pressed }) => [styles.profileCircle, pressed && styles.pressed]}
            >
              {profileAvatar ? (
                <Image source={{ uri: profileAvatar }} style={styles.profileAvatar} />
              ) : profileInitial ? (
                <Text style={styles.profileInitial}>{profileInitial}</Text>
              ) : (
                <Ionicons name="person-outline" size={20} color={THEME.onPrimary} />
              )}
            </Pressable>
          </View>

          {dueReminders.map((r) => (
            <Pressable
              key={`${r.courseId}-${r.kind || 'apply'}`}
              onPress={() => router.push({ pathname: '/live', params: { mode: 'pocket', courseId: r.courseId } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.reminderBanner, pressed && styles.pressed]}
            >
              <Ionicons name="notifications-outline" size={20} color={THEME.accent} />
              <Text style={styles.reminderBannerText}>
                {r.kind === 'settle'
                  ? t('{region} 반값여행 정산 마감일이 {date}예요. 정산 신청을 확인하세요.', { region: r.region, date: r.applyDate })
                  : t('{region} 반값여행 신청일이 {date}예요. 사전신청을 확인하세요.', { region: r.region, date: r.applyDate })}
              </Text>
            </Pressable>
          ))}

          {allCourses.length === 0 && remoteCoursesError ? (
            <View style={styles.dataErrorCard}>
              <View style={styles.dataErrorIcon}>
                <Ionicons
                  name="cloud-offline-outline"
                  size={22}
                  color={THEME.accent}
                />
              </View>
              <View style={styles.dataErrorBody}>
                <Text style={styles.dataErrorTitle}>
                  {t('답사 코스를 불러오지 못했습니다')}
                </Text>
                <Text style={styles.dataErrorMessage}>{remoteCoursesError}</Text>
                <Button
                  label={cloudSyncing ? t('확인 중') : t('다시 확인')}
                  icon="refresh"
                  disabled={cloudSyncing}
                  onPress={() => void syncCloudNow()}
                  style={styles.dataErrorRetry}
                />
              </View>
            </View>
          ) : null}

          {/* 기획전 히어로 */}
          <View style={styles.heroSection}>
            {allCourses.length === 0 ? (
              <View style={[styles.heroSkeleton, { height: HERO_HEIGHT }]}>
                <Text style={styles.heroSkeletonText}>{t('코스를 불러오는 중…')}</Text>
              </View>
            ) : (
            <View style={styles.carouselFrameWrap}>
              <ScrollView
                ref={carouselRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={HERO_INTERVAL}
                decelerationRate="fast"
                scrollEventThrottle={16}
                contentContainerStyle={styles.carouselContent}
                onTouchStart={pauseHero}
                onScrollBeginDrag={pauseHero}
                onScroll={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / HERO_INTERVAL
                  );
                  if (
                    idx >= 0 &&
                    idx < heroSlideCount &&
                    idx !== activeSlide
                  ) {
                    setActiveSlide(idx);
                  }
                }}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / HERO_INTERVAL
                  );
                  setActiveSlide(
                    Math.max(0, Math.min(heroSlideCount - 1, idx))
                  );
                }}
              >
                {EXHIBITIONS.map((exhibition) => {
                  const img = exhibitionImage(exhibition);
                  const isSupport = exhibition.kind === 'support';
                  return (
                    <Pressable
                      key={exhibition.id}
                      onPress={() =>
                        exhibition.kind === 'ad' && exhibition.linkUrl
                          ? router.push(exhibition.linkUrl as never)
                          : router.push({ pathname: '/exhibition', params: { id: exhibition.id } })
                      }
                      onPressIn={pauseHero}
                      accessibilityRole="button"
                      accessibilityLabel={t('{title} 기획전 열기', { title: t(exhibition.title) })}
                      style={({ pressed }) => [styles.featuredCard, { width: HERO_WIDTH, height: HERO_HEIGHT }, pressed && styles.pressed]}
                    >
                      <View style={styles.featuredBg}>
                        {img ? <CoverImage width={800} source={{ uri: img }} /> : null}
                        {!isSupport ? <PhotoScrim height="58%" /> : null}
                        <View style={styles.featuredContent}>
                          <View style={styles.popularBadge}>
                            <Ionicons name={isSupport ? 'ticket-outline' : 'leaf-outline'} size={14} color={THEME.onAccent} />
                            <Text style={styles.popularBadgeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t(exhibition.badge)}</Text>
                          </View>
                          <View style={styles.featuredBottom}>
                            <Text style={[styles.featuredTitle, isSupport && { color: '#9E472A' }]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.62} maxFontSizeMultiplier={1.15}>
                              {t(exhibition.title)}
                            </Text>
                            <Text style={[styles.featuredMeta, isSupport && { color: '#9E472A' }]} numberOfLines={2}>
                              {isSupport
                                ? t('현재 {n}곳 접수중', { n: SUPPORT_REGIONS.filter((r) => supportPeriodFor(r) === 'open').length })
                                : `${t(exhibition.subtitle)} · ${t('코스 {n}개', { n: exhibition.courseIds.length })}`}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {heroSlideCount > 1 ? (
                <>
                  <Pressable
                    onPress={() => goToSlide(activeSlide - 1)}
                    disabled={activeSlide === 0}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={t('이전 기획전')}
                    accessibilityState={{ disabled: activeSlide === 0 }}
                    style={({ pressed }) => [
                      styles.sideArrowBtn,
                      styles.sideArrowLeft,
                      activeSlide === 0 && styles.carouselNavBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="chevron-back"
                      size={20}
                      color={THEME.onPrimary}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => goToSlide(activeSlide + 1)}
                    disabled={activeSlide >= heroSlideCount - 1}
                    hitSlop={4}
                    accessibilityRole="button"
                    accessibilityLabel={t('다음 기획전')}
                    accessibilityState={{
                      disabled: activeSlide >= heroSlideCount - 1,
                    }}
                    style={({ pressed }) => [
                      styles.sideArrowBtn,
                      styles.sideArrowRight,
                      activeSlide >= heroSlideCount - 1 &&
                        styles.carouselNavBtnDisabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={THEME.onPrimary}
                    />
                  </Pressable>

                  <View style={styles.dotsRow} pointerEvents="none">
                    {Array.from({ length: heroSlideCount }).map((_, i) => (
                      <View
                        key={i}
                        style={[
                          styles.dot,
                          i === activeSlide
                            ? styles.dotActive
                            : styles.dotInactive,
                        ]}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </View>
            )}
          </View>

          {/* 코스 찾기 */}
          <View style={styles.section}>
            <View style={styles.sectionPad}>
              <SectionTitle
                title={t('코스 찾기')}
                icon="route"
                style={styles.homeSectionTitle}
                onTitlePress={() => router.push('/explore')}
                titleAccessibilityLabel={t('답사 코스 고르기')}
                right={
                  <SegmentedControl
                    compact
                    options={[
                      { value: 'region', label: t('지역') },
                      { value: 'theme', label: t('테마') },
                      { value: 'overseas', label: t('해외') },
                    ]}
                    value={browseMode}
                    onChange={setBrowseMode}
                  />
                }
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.regionScrollContent}
            >
              {browseMode === 'region' ? (
                <Pressable
                  onPress={() => router.push('/nearby')}
                  accessibilityRole="button"
                  accessibilityLabel={t('나의 주변, 가까운 문화유산 찾기')}
                  style={({ pressed }) => [
                    styles.nearbyTile,
                    pressed && styles.pressed,
                  ]}
                >
                  <DocentIcon
                    name="here"
                    size={30}
                    color={THEME.onPrimary}
                    accentColor={THEME.accentSoft}
                  />
                  <Text style={styles.nearbyTileLabel} numberOfLines={2}>{t('나의 주변')}</Text>
                </Pressable>
              ) : null}

              {tiles.map((tile) => (
                <Pressable
                  key={tile.key}
                  onPress={() =>
                    router.push({
                      pathname: '/explore',
                      params: tile.supportFilter
                        ? { support: '1' }
                        : tile.overseasFilter
                          ? { overseas: tile.overseasFilter }
                          : tile.regionFilter
                            ? { region: tile.regionFilter }
                            : { theme: tile.themeFilter },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={t('{label} 코스 보기', { label: t(tile.label) })}
                  style={({ pressed }) => [
                    styles.regionTile,
                    pressed && styles.pressed,
                  ]}
                >
                  {tileImages[tile.key] ? (
                    <>
                      <CoverImage
                        width={320}
                        source={{ uri: tileImages[tile.key] as string }}
                        style={tile.overseasFilter ? styles.overseasTileImage : undefined}
                      />
                      <PhotoScrim height={tile.overseasFilter ? '42%' : '58%'} />
                    </>
                  ) : null}
                  <View style={styles.regionLabelWrap}>
                    <Text style={[styles.regionLabel, tile.overseasFilter && styles.overseasRegionLabel]} numberOfLines={tile.overseasFilter ? 1 : 2} adjustsFontSizeToFit minimumFontScale={tile.overseasFilter ? 0.68 : 0.8}>{t(tile.label)}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* 내 답사 현황 */}
          <View style={styles.section}>
            <View style={styles.sectionPad}>
              <SectionTitle title={t('내 답사 현황')} icon="notebook" style={styles.homeSectionTitle} />
            </View>
            {hasActiveCourse ? (
              <Pressable
                onPress={() => handleOpenCourse(activeBundle.course.id)}
                accessibilityRole="button"
                accessibilityLabel={t(
                  courseCompleted
                    ? '완주한 코스 {title}, 스팟 {done}/{total}, 코스 시작 화면 열기'
                    : '진행 중인 코스 {title}, 스팟 {done}/{total}, 코스 시작 화면 열기',
                  {
                    title: activeBundle.course.title,
                    done: activeStampedCount,
                    total: activeStops.length,
                  }
                )}
                style={({ pressed }) => [
                  styles.statusCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.statusThumb}>
                  <CoverImage
                    width={160}
                    source={{
                      uri:
                        activeBundle.course.coverImageUrl ||
                        activeBundle.intro.imageUrl ||
                        FALLBACK_COURSE_IMAGE,
                    }}
                  />
                </View>
                <View style={styles.statusBody}>
                  <Text style={styles.resumeLabel}>
                    {courseCompleted ? t('완주한 코스') : t('진행 중인 코스')}
                  </Text>
                  <Text style={styles.resumeTitle} numberOfLines={1}>
                    {activeBundle.course.title}
                  </Text>
                  <View style={styles.nextSpotRow}>
                    <Ionicons
                      name="location-outline"
                      size={14}
                      color={THEME.accent}
                    />
                    <Text style={styles.nextSpotText} numberOfLines={1}>
                      {nextSpot
                        ? `${t('다음: {name}', { name: nextSpot.name })}${nextSpotDistance ? ` · ${nextSpotDistance}` : ''}`
                        : t('모든 스팟을 둘러봤어요')}
                    </Text>
                  </View>
                  <View
                    style={styles.stampRow}
                    accessibilityRole="progressbar"
                    accessibilityLabel={t('스팟 {done}/{total}', {
                      done: activeStampedCount,
                      total: activeStops.length,
                    })}
                  >
                    <View style={styles.stampDots}>
                      {activeStops.map((stop) => (
                        <View
                          key={stop.id}
                          style={[
                            styles.stampDot,
                            stamps[stop.id]
                              ? styles.stampDotDone
                              : styles.stampDotTodo,
                          ]}
                        />
                      ))}
                    </View>
                    <Text style={styles.stampCount}>
                      {t('스팟 {done}/{total}', {
                        done: activeStampedCount,
                        total: activeStops.length,
                      })}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={THEME.inkLight}
                />
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.push('/explore')}
                accessibilityRole="button"
                accessibilityLabel={t('답사 코스 고르기')}
                style={({ pressed }) => [
                  styles.statusCard,
                  styles.statusEmptyCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.statusEmptyIcon}>
                  <Ionicons
                    name="book-outline"
                    size={24}
                    color={THEME.primary}
                  />
                </View>
                <View style={styles.statusBody}>
                  <Text style={styles.resumeTitle} numberOfLines={1}>
                    {remoteCoursesError
                      ? t('아직 고른 코스가 없어요')
                      : t('코스를 불러오는 중…')}
                  </Text>
                  <Text style={styles.nextSpotText} numberOfLines={2}>
                    {t('마음에 드는 코스를 골라 첫 답사를 시작해 보세요')}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={THEME.inkLight}
                />
              </Pressable>
            )}
          </View>

          {/* 오늘의 풍경 */}
          {photoSpots.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionPad}>
                <SectionTitle title={t('오늘의 풍경')} icon="landscape" style={styles.homeSectionTitle} />
              </View>
              <View style={styles.photoSpotWrap}>
              <ScrollView
                ref={photoSpotRef}
                horizontal
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                contentContainerStyle={styles.photoSpotScroll}
                onTouchStart={pausePhotoSpots}
                onScrollBeginDrag={pausePhotoSpots}
                onMomentumScrollEnd={(event) => {
                  setPhotoSpotSlide(
                    Math.round(
                      event.nativeEvent.contentOffset.x /
                        (PHOTO_CARD_WIDTH + PHOTO_GAP)
                    ) % photoSpots.length
                  );
                }}
              >
                {[...photoSpots, ...photoSpots].map(
                  ({ courseTitle, spot }, index) => (
                    <Pressable
                      key={`${spot.id}-${index}`}
                      onPress={() => router.push(`/heritage/${spot.id}`)}
                      onPressIn={pausePhotoSpots}
                      accessibilityRole="button"
                      accessibilityLabel={t('{name} 자세히 보기', { name: spot.name })}
                      style={({ pressed }) => [
                        styles.photoSpotCard,
                        { width: PHOTO_CARD_WIDTH },
                        pressed && styles.pressed,
                      ]}
                    >
                      <View style={styles.photoSpotImage}>
                        <CoverImage
                          width={480}
                          source={{
                            uri: spot.imageUrl || FALLBACK_COURSE_IMAGE,
                          }}
                        />
                        <PhotoScrim height="60%" />
                        <View style={styles.photoSpotBadge}>
                          <Ionicons
                            name="camera-outline"
                            size={13}
                            color={THEME.onAccent}
                          />
                          <Text style={styles.photoSpotLabel}>
                            {t(
                              PHOTO_SPOT_LABELS[
                                index % PHOTO_SPOT_LABELS.length
                              ]
                            )}
                          </Text>
                        </View>
                        <View style={styles.photoSpotOverlay}>
                          <Text style={styles.photoSpotName} numberOfLines={2}>
                            {spot.name}
                          </Text>
                          <Text
                            style={styles.photoSpotCourse}
                            numberOfLines={2}
                          >
                            {courseTitle}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  )
                )}
              </ScrollView>
              {/* 자동 넘김 위치 표시 (읽기 전용) — 카드 안 하단 */}
              <View style={[styles.photoDotsRow, { width: PHOTO_CARD_WIDTH }]} pointerEvents="none">
                {photoSpots.map((entry, i) => (
                  <View
                    key={entry.spot.id}
                    style={[
                      styles.photoDot,
                      i === photoSpotSlide && styles.photoDotActive,
                    ]}
                  />
                ))}
              </View>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* 하단 메뉴: (tabs) 화면과 공용 BottomTabBar 공유 (높이 동일) */}
      <BottomTabBar
        active="home"
        onActivePress={() =>
          mainScrollRef.current?.scrollTo({ y: 0, animated: true })
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  safeArea: { flex: 1, backgroundColor: THEME.bg },
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingBottom: SPACE.lg, alignItems: 'center' },
  inner: { width: '100%', maxWidth: 640 },
  topHeader: {
    flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SPACE.md,
    paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, paddingBottom: SPACE.md,
  },
  topHeaderText: { flex: 1 },
  profileCircle: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: THEME.primary,
    alignItems: 'center', justifyContent: 'center', marginTop: 2,
    borderWidth: 2.5, borderColor: THEME.accent, overflow: 'hidden',
  },
  profileInitial: { color: THEME.onPrimary, fontSize: 18, fontWeight: '800', fontFamily: FONT.sans },
  profileAvatar: { width: 37, height: 37, borderRadius: 18.5 },
  reminderBanner: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.sm,
    marginHorizontal: SPACE.lg, marginBottom: SPACE.md, padding: SPACE.md,
    backgroundColor: THEME.goldSoft, borderRadius: RADIUS.lg,
  },
  reminderBannerText: { flex: 1, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  brandSub: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  dataErrorCard: {
    marginHorizontal: SPACE.lg,
    marginBottom: SPACE.lg,
    padding: SPACE.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    gap: SPACE.md,
  },
  dataErrorIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dataErrorBody: { flex: 1, gap: SPACE.sm },
  dataErrorTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  dataErrorMessage: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  dataErrorRetry: { alignSelf: 'flex-start' },
  heroSection: { marginBottom: SPACE.lg },
  heroSkeleton: {
    marginHorizontal: SPACE.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.card,
  },
  heroSkeletonText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.85,
  },
  carouselFrameWrap: { position: 'relative' },
  carouselContent: {
    paddingHorizontal: SPACE.lg,
    gap: HERO_GAP,
  },
  featuredCard: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    // 이미지가 아직 안 뜬 순간에도 크림색 빈 면이 보이지 않도록 딥그린 바탕.
    backgroundColor: THEME.primary,
    ...SHADOW.card,
  },
  featuredBg: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: THEME.primary,
  },
  featuredContent: {
    flex: 1,
    zIndex: 2,
    padding: SPACE.lg,
    paddingRight: 56,
    justifyContent: 'space-between',
  },
  popularBadge: {
    alignSelf: 'flex-start',
    maxWidth: '86%',
    backgroundColor: THEME.accent,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  popularBadgeText: {
    flexShrink: 1,
    minWidth: 0,
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  featuredBottom: { gap: SPACE.xs, paddingBottom: SPACE.md, maxHeight: '76%' },
  featuredTitle: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
  },
  featuredMeta: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  sideArrowBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sideArrowLeft: { left: SPACE.xl },
  sideArrowRight: { right: SPACE.xl },
  carouselNavBtnDisabled: { opacity: 0.35 },
  dotsRow: {
    position: 'absolute',
    bottom: SPACE.sm,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACE.xs + 2,
  },
  dot: { height: 6, borderRadius: RADIUS.pill },
  dotActive: { width: 16, backgroundColor: THEME.onPrimary },
  dotInactive: { width: 6, backgroundColor: THEME.onPrimary, opacity: 0.45 },
  // 홈 제목 아래 간격은 기본 12보다 좁게(6) 둬 본문이 바로 이어지게 한다
  homeSectionTitle: { marginBottom: 6 },
  section: { marginBottom: SPACE.lg, gap: 0 },
  sectionPad: { paddingHorizontal: SPACE.lg },
  regionScrollContent: { paddingHorizontal: SPACE.lg, gap: SPACE.md },
  nearbyTile: {
    width: 88,
    height: 92,
    borderRadius: RADIUS.lg,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    ...SHADOW.card,
  },
  nearbyTileLabel: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    textAlign: 'center',
    paddingHorizontal: SPACE.xs,
  },
  regionTile: {
    width: 88,
    height: 92,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    position: 'relative',
    // 대표 코스가 없을 때는 사진 대신 딥그린 바탕만 보여준다.
    backgroundColor: THEME.primary,
    ...SHADOW.card,
  },
  overseasTileImage: {
    // 작은 타일에서도 랜드마크가 먼저 보이도록 중심부를 조금 확대한다.
    transform: [{ scale: 1.16 }, { translateY: -4 }],
  },
  regionLabelWrap: {
    position: 'absolute',
    zIndex: 2,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: SPACE.sm,
    paddingHorizontal: SPACE.xs,
  },
  regionLabel: {
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
    textAlign: 'center',
  },
  overseasRegionLabel: {
    // '베트남·푸꾸옥'처럼 긴 이름도 한 줄로 들어가게 한다.
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.5,
  },
  // 내 답사 현황 A안: 커버 썸네일 + 다음 스팟 + 스탬프 도장, 카드 전체가 이어하기
  statusCard: {
    marginHorizontal: SPACE.lg,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    padding: SPACE.md,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    ...SHADOW.card,
  },
  statusThumb: {
    width: 76,
    height: 76,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: THEME.primarySoft,
  },
  statusBody: { flex: 1, gap: SPACE.xs },
  statusEmptyCard: { minHeight: 92 },
  statusEmptyIcon: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  resumeTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  nextSpotRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.xs },
  nextSpotText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    flexShrink: 1,
  },
  stampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginTop: SPACE.xs,
  },
  stampDots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    flexShrink: 1,
  },
  // 낙관 도장: 찍은 곳은 테라코타 채움, 남은 곳은 빈 테두리
  stampDot: { width: 13, height: 13, borderRadius: 4 },
  stampDotDone: { backgroundColor: THEME.accent },
  stampDotTodo: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  stampCount: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    flex: 1,
    textAlign: 'right',
  },
  photoSpotWrap: { position: 'relative' },
  photoSpotScroll: { paddingHorizontal: SPACE.lg, gap: PHOTO_GAP },
  photoSpotCard: {
    height: 148,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    backgroundColor: THEME.cardWarm,
    ...SHADOW.card,
  },
  photoSpotImage: { flex: 1, position: 'relative', overflow: 'hidden' },
  photoSpotOverlay: {
    flex: 1,
    zIndex: 2,
    justifyContent: 'flex-end',
    padding: SPACE.md,
    // 카드 안 하단 인디케이터와 글자가 겹치지 않게 아래 여백 확보
    paddingBottom: SPACE.xl,
    gap: SPACE.xs,
  },
  photoSpotBadge: {
    position: 'absolute',
    top: SPACE.md,
    right: SPACE.md,
    zIndex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
  },
  photoSpotLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  photoSpotName: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
  },
  photoSpotCourse: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  photoDotsRow: {
    position: 'absolute',
    bottom: SPACE.sm,
    left: SPACE.lg,
    zIndex: 3,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACE.xs + 2,
  },
  photoDot: {
    width: 6,
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.onPrimary,
    opacity: 0.45,
  },
  photoDotActive: { width: 16, opacity: 1 },
});
