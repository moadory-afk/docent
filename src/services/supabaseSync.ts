import { getSupabase } from '@/services/supabaseClient';
import { BTS_COVER_IMAGES } from '@/data/btsCoverImages';
import {
  normalizeCourseThemes,
  normalizeRegionCategory,
} from '@/data/courses';
import {
  AudioUrlKey,
  CourseStamp,
  HeritageCourseBundle,
  HeritagePoint,
  HeritageRoutePoint,
  CourseTranslations,
  SpotTranslations,
} from '@/types/heritage';

// PostgREST는 range/limit이 없으면 기본 1,000행에서 조용히 절단한다.
// 스팟이 957개(2026-12-19)라 4~5코스만 늘어도 목록에서 스팟이 잘려
// 코스가 통째로 사라진다. 전량 조회는 반드시 페이지로 나눠 받는다.
// 페이지 경계가 흔들리지 않게 호출 쪽 쿼리는 고유 키까지 정렬해야 한다.
const PAGE_SIZE = 1000;

type PageResult<Row> = {
  data: Row[] | null;
  error: { message: string } | null;
};

async function fetchAllPages<Row>(
  makeQuery: (from: number, to: number) => PromiseLike<PageResult<Row>>
): Promise<PageResult<Row>> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await makeQuery(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return { data: rows, error: null };
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
}

interface CourseRow {
  id: string;
  title: string;
  subtitle: string;
  region: string;
  region_category: string;
  theme: string;
  difficulty: string;
  cover_image_url: string;
  total_walk_minutes: number;
  walking_minutes?: number | null;
  total_minutes?: number | null;
  reference_book: string;
  trailhead_name: string;
  trailhead_lat: number;
  trailhead_lng: number;
  // intro_json 전체(대본 포함) 대신 목록·홈 표시에 필요한 필드만 뽑는다.
  intro_id: string | null;
  intro_name: string | null;
  intro_summary: string | null;
  intro_image_url: string | null;
  intro_route_points: unknown;
  intro_translations?: SpotTranslations | null;
  [key: string]: unknown;
  stamp_json: CourseStamp | null;
  translations_json?: CourseTranslations | null;
  address?: string | null;
}

interface SpotRow {
  id: string;
  course_id: string;
  order_num: number;
  name: string;
  hanja: string;
  designation: string;
  era: string;
  lat: number;
  lng: number;
  trigger_radius_meters: number;
  walk_minutes_from_prev: number;
  summary: string;
  approach_cue: string;
  image_url: string;
  image_caption: string;
  aliases: string[];
  next_id: string | null;
  translations_json?: SpotTranslations | null;
  address?: string | null;
  [key: string]: unknown;
}

// 코스 진입 시에만 받는 무거운 필드(대본·걷기 해설·오디오·체크리스트·FAQ).
// 목록 조회에서 빼면 전송량이 약 83KB -> 15KB(gzip)로 줄어든다.
export interface CourseDetail {
  intro: Partial<HeritagePoint> & { routePoints?: unknown };
  spots: {
    id: string;
    scripts: HeritagePoint['scripts'];
    walkingInterlude?: HeritagePoint['walkingInterlude'];
    audioUrls?: Partial<Record<AudioUrlKey, string>>;
    checklist: HeritagePoint['checklist'];
    faqs: HeritagePoint['faqs'];
    translations?: SpotTranslations;
  }[];
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name, role')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    id: data.id as string,
    email: (data.email as string) ?? '',
    displayName: (data.display_name as string) ?? '',
    role: data.role === 'admin' ? 'admin' : 'user',
  };
}

function orderSpotsByRoute(spots: HeritagePoint[]): HeritagePoint[] {
  const byId = new Map(spots.map((spot) => [spot.id, spot]));
  const referencedIds = new Set(
    spots
      .map((spot) => spot.nextId)
      .filter((id): id is string => Boolean(id))
  );
  const first =
    spots.find((spot) => !referencedIds.has(spot.id)) ??
    [...spots].sort((a, b) => a.order - b.order)[0];

  if (!first) return [];

  const ordered: HeritagePoint[] = [];
  const visited = new Set<string>();
  let current: HeritagePoint | undefined = first;

  while (current && !visited.has(current.id)) {
    ordered.push(current);
    visited.add(current.id);
    current = current.nextId ? byId.get(current.nextId) : undefined;
  }

  // Keep any legacy or partially linked DB points instead of dropping them.
  const remaining = spots
    .filter((spot) => !visited.has(spot.id))
    .sort((a, b) => a.order - b.order);
  return [...ordered, ...remaining];
}

