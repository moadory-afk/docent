import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Image, Linking, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { applyFontSelection, CURRENT_FONT, FONT, FONT_OPTIONS, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, PageTitle, SegmentedControl } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';
import { LANGUAGE_OPTIONS, useLanguage } from '@/i18n';
import { optimizedImageUrl } from '@/utils/imageProxy';
import { formatRecordDate } from '@/utils/dateFormat';
import { courseDurationLabel } from '@/utils/courseDuration';
import { getSignedInUser, signOutAccount, type SignedInUser } from '@/services/auth';
import SupportVault from '@/components/SupportVault';
import ProfileButton from '@/components/ProfileButton';
import { deleteMemo, fetchMyMemos, updateMemo, type SpotMemo } from '@/services/spotMemos';

type BookStatus = 'inProgress' | 'planned' | 'completed';

const BOOK_STATUS_ORDER: Record<BookStatus, number> = { inProgress: 0, planned: 1, completed: 2 };

// 좌측 책갈피 탭 정의 — 진행 중(테라코타) / 예정(먹색 회색) / 완료(딥그린)
const BOOKMARKS: { status: BookStatus; label: string; color: string }[] = [
  { status: 'inProgress', label: '진행 중', color: THEME.accent },
  { status: 'planned', label: '예정', color: THEME.inkMuted },
  { status: 'completed', label: '완료', color: THEME.primary },
];

// 스탬프 도장 사진: 320px 썸네일 프록시 경유, 실패 시 원본 재시도.
function StampImage({ uri, planned }: { uri: string; planned: boolean }) {
  const [proxyFailed, setProxyFailed] = useState(false);
  return (
    <Image
      source={{ uri: proxyFailed ? uri : optimizedImageUrl(uri, 320) }}
      style={[styles.bookStampImage, planned ? ({ filter: 'grayscale(100%)', opacity: 0.55 } as any) : null]}
      resizeMode="cover"
      onError={() => setProxyFailed(true)}
    />
  );
}

