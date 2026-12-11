import React, { useEffect } from 'react';
import {
  Dimensions,
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PERSONA_META, THEME } from '@/constants/theme';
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

const PERSONA_ICONS: Record<DocentPersona, keyof typeof Ionicons.glyphMap> = {
  story: 'book-outline',
  kids: 'sparkles-outline',
  architecture: 'business-outline',
  travelogue: 'leaf-outline',
};

const SPEEDS = [0.8, 1.0, 1.2, 1.5];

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
  const distanceLabel = course.title.includes('불국사') ? '총 거리 1.8km' : `${activeBundle.stops.length}개 스팟`;

  return (
    <ImageBackground source={{ uri: image }} style={styles.screen} imageStyle={styles.screenImage}>
      <View style={styles.screenScrim} />
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={styles.hero}>
          <View style={styles.heroScrim} />
          <Pressable
            onPress={() => router.push('/')}
            style={styles.backButton}
            accessibilityLabel="뒤로가기"
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroText}>
            <Text style={styles.title}>{course.title}</Text>
            <Text style={styles.subtitle}>{course.subtitle}</Text>

          </View>
        </View>

        <View style={styles.overviewCard}>
          <View style={styles.overviewHeader}>
            <View style={styles.overviewTitleRow}>
              <Ionicons name="compass-outline" size={18} color="#FFFFFF" />
              <Text style={styles.overviewTitle}>코스 소개</Text>
            </View>
            <Pressable onPress={() => router.push('/course-edit')} style={[styles.saveCourseButton, isSaved && styles.saveCourseButtonActive]}>
              <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={16} color="#FFFFFF" />
              <Text style={styles.saveCourseText}>{isSaved ? '내 코스 편집' : '나만의 코스 만들기'}</Text>
            </Pressable>
          </View>
          {course.stamp ? (
            <View style={[styles.courseStampBadge, { backgroundColor: course.stamp.color || '#2563EB' }]}>
              {course.stamp.imageUrl ? (
                <Image source={{ uri: course.stamp.imageUrl }} style={styles.courseStampImage} resizeMode="cover" />
              ) : (
                <Text style={styles.courseStampIcon}>{course.stamp.icon || '✦'}</Text>
              )}
              <Text style={styles.courseStampText}>{course.stamp.label || '코스 스탬프'}</Text>
            </View>
          ) : null}
          <View style={styles.metaRow}>
            <View style={styles.metaBadge}><Ionicons name="navigate-outline" size={14} color="#BFDBFE" /><Text style={styles.metaText}>{distanceLabel}</Text></View>
            <View style={styles.metaBadge}><Ionicons name="time-outline" size={14} color="#BFDBFE" /><Text style={styles.metaText}>약 {course.totalWalkMinutes || 90}분</Text></View>
            <View style={styles.metaBadge}><Ionicons name="trending-up-outline" size={14} color="#BFDBFE" /><Text style={styles.metaText}>{course.difficulty || '보통'}</Text></View>
          </View>
          <View style={styles.timelineGrid}>
            {routeNames.map((name, index) => (
              <View key={name + index} style={styles.timelineItem}>
                <View style={styles.timelineStop}>
                  <View style={styles.timelineDot} />
                  <Text style={styles.timelineText} numberOfLines={3}>{name}</Text>
                </View>
                {index < routeNames.length - 1 ? <Ionicons name="arrow-forward" size={13} color="rgba(255,255,255,0.5)" /> : null}
              </View>
            ))}
          </View>
        </View>

        <Modal
          visible={isStartSettingsOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsStartSettingsOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.startSettingsModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>답사 설정</Text>
                <Pressable onPress={() => setIsStartSettingsOpen(false)} style={styles.modalClose} accessibilityLabel="설정 닫기">
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </Pressable>
              </View>
          <View style={styles.body}>
          <View style={styles.settingsPanel}>
            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>진행 방식</Text>
              <View style={[styles.settingControl, styles.choiceRow]}>
                <ChoiceButton
                  label="GPS 실제"
                  icon="navigate-outline"
                  active={locationMode === 'gps'}
                  onPress={() => setLocationMode('gps')}
                />
                <ChoiceButton
                  label="가상"
                  active={locationMode === 'sim'}
                  onPress={() => setLocationMode('sim')}
                />
              </View>
            </View>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>해설 종류</Text>
              <View style={[styles.settingControl, styles.personaGrid]}>
                {PERSONAS.map((item) => (
                  <ChoiceButton
                    key={item}
                    label={PERSONA_META[item].shortLabel}
                    active={persona === item}
                    onPress={() => setPersona(item)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.settingRow}>
              <Text style={styles.settingLabel}>해설 속도</Text>
              <View style={[styles.settingControl, styles.speedRow]}>
                {SPEEDS.map((speed) => (
                  <Pressable
                    key={speed}
                    onPress={() => setSpeechRate(speed)}
                    style={[styles.speedButton, Math.abs(speechRate - speed) < 0.05 && styles.speedButtonActive]}
                  >
                    <Text style={[styles.speedText, Math.abs(speechRate - speed) < 0.05 && styles.speedTextActive]}>
                      {speed.toFixed(1)}x
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={[styles.settingRow, styles.lastSettingRow]}>
              <Text style={styles.settingLabel}>자동안내</Text>
              <View style={[styles.settingControl, styles.speedRow]}>
                {[
                  { label: '수동', radius: 0 },
                  { label: '10m', radius: 10 },
                  { label: '30m', radius: 30 },
                  { label: '50m', radius: 50 },
                ].map((option) => {
                  const active = option.radius === 0
                    ? !autoPlayOnApproach
                    : autoPlayOnApproach && notifyRadiusMeters === option.radius;
                  return (
                    <Pressable
                      key={option.label}
                      onPress={() => {
                        setAutoPlayOnApproach(option.radius > 0);
                        if (option.radius > 0) setNotifyRadiusMeters(option.radius);
                      }}
                      style={[styles.speedButton, active && styles.speedButtonActive]}
                    >
                      <Text style={[styles.speedText, active && styles.speedTextActive]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>



        </View>
              <Pressable
                onPress={() => {
                  setIsStartSettingsOpen(false);
                  router.replace('/live');
                }}
                style={styles.modalStartButton}
              >
                <Ionicons name="play" size={18} color="#FFFFFF" />
                <Text style={styles.modalStartButtonText}>이 설정으로 탐방 시작</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </ScrollView>

      <Modal visible={isGuideOpen} transparent animationType="fade" onRequestClose={() => setIsGuideOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.guideModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>간단한 답사 방법</Text>
              <Pressable onPress={() => setIsGuideOpen(false)} style={styles.modalClose} accessibilityLabel="안내 닫기">
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            {[
              '지도를 보며 다음 장소로 이동합니다.',
              '스팟에 가까워지면 해설과 현장 포인트를 확인합니다.',
              '카드를 위로 올리면 체크리스트와 현장 담벼락을 사용할 수 있습니다.',
            ].map((item, index) => (
              <View key={item} style={styles.guideRow}>
                <View style={styles.guideNumber}><Text style={styles.guideNumberText}>{index + 1}</Text></View>
                <Text style={styles.guideText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      </Modal>

      <View style={styles.actionBar}>
        <Pressable onPress={() => speakHeritage(activeBundle.intro)} style={styles.secondaryAction}>
          <Ionicons name={isPlayingIntro ? 'stop-circle-outline' : 'headset-outline'} size={18} color="#FFFFFF" />
          <Text style={styles.secondaryActionText}>{isPlayingIntro ? '안내 멈추기' : '코스 안내 듣기'}</Text>
        </Pressable>
        <Pressable onPress={() => setIsStartSettingsOpen(true)} style={styles.primaryAction}>
          <Ionicons name="play" size={18} color="#FFFFFF" />
          <Text style={styles.primaryActionText}>탐방 시작하기</Text>
        </Pressable>
      </View>
    </ImageBackground>
  );
}

function ChoiceButton({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.choiceButton, active && styles.choiceButtonActive]}>
      {icon ? <Ionicons name={icon} size={16} color={active ? '#FFFFFF' : THEME.primary} /> : null}
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1B2B25' },
  screenImage: { resizeMode: 'cover' },
  screenScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent' },
  content: { paddingBottom: 124, minHeight: Dimensions.get('window').height, justifyContent: 'space-between' },
  hero: { height: 300, justifyContent: 'flex-start' },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'transparent' },
  backButton: {
    position: 'absolute',
    top: 48,
    left: 16,
    width: 38,
    height: 34,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.32)',
    zIndex: 20,
    elevation: 20,
  },
  heroText: { paddingHorizontal: 20, paddingTop: 112, gap: 7 },
  courseBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  courseBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  title: { color: '#FFFFFF', fontSize: 27, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 19 },
  meta: { color: 'rgba(255,255,255,0.86)', fontSize: 12, fontWeight: '700' },
  body: { padding: 16, gap: 10, width: '100%' },
  quickActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  quickAction: {
    flex: 1,
    minHeight: 58,
    borderRadius: 15,
    backgroundColor: 'rgba(15,23,42,0.42)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  quickActionActive: {
    backgroundColor: 'rgba(46,71,57,0.9)',
    borderColor: 'rgba(255,255,255,0.9)',
  },
  quickActionText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  quickActionTextActive: {
    color: '#FFFFFF',
  },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  sectionTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF' },
  infoButton: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  infoButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  overviewCard: { backgroundColor: 'rgba(48,30,18,0.30)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', padding: 15, gap: 14, marginHorizontal: 16 },
  overviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  overviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  overviewTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  overviewMeta: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700' },
  saveCourseButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.48)', backgroundColor: 'rgba(255,255,255,0.1)' },
  saveCourseButtonActive: { backgroundColor: 'rgba(37,99,235,0.78)', borderColor: 'rgba(191,219,254,0.8)' },
  saveCourseText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  courseStampBadge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)' },
  courseStampImage: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  courseStampIcon: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  courseStampText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  metaBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(37,99,235,0.22)', borderWidth: 1, borderColor: 'rgba(147,197,253,0.32)' },
  metaText: { color: '#DBEAFE', fontSize: 10.5, fontWeight: '800' },
  timelineGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', columnGap: 4, rowGap: 8 },
  timelineItem: { width: 68, minWidth: 68, flexGrow: 0, flexBasis: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 2 },
  timelineStop: { flex: 1, alignItems: 'center', gap: 5 },
  timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#60A5FA', borderWidth: 2, borderColor: '#DBEAFE' },
  timelineText: { color: 'rgba(255,255,255,0.9)', fontSize: 15.75, lineHeight: 20, fontWeight: '700', textAlign: 'center' },
  settingsPanel: { backgroundColor: 'rgba(15,23,42,0.34)', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.72)', overflow: 'hidden' },
  settingRow: { minHeight: 50, paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)' },
  lastSettingRow: { borderBottomWidth: 0 },
  settingLabel: { width: 70, color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  settingControl: { flex: 1, alignItems: 'flex-end', justifyContent: 'center' },
  choiceRow: { flexDirection: 'row', gap: 6 },
  choiceButton: {
    flex: 1,
    minHeight: 34,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 3,
    minWidth: 0,
  },
  choiceButtonActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  choiceText: { color: 'rgba(255,255,255,0.82)', fontSize: 10.5, fontWeight: '700', flexShrink: 1 },
  choiceTextActive: { color: '#FFFFFF' },
  personaGrid: { flexDirection: 'row', gap: 3, alignItems: 'stretch' },
  speedRow: { flexDirection: 'row', gap: 4 },
  speedButton: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  speedButtonActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  speedText: { color: 'rgba(255,255,255,0.82)', fontSize: 12, fontWeight: '800' },
  speedTextActive: { color: '#FFFFFF' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  startSettingsModal: {
    width: '92%',
    maxWidth: 420,
    maxHeight: '82%',
    borderRadius: 24,
    padding: 4,
    backgroundColor: 'rgba(40,29,23,0.96)',
    overflow: 'hidden',
  },
  modalStartButton: {
    marginHorizontal: 16,
    marginBottom: 16,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
  },
  modalStartButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  guideModal: { width: '100%', maxWidth: 390, backgroundColor: 'rgba(40,28,22,0.98)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)', padding: 18, gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  modalClose: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  guideHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  guideTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  guideRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  guideNumber: { width: 22, height: 22, borderRadius: 11, backgroundColor: THEME.primary, alignItems: 'center', justifyContent: 'center' },
  guideNumberText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  guideText: { flex: 1, color: 'rgba(255,255,255,0.82)', fontSize: 12, lineHeight: 18 },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 430, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 18, flexDirection: 'row', gap: 10, backgroundColor: 'rgba(3,7,18,0.72)', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.16)' },
  secondaryAction: { flex: 0.9, minHeight: 52, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  secondaryActionText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  primaryAction: { flex: 1.2, minHeight: 52, borderRadius: 15, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  primaryActionText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '900' },
  startButton: {
    marginTop: 4,
    height: 54,
    borderRadius: 16,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  startButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
});
