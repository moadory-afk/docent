import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HeritageMap } from '@/components/HeritageMap';
import { CourseModePanel } from '@/components/CourseModePanel';
import { Button, CoverImage, PhotoScrim, PlayButton, TitleIcon } from '@/components/ui';
import { DocentIcon } from '@/components/icons';
import {
  FONT,
  PERSONA_META,
  RADIUS,
  SHADOW,
  SPACE,
  THEME,
  TYPE,
} from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { getAvailablePersonas, getPersonaScript, PERSONA_ORDER } from '@/data/courses';
import { formatDistance, getBearingDirection, getDistanceMeters } from '@/utils/geo';
import { optimizedImageUrl } from '@/utils/imageProxy';
import { useLanguage, useT } from '@/i18n';
import { courseDurationLabel } from '@/utils/courseDuration';
import { getDisplayScriptBody } from '@/i18n/content';
import { hasPlayableNarrationAudio } from '@/services/narrationTts';
import SpotWall from '@/components/SpotWall';
import { BTS_POCKET_IMAGES, isBtsPosterUri } from '@/data/btsCoverImages';
import ProfileButton from '@/components/ProfileButton';
import GpsGuidanceBanner from '@/components/GpsGuidanceBanner';
import SupportInfoSheet from '@/components/SupportInfoSheet';
import { isSupportCourse } from '@/data/supportRegions';
import { isCourseCoordVerified } from '@/utils/coordVerification';
import { getSignedInUser } from '@/services/auth';
import { triggerHaptic } from '@/services/haptics';
import {
  HapticSwipeOverlay,
  HapticTapOverlay,
  iosSwipeSwitchTransform,
} from '@/components/HapticTapOverlay';

// 헤더 높이: 상하 패딩 8+8 + GPS 칩 44 + 하단 보더 1 (안전영역 제외)
const HEADER_HEIGHT = 61;

// 통합 바 접힌 높이: 손잡이(10) + 이전/제목/다음 행(48) + 상하 여백(10)
const COLLAPSED_HEIGHT = 72;
// 펼친 시트 높이는 렌더에서 화면 높이로 계산한다(회전 대응, 하한/상한).
const expandedHeightFor = (windowHeight: number) =>
  Math.max(320, Math.min(480, Math.round(windowHeight * 0.58)));

const FALLBACK_IMG =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg';

const SPEED_OPTIONS = [0.8, 1.0, 1.2, 1.5];

// 포켓 사진 너비. 화면 폭(최대 440px)의 약 2배인 800이면 충분하고,
// 1080보다 픽셀이 45% 적어 프록시 변환·전송·디코딩이 모두 빠르다.
// 인접 스팟 프리로드도 같은 URL을 써야 캐시가 맞는다.
const POCKET_IMAGE_WIDTH = 800;

// 포켓 사진: 로딩 실패 시 폴백 이미지로 교체해 빈/흰 화면이 남지 않게 한다.
// memo로 감싸 부모 리렌더(위치 갱신 등) 때 이미지 요소가 다시 그려지지 않게 한다.
const PocketCoverImage = React.memo(function PocketCoverImage({ uri }: { uri: string }) {
  // uri가 바뀌면 부모의 key로 다시 마운트돼 초기값이 갱신된다
  const [src, setSrc] = useState(uri);
  return (
    <CoverImage
      width={POCKET_IMAGE_WIDTH}
      resizeMode={isBtsPosterUri(src) ? 'contain' : 'cover'}
      source={{ uri: src }}
      style={{ backgroundColor: THEME.primary }}
      onError={() => {
        if (src !== FALLBACK_IMG) setSrc(FALLBACK_IMG);
      }}
    />
  );
});

// 투어 상단 B안: 박스 없이 화면 최상단에서 아래로 옅어지는 그라데이션
// 음영만 깔아, 밝은 사진·지도·코스 배경 위에서도 흰 코스명·스탬프
// 글자가 읽힌다. expo-linear-gradient 없이 웹은 CSS 그라데이션,
// 네이티브는 반투명 가로 띠를 겹쳐 같은 곡선을 만든다.
const TOP_SCRIM_BANDS = 16;

function topScrimAlpha(t: number): number {
  // 최상단 0.66 → 높이 45% 지점 0.42 → 하단 0
  return t < 0.45
    ? 0.66 - 0.24 * (t / 0.45)
    : 0.42 * (1 - (t - 0.45) / 0.55);
}