// 목록 번역은 표시 필드만 언어별로 뽑는다. translations_json 전체를 받으면
// scriptBodies(해설 대본 번역)까지 딸려 와 전 스팟 기준 약 6.2MB가 되고,
// 대본은 코스 진입 시 fetchCourseDetail이 다시 받으므로 목록에선 낭비다.
const TRANSLATION_LANGS = ['en', 'ja', 'zh', 'fr'] as const;
const SPOT_TRANSLATION_FIELDS = [
  'name', 'address', 'designation', 'era',
] as const;
function lightTranslationColumns(prefix: string, jsonPath: string): string {
  return TRANSLATION_LANGS.flatMap((lang) => [
    ...SPOT_TRANSLATION_FIELDS.map(
      (f) => `${prefix}_${lang}_${f}:${jsonPath}->${lang}->>${f}`
    ),
    `${prefix}_${lang}_aliases:${jsonPath}->${lang}->aliases`,
  ]).join(', ');
}
function lightTranslations(
  row: Record<string, unknown>,
  prefix: string
): SpotTranslations | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  for (const lang of TRANSLATION_LANGS) {
    const entry: Record<string, unknown> = {};
    for (const f of SPOT_TRANSLATION_FIELDS) {
      const v = row[`${prefix}_${lang}_${f}`];
      if (typeof v === 'string' && v) entry[f] = v;
    }
    const aliases = row[`${prefix}_${lang}_aliases`];
    if (Array.isArray(aliases) && aliases.length) entry.aliases = aliases;
    if (Object.keys(entry).length) out[lang] = entry;
  }
  return Object.keys(out).length ? (out as SpotTranslations) : undefined;
}

const COURSE_LIST_COLUMNS_BASE =
  'id, title, subtitle, region, region_category, theme, difficulty, ' +
  'cover_image_url, total_walk_minutes, reference_book, trailhead_name, ' +
  'trailhead_lat, trailhead_lng, stamp_json, ' +
  'intro_id:intro_json->>id, intro_name:intro_json->>name, ' +
  'intro_summary:intro_json->>summary, intro_image_url:intro_json->>imageUrl, ' +
  'intro_route_points:intro_json->routePoints, ' +
  lightTranslationColumns('intro_tr', 'intro_json->translations');
// translations_json 컬럼(마이그레이션 20261213) 적용 전 DB에서도 목록이
// 깨지지 않게, 컬럼이 없으면 빼고 다시 조회한다.
const COURSE_TRANSLATION_FIELDS = [
  'title', 'address', 'subtitle', 'region', 'referenceBook', 'trailheadName', 'stampLabel',
] as const;
function lightCourseTranslationColumns(): string {
  return TRANSLATION_LANGS.flatMap((lang) =>
    COURSE_TRANSLATION_FIELDS.map(
      (f) => `course_tr_${lang}_${f}:translations_json->${lang}->>${f}`
    )
  ).join(', ');
}
function lightCourseTranslations(
  row: Record<string, unknown>
): CourseTranslations | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  for (const lang of TRANSLATION_LANGS) {
    const entry: Record<string, unknown> = {};
    for (const f of COURSE_TRANSLATION_FIELDS) {
      const v = row[`course_tr_${lang}_${f}`];
      if (typeof v === 'string' && v) entry[f] = v;
    }
    if (Object.keys(entry).length) out[lang] = entry;
  }
  return Object.keys(out).length ? (out as CourseTranslations) : undefined;
}
// translations_json 전체 대신 표시 필드만 뽑는다(목록 전송량 축소).
const COURSE_LIST_COLUMNS =
  COURSE_LIST_COLUMNS_BASE +
  ', address, walking_minutes, total_minutes, ' +
  lightCourseTranslationColumns();

const SPOT_LIST_COLUMNS_BASE =
  'id, course_id, order_num, name, hanja, designation, era, lat, lng, ' +
  'trigger_radius_meters, walk_minutes_from_prev, summary, approach_cue, ' +
  'image_url, image_caption, aliases, next_id';
