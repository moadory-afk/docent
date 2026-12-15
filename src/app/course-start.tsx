import React, { useEffect } from 'react';
import {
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
import { useT } from '@/i18n';
import SupportBadge from '@/components/SupportBadge';
import { isSupportCourse, supportProgramFor, supportRegionName, SUPPORT_OFFICE, SUPPORT_OFFICIAL_URL, SUPPORT_NOTES, SUPPORT_PHONES } from '@/data/supportRegions';
import { loadSupportReminders, removeSupportReminder, saveSupportReminder } from '@/services/supportReminder';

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
  const [introTab, setIntroTab] = React.useState<'intro' | 'support'>('intro');
  const [applyDate, setApplyDate] = React.useState('');
  const [reminderSaved, setReminderSaved] = React.useState(false);
  React.useEffect(() => {
    loadSupportReminders().then((list) => {
      const found = list.find((r) => r.courseId === course.id);
      if (found) { setApplyDate(found.applyDate); setReminderSaved(true); }
    });
  }, [course.id]);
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.hero}>
          <CoverImage
            width={800}
            source={{ uri: image }}
            accessibilityLabel={t('{title} 대표 사진', { title: course.title })}
          />
          <PhotoScrim height="52%" />
          <SupportBadge course={course} style={{ top: insets.top + SPACE.md + 52 }} />
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel={t('뒤로가기')}
            style={({ pressed }) => [styles.heroButton, styles.backButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={shareCourse}
            accessibilityRole="button"
            accessibilityLabel={t('코스 공유하기')}
            style={({ pressed }) => [styles.heroButton, styles.shareButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={22} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => setIsGuideOpen(true)}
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
          </View>
        </View>

        <View style={styles.introTabs}>
          <Pressable
            onPress={() => setIntroTab('intro')}
            accessibilityRole="tab"
            accessibilityState={{ selected: introTab === 'intro' }}
            style={({ pressed }) => [styles.introTab, introTab === 'intro' && styles.introTabActive, pressed && styles.pressed]}
          >
            <Text style={[styles.introTabText, introTab === 'intro' && styles.introTabTextActive]}>{t('코스 소개')}</Text>
          </Pressable>
          <Pressable
            onPress={() => { if (isSupportCourse(course)) setIntroTab('support'); }}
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
                    done
                      ? `${index + 1}. ${stop.name}, ${t('완료')}`
                      : `${index + 1}. ${stop.name}`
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
            {(() => {
              const regionName = supportRegionName(course) || course.region;
              const program = supportProgramFor(regionName);
              const rows: [string, string][] = [
                [t('지원처'), SUPPORT_OFFICE[regionName] || regionName],
                [t('지원금'), t('여행경비의 50% (청년 70%, 1인 최대 10만원·2인 이상 20만원)')],
                [t('지원방법'), t('모바일 지역사랑상품권(지역화폐) 환급')],
                [t('신청방법'), t('여행 전 사전신청 → 여행 후 영수증 정산 신청')],
                [
                  t('신청'),
                  (() => {
                    const fmt = (d?: string) => (d ? d.slice(5).replace('-', '.') : '');
                    const today = new Date().toISOString().slice(0, 10);
                    if (!program) return t('준비중 (2027년 일정 발표 전)');
                    const range = program.openDate
                      ? `${fmt(program.openDate)}~${fmt(program.closeDate)}`
                      : `~${fmt(program.closeDate)}`;
                    if (program.openDate && program.openDate > today) return t('준비중 ({range})', { range });
                    if (program.closeDate && program.closeDate < today) return t('마감 ({range})', { range });
                    return t('접수중 ({range}){note}', {
                      range,
                      note: program.note ? ` · ${program.note}` : '',
                    });
                  })(),
                ],
                [
                  t('여행기간'),
                  program?.travelStart && program?.travelEnd
                    ? `${program.travelStart.slice(5).replace('-', '.')}~${program.travelEnd.slice(5).replace('-', '.')}`
                    : t('2027년 일정 발표 전'),
                ],
                [t('문의전화'), SUPPORT_PHONES[regionName] || '1660-3609'],
                [t('지원조건'), t('거주지(주민등록상) 인접 지역 신청 제한')],
                [t(''), t('여행 전 사전신청 필수 (미신청 시 환급 불가)')],
                ...(SUPPORT_NOTES[regionName]
                  ? [[t(''), SUPPORT_NOTES[regionName]] as [string, string]]
                  : []),
                [t(''), t('예산 소진 시 조기 마감')],
                [t(''), t('환급 지역화폐 사용기한 내 사용')],
              ];
              return (
                <View style={styles.supportRows}>
                  {rows.map(([label, value]) => (
                    <View key={label} style={styles.supportRow}>
                      <Text style={styles.supportRowLabel}>{label}</Text>
                      <Text style={styles.supportRowValue}>{value}</Text>
                    </View>
                  ))}
                </View>
              );
            })()}
            {(() => {
              const regionName = supportRegionName(course) || course.region;
              const program = supportProgramFor(regionName);
              const todayStr = new Date().toISOString().slice(0, 10);
              const openFuture = program?.openDate && program.openDate > todayStr;
              const reminderDate = openFuture ? program.openDate : program?.closeDate;
              return (
                <>
                  <View style={styles.reminderRow}>
                    <Pressable
                      onPress={() => {
                        if (Platform.OS === 'web' && typeof window !== 'undefined') {
                          window.open(SUPPORT_OFFICIAL_URL, '_blank', 'noopener,noreferrer');
                        } else {
                          void Linking.openURL(SUPPORT_OFFICIAL_URL);
                        }
                      }}
                      accessibilityRole="link"
                      style={({ pressed }) => [styles.reminderButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.supportButtonText}>{t('공식 신청 페이지')}</Text>
                    </Pressable>
                    <Pressable
                      onPress={async () => {
                        const text = `${regionName} 반값여행 신청 페이지`;
                        try {
                          if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
                            await navigator.share({ title: text, text, url: SUPPORT_OFFICIAL_URL });
                          } else if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
                            await navigator.clipboard.writeText(SUPPORT_OFFICIAL_URL);
                          } else {
                            await Share.share({ title: text, message: `${text}\n${SUPPORT_OFFICIAL_URL}`, url: SUPPORT_OFFICIAL_URL });
                          }
                        } catch {}
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.reminderOutlineButton, pressed && styles.pressed]}
                    >
                      <Text style={styles.reminderOutlineText}>{t('PC로 링크 보내기')}</Text>
                    </Pressable>
                    {reminderDate ? (
                      <Pressable
                        onPress={async () => {
                          if (reminderSaved) {
                            await removeSupportReminder(course.id);
                            setReminderSaved(false);
                            return;
                          }
                          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
                            await Notification.requestPermission().catch(() => {});
                          }
                          await saveSupportReminder({
                            courseId: course.id,
                            courseTitle: course.title,
                            region: regionName,
                            applyDate: reminderDate,
                          });
                          setReminderSaved(true);
                        }}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.reminderOutlineButton, pressed && styles.pressed]}
                      >
                        <Text style={styles.reminderOutlineText}>
                          {reminderSaved
                            ? t('알림 예약됨 · 취소')
                            : openFuture
                              ? t('오픈 하루 전 알림')
                              : t('마감 하루 전 알림')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </>
              );
            })()}
            <Pressable
              onPress={() => router.push('/notes?tab=support')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.supportButton, pressed && styles.pressed]}
            >
              <Text style={styles.supportButtonText}>{t('지원금 보관함 열기')}</Text>
            </Pressable>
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
              label={t('이 설정으로 탐방 시작')}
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

      <View style={styles.actionBar}>
        <View style={styles.actionSecondary}>
          <Button
            label={isPlayingIntro ? t('안내 멈추기') : t('코스 안내 듣기')}
            icon={isPlayingIntro ? 'stop-circle-outline' : 'headset-outline'}
            variant="outline"
            onPress={() => speakHeritage(activeBundle.intro)}
          />
        </View>
        <View style={styles.actionPrimary}>
          <Button
            label={t('탐방 시작하기')}
            icon="play"
            variant="accent"
            onPress={openStartSettings}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingBottom: 112 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  hero: {
    height: 300,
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
  backButton: { left: SPACE.lg },
  guideButton: { right: SPACE.lg },
  shareButton: { right: SPACE.lg + 52 },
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
  supportRows: { marginTop: SPACE.sm, gap: 6 },
  supportRow: { flexDirection: 'row', gap: SPACE.md },
  supportRowLabel: { width: 72, fontFamily: FONT.sans, fontWeight: '700', color: THEME.accent },
  supportRowValue: { flex: 1, fontFamily: FONT.sans, color: THEME.ink },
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
