import React, { useRef, useState } from 'react';
import { Alert, Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';

export default function NotesAndSettingsScreen() {
  const { allCourses, stamps, notes, checkedItems, resetAllProgress, coursePlans, selectCourse } = useDocent();
  const [activeTab, setActiveTab] = useState<'stampbook' | 'other' | 'account'>('stampbook');
  const [bookPageIndex, setBookPageIndex] = useState(0);
  const [bookTurnDirection, setBookTurnDirection] = useState(1);
  const bookTurn = useRef(new Animated.Value(1)).current;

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
  const inProgressCourses = courseStatuses.filter((item) => item.status === 'inProgress');
  const plannedCourses = courseStatuses.filter((item) => item.status === 'planned');
  const completedCourses = courseStatuses.filter((item) => item.status === 'completed');

  const renderCourseStamps = (items: typeof courseStatuses, emptyLabel: string) => {
    if (items.length === 0) return <Text style={styles.emptyStampText}>{emptyLabel}</Text>;
    return (
      <View style={styles.courseStampGrid}>
        {items.map(({ bundle, total, done, status }) => {
          const stamp = bundle.course.stamp;
          const progress = total > 0 ? Math.min(1, done / total) : 0;
          const isPlanned = status === 'planned';
          const isInProgress = status === 'inProgress';
          const stampColor = stamp?.color || THEME.primary;
          return (
            <Pressable
              key={bundle.course.id}
              style={styles.courseStampTile}
              accessibilityLabel={bundle.course.title}
              onPress={() => {
                selectCourse(bundle.course.id);
                router.push({ pathname: '/course-start', params: { courseId: bundle.course.id } });
              }}
            >
              <View
                style={[
                  styles.courseStampIcon,
                  {
                    borderColor: isPlanned ? '#777777' : stampColor,
                    opacity: isInProgress ? 0.48 : isPlanned ? 0.76 : 1,
                  },
                ]}
              >
                {stamp?.imageUrl ? (
                  <Image
                    source={{ uri: stamp.imageUrl }}
                    style={[
                      styles.courseStampImage,
                      isPlanned ? ({ filter: 'grayscale(100%)' } as any) : null,
                    ]}
                    resizeMode="cover"
                  />
                ) : (
                  <Text
                    style={[
                      styles.courseStampIconText,
                      { color: isPlanned ? '#6B7280' : stampColor },
                    ]}
                  >
                    {stamp?.icon || '✦'}
                  </Text>
                )}
              </View>
              <Text style={styles.courseStampTitle} numberOfLines={1}>
                {bundle.course.title}
              </Text>
              {isInProgress && (
                <View style={styles.courseProgressLine}>
                  <View style={styles.courseProgressTrack}>
                    <View
                      style={[
                        styles.courseProgressFill,
                        { width: `${progress * 100}%`, backgroundColor: stampColor },
                      ]}
                    />
                  </View>
                  <Text style={styles.courseProgressText}>{done}/{total}</Text>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    );
  };

  const formatStampDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ko-KR');
  };

  const renderBookSpread = ({ bundle, total, done, status }: (typeof courseStatuses)[number]) => {
    const stamp = bundle.course.stamp;
    const color = stamp?.color || THEME.primary;
    const dates = bundle.stops.map((stop) => stamps[stop.id]).filter(Boolean).sort();
    const statusLabel = status === 'completed' ? '답사 완료' : status === 'inProgress' ? '답사중' : '답사 예정';
    const statusColor = status === 'completed' ? color : '#8B8F98';
    return (
      <View key={bundle.course.id} style={styles.bookSpread}>
        <View style={styles.bookPage}>
          <Text style={styles.bookKicker}>답사 정보</Text>
          <Text style={styles.bookCourseTitle} numberOfLines={3}>{bundle.course.title}</Text>
          <Text style={styles.bookOverview} numberOfLines={4}>{bundle.course.subtitle || '코스 개요'}</Text>
          <View style={styles.bookDivider} />
          <Text style={styles.bookMeta}>답사 스팟</Text><Text style={styles.bookMetaValue}>{done}/{total}</Text>
          <Text style={styles.bookMeta}>시작일</Text><Text style={styles.bookMetaValue}>{dates.length ? formatStampDate(dates[0]) : '—'}</Text>
          <Text style={styles.bookMeta}>완료일</Text><Text style={styles.bookMetaValue}>{status === 'completed' && dates.length ? formatStampDate(dates[dates.length - 1]) : '—'}</Text>
          <View style={[styles.bookBookmark, { backgroundColor: statusColor }]}><Text style={styles.bookBookmarkText}>{statusLabel}</Text></View>
        </View>
        <View style={styles.bookGutter} />
        <Pressable style={styles.bookPage} onPress={() => { selectCourse(bundle.course.id); router.push({ pathname: '/course-start', params: { courseId: bundle.course.id } }); }}>
          <Text style={styles.bookKicker}>COURSE STAMP</Text>
          <View style={[styles.bookStampRing, { borderColor: statusColor, opacity: status === 'inProgress' ? 0.62 : 1 }]}>
            {stamp?.imageUrl ? <Image source={{ uri: stamp.imageUrl }} style={[styles.bookStampImage, status === 'planned' ? ({ filter: 'grayscale(100%)' } as any) : null]} resizeMode="cover" /> : <Text style={[styles.bookStampIcon, { color: statusColor }]}>{stamp?.icon || '✦'}</Text>}
          </View>
          <Text style={[styles.bookStampLabel, { color: statusColor }]}>{stamp?.label || bundle.course.title}</Text>
          <Text style={styles.bookTapHint}>스탬프를 눌러 코스 보기</Text>
        </Pressable>
      </View>
    );
  };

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

  const changeBookPage = (delta: number) => {
    const nextIndex = bookPageIndex + delta;
    if (nextIndex < 0 || nextIndex >= courseStatuses.length) return;
    setBookTurnDirection(delta > 0 ? 1 : -1);
    Animated.timing(bookTurn, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      setBookPageIndex(nextIndex);
      bookTurn.setValue(0);
      Animated.spring(bookTurn, {
        toValue: 1,
        friction: 8,
        tension: 70,
        useNativeDriver: true,
      }).start();
    });
  };

  const bookAnimatedStyle = {
    opacity: bookTurn,
    transform: [
      {
        translateX: bookTurn.interpolate({
          inputRange: [0, 1],
          outputRange: [bookTurnDirection * 22, 0],
        }),
      },
      {
        rotateY: bookTurn.interpolate({
          inputRange: [0, 1],
          outputRange: [`${bookTurnDirection * 4}deg`, '0deg'],
        }),
      },
    ],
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
        <View style={styles.bookHeader}><Text style={styles.bookTitle}>나의 코스 스탬프북</Text><Text style={styles.bookHint}>좌우로 넘겨 코스별 기록을 확인하세요</Text></View>
        <View style={styles.bookmarkRow}>
          <View style={[styles.bookmark, { backgroundColor: '#9CA3AF' }]}><Text style={styles.bookmarkText}>답사중</Text></View>
          <View style={[styles.bookmark, { backgroundColor: '#6B7280' }]}><Text style={styles.bookmarkText}>답사 예정</Text></View>
          <View style={[styles.bookmark, { backgroundColor: THEME.primary }]}><Text style={styles.bookmarkText}>답사 완료</Text></View>
        </View>
        {courseStatuses.length > 0 ? (
          <View style={styles.bookFrame}>
            <Animated.View style={[styles.bookAnimatedPage, bookAnimatedStyle]}>
              {renderBookSpread(courseStatuses[bookPageIndex] || courseStatuses[0])}
            </Animated.View>
            <View style={styles.bookControls}>
              <Pressable
                style={[styles.bookArrowButton, bookPageIndex === 0 && styles.bookArrowDisabled]}
                onPress={() => changeBookPage(-1)}
                disabled={bookPageIndex === 0}
                accessibilityLabel="이전 코스 페이지"
              >
                <Ionicons name="chevron-back" size={18} color={THEME.ink} />
              </Pressable>
              <Text style={styles.bookPageIndicator}>{bookPageIndex + 1} / {courseStatuses.length}</Text>
              <Pressable
                style={[styles.bookArrowButton, bookPageIndex === courseStatuses.length - 1 && styles.bookArrowDisabled]}
                onPress={() => changeBookPage(1)}
                disabled={bookPageIndex === courseStatuses.length - 1}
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
  bookTitle: { fontSize: 18, fontWeight: '900', color: THEME.ink },
  bookHint: { fontSize: 12, color: THEME.inkMuted },
  bookmarkRow: { flexDirection: 'row', gap: 8 },
  bookmark: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  bookmarkText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  bookFrame: {
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: '#EDE4D0',
    borderWidth: 1,
    borderColor: '#D6C7A8',
  },
  bookAnimatedPage: {
    width: '100%',
  },
  bookControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#E4D7BC',
  },
  bookArrowButton: {
    width: 40,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FFFDF7',
  },
  bookArrowDisabled: {
    opacity: 0.35,
  },
  bookPageIndicator: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.inkMuted,
  },
  bookPager: { marginHorizontal: -16 },
  bookSpread: { width: 360, flexDirection: 'row', paddingHorizontal: 16, minHeight: 360 },
  bookPage: { flex: 1, minHeight: 340, padding: 16, backgroundColor: '#FFFDF7', borderWidth: 1, borderColor: '#E5D9BF', justifyContent: 'flex-start', gap: 8 },
  bookGutter: { width: 5, backgroundColor: '#D6C7A8' },
  bookKicker: { fontSize: 10, letterSpacing: 1.2, fontWeight: '900', color: THEME.inkMuted },
  bookCourseTitle: { fontSize: 17, lineHeight: 23, fontWeight: '900', color: THEME.ink },
  bookOverview: { fontSize: 11, lineHeight: 16, color: THEME.inkMuted },
  bookDivider: { height: 1, backgroundColor: '#E5D9BF', marginVertical: 4 },
  bookMeta: { fontSize: 10, color: THEME.inkMuted, marginTop: 2 },
  bookMetaValue: { fontSize: 13, fontWeight: '800', color: THEME.ink },
  bookBookmark: { alignSelf: 'flex-start', marginTop: 'auto', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  bookBookmarkText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  bookStampRing: { alignSelf: 'center', width: 150, height: 150, borderRadius: 75, borderWidth: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#FFFFFF', marginTop: 24 },
  bookStampImage: { width: '100%', height: '100%', borderRadius: 75 },
  bookStampIcon: { fontSize: 72, fontWeight: '900' },
  bookStampLabel: { textAlign: 'center', fontSize: 13, fontWeight: '900', marginTop: 14 },
  bookTapHint: { fontSize: 10, color: THEME.inkLight, textAlign: 'center' },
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