const SPOT_LIST_COLUMNS_NO_COORD =
  SPOT_LIST_COLUMNS_BASE +
  ', address, pocket_image_url, ' +
  lightTranslationColumns('tr', 'translations_json');

function isMissingTranslationsColumn(error: { message?: string } | null): boolean {
  return Boolean(
    error?.message &&
      /translations_json|address|pocket_image_url|coord_status|coord_source|coord_verified_at|walking_minutes|total_minutes/.test(
        error.message
      )
  );
}

function routePointsFromIntro(
  intro: { routePoints?: unknown } | undefined
): HeritageRoutePoint[] {
  const raw = intro?.routePoints;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value, index) => {
    const point = value as {
      id?: unknown;
      label?: unknown;
      name?: unknown;
      note?: unknown;
      lat?: unknown;
      lng?: unknown;
      latitude?: unknown;
      longitude?: unknown;
      insertAfterSpotOrder?: unknown;
      translations?: HeritageRoutePoint['translations'];
    };
    const latitude = Number(point.lat ?? point.latitude);
    const longitude = Number(point.lng ?? point.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const order = Number(point.insertAfterSpotOrder);
    return [{
      id: String(point.id ?? `route-${index + 1}`),
      label: String(point.label ?? point.name ?? `경로 포인트 ${index + 1}`),
      note: String(point.note ?? ''),
      coords: { latitude, longitude },
      insertAfterSpotOrder: Number.isFinite(order) ? order : null,
      translations: point.translations,
    }];
  });
}

/**
 * 목록용 가벼운 코스 조회. 대본·걷기 해설·오디오 URL·체크리스트·FAQ는
 * 빼고(fetchCourseDetail로 코스 진입 시 조회), 두 쿼리를 병렬로 보낸다.
 * scripts/checklist/faqs는 빈 값으로 채워 두며 정규화(normalizeBundle)가
 * 나머지 필드를 보장한다.
 */
