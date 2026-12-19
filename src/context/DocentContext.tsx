import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Image, Platform, Vibration } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Location from 'expo-location';
import * as Speech from 'expo-speech';
import { BUILTIN_COURSES, getAvailablePersonas, getPersonaScript, getPersonaWalk, normalizeBundle } from '@/data/courses';
import {
  downloadCourseNarration,
  GeminiTtsError,
  generateGeminiSpeech,
  getCourseCachedStats,
  getOrCreateGeminiSpeechUri,
  getSpeechCacheKey,
  isGeminiSpeechCached,
} from '@/services/narrationTts';
import { getSupabase, isSupabaseConfigured } from '@/services/supabaseClient';
import {
  CoursePlanStatus,
  deleteRemoteCourse,
  deleteUserCoursePlan,
  fetchCourseDetail,
  fetchRemoteCourses,
  fetchUserCourseOrders,
  fetchUserCoursePlans,
  fetchUserJournals,
  fetchUserProfile,
  mergeCourseDetail,
  saveRemoteCourse,
  updateSpotAudioUrls,
  uploadNarrationAudioToStorage,
  upsertUserCourseOrder,
  upsertUserCoursePlan,
  upsertUserJournal,
  UserProfile,
} from '@/services/supabaseSync';
import {
  Coordinates,
  DocentPersona,
  HeritageCourseBundle,
  AudioUrlKey,
  HeritagePoint,
} from '@/types/heritage';
import { getDistanceMeters } from '@/utils/geo';
import { optimizedImageUrl } from '@/utils/imageProxy';
import { translate, useLanguage, type Language } from '@/i18n';
import {
  getDisplayScript,
  getDisplayWalk,
  localizeBundle,
  localizePoint,
} from '@/i18n/content';