function TopGradientScrim({ height }: { height: number }) {
  if (Platform.OS === 'web') {
    return (
      <View
        pointerEvents="none"
        style={[
          styles.topScrim,
          { height },
          {
            // RN 웹 전용 CSS 그라데이션
            backgroundImage:
              'linear-gradient(to bottom, rgba(24,28,24,0.66) 0%, rgba(24,28,24,0.42) 45%, rgba(24,28,24,0) 100%)',
          } as never,
        ]}
      />
    );
  }
  return (
    <View pointerEvents="none" style={[styles.topScrim, { height }]}>
      {Array.from({ length: TOP_SCRIM_BANDS }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${(i / TOP_SCRIM_BANDS) * 100}%`,
            height: `${100 / TOP_SCRIM_BANDS + 0.5}%`,
            backgroundColor: `rgba(24, 28, 24, ${topScrimAlpha(
              (i + 0.5) / TOP_SCRIM_BANDS
            ).toFixed(3)})`,
          }}
        />
      ))}
    </View>
  );
}

function LiveDocentScreenInner() {
  const t = useT();
  const { language } = useLanguage();
  const {
    activeBundle,
    locationMode,
    setLocationMode,
    gpsStatus,
    gpsError,
    gpsHeading,
    gpsAccuracyMeters,
    setFollowViewActive,
    simStopIndex,
    setSimStopIndex,
    setCustomSimCoords,
    hasCustomSimCoords,
    currentCoords,
    nearestHeritage,
    activeZoneHeritage,
    notifyRadiusMeters,
    followModeEnabled,
    setFollowModeEnabled,
    stamps,
    lastStampEvent,
    clearLastStampEvent,
    speakingId,
    audioLoadingId,
    speechError,
    clearSpeechError,
    preloadNarration,
    speakHeritage,
    stopSpeech,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    notes,
    saveNote,
    ensureCourseDetail,
    allCourses,
    coursePlans,
    selectCourse,
    toggleCoursePlanned,
  } = useDocent();

  // 지도/포켓/코스 3모드. /course 리다이렉트는 ?mode=course 로 들어온다.
  // 진입 시 시작 모드: 명시한 ?mode=가 있으면 그 모드, 없으면 진행 방식에 따라
  // 가상 모드는 포켓, GPS 모드는 지도로 시작한다.
  const params = useLocalSearchParams<{ mode?: string; courseId?: string }>();
  const [mode, setMode] = useState<'map' | 'pocket' | 'course'>(
    params.mode === 'course'
      ? 'course'
      : params.mode === 'pocket'
        ? 'pocket'
        : params.mode === 'map'
          ? 'map'
          : locationMode === 'sim'
            ? 'pocket'
            : 'map'
  );
  // 화면 안에서 GPS 칩을 토글할 때는 보기 모드가 따라 바뀌지 않게 ref로 읽는다.
  const locationModeRef = useRef(locationMode);
  useEffect(() => {
    locationModeRef.current = locationMode;
  }, [locationMode]);
  // 명시한 ?mode=는 한 번만 적용하고 파라미터를 지운다. 스팟 상세·
  // 다른 화면에 다녀올 때마다 보던 모드가 초기화되거나, 잔류한
  // ?mode=course가 복귀할 때마다 코스 모드로 되돌리지 않게 한다.
  // 공유·푸시 링크(/live?mode=pocket&courseId=…)로 들어오면 그 코스를
  // 선택하고 가상·포켓으로 연다. 코스소개 화면은 없다.
  useEffect(() => {
    if (params.courseId && params.courseId !== 'loading') {
      if (params.courseId !== activeBundle.course.id) selectCourse(params.courseId);
      setLocationMode('sim');
      // 라우터 파라미터라는 외부 입력을 보기 모드에 동기화하는 효과다.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode('pocket');
      router.setParams({ courseId: undefined, mode: undefined });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.courseId]);
  useEffect(() => {
    if (params.mode === 'course' || params.mode === 'pocket' || params.mode === 'map') {
      // 라우터 파라미터라는 외부 입력을 보기 모드에 동기화하는 효과다.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMode(params.mode);
      router.setParams({ mode: undefined });
    }
  }, [params.mode]);
  // 새 코스로 바뀌면 시작 모드(가상=포켓, GPS=지도)로 되돌린다.
  // 같은 코스 안에서 화면을 오가는 경우는 위처럼 모드를 유지한다.
  const prevCourseIdRef = useRef(activeBundle.course.id);
  useEffect(() => {
    const prevCourseId = prevCourseIdRef.current;
    if (prevCourseId === activeBundle.course.id) return;
    prevCourseIdRef.current = activeBundle.course.id;
    // 최초 로딩(loading → 실제 코스)은 모드를 건드리지 않는다.
    // ?mode=course 딥링크로 들어온 경우를 덮지 않기 위함이다.
    if (prevCourseId === 'loading' || activeBundle.course.id === 'loading') {
      return;
    }
    setMode(locationModeRef.current === 'sim' ? 'pocket' : 'map');
  }, [activeBundle.course.id]);
  // 따라가기 접근 자동재생 범위를 토글·배너와 같은 지도 모드로 맞춘다.
  useFocusEffect(
    useCallback(() => {
      setFollowViewActive(mode === 'map');
      return () => setFollowViewActive(false);
    }, [mode, setFollowViewActive])
  );
  const pocketMode = mode === 'pocket';
  const courseMode = mode === 'course';
  const availablePersonas = useMemo(
    () => getAvailablePersonas(activeBundle),
    [activeBundle]
  );
  // 투어 진입 시 대본 상세를 불러온다.
  useEffect(() => {
    if (availablePersonas.length === 0 && activeBundle.stops.length > 0) {
      void ensureCourseDetail(activeBundle.course.id);
    }
  }, [activeBundle.course.id, activeBundle.stops.length, availablePersonas.length, ensureCourseDetail]);
  // 포켓 스와이프 드래그 오프셋. React 상태로 두면 손가락이 움직일 때마다
  // 화면 전체(지도·시트·메뉴 포함)가 리렌더돼 전환이 끊긴다.
  // Animated.Value로 transform만 갱신해 드래그 중 리렌더를 없앤다.
  const [pocketDrag] = useState(() => new Animated.Value(0));
  const pocketDragValueRef = useRef(0);
  // 스냅 애니메이션 진행/무효화 토큰. 완료 콜백이 유실돼도 워치독이
  // 커밋과 잠금 해제를 보장하므로 오프셋이 밀린 채 남지 않는다.
  const pocketSnapTokenRef = useRef(0);
  const pocketAnimatingRef = useRef(false);
  const pocketSnapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 커밋 후 새 인덱스가 렌더되기 전에 오프셋을 0으로 되돌리면 옛 페이지가
  // 한 프레임 번쩍인다. 기대 인덱스가 렌더된 뒤(layout effect) 되돌린다.
  const pocketPendingResetRef = useRef<number | null>(null);
  const pocketGrantDxRef = useRef(0);
  // iOS 스와이프 햅틱: 확대한 네이티브 스위치 요소와, 중심을 손가락
  // 앞에 고정해 둔 상태(목표 중심 x·방향), 이번 스와이프 틱 완료 여부.
  const swipeSwitchRef = useRef<HTMLInputElement | null>(null);
  const swipeTileRef = useRef<{ centerX: number; width: number } | null>(null);
  const swipeHapticArmRef = useRef<{ centerX: number; sign: number } | null>(null);
  const swipeHapticDoneRef = useRef(false);
  // 앱 컬럼이 최대 440px이라 창 너비가 아니라 실제 스테이지 너비를 잰다
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const EXPANDED_HEIGHT = expandedHeightFor(windowHeight);
  const [pocketWidth, setPocketWidth] = useState(() => Math.min(windowWidth, 440));
  const [expanded, setExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuAnims = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const menuCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeMenu = useCallback(() => {
    if (menuCloseTimer.current) { clearTimeout(menuCloseTimer.current); menuCloseTimer.current = null; }
    Animated.parallel(menuAnims.map((a) => Animated.timing(a, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }))).start(() => { setMenuOpen(false); });
  }, [menuAnims]);
  const toggleMenu = useCallback(() => {
    if (menuOpen) { closeMenu(); return; }
    if (menuCloseTimer.current) { clearTimeout(menuCloseTimer.current); menuCloseTimer.current = null; }
    setMenuOpen(true);
    menuAnims.forEach((a) => a.setValue(0));
    Animated.stagger(60, menuAnims.map((a) => Animated.timing(a, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start();
  }, [menuOpen, menuAnims, closeMenu]);
  const scheduleMenuClose = useCallback(() => {
    if (menuCloseTimer.current) clearTimeout(menuCloseTimer.current);
    menuCloseTimer.current = setTimeout(closeMenu, 700);
  }, [closeMenu]);
  // 설정 메뉴는 열어 둔 채 일정 시간(5초)이 지나면 저절로 사라진다.
  useEffect(() => {
    if (!menuOpen) return;
    const timer = setTimeout(closeMenu, 5000);
    return () => clearTimeout(timer);
  }, [menuOpen, closeMenu]);
  const [showCoursePicker, setShowCoursePicker] = useState(false);
  // GPS 중 스팟 이동 등으로 가상 모드로 바뀌면 잠시 알린다.
  // 따라가기가 말없이 꺼진 것으로 보이지 않게 하기 위함이다.
  const [showVirtualNotice, setShowVirtualNotice] = useState(false);
  const prevLocationModeRef = useRef(locationMode);
  useEffect(() => {
    const prev = prevLocationModeRef.current;
    prevLocationModeRef.current = locationMode;
    if (prev === 'gps' && locationMode === 'sim' && followModeEnabled) {
      setShowVirtualNotice(true);
      const timer = setTimeout(() => setShowVirtualNotice(false), 4000);
      return () => clearTimeout(timer);
    }
  }, [locationMode, followModeEnabled]);
  const [wallSort, setWallSort] = useState<'latest'|'best'>('latest');
  const [showSupportInfo, setShowSupportInfo] = useState(false);
  const [detailTab, setDetailTab] = useState<'guide' | 'wall'>('guide');

  const [sheetHeight] = useState(() => new Animated.Value(COLLAPSED_HEIGHT));
  const currentHeightRef = useRef(COLLAPSED_HEIGHT);

  const animateSheet = React.useCallback(
    (toExpanded: boolean) => {
      const target = toExpanded ? EXPANDED_HEIGHT : COLLAPSED_HEIGHT;
      currentHeightRef.current = target;
      setExpanded(toExpanded);
      Animated.spring(sheetHeight, {
        toValue: target,
        useNativeDriver: false,
        bounciness: 4,
      }).start();
    },
    [sheetHeight, EXPANDED_HEIGHT]
  );

  // 스팟 세부정보(하단 시트) 열기/닫기 탭 햅틱. iOS는 오버레이 틱이
  // 나고 스크립트 틱은 400ms 중복 방지로 건너뛴다.
  const toggleSheetWithHaptic = React.useCallback(() => {
    triggerHaptic('light');
    animateSheet(!expanded);
  }, [animateSheet, expanded]);

  const panResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 8,
        onPanResponderMove: (_, gesture) => {
          const next = Math.max(
            COLLAPSED_HEIGHT,
            Math.min(EXPANDED_HEIGHT, currentHeightRef.current - gesture.dy)
          );
          sheetHeight.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -35) {
            animateSheet(true);
          } else if (gesture.dy > 35) {
            animateSheet(false);
          } else {
            const mid = (COLLAPSED_HEIGHT + EXPANDED_HEIGHT) / 2;
            const projected = currentHeightRef.current - gesture.dy;
            animateSheet(projected >= mid);
          }
        },
      }),
    [animateSheet, sheetHeight, EXPANDED_HEIGHT]
  );

  const activeCourse = activeBundle.course;
  const activeIntro = activeBundle.intro;
  const activeStops = activeBundle.stops;

  // 포켓 첫 페이지(출발점)는 인트로 사진이 아니라 코스 메인사진부터 시작한다.
  // BTS 코스는 가로 포스터를 cover로 채우면 글자가 잘리고 contain이면
  // 위아래가 비므로, 포스터 전체를 얹은 세로 합성본을 쓴다(cover로 가득 참).
  const pocketImageFor = React.useCallback(
    (page: { id: string; imageUrl?: string; pocketImageUrl?: string }) =>
      page.id === activeIntro.id
        ? BTS_POCKET_IMAGES[activeCourse.id] ||
          activeCourse.coverImageUrl ||
          page.imageUrl ||
          FALLBACK_IMG
        : page.pocketImageUrl || page.imageUrl || activeCourse.coverImageUrl || FALLBACK_IMG,
    [activeIntro.id, activeCourse.id, activeCourse.coverImageUrl]
  );

  // 포켓 모드와 가상 모드에서 스팟을 명시 이동한 경우(스와이프·이전/다음·
  // 코스 목록) 그 인덱스를 그대로 포커스로 삼는다. 루브르 작품 코스처럼
  // 모든 스팟이 같은 대표 좌표를 쓰면 거리 판정이 동점이라 가장 가까운
  // 스팟이 항상 1번으로 고정돼, 이동해도 화면이 1번으로 되돌아가는
  // 오류가 있었다. GPS가 켜진 채 포켓으로 들어온 경우도 마찬가지라
  // 포켓에서는 위치 모드와 무관하게 명시 인덱스를 따른다(스와이프 커밋이
  // 가상 모드로 전환하기 전에도 현재 페이지가 1번으로 끌려가지 않게).
  // 출발점(-1)도 마찬가지다. 지도에서 가상 위치를 직접 옮긴
  // 경우(hasCustomSimCoords)만 반경 포커스를 따른다.
  const explicitSimStop =
    pocketMode || (locationMode === 'sim' && !hasCustomSimCoords)
      ? simStopIndex === -1
        ? activeIntro
        : activeStops[simStopIndex]
      : undefined;
  const focusHeritage =
    explicitSimStop ?? activeZoneHeritage ?? nearestHeritage;

  // 현재 페르소나·언어의 준비된 음성 데이터가 없으면 재생 버튼을
  // A안 슬래시 비활성으로 표시한다. 상세 로딩 전(null)에는 판정을 미룬다.
  const playableNarration = hasPlayableNarrationAudio(
    focusHeritage,
    persona,
    language
  );
  const ttsUnavailable = playableNarration === false;
  // 판정 보류(null)는 상세 미로딩 상태이므로, 일부 스팟 대본만 있어
  // availablePersonas가 비지 않은 경우에도 상세 조회를 보장한다.
  useEffect(() => {
    if (playableNarration === null && activeStops.length > 0) {
      void ensureCourseDetail(activeCourse.id);
    }
  }, [playableNarration, activeStops.length, activeCourse.id, ensureCourseDetail]);

  // 가상 모드에서 해설 재생 중에 스팟을 옮기면, 기존 해설을 멈추고
  // 이동한 스팟 해설을 자동 재생한다. 재생 중이 아니었으면 자동
  // 재생하지 않는다. 이전/다음·포켓 스와이프는 이동 확정 시점에
  // 바로 멈추므로(포켓은 스냅 애니메이션 뒤에 포커스가 바뀐다),
  // 자동 재생할 대상 스팟을 여기에 기억해 뒀다가 포커스가 그 스팟으로
  // 바뀌는 순간 재생한다.
  const pendingAutoPlayRef = useRef<{ id: string; index: number | null } | null>(null);
  const pendingAutoPlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const clearPendingAutoPlay = React.useCallback(() => {
    pendingAutoPlayRef.current = null;
    if (pendingAutoPlayTimerRef.current) {
      clearTimeout(pendingAutoPlayTimerRef.current);
      pendingAutoPlayTimerRef.current = null;
    }
  }, []);
  // 코스가 바뀌면 이전 코스의 자동 재생 예약은 버린다.
  useEffect(() => {
    clearPendingAutoPlay();
  }, [activeCourse.id, clearPendingAutoPlay]);
  // 페르소나·언어를 바꾸면 이전 설정으로 예약된 자동재생은 버린다.
  // (재생 중이었다면 컨텍스트가 새 페르소나로 다시 재생한다.)
  const prevPersonaLanguageRef = useRef(`${persona}:${language}`);
  useEffect(() => {
    const key = `${persona}:${language}`;
    if (prevPersonaLanguageRef.current === key) return;
    prevPersonaLanguageRef.current = key;
    clearPendingAutoPlay();
  }, [persona, language, clearPendingAutoPlay]);

  // 스와이프 커밋은 simStopIndex 변경으로 확정된다. 포커스 스팟은
  // 좌표 기준 최근접으로 다시 계산돼, 좌표가 겹치는 스팟에서는 대상과
  // 달라질 수 있다. 그 경우 포커스 효과만으로는 예약이 버려져 해설이
  // 안 나오므로, 커밋된 인덱스 기준으로 대상 스팟을 직접 재생한다.
  useEffect(() => {
    const pending = pendingAutoPlayRef.current;
    if (!pending || pending.index === null || pending.index !== simStopIndex) {
      return;
    }
    clearPendingAutoPlay();
    const target =
      pending.index === -1 ? activeIntro : activeStops[pending.index];
    if (!target || target.id !== pending.id) return;
    if (hasPlayableNarrationAudio(target, persona, language) === false) return;
    speakHeritage(target, undefined, { autoPlay: true });
  }, [
    simStopIndex,
    activeIntro,
    activeStops,
    persona,
    language,
    speakHeritage,
    clearPendingAutoPlay,
  ]);

  // 스팟이 바뀌면 재생 중이던 해설을 멈춘다. 이전/다음 버튼·포켓
  // 스와이프는 아래에서 이동 확정 시점에 바로 멈추고, 이 효과는 GPS
  // 진입·지도에서 가상 위치 이동처럼 포커스가 저절로 바뀌는 경우까지
  // 덮는다. 가상 모드에서 재생 중이었다면 새 스팟 해설을 이어서
  // 자동 재생하고, GPS 모드는 기존처럼 멈추기만 한다(접근 자동재생은
  // 따라가기 설정이 따로 담당하며 이 효과 뒤에 시작된다).
  const prevFocusIdRef = useRef(focusHeritage.id);
  useEffect(() => {
    const prevFocusId = prevFocusIdRef.current;
    prevFocusIdRef.current = focusHeritage.id;
    if (prevFocusId === focusHeritage.id) return;
    const pendingAutoPlayId = pendingAutoPlayRef.current?.id;
    if (pendingAutoPlayId) {
      clearPendingAutoPlay();
      if (pendingAutoPlayId === focusHeritage.id) {
        // 음성 데이터가 없는 스팟은 버튼 비활성과 맞춰 자동재생도 하지 않는다.
        if (!ttsUnavailable) {
          speakHeritage(focusHeritage, undefined, { autoPlay: true });
        }
        return;
      }
    }
    if (mode === 'course') return;
    if (speakingId || audioLoadingId) {
      stopSpeech();
      if (locationMode === 'sim' && !ttsUnavailable) {
        speakHeritage(focusHeritage, undefined, { autoPlay: true });
      }
    }
  }, [
    focusHeritage,
    mode,
    locationMode,
    speakingId,
    audioLoadingId,
    stopSpeech,
    speakHeritage,
    clearPendingAutoPlay,
    ttsUnavailable,
  ]);

  const stopNarrationOnMove = React.useCallback(
    (targetId?: string, targetIndex: number | null = null) => {
      const wasPlaying = !!(speakingId || audioLoadingId);
      // 해설이 재생·로딩 중일 때만 이동한 스팟 해설을 자동 재생한다.
      // 멈춘 상태에서는 포켓 스와이프·이전/다음·코스 이동을 해도
      // 자동 재생하지 않는다. 연속 이동 중에는 이미 멈춘 상태라도
      // 자동 재생 예약이 있으면 재생 세션이 이어지는 것으로 보고
      // 대상만 새 스팟으로 바꾼다.
      if (!wasPlaying && !pendingAutoPlayRef.current) return;
      if (targetId) {
        pendingAutoPlayRef.current = { id: targetId, index: targetIndex };
        if (pendingAutoPlayTimerRef.current) {
          clearTimeout(pendingAutoPlayTimerRef.current);
        }
        // 포커스가 끝내 대상 스팟으로 바뀌지 않으면 예약이 남아
        // 엉뚱한 시점에 재생되지 않게 만료시킨다.
        pendingAutoPlayTimerRef.current = setTimeout(clearPendingAutoPlay, 2000);
      } else {
        clearPendingAutoPlay();
      }
      if (wasPlaying) stopSpeech();
    },
    [speakingId, audioLoadingId, stopSpeech, clearPendingAutoPlay]
  );


  // 포켓 현재 페이지는 포커스 역산이 아니라 명시 인덱스를 직접 쓴다.
  // 동일 좌표 코스에서 포커스가 1번으로 고정돼도 다음 페이지 계산이
  // 2번을 가리키도록 하기 위함이다.
  const currentStopIdx = pocketMode
    ? Math.max(-1, Math.min(activeStops.length - 1, simStopIndex))
    : activeStops.findIndex((s) => s.id === focusHeritage.id);
  const prevStop =
    currentStopIdx > 0
      ? activeStops[currentStopIdx - 1]
      : currentStopIdx === 0
        ? activeIntro
        : null;
  const nextStop =
    currentStopIdx >= 0 && currentStopIdx < activeStops.length - 1
      ? activeStops[currentStopIdx + 1]
      : currentStopIdx === -1 && activeStops.length > 0
        ? activeStops[0]
        : null;

  // 통합 바 표시: 시작/마지막 배지와 이전·다음 스팟명
  const isFirstStop = currentStopIdx === 0;
  const isLastStop =
    activeStops.length > 0 && currentStopIdx === activeStops.length - 1;
  const spotBadge =
    currentStopIdx === -1
      ? null
      : isFirstStop && isLastStop
        ? t('시작 · 마지막')
        : isFirstStop
          ? t('시작 스팟')
          : isLastStop
            ? t('마지막 스팟')
            : null;
  const prevSpotName = prevStop
    ? isFirstStop
      ? t('코스 소개')
      : prevStop.name
    : t('없음');
  const nextSpotName = nextStop ? nextStop.name : t('없음');

  // 포켓 스냅: 손을 뗀 지점에서 목표(다음/이전 페이지 또는 제자리)까지
  // 짧게 애니메이션한 뒤 인덱스를 커밋한다. 예전에는 오프셋을 즉시 0으로
  // 되돌리고 인덱스만 바꿔, 남은 거리만큼 사진이 순간 이동해 끊겨 보였다.
  const cancelPocketSnap = React.useCallback(() => {
    pocketSnapTokenRef.current += 1;
    pocketAnimatingRef.current = false;
    pocketPendingResetRef.current = null;
    if (pocketSnapTimerRef.current) {
      clearTimeout(pocketSnapTimerRef.current);
      pocketSnapTimerRef.current = null;
    }
    pocketDrag.stopAnimation();
    pocketDrag.setValue(0);
    pocketDragValueRef.current = 0;
  }, [pocketDrag]);

  const settlePocket = React.useCallback(
    (targetOffset: number, commitIndex: number | null, velocity = 0) => {
      const token = ++pocketSnapTokenRef.current;
      if (pocketSnapTimerRef.current) clearTimeout(pocketSnapTimerRef.current);
      pocketAnimatingRef.current = true;
      const distance = Math.abs(targetOffset - pocketDragValueRef.current);
      // 남은 거리에 비례하되 160~300ms로 제한해 답답하지 않게 한다.
      const duration = Math.max(
        160,
        Math.min(300, Math.round(140 + distance * 0.45 - Math.abs(velocity) * 40))
      );
      let finished = false;
      const finish = () => {
        if (finished || pocketSnapTokenRef.current !== token) return;
        finished = true;
        pocketAnimatingRef.current = false;
        if (pocketSnapTimerRef.current) {
          clearTimeout(pocketSnapTimerRef.current);
          pocketSnapTimerRef.current = null;
        }
        if (commitIndex === null) {
          pocketDrag.setValue(0);
          pocketDragValueRef.current = 0;
          return;
        }
        // 오프셋은 ±한 페이지에 둔 채 인덱스만 바꾼다. 새 페이지가 같은
        // 자리에 렌더된 뒤 아래 layout effect가 오프셋을 0으로 되돌린다.
        pocketPendingResetRef.current = commitIndex;
        setSimStopIndex(commitIndex);
        // 인덱스가 기대와 다르게 렌더되는 예외 상황에서도 오프셋이
        // 밀린 채 남지 않도록 워치독으로 강제 복원한다.
        pocketSnapTimerRef.current = setTimeout(() => {
          if (pocketPendingResetRef.current === commitIndex) {
            pocketPendingResetRef.current = null;
            pocketDrag.setValue(0);
            pocketDragValueRef.current = 0;
          }
        }, 160);
      };
      Animated.timing(pocketDrag, {
        toValue: targetOffset,
        duration,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished: done }) => {
        pocketDragValueRef.current = targetOffset;
        if (done) finish();
      });
      // 완료 콜백이 유실돼도 커밋·잠금 해제가 보장된다.
      pocketSnapTimerRef.current = setTimeout(finish, duration + 200);
    },
    [pocketDrag, setSimStopIndex]
  );

  // 커밋된 인덱스가 렌더되면(페인트 전) 오프셋을 0으로 되돌린다.
  useLayoutEffect(() => {
    if (
      pocketPendingResetRef.current !== null &&
      pocketPendingResetRef.current === currentStopIdx
    ) {
      pocketPendingResetRef.current = null;
      pocketDrag.setValue(0);
      pocketDragValueRef.current = 0;
    }
  }, [currentStopIdx, pocketDrag]);

  // 모드를 떠나거나 코스가 바뀌면 진행 중 스냅을 취소하고 제자리로.
  useEffect(() => {
    if (!pocketMode) cancelPocketSnap();
  }, [pocketMode, cancelPocketSnap]);
  useEffect(() => {
    cancelPocketSnap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCourse.id]);

  // 인접 스팟 사진 프리로드: 현재±1은 이미 렌더돼 로딩 중이므로,
  // 현재 사진과 경쟁하지 않게 잠시 뒤 ±2를 미리 받아 둔다. 연속으로
  // 넘길 때 다음 사진이 이미 캐시에 있어 빈 화면 없이 바로 뜬다.
  const pocketPrefetchedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const targets: (string | undefined)[] = [];
    if (pocketMode) {
      for (const idx of [currentStopIdx - 2, currentStopIdx + 2]) {
        const stop = idx === -1 ? activeIntro : activeStops[idx];
        if (stop) targets.push(pocketImageFor(stop));
      }
    } else if (mode === 'map') {
      // 포켓 진입 시 첫 사진이 바로 뜨도록 지도 모드에서 미리 받아 둔다.
      targets.push(
        pocketImageFor(focusHeritage),
        nextStop ? pocketImageFor(nextStop) : activeCourse.coverImageUrl
      );
    }
    const urls = targets
      .filter((u): u is string => !!u)
      .map((u) => optimizedImageUrl(u, POCKET_IMAGE_WIDTH))
      .filter((u) => !pocketPrefetchedRef.current.has(u));
    if (urls.length === 0) return;
    const timer = setTimeout(() => {
      urls.forEach((u) => {
        pocketPrefetchedRef.current.add(u);
        void Image.prefetch(u).catch(() => {
          pocketPrefetchedRef.current.delete(u);
        });
      });
    }, pocketMode ? 350 : 800);
    return () => clearTimeout(timer);
  }, [
    pocketMode,
    mode,
    currentStopIdx,
    activeStops,
    activeIntro,
    activeCourse.coverImageUrl,
    focusHeritage,
    nextStop,
    pocketImageFor,
  ]);

  // 다음 스팟 해설 음원 프리로드: 포켓 연속 스와이프에서 다음 해설이
  // 바로 시작되게 다음 1개만 미리 받는다(Supabase egress 제한).
  // 빠르게 넘기는 중에는 중간 스팟 음원을 받지 않게 잠시 기다렸다가
  // 멈춘 위치의 다음 스팟만 받는다.
  useEffect(() => {
    if (!pocketMode) return;
    const timer = setTimeout(() => {
      preloadNarration(nextStop);
    }, 500);
    return () => clearTimeout(timer);
  }, [pocketMode, nextStop, persona, language, preloadNarration]);

  // 스팟 이동 단일 경로: 경계에서 되돌아가지 않고(-1 래핑 금지) 멈춘다.
  // 포켓 모드에서 인접 스팟으로 갈 때는 스와이프와 같은 스냅으로 넘긴다.
  const goToStop = React.useCallback(
    (index: number) => {
      const clamped = Math.max(-1, Math.min(activeStops.length - 1, index));
      if (pocketMode && Math.abs(clamped - currentStopIdx) === 1) {
        if (pocketAnimatingRef.current) return;
        // 다른 스팟으로 이동하면 재생 중 해설을 즉시 멈춘다
        // (포켓 스냅 애니메이션이 끝나길 기다리지 않는다). 가상
        // 모드에서 재생 중이었다면 이동한 스팟 해설이 자동 재생된다.
        stopNarrationOnMove(
          clamped === -1 ? activeIntro.id : activeStops[clamped]?.id,
          clamped
        );
        settlePocket(clamped > currentStopIdx ? -pocketWidth : pocketWidth, clamped);
        return;
      }
      if (clamped !== currentStopIdx) {
        stopNarrationOnMove(
          clamped === -1 ? activeIntro.id : activeStops[clamped]?.id,
          clamped
        );
      }
      cancelPocketSnap();
      setSimStopIndex(clamped);
    },
    [
      activeStops,
      activeIntro.id,
      setSimStopIndex,
      pocketMode,
      currentStopIdx,
      pocketWidth,
      settlePocket,
      cancelPocketSnap,
      stopNarrationOnMove,
    ]
  );

  const pocketPanResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs -- 핸들러 안에서만 ref를 읽는다
      PanResponder.create({
        // GPS 모드에서도 첫 스와이프부터 동작한다. 스와이프로 스팟을
        // 옮기면 setSimStopIndex가 sim 모드로 전환한다.
        // 스냅 애니메이션 중에는 새 제스처를 받지 않는다(최대 300ms).
        onMoveShouldSetPanResponder: (_, gesture) =>
          !pocketAnimatingRef.current &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          !pocketAnimatingRef.current &&
          Math.abs(gesture.dx) > 8 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: (_, gesture) => {
          // 캡처 시점까지의 이동량을 기준으로 삼아 페이지가 튀지 않게 한다.
          pocketGrantDxRef.current = gesture.dx;
          swipeHapticArmRef.current = null;
          swipeHapticDoneRef.current = false;
          if (swipeSwitchRef.current && swipeTileRef.current) {
            swipeSwitchRef.current.style.transform = iosSwipeSwitchTransform(
              swipeTileRef.current.width,
              0
            );
          }
        },
        // 드래그 중 미리보기: 현재 페이지와 인접 페이지가 함께 움직인다.
        // Animated.Value만 갱신하므로 React 리렌더가 일어나지 않는다.
        // 경계에서는 저항감만 주고, 오프셋은 한 페이지 폭 안으로 제한한다.
        onPanResponderMove: (_, gesture) => {
          const dx = gesture.dx - pocketGrantDxRef.current;
          const atBoundary =
            (dx < 0 && !nextStop) || (dx > 0 && !prevStop);
          const limit = Math.max(280, pocketWidth);
          const eased = atBoundary ? dx * 0.35 : dx;
          const value = Math.max(-limit, Math.min(limit, eased));
          pocketDragValueRef.current = value;
          pocketDrag.setValue(value);
          // iOS 스와이프 햅틱: 임계값을 넘기면 스위치 중심(썸이 넘어가는
          // 지점)을 손가락 바로 앞에 고정한다. 페이지가 손가락과 함께
          // 움직이므로, 중심이 화면 좌표에 머물도록 매 이동마다 보정한다.
          // 계속 밀어 손가락이 중심을 넘는 순간 시스템 틱이 난다.
          const swipeSwitch = swipeSwitchRef.current;
          if (swipeSwitch && !swipeHapticDoneRef.current) {
            const sign = dx < 0 ? -1 : 1;
            // 방향이 정해지는 즉시(14px) 무장한다. 늦게 무장하면
            // 오른쪽 스와이프는 드래그 중 checked 뒤집기가 네이티브
            // 썸 추적과 어긋나 틱이 누락됐다. 처음/마지막 페이지에서
            // 반대 방향으로 밀 때도 제스처 자체에는 양방향 동일하게
            // 틱을 준다(페이지 이동 여부와 무관).
            const pastThreshold =
              Math.abs(dx) >= 14 || (Math.abs(dx) >= 10 && Math.abs(gesture.vx) > 0.45);
            if (pastThreshold && swipeHapticArmRef.current?.sign !== sign) {
              swipeHapticArmRef.current = {
                centerX: gesture.moveX + sign * 8,
                sign,
              };
              // 손가락이 아직 중심 반대쪽에 있는 상태로 맞춰, 중심을
              // 넘는 순간에만 토글되게 한다.
              swipeSwitch.checked = sign < 0;
            }
            const arm = swipeHapticArmRef.current;
            if (arm) {
              // moveX는 화면 좌표라, 최대 440px 컬럼이 가운데 있는
              // 화면에서는 컬럼 왼쪽 여백만큼 빼고 계산한다.
              const columnLeft = Math.max(0, (windowWidth - pocketWidth) / 2);
              const tile = swipeTileRef.current;
              const tileCenterX = tile ? tile.centerX : pocketWidth / 2;
              const tileWidth = tile ? tile.width : pocketWidth;
              const shift = arm.centerX - columnLeft - tileCenterX - value;
              swipeSwitch.style.transform = iosSwipeSwitchTransform(tileWidth, shift);
            }
          }
        },
        // 손을 떼면 남은 거리를 스냅 애니메이션으로 마저 넘긴다.
        onPanResponderRelease: (_, gesture) => {
          swipeHapticArmRef.current = null;
          if (swipeSwitchRef.current && swipeTileRef.current) {
            swipeSwitchRef.current.style.transform = iosSwipeSwitchTransform(
              swipeTileRef.current.width,
              0
            );
          }
          const dx = gesture.dx - pocketGrantDxRef.current;
          const isNext = dx < 0;
          const committed =
            (Math.abs(dx) > 60 || Math.abs(gesture.vx) > 0.45) &&
            (isNext ? !!nextStop : !!prevStop);
          if (!committed) {
            settlePocket(0, null, gesture.vx);
            return;
          }
          const nextIndex = isNext
            ? Math.min(activeStops.length - 1, currentStopIdx + 1)
            : Math.max(-1, currentStopIdx - 1);
          // 페이지가 넘어가는 순간 가볍게 반응한다. iOS에서 스와이프 중
          // 스위치 틱이 이미 났으면 두 번 울리지 않게 건너뛴다.
          if (!swipeHapticDoneRef.current) triggerHaptic('light');
          // 스와이프로 스팟 이동이 확정되면 해설을 바로 멈춘다.
          // 재생 중이었다면 이동한 스팟 해설이 스냅이 끝난 뒤 자동 재생된다.
          stopNarrationOnMove(
            nextIndex === -1 ? activeIntro.id : activeStops[nextIndex]?.id,
            nextIndex
          );
          settlePocket(isNext ? -pocketWidth : pocketWidth, nextIndex, gesture.vx);
        },
        onPanResponderTerminate: () => {
          swipeHapticArmRef.current = null;
          if (swipeSwitchRef.current && swipeTileRef.current) {
            swipeSwitchRef.current.style.transform = iosSwipeSwitchTransform(
              swipeTileRef.current.width,
              0
            );
          }
          settlePocket(0, null);
        },
      }),
    [
      activeStops,
      activeIntro.id,
      currentStopIdx,
      pocketWidth,
      windowWidth,
      prevStop,
      nextStop,
      pocketDrag,
      settlePocket,
      stopNarrationOnMove,
    ]
  );

  // 페이지별 translateX 노드: 드래그 값 + 페이지 위치. 렌더마다 새로
  // 만들지 않고 너비가 바뀔 때만 다시 만든다.
  const pocketPageTransforms = useMemo(
    () =>
      [-pocketWidth, 0, pocketWidth].map((base) => ({
        transform: [{ translateX: Animated.add(pocketDrag, base) }],
      })),
    [pocketDrag, pocketWidth]
  );

  // 재생 상태: speakHeritage는 재생 중 다시 누르면 정지하는 토글이다.
  const isSpeaking = speakingId === focusHeritage.id;
  const isAudioLoading = audioLoadingId === focusHeritage.id;
  const playLabel = isAudioLoading
    ? t('해설 불러오는 중, 눌러서 취소')
    : isSpeaking
      ? t('해설 정지')
      : ttsUnavailable
        ? t('음성 해설 없음')
        : t('현재 스팟 해설 재생');

  const isIntroPage = currentStopIdx < 0;
  const isSavedCourse = coursePlans[activeCourse.id] === 'planned';
  // 비회원은 공유·저장 버튼을 눌러도 회원가입으로 안내한다(예전 코스소개와 동일).
  const requireAuth = React.useCallback(async (action: () => void) => {
    const user = await getSignedInUser().catch(() => null);
    if (!user) { router.push('/auth' as never); return; }
    action();
  }, []);
  const shareCourse = React.useCallback(async () => {
    // ?v=4: 카카오가 빈 이미지로 캐시한 옛 공유 URL을 우회한다.
    // og:url에도 같은 버전이 실려야 캐시 우회가 유지된다(api/share.js).
    const url = `https://docent1.vercel.app/share/${activeCourse.id}?v=4`;
    const text = `${activeCourse.title} - 나길동 오디오 도슨트`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: text, text, url });
      } else if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        await Share.share({ title: text, message: `${text}\n${url}`, url });
      }
    } catch {}
  }, [activeCourse.id, activeCourse.title]);

  // 헤더: 코스명 + 스탬프 진행. 코스가 없으면 「투어 플레이」 폴백.
  const hasCourse = activeStops.length > 0 && !!activeCourse.title;
  const stampedCount = activeStops.filter((s) => stamps[s.id]).length;
  const stampRatio = activeStops.length
    ? Math.min(1, stampedCount / activeStops.length)
    : 0;

  // 코스명 클릭 시 고를 수 있는 저장한 코스(내 코스에 담은 코스).
  // 현재 코스가 저장 목록에 없으면 맨 앞에 넣어 지금 코스를 확인할 수 있게 한다.
  const savedCourses = useMemo(() => {
    const saved = allCourses.filter(
      (b) => coursePlans[b.course.id] === 'planned' || coursePlans[b.course.id] === 'completed'
    );
    return saved.some((b) => b.course.id === activeCourse.id)
      ? saved
      : [activeBundle, ...saved];
  }, [allCourses, coursePlans, activeBundle, activeCourse.id]);
  const hasSavedCourses = savedCourses.some(
    (b) => coursePlans[b.course.id] === 'planned' || coursePlans[b.course.id] === 'completed'
  );

  const insets = useSafeAreaInsets();
  const headerHeight = insets.top + HEADER_HEIGHT;

  return (
    <View style={styles.screen}>
      {/* 상단 그라데이션 음영(B안): 박스 없이 최상단에서 아래로 옅어져
          헤더 글자 가독성만 확보하고, 지도·포켓 사진·코스 본문 배경은
          프로필 위 화면 최상단까지 그대로 이어져 보인다. */}
      <TopGradientScrim height={headerHeight + 72} />

      {/* Top Header: 별도 바가 아니라 본문 위에 겹친다. 배경은 투명해
          코스명 글자와 프로필 원만 떠 있다.
          빈 영역 터치는 아래 본문(지도·포켓 스와이프)으로 통과시킨다. */}
      <View
        pointerEvents="box-none"
        style={[
          styles.customHeader,
          { paddingTop: insets.top + SPACE.sm },
        ]}
      >
        {hasCourse ? (
          <Pressable
            onPress={() => setShowCoursePicker(true)}
            hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
            pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
            style={({ pressed }) => [styles.headerCourse, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('{title}, 스탬프 {stamped}/{total}, 눌러서 저장한 코스 선택', {
              title: activeCourse.title,
              stamped: stampedCount,
              total: activeStops.length,
            })}
            accessibilityState={{ expanded: showCoursePicker }}
          >
            <TitleIcon name="tour" size={24} />
            <View style={styles.headerCourseText}>
              <View style={styles.headerCourseTitleRow}>
                <Text style={[styles.headerCourseTitle, styles.headerCourseTitleText]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                  {activeCourse.title}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#FFFFFF" />
              </View>
              <View style={styles.headerStampRow}>
                <Text style={styles.headerStampText}>
                  {t('스탬프 {stamped}/{total}', {
                    stamped: stampedCount,
                    total: activeStops.length,
                  })}
                </Text>
                <View style={styles.headerStampTrack}>
                  <View
                    style={[
                      styles.headerStampFill,
                      { width: `${Math.round(stampRatio * 100)}%` },
                    ]}
                  />
                </View>
              </View>
            </View>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => setShowCoursePicker(true)}
            hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}
            pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
            style={({ pressed }) => [styles.headerCourse, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('투어 플레이, 눌러서 저장한 코스 선택')}
            accessibilityState={{ expanded: showCoursePicker }}
          >
            <Text style={[styles.headerCourseTitle, styles.headerCourseTitleText]} numberOfLines={1}>
              {t('투어 플레이')}
            </Text>
            <Ionicons name="chevron-down" size={16} color="#FFFFFF" />
          </Pressable>
        )}
        <View style={styles.headerActions}>
          {pocketMode && hasCourse ? (
            <>
              <Pressable
                onPress={() => void requireAuth(() => void shareCourse())}
                accessibilityRole="button"
                accessibilityLabel={t('코스 공유하기')}
                style={({ pressed }) => [styles.headerIconBtn, pressed && styles.pressed]}
              >
                <Ionicons name="share-outline" size={20} color="#FFFFFF" />
              </Pressable>
              <Pressable
                onPress={() => void requireAuth(() => toggleCoursePlanned(activeCourse.id))}
                accessibilityRole="button"
                accessibilityLabel={isSavedCourse ? t('담기 취소') : t('내 코스에 담기')}
                accessibilityState={{ selected: isSavedCourse }}
                style={({ pressed }) => [
                  styles.headerIconBtn,
                  styles.headerSaveBtn,
                  isSavedCourse && styles.headerSaveBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={isSavedCourse ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={isSavedCourse ? THEME.onAccent : THEME.accent}
                />
                <HapticTapOverlay
                  onPress={() => void requireAuth(() => toggleCoursePlanned(activeCourse.id))}
                />
              </Pressable>
            </>
          ) : null}
          <View style={styles.headerProfileWrap}>
            <ProfileButton />
          </View>
        </View>
      </View>

      {/* Main Stage: 화면 최상단까지 채워 지도·포켓 사진·코스 배경이
          투명 헤더 뒤로 그대로 이어진다 */}
      <View style={styles.stageWrap}>
        {/* 지도는 모드 전환에도 마운트 유지해 GPS 따라가기 상태를 잃지 않는다.
            포켓/코스 모드에서는 투명하게 가려, 포켓 카드 스와이프 중
            배경으로 지도가 비치지 않게 한다(중심/줌/따라가기 상태는 유지) */}
        <View
          style={[styles.mapLayer, mode !== 'map' && styles.mapLayerHidden]}
          pointerEvents={mode === 'map' ? 'auto' : 'none'}
        >
          <HeritageMap
            items={activeStops}
            routePoints={activeBundle.routePoints}
            trailheadCoords={activeCourse.trailheadCoords}
            currentCoords={currentCoords}
            activeId={focusHeritage.id}
            stamps={stamps}
            notifyRadiusMeters={notifyRadiusMeters}
            isSimMode={locationMode === 'sim'}
            followUserLocation={locationMode === 'gps' && gpsStatus === 'active'}
            fitAllMarkers={locationMode === 'sim'}
            fullScreen
            controlsTopInset={headerHeight + SPACE.md}
            userHeading={gpsHeading}
            onSelectHeritage={(item) => router.push(`/heritage/${item.id}`)}
            onSimMoveToCoords={setCustomSimCoords}
            onRequestLocationMode={setLocationMode}
          />
        </View>
        {courseMode ? (
          <View style={styles.courseLayer}>
            <CourseModePanel
              currentStopId={focusHeritage.id}
              // 메뉴(헤더 아래 SPACE.md + 높이 44) 바로 아래 SPACE.md 간격으로
              // 스팟 목록을 붙인다. 패널 내부 상단 여백(SPACE.lg)은 빼고 넘긴다.
              topInset={headerHeight + SPACE.md + 44 + SPACE.md - SPACE.lg}
              onSelectStop={(stopIdx) => {
                // 스팟명을 누르면 그 스팟으로 포커스를 옮기고
                // 지도/포켓 모드와 같은 하단 슬라이드 창을 올린다.
                goToStop(stopIdx);
                animateSheet(true);
              }}
            />
          </View>
        ) : pocketMode ? (
          <View
            style={styles.pocketGestureArea}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              // 같은 너비면 상태 갱신을 건너뛰어 불필요한 리렌더를 막는다.
              if (w > 0) {
                setPocketWidth((prev) => (Math.abs(prev - w) > 1 ? w : prev));
              }
            }}
            {...pocketPanResponder.panHandlers}
          >
            {/* 현재 스팟은 인덱스 상태만으로 항상 렌더된다. 페이지 key는
                스팟 id로 고정해, 인덱스가 바뀌어도 이미지 요소가 재사용돼
                다시 디코딩하거나 깜빡이지 않는다. */}
            {[prevStop, focusHeritage, nextStop].map((page, pageIdx) => {
              if (!page) {
                return (
                  <Animated.View
                    key={`empty-${pageIdx}`}
                    style={[
                      styles.pocketBg,
                      styles.pocketEmptyPage,
                      { width: pocketWidth },
                      pocketPageTransforms[pageIdx],
                    ]}
                  >
                    <Text style={styles.pocketEmptyText}>
                      {pageIdx === 0 ? t('처음 스팟이에요') : t('마지막 스팟이에요')}
                    </Text>
                  </Animated.View>
                );
              }
              const pageStopIdx = activeStops.findIndex((stop) => stop.id === page.id);
              return (
                <Animated.View
                  key={page.id}
                  style={[
                    styles.pocketBg,
                    { width: pocketWidth },
                    pocketPageTransforms[pageIdx],
                  ]}
                >
                  <PocketCoverImage
                    key={pocketImageFor(page)}
                    uri={pocketImageFor(page)}
                  />
                  <PhotoScrim height="36%" opacity={0.45} />
                  {/* iOS 스와이프 햅틱 스위치: 사진 위, 제목·버튼 아래 */}
                  {pageIdx === 1 ? (
                    <HapticSwipeOverlay
                      width={pocketWidth}
                      onTouchSwitch={(el, tileCenterX, tileWidth) => {
                        swipeSwitchRef.current = el;
                        swipeTileRef.current = { centerX: tileCenterX, width: tileWidth };
                      }}
                      onTick={() => {
                        swipeHapticDoneRef.current = true;
                      }}
                    />
                  ) : null}
                  <View style={styles.pocketInfo}>
                    {/* 반값 배너(B안): 코스 소개 페이지에서 제목 위에 흰 카드로 표시 */}
                    {pageStopIdx < 0 && hasCourse && isSupportCourse(activeCourse) ? (
                      <Pressable
                        onPress={() => setShowSupportInfo(true)}
                        accessibilityRole="button"
                        accessibilityLabel={t('반값여행 지원 안내')}
                        style={({ pressed }) => [styles.supportBanner, pressed && styles.pressed]}
                      >
                        <View style={styles.supportBannerIcon}>
                          <Text style={styles.supportBannerPercent}>%</Text>
                        </View>
                        <View style={styles.supportBannerText}>
                          <Text style={styles.supportBannerTitle} numberOfLines={1}>{t('반값여행 지원 대상')}</Text>
                          <Text style={styles.supportBannerSub} numberOfLines={1}>{t('신청 기간·지원금 정보 보기')}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={THEME.accent} />
                      </Pressable>
                    ) : null}
                    {pageStopIdx >= 0 ? (
                      <Text style={styles.pocketSpotSub}>
                        {formatDistance(getDistanceMeters(currentCoords, page.coords))}
                        {/* 가상 모드에서는 방위 표시를 숨긴다 */}
                        {locationMode !== 'sim'
                          ? ` · ${t(getBearingDirection(currentCoords, page.coords))}`
                          : ''}
                      </Text>
                    ) : null}
                    <View style={styles.spotTitleRow}>
                      <Text
                        style={[styles.pocketSpotTitle, styles.spotTitleText]}
                        numberOfLines={3}
                        adjustsFontSizeToFit
                        minimumFontScale={0.66}
                        maxFontSizeMultiplier={1.15}
                      >
                        {pageStopIdx < 0 ? t('코스 소개') : page.name}
                      </Text>
                      {stamps[page.id] ? (
                        <View
                          style={styles.pocketDoneBadge}
                          accessibilityLabel={t('완료')}
                        >
                          <Text style={styles.pocketDoneBadgeText} numberOfLines={1}>
                            {`✓ ${t('완료')}`}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {pageIdx === 1 ? (
                      <View style={styles.spotActionRow}>
                        <PlayButton
                          size={36}
                          playing={isSpeaking}
                          loading={isAudioLoading}
                          unavailable={ttsUnavailable}
                          onPress={() => { clearPendingAutoPlay(); speakHeritage(focusHeritage); }}
                          accessibilityLabel={playLabel}
                        />
                      <Pressable
                        onPress={() => setShowLyrics((v) => !v)}
                        style={({ pressed }) => [styles.lyricsBtn, showLyrics && styles.leftControlBtnActive, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={showLyrics ? t('해설 글 닫기') : t('해설 글 보기')}
                        accessibilityState={{ selected: showLyrics }}
                      >
                        <Ionicons name="document-text-outline" size={15} color={showLyrics ? THEME.onPrimary : THEME.primary} />
                        <Text style={[styles.leftControlText, showLyrics && styles.leftControlTextActive]} numberOfLines={1}>{t('해설')}</Text>
                      </Pressable>
                      </View>
                    ) : null}
                  </View>
                </Animated.View>
              );
            })}
          </View>
        ) : null}

        {/* 지도 모드 스팟 카드: 포켓처럼 현재 스팟명을 보여주고
            스팟명 바로 오른쪽에 재생 버튼을 둔다 */}
        {mode === 'map' ? (
          <View style={styles.mapSpotCard}>
            {currentStopIdx >= 0 ? (
              <Text style={styles.mapSpotSub} numberOfLines={1}>
                {formatDistance(getDistanceMeters(currentCoords, focusHeritage.coords))}
                {/* 가상 모드에서는 방위 표시를 숨긴다 */}
                {locationMode !== 'sim'
                  ? ` · ${t(getBearingDirection(currentCoords, focusHeritage.coords))}`
                  : ''}
              </Text>
            ) : null}
            <View style={styles.spotTitleRow}>
              <Text style={[styles.mapSpotTitle, styles.spotTitleText]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.66} maxFontSizeMultiplier={1.15}>
                {currentStopIdx < 0 ? t('코스 소개') : focusHeritage.name}
              </Text>
            </View>
            <View style={styles.spotActionRow}>
              <PlayButton
                size={36}
                playing={isSpeaking}
                loading={isAudioLoading}
                unavailable={ttsUnavailable}
                onPress={() => { clearPendingAutoPlay(); speakHeritage(focusHeritage); }}
                accessibilityLabel={playLabel}
              />
              <Pressable
                onPress={() => setShowLyrics((v) => !v)}
                style={({ pressed }) => [styles.lyricsBtn, showLyrics && styles.leftControlBtnActive, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={showLyrics ? t('해설 글 닫기') : t('해설 글 보기')}
                accessibilityState={{ selected: showLyrics }}
              >
                <Ionicons name="document-text-outline" size={15} color={showLyrics ? THEME.onPrimary : THEME.primary} />
                <Text style={[styles.leftControlText, showLyrics && styles.leftControlTextActive]} numberOfLines={1}>{t('해설')}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* 따라가기 방향 안내: 지도 모드에서만 메뉴 알약 아래에 표시한다 */}
        <GpsGuidanceBanner
          visible={followModeEnabled && locationMode === 'gps' && gpsStatus === 'active' && mode === 'map'}
          top={headerHeight + SPACE.md + 44 + SPACE.sm}
          courseId={activeCourse.id}
          trailheadCoords={activeCourse.trailheadCoords}
          stops={activeStops}
          routePoints={activeBundle.routePoints}
          currentCoords={currentCoords}
          gpsHeading={gpsHeading}
          gpsAccuracyMeters={gpsAccuracyMeters}
          stamps={stamps}
          narrationPlaying={!!(speakingId || audioLoadingId)}
          language={language}
        />

        {/* 메뉴 바깥 탭으로 닫기: 투명 backdrop을 메뉴(zIndex 1000) 아래,
            지도·포켓·코스 영역 위에 깐다. 메뉴가 열려 있을 때만 존재하므로
            닫힌 상태에서는 지도 조작을 전혀 방해하지 않는다. */}
        {menuOpen ? (
          <Pressable
            style={styles.menuBackdrop}
            onPress={closeMenu}
            accessibilityRole="button"
            accessibilityLabel={t('메뉴 닫기')}
          />
        ) : null}

        {/* 좌측 상단 현재 설정 알약: 모드·페르소나·배속 표시, 누르면 모드·페르소나·배속 선택지가 한꺼번에 나타나고 현재 설정은 녹색으로 표시된다 */}
        <View style={[styles.floatingTopStack, { top: headerHeight + SPACE.md }]}>
          <Pressable
            onPress={toggleMenu}
            style={({ pressed }) => [styles.hamburgerBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t(menuOpen ? '메뉴 닫기' : '메뉴 열기')}
            accessibilityState={{ expanded: menuOpen }}
          >
            <Ionicons
              name={mode === 'map' ? 'map-outline' : mode === 'pocket' ? 'headset-outline' : 'list-outline'}
              size={16}
              color={THEME.onPrimary}
            />
            <Text style={styles.hamburgerBtnText} numberOfLines={1}>
              {t(mode === 'map' ? '지도 모드' : mode === 'pocket' ? '포켓 모드' : '코스 모드')}
            </Text>
            <Text style={styles.hamburgerBtnSep}>·</Text>
            <Ionicons name="person-outline" size={16} color={THEME.onPrimary} />
            <Text style={styles.hamburgerBtnText} numberOfLines={1}>
              {t(PERSONA_META[persona].shortLabel)}
            </Text>
            <Text style={styles.hamburgerBtnSep}>·</Text>
            <Ionicons name="speedometer-outline" size={16} color={THEME.onPrimary} />
            <Text style={styles.hamburgerBtnText} numberOfLines={1}>
              {speechRate.toFixed(1)}x
            </Text>
            <Ionicons name={menuOpen ? 'chevron-up' : 'chevron-down'} size={15} color={THEME.onPrimary} />
          </Pressable>
          {menuOpen ? (
            <View style={styles.hamburgerMenu}>
              {([
                {
                  key: 'mode' as const,
                  icon: mode === 'map' ? 'map-outline' : mode === 'pocket' ? 'headset-outline' : 'list-outline',
                  label: t(mode === 'map' ? '지도 모드' : mode === 'pocket' ? '포켓 모드' : '코스 모드'),
                  options: ([
                    { key: 'map', icon: null, label: t('지도'), selected: mode === 'map', onSelect: () => setMode('map') },
                    { key: 'pocket', icon: null, label: t('포켓'), selected: mode === 'pocket', onSelect: () => setMode('pocket') },
                    { key: 'course', icon: null, label: t('코스'), selected: mode === 'course', onSelect: () => setMode('course') },
                  ]),
                },
                {
                  key: 'persona' as const,
                  icon: 'person-outline',
                  label: t(PERSONA_META[persona].shortLabel),
                  options: (availablePersonas.length ? availablePersonas : PERSONA_ORDER).map((pp) => ({
                    key: pp,
                    icon: null,
                    label: t(PERSONA_META[pp].shortLabel),
                    selected: persona === pp,
                    onSelect: () => setPersona(pp),
                  })),
                },
                {
                  key: 'speed' as const,
                  icon: 'speedometer-outline',
                  label: `${speechRate.toFixed(1)}x`,
                  options: SPEED_OPTIONS.map((spd) => ({
                    key: String(spd),
                    icon: null,
                    label: `${spd.toFixed(1)}x`,
                    selected: Math.abs(speechRate - spd) < 0.05,
                    onSelect: () => setSpeechRate(spd),
                  })),
                },
                // 따라가기는 지도 모드에서만 설정 항목으로 나온다.
                ...(mode === 'map'
                  ? [
                      {
                        key: 'follow' as const,
                        icon: 'navigate-outline',
                        label: t('따라가기'),
                        options: [
                          {
                            key: 'follow-on',
                            icon: null,
                            label: t('따라가기 켜기'),
                            selected: followModeEnabled,
                            onSelect: () => setFollowModeEnabled(true),
                          },
                          {
                            key: 'follow-off',
                            icon: null,
                            label: t('따라가기 끄기'),
                            selected: !followModeEnabled,
                            onSelect: () => setFollowModeEnabled(false),
                          },
                        ],
                      },
                    ]
                  : []),
              ]).map((item, i) => (
                <Animated.View
                  key={item.key}
                  style={{
                    opacity: menuAnims[i],
                    alignSelf: 'flex-start',
                    transform: [{ translateY: menuAnims[i].interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }],
                  }}
                >
                  <View style={styles.hamburgerRow}>
                    <View style={styles.hamburgerCategoryIcon}>
                      <Ionicons name={item.icon as never} size={16} color={THEME.primary} />
                    </View>
                    {item.options.map((opt) => (
                      <Pressable
                        key={opt.key}
                        onPress={() => { opt.onSelect(); scheduleMenuClose(); }}
                        style={({ pressed }) => [styles.hamburgerItem, styles.hamburgerOption, opt.selected && styles.leftControlBtnActive, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={opt.label}
                        accessibilityState={{ selected: opt.selected }}
                      >
                        <Text style={[styles.leftControlText, opt.selected && styles.leftControlTextActive]} numberOfLines={1}>{opt.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </Animated.View>
              ))}
            </View>
          ) : null}
        </View>

        {/* 해설 글 오버레이 */}
        {showLyrics ? (
          <Pressable
            onPress={() => setShowLyrics(false)}
            style={[styles.lyricsOverlay, { top: 72 + headerHeight }]}
            accessibilityRole="button"
            accessibilityLabel={t('해설 글 닫기')}
          >
            <View style={styles.lyricsHeader}>
              <Text style={styles.lyricsTitle} numberOfLines={2}>
                {t(getPersonaScript(focusHeritage, persona).title)}
              </Text>
              <Pressable
                onPress={() => setShowLyrics(false)}
                style={({ pressed }) => [styles.lyricsCloseBtn, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={t('해설 글 닫기')}
              >
                <Ionicons name="close" size={20} color={THEME.onPrimary} />
              </Pressable>
            </View>
            <ScrollView
              style={styles.lyricsScroll}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.lyricsBody}>
                {getDisplayScriptBody(focusHeritage, persona)}
              </Text>
            </ScrollView>
          </Pressable>
        ) : null}

      </View>

      {/* 메뉴가 열려 있으면 헤더·하단 시트 어디를 눌러도 메뉴가 사라진다.
          본문 영역은 stage 안 menuBackdrop이 이미 덮는다. */}
      {menuOpen ? (
        <>
          <Pressable
            style={[styles.menuTapCloseHeader, { height: headerHeight + SPACE.sm }]}
            onPress={closeMenu}
            accessibilityRole="button"
            accessibilityLabel={t('메뉴 닫기')}
          />
          <Animated.View style={[styles.menuTapCloseSheet, { height: sheetHeight }]}>
            <Pressable
              style={{ flex: 1 }}
              onPress={closeMenu}
              accessibilityRole="button"
              accessibilityLabel={t('메뉴 닫기')}
            />
          </Animated.View>
        </>
      ) : null}

      {/* Swipe-up Bottom Sheet for Current Spot Info (지도/포켓/코스 공통) */}
      <Animated.View style={[styles.sheet, { height: sheetHeight }]}>
        {/* 통합 바: 이전 | 제목 | 다음. 손잡이·제목 영역만
            스와이프/탭으로 펼치고, 버튼 영역은 제스처에서 제외한다.
            재생은 지도/포켓 스팟명 옆 버튼으로 한다 */}
        <View style={styles.sheetHeader}>
          <Pressable
            {...panResponder.panHandlers}
            onPress={toggleSheetWithHaptic}
            hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
            style={({ pressed }) => [styles.handleTouch, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={expanded ? t('현장 정보 접기') : t('현장 정보 펼치기')}
            accessibilityState={{ expanded }}
          >
            <View style={styles.handleBar} />
            <HapticTapOverlay onPress={toggleSheetWithHaptic} touchAction="none" />
          </Pressable>

          <View style={styles.sheetBarRow}>
            <Pressable
              disabled={!prevStop}
              onPress={() => {
                triggerHaptic('light');
                goToStop(currentStopIdx - 1);
              }}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
              style={({ pressed }) => [
                styles.sheetNavBtn,
                !prevStop && styles.sheetNavBtnDim,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                prevStop
                  ? t('이전 스팟 {name}으로 이동', { name: prevStop.name })
                  : t('처음 스팟입니다')
              }
            >
              <Ionicons name="chevron-back" size={16} color={THEME.primary} />
              <Text
                style={[styles.sheetNavSpotName, styles.sheetNavSpotNamePrev]}
                numberOfLines={2}
              >
                {prevSpotName}
              </Text>
              {prevStop ? (
                <HapticTapOverlay
                  onPress={() => {
                    triggerHaptic('light');
                    goToStop(currentStopIdx - 1);
                  }}
                />
              ) : null}
            </Pressable>

            {/* 제목을 이전/다음 사이 정중앙에 정렬한다(재생 버튼 없음) */}
            <View style={styles.sheetCenterGroup}>
            <Pressable
              {...panResponder.panHandlers}
              onPress={toggleSheetWithHaptic}
            hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
              style={({ pressed }) => [styles.sheetTitleWrap, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={expanded ? t('현장 정보 접기') : t('현장 정보 펼치기')}
              accessibilityState={{ expanded }}
            >
              <Text style={styles.sheetCourseTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
                {currentStopIdx < 0 ? t('코스 소개') : focusHeritage.name}
              </Text>
              <View style={styles.sheetMetaRow}>
                {spotBadge ? (
                  <View style={styles.sheetSpotBadge}>
                    <Text style={styles.sheetSpotBadgeText}>{spotBadge}</Text>
                  </View>
                ) : null}
                <Text style={styles.sheetCourseMeta} numberOfLines={1}>
                  {currentStopIdx >= 0
                    ? `${currentStopIdx + 1} / ${activeStops.length}`
                    : t('전체 {total}개 스팟', { total: activeStops.length })}
                </Text>
              </View>
              <HapticTapOverlay onPress={toggleSheetWithHaptic} touchAction="none" />
            </Pressable>
            </View>

            <Pressable
              disabled={!nextStop}
              onPress={() => {
                triggerHaptic('light');
                goToStop(currentStopIdx + 1);
              }}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
              style={({ pressed }) => [
                styles.sheetNavBtn,
                styles.sheetNavBtnNext,
                !nextStop && styles.sheetNavBtnDim,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                nextStop
                  ? t('다음 스팟 {name}으로 이동', { name: nextStop.name })
                  : t('마지막 스팟입니다')
              }
            >
              <Text
                style={[styles.sheetNavSpotName, styles.sheetNavSpotNameNext]}
                numberOfLines={2}
              >
                {nextSpotName}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={THEME.primary} />
              {nextStop ? (
                <HapticTapOverlay
                  onPress={() => {
                    triggerHaptic('light');
                    goToStop(currentStopIdx + 1);
                  }}
                />
              ) : null}
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetContent}
          showsVerticalScrollIndicator={false}
        >
          {isIntroPage ? (
            <>
              {activeCourse.subtitle && activeCourse.subtitle !== activeCourse.title ? (
                <Text style={styles.sheetSubtitle}>{activeCourse.subtitle}</Text>
              ) : focusHeritage.summary ? (
                <Text style={styles.sheetSubtitle}>{focusHeritage.summary}</Text>
              ) : null}
              <View style={styles.courseMetaRow}>
                <View style={styles.courseMetaBadge}>
                  <Ionicons name="location-outline" size={14} color={THEME.primary} />
                  <Text style={styles.courseMetaText}>{t('{n}개 스팟', { n: activeStops.length })}</Text>
                </View>
                {(activeCourse.totalMinutes ?? activeCourse.totalWalkMinutes) > 0 ? (
                  <View style={styles.courseMetaBadge}>
                    <Ionicons name="time-outline" size={14} color={THEME.primary} />
                    <Text style={styles.courseMetaText}>{courseDurationLabel(activeCourse, t)}</Text>
                  </View>
                ) : null}
                {activeCourse.difficulty ? (
                  <View style={styles.courseMetaBadge}>
                    <Ionicons name="trending-up-outline" size={14} color={THEME.primary} />
                    <Text style={styles.courseMetaText}>{t(activeCourse.difficulty)}</Text>
                  </View>
                ) : null}
                {activeCourse.region ? (
                  <View style={styles.courseMetaBadge}>
                    <Ionicons name="map-outline" size={14} color={THEME.primary} />
                    <Text style={styles.courseMetaText}>{t(activeCourse.region)}</Text>
                  </View>
                ) : null}
                {isCourseCoordVerified(activeStops) ? (
                  <View style={styles.courseMetaBadge}>
                    <Ionicons name="checkmark-circle-outline" size={14} color={THEME.primary} />
                    <Text style={styles.courseMetaText}>{t('좌표 검증 완료')}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.paperSection}>
                <View style={styles.fieldSectionHeader}>
                  <TitleIcon name="map" />
                  <Text style={styles.fieldSectionTitle}>{t('코스 소개')}</Text>
                  <Pressable
                    onPress={() => router.push('/course-edit')}
                    accessibilityRole="button"
                    accessibilityLabel={isSavedCourse ? t('내 코스 편집') : t('나만의 코스 만들기')}
                    style={({ pressed }) => [
                      styles.courseEditBtn,
                      isSavedCourse && styles.courseEditBtnActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name={isSavedCourse ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={isSavedCourse ? THEME.onPrimary : THEME.primary}
                    />
                    <Text style={[styles.courseEditText, isSavedCourse && styles.courseEditTextActive]}>
                      {isSavedCourse ? t('내 코스 편집') : t('나만의 코스 만들기')}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.timelineGrid}>
                  {activeStops.map((stop, index) => {
                    const done = Boolean(stamps[stop.id]);
                    return (
                      <Pressable
                        key={stop.id}
                        onPress={() => goToStop(index)}
                        style={({ pressed }) => [styles.timelineItem, pressed && styles.pressed]}
                        accessibilityRole="button"
                        accessibilityLabel={done ? `${stop.name}, ${t('완료')}` : stop.name}
                      >
                        <View style={styles.timelineStop}>
                          <View style={[styles.timelineDot, done && styles.timelineDotDone]}>
                            <Text style={[styles.timelineNumber, done && styles.timelineNumberDone]}>
                              {index + 1}
                            </Text>
                          </View>
                          <Text style={[styles.timelineText, { wordBreak: 'keep-all' } as any]} numberOfLines={4}>
                            {stop.name}
                          </Text>
                        </View>
                        {index < activeStops.length - 1 ? (
                          <Ionicons name="arrow-forward" size={13} color={THEME.inkLight} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
                {activeCourse.referenceBook ? (
                  <Text style={styles.courseReference}>{activeCourse.referenceBook}</Text>
                ) : null}
              </View>
            </>
          ) : (
            <>
          <Text style={styles.sheetSubtitle}>{focusHeritage.summary}</Text>

          <View style={styles.detailTabBar} accessibilityRole="tablist">
            {([
              { key: 'guide', label: t('현장 안내') },
              { key: 'wall', label: t('현장 담벼락') },
            ] as const).map((tab) => {
              const selected = detailTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    triggerHaptic('light');
                    setDetailTab(tab.key);
                  }}
                  style={({ pressed }) => [
                    styles.detailTab,
                    selected && styles.detailTabActive,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={tab.label}
                >
                  <Text
                    style={[
                      styles.detailTabText,
                      selected && styles.detailTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  <HapticTapOverlay
                    onPress={() => {
                      triggerHaptic('light');
                      setDetailTab(tab.key);
                    }}
                  />
                </Pressable>
              );
            })}
          </View>

          {detailTab === 'guide' ? (
            <>
              {focusHeritage.approachCue ? (
                <View style={styles.paperSection}>
                  <View style={styles.fieldSectionHeader}>
                    <TitleIcon name="compass" />
                    <Text style={styles.fieldSectionTitle}>{t('다가가는 길')}</Text>
                  </View>
                  <Text style={styles.cueText}>{focusHeritage.approachCue}</Text>
                </View>
              ) : null}

              <View style={styles.paperSection}>
                <View style={styles.fieldSectionHeader}>
                  <TitleIcon name="eye" />
                  <Text style={styles.fieldSectionTitle}>{t('이건 꼭 확인하자')}</Text>
                </View>
                {(focusHeritage.checklist ?? []).length > 0 ? (
                  (focusHeritage.checklist ?? []).map((item) => (
                    <View key={item.id} style={styles.fieldNoteRow}>
                      <Ionicons name="pin" size={14} color={THEME.accent} />
                      <Text style={styles.fieldNoteText}>{item.text}</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyFieldNote}>
                    {t('등록된 현장 관찰 포인트가 없습니다.')}
                  </Text>
                )}
              </View>
            </>
          ) : (
            <View style={styles.paperSection}>
              <View style={styles.fieldSectionHeader}>
                <TitleIcon name="chat" />
                <Text style={styles.fieldSectionTitle}>{t('현장 담벼락')}</Text>
                {(['latest', 'best'] as const).map((key) => (
                  <Pressable key={key} onPress={() => setWallSort(key)} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: wallSort === key ? THEME.primary : 'transparent', borderWidth: 1, borderColor: THEME.primary }}>
                    <Text style={{ color: wallSort === key ? '#fff' : THEME.primary, fontSize: 12, fontWeight: '700' }}>{t(key === 'latest' ? '최신' : '베스트')}</Text>
                  </Pressable>
                ))}
              </View>
              <SpotWall courseId={activeCourse.id} spotId={focusHeritage.id} sort={wallSort} />
            </View>
          )}
            </>
          )}
        </ScrollView>
      </Animated.View>

      {/* GPS 거부·신호 상실·확인 중 안내: 왜 따라가기가 안 되는지 보인다 */}
      {locationMode === 'gps' && gpsStatus !== 'active' ? (
        <View
          style={[
            styles.noticeBanner,
            { top: headerHeight + SPACE.md + 44 + SPACE.sm },
          ]}
          accessibilityLiveRegion="polite"
          accessibilityLabel={
            gpsStatus === 'requesting'
              ? t('GPS 위치를 확인하는 중이에요')
              : (gpsError ?? t('GPS 신호를 수신하지 못했습니다.'))
          }
        >
          <Ionicons
            name={gpsStatus === 'requesting' ? 'locate-outline' : 'warning-outline'}
            size={20}
            color={THEME.accent}
          />
          <Text style={styles.noticeText}>
            {gpsStatus === 'requesting'
              ? t('GPS 위치를 확인하는 중이에요')
              : (gpsError ?? t('GPS 신호를 수신하지 못했습니다.'))}
          </Text>
        </View>
      ) : null}

      {/* 해설 폴백·자동재생 차단 안내와 가상 전환 안내: 하단 바 위에 뜬다 */}
      {speechError || showVirtualNotice ? (
        <Pressable
          onPress={() => {
            clearSpeechError();
            setShowVirtualNotice(false);
          }}
          style={[styles.noticeBanner, styles.noticeBannerBottom]}
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          accessibilityLabel={
            speechError ??
            t('가상 모드로 전환했어요. GPS 따라가기는 지도 모드에서 다시 켤 수 있어요.')
          }
        >
          <Ionicons name="volume-medium-outline" size={20} color={THEME.accent} />
          <Text style={styles.noticeText}>
            {speechError ??
              t('가상 모드로 전환했어요. GPS 따라가기는 지도 모드에서 다시 켤 수 있어요.')}
          </Text>
          <Ionicons name="close" size={18} color={THEME.inkMuted} />
        </Pressable>
      ) : null}

      {/* 스탬프 획득 알림: GPS로 자동 찍힌 순간 상단에 잠시 뜬다 */}
      {lastStampEvent ? (
        <Pressable
          onPress={clearLastStampEvent}
          style={[styles.stampToast, { top: headerHeight + SPACE.sm }]}
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          accessibilityLabel={t('{name}, 스탬프를 찍었어요. 스탬프 {stamped}/{total}', {
            name: lastStampEvent.name,
            stamped: stampedCount,
            total: activeStops.length,
          })}
        >
          <View style={styles.stampToastSeal}>
            <Ionicons name="checkmark" size={20} color={THEME.onPrimary} />
          </View>
          <View style={styles.stampToastText}>
            <Text style={styles.stampToastTitle} numberOfLines={1}>
              {lastStampEvent.name}
            </Text>
            <Text style={styles.stampToastSub} numberOfLines={1}>
              {lastStampEvent.source === 'gps'
                ? t('도착했어요 · 스탬프를 찍었어요 · {stamped}/{total}', {
                    stamped: stampedCount,
                    total: activeStops.length,
                  })
                : t('스탬프를 찍었어요 · {stamped}/{total}', {
                    stamped: stampedCount,
                    total: activeStops.length,
                  })}
            </Text>
          </View>
        </Pressable>
      ) : null}

      <SupportInfoSheet
        visible={showSupportInfo}
        onClose={() => setShowSupportInfo(false)}
        course={activeCourse}
      />

      {/* 저장한 코스 선택 팝업: 좌측 상단 코스명을 누르면 화면 중앙에 열린다 */}
      <Modal
        visible={showCoursePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCoursePicker(false)}
      >
        <View style={styles.coursePickerWrap}>
          <Pressable
            style={styles.coursePickerBackdrop}
            onPress={() => setShowCoursePicker(false)}
            accessibilityRole="button"
            accessibilityLabel={t('메뉴 닫기')}
          />
          <View style={styles.coursePickerSheet}>
            <View style={styles.coursePickerHeader}>
              <Text style={styles.coursePickerTitle}>{t('저장한 코스')}</Text>
              <Pressable
                onPress={() => setShowCoursePicker(false)}
                style={({ pressed }) => [styles.coursePickerClose, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={t('메뉴 닫기')}
              >
                <Ionicons name="close" size={20} color={THEME.ink} />
              </Pressable>
            </View>
            {!hasSavedCourses ? (
              <Text style={styles.coursePickerEmpty}>
                {t('아직 저장한 코스가 없어요. 전체 코스에서 골라 보세요.')}
              </Text>
            ) : null}
            <ScrollView
              style={styles.coursePickerList}
              showsVerticalScrollIndicator={false}
            >
              {(hasSavedCourses ? savedCourses : allCourses).map((bundle) => {
                const selected = bundle.course.id === activeCourse.id;
                const total = bundle.stops.length;
                const stamped = bundle.stops.filter((stop) => stamps[stop.id]).length;
                return (
                  <Pressable
                    key={bundle.course.id}
                    onPress={() => {
                      // 저장한 코스 선택 시 코스소개 없이 바로
                      // 투어 포켓 모드(코스 소개 페이지)로 진입한다.
                      setShowCoursePicker(false);
                      selectCourse(bundle.course.id);
                      setLocationMode('sim');
                      setMode('pocket');
                      animateSheet(false);
                    }}
                    style={({ pressed }) => [
                      styles.coursePickerRow,
                      selected && styles.coursePickerRowActive,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={t('{title} 코스 선택', { title: bundle.course.title })}
                    accessibilityState={{ selected }}
                  >
                    <View style={styles.coursePickerThumb}>
                      {bundle.course.coverImageUrl ? (
                        <CoverImage
                          width={160}
                          source={{ uri: bundle.course.coverImageUrl }}
                        />
                      ) : (
                        <TitleIcon name="tour" size={22} />
                      )}
                    </View>
                    <View style={styles.coursePickerText}>
                      <Text style={styles.coursePickerName} numberOfLines={2}>
                        {bundle.course.title}
                      </Text>
                      <Text style={styles.coursePickerMeta} numberOfLines={2}>
                        {[bundle.course.region, t('스팟 {stamped}/{total}', { stamped, total })]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={22} color={THEME.accent} />
                    ) : (
                      <Ionicons name="chevron-forward" size={18} color={THEME.inkLight} />
                    )}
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

function LiveErrorFallback({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <View style={styles.errorFallback}>
      <Text style={styles.errorFallbackTitle}>{t('화면을 불러오지 못했어요')}</Text>
      <Text style={styles.errorFallbackBody}>
        {t('코스 데이터에 문제가 있어 표시가 중단됐습니다. 다시 시도해 보세요.')}
      </Text>
      <Button label={t('다시 시도')} onPress={onRetry} />
    </View>
  );
}

// 렌더 예외가 나도 앱 전체가 흰 화면으로 죽지 않게 막는 경계.
// 데이터 형태 문제 등으로 한 번 죽으면 재접속해도 같은 화면에서
// 반복되므로, 복구 버튼으로 상태를 초기화할 수 있게 한다.
class LiveErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('[live] render error', error);
  }
  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <LiveErrorFallback onRetry={() => this.setState({ hasError: false })} />
    );
  }
}

export default function LiveDocentScreen() {
  return (
    <LiveErrorBoundary>
      <LiveDocentScreenInner />
    </LiveErrorBoundary>
  );
}


const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  errorFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACE.xl,
    gap: SPACE.md,
    backgroundColor: THEME.bg,
  },
  errorFallbackTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
    textAlign: 'center',
  },
  errorFallbackBody: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  noticeBanner: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    zIndex: 965,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.accent,
    backgroundColor: THEME.card,
    ...SHADOW.card,
  },
  noticeBannerBottom: {
    top: undefined,
    bottom: COLLAPSED_HEIGHT + SPACE.md,
  },
  noticeText: {
    flex: 1,
    minWidth: 0,
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  stampToast: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    zIndex: 970,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    ...SHADOW.card,
  },
  stampToastSeal: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.accent,
  },
  stampToastText: { flex: 1, minWidth: 0 },
  stampToastTitle: {
    ...TYPE.body,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  stampToastSub: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  // 상단 그라데이션 음영: 본문(stage) 위, 헤더(zIndex 960) 아래에 깔린다.
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 950,
  },
  // 본문과 분리된 바가 아니다: 배경·경계선 없이 본문 위에 겹쳐,
  // 포켓 사진이 프로필 위 최상단까지 전부 보인다.
  customHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 960,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.md,
    paddingBottom: SPACE.sm,
    backgroundColor: 'transparent',
  },
  // 헤더 왼쪽: 코스명(한 줄 말줄임) + 스탬프 진행. 박스·배경 없이
  // 글자만 본문 위에 얹고, 가독성은 상단 그라데이션 음영과 글자
  // 그림자로 확보한다.
  headerCourse: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginRight: SPACE.sm,
    minWidth: 0,
    minHeight: 54,
    paddingVertical: SPACE.xs,
    paddingHorizontal: SPACE.xs,
  },
  // 프로필 원 자체가 딥그린이라 사진 위에서도 보이지만, 밝은 사진에서
  // 경계가 묻히지 않게 그림자만 얹는다.
  headerProfileWrap: {
    borderRadius: 21,
    backgroundColor: THEME.primary,
    ...SHADOW.card,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.scrim,
  },
  headerSaveBtn: {
    backgroundColor: 'rgba(255,253,248,0.92)',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  headerSaveBtnActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  // 반값 배너(B안): 코스 소개 제목 위 흰 배너 카드. pocketInfo 패딩(xl)보다
  // 조금 넓게 펴서 프로토처럼 좌우 여백 lg로 맞춘다.
  supportBanner: {
    alignSelf: 'stretch',
    marginHorizontal: -SPACE.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: THEME.accent,
    backgroundColor: THEME.card,
    ...SHADOW.card,
  },
  supportBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.accent,
  },
  supportBannerPercent: {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '800',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  supportBannerText: { flex: 1, minWidth: 0, gap: 2 },
  supportBannerTitle: {
    ...TYPE.body,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  supportBannerSub: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  courseMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, marginTop: SPACE.md },
  courseMetaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
  },
  courseMetaText: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.primary },
  courseEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: THEME.primary,
    backgroundColor: THEME.card,
    marginLeft: 'auto',
  },
  courseEditBtnActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  courseEditText: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.primary },
  courseEditTextActive: { color: THEME.onPrimary },
  timelineGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACE.xs, rowGap: SPACE.md, marginTop: SPACE.md },
  timelineItem: { width: 72, flexBasis: 72, flexDirection: 'row', alignItems: 'flex-start', gap: 2 },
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
  timelineNumber: { ...TYPE.record, fontFamily: FONT.sans, color: THEME.primary },
  timelineDotDone: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  timelineNumberDone: { color: THEME.onPrimary },
  timelineText: {
    ...TYPE.body,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
    textAlign: 'center',
  },
  courseReference: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, marginTop: SPACE.md },

  headerCourseText: { flex: 1, minWidth: 0, gap: 2 },
  headerCourseTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  headerCourseTitleText: { flexShrink: 1, minWidth: 0 },
  coursePickerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.xl,
  },
  coursePickerBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(31, 36, 33, 0.45)',
  },
  coursePickerSheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '78%',
    backgroundColor: THEME.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.md,
  },
  coursePickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACE.sm,
  },
  coursePickerTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.ink,
  },
  coursePickerClose: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coursePickerEmpty: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    marginBottom: SPACE.sm,
  },
  coursePickerList: { flexGrow: 0 },
  coursePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.sm,
    minHeight: 68,
    borderRadius: RADIUS.md,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  coursePickerRowActive: { backgroundColor: THEME.bg },
  coursePickerThumb: {
    position: 'relative',
    width: 52,
    height: 52,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coursePickerText: { flex: 1, minWidth: 0, gap: 2 },
  coursePickerName: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  coursePickerMeta: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  headerCourseTitle: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    fontFamily: FONT.serif,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  headerStampRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  headerStampText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  headerStampTrack: {
    width: 72,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    overflow: 'hidden',
  },
  headerStampFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.accent,
  },
  gpsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    height: 48,
    minWidth: 92,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    ...SHADOW.floating,
  },
  gpsChipGps: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  gpsChipSim: {
    backgroundColor: THEME.card,
    borderColor: THEME.border,
  },
  gpsChipText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  gpsChipTextGps: {
    color: THEME.onPrimary,
  },
  stageWrap: {
    flex: 1,
    position: 'relative',
    // 포켓 카드가 스와이프로 비켜날 때 드러나는 바탕. 지도 대신
    // 딥그린이 보여 카드 전환이 어색하지 않다
    backgroundColor: THEME.primary,
  },
  mapLayer: {
    flex: 1,
  },
  mapLayerHidden: {
    opacity: 0,
  },
  courseLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 500,
    backgroundColor: THEME.bg,
  },
  pocketGestureArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 500,
    overflow: 'hidden',
    backgroundColor: THEME.primary,
    // 웹에서 브라우저 뒤로가기/스크롤 제스처가 스와이프를 가로채
    // 제스처가 중간에 끊기는 것을 막는다
    touchAction: 'none',
    userSelect: 'none',
  } as any,
  pocketBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: THEME.primary,
    // 웹에서 transform 레이어를 미리 올려 스와이프 중 페인트를 줄인다
    ...(Platform.OS === 'web'
      ? ({ willChange: 'transform', backfaceVisibility: 'hidden' } as object)
      : null),
  },
  pocketEmptyPage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pocketEmptyText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.85,
  },
  pocketInfo: {
    zIndex: 2,
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.xl,
    gap: SPACE.sm,
    alignItems: 'flex-start',
    maxHeight: '68%',
  },
  pocketSpotSub: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.92,
    textAlign: 'left',
    textShadowColor: 'rgba(24,28,24,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  pocketSpotTitle: {
    ...TYPE.display,
    fontSize: 30,
    lineHeight: 40,
    fontFamily: FONT.serif,
    color: THEME.onPrimary,
    textAlign: 'left',
    textShadowColor: 'rgba(24,28,24,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  // 스팟명 바로 뒤에 붙는 재생 버튼 (지도·포켓 공용, 전체 좌측 정렬)
  spotTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: SPACE.sm,
  },
  spotTitleText: {
    flexShrink: 1,
    minWidth: 0,
  },
  // 재생·해설 버튼은 스팟명 행에서 분리해 제목 폭을 잠식하지 않는다.
  spotActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    maxWidth: '100%',
  },
  // 포켓 모드 완료 뱃지: 스팟명 오른쪽에 딥그린 알약으로 표시한다.
  pocketDoneBadge: {
    flexShrink: 0,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
  },
  pocketDoneBadgeText: {
    ...TYPE.caption,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  // 지도 모드 스팟 표시: 배경은 거의 투명하게 해 지도가 잘 보이게 하고
  // 글자 그림자로만 가독성을 유지한다
  mapSpotCard: {
    position: 'absolute',
    left: SPACE.md,
    bottom: SPACE.md,
    maxWidth: '88%',
    zIndex: 600,
    backgroundColor: 'rgba(255,253,248,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(231,223,206,0.30)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    gap: SPACE.xs,
    alignItems: 'flex-start',
  },
  mapSpotSub: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
    textAlign: 'left',
    textShadowColor: 'rgba(250,246,238,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  mapSpotTitle: {
    ...TYPE.display,
    fontSize: 30,
    lineHeight: 40,
    fontFamily: FONT.serif,
    color: THEME.ink,
    textAlign: 'left',
    textShadowColor: 'rgba(250,246,238,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 6,
  },
  menuBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 900,
  },
  menuTapCloseHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 990,
  },
  menuTapCloseSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 990,
  },
  floatingTopStack: {
    position: 'absolute',
    left: SPACE.md,
    // 우측 지도 컨트롤 열(right 12 + 버튼 44)과 12px 간격 확보
    right: 68,
    zIndex: 1000,
    gap: SPACE.sm,
    alignItems: 'flex-start',
  },
  topSwitchPill: {
    flexDirection: 'row',
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.pill,
    padding: SPACE.xs,
    gap: SPACE.xs,
    ...SHADOW.card,
  },
  topSwitchBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
  },
  topSwitchBtnActive: {
    backgroundColor: THEME.primary,
  },
  topSwitchText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  topSwitchTextActive: {
    color: THEME.onPrimary,
  },
  hamburgerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, minHeight: 44,
    alignSelf: 'flex-start', maxWidth: '100%', paddingHorizontal: SPACE.md, borderRadius: RADIUS.pill,
    backgroundColor: THEME.primary, ...SHADOW.card,
  },
  hamburgerBtnText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    flexShrink: 1,
    minWidth: 0,
  },
  hamburgerBtnSep: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
    opacity: 0.55,
  },
  hamburgerMenu: { gap: SPACE.xs, alignItems: 'flex-start', alignSelf: 'stretch', maxWidth: '100%' },
  hamburgerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.xs, alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
  expandRow: { flexDirection: 'row', gap: SPACE.xs, alignItems: 'center', alignSelf: 'flex-start' },
  hamburgerOption: { paddingHorizontal: SPACE.md },
  hamburgerCategoryIcon: {
    width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: RADIUS.pill, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border, ...SHADOW.card,
  },
  hamburgerItem: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, minHeight: 44, alignSelf: 'flex-start',
    paddingHorizontal: SPACE.lg, borderRadius: RADIUS.pill, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border, ...SHADOW.card,
  },
  lyricsBtn: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, minHeight: 36,
    paddingHorizontal: SPACE.md, borderRadius: RADIUS.pill, backgroundColor: THEME.card,
    borderWidth: 1, borderColor: THEME.border, ...SHADOW.card,
  },
  horizontalControlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
  },
  controlWrap: {
    position: 'relative',
  },
  leftControlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    minHeight: 48,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW.card,
  },
  leftControlBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  leftControlText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
    flexShrink: 1,
    minWidth: 0,
  },
  leftControlTextActive: {
    color: THEME.onPrimary,
  },
  popupMenu: {
    marginTop: SPACE.sm,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.md,
    padding: SPACE.xs,
    borderWidth: 1,
    borderColor: THEME.border,
    minWidth: 132,
    ...SHADOW.floating,
  },
  popupItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 50,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.sm,
  },
  popupItemActive: {
    backgroundColor: THEME.primarySoft,
  },
  popupItemText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
    flex: 1,
  },
  popupItemTextActive: {
    color: THEME.primary,
    fontWeight: '600',
  },
  popupItemDisabled: {
    opacity: 0.45,
  },
  popupItemDisabledReason: {
    fontSize: 11,
    lineHeight: 15,
    color: THEME.inkMuted,
    fontFamily: FONT.sans,
  },
  lyricsOverlay: {
    position: 'absolute',
    left: SPACE.md,
    right: SPACE.md,
    bottom: SPACE.md,
    zIndex: 950,
    backgroundColor: THEME.scrim,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  lyricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  lyricsTitle: {
    ...TYPE.title,
    // 해설 본문(21px)보다 조금 크게. 폰트 종류(serif)는 그대로 둔다.
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '700',
    fontFamily: FONT.serif,
    flex: 1,
    color: THEME.onPrimary,
  },
  lyricsCloseBtn: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lyricsScroll: {
    flex: 1,
  },
  lyricsBody: {
    ...TYPE.body,
    // 해설 본문은 기본 본문(14/22)의 1.5배 크기로 보여준다.
    fontSize: TYPE.body.fontSize * 1.5,
    lineHeight: TYPE.body.lineHeight * 1.5,
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  sheet: {
    backgroundColor: THEME.card,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    ...SHADOW.floating,
  },
  sheetHeader: {
    paddingHorizontal: SPACE.md,
    paddingTop: SPACE.xs,
    paddingBottom: 6,
  },
  handleTouch: {
    minHeight: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.border,
  },
  // 통합 바 행: 이전 | 제목 | 다음
  sheetBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 48,
  },
  sheetNavBtn: {
    // 이전/다음 스팟명까지 보여주되 중앙 제목을 밀어내지 않게 폭 제한.
    // 좁은 화면에서는 2줄로 접어 약 4자만 보이던 잘림을 완화한다.
    flexBasis: '27%',
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: 118,
    minWidth: 60,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primarySoft,
  },
  sheetNavBtnNext: { justifyContent: 'flex-end' },
  sheetNavBtnDim: { opacity: 0.45 },
  sheetNavSpotName: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 14,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    flexShrink: 1,
    minWidth: 0,
  },
  sheetNavSpotNamePrev: { textAlign: 'left' },
  sheetNavSpotNameNext: { textAlign: 'right' },
  // 제목 그룹을 이전/다음 사이 정중앙에 둔다(이전/다음 폭이 같아 화면 중앙과 일치)
  sheetCenterGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitleWrap: {
    flexShrink: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: SPACE.md,
  },
  sheetCourseTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
    textAlign: 'center',
    maxWidth: '100%',
  },
  sheetMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.xs,
    maxWidth: '100%',
  },
  sheetSpotBadge: {
    backgroundColor: THEME.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 7,
    paddingVertical: 1,
    flexShrink: 0,
  },
  sheetSpotBadgeText: {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  sheetCourseMeta: {
    ...TYPE.caption,
    lineHeight: 15,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
    flexShrink: 1,
  },
  sheetScroll: {
    flex: 1,
  },
  sheetContent: {
    paddingHorizontal: SPACE.lg,
    paddingBottom: SPACE.xl,
    gap: SPACE.md,
  },
  sheetSubtitle: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  // 시트 안 섹션은 종이 톤 하나로 통일
  detailTabBar: {
    flexDirection: 'row',
    gap: SPACE.xs,
    padding: 4,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  detailTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACE.sm,
    borderRadius: RADIUS.sm,
  },
  detailTabActive: {
    backgroundColor: THEME.primary,
  },
  detailTabText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  detailTabTextActive: {
    color: THEME.onPrimary,
  },
  paperSection: {
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: SPACE.sm,
  },
  fieldSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  fieldSectionTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
    flex: 1,
  },
  cueText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  fieldNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    paddingLeft: 2,
  },
  fieldNoteText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.ink,
  },
  emptyFieldNote: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  wallInput: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    minHeight: 64,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.card,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    color: THEME.ink,
    textAlignVertical: 'top',
  },
  wallSaveBtn: {
    alignSelf: 'flex-end',
  },
});