export async function fetchRemoteCourses(): Promise<HeritageCourseBundle[]> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error(
      'Supabase가 설정되지 않았습니다. EXPO_PUBLIC_SUPABASE_URL과 EXPO_PUBLIC_SUPABASE_ANON_KEY를 확인해 주세요.'
    );
  }

  const fetchCourses = (columns: string) =>
    fetchAllPages((from, to) =>
      supabase
        .from('courses')
        .select(columns)
        .eq('is_published', true)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );
  const fetchSpots = (columns: string) =>
    fetchAllPages((from, to) =>
      supabase
        .from('heritage_spots')
        .select(columns)
        .order('course_id', { ascending: true })
        .order('order_num', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to)
    );
  // coord_* 컬럼은 마이그레이션 전 DB에 없어 기본 조회에 넣으면 매번
  // 400 실패 후 재조회한다. 존재 여부만 병렬로 확인하고, 있을 때만
  // 가벼운 좌표 검증 필드를 따로 받아 합친다.
  const coordProbe = supabase
    .from('heritage_spots')
    .select('coord_status')
    .limit(1);
  let [courseResult, spotResult, coordProbeResult] = await Promise.all([
    fetchCourses(COURSE_LIST_COLUMNS),
    fetchSpots(SPOT_LIST_COLUMNS_NO_COORD),
    coordProbe,
  ]);
  if (isMissingTranslationsColumn(courseResult.error)) {
    courseResult = await fetchCourses(COURSE_LIST_COLUMNS_BASE);
  }
  if (isMissingTranslationsColumn(spotResult.error)) {
    spotResult = await fetchSpots(SPOT_LIST_COLUMNS_BASE);
  }
  let coordBySpotId = new Map<string, Record<string, unknown>>();
  if (!coordProbeResult.error && !spotResult.error) {
    const coordResult = await fetchAllPages((from, to) =>
      supabase
        .from('heritage_spots')
        .select('id, coord_status, coord_source, coord_verified_at')
        .order('id', { ascending: true })
        .range(from, to)
    );
    if (!coordResult.error && coordResult.data) {
      coordBySpotId = new Map(
        (coordResult.data as Record<string, unknown>[]).map((r) => [
          String(r.id),
          r,
        ])
      );
    }
  }

  if (courseResult.error) {
    throw new Error(`courses 조회 실패: ${courseResult.error.message}`);
  }
  const courseRows = courseResult.data;
  if (!courseRows || courseRows.length === 0) {
    return [];
  }
  if (spotResult.error) {
    throw new Error(`heritage_spots 조회 실패: ${spotResult.error.message}`);
  }
  const spotRows = spotResult.data;
  if (!spotRows) {
    throw new Error('heritage_spots 조회 결과가 없습니다.');
  }

  const spotsByCourse = new Map<string, HeritagePoint[]>();
  for (const rawRow of spotRows as unknown as SpotRow[]) {
    const row = { ...rawRow, ...(coordBySpotId.get(rawRow.id) ?? {}) } as SpotRow;
    const point: HeritagePoint = {
      id: row.id,
      order: row.order_num,
      name: row.name,
      address: row.address ?? '',
      hanja: row.hanja ?? '',
      designation: row.designation ?? '',
      era: row.era ?? '',
      coords: { latitude: row.lat, longitude: row.lng },
      triggerRadiusMeters: row.trigger_radius_meters ?? 40,
      coordStatus:
        row.coord_status === 'verified' ||
        row.coord_status === 'representative' ||
        row.coord_status === 'unverified'
          ? row.coord_status
          : undefined,
      coordSource:
        typeof row.coord_source === 'string' ? row.coord_source : undefined,
      coordVerifiedAt:
        typeof row.coord_verified_at === 'string'
          ? row.coord_verified_at
          : undefined,
      walkMinutesFromPrev: row.walk_minutes_from_prev ?? 3,
      summary: row.summary ?? '',
      approachCue: row.approach_cue ?? '',
      imageUrl: row.image_url ?? '',
      pocketImageUrl: (row as { pocket_image_url?: string }).pocket_image_url ?? '',
      searchImageUrl: (row as { search_image_url?: string }).search_image_url ?? '',
      imageCaption: row.image_caption ?? '',
      aliases: Array.isArray(row.aliases) ? row.aliases : [],
      scripts: {} as HeritagePoint['scripts'],
      checklist: [],
      faqs: [],
      nextId: row.next_id ?? undefined,
      translations: lightTranslations(row, 'tr'),
    };

    const arr = spotsByCourse.get(row.course_id) ?? [];
    arr.push(point);
    spotsByCourse.set(row.course_id, arr);
  }

  const bundles: HeritageCourseBundle[] = [];
  for (const c of courseRows as unknown as CourseRow[]) {
    // DB theme는 쉼표 구분 복수 테마일 수 있다. theme은 대표(첫) 테마.
    const courseThemes = normalizeCourseThemes(c.theme, c.title);
    const stops = orderSpotsByRoute(spotsByCourse.get(c.id) ?? []);
    if (stops.length === 0) continue;

    const intro = {
      id: c.intro_id ?? `${c.id}-intro`,
      name: c.intro_name ?? c.trailhead_name ?? '답사 출발점',
      summary: c.intro_summary ?? '',
      imageUrl: BTS_COVER_IMAGES[c.id] ?? c.intro_image_url ?? c.cover_image_url ?? '',
      translations: lightTranslations(c, 'intro_tr'),
      routePoints: c.intro_route_points,
    } as unknown as HeritagePoint;

    bundles.push({
      course: {
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        region: c.region,
        regionCategory: normalizeRegionCategory(c.region_category, c.region, c.title),
        theme: courseThemes[0],
        themes: courseThemes,
        difficulty:
          c.difficulty === '가벼운 산책' ||
          c.difficulty === '심화 코스' ||
          c.difficulty === '보통 답사'
            ? c.difficulty
            : '보통 답사',
        coverImageUrl: BTS_COVER_IMAGES[c.id] ?? c.cover_image_url,
        totalWalkMinutes: c.total_minutes ?? c.total_walk_minutes ?? 30,
        walkingMinutes: c.walking_minutes ?? undefined,
        totalMinutes: c.total_minutes ?? undefined,
        referenceBook: c.reference_book ?? '',
        trailheadName: c.trailhead_name ?? '',
        trailheadCoords: {
          latitude: c.trailhead_lat,
          longitude: c.trailhead_lng,
        },
        isCustom: true,
        translations: lightCourseTranslations(c),
        address: c.address ?? '',
        stamp: {
          ...(c.stamp_json ?? {}),
          label: c.stamp_json?.label ?? `${c.title} 완주`,
          icon: c.stamp_json?.icon ?? '✦',
          color: c.stamp_json?.color ?? '#2E4739',
          imageUrl: c.stamp_json?.imageUrl ?? c.cover_image_url ?? undefined,
        },
      },
      intro,
      stops,
      routePoints: routePointsFromIntro(intro as { routePoints?: unknown }),
    });
  }

  return bundles;
}