// 동선 미니지도: 실제 스팟 좌표를 정규화해 단순화한 배경 위에 점·선으로 그린다.
// react-native-svg 없이 절대배치 View와 회전된 얇은 View(선)로 구현한다.
function RouteMiniMap({
  stops,
  stamps,
  width,
  height,
}: {
  stops: { id: string; order: number; name: string; coords?: { latitude: number; longitude: number } }[];
  stamps: Record<string, string>;
  width: number;
  height: number;
}) {
  const { t } = useLanguage();
  const valid = stops.filter((stop) => {
    const c = stop.coords;
    return (
      c != null &&
      Number.isFinite(c.latitude) &&
      Number.isFinite(c.longitude) &&
      Math.abs(c.latitude) <= 90 &&
      Math.abs(c.longitude) <= 180 &&
      !(c.latitude === 0 && c.longitude === 0)
    );
  });
  if (valid.length < 2 || width <= 0 || height <= 0) return null;

  const dot = valid.length > 10 ? 15 : 18;
  const pad = dot / 2 + 4;
  // 경도는 위도에 따라 실제 거리가 짧아지므로 cos(평균 위도)로 보정해 비율을 지킨다.
  const meanLat = valid.reduce((sum, stop) => sum + stop.coords!.latitude, 0) / valid.length;
  const lngScale = Math.max(0.2, Math.cos((meanLat * Math.PI) / 180));
  const raw = valid.map((stop) => ({
    stop,
    x: stop.coords!.longitude * lngScale,
    y: stop.coords!.latitude,
  }));
  const xs = raw.map((point) => point.x);
  const ys = raw.map((point) => point.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const scaleX = spanX > 0 ? (width - pad * 2) / spanX : Infinity;
  const scaleY = spanY > 0 ? (height - pad * 2) / spanY : Infinity;
  const scale = Math.min(scaleX, scaleY);
  const drawnWidth = spanX * (Number.isFinite(scale) ? scale : 0);
  const drawnHeight = spanY * (Number.isFinite(scale) ? scale : 0);
  const offsetX = (width - drawnWidth) / 2;
  const offsetY = (height - drawnHeight) / 2;
  const minX = Math.min(...xs);
  const maxY = Math.max(...ys);
  const points = raw.map((point) => ({
    stop: point.stop,
    // 위도는 위쪽이 북쪽이므로 y를 뒤집는다.
    x: offsetX + (point.x - minX) * (Number.isFinite(scale) ? scale : 0),
    y: offsetY + (maxY - point.y) * (Number.isFinite(scale) ? scale : 0),
  }));
  const first = valid[0];
  const last = valid[valid.length - 1];

  return (
    <View
      accessibilityLabel={t('{first}에서 {last}까지 동선', { first: first.name, last: last.name })}
    >
      <View style={[styles.routeMiniMap, { width, height }]}>
        {points.slice(1).map((point, index) => {
          const prev = points[index];
          const dx = point.x - prev.x;
          const dy = point.y - prev.y;
          const length = Math.hypot(dx, dy);
          if (length < 1) return null;
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          return (
            <View
              key={`line-${prev.stop.id}-${point.stop.id}`}
              pointerEvents="none"
              style={[
                styles.routeMiniMapLine,
                {
                  left: prev.x,
                  top: prev.y - 1,
                  width: length,
                  transform: [{ rotate: `${angle}deg` }],
                },
              ]}
            />
          );
        })}
        {points.map((point, index) => {
          const isLast = index === points.length - 1;
          const stamped = Boolean(stamps[point.stop.id]);
          return (
            <View
              key={point.stop.id}
              pointerEvents="none"
              style={[
                styles.routeMiniMapDot,
                {
                  width: dot,
                  height: dot,
                  borderRadius: dot / 2,
                  left: point.x - dot / 2,
                  top: point.y - dot / 2,
                  backgroundColor: isLast
                    ? THEME.accent
                    : stamped
                      ? THEME.primary
                      : THEME.card,
                  borderColor: isLast ? THEME.accent : THEME.primary,
                },
              ]}
            >
              <Text
                style={[
                  styles.routeMiniMapDotText,
                  { color: isLast || stamped ? THEME.onPrimary : THEME.ink },
                ]}
                numberOfLines={1}
              >
                {point.stop.order}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.routeMiniMapCaption} numberOfLines={1}>
        {`${first.name} → ${last.name}`}
      </Text>
    </View>
  );
}

export default function NotesAndSettingsScreen() {
  const { allCourses, stamps, notes, checkedItems, resetAllProgress, coursePlans, selectCourse } = useDocent();
  const { language, setLanguage, t } = useLanguage();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<'stampbook' | 'support'>(
    params.tab === 'support' ? 'support' : 'stampbook',
  );
  const [manageTab, setManageTab] = useState<'language' | 'account'>('language');
  const contentScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  // 헤더는 본문 위에 겹치므로, 본문 첫 내용이 헤더에 가려지지 않게
  // 실측한 헤더 높이만큼 스크롤 내용 상단 여백을 준다.
  const [headerHeight, setHeaderHeight] = useState(0);
  // 메뉴를 바꾸면 고정 메뉴 아래 내용만 맨 위부터 보여준다.
  useEffect(() => {
    contentScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab, manageTab]);
  // 글꼴 미리보기용 전체 폰트는 설정 탭을 열 때만 로드한다(첫 화면 속도).
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (document.getElementById('field-note-fonts-all')) return;
    const style = document.createElement('style');
    style.id = 'field-note-fonts-all';
    style.textContent = `
      @import url('https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css');
      @import url('https://hangeul.pstatic.net/hangeul_static/css/maru-buri.css');
      @import url('https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Sans+KR:wght@400;500;600;700&family=Nanum+Myeongjo:wght@400;700;800&family=Noto+Serif+KR:wght@400;600;700;900&display=swap');
    `;
    document.head.appendChild(style);
  }, [activeTab]);
  const [resetVisible, setResetVisible] = useState(false);
  const [fontVisible, setFontVisible] = useState(false);
  const [signedInUser, setSignedInUser] = useState<SignedInUser | null>(null);
  const [accountChecked, setAccountChecked] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountMessage, setAccountMessage] = useState<string | null>(null);
  useEffect(() => {
    return;
    let cancelled = false;
    getSignedInUser().then((user) => {
      if (cancelled) return;
      setSignedInUser(user);
      setAccountChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab, manageTab]);
  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setAccountMessage(null);
    const result = await signOutAccount();
    setSigningOut(false);
    if (!result.ok) {
      setAccountMessage(t(result.messageKey));
      return;
    }
    setSignedInUser(null);
    router.replace('/welcome');
  };
  const [bookPageIndex, setBookPageIndex] = useState(0);
  // 스탬프북 하단 현장 담벼락 메모: 내가 남긴 메모를 항상 보여준다(없으면 빈 안내).
  const [wallMemos, setWallMemos] = useState<SpotMemo[]>([]);
  const [wallLoaded, setWallLoaded] = useState(false);
  const [wallGuest, setWallGuest] = useState(false);
  const [wallEditingId, setWallEditingId] = useState<string | null>(null);
  const [wallEditDraft, setWallEditDraft] = useState('');
  const [wallSaving, setWallSaving] = useState(false);
  const [wallError, setWallError] = useState('');
  const [wallIndex, setWallIndex] = useState(0);
  const wallScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const wallIndexRef = useRef(0);
  const wallPausedUntilRef = useRef(0);
  const wallCardWidth = Math.min(280, Math.max(220, windowWidth - SPACE.lg * 2 - SPACE.xl));
  const wallCardStep = wallCardWidth + SPACE.sm;
  const goWallSlide = (index: number, animated = true) => {
    wallIndexRef.current = index;
    setWallIndex(index);
    wallScrollRef.current?.scrollTo({ x: index * wallCardStep, animated });
  };
  // 현장 담벼락 메모 자동 회전(4초). 수정 중이거나 손으로 만지면 잠시 멈춘다.
  useEffect(() => {
    if (wallMemos.length < 2 || wallEditingId) return;
    const timer = setInterval(() => {
      if (Date.now() < wallPausedUntilRef.current) return;
      goWallSlide((wallIndexRef.current + 1) % wallMemos.length);
    }, 4000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallMemos.length, wallEditingId]);
  const pauseWall = () => { wallPausedUntilRef.current = Date.now() + 8000; };
  const saveWallEdit = async (memo: SpotMemo) => {
    if (!wallEditDraft.trim() || wallSaving) return;
    setWallSaving(true);
    setWallError('');
    const result = await updateMemo(memo.id, wallEditDraft);
    setWallSaving(false);
    if (result.ok) {
      setWallMemos((prev) => prev.map((m) => m.id === memo.id ? { ...m, body: wallEditDraft.trim() } : m));
      setWallEditingId(null);
    } else {
      setWallError(t(result.messageKey));
    }
  };
  const deleteWallMemo = (memo: SpotMemo) => {
    const doDelete = async () => {
      setWallError('');
      const result = await deleteMemo(memo.id);
      if (!result.ok) setWallError(t(result.messageKey));
      if (result.ok) {
        setWallMemos((prev) => prev.filter((m) => m.id !== memo.id));
        if (wallEditingId === memo.id) setWallEditingId(null);
        wallIndexRef.current = 0; setWallIndex(0);
        wallScrollRef.current?.scrollTo({ x: 0, animated: false });
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(t('이 메모를 삭제할까요?'))) void doDelete();
    } else {
      Alert.alert(t('이 메모를 삭제할까요?'), '', [
        { text: t('취소'), style: 'cancel' },
        { text: t('삭제'), style: 'destructive', onPress: () => void doDelete() },
      ]);
    }
  };
  useEffect(() => {
    if (activeTab !== 'stampbook') return;
    let cancelled = false;
    Promise.all([fetchMyMemos(), getSignedInUser()]).then(([list, user]) => {
      if (cancelled) return;
      setWallMemos(list);
      setWallGuest(!user);
      setWallLoaded(true);
    }).catch(() => { if (!cancelled) setWallLoaded(true); });
    return () => { cancelled = true; };
  }, [activeTab]);
  const [flipping, setFlipping] = useState<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const flippingRef = useRef<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const [flipProgress] = useState(() => new Animated.Value(0));
  const flipProgressValue = useRef(0);
  const bookPageIndexRef = useRef(0);
  const courseCountRef = useRef(0);
  // 좌측 책갈피 탭이 튀어나올 자리(24)를 비워 둔다.
  const coverWidth = Math.min(windowWidth - SPACE.lg * 2 - 24, 432);
  const bookWidth = coverWidth - 3 * 2; // 얇은 표지 테두리(좌우 3) 제외한 펼친 면 너비
  const pageWidth = bookWidth / 2;
  // 책 높이: 왼쪽 페이지(제목·개요·진행·미니지도·캡션)가 잘리지 않는
  // 하한을 둔다. 예전 220 하한에서는 내용 합계가 넘어 미니지도가 잘렸다.
  const bookHeight = Math.max(264, Math.min(330, Math.round(bookWidth * 0.85)));
  const bookWidthRef = useRef(bookWidth);
  useEffect(() => { bookWidthRef.current = bookWidth; }, [bookWidth]);

  const allStops = allCourses.flatMap((bundle) => bundle.stops);
  const stampedList = allStops.filter((item) => stamps[item.id]);
  const notedList = allStops.filter((item) =>
    (notes[item.id] ?? '').trim().length > 0
  );
  const checkedCount = Object.values(checkedItems).filter(Boolean).length;

  // 스탬프북은 내 코스에 저장한(예정·완료) 코스만 대상으로 한다.
  const courseStatuses = allCourses
    .filter((bundle) => coursePlans[bundle.course.id] === 'planned' || coursePlans[bundle.course.id] === 'completed')
    .map((bundle, order) => {
      const total = bundle.stops.length;
      const done = bundle.stops.filter((stop) => stamps[stop.id]).length;
      const isCompleted = coursePlans[bundle.course.id] === 'completed' || (total > 0 && done >= total);
      const status: BookStatus = isCompleted ? 'completed' : done > 0 ? 'inProgress' : 'planned';
      return { bundle, total, done, status, order };
    })
    // 책갈피 구분이 보이도록 진행 중 → 예정 → 완료 순으로 묶는다.
    .sort((a, b) => BOOK_STATUS_ORDER[a.status] - BOOK_STATUS_ORDER[b.status] || a.order - b.order);

  const statusCounts = {
    inProgress: courseStatuses.filter((item) => item.status === 'inProgress').length,
    planned: courseStatuses.filter((item) => item.status === 'planned').length,
    completed: courseStatuses.filter((item) => item.status === 'completed').length,
  };
  const visibleIndex = Math.min(flipping ? flipping.to : bookPageIndex, Math.max(0, courseStatuses.length - 1));
  const currentStatus = courseStatuses[visibleIndex]?.status;

  // 책갈피 탭: 다른 구분이면 그 첫 페이지로, 같은 구분이면 다음 코스로 순환
  const jumpToStatus = (status: BookStatus) => {
    if (flippingRef.current) return;
    const indices = courseStatuses
      .map((item, index) => (item.status === status ? index : -1))
      .filter((index) => index >= 0);
    if (indices.length === 0) return;
    const next = indices.find((index) => index > bookPageIndex) ?? indices[0];
    setBookPageIndex(next);
  };


  // 메모·스탬프·시작/완료일 등 기록 날짜는 언어와 무관하게 '26/12/15' 형식.
  const formatStampDate = (value?: string) => formatRecordDate(value);

  const statusMeta = (status: string, color: string) =>
    status === 'completed'
      ? { label: t('완료'), color: resolveStampColor(color) }
      : status === 'inProgress'
        ? { label: t('진행 중'), color: THEME.accent }
        : { label: t('예정'), color: THEME.inkMuted };

  const renderLeftPage = ({ bundle, total, done, status }: (typeof courseStatuses)[number]) => {
    const stamp = bundle.course.stamp;
    const color = stamp?.color || THEME.primary;
    const meta = statusMeta(status, color);
    const dates = bundle.stops.map((stop) => stamps[stop.id]).filter(Boolean).sort();
    const progress = total > 0 ? Math.min(1, done / total) : 0;
    return (
      <View style={[styles.bookPage, styles.bookPageLeft, { height: bookHeight }]}>
        <Text style={[styles.bookCourseTitle, { color: THEME.accent, wordBreak: 'keep-all' } as any]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{bundle.course.title}</Text>
        <Text style={[styles.bookOverview, { wordBreak: 'keep-all' } as any]} numberOfLines={2}>{bundle.course.subtitle || bundle.course.region || t('코스 개요')}</Text>
        <View style={styles.bookDivider} />
        <Text style={styles.bookOverview} numberOfLines={2}>{bundle.course.region}{courseDurationLabel(bundle.course, t) ? ` · ${courseDurationLabel(bundle.course, t)}` : ''}{bundle.course.difficulty ? ` · ${t(bundle.course.difficulty)}` : ''}</Text>
        <View style={styles.bookProgressHead}>
          <Text style={styles.bookMeta}>{t('답사 스팟')}</Text>
          <Text style={styles.bookMetaValue}>{done}<Text style={styles.bookMetaTotal}> / {total}</Text></Text>
        </View>
        <View style={styles.bookProgressTrack}>
          <View style={[styles.bookProgressFill, { width: `${progress * 100}%`, backgroundColor: meta.color }]} />
        </View>
        <RouteMiniMap
          stops={bundle.stops}
          stamps={stamps}
          width={Math.max(80, pageWidth - SPACE.md - 20)}
          height={Math.max(44, Math.min(110, bookHeight - 214))}
        />
      </View>
    );
  };

  const renderRightPage = ({ bundle, status }: (typeof courseStatuses)[number], interactive = true) => {
    const dates = bundle.stops.map((stop) => stamps[stop.id]).filter(Boolean).sort();
    const stamp = bundle.course.stamp;
    const color = stamp?.color || THEME.primary;
    const meta = statusMeta(status, color);
    // 오른쪽 페이지는 스탬프만 크게 — 페이지 안에 들어가는 최대 크기로 중앙에 찍는다.
    const stampSize = Math.max(96, Math.min(pageWidth - SPACE.md * 2, bookHeight - SPACE.md * 2));
    const ringInset = Math.max(8, Math.round(stampSize * 0.07));
    const content = (
      <View
        style={[
          styles.bookStampRing,
          { width: stampSize, height: stampSize, borderColor: meta.color },
        ]}
      >
        <View
          style={[
            styles.bookStampInnerRing,
            { top: ringInset, right: ringInset, bottom: ringInset, left: ringInset, borderColor: meta.color },
          ]}
        />
        {stamp?.imageUrl ? (
          <StampImage uri={stamp.imageUrl} planned={status === 'planned'} />
        ) : (
          <Text style={[styles.bookStampIcon, { color: meta.color, fontSize: Math.round(stampSize * 0.42), lineHeight: Math.round(stampSize * 0.5) }]}>
            {stamp?.icon || '✦'}
          </Text>
        )}
      </View>
    );
    if (!interactive) return <View style={[styles.bookPage, styles.bookPageRight, { height: bookHeight }]}>        <View style={{ position: 'absolute', top: 10, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
          <View><Text style={styles.bookMeta}>{t('시작일')}</Text><Text style={styles.bookDateValue}>{dates.length ? formatStampDate(dates[0]) : '—'}</Text></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={styles.bookMeta}>{t('완료일')}</Text><Text style={styles.bookDateValue}>{status === 'completed' && dates.length ? formatStampDate(dates[dates.length - 1]) : '—'}</Text></View>
        </View>
{content}</View>;
    return (
      <Pressable
        style={({ pressed }) => [styles.bookPage, styles.bookPageRight, { height: bookHeight }, pressed && styles.pressed]}
        onPress={() => { selectCourse(bundle.course.id); router.push({ pathname: '/live', params: { mode: 'pocket', courseId: bundle.course.id } }); }}
        accessibilityLabel={t('{title} 코스 보기', { title: bundle.course.title })}
      >
                <View style={{ position: 'absolute', top: 10, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
          <View><Text style={styles.bookMeta}>{t('시작일')}</Text><Text style={styles.bookDateValue}>{dates.length ? formatStampDate(dates[0]) : '—'}</Text></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={styles.bookMeta}>{t('완료일')}</Text><Text style={styles.bookDateValue}>{status === 'completed' && dates.length ? formatStampDate(dates[dates.length - 1]) : '—'}</Text></View>
        </View>
        {content}
      </Pressable>
    );
  };

  const renderBookSpread = (item: (typeof courseStatuses)[number], interactive = true) => (
    <View style={styles.bookSpread}>
      {renderLeftPage(item)}
      {renderRightPage(item, interactive)}
      <View style={styles.bookSpineShadow} pointerEvents="none" />
      <View style={styles.bookSpineLine} pointerEvents="none" />
    </View>
  );

  const confirmReset = () => {
    setResetVisible(false);
    resetAllProgress();
  };

  useEffect(() => { bookPageIndexRef.current = bookPageIndex; }, [bookPageIndex]);
  useEffect(() => { courseCountRef.current = courseStatuses.length; }, [courseStatuses.length]);

  const setFlipState = (flip: { dir: 1 | -1; from: number; to: number } | null) => {
    flippingRef.current = flip;
    setFlipping(flip);
  };

  const animateFlipTo = (value: number, duration: number, done: () => void) => {
    Animated.timing(flipProgress, {
      toValue: value,
      duration,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished) done(); });
  };

  const completeFlip = (flip: { dir: 1 | -1; from: number; to: number }) => {
    const remaining = 1 - flipProgressValue.current;
    animateFlipTo(1, Math.max(180, remaining * 620), () => {
      setBookPageIndex(flip.to);
      flipProgress.setValue(0);
      flipProgressValue.current = 0;
      setFlipState(null);
    });
  };

  const cancelFlip = () => {
    animateFlipTo(0, Math.max(160, flipProgressValue.current * 420), () => {
      flipProgress.setValue(0);
      flipProgressValue.current = 0;
      setFlipState(null);
    });
  };

  const startFlip = (dir: 1 | -1) => {
    if (flippingRef.current) return;
    const to = bookPageIndex + dir;
    if (to < 0 || to >= courseStatuses.length) return;
    const flip = { dir, from: bookPageIndex, to };
    flipProgress.setValue(0);
    flipProgressValue.current = 0;
    setFlipState(flip);
    requestAnimationFrame(() => completeFlip(flip));
  };

  // PanResponder callbacks run on gestures, not during render; refs there are intentional.
  // eslint-disable-next-line react-hooks/refs
  const [bookPanResponder] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_evt, gesture) =>
      Math.abs(gesture.dx) > 10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25,
    onPanResponderMove: (_evt, gesture) => {
      const dir: 1 | -1 = gesture.dx < 0 ? 1 : -1;
      let flip = flippingRef.current;
      if (!flip) {
        const to = bookPageIndexRef.current + dir;
        if (to < 0 || to >= courseCountRef.current) return;
        flip = { dir, from: bookPageIndexRef.current, to };
        setFlipState(flip);
      }
      if (flip.dir !== dir) return;
      const value = Math.min(1, Math.abs(gesture.dx) / (bookWidthRef.current * 0.55));
      flipProgressValue.current = value;
      flipProgress.setValue(value);
    },
    onPanResponderRelease: (_evt, gesture) => {
      const flip = flippingRef.current;
      if (!flip) return;
      const velocityInDirection = flip.dir === 1 ? -gesture.vx : gesture.vx;
      if (flipProgressValue.current > 0.32 || velocityInDirection > 0.45) completeFlip(flip);
      else cancelFlip();
    },
    onPanResponderTerminate: () => { if (flippingRef.current) cancelFlip(); },
  }));

  const renderFlippingLeaf = () => {
    if (!flipping) return null;
    const fromItem = courseStatuses[flipping.from];
    const toItem = courseStatuses[flipping.to];
    if (!fromItem || !toItem) return null;
    const rotateY = flipProgress.interpolate({
      inputRange: [0, 1],
      outputRange: flipping.dir === 1 ? ['0deg', '-180deg'] : ['0deg', '180deg'],
    });
    const frontShade = flipProgress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.22, 0] });
    const backShade = flipProgress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.22, 0] });
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bookLeaf,
          {
            width: pageWidth,
            left: flipping.dir === 1 ? pageWidth : 0,
            transformOrigin: flipping.dir === 1 ? '0% 50%' : '100% 50%',
            transform: [{ perspective: 1400 }, { rotateY }],
          } as any,
        ]}
      >
        <View style={[styles.bookLeafFace, styles.bookLeafFront]}>
          {flipping.dir === 1 ? renderRightPage(fromItem, false) : renderLeftPage(fromItem)}
          <Animated.View style={[styles.bookLeafShade, { opacity: frontShade }]} />
        </View>
        <View style={[styles.bookLeafFace, styles.bookLeafBack]}>
          {flipping.dir === 1 ? renderLeftPage(toItem) : renderRightPage(toItem, false)}
          <Animated.View style={[styles.bookLeafShade, { opacity: backShade }]} />
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.screen}>
    {/* 제목·프로필·상단 탭은 별도 바가 아니라 본문 위에 겹친다.
        배경은 투명해 본문 배경이 프로필 위 화면 최상단까지 이어지고,
        스크롤하면 본문이 헤더 아래로 지나간다. 빈 영역 터치는 본문으로
        통과시키고, 제목 글자는 터치를 받지 않는다. */}
    <View
      pointerEvents="box-none"
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        if (h > 0) setHeaderHeight((prev) => (Math.abs(prev - h) > 1 ? h : prev));
      }}
      style={[styles.fixedHeader, { paddingTop: insets.top + SPACE.sm }]}
    >
      <View pointerEvents="box-none" style={[styles.pageHeader, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }]}>
        <View pointerEvents="none" style={{ flex: 1 }}>
          <PageTitle title={t('내 산책')} icon="notebook" />
          <Text style={styles.pageSubtitle}>{t('걸어온 길과 남긴 스탬프를 모아 봅니다.')}</Text>
        </View>
        <View style={styles.headerProfileWrap}>
          <ProfileButton />
        </View>
      </View>

      <SegmentedControl
        options={[
          { value: 'stampbook', label: t('스탬프북') },
          { value: 'support', label: t('지원금') },
                  ]}
        value={activeTab}
        onChange={setActiveTab}
      />

    </View>
    <ScrollView
      ref={contentScrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        // 첫 내용은 겹친 헤더 아래에서 시작하고, 스크롤하면 헤더
        // 뒤(화면 최상단까지)로 본문이 지나간다.
        { paddingTop: (headerHeight > 0 ? headerHeight : insets.top + 134) + SPACE.sm },
      ]}
      showsVerticalScrollIndicator={false}
    >

      {activeTab === 'stampbook' && (
        <>
          {courseStatuses.length > 0 ? (
            <View style={styles.bookWrap}>
              <View style={[styles.bookStage, { width: coverWidth + 24 }]}>
                {/* 좌측 책갈피 탭: 진행 중 / 예정 / 완료 */}
                <View style={[styles.bookmarkTabs, { height: bookHeight - 28 }]} pointerEvents="box-none">
                  {BOOKMARKS.map((mark) => {
                    const count = statusCounts[mark.status];
                    const active = currentStatus === mark.status;
                    const translatedLabel = t(mark.label);
                    // 라틴 문자(영어·프랑스어)는 글자 분해 대신 책등처럼 회전해 세로로 읽는다.
                    const latinLabel = language === 'en' || language === 'fr';
                    return (
                      <Pressable
                        key={mark.status}
                        onPress={() => jumpToStatus(mark.status)}
                        disabled={count === 0}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: count === 0 }}
                        accessibilityLabel={t(active ? '{label} 코스 {count}개, 현재 보는 중' : '{label} 코스 {count}개로 이동', { label: translatedLabel, count })}
                        style={({ pressed }) => [
                          styles.bookmarkTab,
                          { backgroundColor: mark.color },
                          active && styles.bookmarkTabActive,
                          count === 0 && styles.bookmarkTabEmpty,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={styles.bookmarkStitch} pointerEvents="none" />
                        {latinLabel ? (
                          <View style={styles.bookmarkLabelVerticalWrap}>
                            <Text style={[styles.bookmarkLabel, styles.bookmarkLabelRotated]} numberOfLines={1}>
                              {translatedLabel}
                            </Text>
                          </View>
                        ) : (
                          <Text style={styles.bookmarkLabel}>{translatedLabel.replace(' ', '').split('').join('\n')}</Text>
                        )}
                        <View style={styles.bookmarkCount}>
                          <Text style={[styles.bookmarkCountText, { color: mark.color }]}>{count}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              <View style={[styles.bookCover, { width: coverWidth }]} {...bookPanResponder.panHandlers}>
                <View style={[styles.bookInner, { width: bookWidth, height: bookHeight }]}>
                  {renderBookSpread(
                    courseStatuses[flipping ? flipping.to : bookPageIndex] || courseStatuses[0],
                    !flipping
                  )}
                  <View pointerEvents="none" style={{ position: 'absolute', top: 42, right: 12, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={styles.bookPageIndicator}>
                      {currentStatus ? `${t(BOOKMARKS.find((mark) => mark.status === currentStatus)?.label ?? '')} · ` : ''}
                      {visibleIndex + 1} / {courseStatuses.length}
                    </Text>
                  </View>
                  {flipping ? (
                    <Animated.View
                      pointerEvents="none"
                      style={[styles.bookBaseShade, { opacity: flipProgress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.16, 0] }) }]}
                    />
                  ) : null}
                  {renderFlippingLeaf()}
                </View>
              </View>
              </View>
              <View style={[styles.bookControls, { width: coverWidth + 24 }]}>
                <Pressable
                  style={({ pressed }) => [
                    styles.bookArrowButton,
                    bookPageIndex === 0 && styles.bookArrowDisabled,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => startFlip(-1)}
                  disabled={bookPageIndex === 0 || !!flipping}
                  accessibilityRole="button"
                  accessibilityLabel={t('이전 코스 페이지')}
                >
                  <Ionicons name="chevron-back" size={18} color={THEME.ink} />
                </Pressable>
                <View style={styles.bookIndicatorWrap}>
                  <View style={styles.bookIndicatorTrack}>
                    <View
                      style={[
                        styles.bookIndicatorFill,
                        { width: `${(((flipping ? flipping.to : bookPageIndex) + 1) / courseStatuses.length) * 100}%` },
                      ]}
                    />
                  </View>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.bookArrowButton,
                    bookPageIndex === courseStatuses.length - 1 && styles.bookArrowDisabled,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => startFlip(1)}
                  disabled={bookPageIndex === courseStatuses.length - 1 || !!flipping}
                  accessibilityRole="button"
                  accessibilityLabel={t('다음 코스 페이지')}
                >
                  <Ionicons name="chevron-forward" size={18} color={THEME.ink} />
                </Pressable>
              </View>
            </View>
          ) : (
            <EmptyState
              icon="book-outline"
              title={t('아직 펼칠 코스가 없어요')}
              message={t('내 코스에 담은 코스가 이곳에 스탬프북으로 모입니다.')}
            />
          )}
        <View style={styles.memoSection}>
          <Text style={styles.cardHeading}>{t('현장 담벼락 메모')}</Text>
          {wallError ? (
            <Text style={styles.wallErrorText} accessibilityLiveRegion="polite">{wallError}</Text>
          ) : null}
          {wallMemos.length > 0 ? (
            <>
            <ScrollView
              ref={wallScrollRef}
              horizontal
              snapToInterval={wallCardStep}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.memoRow}
              scrollEventThrottle={16}
              onTouchStart={pauseWall}
              onScrollBeginDrag={pauseWall}
              onMomentumScrollEnd={(e) => {
                const index = Math.min(wallMemos.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / wallCardStep)));
                wallIndexRef.current = index; setWallIndex(index);
              }}
            >
              {wallMemos.map((memo) => {
                const spot = allStops.find((item) => item.id === memo.spotId);
                const course = allCourses.find((bundle) => bundle.course.id === memo.courseId)?.course;
                const editing = wallEditingId === memo.id;
                return (
                  <View key={memo.id} style={[styles.memoCard, { width: wallCardWidth }]}>
                    <View style={styles.journalTop}>
                      <Text style={styles.journalName} numberOfLines={1}>
                        {spot ? spot.name : course?.title || t('현장 담벼락')}
                      </Text>
                      <Text style={styles.journalDate}>{formatStampDate(memo.createdAt)}</Text>
                      {!editing ? (
                        <>
                          <Pressable onPress={() => { pauseWall(); setWallEditingId(memo.id); setWallEditDraft(memo.body); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('메모 수정')}>
                            <Ionicons name="pencil-outline" size={17} color={THEME.inkMuted} />
                          </Pressable>
                          <Pressable onPress={() => deleteWallMemo(memo)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('메모 삭제')}>
                            <Ionicons name="trash-outline" size={17} color={THEME.danger} />
                          </Pressable>
                        </>
                      ) : null}
                    </View>
                    {course ? <Text style={styles.helperText} numberOfLines={1}>{course.title}</Text> : null}
                    {editing ? (
                      <>
                        <TextInput value={wallEditDraft} onChangeText={setWallEditDraft} multiline maxLength={500} autoFocus style={styles.wallEditInput} accessibilityLabel={t('메모 수정')} />
                        <View style={styles.wallEditActions}>
                          <Pressable onPress={() => setWallEditingId(null)} style={styles.wallEditBtn} accessibilityRole="button"><Text style={styles.wallEditBtnText}>{t('취소')}</Text></Pressable>
                          <Pressable onPress={() => void saveWallEdit(memo)} disabled={!wallEditDraft.trim() || wallSaving} style={[styles.wallEditBtn, styles.wallEditBtnSave, (!wallEditDraft.trim() || wallSaving) && styles.pressed]} accessibilityRole="button"><Text style={[styles.wallEditBtnText, styles.wallEditBtnSaveText]}>{t('저장')}</Text></Pressable>
                        </View>
                      </>
                    ) : (
                      <Pressable onPress={() => router.push(`/heritage/${memo.spotId}`)} accessibilityRole="button" accessibilityLabel={t('{name} 기록 보기', { name: spot?.name || memo.spotId })}>
                        <Text style={styles.journalNote} numberOfLines={6}>{memo.body}</Text>
                        <Text style={styles.helperText}>{`♥ ${memo.likeCount}`}</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>
            {wallMemos.length > 1 ? (
              <View style={styles.wallDots}>
                {wallMemos.map((memo, i) => (
                  <Pressable key={memo.id} onPress={() => { pauseWall(); goWallSlide(i); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${i + 1} / ${wallMemos.length}`}>
                    <View style={[styles.wallDot, i === wallIndex && styles.wallDotActive]} />
                  </Pressable>
                ))}
              </View>
            ) : null}
            </>
          ) : (
            <Text style={styles.helperText}>
              {!wallLoaded
                ? t('담벼락 메모를 불러오고 있어요.')
                : wallGuest
                  ? t('로그인하면 내가 담벼락에 남긴 메모가 여기에 모여요.')
                  : t('아직 담벼락에 남긴 메모가 없어요. 투어 플레이에서 스팟마다 메모를 남기면 여기에 모여요.')}
            </Text>
          )}
        </View>
        {notedList.length > 0 ? (
          <View style={styles.memoSection}>
            <Text style={styles.cardHeading}>{t('답사 메모')}</Text>
            <ScrollView
              horizontal
              snapToInterval={wallCardStep}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.memoRow}
            >
              {notedList.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => router.push(`/heritage/${item.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={t('{name} 기록 보기', { name: item.name })}
                  style={({ pressed }) => [styles.memoCard, { width: wallCardWidth }, pressed && styles.pressed]}
                >
                  <View style={styles.journalTop}>
                    <Text style={styles.journalName} numberOfLines={2}>{item.name}</Text>
                    {stamps[item.id] ? (
                      <Text style={styles.journalDate}>{formatStampDate(stamps[item.id])}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.journalNote} numberOfLines={6}>{notes[item.id]}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
        </>
      )}

      {activeTab === 'support' && <SupportVault />}
    </ScrollView>

      <Modal
        visible={resetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setResetVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet} accessibilityRole="alert">
            <Text style={styles.modalTitle}>{t('답사 기록을 초기화할까요?')}</Text>
            <Text style={styles.modalBody}>
              {t('저장된 스탬프, 체크리스트, 답사 메모가 모두 지워집니다. 지운 기록은 되돌릴 수 없어요.')}
            </Text>
            <View style={styles.modalActions}>
              <Button
                label={t('취소')}
                variant="outline"
                onPress={() => setResetVisible(false)}
                style={styles.modalActionBtn}
              />
              <Button
                label={t('초기화')}
                variant="danger"
                onPress={confirmReset}
                style={styles.modalActionBtn}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={fontVisible} transparent animationType="fade" onRequestClose={() => setFontVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, styles.fontModalSheet]}>
          <View style={styles.fontModalHead}>
            <Text style={styles.modalTitle}>{t('글꼴')}</Text>
            <Pressable onPress={() => setFontVisible(false)} accessibilityRole="button" accessibilityLabel={t('닫기')} style={({ pressed }) => pressed && styles.pressed}>
              <Ionicons name="close" size={22} color={THEME.inkMuted} />
            </Pressable>
          </View>
          <Text style={styles.helperText}>
            {t('앱 전체 제목과 본문에 적용됩니다. 고르면 화면이 새로고침돼요.')}
          </Text>
          <ScrollView style={styles.fontModalList} contentContainerStyle={styles.fontModalListContent} showsVerticalScrollIndicator={false}>
          {FONT_OPTIONS.map((option) => {
            const selected = option.id === CURRENT_FONT.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => {
                  if (!selected) applyFontSelection(option.id);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(
                  selected ? '글꼴 {label}, 현재 선택됨' : '글꼴 {label}',
                  { label: t(option.label) },
                )}
                style={({ pressed }) => [
                  styles.fontOption,
                  selected && styles.fontOptionSelected,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.fontOptionHead}>
                  <Text style={[styles.fontOptionLabel, { fontFamily: option.sans }]}>
                    {t(option.label)}
                  </Text>
                  {selected ? (
                    <View style={styles.fontCheck}>
                      <Ionicons name="checkmark" size={14} color={THEME.onPrimary} />
                    </View>
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.fontPreviewTitle,
                    { fontFamily: option.serif, fontWeight: option.headingWeight },
                  ]}
                >
                  불국사 심층 도보 답사
                </Text>
                <Text style={[styles.fontPreviewBody, { fontFamily: option.sans }]}>
                  천년 고찰의 돌계단 아래, 신라인의 시간을 천천히 걸어봅니다.
                </Text>
                <Text style={[styles.fontOptionDesc, { fontFamily: option.sans }]}>
                  {t(option.description)}
                </Text>
              </Pressable>
            );
          })}
          </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// 데이터로 들어온 스탬프 색 중 코발트·네이비 계열은 답사 노트 팔레트로 정리한다.
function resolveStampColor(color: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return THEME.primary;
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 0xff;
  const g = (value >> 8) & 0xff;
  const b = value & 0xff;
  if (b > r + 24 && b > g + 8) return THEME.primary;
  return color;
}
const styles = StyleSheet.create({
  pressed: { opacity: 0.82 },
  screen: { flex: 1, backgroundColor: THEME.bg },
  // 본문과 분리된 바가 아니다: 배경 없이 본문 위에 겹쳐, 본문 배경이
  // 프로필 위 화면 최상단까지 이어진다. 탭(세그먼트)은 자체 알약 배경,
  // 프로필은 딥그린 원이라 스크롤해 지나가는 본문 위에서도 읽힌다.
  fixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.sm,
    gap: SPACE.sm,
    // 완전 투명이면 스크롤 본문 글자가 제목·탭과 겹쳐 읽히지 않는다.
    // 종이 크림 반투명으로 본문 배경감은 유지하고 글자만 분리한다.
    backgroundColor: 'rgba(250, 246, 238, 0.94)',
  },
  headerProfileWrap: {
    borderRadius: 21,
    backgroundColor: THEME.primary,
    ...SHADOW.card,
  },
  // 스크롤 영역 자체가 화면 최상단부터 깔린다(헤더 뒤까지 본문 배경 확장).
  scroll: { flex: 1, backgroundColor: THEME.bg },
  content: {
    paddingHorizontal: SPACE.lg,
    // paddingTop은 겹친 헤더 실측 높이로 렌더에서 덮어쓴다.
    paddingTop: SPACE.sm,
    gap: SPACE.lg,
    paddingBottom: SPACE.xxl,
  },
  pageHeader: { gap: SPACE.xs },
  // 스크롤 본문이 헤더 아래로 지나갈 때도 읽히게 크림색 halo를 둔다.
  pageSubtitle: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    fontWeight: '600',
    color: THEME.ink,
    textShadowColor: 'rgba(250, 246, 238, 0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  cardGap: { gap: SPACE.md },
  cardHeading: { ...TYPE.title, fontFamily: FONT.serif, color: THEME.ink },
  bookHeader: { gap: 2 },
  bookTitle: { ...TYPE.heading, fontFamily: FONT.serif, color: THEME.ink },
  bookHint: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  bookWrap: { alignItems: 'center', gap: SPACE.md },
  bookStage: { position: 'relative', alignSelf: 'center' },
  // 좌측 책갈피 탭 묶음 — 표지 왼쪽 가장자리에 겹쳐 튀어나온다
  bookmarkTabs: {
    position: 'absolute',
    left: 0,
    top: 14,
    zIndex: 7,
    gap: SPACE.sm,
  },
  bookmarkTab: {
    width: 32,
    flex: 1,
    minHeight: 0,
    paddingVertical: 6,
    paddingLeft: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    borderWidth: 1,
    borderColor: THEME.gold,
    opacity: 0.62,
    ...SHADOW.card,
  },
  // 현재 구분의 책갈피는 더 길게 튀어나오고 또렷하다
  bookmarkTabActive: { width: 40, opacity: 1 },
  bookmarkTabEmpty: { opacity: 0.3 },
  // 책갈피 안쪽 금박 스티치 선
  bookmarkStitch: {
    position: 'absolute',
    top: 5,
    bottom: 5,
    left: 5,
    width: 0,
    borderLeftWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.gold,
    opacity: 0.8,
  },
  bookmarkLabel: {
    fontFamily: FONT.serif,
    fontSize: 12,
    lineHeight: 13,
    fontWeight: '700',
    textAlign: 'center',
    color: THEME.onPrimary,
  },
  // 라틴 문자 책갈피: 단어 단위 그대로 -90도 회전해 책등처럼 세로로 읽는다
  bookmarkLabelVerticalWrap: {
    flex: 1,
    minHeight: 0,
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkLabelRotated: {
    width: 88,
    flexShrink: 0,
    fontSize: 11,
    lineHeight: 14,
    transform: [{ rotate: '-90deg' }],
  },
  bookmarkCount: {
    minWidth: 18,
    height: 16,
    flexShrink: 0,
    paddingHorizontal: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkCountText: { fontFamily: FONT.sans, fontSize: 11, lineHeight: 14, fontWeight: '700' },
  // 표지: 딥그린 양장 + 얇은 금박 테두리 (외곽 프레임은 얇게)
  bookCover: {
    alignSelf: 'flex-end',
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: THEME.gold,
    paddingHorizontal: 3,
    paddingVertical: 4,
    ...SHADOW.floating,
  },
  bookInner: { position: 'relative', alignSelf: 'center' },
  bookSpread: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
    backgroundColor: THEME.card,
  },
  bookPage: {
    flex: 1,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
    backgroundColor: THEME.card,
    gap: SPACE.xs,
  },
  // 책등 그림자에 글자가 가려지지 않도록 안쪽 여백을 더 준다
  bookPageLeft: {
    borderTopLeftRadius: RADIUS.sm,
    borderBottomLeftRadius: RADIUS.sm,
    // 책등 그림자(16px)만큼 안쪽 여백, 바깥쪽은 좁혀 미니지도 폭 확보
    paddingRight: 20,
    paddingLeft: SPACE.md,
  },
  bookPageRight: {
    borderTopRightRadius: RADIUS.sm,
    borderBottomRightRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
  },
  bookSpineShadow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 16,
    marginLeft: -8,
    backgroundColor: THEME.scrim,
    opacity: 0.16,
  },
  bookSpineLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: THEME.gold,
    opacity: 0.65,
  },
  bookBaseShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: THEME.ink,
    borderRadius: RADIUS.sm,
    zIndex: 3,
  },
  bookLeaf: { position: 'absolute', top: 0, bottom: 0, zIndex: 6 },
  bookLeafFace: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backfaceVisibility: 'hidden',
    overflow: 'hidden',
    backgroundColor: THEME.card,
    ...SHADOW.floating,
  },
  bookLeafFront: {},
  bookLeafBack: { transform: [{ rotateY: '180deg' }] },
  bookLeafShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: THEME.ink,
  },
  bookKicker: {
    ...TYPE.caption,
    fontFamily: FONT.serif,
    fontWeight: '600',
    letterSpacing: 1.2,
    color: THEME.accent,
  },
  bookCourseTitle: { ...TYPE.heading, fontSize: 16, lineHeight: 22, fontFamily: FONT.serif, color: THEME.ink },
  bookOverview: { ...TYPE.body, fontSize: 12, lineHeight: 17, fontFamily: FONT.sans, color: THEME.inkMuted },
  bookDivider: { height: 1, backgroundColor: THEME.border, marginVertical: 2 },
  bookMeta: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '600', color: THEME.inkMuted },
  bookMetaValue: {
    ...TYPE.title,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: FONT.serif,
    letterSpacing: 0.4,
    color: THEME.ink,
  },
  bookMetaTotal: { ...TYPE.caption, fontFamily: FONT.serif, letterSpacing: 0.4, color: THEME.inkMuted },
  bookProgressHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  bookProgressTrack: {
    height: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.cardWarm,
    overflow: 'hidden',
  },
  bookProgressFill: { height: '100%', borderRadius: RADIUS.pill },
  routeMiniMap: {
    position: 'relative',
    alignSelf: 'center',
    marginTop: SPACE.xs,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primarySoft,
    overflow: 'hidden',
  },
  routeMiniMapLine: {
    position: 'absolute',
    height: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
    opacity: 0.65,
    transformOrigin: '0% 50%',
  },
  routeMiniMapDot: {
    position: 'absolute',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  routeMiniMapDotText: {
    fontFamily: FONT.sans,
    fontSize: 9,
    lineHeight: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  routeMiniMapCaption: {
    marginTop: SPACE.xs,
    fontFamily: FONT.sans,
    fontSize: 11,
    lineHeight: 14,
    color: THEME.inkMuted,
  },
  bookDateRow: { flexDirection: 'row', gap: SPACE.md, marginTop: 2 },
  bookDateCol: { flex: 1, gap: 2 },
  bookDateValue: { ...TYPE.record, fontSize: 12, lineHeight: 16, fontFamily: FONT.serif, color: THEME.ink },
  bookStatusPill: {
    alignSelf: 'flex-start',
    marginTop: 'auto',
    minHeight: 26,
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
  },
  bookStatusText: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    fontWeight: '600',
    color: THEME.onPrimary,
  },
  bookStampRing: {
    borderRadius: RADIUS.pill,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: THEME.card,
    transform: [{ rotate: '-4deg' }],
  },
  bookStampInnerRing: {
    position: 'absolute',
    borderRadius: RADIUS.pill,
    borderWidth: 2,
    borderStyle: 'dashed',
    opacity: 0.65,
    zIndex: 2,
  },
  bookStampImage: { width: '100%', height: '100%' },
  bookStampIcon: { fontFamily: FONT.serif },
  bookControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    alignSelf: 'center',
  },
  bookArrowButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW.card,
  },
  bookArrowDisabled: { opacity: 0.35 },
  bookIndicatorWrap: { flex: 1, alignItems: 'center', gap: SPACE.sm },
  bookPageIndicator: { ...TYPE.record, fontFamily: FONT.serif, color: THEME.inkMuted },
  bookIndicatorTrack: {
    width: 110,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
    overflow: 'hidden',
  },
  bookIndicatorFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: THEME.accent },
  statsRow: { flexDirection: 'row', gap: SPACE.md },
  statBox: {
    flex: 1,
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.md,
    paddingVertical: SPACE.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 2,
  },
  statValue: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    letterSpacing: 0.4,
    color: THEME.primary,
  },
  statLabel: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  journalList: { gap: SPACE.sm },
  memoSection: { gap: SPACE.sm, marginTop: SPACE.md },
  memoRow: { gap: SPACE.sm, paddingRight: SPACE.lg },
  memoCard: {
    backgroundColor: THEME.card, borderWidth: 1, borderColor: THEME.border,
    borderRadius: RADIUS.lg, padding: SPACE.md, gap: SPACE.sm,
  },
  wallDots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: SPACE.xs },
  wallDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: THEME.border },
  wallDotActive: { backgroundColor: THEME.primary, width: 14 },
  wallEditInput: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink, backgroundColor: THEME.bg, borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.md, padding: SPACE.sm, minHeight: 64, textAlignVertical: 'top' },
  wallEditActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACE.xs },
  wallEditBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.md, borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card },
  wallEditBtnSave: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  wallEditBtnText: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '800', color: THEME.inkMuted },
  wallEditBtnSaveText: { color: THEME.onPrimary },
  journalItem: {
    minHeight: 44,
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.md,
    padding: SPACE.md,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.xs,
  },
  journalTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  journalName: { ...TYPE.bodyStrong, fontFamily: FONT.sans, flex: 1, color: THEME.ink },
  journalDate: {
    ...TYPE.caption,
    fontFamily: FONT.serif,
    letterSpacing: 0.4,
    fontWeight: '600',
    color: THEME.accent,
  },
  journalNote: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  helperText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  wallErrorText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.danger, marginTop: SPACE.xs },
  accountError: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.danger },
  fontOption: {
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.bg,
    padding: SPACE.md,
    gap: SPACE.xs,
    minHeight: 44,
  },
  fontOptionSelected: { borderColor: THEME.primary, borderWidth: 2, backgroundColor: THEME.primarySoft },
  fontOptionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fontOptionLabel: { ...TYPE.caption, fontWeight: '700', color: THEME.primary },
  fontCheck: {
    width: 22,
    height: 22,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontPreviewTitle: { fontSize: 20, lineHeight: 28, letterSpacing: -0.4, color: THEME.ink },
  fontPreviewBody: { ...TYPE.body, color: THEME.inkMuted },
  fontOptionDesc: { ...TYPE.caption, color: THEME.inkLight },
  languageOptionLabel: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.ink },
  languageOptionMeta: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  languageOptionEnglish: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 56,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.bg,
    padding: SPACE.md,
  },
  adminRowText: { flex: 1, gap: 2 },
  adminRowTitle: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  adminRowDesc: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.danger,
    backgroundColor: THEME.dangerSoft,
  },
  resetBtnText: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.danger },
  modalBackdrop: {
    flex: 1,
    backgroundColor: THEME.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xl,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: SPACE.xl,
    gap: SPACE.md,
    ...SHADOW.floating,
  },
  modalTitle: { ...TYPE.heading, fontFamily: FONT.serif, color: THEME.ink },
  modalBody: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
  modalActions: { flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.xs },
  modalActionBtn: { flex: 1 },
  fontModalSheet: { maxWidth: 440, maxHeight: '85%' },
  fontModalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fontModalList: { flexGrow: 0 },
  fontModalListContent: { gap: SPACE.sm },
});
