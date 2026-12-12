import React, { useEffect } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, PhotoScrim, SegmentedControl } from '@/components/ui';
import { FONT, PERSONA_META, RADIUS, SHADOW, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { DocentPersona } from '@/types/heritage';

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

export default function CourseStartScreen() {
  const { courseId } = useLocalSearchParams<{ courseId?: string }>();
  const {
    activeBundle,
    locationMode,
    setLocationMode,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    autoPlayOnApproach,
    setAutoPlayOnApproach,
    notifyRadiusMeters,
    setNotifyRadiusMeters,
    coursePlans,
    speakingId,
    speakHeritage,
    selectCourse,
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
  const [isStartSettingsOpen, setIsStartSettingsOpen] = React.useState(false);
  const routeNames = activeBundle.stops.map((stop) => stop.name);
  const insets = useSafeAreaInsets();

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const metaItems: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { icon: 'location-outline', label: `${activeBundle.stops.length}개 스팟` },
  ];
  if (course.totalWalkMinutes > 0) {
    metaItems.push({ icon: 'time-outline', label: `약 ${course.totalWalkMinutes}분` });
  }
  if (course.difficulty) {
    metaItems.push({ icon: 'trending-up-outline', label: course.difficulty });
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
          <Image
            source={{ uri: image }}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityLabel={`${course.title} 대표 사진`}
          />
          <PhotoScrim height="55%" />
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="뒤로가기"
            style={({ pressed }) => [styles.heroButton, styles.backButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={() => setIsGuideOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="답사 방법 안내 열기"
            style={({ pressed }) => [styles.heroButton, styles.guideButton, { top: insets.top + SPACE.md }, pressed && styles.pressed]}
          >
            <Ionicons name="information-outline" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroText}>
            <Text style={[styles.title, { wordBreak: 'keep-all' } as any]}>{course.title}</Text>
            {course.subtitle ? (
              <Text style={[styles.subtitle, { wordBreak: 'keep-all' } as any]}>{course.subtitle}</Text>
            ) : null}
          </View>
        </View>

        <Card style={styles.overviewCard}>
          <View style={styles.overviewHeader}>
            <View style={styles.overviewTitleRow}>
              <View style={styles.sealMark} />
              <Text style={styles.overviewTitle}>코스 소개</Text>
            </View>
            <Pressable
              onPress={() => router.push('/course-edit')}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? '내 코스 편집' : '나만의 코스 만들기'}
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
                {isSaved ? '내 코스 편집' : '나만의 코스 만들기'}
              </Text>
            </Pressable>
          </View>

          {course.stamp ? (
            <View style={styles.courseStampBadge}>
              {course.stamp.imageUrl ? (
                <Image
                  source={{ uri: course.stamp.imageUrl }}
                  style={styles.courseStampImage}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="ribbon-outline" size={16} color={THEME.accent} />
              )}
              <Text style={styles.courseStampText}>
                {course.stamp.label || '코스 스탬프'}
              </Text>
            </View>
          ) : null}

          <View style={styles.metaRow}>
            {metaItems.map((item) => (
              <View key={item.label} style={styles.metaBadge}>
                <Ionicons name={item.icon} size={14} color={THEME.primary} />
                <Text style={styles.metaText}>{item.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.timelineGrid}>
            {routeNames.map((name, index) => (
              <View key={name + index} style={styles.timelineItem}>
                <View style={styles.timelineStop}>
                  <View style={styles.timelineDot}>
                    <Text style={styles.timelineNumber}>{index + 1}</Text>
                  </View>
                  <Text style={[styles.timelineText, { wordBreak: 'keep-all' } as any]} numberOfLines={3}>
                    {name}
                  </Text>
                </View>
                {index < routeNames.length - 1 ? (
                  <Ionicons name="arrow-forward" size={13} color={THEME.inkLight} />
                ) : null}
              </View>
            ))}
          </View>
        </Card>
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
              <Text style={styles.modalTitle}>답사 설정</Text>
              <Pressable
                onPress={() => setIsStartSettingsOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="설정 닫기"
                style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>진행 방식</Text>
              <SegmentedControl
                options={[
                  { value: 'gps', label: 'GPS 실제' },
                  { value: 'sim', label: '가상' },
                ]}
                value={locationMode}
                onChange={setLocationMode}
              />
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>해설 종류</Text>
              <SegmentedControl
                options={PERSONAS.map((item) => ({
                  value: item,
                  label: PERSONA_META[item].shortLabel,
                }))}
                value={persona}
                onChange={setPersona}
              />
            </View>

            <View style={styles.settingGroup}>
              <Text style={styles.settingLabel}>해설 속도</Text>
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
              <Text style={styles.settingLabel}>자동안내</Text>
              <SegmentedControl
                options={AUTO_OPTIONS.map((option) => ({
                  value: String(option.radius),
                  label: option.label,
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
              label="이 설정으로 탐방 시작"
              icon="play"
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
              <Text style={styles.modalTitle}>간단한 답사 방법</Text>
              <Pressable
                onPress={() => setIsGuideOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="안내 닫기"
                style={({ pressed }) => [styles.modalClose, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>
            {[
              '지도를 보며 다음 장소로 이동합니다.',
              '스팟에 가까워지면 해설과 현장 포인트를 확인합니다.',
              '카드를 위로 올리면 체크리스트와 현장 담벼락을 사용할 수 있습니다.',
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
            label={isPlayingIntro ? '안내 멈추기' : '코스 안내 듣기'}
            icon={isPlayingIntro ? 'stop-circle-outline' : 'headset-outline'}
            variant="outline"
            onPress={() => speakHeritage(activeBundle.intro)}
          />
        </View>
        <View style={styles.actionPrimary}>
          <Button
            label="탐방 시작하기"
            icon="play"
            onPress={() => setIsStartSettingsOpen(true)}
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
  heroImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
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
  heroText: {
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
  sealMark: {
    width: 8,
    height: 8,
    backgroundColor: THEME.accent,
  },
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
  courseStampBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: THEME.accent,
    backgroundColor: THEME.accentSoft,
  },
  courseStampImage: {
    width: 28,
    height: 28,
    borderRadius: RADIUS.pill,
  },
  courseStampText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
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
