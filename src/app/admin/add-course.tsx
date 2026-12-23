import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageTitle } from '@/components/ui';
import { SPACE, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import {
  CourseRegionCategory,
  CourseTheme,
  HeritageCourseBundle,
  HeritagePoint,
} from '@/types/heritage';
import { useT } from '@/i18n';

const REGIONS: CourseRegionCategory[] = [
  '전라',
  '경상',
  '서울·경기',
  '충청',
  '강원·제주',
  '해외',
  '기타',
];

const THEMES: CourseTheme[] = [
  '사찰·신앙',
  '역사·유적',
  '항구·바다',
  '마을·골목',
  '자연·산책',
  '근대·도시',
  '시장·먹거리',
  '야경·전망',
];

const DEFAULT_COVER_URL =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c2/Seonamsa_Entrance_11-06752.JPG/960px-Seonamsa_Entrance_11-06752.JPG';

interface DraftStop {
  key: string;
  name: string;
  designation: string;
  era: string;
  latitude: string;
  longitude: string;
  approachCue: string;
  storyText: string;
  imageUrl: string;
}

export default function AdminAddCourseScreen() {
  const t = useT();
  const { addCustomCourse } = useDocent();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [regionCategory, setRegionCategory] =
    useState<CourseRegionCategory>('경상');
  const [regionDetail, setRegionDetail] = useState('');
  // 테마는 중복 지정할 수 있다. 첫 번째가 대표 테마다.
  const [themes, setThemes] = useState<CourseTheme[]>(['역사·유적']);
  const theme = themes[0];
  const toggleTheme = (option: CourseTheme) =>
    setThemes((prev) =>
      prev.includes(option)
        ? prev.length > 1
          ? prev.filter((item) => item !== option)
          : prev
        : [...prev, option]
    );
  const [walkMinutes, setWalkMinutes] = useState('35');
  const [trailheadName, setTrailheadName] = useState('');
  const [startLat, setStartLat] = useState('36.5389');
  const [startLon, setStartLon] = useState('128.5186');
  const [coverUrl, setCoverUrl] = useState('');

  const [stops, setStops] = useState<DraftStop[]>([
    {
      key: 'stop-1',
      name: '',
      designation: '유네스코 세계유산',
      era: '조선 시대',
      latitude: '',
      longitude: '',
      approachCue: '',
      storyText: '',
      imageUrl: '',
    },
  ]);

  const handleAddStop = () => {
    setStops((prev) => [
      ...prev,
      {
        key: `stop-${Date.now()}`,
        name: '',
        designation: '지정 문화유산',
        era: '조선 시대',
        latitude: '',
        longitude: '',
        approachCue: '',
        storyText: '',
        imageUrl: '',
      },
    ]);
  };

  const handleRemoveStop = (key: string) => {
    if (stops.length <= 1) {
      Alert.alert(t('안내'), t('최소 1개 이상의 스팟이 필요합니다.'));
      return;
    }
    setStops((prev) => prev.filter((s) => s.key !== key));
  };

  const updateStop = (key: string, field: keyof DraftStop, val: string) => {
    setStops((prev) =>
      prev.map((s) => (s.key === key ? { ...s, [field]: val } : s))
    );
  };

  const handleSave = () => {
    if (!title.trim()) {
      Alert.alert(t('입력 필요'), t('코스 이름을 입력해 주세요.'));
      return;
    }
    const validStops = stops.filter((s) => s.name.trim().length > 0);
    if (validStops.length === 0) {
      Alert.alert(t('입력 필요'), t('최소 1개 스팟의 이름을 입력해 주세요.'));
      return;
    }

    const baseLat = Number(startLat) || 36.5389;
    const baseLon = Number(startLon) || 128.5186;
    const courseId = `custom-${Date.now()}`;
    const resolvedCover = coverUrl.trim() || DEFAULT_COVER_URL;

    const builtStops: HeritagePoint[] = validStops.map((draft, idx) => {
      const lat = Number(draft.latitude) || baseLat + (idx + 1) * 0.0005;
      const lon = Number(draft.longitude) || baseLon + (idx + 1) * 0.0004;
      const stopId = `${courseId}-stop-${idx + 1}`;
      const nextStopId =
        idx < validStops.length - 1 ? `${courseId}-stop-${idx + 2}` : undefined;
      const baseStory =
        draft.storyText.trim() ||
        `${draft.name.trim()}에 도착했습니다. ${draft.approachCue.trim() || '주변 건축과 풍경을 천천히 살펴보세요.'}`;

      return {
        id: stopId,
        order: idx + 1,
        name: draft.name.trim(),
        hanja: '',
        designation: draft.designation.trim() || '문화유산',
        era: draft.era.trim() || '역사 유산',
        coords: { latitude: lat, longitude: lon },
        triggerRadiusMeters: 40,
        walkMinutesFromPrev: 3,
        summary: baseStory.slice(0, 70),
        approachCue:
          draft.approachCue.trim() || '정면과 주변 지형을 천천히 살펴보세요.',
        imageUrl: draft.imageUrl.trim() || resolvedCover,
        imageCaption: `${draft.name.trim()} (관리자 등록)`,
        aliases: [draft.name.trim()],
        scripts: {
          story: {
            title: `${draft.name.trim()} 이야기`,
            durationLabel: '약 1분 30초',
            body: baseStory,
          },
          kids: {
            title: `KIDS를 위한 ${draft.name.trim()}`,
            durationLabel: '약 1분',
            body: `${draft.name.trim()}에 왔어요! ${baseStory}`,
          },
          architecture: {
            title: `${draft.name.trim()} 구조와 역사`,
            durationLabel: '약 1분 30초',
            body: baseStory,
          },
          travelogue: {
            title: `${draft.name.trim()} 답사기`,
            durationLabel: '약 1분 30초',
            body: baseStory,
          },
        },
        walkingInterlude: nextStopId
          ? {
              title: `${validStops[idx + 1].name.trim()}으로 이동하며`,
              durationLabel: '약 40초',
              body: `이제 다음 장소인 ${validStops[idx + 1].name.trim()} 방향으로 천천히 걸어가 보겠습니다.`,
            }
          : undefined,
        checklist: [
          {
            id: `${stopId}-chk`,
            text: draft.approachCue.trim() || `${draft.name.trim()} 핵심 포인트 관찰하기`,
          },
        ],
        faqs: [],
        nextId: nextStopId,
      };
    });

    const introPoint: HeritagePoint = {
      id: `${courseId}-intro`,
      order: 0,
      name: trailheadName.trim() || `${title.trim()} 출발지`,
      hanja: '',
      designation: `${regionCategory} · ${theme}`,
      era: '답사 시작',
      coords: { latitude: baseLat, longitude: baseLon },
      triggerRadiusMeters: 50,
      walkMinutesFromPrev: 0,
      summary: subtitle.trim() || `${title.trim()} 오프닝 안내`,
      approachCue: `${builtStops[0].name} 방향으로 천천히 걸음을 옮겨 보세요.`,
      imageUrl: resolvedCover,
      imageCaption: `${title.trim()} 대표 이미지`,
      aliases: [],
      scripts: {
        story: {
          title: `${title.trim()} 오프닝`,
          durationLabel: '약 1분',
          body: `${title.trim()} 답사를 시작합니다. ${subtitle.trim()} 첫 번째 장소인 ${builtStops[0].name}으로 함께 이동해 보겠습니다.`,
        },
        kids: {
          title: `${title.trim()} 출발!`,
          durationLabel: '약 1분',
          body: `${title.trim()} 보물찾기를 시작해요! 첫 번째 장소 ${builtStops[0].name}으로 출발!`,
        },
        architecture: {
          title: `${title.trim()} 전체 개관`,
          durationLabel: '약 1분',
          body: `${title.trim()} 답사 코스를 시작합니다. 첫 지점 ${builtStops[0].name}으로 이동합니다.`,
        },
        travelogue: {
          title: `${title.trim()} 여는 글`,
          durationLabel: '약 1분',
          body: `${title.trim()} 길 위에 섰습니다. ${subtitle.trim()} 이제 ${builtStops[0].name}을 향해 걸어가 보겠습니다.`,
        },
      },
      walkingInterlude: {
        title: `${builtStops[0].name}으로 걸어가며`,
        durationLabel: '약 40초',
        body: `출발지에서 첫 번째 스팟 ${builtStops[0].name}까지 천천히 걸으며 주변 풍경을 살펴보세요.`,
      },
      checklist: [
        { id: `${courseId}-start`, text: '출발지 주변 안내 확인하고 답사 시작하기' },
      ],
      faqs: [],
      nextId: builtStops[0].id,
    };

    const newBundle: HeritageCourseBundle = {
      course: {
        id: courseId,
        title: title.trim(),
        subtitle: subtitle.trim() || `${regionDetail.trim() || regionCategory} ${theme} 답사 코스`,
        region: regionDetail.trim() || regionCategory,
        regionCategory,
        theme,
        themes,
        difficulty: '보통 답사',
        coverImageUrl: resolvedCover,
        totalWalkMinutes: (Number(walkMinutes) || 35) + builtStops.length * 3,
        walkingMinutes: Number(walkMinutes) || 35,
        totalMinutes: (Number(walkMinutes) || 35) + builtStops.length * 3,
        referenceBook: '관리자 등록 커스텀 답사 코스',
        trailheadName: trailheadName.trim() || `${title.trim()} 출발지`,
        trailheadCoords: { latitude: baseLat, longitude: baseLon },
        isCustom: true,
      },
      intro: introPoint,
      stops: builtStops,
    };

    addCustomCourse(newBundle);
    router.replace('/live');
  };

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeaderRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t('뒤로 가기')}
          >
            <Ionicons name="chevron-back" size={22} color={THEME.ink} />
          </Pressable>
          <PageTitle title={t('새 답사 코스 등록')} icon="settings" />
        </View>
        <View style={styles.card}>

          <Text style={styles.label}>{t('코스 이름 *')}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('예: 안동 하회마을 · 병산서원 코스')}
            placeholderTextColor={THEME.inkLight}
            style={styles.input}
          />

          <Text style={styles.label}>{t('코스 한 줄 소개')}</Text>
          <TextInput
            value={subtitle}
            onChangeText={setSubtitle}
            placeholder={t('예: 낙동강 물길 따라 걷는 유교 건축 답사')}
            placeholderTextColor={THEME.inkLight}
            style={styles.input}
          />

          <Text style={styles.label}>{t('지역 분류')}</Text>
          <View style={styles.pillWrap}>
            {REGIONS.map((r) => {
              const active = regionCategory === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setRegionCategory(r)}
                  style={[styles.pill, active && styles.pillActive]}
                >
                  <Text
                    style={[styles.pillText, active && styles.pillTextActive]}
                  >
                    {t(r)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>{t('테마 분류')}</Text>
          <View style={styles.pillWrap}>
            {THEMES.map((themeOption) => {
              const active = themes.includes(themeOption);
              return (
                <Pressable
                  key={themeOption}
                  onPress={() => toggleTheme(themeOption)}
                  style={[styles.pill, active && styles.pillThemeActive]}
                >
                  <Text
                    style={[styles.pillText, active && styles.pillTextActive]}
                  >
                    {t(themeOption)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{t('상세 지역')}</Text>
              <TextInput
                value={regionDetail}
                onChangeText={setRegionDetail}
                placeholder={t('경북 안동시')}
                placeholderTextColor={THEME.inkLight}
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>{t('예상 도보(분)')}</Text>
              <TextInput
                value={walkMinutes}
                onChangeText={setWalkMinutes}
                keyboardType="numeric"
                placeholder="35"
                placeholderTextColor={THEME.inkLight}
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.label}>{t('출발지 이름')}</Text>
          <TextInput
            value={trailheadName}
            onChangeText={setTrailheadName}
            placeholder={t('예: 매표소 입구')}
            placeholderTextColor={THEME.inkLight}
            style={styles.input}
          />

          <View style={styles.row2}>
            <View style={styles.col}>
              <Text style={styles.label}>{t('출발 위도')}</Text>
              <TextInput
                value={startLat}
                onChangeText={setStartLat}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>{t('출발 경도')}</Text>
              <TextInput
                value={startLon}
                onChangeText={setStartLon}
                keyboardType="numeric"
                style={styles.input}
              />
            </View>
          </View>

          <Text style={styles.label}>{t('대표 사진 URL (선택)')}</Text>
          <TextInput
            value={coverUrl}
            onChangeText={setCoverUrl}
            placeholder={t('비워 두면 기본 이미지가 적용됩니다')}
            placeholderTextColor={THEME.inkLight}
            autoCapitalize="none"
            style={styles.input}
          />
        </View>

        {/* Dynamic Stops */}
        <View style={styles.card}>
          <View style={styles.stopsHeader}>
            <Text style={styles.sectionTitle}>
              {t('스팟 목록 ({count}개)', { count: stops.length })}
            </Text>
            <Pressable onPress={handleAddStop} style={styles.addStopBtn}>
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.addStopText}>{t('스팟 추가')}</Text>
            </Pressable>
          </View>

          {stops.map((stop, idx) => (
            <View key={stop.key} style={styles.stopBox}>
              <View style={styles.stopBoxTop}>
                <Text style={styles.stopIdxTitle}>{t('스팟 {n}', { n: idx + 1 })}</Text>
                <Pressable onPress={() => handleRemoveStop(stop.key)}>
                  <Ionicons name="trash-outline" size={17} color={THEME.danger} />
                </Pressable>
              </View>

              <TextInput
                value={stop.name}
                onChangeText={(v) => updateStop(stop.key, 'name', v)}
                placeholder={t('스팟 이름 * (예: 만대루)')}
                placeholderTextColor={THEME.inkLight}
                style={styles.input}
              />

              <View style={styles.row2}>
                <TextInput
                  value={stop.designation}
                  onChangeText={(v) => updateStop(stop.key, 'designation', v)}
                  placeholder={t('지정종목 (보물 등)')}
                  placeholderTextColor={THEME.inkLight}
                  style={[styles.input, styles.col]}
                />
                <TextInput
                  value={stop.era}
                  onChangeText={(v) => updateStop(stop.key, 'era', v)}
                  placeholder={t('시대 (조선 등)')}
                  placeholderTextColor={THEME.inkLight}
                  style={[styles.input, styles.col]}
                />
              </View>

              <View style={styles.row2}>
                <TextInput
                  value={stop.latitude}
                  onChangeText={(v) => updateStop(stop.key, 'latitude', v)}
                  placeholder={t('위도 (비우면 자동 배치)')}
                  placeholderTextColor={THEME.inkLight}
                  keyboardType="numeric"
                  style={[styles.input, styles.col]}
                />
                <TextInput
                  value={stop.longitude}
                  onChangeText={(v) => updateStop(stop.key, 'longitude', v)}
                  placeholder={t('경도 (비우면 자동 배치)')}
                  placeholderTextColor={THEME.inkLight}
                  keyboardType="numeric"
                  style={[styles.input, styles.col]}
                />
              </View>

              <TextInput
                value={stop.approachCue}
                onChangeText={(v) => updateStop(stop.key, 'approachCue', v)}
                placeholder={t('현장 감상 포인트 (예: 누각에 앉아 강 건너 병산을 보세요)')}
                placeholderTextColor={THEME.inkLight}
                style={styles.input}
              />

              <TextInput
                value={stop.storyText}
                onChangeText={(v) => updateStop(stop.key, 'storyText', v)}
                placeholder={t('도슨트 나레이션 대본 입력...')}
                placeholderTextColor={THEME.inkLight}
                multiline
                numberOfLines={3}
                style={styles.textArea}
              />
            </View>
          ))}
        </View>

        <Pressable onPress={handleSave} style={styles.submitBtn}>
          <Ionicons name="checkmark-circle" size={19} color="#FFFFFF" />
          <Text style={styles.submitBtnText}>
            {t('코스 저장하고 현장 도슨트 시작하기')}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  pageHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: -SPACE.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
    marginTop: 2,
  },
  input: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.ink,
  },
  textArea: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.ink,
    minHeight: 74,
    textAlignVertical: 'top',
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  pillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  pillThemeActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  row2: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  stopsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  addStopText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stopBox: {
    backgroundColor: THEME.bg,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 8,
  },
  stopBoxTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stopIdxTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.primary,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.accent,
    paddingVertical: 14,
    borderRadius: 14,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