/** 코스 진입 시 대본 등 무거운 필드만 따로 조회한다. */
export async function fetchCourseDetail(
  courseId: string
): Promise<CourseDetail | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const [courseResult, spotResultRaw] = await Promise.all([
    supabase
      .from('courses')
      .select('intro_json')
      .eq('id', courseId)
      .maybeSingle(),
    supabase
      .from('heritage_spots')
      .select(
        'id, scripts_json, walking_interlude_json, audio_urls_json, checklist_json, faqs_json, translations_json'
      )
      .eq('course_id', courseId),
  ]);
  let spotResult: typeof spotResultRaw = spotResultRaw;
  if (isMissingTranslationsColumn(spotResult.error)) {
    spotResult = (await supabase
      .from('heritage_spots')
      .select(
        'id, scripts_json, walking_interlude_json, audio_urls_json, checklist_json, faqs_json'
      )
      .eq('course_id', courseId)) as typeof spotResultRaw;
  }

  if (courseResult.error || spotResult.error) return null;

  const intro =
    (courseResult.data?.intro_json as CourseDetail['intro'] | null) ?? {};
  const spots = (spotResult.data ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      scripts: (r.scripts_json ?? {}) as HeritagePoint['scripts'],
      walkingInterlude:
        (r.walking_interlude_json as HeritagePoint['walkingInterlude']) ??
        undefined,
      audioUrls:
        (r.audio_urls_json as Partial<
          Record<AudioUrlKey, string>
        >) ?? undefined,
      checklist: Array.isArray(r.checklist_json)
        ? (r.checklist_json as HeritagePoint['checklist'])
        : [],
      faqs: Array.isArray(r.faqs_json)
        ? (r.faqs_json as HeritagePoint['faqs'])
        : [],
      translations: (r.translations_json as SpotTranslations | null) ?? undefined,
    };
  });

  return { intro, spots };
}

/** 가벼운 번들에 상세(대본 등)를 합친다. 원본 번들은 건드리지 않는다. */
export function mergeCourseDetail(
  bundle: HeritageCourseBundle,
  detail: CourseDetail
): HeritageCourseBundle {
  const detailById = new Map(detail.spots.map((spot) => [spot.id, spot]));
  const routePoints = routePointsFromIntro(detail.intro);
  return {
    ...bundle,
    intro: {
      ...bundle.intro,
      ...detail.intro,
      // 상세 intro에 없는 필드는 가벼운 번들의 값을 유지한다.
      id: detail.intro.id ?? bundle.intro.id,
      name: detail.intro.name ?? bundle.intro.name,
      imageUrl: detail.intro.imageUrl ?? bundle.intro.imageUrl,
    } as HeritagePoint,
    stops: bundle.stops.map((stop) => {
      const found = detailById.get(stop.id);
      if (!found) return stop;
      return {
        ...stop,
        scripts: found.scripts,
        walkingInterlude: found.walkingInterlude,
        audioUrls: found.audioUrls,
        checklist: found.checklist,
        faqs: found.faqs,
        translations: found.translations ?? stop.translations,
      };
    }),
    routePoints: routePoints.length > 0 ? routePoints : bundle.routePoints,
  };
}

