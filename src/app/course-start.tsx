import React, { useEffect } from 'react';
import {
  Dimensions,
  Linking,
  Modal,
  Platform,
  Share,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, CoverImage, PhotoScrim, SegmentedControl, TitleIcon } from '@/components/ui';
import { FONT, PERSONA_META, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { getAvailablePersonas } from '@/data/courses';
import { Coordinates, DocentPersona } from '@/types/heritage';
import { formatDistance, getDistanceMeters } from '@/utils/geo';
import { isCourseCoordVerified } from '@/utils/coordVerification';
import { useT } from '@/i18n';
import SupportBadge from '@/components/SupportBadge';
import SupportHelper from '@/components/SupportHelper';
import { isSupportCourse, kstTodayStr, supportApplyUrlFor, supportProgramFor, supportRegionName, SUPPORT_OFFICE, SUPPORT_NOTES, SUPPORT_PHONES } from '@/data/supportRegions';
import { loadSupportReminders, removeSupportReminder, saveSupportReminder } from '@/services/supportReminder';
import { ensureWebPushSubscription } from '@/services/webPush';
import { fetchSupportProgram, localSupportProgram, type SupportProgramInfo } from '@/services/supportPrograms';
import { getSignedInUser } from '@/services/auth';

const HERO_HEIGHT = Math.round(Dimensions.get('window').height / 3);

const FALLBACK_IMAGE =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const PERSONAS: DocentPersona[] = [
  'story',
  'kids',
  'architecture',
  'travelogue',
];

const SPEEDS = [0.8, 1.0, 1.2, 1.5];

const AUTO_OPTIONS = [
  { label: '수동', radius: 0 },
  { label: '10m', radius: 10 },
  { label: '30m', radius: 30 },
  { label: '50m', radius: 50 },
];

// GPS 모드는 코스 시작점(또는 첫 스팟) 500m 이내에서만 선택할 수 있다.
const GPS_SELECT_RADIUS_METERS = 500;

type GpsCheck = {
  courseId: string;
  status: 'checking' | 'eligible' | 'far' | 'unavailable';
  distance: number | null;
};

function isUsableCoords(coords: Coordinates | undefined | null): coords is Coordinates {
  return (
    !!coords &&
    Number.isFinite(coords.latitude) &&
    Number.isFinite(coords.longitude) &&
    !(coords.latitude === 0 && coords.longitude === 0)
  );
}

export default function CourseStartScreen() {
  const t = useT();
  const { courseId } = useLocalSearchParams<{ courseId?: string }>();
  const {
    activeBundle,
    locationMode,
    setLocationMode,
    refreshCurrentCoords,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    autoPlayOnApproach,
    setAutoPlayOnApproach,
    notifyRadiusMeters,
    setNotifyRadiusMeters,
    coursePlans,
    stamps,
    speakingId,
    speakHeritage,
    selectCourse,
    ensureCourseDetail,
    toggleCoursePlanned,
  } = useDocent();

  useEffect(() => {
    if (typeof courseId === 'string' && courseId && courseId !== activeBundle.course.id) {
      selectCourse(courseId);
    }
  }, [courseId, activeBundle.course.id, selectCourse]);

  const course = activeBundle.course;
  const image = course.coverImageUrl || FALLBACK_IMAGE;
  const isSaved = coursePlans[course.id] === 'planned';
  const isPlayingIntro = speakingId === activeBundle.intro.id;
  const [isGuideOpen, setIsGuideOpen] = React.useState(false);
  const [isHelperOpen, setIsHelperOpen] = React.useState(false);
  const [introTab, setIntroTab] = React.useState<'intro' | 'support'>('intro');
  const [supportInfo, setSupportInfo] = React.useState<SupportProgramInfo | null>(null);
  React.useEffect(() => {
    const regionName = supportRegionName(course);
    if (!regionName) { setSupportInfo(null); return; }
    setSupportInfo(localSupportProgram(regionName));
    fetchSupportProgram(regionName).then(setSupportInfo).catch(() => {});
  }, [course.id]);
  const [applyDate, setApplyDate] = React.useState('');
  const [reminderSaved, setReminderSaved] = React.useState(false);
  const reminderRegion = supportRegionName(course) || course.region;
  React.useEffect(() => {
    let alive = true;
    loadSupportReminders().then((list) => {
      if (!alive) return;
      const found = list.find((r) => r.courseId === course.id && (r.kind || 'apply') === 'apply');
      setApplyDate(found?.applyDate || '');
      setReminderSaved(!!found);
      // 일정 발표 전에 예약해 날짜가 비어 있으면, 지금 일정이 생겼을 때 채워 넣는다.
      if (found && !found.applyDate) {
        const program = supportProgramFor(reminderRegion);
        const todayStr = kstTodayStr();
        const date =
          program?.openDate && program.openDate > todayStr
            ? program.openDate
            : program?.closeDate && program.closeDate >= todayStr
              ? program.closeDate
              : undefined;
        if (date) {
          setApplyDate(date);
          void saveSupportReminder({ ...found, applyDate: date }).catch(() => {});
        }
      }
    }).catch(() => {});
    return () => { alive = false; };
  }, [course.id, reminderRegion]);
  const [isStartSettingsOpen, setIsStartSettingsOpen] = React.useState(false);
  const routeStops = activeBundle.stops;
  const availablePersonas = getAvailablePersonas(activeBundle);
  // 코스 진입 시 대본 상세를 불러온다(해설 종류 활성화용).
  useEffect(() => {
    if (availablePersonas.length === 0 && activeBundle.stops.length > 0) {
      void ensureCourseDetail(activeBundle.course.id);
    }
  }, [activeBundle.course.id, activeBundle.stops.length, availablePersonas.length, ensureCourseDetail]);
  const insets = useSafeAreaInsets();

  // 진행 방식 기본값은 가상. 설정을 열 때마다 가상으로 되돌리고 현재 위치를
  // 확인해, 시작점 500m 이내일 때만 GPS를 선택할 수 있게 한다.
  const [gpsCheck, setGpsCheck] = React.useState<GpsCheck | null>(null);
  const currentGpsCheck = gpsCheck?.courseId === course.id ? gpsCheck : null;
  const gpsEligible = currentGpsCheck?.status === 'eligible';

  // 비회원은 어떤 버튼을 눌러도 회원가입으로 안내한다.
  const requireAuth = async (action: () => void) => {
    const user = await getSignedInUser().catch(() => null);
    if (!user) { router.push('/auth' as never); return; }
    action();
  };

  const openStartSettings = () => {
    setLocationMode('sim');
    setIsStartSettingsOpen(true);
    const courseId = course.id;
    const startPoints = [course.trailheadCoords, routeStops[0]?.coords].filter(
      isUsableCoords
    );
    setGpsCheck({ courseId, status: 'checking', distance: null });
    void refreshCurrentCoords().then((coords) => {
      if (!coords || startPoints.length === 0) {
        setGpsCheck({ courseId, status: 'unavailable', distance: null });
        return;
      }
      const distance = Math.min(
        ...startPoints.map((point) => getDistanceMeters(coords, point))
      );
      setGpsCheck({
        courseId,
        status: distance <= GPS_SELECT_RADIUS_METERS ? 'eligible' : 'far',
        distance,
      });
    });
  };

  const gpsDisabledReason = gpsEligible
    ? undefined
    : currentGpsCheck?.status === 'far'
      ? t('500m 밖')
      : currentGpsCheck?.status === 'unavailable'
        ? t('위치 권한 필요')
        : t('위치 확인 중');

  const gpsHint =
    currentGpsCheck?.status === 'eligible'
      ? t('코스 시작점 500m 이내예요. GPS 모드를 선택할 수 있어요.')
      : currentGpsCheck?.status === 'far'
        ? t(
            '코스 시작점에서 {distance} 떨어져 있어요. GPS 모드는 시작점 500m 이내에서만 선택할 수 있어요.',
            { distance: formatDistance(currentGpsCheck.distance ?? 0) }
          )
        : currentGpsCheck?.status === 'unavailable'
          ? t('위치 권한이 없어 가상 모드로만 진행할 수 있어요.')
          : t('현재 위치를 확인하고 있어요.');

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const shareCourse = async () => {
    const url = `https://docent1.vercel.app/share/${course.id}`;
    const text = `${course.title} - 나길동 오디오 도슨트`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: text, text, url });
      } else if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        await Share.share({ title: text, message: `${text}\n${url}`, url });
      }
    } catch {}
  };

  const metaItems: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { icon: 'location-outline', label: t('{n}개 스팟', { n: activeBundle.stops.length }) },
  ];
  if (course.totalWalkMinutes > 0) {
    metaItems.push({ icon: 'time-outline', label: t('약 {minutes}분', { minutes: course.totalWalkMinutes }) });
  }
  if (course.difficulty) {
    metaItems.push({ icon: 'trending-up-outline', label: t(course.difficulty) });
  }

  const autoValue = !autoPlayOnApproach ? '0' : String(notifyRadiusMeters);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.hero}>
          <CoverImage
            width={800}
            source={{ uri: image }}
            accessibilityLabel={t('{title} 대표 사진', { title: course.title })}
          />
          <PhotoScrim height="52%" />
          <SupportBadge course={course} variant="circle" style={{ top: insets.top + SPACE.md + 52, right: SPACE.lg, left: undefined }} />
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel={t('뒤로가기')}
            style={({ pressed }) => [styles.heroButton, styles.backButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => void requireAuth(() => void shareCourse())}
            accessibilityRole="button"
            accessibilityLabel={t('코스 공유하기')}
            style={({ pressed }) => [styles.heroButton, styles.shareButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={22} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => void requireAuth(() => toggleCoursePlanned(course.id))}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? t('담기 취소') : t('내 코스에 담기')}
            style={({ pressed }) => [styles.heroButton, styles.saveHeroButton, isSaved && styles.saveHeroButtonActive, { right: SPACE.lg + 52 }, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={22} color={isSaved ? THEME.onAccent : THEME.accent} />
          </Pressable>
          <Pressable
            onPress={() => void requireAuth(() => setIsGuideOpen(true))}
            accessibilityRole="button"
            accessibilityLabel={t('답사 방법 안내 열기')}
            style={({ pressed }) => [styles.heroButton, styles.guideButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="information-outline" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroText}>
            <Text style={[styles.title, { wordBreak: 'keep-all' } as any]}>{course.title}</Text>
            {course.subtitle && course.subtitle !== course.title ? (
              <Text style={[styles.subtitle, { wordBreak: 'keep-all' } as any]}>{course.subtitle}</Text>
            ) : null}
            {isCourseCoordVerified(activeBundle.stops) ? (
              <View style={styles.coordVerifiedBadge}>
                <Ionicons name="checkmark-circle-outline" size={14} color="#FFFFFF" />
                <Text style={styles.coordVerifiedText}>{t('좌표 검증 완료')}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.introTabs}>
          <Pressable
            onPress={() => void requireAuth(() => setIntroTab('intro'))}
            accessibilityRole="tab"
            accessibilityState={{ selected: introTab === 'intro' }}
            style={({ pressed }) => [styles.introTab, introTab === 'intro' && styles.introTabActive, pressed && styles.pressed]}
          >
            <Text style={[styles.introTabText, introTab === 'intro' && styles.introTabTextActive]}>{t('코스 소개')}</Text>
          </Pressable>
          <Pressable
            onPress={() => void requireAuth(() => { if (isSupportCourse(course)) setIntroTab('support'); })}
            disabled={!isSupportCourse(course)}
            accessibilityRole="tab"
            accessibilityState={{ selected: introTab === 'support', disabled: !isSupportCourse(course) }}
            style={({ pressed }) => [
              styles.introTab,
              introTab === 'support' && styles.introTabActive,
              !isSupportCourse(course) && styles.introTabDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[
              styles.introTabText,
              introTab === 'support' && styles.introTabTextActive,
              !isSupportCourse(course) && styles.introTabTextDisabled,
            ]}>{t('반값여행')}</Text>
          </Pressable>
        </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {introTab === 'intro' ? (
        <Card style={styles.overviewCard}>
          <View style={styles.overviewHeader}>
            <View style={styles.overviewTitleRow}>
              <TitleIcon name="map" />
              <Text style={styles.overviewTitle}>{t('코스 소개')}</Text>
            </View>
            <Pressable
              onPress={() => router.push('/course-edit')}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? t('내 코스 편집') : t('나만의 코스 만들기')}
              style={({ pressed }) => [
                styles.saveCourseButton,
                isSaved && styles.saveCourseButtonActive,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={16}
                color={isSaved ? THEME.onPrimary : THEME.primary}
              />
              <Text style={[styles.saveCourseText, isSaved && styles.saveCourseTextActive]}>
                {isSaved ? t('내 코스 편집') : t('나만의 코스 만들기')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.metaRow}>
            {metaItems.map((item) => (
              <View key={item.label} style={styles.metaBadge}>
                <Ionicons name={item.icon} size={14} color={THEME.primary} />
                <Text style={styles.metaText}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.timelineGrid}>
            {routeStops.map((stop, index) => {
              const done = Boolean(stamps[stop.id]);
              return (
                <View
                  key={stop.id}
                  style={styles.timelineItem}
                  accessible
                  accessibilityLabel={
                    done ? `${stop.name}, ${t('완료')}` : stop.name
                  }
                >
                  <View style={styles.timelineStop}>
                    <View
                      style={[
                        styles.timelineDot,
                        done && styles.timelineDotDone,
                      ]}
                    >
                      <Text
                        style={[
                          styles.timelineNumber,
                          done && styles.timelineNumberDone,
                        ]}
                      >
                        {index + 1}
                      </Text>
                    </View>
                    <Text style={[styles.timelineText, { wordBreak: 'keep-all' } as any]} numberOfLines={3}>
                      {stop.name}
                    </Text>
                  </View>
                  {index < routeStops.length - 1 ? (
                    <Ionicons name="arrow-forward" size={13} color={THEME.inkLight} />
                  ) : null}
                </View>
              );
            })}
          </View>
        </Card>

        ) : isSupportCourse(course) ? (
          <Card style={styles.overviewCard}>
            <View style={styles.overviewTitleRow}>
              <TitleIcon name="map" />
              <Text style={styles.overviewTitle}>{t('반값여행 지원 안내')}</Text>
            </View>
            <View style={styles.supportNoticeBanner}>
              <Text style={styles.supportNoticeText}>
                {t('⚠ 2026년 기준 안내입니다. 2027년 일정과 지원조건은 발표 후 달라질 수 있어요.')}
              </Text>
            </View>
            {(() => {
              const regionName = supportRegionName(course) || course.region;
              const program = supportProgramFor(regionName);
              const info = supportInfo || localSupportProgram(regionName);
              const fmt = (d?: string) => (d ? d.slice(5).replace('-', '.') : '');
              const range = (a?: string, b?: string) =>
                a && b ? `${fmt(a)}~${fmt(b)}` : b ? `~${fmt(b)}` : t('2027년 일정 발표 전');
              const rows: [string, string][] = [
                [t('지원처'), info.office],
                [t('지원금'), info.maxAmount],
                [t('지원율'), info.rate],
                [t('지원방법'), info.method],
                [t('신청방법'), info.applyMethod],
                ...(info.selection ? [[t('선착순'), info.selection] as [string, string]] : []),
                [t('신청(여행)기간'), info.openDate || info.closeDate ? range(info.openDate, info.closeDate) + ' (' + range(info.travelStart, info.travelEnd) + (info.lodging ? ' (' + t(info.lodging === 'daytrip' ? '당일 가능' : '1박 필수') + ')' : '') + ')' : t('2027년 일정 발표 전')],
                ...info.conditions.map(
                  (c, i) => [i === 0 ? t('지원조건') : '', c] as [string, string]
                ),
                [t('필요서류'), t('신분증 (대표자·동행인)')],
                [t(''), t('여행 계획 (일정·숙소)')],
                [t(''), t('결제 영수증·카드 매출전표')],
                [t(''), t('방문 인증 사진')],
                [t('기타'), t('환급 지역화폐 사용기한 내 사용')],
                [t(''), t('거주지 인접지역 신청 불가')],
              ];
              return (
                <View style={styles.supportRows}>
                  {rows.map(([label, value], rowIndex) => (
                    <View key={`${label}-${rowIndex}`} style={styles.supportRow}>
                      <Text style={styles.supportRowLabel} numberOfLines={1}>{label}</Text>
                      {rowIndex === 0 && info.phone ? (
                        <Text style={styles.supportRowValue}>
                          {value} (
                          <Text
                            style={styles.supportPhoneLink}
                            accessibilityRole="link"
                            accessibilityLabel={`${info.office} ${info.phone} ${t('전화 걸기')}`}
                            onPress={() => {
                              void Linking.openURL(`tel:${info.phone.replace(/[^0-9+]/g, '')}`).catch(() => {});
                            }}
                          >
                            {info.phone}
                          </Text>
                          )
                        </Text>
                      ) : (
                        <Text style={styles.supportRowValue}>{value}</Text>
                      )}
                    </View>
                  ))}
                </View>
              );
            })()}
          </Card>
        ) : null}
      </ScrollView>

      <Modal
        visible={isStartSettingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsStartSettingsOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('답사 설정')}</Text>
              <Pressable
                onPress={() => setIsStartSettingsOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('설정 닫기')}
                style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>{t('진행 방식')}</Text>
              <SegmentedControl
                options={[
                  { value: 'sim', label: t('가상') },
                  {
                    value: 'gps',
                    label: t('GPS 실제'),
                    disabled: !gpsEligible,
                    disabledReason: gpsDisabledReason,
                  },
                ]}
                value={locationMode}
                onChange={(mode) => {
                  if (mode === 'gps' && !gpsEligible) return;
                  setLocationMode(mode);
                }}
              />
              <Text style={styles.settingHint}>{gpsHint}</Text>
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>{t('해설 종류')}</Text>
              <SegmentedControl
                options={PERSONAS.map((item) => {
                  const disabled = !availablePersonas.includes(item);
                  return {
                    value: item,
                    label: t(PERSONA_META[item].shortLabel),
                    disabled,
                    disabledReason: disabled ? t('준비 중') : undefined,
                  };
                })}
                value={persona}
                onChange={setPersona}
              />
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>{t('해설 속도')}</Text>
              <SegmentedControl
                options={SPEEDS.map((speed) => ({
                  value: String(speed),
                  label: `${speed.toFixed(1)}x`,
                }))}
                value={String(
                  SPEEDS.find((speed) => Math.abs(speechRate - speed) < 0.05) ?? '',
                )}
                onChange={(value) => setSpeechRate(Number(value))}
              />
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>{t('자동안내')}</Text>
              <SegmentedControl
                options={AUTO_OPTIONS.map((option) => ({
                  value: String(option.radius),
                  label: t(option.label),
                }))}
                value={autoValue}
                onChange={(value) => {
                  const radius = Number(value);
                  setAutoPlayOnApproach(radius > 0);
                  if (radius > 0) setNotifyRadiusMeters(radius);
                }}
              />
            </View>

            <Button
              label={t('이 설정으로 답사 시작')}
              icon="play"
              variant="accent"
              onPress={() => {
                setIsStartSettingsOpen(false);
                router.replace('/live');
              }}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={isGuideOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsGuideOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('간단한 답사 방법')}</Text>
              <Pressable
                onPress={() => setIsGuideOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('안내 닫기')}
                style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>
            {[
              t('지도를 보며 다음 장소로 이동합니다.'),
              t('스팟에 가까워지면 해설과 현장 포인트를 확인합니다.'),
              t('카드를 위로 올리면 체크리스트와 현장 담벼락을 사용할 수 있습니다.'),
            ].map((item, index) => (
              <View key={item} style={styles.guideRow}>
                <View style={styles.guideNumber}>
                  <Text style={styles.guideNumberText}>{index + 1}</Text>
                </View>
                <Text style={styles.guideText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      </Modal>

      <SupportHelper
        visible={isHelperOpen}
        onClose={() => setIsHelperOpen(false)}
        region={supportRegionName(course) || course.region}
        courseId={course.id}
        courseTitle={course.title}
        applyUrl={supportInfo?.applyUrl || supportApplyUrlFor(supportRegionName(course) || course.region)}
      />

      {introTab === 'support' && isSupportCourse(course) ? (
      <View style={styles.supportActionBar}>
        {([
          {
            label: reminderSaved ? t('알림 예정') : t('신청일 알림'),
            icon: 'notifications-outline' as const,
            onPress: async () => {
              const regionName = supportRegionName(course) || course.region;
              const program = supportProgramFor(regionName);
              const todayStr = kstTodayStr();
              const reminderDate =
                program?.openDate && program.openDate > todayStr
                  ? program.openDate
                  : program?.closeDate && program.closeDate >= todayStr
                    ? program.closeDate
                    : undefined;
              if (reminderSaved) {
                await removeSupportReminder(course.id);
                setReminderSaved(false);
                setApplyDate('');
                return;
              }
              // 알림 권한 요청 + 웹푸시 구독은 저장보다 먼저 시작하되 기다리지 않는다.
              // (iOS는 사용자 동작 안에서 권한을 물어야 하고, 구독/서버 저장이
              //  실패해도 기기 예약 자체는 저장돼야 한다. 서버 VAPID 키가
              //  아직 없으면 구독만 건너뛰고 기기 알림으로 동작한다)
              void ensureWebPushSubscription().catch(() => {});
              // 일정이 아직 발표 안 된 지역(대부분)은 날짜가 없다.
              // 그래도 예약 자체는 저장해 버튼이 반응하게 하고,
              // 일정이 앱 데이터에 들어오면 그 날짜로 알림이 동작한다.
              await saveSupportReminder({
                courseId: course.id,
                courseTitle: course.title,
                region: regionName,
                applyDate: reminderDate || '',
              });
              setApplyDate(reminderDate || '');
              setReminderSaved(true);
            },
          },
          {
            label: t('신청페이지'),
            icon: 'globe-outline' as const,
            onPress: () => {
              const url = supportApplyUrlFor(supportRegionName(course) || course.region);
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.open(url, '_blank', 'noopener,noreferrer');
              } else {
                void Linking.openURL(url);
              }
            },
          },
          {
            label: t('신청 도우미'),
            icon: 'clipboard-outline' as const,
            onPress: () => setIsHelperOpen(true),
          },
          {
            label: t('신청서류'),
            icon: 'folder-outline' as const,
            onPress: () => router.push('/notes?tab=support'),
          },
        ]).map((item) => (
          <Pressable
            key={item.label}
            onPress={() => void requireAuth(item.onPress)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.supportActionBtn,
              item.label === t('알림 예정') && styles.supportActionBtnAlert,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={item.icon}
              size={20}
              color={item.label === t('알림 예정') ? '#FFFFFF' : THEME.primary}
            />
            <Text style={[
              styles.supportActionText,
              item.label === t('알림 예정') && styles.supportActionTextAlert,
            ]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      ) : introTab === 'intro' ? (
      <View style={styles.actionBar}>
        <View style={styles.actionPrimary}>
          <Button
            label={t('답사 시작하기')}
            icon="play"
            variant="accent"
            onPress={() => void requireAuth(openStartSettings)}
          />
        </View>
      </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingBottom: 112 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  hero: {
    height: HERO_HEIGHT,
    justifyContent: 'flex-end',
    backgroundColor: THEME.primary,
    overflow: 'hidden',
  },
  heroButton: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.scrim,
    zIndex: 20,
    elevation: 20,
  },
  saveHeroButton: {
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  saveHeroButtonActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  backButton: { left: SPACE.lg },
  guideButton: { right: SPACE.lg },
  shareButton: { right: SPACE.lg + 104 },
  heroText: {
    zIndex: 2,
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.xl,
    gap: SPACE.sm,
  },
  title: {
    ...TYPE.display,
    fontFamily: FONT.serif,
    color: '#FFFFFF',
  },
  subtitle: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: '#FFFFFF',
  },
  coordVerifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  coordVerifiedText: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  supportText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.inkMuted, lineHeight: 22, marginTop: SPACE.sm },
  supportButton: {
    marginTop: SPACE.md, backgroundColor: THEME.primary, borderRadius: RADIUS.pill,
    paddingVertical: 12, alignItems: 'center',
  },
  supportButtonText: { color: THEME.onPrimary, fontWeight: '700', fontFamily: FONT.sans },
  introTabs: {
    flexDirection: 'row', gap: SPACE.sm,
    marginHorizontal: SPACE.lg, marginTop: SPACE.lg,
  },
  introTab: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
    borderRadius: RADIUS.lg, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border,
  },
  introTabActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  introTabDisabled: { opacity: 0.45 },
  introTabText: { fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  introTabTextActive: { color: THEME.onPrimary },
  introTabTextDisabled: { color: THEME.inkMuted },
  supportActionBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    flexDirection: 'row', gap: SPACE.sm,
    paddingHorizontal: SPACE.lg, paddingTop: SPACE.sm, paddingBottom: SPACE.lg,
    backgroundColor: THEME.bg, borderTopWidth: 1, borderTopColor: THEME.border,
  },
  supportActionBtn: {
    flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10,
    borderRadius: RADIUS.lg, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border,
  },
  supportActionBtnAlert: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  supportActionTextAlert: { color: '#FFFFFF' },
  supportActionText: { fontFamily: FONT.sans, fontWeight: '700', fontSize: 13, color: THEME.ink },
  supportNoticeBanner: {
    marginTop: SPACE.sm, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md, backgroundColor: THEME.accentSoft,
    borderWidth: 1, borderColor: THEME.accent,
  },
  supportNoticeText: { fontFamily: FONT.sans, fontWeight: '700', fontSize: 13, lineHeight: 19, color: THEME.accent },
  supportRows: { marginTop: SPACE.sm, gap: 6 },
  supportRow: { flexDirection: 'row', gap: SPACE.md },
  supportRowLabel: { width: 96, flexShrink: 0, fontFamily: FONT.sans, fontWeight: '700', color: THEME.accent },
  supportRowValue: { flex: 1, fontFamily: FONT.sans, color: THEME.ink },
  supportPhoneLink: { fontFamily: FONT.sans, color: THEME.accent, fontWeight: '700', textDecorationLine: 'underline' },
  reminderRow: { flexDirection: 'row', gap: SPACE.sm, marginTop: SPACE.sm, alignItems: 'center' },
  reminderInput: {
    flex: 1, borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 10, fontSize: 15,
    fontFamily: FONT.sans, color: THEME.ink, backgroundColor: THEME.card,
  },
  reminderButton: {
    backgroundColor: THEME.accent, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 12, alignItems: 'center',
  },
  reminderCancel: { paddingHorizontal: SPACE.sm, paddingVertical: 12 },
  reminderCancelText: { color: THEME.inkMuted, fontWeight: '700', fontFamily: FONT.sans },
  reminderOutlineButton: {
    flex: 1, borderWidth: 1, borderColor: THEME.accent, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 12, alignItems: 'center',
  },
  reminderOutlineText: { color: THEME.accent, fontWeight: '700', fontFamily: FONT.sans },
  overviewCard: {
    marginHorizontal: SPACE.lg,
    marginTop: SPACE.lg,
    gap: SPACE.lg,
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    flexWrap: 'wrap',
  },
  overviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  overviewTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  saveCourseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: THEME.primary,
    backgroundColor: THEME.card,
  },
  saveCourseButtonActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  saveCourseText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  saveCourseTextActive: { color: THEME.onPrimary },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
  },
  metaText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  timelineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACE.xs,
    rowGap: SPACE.md,
  },
  timelineItem: {
    width: 72,
    flexBasis: 72,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 2,
  },
  timelineStop: { flex: 1, alignItems: 'center', gap: SPACE.sm },
  timelineDot: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timelineNumber: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  // 완료한 스팟: 번호 원을 딥그린으로 채우고 숫자는 흰색으로 바꿔 구분한다.
  timelineDotDone: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  timelineNumberDone: {
    color: THEME.onPrimary,
  },
  timelineText: {
    ...TYPE.body,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: THEME.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xl,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    borderRadius: RADIUS.lg,
    padding: SPACE.xl,
    gap: SPACE.lg,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW.floating,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  modalClose: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.cardWarm,
  },
  settingGroup: { gap: SPACE.sm },
  settingLabel: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  settingHint: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  guideRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  guideNumber: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideNumberText: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  guideText: {
    flex: 1,
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  actionBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.lg,
    flexDirection: 'row',
    gap: SPACE.md,
    backgroundColor: THEME.card,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    ...SHADOW.floating,
  },
  actionSecondary: { flex: 0.9 },
  actionPrimary: { flex: 1.2 },
});
