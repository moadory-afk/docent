import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { applyFontSelection, CURRENT_FONT, FONT, FONT_OPTIONS, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, EmptyState, PageTitle, SegmentedControl } from '@/components/ui';
import { useDocent } from '@/context/DocentContext';
import { LANGUAGE_OPTIONS, useLanguage, type Language } from '@/i18n';
import { optimizedImageUrl } from '@/utils/imageProxy';
import { getSignedInUser, signOutAccount, type SignedInUser } from '@/services/auth';

type BookStatus = 'inProgress' | 'planned' | 'completed';

const BOOK_STATUS_ORDER: Record<BookStatus, number> = { inProgress: 0, planned: 1, completed: 2 };

// 좌측 책갈피 탭 정의 — 진행 중(테라코타) / 예정(먹색 회색) / 완료(딥그린)
const BOOKMARKS: { status: BookStatus; label: string; color: string }[] = [
  { status: 'inProgress', label: '진행 중', color: THEME.accent },
  { status: 'planned', label: '예정', color: THEME.inkMuted },
  { status: 'completed', label: '완료', color: THEME.primary },
];

// 스탬프 날짜 표기 로케일 — 선택 언어에 맞춘다.
const DATE_LOCALES: Record<Language, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
  fr: 'fr-FR',
};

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

