import React, { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';

export default function NotesAndSettingsScreen() {
  const { allCourses, stamps, notes, checkedItems, resetAllProgress, coursePlans, selectCourse } = useDocent();
  const [activeTab, setActiveTab] = useState<'stampbook' | 'other' | 'account'>('stampbook');
  const [bookPageIndex, setBookPageIndex] = useState(0);
  const [flipping, setFlipping] = useState<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const flippingRef = useRef<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const [flipProgress] = useState(() => new Animated.Value(0));
  const flipProgressValue = useRef(0);
  const bookPageIndexRef = useRef(0);
  const courseCountRef = useRef(0);
  const { width: windowWidth } = useWindowDimensions();
  const bookWidth = Math.min(windowWidth - 32, 440);
  const pageWidth = bookWidth / 2;

  const allStops = allCourses.flatMap((bundle) => bundle.stops);
  const stampedList = allStops.filter((item) => stamps[item.id]);
  const notedList = allStops.filter((item) =>
    (notes[item.id] ?? '').trim().length > 0
  );
  const checkedCount = Object.values(checkedItems).filter(Boolean).length;

  const courseStatuses = allCourses.map((bundle) => {
    const total = bundle.stops.length;
    const done = bundle.stops.filter((stop) => stamps[stop.id]).length;
    const isCompleted = coursePlans[bundle.course.id] === 'completed' || (total > 0 && done >= total);
    const status = isCompleted ? 'completed' : done > 0 ? 'inProgress' : 'planned';
    return { bundle, total, done, status };
  });

  const formatStampDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ko-KR');
  };

  const statusMeta = (status: string, color: string) =>
    status === 'completed'
      ? { label: '답사 완료', color }
      : status === 'inProgress'
        ? { label: '답사중', color: THEME.primary }
        : { label: '답사 예정', color: '#94A3B8' };

  const renderLeftPage = ({ bundle, total, done, status }: (typeof courseStatuses)[number]) => {
    const stamp = bundle.course.stamp;
    const color = stamp?.color || THEME.primary;
    const meta = statusMeta(status, color);
    const dates = bundle.stops.map((stop) => stamps[stop.id]).filter(Boolean).sort();
    const progress = total > 0 ? Math.min(1, done / total) : 0;
    return (
      <View style={[styles.bookPage, styles.bookPageLeft]}>
        <Text style={styles.bookKicker}>COURSE RECORD</Text>
        <Text style={[styles.bookCourseTitle, { wordBreak: 'keep-all' } as any]} numberOfLines={3}>{bundle.course.title}</Text>
        <Text style={[styles.bookOverview, { wordBreak: 'keep-all' } as any]} numberOfLines={3}>{bundle.course.subtitle || bundle.course.region || '코스 개요'}</Text>
        <View style={styles.bookDivider} />
        <View style={styles.bookProgressHead}>
          <Text style={styles.bookMeta}>답사 스팟</Text>
          <Text style={styles.bookMetaValue}>{done}<Text style={styles.bookMetaTotal}> / {total}</Text></Text>
        </View>
        <View style={styles.bookProgressTrack}>
          <View style={[styles.bookProgressFill, { width: `${progress * 100}%`, backgroundColor: meta.color }]} />
        </View>
        <View style={styles.bookDateRow}>
          <View style={styles.bookDateCol}>
            <Text style={styles.bookMeta}>시작일</Text>
            <Text style={styles.bookDateValue}>{dates.length ? formatStampDate(dates[0]) : '—'}</Text>
          </View>
          <View style={styles.bookDateCol}>
            <Text style={styles.bookMeta}>완료일</Text>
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
    const dates = bundle.stops.map((stop) => stamps[stop.id]).filter(Boolean).sort();
    const content = (
      <>
        <Text style={styles.bookKicker}>COURSE STAMP</Text>
        <View style={[styles.bookStampRing, { borderColor: meta.color }]}>
          <View style={[styles.bookStampInnerRing, { borderColor: meta.color }]} />
          {stamp?.imageUrl ? (
            <Image
              source={{ uri: stamp.imageUrl }}
              style={[styles.bookStampImage, status === 'planned' ? ({ filter: 'grayscale(100%)', opacity: 0.55 } as any) : null]}
              resizeMode="cover"
            />
          ) : (
            <Text style={[styles.bookStampIcon, { color: meta.color }]}>{stamp?.icon || '✦'}</Text>
          )}
        </View>
        <Text style={[styles.bookStampLabel, { color: meta.color, wordBreak: 'keep-all' } as any]} numberOfLines={2}>{stamp?.label || bundle.course.title}</Text>
        <Text style={styles.bookStampDate}>{dates.length ? formatStampDate(dates[dates.length - 1]) : '아직 스탬프가 없어요'}</Text>
        <View style={styles.bookOpenButton}>
          <Text style={styles.bookOpenButtonText}>코스 보기</Text>
          <Ionicons name="arrow-forward" size={13} color={THEME.primary} />
        </View>
      </>
    );
    if (!interactive) return <View style={[styles.bookPage, styles.bookPageRight]}>{content}</View>;
    return (
      <Pressable
        style={[styles.bookPage, styles.bookPageRight]}
        onPress={() => { selectCourse(bundle.course.id); router.push({ pathname: '/course-start', params: { courseId: bundle.course.id } }); }}
        accessibilityLabel={`${bundle.course.title} 코스 보기`}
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

  const handleReset = () => {
    Alert.alert(
      '답사 기록 초기화',
      '저장된 스탬프, 체크리스트, 답사 메모를 모두 초기화할까요? (API 키는 유지됩니다)',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: () => {
            resetAllProgress();
          },
        },
      ]
    );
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
      const value = Math.min(1, Math.abs(gesture.dx) / (bookWidth * 0.55));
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>📒 나의 답사 기록장</Text>
      <View style={styles.tabBar}>
        {([['stampbook', '스탬프북'], ['other', '기타'], ['account', '계정관리']] as const).map(([key, label]) => (
          <Pressable key={key} onPress={() => setActiveTab(key)} style={[styles.tabButton, activeTab === key && styles.tabButtonActive]}>
            <Text style={[styles.tabButtonText, activeTab === key && styles.tabButtonTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {activeTab === 'stampbook' && <>
        <View style={styles.bookHeader}>
          <Text style={styles.bookTitle}>나의 코스 스탬프북</Text>
          <Text style={styles.bookHint}>페이지를 끌어 넘겨보세요</Text>
        </View>
        {courseStatuses.length > 0 ? (
          <View style={styles.bookWrap}>
            <View style={[styles.bookCover, { width: bookWidth + 16 }]} {...bookPanResponder.panHandlers}>
              <View style={[styles.bookInner, { width: bookWidth }]}>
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
            <View style={[styles.bookControls, { width: bookWidth + 16 }]}>
              <Pressable
                style={[styles.bookArrowButton, bookPageIndex === 0 && styles.bookArrowDisabled]}
                onPress={() => startFlip(-1)}
                disabled={bookPageIndex === 0 || !!flipping}
                accessibilityLabel="이전 코스 페이지"
              >
                <Ionicons name="chevron-back" size={18} color={THEME.ink} />
              </Pressable>
              <View style={styles.bookIndicatorWrap}>
                <Text style={styles.bookPageIndicator}>{(flipping ? flipping.to : bookPageIndex) + 1} / {courseStatuses.length}</Text>
                <View style={styles.bookIndicatorTrack}>
                  <View style={[styles.bookIndicatorFill, { width: `${(((flipping ? flipping.to : bookPageIndex) + 1) / courseStatuses.length) * 100}%` }]} />
                </View>
              </View>
              <Pressable
                style={[styles.bookArrowButton, bookPageIndex === courseStatuses.length - 1 && styles.bookArrowDisabled]}
                onPress={() => startFlip(1)}
                disabled={bookPageIndex === courseStatuses.length - 1 || !!flipping}
                accessibilityLabel="다음 코스 페이지"
              >
                <Ionicons name="chevron-forward" size={18} color={THEME.ink} />
              </Pressable>
            </View>
          </View>
        ) : <Text style={styles.emptyHint}>등록된 코스가 없습니다.</Text>}
      </>}
      {activeTab === 'other' && <View style={styles.card}>
        <Text style={styles.cardHeading}>답사 기록</Text>
        <View style={styles.statsRow}><View style={styles.statBox}><Text style={styles.statValue}>{stampedList.length}</Text><Text style={styles.statLabel}>방문 스탬프</Text></View><View style={styles.statBox}><Text style={styles.statValue}>{checkedCount}</Text><Text style={styles.statLabel}>감상 포인트</Text></View><View style={styles.statBox}><Text style={styles.statValue}>{notedList.length}</Text><Text style={styles.statLabel}>답사 메모</Text></View></View>
        {stampedList.length === 0 && notedList.length === 0 ? <Text style={styles.emptyHint}>아직 남긴 스탬프나 답사 메모가 없습니다.</Text> : <View style={styles.journalList}>{allStops.filter((item) => stamps[item.id] || (notes[item.id] ?? '').trim()).map((item) => <Pressable key={item.id} onPress={() => router.push(`/heritage/${item.id}`)} style={styles.journalItem}><Text style={styles.journalName}>{item.order}. {item.name}</Text>{(notes[item.id] ?? '').trim().length > 0 && <Text style={styles.journalNote}>{notes[item.id]}</Text>}</Pressable>)}</View>}
      </View>}
      {activeTab === 'account' && <View style={styles.card}><Text style={styles.cardHeading}>계정관리</Text><Text style={styles.helperText}>현재 기기에 저장된 답사 기록과 설정을 관리합니다.</Text><Pressable onPress={handleReset} style={styles.resetBtn}><Ionicons name="trash-outline" size={16} color={THEME.danger} /><Text style={styles.resetBtnText}>스탬프 · 체크 · 메모 초기화</Text></Pressable></View>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  cardHeading: { fontSize: 15, fontWeight: '800', color: THEME.ink },
  tabBar: { flexDirection: 'row', backgroundColor: THEME.cardWarm, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: THEME.border, gap: 4 },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  tabButtonActive: { backgroundColor: THEME.primary },
  tabButtonText: { fontSize: 13, fontWeight: '800', color: THEME.inkMuted },
  tabButtonTextActive: { color: '#FFFFFF' },
  bookHeader: { gap: 3 },
  bookTitle: { fontSize: 19, fontWeight: '900', color: THEME.ink, letterSpacing: -0.3 },
  bookHint: { fontSize: 12, color: THEME.inkMuted },
  bookWrap: { alignItems: 'center', gap: 12 },
  bookCover: {
    alignSelf: 'center',
    backgroundColor: '#17365D',
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  bookInner: {
    position: 'relative',
    height: 408,
    alignSelf: 'center',
  },
  bookSpread: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#FFFBF0',
  },
  bookPage: {
    flex: 1,
    height: 408,
    paddingHorizontal: 16,
    paddingVertical: 18,
    backgroundColor: '#FFFBF0',
    gap: 8,
  },
  bookPageLeft: { borderTopLeftRadius: 10, borderBottomLeftRadius: 10 },
  bookPageRight: { borderTopRightRadius: 10, borderBottomRightRadius: 10, alignItems: 'center' },
  bookSpineShadow: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 30,
    marginLeft: -15,
    backgroundColor: 'rgba(120, 84, 40, 0.13)',
  },
  bookSpineLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    width: 1,
    backgroundColor: 'rgba(120, 84, 40, 0.35)',
  },
  bookBaseShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#3B2A16',
    borderRadius: 10,
    zIndex: 3,
  },
  bookLeaf: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 6,
  },
  bookLeafFace: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backfaceVisibility: 'hidden',
    overflow: 'hidden',
    backgroundColor: '#FFFBF0',
    shadowColor: '#3B2A16',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  bookLeafFront: {},
  bookLeafBack: { transform: [{ rotateY: '180deg' }] },
  bookLeafShade: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#3B2A16',
  },
  bookKicker: { fontSize: 9, letterSpacing: 1.6, fontWeight: '900', color: '#B08A4A' },
  bookCourseTitle: { fontSize: 18, lineHeight: 24, fontWeight: '900', color: THEME.ink, letterSpacing: -0.3 },
  bookOverview: { fontSize: 11.5, lineHeight: 16, color: THEME.inkMuted },
  bookDivider: { height: 1, backgroundColor: '#EADFC6', marginVertical: 6 },
  bookMeta: { fontSize: 10, fontWeight: '700', color: THEME.inkLight },
  bookMetaValue: { fontSize: 15, fontWeight: '900', color: THEME.ink },
  bookMetaTotal: { fontSize: 11, fontWeight: '700', color: THEME.inkLight },
  bookProgressHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bookProgressTrack: { height: 6, borderRadius: 999, backgroundColor: '#EFE6D2', overflow: 'hidden' },
  bookProgressFill: { height: '100%', borderRadius: 999 },
  bookDateRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  bookDateCol: { flex: 1, gap: 3 },
  bookDateValue: { fontSize: 11.5, fontWeight: '800', color: THEME.ink },
  bookStatusPill: { alignSelf: 'flex-start', marginTop: 'auto', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  bookStatusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  bookStampRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginTop: 26,
    transform: [{ rotate: '-4deg' }],
  },
  bookStampInnerRing: {
    position: 'absolute',
    top: 6,
    right: 6,
    bottom: 6,
    left: 6,
    borderRadius: 60,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    opacity: 0.65,
    zIndex: 2,
  },
  bookStampImage: { width: '100%', height: '100%' },
  bookStampIcon: { fontSize: 58, fontWeight: '900' },
  bookStampLabel: { textAlign: 'center', fontSize: 13, lineHeight: 17, fontWeight: '900', marginTop: 16, paddingHorizontal: 4 },
  bookStampDate: { fontSize: 11, fontWeight: '700', color: THEME.inkMuted, textAlign: 'center' },
  bookOpenButton: {
    marginTop: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
  },
  bookOpenButtonText: { fontSize: 12, fontWeight: '900', color: THEME.primary },
  bookControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    alignSelf: 'center',
  },
  bookArrowButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
    shadowColor: '#0F172A',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  bookArrowDisabled: { opacity: 0.35 },
  bookIndicatorWrap: { flex: 1, alignItems: 'center', gap: 6 },
  bookPageIndicator: { fontSize: 12, fontWeight: '900', color: THEME.inkMuted },
  bookIndicatorTrack: { width: 110, height: 4, borderRadius: 999, backgroundColor: THEME.border, overflow: 'hidden' },
  bookIndicatorFill: { height: '100%', borderRadius: 999, backgroundColor: THEME.primary },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: THEME.cardWarm,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.primary,
  },
  statLabel: {
    fontSize: 11,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  emptyHint: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.inkMuted,
  },
  journalList: {
    gap: 8,
  },
  journalItem: {
    backgroundColor: THEME.cardWarm,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 6,
  },
  journalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  journalName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.ink,
  },
  stampTag: {
    backgroundColor: THEME.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stampTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.gold,
  },
  journalNote: {
    fontSize: 13,
    lineHeight: 18,
    color: THEME.inkMuted,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
    marginTop: 4,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.cardWarm,
    alignItems: 'center',
  },
  optionPillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  optionText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
    color: THEME.inkMuted,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  switchSub: {
    fontSize: 11,
    color: THEME.inkMuted,
    lineHeight: 15,
  },
  adminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.accent,
    paddingVertical: 12,
    borderRadius: 12,
  },
  adminBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cloudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cloudPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cloudPillOn: {
    backgroundColor: THEME.primarySoft,
  },
  cloudPillOff: {
    backgroundColor: THEME.bg,
  },
  cloudPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  cloudPillTextOn: {
    color: THEME.primary,
  },
  authLoggedBox: {
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  userEmail: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
    flex: 1,
  },
  roleBadge: {
    backgroundColor: THEME.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  roleBadgeAdmin: {
    backgroundColor: THEME.goldSoft,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  roleBadgeTextAdmin: {
    color: THEME.gold,
  },
  authForm: {
    gap: 8,
  },
  authInput: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.ink,
  },
  authErr: {
    fontSize: 12,
    color: THEME.danger,
  },
  authBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  syncBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  signupBtn: {
    backgroundColor: THEME.primarySoft,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signupBtnText: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  logoutBtn: {
    backgroundColor: THEME.bg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  logoutBtnText: {
    color: THEME.inkMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  cloudMsg: {
    fontSize: 12,
    color: THEME.primary,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    backgroundColor: THEME.cardWarm,
    paddingHorizontal: 12,
  },
  apiInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: THEME.ink,
  },
  eyeBtn: {
    padding: 6,
  },
  saveBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  courseStampBoard: {
    gap: 10,
    paddingTop: 2,
  },
  stampBoardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.ink,
  },
  stampGroup: {
    gap: 6,
  },
  stampGroupTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.inkMuted,
  },
  courseStampGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  courseStampTile: {
    width: 92,
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 4,
    borderRadius: 14,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  courseStampIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  courseStampIconText: {
    fontSize: 17,
    fontWeight: '900',
  },
  courseStampImage: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
  },
  courseStampTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: THEME.ink,
  },
  courseProgressLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  courseProgressTrack: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
    overflow: 'hidden',
  },
  courseProgressFill: {
    height: '100%',
    borderRadius: 999,
  },
  courseProgressText: {
    fontSize: 10.5,
    color: THEME.inkMuted,
    fontWeight: '700',
  },
  emptyStampText: {
    fontSize: 11,
    color: THEME.inkLight,
    paddingVertical: 3,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EBC8C8',
    backgroundColor: '#FFF7F7',
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.danger,
  },
});