function splitIntoSpeechChunks(text: string, maxLen = 180): string[] {
  const sentences = text
    .split(/(?<=[.!?。\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';

  for (const s of sentences) {
    if ((buffer + ' ' + s).trim().length <= maxLen) {
      buffer = (buffer ? buffer + ' ' : '') + s;
    } else {
      if (buffer) chunks.push(buffer);
      buffer = s;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks.length > 0 ? chunks : [text];
}

export type LocationMode = 'sim' | 'gps';
export type GpsStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'error';

/** 방금 찍힌 스탬프. 투어 플레이 상단 알림 배너가 이 값을 보고 뜬다. */
export interface StampEvent {
  heritageId: string;
  name: string;
  order: number;
  stampedAt: string;
  source: 'gps' | 'manual';
}

const STORAGE_KEY = 'docent_app_state_v1';
const REMOTE_COURSES_CACHE_KEY = 'docent_remote_courses_v1';

interface PersistedState {
  activeCourseId: string;
  customCourses: HeritageCourseBundle[];
  stamps: Record<string, string>;
  checkedItems: Record<string, boolean>;
  notes: Record<string, string>;
  coursePlans: Record<string, CoursePlanStatus>;
  courseOrderByUser: Record<string, string[]>;
  persona: DocentPersona;
  speechRate: number;
  followModeEnabled: boolean;
  geminiApiKey: string;
}

// 따라가기 접근 판정 반경은 설정에서 고르지 않고 내부 기본값을 쓴다.
// 스팟별 인정 반경이 더 크면 그 값을 따른다.
export const FOLLOW_APPROACH_RADIUS_METERS = 45;

const ENV_GEMINI_KEY = (process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? '').trim();

const DEFAULT_PERSISTED: PersistedState = {
  activeCourseId: '',
  customCourses: [],
  stamps: {},
  checkedItems: {},
  notes: {},
  coursePlans: {},
  courseOrderByUser: {},
  persona: 'story',
  speechRate: 1.0,
  followModeEnabled: false,
  geminiApiKey: ENV_GEMINI_KEY,
};

interface DocentContextValue {
  allCourses: HeritageCourseBundle[];
  activeBundle: HeritageCourseBundle;
  selectCourse: (courseId: string) => void;
  /** 대본 등 상세 필드를 코스 진입 시 불러와 번들에 합친다. */
  ensureCourseDetail: (
    courseId: string
  ) => Promise<HeritageCourseBundle | null>;
  addCustomCourse: (bundle: HeritageCourseBundle) => void;
  deleteCustomCourse: (courseId: string) => void;

  locationMode: LocationMode;
  setLocationMode: (mode: LocationMode) => void;
  /** 진행 방식을 바꾸지 않고 현재 위치만 한 번 조회한다(권한 없으면 null). */
  refreshCurrentCoords: () => Promise<Coordinates | null>;
  gpsStatus: GpsStatus;
  gpsError: string | null;
  gpsHeading: number | null;
  simStopIndex: number; // -1 = trailhead, 0..N-1 = heritage stop
  setSimStopIndex: (index: number) => void;
  setCustomSimCoords: (coords: Coordinates) => void;
  hasCustomSimCoords: boolean;
  moveToNextSimStop: () => void;
  currentCoords: Coordinates;
  distancesById: Record<string, number>;
  nearestHeritage: HeritagePoint;
  nearestDistance: number;
  activeZoneHeritage: HeritagePoint | null;

  persona: DocentPersona;
  setPersona: (p: DocentPersona) => void;
  speechRate: number;
  setSpeechRate: (rate: number) => void;
  /** 지도 컴포넌트 호환용 내부 기본 반경(사용자 설정 아님). */
  notifyRadiusMeters: number;
  followModeEnabled: boolean;
  setFollowModeEnabled: (enabled: boolean) => void;
  geminiApiKey: string;
  setGeminiApiKey: (key: string) => void;

  stamps: Record<string, string>;
  claimStamp: (heritage: HeritagePoint | string, source?: 'gps' | 'manual') => boolean;
  lastStampEvent: StampEvent | null;
  clearLastStampEvent: () => void;
  checkedItems: Record<string, boolean>;
  toggleChecklistItem: (heritageId: string, itemId: string) => void;
  notes: Record<string, string>;
  saveNote: (heritageId: string, text: string) => void;

  speakingId: string | null;
  audioLoadingId: string | null;
  narrationSource: 'ai' | 'device' | null;
  speechError: string | null;
  courseAudioStats: { cachedCount: number; cloudCount: number; totalCount: number };
  audioDownload: {
    downloading: boolean;
    completed: number;
    succeeded: number;
    failed: number;
    total: number;
    quotaExhausted: boolean;
    error: string | null;
  };
  downloadActiveCourseAudio: () => Promise<void>;
  uploadActiveCourseAudioToCloud: () => Promise<void>;
  cancelCourseAudioDownload: () => void;
  speakHeritage: (
    heritage: HeritagePoint,
    personaOverride?: DocentPersona,
    options?: { autoPlay?: boolean }
  ) => void;
  speakWalkingInterlude: (heritage: HeritagePoint) => void;
  stopSpeech: () => void;
  resetAllProgress: () => Promise<void>;

  supabaseEnabled: boolean;
  remoteCoursesError: string | null;
  userProfile: UserProfile | null;
  cloudSyncing: boolean;
  cloudMessage: string | null;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  syncCloudNow: () => Promise<void>;

  coursePlans: Record<string, CoursePlanStatus>;
  saveCourseOrder: (courseId: string, orderedStopIds: string[]) => Promise<{ ok: boolean; error?: string }>;
  toggleCoursePlanned: (courseId: string) => void;
  toggleCourseCompleted: (courseId: string) => void;
}

const DocentContext = createContext<DocentContextValue | null>(null);

const EMPTY_SCRIPT = {
  durationLabel: '',
  title: '코스를 불러오는 중입니다',
  body: 'Supabase에서 답사 코스 목록을 불러오고 있습니다.',
};

const EMPTY_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'loading',
    title: '답사 코스 불러오는 중...',
    subtitle: '잠시만 기다려 주세요.',
    region: '',
    regionCategory: '기타',
    theme: '역사·유적',
    difficulty: '가벼운 산책',
    coverImageUrl: '',
    totalWalkMinutes: 0,
    referenceBook: '',
    trailheadName: '출발지',
    trailheadCoords: { latitude: 35.1886, longitude: 129.2226 },
  },
  intro: {
    id: 'loading-intro',
    order: 0,
    name: '코스 준비 중',
    hanja: '',
    designation: '',
    era: '',
    coords: { latitude: 35.1886, longitude: 129.2226 },
    triggerRadiusMeters: 40,
    walkMinutesFromPrev: 0,
    summary: '등록된 코스를 불러오고 있습니다.',
    approachCue: '',
    imageUrl: '',
    imageCaption: '',
    aliases: [],
    scripts: {
      story: EMPTY_SCRIPT,
      kids: EMPTY_SCRIPT,
      architecture: EMPTY_SCRIPT,
      travelogue: EMPTY_SCRIPT,
    },
    checklist: [],
    faqs: [],
  },
  stops: [],
};

// 로딩/폴백 번들의 표시 문구는 소비 시점의 언어로 번역한다.
// 분류 기본값(기타/역사·유적/가벼운 산책)도 표시용이라 함께 번역한다.
function localizeEmptyBundle(language: Language): HeritageCourseBundle {
  const t = (source: string) => translate(language, source);
  const script = {
    ...EMPTY_SCRIPT,
    title: t('코스를 불러오는 중입니다'),
    body: t('Supabase에서 답사 코스 목록을 불러오고 있습니다.'),
  };
  return {
    ...EMPTY_BUNDLE,
    course: {
      ...EMPTY_BUNDLE.course,
      title: t('답사 코스 불러오는 중...'),
      subtitle: t('잠시만 기다려 주세요.'),
      // 분류 필드는 유니온 타입이라 번역 문자열을 그대로 캐스팅해 넣는다(표시 전용 폴백).
      regionCategory: t('기타') as HeritageCourseBundle['course']['regionCategory'],
      theme: t('역사·유적') as HeritageCourseBundle['course']['theme'],
      difficulty: t('가벼운 산책') as HeritageCourseBundle['course']['difficulty'],
      trailheadName: t('출발지'),
    },
    intro: {
      ...EMPTY_BUNDLE.intro,
      name: t('코스 준비 중'),
      summary: t('등록된 코스를 불러오고 있습니다.'),
      scripts: {
        story: script,
        kids: script,
        architecture: script,
        travelogue: script,
      },
    },
  };
}

export function DocentProvider({ children }: { children: React.ReactNode }) {
  const { language } = useLanguage();
  // 상태 메시지는 만드는 시점의 언어로 번역한다. ref로 참조해 언어 변경이
  // GPS 감시·초기 코스 조회 같은 effect를 다시 실행시키지 않게 한다.
  const languageRef = useRef(language);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);
  const tr = useCallback(
    (source: string, params?: Record<string, string | number>) =>
      translate(languageRef.current, source, params),
    []
  );
  const emptyBundle = useMemo(
    () => localizeEmptyBundle(language),
    [language]
  );
  const [persisted, setPersisted] = useState<PersistedState>(DEFAULT_PERSISTED);
  const [hydrated, setHydrated] = useState(false);

  const supabaseEnabled = isSupabaseConfigured();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [remoteCourses, setRemoteCourses] = useState<HeritageCourseBundle[]>([]);
  const remoteCoursesRef = useRef<HeritageCourseBundle[]>([]);
  useEffect(() => {
    remoteCoursesRef.current = remoteCourses;
  }, [remoteCourses]);
  const detailLoadedRef = useRef<Set<string>>(new Set());
  const detailPromiseRef = useRef<
    Map<string, Promise<HeritageCourseBundle | null>>
  >(new Map());

  // 목록 조회는 가볍게(대본 제외) 받고, 코스에 들어갈 때만 상세를 받는다.
  const ensureCourseDetail = useCallback(
    (courseId: string): Promise<HeritageCourseBundle | null> => {
      const current = remoteCoursesRef.current.find(
        (c) => c.course.id === courseId
      );
      if (current && detailLoadedRef.current.has(courseId)) {
        return Promise.resolve(current);
      }
      const pending = detailPromiseRef.current.get(courseId);
      if (pending) return pending;
      const promise = (async () => {
        try {
          const detail = await fetchCourseDetail(courseId);
          if (!detail) return null;
          detailLoadedRef.current.add(courseId);
          const base = remoteCoursesRef.current.find(
            (c) => c.course.id === courseId
          );
          const merged = base ? mergeCourseDetail(base, detail) : null;
          setRemoteCourses((prev) =>
            prev.map((c) =>
              c.course.id === courseId ? mergeCourseDetail(c, detail) : c
            )
          );
          return merged;
        } catch {
          return null;
        } finally {
          detailPromiseRef.current.delete(courseId);
        }
      })();
      detailPromiseRef.current.set(courseId, promise);
      return promise;
    },
    []
  );
  const [remoteCoursesError, setRemoteCoursesError] = useState<string | null>(
    () =>
      supabaseEnabled
        ? null
        : translate(
            language,
            'Supabase가 연결되지 않았습니다. Vercel 빌드 환경변수를 확인해 주세요.'
          )
  );
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudMessage, setCloudMessage] = useState<string | null>(null);

  // Start in GPS mode so the map behaves like a navigation app. If permission is denied, the watcher falls back to simulation coordinates.
  const [locationMode, setLocationModeState] = useState<LocationMode>('sim');
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<Coordinates | null>(null);
  const [gpsHeading, setGpsHeading] = useState<number | null>(null);

  const [simStopIndex, setSimStopIndexState] = useState<number>(-1);
  const [customSimCoords, setCustomSimCoordsState] = useState<Coordinates | null>(null);

  const [speakingId, setSpeakingIdState] = useState<string | null>(null);
  const [audioLoadingId, setAudioLoadingIdState] = useState<string | null>(null);
  // 재생 토글 판정은 상태 클로저가 아니라 ref로 한다. 스와이프로 멈춘
  // 직후 새 스팟 재생을 호출하면 옛 speakingId가 남아 같은 스팟으로
  // 되돌아온 경우 토글(정지)로 오인해 해설이 안 나올 수 있다.
  const speakingIdRef = useRef<string | null>(null);
  const audioLoadingIdRef = useRef<string | null>(null);
  const setSpeakingId = useCallback(
    (next: React.SetStateAction<string | null>) => {
      const value =
        typeof next === 'function'
          ? (next as (cur: string | null) => string | null)(speakingIdRef.current)
          : next;
      speakingIdRef.current = value;
      setSpeakingIdState(value);
    },
    []
  );
  const setAudioLoadingId = useCallback(
    (next: React.SetStateAction<string | null>) => {
      const value =
        typeof next === 'function'
          ? (next as (cur: string | null) => string | null)(audioLoadingIdRef.current)
          : next;
      audioLoadingIdRef.current = value;
      setAudioLoadingIdState(value);
    },
    []
  );
  const [narrationSource, setNarrationSource] = useState<'ai' | 'device' | null>(null);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [lastStampEvent, setLastStampEvent] = useState<StampEvent | null>(null);
  const [cacheVersion, setCacheVersion] = useState(0);
  const [audioDownload, setAudioDownload] = useState<{
    downloading: boolean;
    completed: number;
    succeeded: number;
    failed: number;
    total: number;
    quotaExhausted: boolean;
    error: string | null;
  }>({
    downloading: false,
    completed: 0,
    succeeded: 0,
    failed: 0,
    total: 0,
    quotaExhausted: false,
    error: null,
  });
  const cancelDownloadRef = useRef<boolean>(false);
  const ttsCooldownUntilRef = useRef<number>(0);
  const speechSessionRef = useRef<number>(0);
  const voiceIdByLanguageRef = useRef<Partial<Record<Language, string>>>({});
  const audioModeReadyRef = useRef<boolean>(false);
  const playerRef = useRef<AudioPlayer | null>(null);
  const playerSubRef = useRef<{ remove: () => void } | null>(null);
  const watchSubRef = useRef<Location.LocationSubscription | null>(null);
  const autoPlayedZoneIdRef = useRef<string | null>(null);
  // 접근 자동재생은 사용자가 이 코스에서 재생을 한 번 누른 뒤에만 허용한다.
  // 코스 진입·GPS 전환 직후 이미 반경 안에 있던 스팟은 초기 존으로
  // 표시해, 1번 스팟 해설이 저절로 시작되지 않게 한다.
  const manualNarrationCourseIdRef = useRef<string | null>(null);
  const approachAutoPlayCourseIdRef = useRef<string | null>(null);

  // Configure iOS/Android audio mode so TTS can play even when silent switch is on
  useEffect(() => {
    if (Platform.OS === 'web') return;
    setAudioModeAsync({ playsInSilentMode: true })
      .then(() => {
        audioModeReadyRef.current = true;
      })
      .catch(() => {
        audioModeReadyRef.current = false;
      });
  }, []);

  // Hydrate persisted state
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!mounted || !raw) return;
        try {
          const parsed = JSON.parse(raw) as Partial<PersistedState> & {
            // 구버전 '자동안내' 설정. 따라가기로 이어받는다.
            autoPlayOnApproach?: boolean;
            notifyRadiusMeters?: number;
          };
          const { autoPlayOnApproach: legacyAutoPlay, notifyRadiusMeters: _legacyRadius, ...rest } = parsed;
          setPersisted((prev) => ({
            ...prev,
            ...rest,
            followModeEnabled: parsed.followModeEnabled ?? legacyAutoPlay ?? prev.followModeEnabled,
            activeCourseId: parsed.activeCourseId ?? prev.activeCourseId,
            customCourses: Array.isArray(parsed.customCourses)
              ? parsed.customCourses
              : prev.customCourses,
            geminiApiKey: (parsed.geminiApiKey ?? '').trim() || ENV_GEMINI_KEY,
            stamps: parsed.stamps ?? prev.stamps,
            checkedItems: parsed.checkedItems ?? prev.checkedItems,
            courseOrderByUser: parsed.courseOrderByUser ?? prev.courseOrderByUser,
            notes: parsed.notes ?? prev.notes,
          }));
        } catch {
          // Ignore corrupted state
        }
      })
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Sync remote courses and auth session from Supabase
  const syncUserSessionData = useCallback(async (userId: string, emailFallback?: string) => {
    const [profile, journals, plans, courseOrders] = await Promise.all([
      fetchUserProfile(userId),
      fetchUserJournals(userId),
      fetchUserCoursePlans(userId),
      fetchUserCourseOrders(userId),
    ]);

    setUserProfile(
      profile ?? {
        id: userId,
        email: emailFallback ?? '',
        displayName: (emailFallback ?? '').split('@')[0] || tr('회원'),
        role: 'user',
      }
    );

    setPersisted((prev) => ({
      ...prev,
      stamps: { ...prev.stamps, ...journals.stamps },
      notes: { ...prev.notes, ...journals.notes },
      checkedItems: { ...prev.checkedItems, ...journals.checkedItems },
      coursePlans: { ...prev.coursePlans, ...plans },
      courseOrderByUser: {
        ...prev.courseOrderByUser,
        ...Object.fromEntries(
          Object.entries(courseOrders).map(([courseId, ids]) => [
            `${userId}:${courseId}`,
            ids,
          ])
        ),
      },
    }));
  }, [tr]);

  const syncCloudNow = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    setCloudSyncing(true);
    setCloudMessage(null);
    try {
      const courses = await fetchRemoteCourses();
      detailLoadedRef.current.clear();
      setRemoteCourses(courses);
      setRemoteCoursesError(
        courses.length > 0
          ? null
          : tr('공개된 답사 코스가 없습니다. courses.is_published 값을 확인해 주세요.')
      );

      const { data } = await supabase.auth.getUser();
      if (data.user) {
        await syncUserSessionData(data.user.id, data.user.email);
      }
      setCloudMessage(tr('클라우드 동기화를 완료했습니다.'));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : tr('Supabase 코스 조회에 실패했습니다.');
      setRemoteCoursesError(message);
      setCloudMessage(message);
    } finally {
      setCloudSyncing(false);
    }
  }, [syncUserSessionData, tr]);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;

    // 지난번 코스 캐시를 먼저 보여줘 홈 히어로가 폴백 이미지에서
    // 실제 코스로 바뀌는 깜빡임을 없앤다. 최신 데이터가 오면 교체된다.
    AsyncStorage.getItem(REMOTE_COURSES_CACHE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const cached = JSON.parse(raw) as HeritageCourseBundle[];
          if (Array.isArray(cached) && cached.length > 0) {
            setRemoteCourses((prev) => (prev.length > 0 ? prev : cached));
          }
        } catch {
          // 캐시 손상은 무시하고 네트워크 결과만 기다린다
        }
      })
      .catch(() => undefined);

    fetchRemoteCourses()
      .then((courses) => {
        detailLoadedRef.current.clear();
        setRemoteCourses(courses);
        if (courses.length > 0) {
          AsyncStorage.setItem(
            REMOTE_COURSES_CACHE_KEY,
            JSON.stringify(courses)
          ).catch(() => undefined);
        }
        setRemoteCoursesError(
          courses.length > 0
            ? null
            : tr('공개된 답사 코스가 없습니다. courses.is_published 값을 확인해 주세요.')
        );
      })
      .catch((error) => {
        const message =
          error instanceof Error
            ? error.message
            : tr('Supabase 코스 조회에 실패했습니다.');
        setRemoteCoursesError(message);
        setCloudMessage(message);
      });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void syncUserSessionData(data.session.user.id, data.session.user.email);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void syncUserSessionData(session.user.id, session.user.email);
      } else {
        setUserProfile(null);
      }
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, [syncUserSessionData, tr]);

  // Save persisted state on change
  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)).catch(() => {
      // Non-fatal storage error
    });
  }, [persisted, hydrated]);

  // Manage real GPS watcher when locationMode === 'gps'
  useEffect(() => {
    if (locationMode !== 'gps') {
      if (watchSubRef.current) {
        watchSubRef.current.remove();
        watchSubRef.current = null;
      }
      return;
    }

    let cancelled = false;
    let webWatchId: number | null = null;

    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      webWatchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (cancelled) return;
          setGpsCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          if (
            typeof pos.coords.heading === 'number' &&
            !Number.isNaN(pos.coords.heading) &&
            pos.coords.heading >= 0
          ) {
            setGpsHeading(pos.coords.heading);
          }
          setGpsStatus('active');
        },
        (err) => {
          if (cancelled) return;
          if (err.code === 1) {
            setGpsStatus('denied');
            setGpsError(tr('위치 권한이 거부되어 가상 답사 시뮬레이션 좌표를 표시합니다.'));
          } else {
            setGpsStatus('error');
            setGpsError(tr('GPS 신호를 수신하지 못했습니다.'));
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 10000,
        }
      );

      return () => {
        cancelled = true;
        if (webWatchId !== null) {
          navigator.geolocation.clearWatch(webWatchId);
        }
      };
    }

    async function startWatching() {
      setGpsStatus('requesting');
      setGpsError(null);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (cancelled) return;
        if (status !== 'granted') {
          setGpsStatus('denied');
          setGpsError(tr('위치 권한이 거부되어 가상 답사 시뮬레이션 좌표를 표시합니다.'));
          return;
        }

        const initial = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!cancelled) {
          setGpsCoords({
            latitude: initial.coords.latitude,
            longitude: initial.coords.longitude,
          });
          setGpsStatus('active');
        }

        const sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 1500,
            distanceInterval: 1,
          },
          (loc) => {
            if (cancelled) return;
            setGpsCoords({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
            if (
              typeof loc.coords.heading === 'number' &&
              !Number.isNaN(loc.coords.heading) &&
              loc.coords.heading >= 0
            ) {
              setGpsHeading(loc.coords.heading);
            }
            setGpsStatus('active');
          }
        );

        if (cancelled) {
          sub.remove();
        } else {
          watchSubRef.current = sub;
        }
      } catch {
        if (!cancelled) {
          setGpsStatus('error');
          setGpsError(tr('현재 기기에서 GPS 신호를 가져올 수 없습니다. 시뮬레이션 모드를 이용해 주세요.'));
        }
      }
    }

    startWatching();

    return () => {
      cancelled = true;
      if (watchSubRef.current) {
        watchSubRef.current.remove();
        watchSubRef.current = null;
      }
    };
  }, [locationMode, tr]);

  const cleanupAudioPlayer = useCallback(() => {
    if (playerSubRef.current) {
      playerSubRef.current.remove();
      playerSubRef.current = null;
    }
    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.remove();
      } catch {
        // Ignore cleanup errors
      }
      playerRef.current = null;
    }
  }, []);

  // Stop speech and audio player on unmount
  useEffect(() => {
    return () => {
      Speech.stop();
      cleanupAudioPlayer();
    };
  }, [cleanupAudioPlayer]);

  const courseOrderUserKey = userProfile?.id ?? 'local';

  const allCourses = useMemo(() => {
    const byId = new Map<string, HeritageCourseBundle>();
    for (const c of BUILTIN_COURSES) byId.set(c.course.id, c);
    for (const c of persisted.customCourses) byId.set(c.course.id, c);
    for (const c of remoteCourses) byId.set(c.course.id, c);

    return Array.from(byId.values()).map((rawBundle) => {
      // intro_json 등 불완전한 DB/캐시 데이터가 렌더 예외를 내지 않게 정규화
      const bundle = normalizeBundle(rawBundle);
      const savedIds = persisted.courseOrderByUser[`${courseOrderUserKey}:${bundle.course.id}`];
      if (!savedIds?.length) return bundle;
      const byStopId = new Map(bundle.stops.map((stop) => [stop.id, stop]));
      const ordered = savedIds.flatMap((id) => {
        const stop = byStopId.get(id);
        if (!stop) return [];
        byStopId.delete(id);
        return [stop];
      });
      return { ...bundle, stops: [...ordered, ...Array.from(byStopId.values())].map((stop, index) => ({ ...stop, order: index + 1 })) };
    });
  }, [courseOrderUserKey, persisted.courseOrderByUser, persisted.customCourses, remoteCourses]);

  const allCoursesRef = useRef<HeritageCourseBundle[]>([]);
  useEffect(() => {
    allCoursesRef.current = allCourses;
  }, [allCourses]);

  const activeBundle = useMemo(() => {
    const selected =
      allCourses.find((b) => b.course.id === persisted.activeCourseId) ??
      allCourses[0];

    if (selected) return selected;
    if (!remoteCoursesError) return emptyBundle;

    return {
      ...emptyBundle,
      course: {
        ...emptyBundle.course,
        title: translate(language, '답사 코스를 불러오지 못했습니다'),
        subtitle: remoteCoursesError,
      },
      intro: {
        ...emptyBundle.intro,
        name: translate(language, 'Supabase 연결 확인 필요'),
        summary: remoteCoursesError,
      },
    };
  }, [allCourses, persisted.activeCourseId, remoteCoursesError, emptyBundle, language]);

  const activeStops = activeBundle.stops;
  const activeCourse = activeBundle.course;

  // 선택한 해설 종류가 이 코스 DB에 없으면 사용 가능한 첫 종류로 대체해 보여준다.
  // 저장된 선택 자체는 유지돼, 해당 해설이 있는 코스로 돌아가면 원래 선택이 살아난다.
  const availablePersonas = getAvailablePersonas(activeBundle);
  const persona: DocentPersona =
    activeBundle.stops.length === 0 ||
    availablePersonas.length === 0 ||
    availablePersonas.includes(persisted.persona)
      ? persisted.persona
      : availablePersonas[0];

  const setSimStopIndex = useCallback(
    (index: number) => {
      const clamped = Math.max(-1, Math.min(activeStops.length - 1, index));
      setCustomSimCoordsState(null);
      setSimStopIndexState(clamped);
      setLocationModeState('sim');
    },
    [activeStops.length]
  );

  const setCustomSimCoords = useCallback((coords: Coordinates) => {
    setCustomSimCoordsState(coords);
    setLocationModeState('sim');
  }, []);

  const moveToNextSimStop = useCallback(() => {
    setCustomSimCoordsState(null);
    setSimStopIndexState((prev) =>
      prev >= activeStops.length - 1 ? -1 : prev + 1
    );
    setLocationModeState('sim');
  }, [activeStops.length]);

  const setLocationMode = useCallback((mode: LocationMode) => {
    setLocationModeState(mode);
  }, []);

  // 답사설정에서 GPS 선택 가능 여부(시작점 500m 이내)를 판단할 때 쓴다.
  // 가상 모드에서도 현재 위치를 확인할 수 있게 모드 전환 없이 한 번만 조회한다.
  const refreshCurrentCoords = useCallback(async (): Promise<Coordinates | null> => {
    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('error');
        setGpsError(tr('GPS 신호를 수신하지 못했습니다.'));
        return null;
      }
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const coords = {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            };
            setGpsCoords(coords);
            setGpsStatus('active');
            setGpsError(null);
            resolve(coords);
          },
          (err) => {
            if (err.code === 1) {
              setGpsStatus('denied');
              setGpsError(tr('위치 권한이 거부되어 가상 답사 시뮬레이션 좌표를 표시합니다.'));
            } else {
              setGpsStatus('error');
              setGpsError(tr('GPS 신호를 수신하지 못했습니다.'));
            }
            resolve(null);
          },
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
        );
      });
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsStatus('denied');
        setGpsError(tr('위치 권한이 거부되어 가상 답사 시뮬레이션 좌표를 표시합니다.'));
        return null;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setGpsCoords(coords);
      setGpsStatus('active');
      setGpsError(null);
      return coords;
    } catch {
      setGpsStatus('error');
      setGpsError(tr('현재 기기에서 GPS 신호를 가져올 수 없습니다. 시뮬레이션 모드를 이용해 주세요.'));
      return null;
    }
  }, [tr]);

  const simCoords: Coordinates = useMemo(() => {
    if (customSimCoords) return customSimCoords;
    if (simStopIndex < 0) return activeCourse.trailheadCoords;
    return activeStops[simStopIndex]?.coords ?? activeCourse.trailheadCoords;
  }, [activeCourse.trailheadCoords, activeStops, customSimCoords, simStopIndex]);

  const currentCoords: Coordinates = useMemo(() => {
    if (locationMode === 'gps' && gpsCoords) {
      return gpsCoords;
    }
    return simCoords;
  }, [locationMode, gpsCoords, simCoords]);

  const { distancesById, nearestHeritage, nearestDistance, activeZoneHeritage } =
    useMemo(() => {
      const distances: Record<string, number> = {};
      let best = activeStops[0] ?? activeBundle.intro;
      let bestDist = Infinity;

      for (const item of activeStops) {
        const d = getDistanceMeters(currentCoords, item.coords);
        distances[item.id] = d;
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }

      const threshold = Math.max(best.triggerRadiusMeters, FOLLOW_APPROACH_RADIUS_METERS);
      const inZone = bestDist <= threshold ? best : null;

      return {
        distancesById: distances,
        nearestHeritage: best,
        nearestDistance: bestDist,
        activeZoneHeritage: inZone,
      };
    }, [activeBundle.intro, activeStops, currentCoords]);

  const setPersona = useCallback((persona: DocentPersona) => {
    setPersisted((prev) => ({ ...prev, persona }));
  }, []);


  const setSpeechRate = useCallback((speechRate: number) => {
    setPersisted((prev) => ({ ...prev, speechRate }));
    if (playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(speechRate);
      } catch {
        // Ignore rate error if player is not ready
      }
    }
  }, []);

  const setFollowModeEnabled = useCallback((followModeEnabled: boolean) => {
    // 따라가기를 켠 순간 이미 반경 안에 있던 스팟까지 바로 재생하지 않는다.
    approachAutoPlayCourseIdRef.current = null;
    setPersisted((prev) => ({ ...prev, followModeEnabled }));
  }, []);

  const setGeminiApiKey = useCallback((geminiApiKey: string) => {
    ttsCooldownUntilRef.current = 0;
    setPersisted((prev) => ({ ...prev, geminiApiKey }));
  }, []);

  const syncHeritageJournal = useCallback(
    (
      heritageId: string,
      nextStamps: Record<string, string>,
      nextNotes: Record<string, string>,
      nextChecked: Record<string, boolean>
    ) => {
      if (!userProfile) return;
      const prefix = `${heritageId}:`;
      const checkedForHeritage: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(nextChecked)) {
        if (k.startsWith(prefix) && v) {
          checkedForHeritage[k.slice(prefix.length)] = true;
        }
      }
      void upsertUserJournal({
        userId: userProfile.id,
        heritageId,
        stampedAt: nextStamps[heritageId] ?? null,
        note: nextNotes[heritageId] ?? '',
        checkedForHeritage,
      });
    },
    [userProfile]
  );

  const clearLastStampEvent = useCallback(() => {
    setLastStampEvent(null);
  }, []);

  const claimStamp = useCallback(
    (heritage: HeritagePoint | string, source: 'gps' | 'manual' = 'manual') => {
      const heritageId = typeof heritage === 'string' ? heritage : heritage.id;
      if (persisted.stamps[heritageId]) return false;
      const stampedAt = new Date().toISOString();
      const nextStamps = { ...persisted.stamps, [heritageId]: stampedAt };
      setPersisted((prev) =>
        prev.stamps[heritageId] ? prev : { ...prev, stamps: nextStamps }
      );
      syncHeritageJournal(
        heritageId,
        nextStamps,
        persisted.notes,
        persisted.checkedItems
      );
      if (typeof heritage !== 'string') {
        setLastStampEvent({
          heritageId,
          name: localizePoint(heritage, languageRef.current).name,
          order: heritage.order,
          stampedAt,
          source,
        });
      }
      // 주머니 속 폰에서도 알아차리도록 짧게 진동한다(지원 기기만).
      try {
        if (Platform.OS === 'web') {
          const nav = typeof navigator !== 'undefined' ? navigator : undefined;
          nav?.vibrate?.([60, 40, 60]);
        } else {
          Vibration.vibrate([0, 60, 40, 60]);
        }
      } catch {
        // 진동 미지원 기기는 배너 표시만으로 충분하다.
      }
      return true;
    },
    [persisted.stamps, persisted.notes, persisted.checkedItems, syncHeritageJournal]
  );

  // 스탬프 알림 배너는 잠시만 띄운다.
  useEffect(() => {
    if (!lastStampEvent) return;
    const timer = setTimeout(() => {
      setLastStampEvent((prev) =>
        prev?.stampedAt === lastStampEvent.stampedAt ? null : prev
      );
    }, 4500);
    return () => clearTimeout(timer);
  }, [lastStampEvent]);

  // GPS 자동 스탬프: 실제 GPS 좌표가 스팟 인정 반경(기본 40m) 안에 들어오면
  // 찍는다. 가상 모드 좌표와 GPS 미수신 시의 가상 폴백 좌표로는 찍히지 않는다.
  // 대상은 현재 코스와 저장한(예정·완료) 코스의 스팟으로 한정한다.
  useEffect(() => {
    if (!hydrated) return;
    if (locationMode !== 'gps' || gpsStatus !== 'active' || !gpsCoords) return;
    const seen = new Set<string>();
    const candidates: { stop: HeritagePoint; distance: number }[] = [];
    for (const bundle of allCourses) {
      const isActive = bundle.course.id === activeBundle.course.id;
      const isSaved =
        persisted.coursePlans[bundle.course.id] === 'planned' ||
        persisted.coursePlans[bundle.course.id] === 'completed';
      if (!isActive && !isSaved) continue;
      for (const stop of bundle.stops) {
        if (seen.has(stop.id) || persisted.stamps[stop.id]) continue;
        seen.add(stop.id);
        const distance = getDistanceMeters(gpsCoords, stop.coords);
        if (distance <= stop.triggerRadiusMeters) {
          candidates.push({ stop, distance });
        }
      }
    }
    candidates.sort((a, b) => a.distance - b.distance);
    const target = candidates[0]?.stop;
    // GPS라는 외부 시스템의 변화를 스탬프 상태에 동기화하는 효과다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (target) claimStamp(target, 'gps');
  }, [
    hydrated,
    locationMode,
    gpsStatus,
    gpsCoords,
    allCourses,
    activeBundle.course.id,
    persisted.coursePlans,
    persisted.stamps,
    claimStamp,
  ]);

  const toggleChecklistItem = useCallback(
    (heritageId: string, itemId: string) => {
      const key = `${heritageId}:${itemId}`;
      setPersisted((prev) => {
        const nextChecked = {
          ...prev.checkedItems,
          [key]: !prev.checkedItems[key],
        };
        syncHeritageJournal(heritageId, prev.stamps, prev.notes, nextChecked);
        return {
          ...prev,
          checkedItems: nextChecked,
        };
      });
    },
    [syncHeritageJournal]
  );

  const saveNote = useCallback(
    (heritageId: string, text: string) => {
      setPersisted((prev) => {
        const nextNotes = {
          ...prev.notes,
          [heritageId]: text,
        };
        syncHeritageJournal(heritageId, prev.stamps, nextNotes, prev.checkedItems);
        return {
          ...prev,
          notes: nextNotes,
        };
      });
    },
    [syncHeritageJournal]
  );

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    cleanupAudioPlayer();
    Speech.stop().catch(() => {});
    setAudioLoadingId(null);
    setSpeakingId(null);
    setNarrationSource(null);
  }, [cleanupAudioPlayer, setAudioLoadingId, setSpeakingId]);

  // 언어를 바꾸면 이전 언어로 재생 중인 해설을 멈춘다. 그대로 두면
  // 설정과 다른 언어가 계속 나오고, 재생 버튼도 정지로만 동작한다.
  const prevLanguageRef = useRef(language);
  useEffect(() => {
    if (prevLanguageRef.current === language) return;
    prevLanguageRef.current = language;
    stopSpeech();
  }, [language, stopSpeech]);

  const resolveVoiceId = useCallback(
    async (speechLanguage: Language): Promise<string | undefined> => {
      const cached = voiceIdByLanguageRef.current[speechLanguage];
      if (cached) return cached;
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const matched = voices.filter((v) =>
          v.language.toLowerCase().startsWith(speechLanguage)
        );
        if (matched.length > 0) {
          const preferred =
            matched.find(
              (v) => v.quality === Speech.VoiceQuality.Enhanced
            ) ?? matched[0];
          voiceIdByLanguageRef.current[speechLanguage] = preferred.identifier;
          return preferred.identifier;
        }
      } catch {
        // Ignore voice lookup failure; fall back to language code
      }
      return undefined;
    },
    []
  );

  const speakWithDeviceTts = useCallback(
    async (
      speechId: string,
      title: string,
      body: string,
      sessionId: number,
      rate: number,
      speechLanguage: Language = 'ko'
    ) => {
      const voiceId = await resolveVoiceId(speechLanguage);
      if (speechSessionRef.current !== sessionId) return;

      setNarrationSource('device');
      setSpeakingId(speechId);

      // 스팟명·부제는 따로 읽지 않고, 시나리오 본문에 녹아 있는 흐름만 재생한다.
      void title;
      const rawParagraphs = body.split(/\n+/).filter(
        (p) => p.trim().length > 0
      );

      const segments =
        Platform.OS === 'web'
          ? rawParagraphs.flatMap((p) => splitIntoSpeechChunks(p, 170))
          : rawParagraphs;

      const SPEECH_LOCALES: Record<Language, string> = {
        ko: 'ko-KR',
        en: 'en-US',
        ja: 'ja-JP',
        zh: 'zh-CN',
        fr: 'fr-FR',
      };
      const language =
        Platform.OS === 'android' && speechLanguage === 'ko'
          ? 'ko'
          : SPEECH_LOCALES[speechLanguage];
      const baseOptions: Speech.SpeechOptions = {
        language,
        ...(voiceId ? { voice: voiceId } : {}),
        rate: Math.max(0.7, Math.min(1.4, rate * 0.94)),
        pitch: 0.98,
        volume: 1.0,
        useApplicationAudioSession: audioModeReadyRef.current,
      };

      const speakSegment = (index: number) => {
        if (speechSessionRef.current !== sessionId) return;
        if (index >= segments.length) {
          setSpeakingId((cur) => (cur === speechId ? null : cur));
          setNarrationSource(null);
          return;
        }

        Speech.speak(segments[index], {
          ...baseOptions,
          onDone: () => {
            if (speechSessionRef.current !== sessionId) return;
            setTimeout(() => speakSegment(index + 1), 280);
          },
          onStopped: () => {
            if (speechSessionRef.current !== sessionId) {
              setSpeakingId((cur) => (cur === speechId ? null : cur));
            }
          },
          onError: () => {
            if (speechSessionRef.current === sessionId) {
              setSpeechError(
                tr('기기에서 한국어 음성(TTS)을 재생할 수 없습니다. 기기 음량과 무음 모드를 확인해 주세요.')
              );
              setSpeakingId(null);
              setNarrationSource(null);
            }
          },
        });
      };

      speakSegment(0);
    },
    [resolveVoiceId, setSpeakingId, tr]
  );

  const playGuidedSpeech = useCallback(
    async (params: {
      speechId: string;
      cacheId: string;
      title: string;
      body: string;
      persona: DocentPersona;
      remoteAudioUrl?: string;
      /** 실제 재생 언어. 외국어면 번역 본문으로 생성하고 한국어 클라우드 음성은 쓰지 않는다. */
      speechLanguage?: Language;
    }) => {
      const {
        speechId,
        cacheId,
        title,
        body,
        persona: targetPersona,
        remoteAudioUrl,
        speechLanguage = 'ko',
      } = params;

      if (speakingIdRef.current === speechId || audioLoadingIdRef.current === speechId) {
        stopSpeech();
        return;
      }

      const sessionId = ++speechSessionRef.current;
      setSpeechError(null);
      cleanupAudioPlayer();

      try {
        if (Platform.OS !== 'web') {
          await setAudioModeAsync({ playsInSilentMode: true })
            .then(() => {
              audioModeReadyRef.current = true;
            })
            .catch(() => {
              audioModeReadyRef.current = false;
            });
        }

        const alreadySpeaking = await Speech.isSpeakingAsync().catch(() => false);
        if (alreadySpeaking) {
          await Speech.stop().catch(() => {});
          await new Promise((resolve) => setTimeout(resolve, 90));
        }

        if (speechSessionRef.current !== sessionId) return;

        // Prefer locally cached audio, then Supabase cloud audio URL, then Gemini TTS
        const isCachedLocally = isGeminiSpeechCached(cacheId, targetPersona, speechLanguage);
        const hasCloudAudio = Boolean(remoteAudioUrl?.trim());
        const inCooldown = Date.now() < ttsCooldownUntilRef.current;

        if (
          isCachedLocally ||
          hasCloudAudio ||
          (persisted.geminiApiKey.trim() && !inCooldown)
        ) {
          setAudioLoadingId(speechId);
          try {
            const audioUri = isCachedLocally
              ? await getOrCreateGeminiSpeechUri({
                  cacheId,
                  title,
                  body,
                  persona: targetPersona,
                  language: speechLanguage,
                  apiKey: persisted.geminiApiKey,
                })
              : hasCloudAudio
                ? remoteAudioUrl!.trim()
                : await getOrCreateGeminiSpeechUri({
                    cacheId,
                    title,
                    body,
                    persona: targetPersona,
                    language: speechLanguage,
                    apiKey: persisted.geminiApiKey,
                  });
            setCacheVersion((v) => v + 1);
            if (speechSessionRef.current !== sessionId) return;

            const player = createAudioPlayer(audioUri);
            playerRef.current = player;
            player.setPlaybackRate(persisted.speechRate);

            // iOS 웹 자동재생 차단 등으로 play()가 거부되면 오류 이벤트만
            // 오고 소리는 안 난다. 예전에는 이를 무시해 재생 중 표시만
            // 남고 해설이 안 나왔다. 오류·무재생이면 기기 음성으로 잇는다.
            let deviceFallbackStarted = false;
            let lastStatus: { playing: boolean; currentTime: number; isBuffering: boolean } | null =
              null;
            const fallbackToDeviceTts = () => {
              if (deviceFallbackStarted) return;
              if (speechSessionRef.current !== sessionId) return;
              deviceFallbackStarted = true;
              cleanupAudioPlayer();
              setSpeechError(
                tr('AI 나레이션 연결이 원활하지 않아 기기 음성으로 재생합니다.')
              );
              void speakWithDeviceTts(
                speechId,
                title,
                body,
                sessionId,
                persisted.speechRate,
                speechLanguage
              );
            };
            playerSubRef.current = player.addListener(
              'playbackStatusUpdate',
              (status) => {
                if (speechSessionRef.current !== sessionId) return;
                lastStatus = status;
                if (status.didJustFinish) {
                  cleanupAudioPlayer();
                  setSpeakingId((cur) => (cur === speechId ? null : cur));
                  setNarrationSource(null);
                  return;
                }
                if (status.error && status.currentTime < 3) {
                  fallbackToDeviceTts();
                }
              }
            );

            setAudioLoadingId(null);
            setNarrationSource('ai');
            setSpeakingId(speechId);
            player.play();
            // 오류 이벤트조차 없이 재생이 시작되지 않는 경우의 워치독.
            // 버퍼링 중이면 한 번 더 기다리고, 그래도 0초면 기기 음성으로.
            const watchdog = (attempt: number) => {
              setTimeout(() => {
                if (speechSessionRef.current !== sessionId) return;
                if (playerRef.current !== player) return;
                if (lastStatus?.playing || (lastStatus?.currentTime ?? 0) > 0.2) return;
                if (lastStatus?.isBuffering && attempt === 0) {
                  watchdog(1);
                  return;
                }
                fallbackToDeviceTts();
              }, 4000);
            };
            watchdog(0);
            return;
          } catch (err) {
            if (speechSessionRef.current !== sessionId) return;
            setAudioLoadingId(null);
            if (err instanceof GeminiTtsError && err.code === 'QUOTA_EXCEEDED') {
              // Avoid repeating 429 failures on every subsequent spot for 5 minutes
              ttsCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
              setSpeechError(
                tr('Gemini 무료 티어 일일 음성 한도(10회)에 도달해 기기 음성으로 이어서 안내합니다.')
              );
            } else if (
              err instanceof GeminiTtsError &&
              err.code === 'AUTH_ERROR'
            ) {
              ttsCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
              setSpeechError(
                tr('API 키 인증에 실패했습니다. [기록·설정]에서 키를 확인해 주세요.')
              );
            } else {
              setSpeechError(tr('AI 나레이션 연결이 원활하지 않아 기기 음성으로 재생합니다.'));
            }
          }
        }

        await speakWithDeviceTts(
          speechId,
          title,
          body,
          sessionId,
          persisted.speechRate,
          speechLanguage
        );
      } catch {
        if (speechSessionRef.current === sessionId) {
          setAudioLoadingId(null);
          setSpeechError(tr('음성 재생 중 오류가 발생했습니다.'));
          setSpeakingId(null);
          setNarrationSource(null);
        }
      }
    },
    [
      cleanupAudioPlayer,
      persisted.geminiApiKey,
      persisted.speechRate,
      setAudioLoadingId,
      setSpeakingId,
      speakWithDeviceTts,
      stopSpeech,
      tr,
    ]
  );

  // 가벼운 번들(대본 없음)로 재생이 시작되면 상세를 먼저 받아온다.
  const resolvePointWithDetail = useCallback(
    async (heritage: HeritagePoint): Promise<HeritagePoint> => {
      const owner = allCoursesRef.current.find(
        (b) =>
          b.intro.id === heritage.id ||
          b.stops.some((stop) => stop.id === heritage.id)
      );
      if (!owner) return heritage;
      const merged = await ensureCourseDetail(owner.course.id);
      if (!merged) return heritage;
      const normalized = normalizeBundle(merged);
      const found =
        [normalized.intro, ...normalized.stops].find(
          (point) => point.id === heritage.id
        ) ?? heritage;
      return localizePoint(found, languageRef.current);
    },
    [ensureCourseDetail]
  );

  const speakHeritage = useCallback(
    (
      heritage: HeritagePoint,
      personaOverride?: DocentPersona,
      options?: { autoPlay?: boolean }
    ) => {
      if (!options?.autoPlay) {
        manualNarrationCourseIdRef.current = activeBundle.course.id;
      }
      const targetPersona = personaOverride ?? persona;
      const play = (rawPoint: HeritagePoint) => {
        const lang = languageRef.current;
        // GPS 자동재생처럼 번역 안 된 원본 스팟이 넘어와도 설정 언어로
        // 재생되게, 재생 시점에 현재 언어를 입힌다.
        const point = localizePoint(rawPoint, lang);
        const script = getPersonaScript(point, targetPersona);
        const { body: displayBody, translated: hasTranslation } =
          getDisplayScript(point, targetPersona);
        const translated = lang !== 'ko' && hasTranslation;
        void playGuidedSpeech({
          speechId: point.id,
          cacheId: translated ? `${point.id}_${lang}` : point.id,
          title: `${point.name}. ${script.title}`,
          body: translated ? displayBody : script.body,
          persona: targetPersona,
          // 외국어는 스튜디오에서 언어별로 생성한 클라우드 음성을 우선 쓴다.
          remoteAudioUrl: translated
            ? point.audioUrls?.[
                `${targetPersona}_${lang}` as keyof typeof point.audioUrls
              ]
            : point.audioUrls?.[targetPersona],
          speechLanguage: translated ? lang : 'ko',
        });
      };
      const hasScript = Object.values(heritage.scripts ?? {}).some((s) =>
        s?.body?.trim()
      );
      if (hasScript) {
        play(heritage);
      } else {
        void resolvePointWithDetail(heritage).then(play);
      }
    },
    [persona, playGuidedSpeech, resolvePointWithDetail, activeBundle.course.id]
  );

  const speakWalkingInterlude = useCallback(
    (heritage: HeritagePoint) => {
      manualNarrationCourseIdRef.current = activeBundle.course.id;
      const play = (rawPoint: HeritagePoint) => {
        const lang = languageRef.current;
        const point = localizePoint(rawPoint, lang);
        const walk = getPersonaWalk(point, persona);
        if (!walk) return;
        const { body: displayBody, translated: hasTranslation } =
          getDisplayWalk(point, persona);
        const translated = lang !== 'ko' && hasTranslation;
        void playGuidedSpeech({
          speechId: `${point.id}:walk:${persona}`,
          cacheId: translated
            ? `${point.id}_walk_${persona}_${lang}`
            : `${point.id}_walk_${persona}`,
          title: walk.title,
          body: translated ? displayBody : walk.body,
          persona,
          remoteAudioUrl: translated
            ? point.audioUrls?.[
                `walk_${persona}_${lang}` as keyof typeof point.audioUrls
              ]
            : (point.audioUrls?.[`walk_${persona}`] ??
              (persona === 'story' ? point.audioUrls?.walk : undefined)),
          speechLanguage: translated ? lang : 'ko',
        });
      };
      if (heritage.walkingInterlude) {
        play(heritage);
      } else {
        void resolvePointWithDetail(heritage).then(play);
      }
    },
    [persona, playGuidedSpeech, resolvePointWithDetail, activeBundle.course.id]
  );

  const resetAllProgress = useCallback(async () => {
    cleanupAudioPlayer();
    Speech.stop();
    setSpeakingId(null);
    setPersisted((prev) => ({
      ...DEFAULT_PERSISTED,
      activeCourseId: prev.activeCourseId,
      customCourses: prev.customCourses,
      geminiApiKey: prev.geminiApiKey,
    }));
  }, [cleanupAudioPlayer, setSpeakingId]);

  const selectCourse = useCallback(
    (courseId: string) => {
      speechSessionRef.current += 1;
      autoPlayedZoneIdRef.current = null;
      manualNarrationCourseIdRef.current = null;
      approachAutoPlayCourseIdRef.current = null;
      cleanupAudioPlayer();
      Speech.stop().catch(() => {});
      setAudioLoadingId(null);
      setSpeakingId(null);
      setNarrationSource(null);
      setCustomSimCoordsState(null);
      // 코스 선택 시 인트로(-1)부터 시작한다. 저장 코스 선택은
      // 코스소개 화면으로 진입하므로 여기서 이어보지 않는다.
      setSimStopIndexState(-1);
      setPersisted((prev) => ({
        ...prev,
        activeCourseId: courseId,
      }));
      void ensureCourseDetail(courseId);
    },
    [cleanupAudioPlayer, ensureCourseDetail, setAudioLoadingId, setSpeakingId]
  );

  const addCustomCourse = useCallback(
    (bundle: HeritageCourseBundle) => {
      setPersisted((prev) => ({
        ...prev,
        customCourses: [...prev.customCourses, bundle],
        activeCourseId: bundle.course.id,
      }));
      setCustomSimCoordsState(null);
      setSimStopIndexState(-1);

      if (userProfile?.role === 'admin') {
        void saveRemoteCourse(bundle, userProfile.id).then((res) => {
          if (res.ok) {
            setRemoteCourses((prev) => {
              const exists = prev.some((course) => course.course.id === bundle.course.id);
              return exists
                ? prev.map((course) =>
                    course.course.id === bundle.course.id ? bundle : course
                  )
                : [...prev, bundle];
            });
            setCloudMessage(tr('사용자 추가 코스가 Supabase에 저장되었습니다.'));
          } else {
            setCloudMessage(
              tr('이 기기에는 저장했지만 Supabase 저장에 실패했습니다: {error}', {
                error: res.error ?? tr('알 수 없는 오류'),
              })
            );
          }
        });
      } else {
        setCloudMessage(tr('관리자 계정으로 로그인해야 다른 기기에서도 사용자 추가 코스를 볼 수 있습니다.'));
      }
    },
    [userProfile, tr]
  );

  const deleteCustomCourse = useCallback(
    (courseId: string) => {
      setPersisted((prev) => ({
        ...prev,
        customCourses: prev.customCourses.filter((c) => c.course.id !== courseId),
        activeCourseId:
          prev.activeCourseId === courseId
            ? (allCourses.find((c) => c.course.id !== courseId)?.course.id ?? '')
            : prev.activeCourseId,
      }));
      setRemoteCourses((prev) => prev.filter((c) => c.course.id !== courseId));
      if (userProfile?.role === 'admin') {
        void deleteRemoteCourse(courseId);
      }
    },
    [userProfile, allCourses]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const supabase = getSupabase();
      if (!supabase) {
        return { ok: false, error: tr('Supabase가 설정되지 않았습니다.') };
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { ok: false, error: error.message };
      setCloudMessage(tr('로그인되었습니다.'));
      return { ok: true };
    },
    [tr]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string) => {
      const supabase = getSupabase();
      if (!supabase) {
        return { ok: false, error: tr('Supabase가 설정되지 않았습니다.') };
      }
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) return { ok: false, error: error.message };
      setCloudMessage(tr('회원가입이 완료되었습니다. (이메일 인증 설정 시 메일을 확인해 주세요)'));
      return { ok: true };
    },
    [tr]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabase();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUserProfile(null);
    setCloudMessage(tr('로그아웃되었습니다.'));
  }, [tr]);

  const updateCoursePlanStatus = useCallback(
    (courseId: string, nextStatus: CoursePlanStatus | null) => {
      setPersisted((prev) => {
        const nextPlans = { ...prev.coursePlans };
        if (nextStatus === null) {
          delete nextPlans[courseId];
        } else {
          nextPlans[courseId] = nextStatus;
        }
        return { ...prev, coursePlans: nextPlans };
      });

      if (userProfile?.id) {
        if (nextStatus === null) {
          void deleteUserCoursePlan({ userId: userProfile.id, courseId });
        } else {
          void upsertUserCoursePlan({
            userId: userProfile.id,
            courseId,
            status: nextStatus,
          });
        }
      }
    },
    [userProfile]
  );

  const saveCourseOrder = useCallback(
    async (courseId: string, orderedStopIds: string[]) => {
      const key = `${courseOrderUserKey}:${courseId}`;
      setPersisted((prev) => ({
        ...prev,
        courseOrderByUser: {
          ...prev.courseOrderByUser,
          [key]: orderedStopIds,
        },
        coursePlans: {
          ...prev.coursePlans,
          [courseId]: 'planned',
        },
      }));
      if (userProfile?.id) {
        const remoteResult = await upsertUserCourseOrder({
          userId: userProfile.id,
          courseId,
          orderedStopIds,
        });
        if (!remoteResult.ok) {
          setCloudMessage(
            tr('기기에는 저장했지만 Supabase 저장에 실패했습니다: {error}', {
              error: remoteResult.error ?? tr('알 수 없는 오류'),
            })
          );
        } else {
          setCloudMessage(tr('나만의 코스 순서를 이 사용자에게 저장했습니다.'));
        }
      } else {
        setCloudMessage(tr('이 기기에 사용자 전용 코스 순서를 저장했습니다.'));
      }
      return { ok: true };
    },
    [courseOrderUserKey, userProfile, tr]
  );
  const toggleCoursePlanned = useCallback(
    (courseId: string) => {
      const current = persisted.coursePlans[courseId];
      updateCoursePlanStatus(courseId, current === 'planned' ? null : 'planned');
    },
    [persisted.coursePlans, updateCoursePlanStatus]
  );

  const toggleCourseCompleted = useCallback(
    (courseId: string) => {
      const current = persisted.coursePlans[courseId];
      updateCoursePlanStatus(
        courseId,
        current === 'completed' ? null : 'completed'
      );
    },
    [persisted.coursePlans, updateCoursePlanStatus]
  );

  // 따라가기 접근 자동재생: 실제 GPS 수신 중에 새 스팟 반경에 들어갈 때만 재생한다.
  // 가상 좌표 폴백으로는 재생하지 않고, 코스 진입·GPS 전환·설정 변경
  // 직후 이미 안에 있던 스팟은 초기 존으로 처리한다. 또 사용자가 이
  // 코스에서 재생을 한 번도 누르지 않았으면 자동재생하지 않는다.
  // 한 번 재생한 뒤에는 다음 스팟부터 기존처럼 자동재생이 이어진다.
  // GPS 자동 스탬프는 별도 효과라 이 제한과 무관하게 그대로 동작한다.
  useEffect(() => {
    if (!hydrated) return;
    if (!persisted.followModeEnabled) return;
    if (locationMode !== 'gps' || gpsStatus !== 'active' || !gpsCoords) {
      approachAutoPlayCourseIdRef.current = null;
      autoPlayedZoneIdRef.current = null;
      return;
    }

    if (approachAutoPlayCourseIdRef.current !== activeBundle.course.id) {
      approachAutoPlayCourseIdRef.current = activeBundle.course.id;
      autoPlayedZoneIdRef.current = activeZoneHeritage?.id ?? null;
      return;
    }

    if (!activeZoneHeritage) {
      autoPlayedZoneIdRef.current = null;
      return;
    }

    if (autoPlayedZoneIdRef.current === activeZoneHeritage.id) {
      return;
    }

    autoPlayedZoneIdRef.current = activeZoneHeritage.id;
    if (manualNarrationCourseIdRef.current !== activeBundle.course.id) {
      return;
    }
    const targetHeritage = activeZoneHeritage;
    if (
      speakingId !== targetHeritage.id &&
      audioLoadingId !== targetHeritage.id
    ) {
      const timer = setTimeout(() => {
        speakHeritage(targetHeritage, undefined, { autoPlay: true });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [
    hydrated,
    persisted.followModeEnabled,
    locationMode,
    gpsStatus,
    gpsCoords,
    activeBundle.course.id,
    activeZoneHeritage,
    speakingId,
    audioLoadingId,
    speakHeritage,
  ]);

  const courseAudioStats = useMemo(() => {
    // Re-evaluate whenever cacheVersion increments
    void cacheVersion;
    const local = getCourseCachedStats(
      localizeBundle(activeBundle, language),
      persona,
      language
    );
    let cloudCount = 0;
    const allPoints = [activeBundle.intro, ...activeBundle.stops];
    for (const p of allPoints) {
      // 클라우드 음성 개수도 설정 언어 기준(외국어는 언어별 음성 키).
      const mainKey =
        language === 'ko' ? persona : (`${persona}_${language}` as const);
      const walkKey =
        language === 'ko'
          ? (`walk_${persona}` as const)
          : (`walk_${persona}_${language}` as const);
      if (p.audioUrls?.[mainKey]) cloudCount += 1;
      if (
        getPersonaWalk(p, persona) &&
        (p.audioUrls?.[walkKey] ||
          (language === 'ko' && persona === 'story' && p.audioUrls?.walk))
      )
        cloudCount += 1;
    }
    return { ...local, cloudCount };
  }, [activeBundle, persona, cacheVersion, language]);

  const cancelCourseAudioDownload = useCallback(() => {
    cancelDownloadRef.current = true;
    setAudioDownload((prev) => ({ ...prev, downloading: false }));
  }, []);

  const downloadActiveCourseAudio = useCallback(async () => {
    const apiKey = persisted.geminiApiKey.trim();
    if (!apiKey) {
      setAudioDownload({
        downloading: false,
        completed: 0,
        succeeded: 0,
        failed: 0,
        total: 0,
        quotaExhausted: false,
        error: tr('[기록·설정]에서 Gemini API 키를 먼저 저장해 주세요.'),
      });
      return;
    }

    cancelDownloadRef.current = false;
    // 대본이 없는 가벼운 번들로 음성을 만들지 않게 상세를 먼저 받는다.
    const rawBundle =
      (await ensureCourseDetail(activeBundle.course.id)) ?? activeBundle;
    const bundle = localizeBundle(rawBundle, languageRef.current);
    const stats = getCourseCachedStats(bundle, persona, languageRef.current);
    setAudioDownload({
      downloading: true,
      completed: stats.cachedCount,
      succeeded: stats.cachedCount,
      failed: 0,
      total: stats.totalCount,
      quotaExhausted: false,
      error: null,
    });

    const imageUrls = Array.from(
      new Set([
        bundle.course.coverImageUrl,
        bundle.intro.imageUrl,
        ...bundle.stops.map((s) => s.imageUrl),
      ])
    ).filter(Boolean);
    void Promise.allSettled(
      imageUrls.map((uri) => Image.prefetch(optimizedImageUrl(uri, 480)))
    );

    const result = await downloadCourseNarration({
      bundle,
      persona,
      language: languageRef.current,
      apiKey,
      shouldCancel: () => cancelDownloadRef.current,
      onProgress: ({ completed, succeeded, failed, total }) => {
        setCacheVersion((v) => v + 1);
        setAudioDownload((prev) => ({
          ...prev,
          completed,
          succeeded,
          failed,
          total,
        }));
      },
    });

    if (result.quotaExhausted) {
      ttsCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
    }

    setCacheVersion((v) => v + 1);
    setAudioDownload({
      downloading: false,
      completed: result.completed,
      succeeded: result.succeeded,
      failed: result.failed,
      total: result.total,
      quotaExhausted: result.quotaExhausted,
      error: result.quotaExhausted
        ? tr('무료 API 일일 한도(하루 10회)에 도달해 {count}개까지 저장되었습니다. 나머지 구간은 기기 음성으로 재생됩니다.', { count: result.succeeded })
        : result.failed > 0
          ? tr('{count}개 항목을 받지 못했습니다. API 키 또는 네트워크를 확인해 주세요.', { count: result.failed })
          : null,
    });
  }, [activeBundle, ensureCourseDetail, persisted.geminiApiKey, persona, tr]);

  const uploadActiveCourseAudioToCloud = useCallback(async () => {
    if (userProfile?.role !== 'admin') {
      setAudioDownload((prev) => ({
        ...prev,
        error: tr('관리자 계정으로 로그인해야 클라우드 음성을 업로드할 수 있습니다.'),
      }));
      return;
    }
    const apiKey = persisted.geminiApiKey.trim();
    if (!apiKey) {
      setAudioDownload({
        downloading: false,
        completed: 0,
        succeeded: 0,
        failed: 0,
        total: 0,
        quotaExhausted: false,
        error: tr('[기록·설정]에서 Gemini API 키를 먼저 저장해 주세요.'),
      });
      return;
    }

    cancelDownloadRef.current = false;
    const targetPersona = persona;
    // 상세 없이 saveRemoteCourse를 부르면 빈 대본으로 DB를 덮어쓴다.
    const detailedBundle =
      (await ensureCourseDetail(activeBundle.course.id)) ?? activeBundle;
    const bundle = normalizeBundle(detailedBundle);
    const allPoints = [bundle.intro, ...bundle.stops];

    interface CloudTask {
      pointId: string;
      isIntro: boolean;
      kind: AudioUrlKey;
      cacheId: string;
      title: string;
      body: string;
      existingUrl?: string;
    }

    const tasks: CloudTask[] = [];
    for (const point of allPoints) {
      const isIntro = point.id === bundle.intro.id;
      const script = getPersonaScript(point, targetPersona);
      tasks.push({
        pointId: point.id,
        isIntro,
        kind: targetPersona,
        cacheId: point.id,
        title: `${point.name}. ${script.title}`,
        body: script.body,
        existingUrl: point.audioUrls?.[targetPersona],
      });
      const walk = getPersonaWalk(point, targetPersona);
      if (walk) {
        tasks.push({
          pointId: point.id,
          isIntro,
          kind: `walk_${targetPersona}`,
          cacheId: `${point.id}_walk_${targetPersona}`,
          title: walk.title,
          body: walk.body,
          existingUrl:
            point.audioUrls?.[`walk_${targetPersona}`] ??
            (targetPersona === 'story' ? point.audioUrls?.walk : undefined),
        });
      }
    }

    const alreadyUploaded = tasks.filter((t) => Boolean(t.existingUrl)).length;
    setAudioDownload({
      downloading: true,
      completed: alreadyUploaded,
      succeeded: alreadyUploaded,
      failed: 0,
      total: tasks.length,
      quotaExhausted: false,
      error: null,
    });

    // Ensure course and spots exist in Supabase DB before updating spot audio URLs
    let workingBundle: HeritageCourseBundle = {
      ...bundle,
      intro: { ...bundle.intro, audioUrls: { ...bundle.intro.audioUrls } },
      stops: bundle.stops.map((s) => ({
        ...s,
        audioUrls: { ...s.audioUrls },
      })),
    };
    await saveRemoteCourse(workingBundle, userProfile.id);

    let completed = alreadyUploaded;
    let succeeded = alreadyUploaded;
    let failed = 0;
    let quotaExhausted = false;

    for (const task of tasks) {
      if (cancelDownloadRef.current) break;
      if (task.existingUrl) continue;

      try {
        const { wavBytes } = await generateGeminiSpeech({
          cacheId: task.cacheId,
          title: task.title,
          body: task.body,
          persona: targetPersona,
          apiKey,
        });

        const fileName = getSpeechCacheKey(task.cacheId, targetPersona);
        const uploaded = await uploadNarrationAudioToStorage({
          courseId: workingBundle.course.id,
          fileName,
          wavBytes,
        });

        if (!uploaded.ok || !uploaded.publicUrl) {
          failed += 1;
          completed += 1;
          setAudioDownload((prev) => ({ ...prev, completed, failed }));
          continue;
        }

        if (task.isIntro) {
          workingBundle = {
            ...workingBundle,
            intro: {
              ...workingBundle.intro,
              audioUrls: {
                ...workingBundle.intro.audioUrls,
                [task.kind]: uploaded.publicUrl,
              },
            },
          };
          await saveRemoteCourse(workingBundle, userProfile.id);
        } else {
          let updatedUrls: Partial<Record<AudioUrlKey, string>> = {};
          workingBundle = {
            ...workingBundle,
            stops: workingBundle.stops.map((s) => {
              if (s.id !== task.pointId) return s;
              updatedUrls = {
                ...s.audioUrls,
                [task.kind]: uploaded.publicUrl,
              };
              return { ...s, audioUrls: updatedUrls };
            }),
          };
          await updateSpotAudioUrls({
            spotId: task.pointId,
            audioUrls: updatedUrls,
          });
        }

        succeeded += 1;
        completed += 1;
        setRemoteCourses((prev) => {
          const exists = prev.some((c) => c.course.id === workingBundle.course.id);
          if (!exists) return [...prev, workingBundle];
          return prev.map((c) =>
            c.course.id === workingBundle.course.id ? workingBundle : c
          );
        });
        setAudioDownload((prev) => ({
          ...prev,
          completed,
          succeeded,
          failed,
        }));

        await new Promise((resolve) => setTimeout(resolve, 900));
      } catch (err) {
        failed += 1;
        completed += 1;
        setAudioDownload((prev) => ({ ...prev, completed, failed }));
        if (err instanceof GeminiTtsError && err.code === 'QUOTA_EXCEEDED') {
          quotaExhausted = true;
          ttsCooldownUntilRef.current = Date.now() + 5 * 60 * 1000;
          break;
        }
        if (err instanceof GeminiTtsError && err.code === 'AUTH_ERROR') {
          break;
        }
      }
    }

    setAudioDownload({
      downloading: false,
      completed,
      succeeded,
      failed,
      total: tasks.length,
      quotaExhausted,
      error: quotaExhausted
        ? tr('무료 API 일일 한도에 도달해 {count}개까지 Supabase에 업로드되었습니다. 다음 날 이어서 업로드할 수 있습니다.', { count: succeeded })
        : failed > 0
          ? tr('{count}개 항목 업로드에 실패했습니다. 네트워크 및 관리자 권한을 확인해 주세요.', { count: failed })
          : null,
    });
  }, [activeBundle, ensureCourseDetail, persisted.geminiApiKey, persona, userProfile, tr]);

  // 화면 표시용 번들은 DB 번역(translations_json)을 현재 언어로 입혀 내보낸다.
  // 내부 로직·저장은 한국어 원본(allCourses/activeBundle)을 그대로 써서
  // 번역문이 원본을 덮어쓰지 않는다.
  const localizedAllCourses = useMemo(
    () => allCourses.map((bundle) => localizeBundle(bundle, language)),
    [allCourses, language]
  );
  const localizedActiveBundle = useMemo(
    () => localizeBundle(activeBundle, language),
    [activeBundle, language]
  );

  const value: DocentContextValue = {
    allCourses: localizedAllCourses,
    activeBundle: localizedActiveBundle,
    selectCourse,
    ensureCourseDetail,
    addCustomCourse,
    deleteCustomCourse,
    locationMode,
    setLocationMode,
    refreshCurrentCoords,
    gpsStatus,
    gpsError,
    gpsHeading,
    simStopIndex,
    setSimStopIndex,
    setCustomSimCoords,
    hasCustomSimCoords: customSimCoords !== null,
    moveToNextSimStop,
    currentCoords,
    distancesById,
    nearestHeritage: localizePoint(nearestHeritage, language),
    nearestDistance,
    activeZoneHeritage: activeZoneHeritage
      ? localizePoint(activeZoneHeritage, language)
      : null,
    persona,
    setPersona,
    speechRate: persisted.speechRate,
    setSpeechRate,
    notifyRadiusMeters: FOLLOW_APPROACH_RADIUS_METERS,
    followModeEnabled: persisted.followModeEnabled,
    setFollowModeEnabled,
    geminiApiKey: persisted.geminiApiKey,
    setGeminiApiKey,
    stamps: persisted.stamps,
    claimStamp,
    lastStampEvent,
    clearLastStampEvent,
    checkedItems: persisted.checkedItems,
    toggleChecklistItem,
    notes: persisted.notes,
    saveNote,
    speakingId,
    audioLoadingId,
    narrationSource,
    speechError,
    courseAudioStats,
    audioDownload,
    downloadActiveCourseAudio,
    uploadActiveCourseAudioToCloud,
    cancelCourseAudioDownload,
    speakHeritage,
    speakWalkingInterlude,
    stopSpeech,
    resetAllProgress,
    supabaseEnabled,
    remoteCoursesError,
    userProfile,
    cloudSyncing,
    cloudMessage,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    syncCloudNow,
    coursePlans: persisted.coursePlans ?? {},
    saveCourseOrder,
    toggleCoursePlanned,
    toggleCourseCompleted,
  };

  return <DocentContext.Provider value={value}>{children}</DocentContext.Provider>;
}

export function useDocent(): DocentContextValue {
  const ctx = useContext(DocentContext);
  if (!ctx) {
    throw new Error('useDocent must be used inside DocentProvider');
  }
  return ctx;
}