export default function NotesAndSettingsScreen() {
  const { allCourses, stamps, notes, checkedItems, resetAllProgress, coursePlans, selectCourse } = useDocent();
  const { language, setLanguage, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'stampbook' | 'journal' | 'manage'>('stampbook');
  const [manageTab, setManageTab] = useState<'language' | 'account'>('language');
  const contentScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  // 메뉴를 바꾸면 고정 메뉴 아래 내용만 맨 위부터 보여준다.
  useEffect(() => {
    contentScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTab, manageTab]);
  // 글꼴 미리보기용 전체 폰트는 설정 탭을 열 때만 로드한다(첫 화면 속도).
  useEffect(() => {
    if (activeTab !== 'manage' || Platform.OS !== 'web' || typeof document === 'undefined') return;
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
    if (activeTab !== 'manage' || manageTab !== 'account') return;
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
  const [flipping, setFlipping] = useState<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const flippingRef = useRef<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const [flipProgress] = useState(() => new Animated.Value(0));
  const flipProgressValue = useRef(0);
  const bookPageIndexRef = useRef(0);
  const courseCountRef = useRef(0);
  const { width: windowWidth } = useWindowDimensions();
  // 좌측 책갈피 탭이 튀어나올 자리(24)를 비워 둔다.
  const coverWidth = Math.min(windowWidth - SPACE.lg * 2 - 24, 432);
  const bookWidth = coverWidth - 3 * 2; // 얇은 표지 테두리(좌우 3) 제외한 펼친 면 너비
  const pageWidth = bookWidth / 2;
  // 실제 책 비율: 한 페이지 1:1.48(신국판) → 펼친 면 높이 ≈ 너비 × 0.74
  const bookHeight = Math.max(220, Math.min(320, Math.round(bookWidth * 0.74)));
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


  const formatStampDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(DATE_LOCALES[language]);
  };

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
        <Text style={styles.bookKicker}>{t('코스 기록')}</Text>
        <Text style={[styles.bookCourseTitle, { wordBreak: 'keep-all' } as any]} numberOfLines={2}>{bundle.course.title}</Text>
        <Text style={[styles.bookOverview, { wordBreak: 'keep-all' } as any]} numberOfLines={2}>{bundle.course.subtitle || bundle.course.region || t('코스 개요')}</Text>
        <View style={styles.bookDivider} />
        <View style={styles.bookProgressHead}>
          <Text style={styles.bookMeta}>{t('답사 스팟')}</Text>
          <Text style={styles.bookMetaValue}>{done}<Text style={styles.bookMetaTotal}> / {total}</Text></Text>
        </View>
        <View style={styles.bookProgressTrack}>
          <View style={[styles.bookProgressFill, { width: `${progress * 100}%`, backgroundColor: meta.color }]} />
        </View>
        <View style={styles.bookDateRow}>
          <View style={styles.bookDateCol}>
            <Text style={styles.bookMeta}>{t('시작일')}</Text>
            <Text style={styles.bookDateValue}>{dates.length ? formatStampDate(dates[0]) : '—'}</Text>
          </View>
          <View style={styles.bookDateCol}>
            <Text style={styles.bookMeta}>{t('완료일')}</Text>
            <Text style={styles.bookDateValue}>{status === 'completed' && dates.length ? formatStampDate(dates[dates.length - 1]) : '—'}</Text>
          </View>
        </View>
        <View style={[styles.bookStatusPill, { backgroundColor: meta.color }]}>
          <Text style={styles.bookStatusText}>{meta.label}</Text>
        </View>
      </View>
    );
  };

  const renderRightPage = ({ bundle, status }: (typeof courseStatuses)[number], interactive = true) => {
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
    if (!interactive) return <View style={[styles.bookPage, styles.bookPageRight, { height: bookHeight }]}>{content}</View>;
    return (
      <Pressable
        style={({ pressed }) => [styles.bookPage, styles.bookPageRight, { height: bookHeight }, pressed && styles.pressed]}
        onPress={() => { selectCourse(bundle.course.id); router.push({ pathname: '/course-start', params: { courseId: bundle.course.id } }); }}
        accessibilityLabel={t('{title} 코스 보기', { title: bundle.course.title })}
      >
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
    <SafeAreaView style={styles.screen} edges={['top']}>
    {/* 메뉴바 위(제목·상단 탭)는 고정하고, 아래 내용만 스크롤한다. */}
    <View style={styles.fixedHeader}>
      <View style={styles.pageHeader}>
        <PageTitle title={t('내 산책')} icon="notebook" />
        <Text style={styles.pageSubtitle}>{t('걸어온 길과 남긴 스탬프를 모아 봅니다.')}</Text>
      </View>

      <SegmentedControl
        options={[
          { value: 'stampbook', label: t('스탬프북') },
          { value: 'journal', label: t('답사 기록') },
          { value: 'manage', label: t('설정') },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'manage' && (
        <SegmentedControl
          options={[
            { value: 'language', label: t('언어') },
            { value: 'account', label: t('계정') },
          ]}
          value={manageTab}
          onChange={setManageTab}
        />
      )}
    </View>
    <ScrollView
      ref={contentScrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >

      {activeTab === 'stampbook' && (
        <>
          <View style={styles.bookHeader}>
            <Text style={styles.bookTitle}>{t('코스 스탬프북')}</Text>
            <Text style={styles.bookHint}>{t('왼쪽 책갈피로 진행 중·예정·완료를 오가거나, 페이지를 끌어 넘겨보세요.')}</Text>
          </View>
          {courseStatuses.length > 0 ? (
            <View style={styles.bookWrap}>
              <View style={[styles.bookStage, { width: coverWidth + 24 }]}>
                {/* 좌측 책갈피 탭: 진행 중 / 예정 / 완료 */}
                <View style={styles.bookmarkTabs} pointerEvents="box-none">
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
                  <Text style={styles.bookPageIndicator}>
                    {currentStatus ? `${t(BOOKMARKS.find((mark) => mark.status === currentStatus)?.label ?? '')} · ` : ''}
                    {visibleIndex + 1} / {courseStatuses.length}
                  </Text>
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
        <Card style={styles.cardGap}>
          <Text style={styles.cardHeading}>{t('기록 관리')}</Text>
          <Text style={styles.helperText}>
            {t('이 기기에 저장된 스탬프, 체크, 답사 메모를 관리합니다.')}
          </Text>
          <Pressable
            onPress={() => setResetVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('스탬프, 체크, 메모 초기화')}
            style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}
          >
            <Ionicons name="trash-outline" size={18} color={THEME.danger} />
            <Text style={styles.resetBtnText}>{t('스탬프 · 체크 · 메모 초기화')}</Text>
          </Pressable>
        </Card>
        </>
      )}

      {activeTab === 'journal' && (
        <Card style={styles.cardGap}>
          <Text style={styles.cardHeading}>{t('답사 기록')}</Text>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stampedList.length}</Text>
              <Text style={styles.statLabel}>{t('방문 스탬프')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{checkedCount}</Text>
              <Text style={styles.statLabel}>{t('감상 포인트')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{notedList.length}</Text>
              <Text style={styles.statLabel}>{t('답사 메모')}</Text>
            </View>
          </View>
          {stampedList.length === 0 && notedList.length === 0 ? (
            <EmptyState
              icon="leaf-outline"
              title={t('아직 남긴 기록이 없어요')}
              message={t('코스를 걸으며 스탬프와 메모를 남겨 보세요.')}
            />
          ) : (
            <View style={styles.journalList}>
              {allStops
                .filter((item) => stamps[item.id] || (notes[item.id] ?? '').trim())
                .map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(`/heritage/${item.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={t('{name} 기록 보기', { name: item.name })}
                    style={({ pressed }) => [styles.journalItem, pressed && styles.pressed]}
                  >
                    <View style={styles.journalTop}>
                      <Text style={styles.journalName}>
                        {item.order}. {item.name}
                      </Text>
                      {stamps[item.id] ? (
                        <Text style={styles.journalDate}>{formatStampDate(stamps[item.id])}</Text>
                      ) : null}
                    </View>
                    {(notes[item.id] ?? '').trim().length > 0 && (
                      <Text style={styles.journalNote}>{notes[item.id]}</Text>
                    )}
                  </Pressable>
                ))}
            </View>
          )}
        </Card>
      )}

      {activeTab === 'manage' && (
        <>
        {manageTab === 'language' && (
        <Card style={styles.cardGap}>
          <Text style={styles.cardHeading}>{t('언어')}</Text>
          <Text style={styles.helperText}>
            {t('앱 화면 문구의 언어를 바꿉니다. 해설 음성은 코스 데이터 언어를 따릅니다.')}
          </Text>
          {LANGUAGE_OPTIONS.map((option) => {
            const selected = option.code === language;
            return (
              <Pressable
                key={option.code}
                onPress={() => {
                  if (!selected) setLanguage(option.code);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(
                  selected ? '언어 {label}, 현재 선택됨' : '언어 {label}',
                  { label: option.label },
                )}
                style={({ pressed }) => [
                  styles.fontOption,
                  selected && styles.fontOptionSelected,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.fontOptionHead}>
                  {/* 언어 이름은 번역하지 않고 그 언어의 표기 그대로 보여준다. */}
                  <Text style={styles.languageOptionLabel}>{option.label}</Text>
                  <View style={styles.languageOptionMeta}>
                    {option.englishLabel !== option.label ? (
                      <Text style={styles.languageOptionEnglish}>{option.englishLabel}</Text>
                    ) : null}
                    {selected ? (
                      <View style={styles.fontCheck}>
                        <Ionicons name="checkmark" size={14} color={THEME.onPrimary} />
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
          <Pressable
            onPress={() => setFontVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('글꼴 선택 열기')}
            style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
          >
            <Ionicons name="text-outline" size={20} color={THEME.primary} />
            <View style={styles.adminRowText}>
              <Text style={styles.adminRowTitle}>{t('글꼴')}</Text>
              <Text style={styles.adminRowDesc}>{t(CURRENT_FONT.label)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
          </Pressable>
        </Card>
        )}
        {manageTab === 'account' && (
        <Card style={styles.cardGap}>
          <Text style={styles.cardHeading}>{t('계정')}</Text>
          {signedInUser ? (
            <>
              <Text style={styles.helperText}>
                {t('{name}님으로 로그인되어 있어요', {
                  name: signedInUser.displayName || signedInUser.username || signedInUser.email,
                })}
              </Text>
              {signedInUser.displayName && (signedInUser.username || signedInUser.email) ? (
                <Text style={styles.helperText}>
                  {signedInUser.username || signedInUser.email}
                </Text>
              ) : null}
              <Text style={styles.helperText}>
                {t('로그아웃하면 이 기기에서 로그인 정보가 지워져요.')}
              </Text>
              {accountMessage ? (
                <Text style={styles.accountError}>{accountMessage}</Text>
              ) : null}
              <Pressable
                onPress={handleSignOut}
                disabled={signingOut}
                accessibilityRole="button"
                accessibilityLabel={t('로그아웃')}
                style={({ pressed }) => [styles.resetBtn, pressed && styles.pressed]}
              >
                <Ionicons name="log-out-outline" size={18} color={THEME.danger} />
                <Text style={styles.resetBtnText}>
                  {signingOut ? t('로그아웃 중…') : t('로그아웃')}
                </Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.helperText}>
                {accountChecked
                  ? t('로그인하면 스탬프와 내 코스를 안전하게 보관할 수 있어요.')
                  : t('로그인 정보를 확인하고 있어요.')}
              </Text>
              <Pressable
                onPress={() => router.push('/auth?mode=login')}
                accessibilityRole="button"
                accessibilityLabel={t('로그인')}
                style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
              >
                <Ionicons name="person-outline" size={20} color={THEME.primary} />
                <View style={styles.adminRowText}>
                  <Text style={styles.adminRowTitle}>{t('로그인')}</Text>
                  <Text style={styles.adminRowDesc}>{t('이미 계정이 있어요')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
              </Pressable>
              <Pressable
                onPress={() => router.push('/auth?mode=signup')}
                accessibilityRole="button"
                accessibilityLabel={t('회원가입')}
                style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
              >
                <Ionicons name="person-add-outline" size={20} color={THEME.primary} />
                <View style={styles.adminRowText}>
                  <Text style={styles.adminRowTitle}>{t('회원가입')}</Text>
                  <Text style={styles.adminRowDesc}>{t('스탬프와 내 코스를 안전하게 보관해요')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
              </Pressable>
            </>
          )}
        </Card>
        )}
        {manageTab === 'account' && (
        <Card style={styles.cardGap}>
          <Text style={styles.cardHeading}>{t('관리자')}</Text>
          <Text style={styles.helperText}>
            {t('코스 등록과 TTS 스튜디오는 관리자용입니다. 스튜디오는 비밀번호로 보호돼요.')}
          </Text>
          <Pressable
            onPress={() => router.push('/admin/add-course')}
            accessibilityRole="button"
            accessibilityLabel={t('새 답사 코스 등록 열기')}
            style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
          >
            <Ionicons name="add-circle-outline" size={20} color={THEME.primary} />
            <View style={styles.adminRowText}>
              <Text style={styles.adminRowTitle}>{t('새 답사 코스 등록')}</Text>
              <Text style={styles.adminRowDesc}>{t('앱 안에서 코스와 스팟을 등록합니다.')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
          </Pressable>
          <Pressable
            onPress={() => {
              const studioUrl = 'https://docent1.vercel.app/studio/';
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.open(studioUrl, '_blank', 'noopener,noreferrer');
              } else {
                void Linking.openURL(studioUrl);
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={t('TTS 스튜디오 열기, 새 창')}
            style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
          >
            <Ionicons name="mic-outline" size={20} color={THEME.primary} />
            <View style={styles.adminRowText}>
              <Text style={styles.adminRowTitle}>{t('코스 빌더 · TTS 스튜디오')}</Text>
              <Text style={styles.adminRowDesc}>{t('어느 PC에서든 docent1.vercel.app/studio 로 접속할 수 있어요.')}</Text>
            </View>
            <Ionicons name="open-outline" size={18} color={THEME.inkMuted} />
          </Pressable>
        </Card>
        )}
        </>
      )}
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
                  불국사 심층 도보 탐방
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
    </SafeAreaView>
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
  // 제목·메뉴바 고정 영역: 메뉴바가 조금 더 위로 오도록 상단 여백과 간격을 줄인다.
  fixedHeader: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.sm,
    gap: SPACE.sm,
    backgroundColor: THEME.bg,
  },
  scroll: { flex: 1, backgroundColor: THEME.bg },
  content: {
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.sm,
    gap: SPACE.lg,
    paddingBottom: SPACE.xxl,
  },
  pageHeader: { gap: SPACE.xs },
  pageSubtitle: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted },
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
    minHeight: 62,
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
    lineHeight: 14,
    fontWeight: '700',
    textAlign: 'center',
    color: THEME.onPrimary,
  },
  // 라틴 문자 책갈피: 단어 단위 그대로 -90도 회전해 책등처럼 세로로 읽는다
  bookmarkLabelVerticalWrap: {
    height: 62,
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkLabelRotated: {
    width: 62,
    flexShrink: 0,
    fontSize: 11,
    lineHeight: 14,
    transform: [{ rotate: '-90deg' }],
  },
  bookmarkCount: {
    minWidth: 18,
    height: 18,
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
    paddingRight: SPACE.xl,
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
