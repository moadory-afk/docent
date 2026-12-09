import React from 'react';
import {
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { router, Stack } from 'expo-router';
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
    coursePlans,
    toggleCoursePlanned,
    speakingId,
    speakHeritage,
  } = useDocent();

  const course = activeBundle.course;
  const image = course.coverImageUrl || FALLBACK_IMAGE;
  const isSaved = coursePlans[course.id] === 'planned';
  const isPlayingIntro = speakingId === activeBundle.intro.id;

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
            onPress={() => router.back()}
            style={styles.backButton}
            accessibilityLabel="뒤로가기"
          >
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroText}>
            <View style={styles.courseBadge}>
              <Ionicons name="walk-outline" size={14} color="#FFFFFF" />
              <Text style={styles.courseBadgeText}>답사 시작 안내</Text>
            </View>
            <Text style={styles.title}>{course.title}</Text>
            <Text style={styles.subtitle}>{course.subtitle}</Text>
            <Text style={styles.meta}>
              {course.region || '대한민국'} · {activeBundle.stops.length}개 스팟 · 약{' '}
              {course.totalWalkMinutes || 60}분
            </Text>
          </View>
        </View>

        <View style={styles.quickActions}>
          <Pressable
            onPress={() => toggleCoursePlanned(course.id)}
            style={[styles.quickAction, isSaved && styles.quickActionActive]}
          >
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={21}
              color={isSaved ? '#FFFFFF' : THEME.primary}
            />
            <Text style={[styles.quickActionText, isSaved && styles.quickActionTextActive]}>
              {isSaved ? '내 코스에 저장됨' : '나의 코스 저장'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => speakHeritage(activeBundle.intro)}
            style={[styles.quickAction, isPlayingIntro && styles.quickActionActive]}
          >
            <Ionicons
              name={isPlayingIntro ? 'stop-circle-outline' : 'headset-outline'}
              size={21}
              color={isPlayingIntro ? '#FFFFFF' : THEME.primary}
            />
            <Text style={[styles.quickActionText, isPlayingIntro && styles.quickActionTextActive]}>
              {isPlayingIntro ? '코스 안내 멈추기' : '코스 안내 듣기'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.body}>
          <Text style={styles.sectionTitle}>답사 설정</Text>

          <View style={styles.settingCard}>
            <View style={styles.settingHeader}>
              <View>
                <Text style={styles.settingTitle}>진행 방식</Text>
                <Text style={styles.settingHint}>
                  GPS는 실제 위치, 가상 답사는 지도 탭으로 이동합니다.
                </Text>
              </View>
              <Ionicons name="navigate-outline" size={20} color={THEME.primary} />
            </View>
            <View style={styles.choiceRow}>
              <ChoiceButton
                label="GPS 실제 답사"
                icon="locate-outline"
                active={locationMode === 'gps'}
                onPress={() => setLocationMode('gps')}
              />
              <ChoiceButton
                label="가상 답사"
                icon="footsteps-outline"
                active={locationMode === 'sim'}
                onPress={() => setLocationMode('sim')}
              />
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingHeader}>
              <View>
                <Text style={styles.settingTitle}>해설 종류</Text>
                <Text style={styles.settingHint}>답사 중 들을 해설 분위기를 선택하세요.</Text>
              </View>
              <Ionicons name="headset-outline" size={20} color={THEME.primary} />
            </View>
            <View style={styles.personaGrid}>
              {PERSONAS.map((item) => (
                <ChoiceButton
                  key={item}
                  label={PERSONA_META[item].shortLabel}
                  icon={PERSONA_ICONS[item]}
                  active={persona === item}
                  onPress={() => setPersona(item)}
                />
              ))}
            </View>
          </View>

          <View style={styles.settingCard}>
            <View style={styles.settingHeader}>
              <View>
                <Text style={styles.settingTitle}>해설 속도</Text>
                <Text style={styles.settingHint}>지도 화면에서도 다시 바꿀 수 있습니다.</Text>
              </View>
              <Ionicons name="speedometer-outline" size={20} color={THEME.primary} />
            </View>
            <View style={styles.speedRow}>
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

          <View style={styles.settingCard}>
            <View style={styles.settingHeader}>
              <View style={styles.settingCopy}>
                <Text style={styles.settingTitle}>스팟 접근 자동 안내</Text>
                <Text style={styles.settingHint}>반경 안에 들어오면 해설을 자동으로 시작합니다.</Text>
              </View>
              <Switch
                value={autoPlayOnApproach}
                onValueChange={setAutoPlayOnApproach}
                trackColor={{ false: THEME.border, true: THEME.primarySoft }}
                thumbColor={autoPlayOnApproach ? THEME.primary : '#FFFFFF'}
              />
            </View>
          </View>

          <View style={styles.guideCard}>
            <View style={styles.guideHeader}>
              <Ionicons name="information-circle-outline" size={19} color={THEME.accent} />
              <Text style={styles.guideTitle}>간단한 답사 방법</Text>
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

          <Pressable onPress={() => router.replace('/live')} style={styles.startButton}>
            <Ionicons name="play" size={18} color="#FFFFFF" />
            <Text style={styles.startButtonText}>답사 시작하기</Text>
          </Pressable>
        </View>
      </ScrollView>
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
  icon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.choiceButton, active && styles.choiceButtonActive]}>
      <Ionicons name={icon} size={17} color={active ? '#FFFFFF' : THEME.primary} />
      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1B2B25' },
  screenImage: { resizeMode: 'cover' },
  screenScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.38)' },
  content: { paddingBottom: 28 },
  hero: { height: 300, justifyContent: 'flex-end' },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.12)' },
  backButton: {
    position: 'absolute',
    top: 48,
    left: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  heroText: { padding: 20, gap: 7 },
  courseBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  courseBadgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  title: { color: '#FFFFFF', fontSize: 27, lineHeight: 34, fontWeight: '900' },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 13, lineHeight: 19 },
  meta: { color: 'rgba(255,255,255,0.86)', fontSize: 12, fontWeight: '700' },
  body: { padding: 16, gap: 12 },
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
    backgroundColor: 'rgba(255,255,255,0.88)',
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
    color: THEME.primary,
    fontSize: 11.5,
    fontWeight: '800',
  },
  quickActionTextActive: {
    color: '#FFFFFF',
  },
  sectionTitle: { fontSize: 19, fontWeight: '900', color: '#FFFFFF', marginBottom: 2 },
  settingCard: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.72)',
    padding: 14,
    gap: 12,
  },
  settingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  settingCopy: { flex: 1 },
  settingTitle: { fontSize: 14, fontWeight: '800', color: THEME.ink },
  settingHint: { marginTop: 3, fontSize: 11.5, lineHeight: 16, color: THEME.inkMuted },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
  },
  choiceButtonActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  choiceText: { color: THEME.ink, fontSize: 12, fontWeight: '700' },
  choiceTextActive: { color: '#FFFFFF' },
  personaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  speedRow: { flexDirection: 'row', gap: 8 },
  speedButton: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  speedButtonActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  speedText: { color: THEME.inkMuted, fontSize: 12, fontWeight: '800' },
  speedTextActive: { color: '#FFFFFF' },
  guideCard: { backgroundColor: 'rgba(255,248,236,0.94)', borderRadius: 16, padding: 14, gap: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.7)' },
  guideHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  guideTitle: { color: THEME.ink, fontSize: 14, fontWeight: '800' },
  guideRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  guideNumber: { width: 22, height: 22, borderRadius: 11, backgroundColor: THEME.primary, alignItems: 'center', justifyContent: 'center' },
  guideNumberText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  guideText: { flex: 1, color: THEME.ink, fontSize: 12, lineHeight: 18 },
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