export async function saveRemoteCourse(
  bundle: HeritageCourseBundle,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const { course, intro, stops } = bundle;

  // 번역이 있을 때만 translations_json을 포함한다. 없으면 컬럼을 빼서
  // DB에 이미 저장된 번역을 덮어쓰지 않고, 마이그레이션 전 DB에서도 저장된다.
  const coursePayload: Record<string, unknown> = {
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    region: course.region,
    region_category: course.regionCategory,
    // 복수 테마는 기존 theme 컬럼에 쉼표 구분으로 저장한다.
    theme: course.themes?.length ? course.themes.join(',') : course.theme,
    difficulty: course.difficulty,
    cover_image_url: course.coverImageUrl,
    total_walk_minutes: course.totalMinutes ?? course.totalWalkMinutes,
    reference_book: course.referenceBook,
    trailhead_name: course.trailheadName,
    trailhead_lat: course.trailheadCoords.latitude,
    trailhead_lng: course.trailheadCoords.longitude,
    intro_json: intro,
    stamp_json: course.stamp ?? { label: `${course.title} 완주`, icon: '✦', color: '#2E4739', imageUrl: course.coverImageUrl },
    is_published: true,
    created_by: userId,
  };
  if (course.walkingMinutes != null) coursePayload.walking_minutes = course.walkingMinutes;
  if (course.totalMinutes != null) coursePayload.total_minutes = course.totalMinutes;
  if (course.translations) coursePayload.translations_json = course.translations;
  if (course.address) coursePayload.address = course.address;

  let { error: courseErr } = await supabase.from('courses').upsert(coursePayload);
  if (courseErr && isMissingTranslationsColumn(courseErr)) {
    delete coursePayload.translations_json;
    delete coursePayload.address;
    delete coursePayload.walking_minutes;
    delete coursePayload.total_minutes;
    ({ error: courseErr } = await supabase.from('courses').upsert(coursePayload));
  }
  if (courseErr) {
    return { ok: false, error: courseErr.message };
  }

  const spotPayloads = stops.map((s) => {
    const payload: Record<string, unknown> = {
      id: s.id,
      course_id: course.id,
      order_num: s.order,
      name: s.name,
      hanja: s.hanja,
      designation: s.designation,
      era: s.era,
      lat: s.coords.latitude,
      lng: s.coords.longitude,
      trigger_radius_meters: s.triggerRadiusMeters,
      walk_minutes_from_prev: s.walkMinutesFromPrev,
      summary: s.summary,
      approach_cue: s.approachCue,
      image_url: s.imageUrl,
      image_caption: s.imageCaption,
      aliases: s.aliases,
      scripts_json: s.scripts,
      walking_interlude_json: s.walkingInterlude ?? null,
      checklist_json: s.checklist,
      faqs_json: s.faqs,
      audio_urls_json: s.audioUrls ?? {},
      next_id: s.nextId ?? null,
    };
    if (s.translations) payload.translations_json = s.translations;
    if (s.address) payload.address = s.address;
    return payload;
  });

  let { error: spotsErr } = await supabase
    .from('heritage_spots')
    .upsert(spotPayloads);
  if (spotsErr && isMissingTranslationsColumn(spotsErr)) {
    for (const payload of spotPayloads) { delete payload.translations_json; delete payload.address; }
    ({ error: spotsErr } = await supabase
      .from('heritage_spots')
      .upsert(spotPayloads));
  }
  if (spotsErr) {
    return { ok: false, error: spotsErr.message };
  }

  return { ok: true };
}

export async function deleteRemoteCourse(
  courseId: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const { error } = await supabase.from('courses').delete().eq('id', courseId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export interface RemoteJournalData {
  stamps: Record<string, string>;
  notes: Record<string, string>;
  checkedItems: Record<string, boolean>;
}

export async function fetchUserJournals(
  userId: string
): Promise<RemoteJournalData> {
  const supabase = getSupabase();
  const empty: RemoteJournalData = { stamps: {}, notes: {}, checkedItems: {} };
  if (!supabase) return empty;

  // 스팟마다 한 행이라 스팟 1,000개를 넘기면 스탬프·메모가 잘린다.
  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from('user_journals')
      .select('heritage_id, stamped_at, note, checked_items')
      .eq('user_id', userId)
      .order('heritage_id', { ascending: true })
      .range(from, to)
  );

  if (error || !data) return empty;

  for (const row of data) {
    const hId = row.heritage_id as string;
    if (row.stamped_at) {
      empty.stamps[hId] = row.stamped_at as string;
    }
    if (typeof row.note === 'string' && row.note.length > 0) {
      empty.notes[hId] = row.note;
    }
    if (row.checked_items && typeof row.checked_items === 'object') {
      const map = row.checked_items as Record<string, boolean>;
      for (const [k, v] of Object.entries(map)) {
        if (v) {
          empty.checkedItems[`${hId}:${k}`] = true;
        }
      }
    }
  }

  return empty;
}

export async function upsertUserJournal(params: {
  userId: string;
  heritageId: string;
  stampedAt?: string | null;
  note?: string;
  checkedForHeritage?: Record<string, boolean>;
}): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase.from('user_journals').upsert({
    user_id: params.userId,
    heritage_id: params.heritageId,
    stamped_at: params.stampedAt ?? null,
    note: params.note ?? '',
    checked_items: params.checkedForHeritage ?? {},
    updated_at: new Date().toISOString(),
  });
}

export async function uploadNarrationAudioToStorage(params: {
  courseId: string;
  fileName: string;
  audioBytes: Uint8Array;
  contentType?: string;
}): Promise<{ ok: boolean; publicUrl?: string; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const storagePath = `audio/${params.courseId}/${params.fileName}`;
  const { error: uploadErr } = await supabase.storage
    .from('docent-media')
    .upload(storagePath, params.audioBytes, {
      contentType: params.contentType ?? 'audio/mpeg',
      // 파일 내용이 바뀌면 재생성으로 URL이 같아도 SW가 주기적으로
      // 갱신하므로, CDN·브라우저 캐시는 길게 잡아 egress를 줄인다.
      cacheControl: '31536000',
      upsert: true,
    });

  if (uploadErr) {
    return { ok: false, error: uploadErr.message };
  }

  const { data } = supabase.storage
    .from('docent-media')
    .getPublicUrl(storagePath);

  return { ok: true, publicUrl: data.publicUrl };
}

export async function updateSpotAudioUrls(params: {
  spotId: string;
  audioUrls: Partial<Record<AudioUrlKey, string>>;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const { error } = await supabase
    .from('heritage_spots')
    .update({ audio_urls_json: params.audioUrls })
    .eq('id', params.spotId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export type CoursePlanStatus = 'planned' | 'completed';

export async function fetchUserCoursePlans(
  userId: string
): Promise<Record<string, CoursePlanStatus>> {
  const supabase = getSupabase();
  if (!supabase) return {};

  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from('user_course_plans')
      .select('course_id, status')
      .eq('user_id', userId)
      .order('course_id', { ascending: true })
      .range(from, to)
  );

  if (error || !data) return {};

  const plans: Record<string, CoursePlanStatus> = {};
  for (const row of data) {
    const courseId = row.course_id as string;
    const status = row.status === 'completed' ? 'completed' : 'planned';
    plans[courseId] = status;
  }
  return plans;
}

export async function fetchUserCourseOrders(
  userId: string
): Promise<Record<string, string[]>> {
  const supabase = getSupabase();
  if (!supabase) return {};

  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from('user_course_plans')
      .select('course_id, route_order')
      .eq('user_id', userId)
      .order('course_id', { ascending: true })
      .range(from, to)
  );

  if (error || !data) return {};

  const orders: Record<string, string[]> = {};
  for (const row of data) {
    if (Array.isArray(row.route_order)) {
      orders[row.course_id as string] = row.route_order.filter(
        (id): id is string => typeof id === 'string'
      );
    }
  }
  return orders;
}

export async function upsertUserCourseOrder(params: {
  userId: string;
  courseId: string;
  orderedStopIds: string[];
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const { error } = await supabase.from('user_course_plans').upsert({
    user_id: params.userId,
    course_id: params.courseId,
    status: 'planned',
    route_order: params.orderedStopIds,
    updated_at: new Date().toISOString(),
  });

  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function upsertUserCoursePlan(params: {
  userId: string;
  courseId: string;
  status: CoursePlanStatus;
}): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase.from('user_course_plans').upsert({
    user_id: params.userId,
    course_id: params.courseId,
    status: params.status,
    updated_at: new Date().toISOString(),
  });
}

export async function deleteUserCoursePlan(params: {
  userId: string;
  courseId: string;
}): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase
    .from('user_course_plans')
    .delete()
    .eq('user_id', params.userId)
    .eq('course_id', params.courseId);
}
