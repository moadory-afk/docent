import { getSupabase } from '@/services/supabaseClient';
import {
  CourseRegionCategory,
  CourseStamp,
  CourseTheme,
  DocentPersona,
  HeritageCourseBundle,
  HeritagePoint,
  HeritageRoutePoint,
} from '@/types/heritage';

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
  reference_book: string;
  trailhead_name: string;
  trailhead_lat: number;
  trailhead_lng: number;
  intro_json: HeritagePoint;
  stamp_json: CourseStamp | null;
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
  scripts_json: HeritagePoint['scripts'];
  walking_interlude_json: HeritagePoint['walkingInterlude'] | null;
  checklist_json: HeritagePoint['checklist'];
  faqs_json: HeritagePoint['faqs'];
  audio_urls_json: Partial<Record<DocentPersona | 'walk', string>> | null;
  next_id: string | null;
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

export async function fetchRemoteCourses(): Promise<HeritageCourseBundle[]> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error(
      'Supabase가 설정되지 않았습니다. EXPO_PUBLIC_SUPABASE_URL과 EXPO_PUBLIC_SUPABASE_ANON_KEY를 확인해 주세요.'
    );
  }

  const { data: courseRows, error: courseErr } = await supabase
    .from('courses')
    .select('*')
    .eq('is_published', true)
    .order('created_at', { ascending: true });

  if (courseErr) {
    throw new Error(`courses 조회 실패: ${courseErr.message}`);
  }
  if (!courseRows || courseRows.length === 0) {
    return [];
  }

  const { data: spotRows, error: spotErr } = await supabase
    .from('heritage_spots')
    .select('*')
    .order('order_num', { ascending: true });

  if (spotErr) {
    throw new Error(`heritage_spots 조회 실패: ${spotErr.message}`);
  }
  if (!spotRows) {
    throw new Error('heritage_spots 조회 결과가 없습니다.');
  }

  const spotsByCourse = new Map<string, HeritagePoint[]>();
  for (const row of spotRows as SpotRow[]) {
    const point: HeritagePoint = {
      id: row.id,
      order: row.order_num,
      name: row.name,
      hanja: row.hanja ?? '',
      designation: row.designation ?? '',
      era: row.era ?? '',
      coords: { latitude: row.lat, longitude: row.lng },
      triggerRadiusMeters: row.trigger_radius_meters ?? 40,
      walkMinutesFromPrev: row.walk_minutes_from_prev ?? 3,
      summary: row.summary ?? '',
      approachCue: row.approach_cue ?? '',
      imageUrl: row.image_url ?? '',
      imageCaption: row.image_caption ?? '',
      aliases: Array.isArray(row.aliases) ? row.aliases : [],
      scripts: row.scripts_json,
      audioUrls: row.audio_urls_json ?? undefined,
      walkingInterlude: row.walking_interlude_json ?? undefined,
      checklist: Array.isArray(row.checklist_json) ? row.checklist_json : [],
      faqs: Array.isArray(row.faqs_json) ? row.faqs_json : [],
      nextId: row.next_id ?? undefined,
    };

    const arr = spotsByCourse.get(row.course_id) ?? [];
    arr.push(point);
    spotsByCourse.set(row.course_id, arr);
  }

  const routePointsFromIntro = (intro: HeritagePoint | undefined): HeritageRoutePoint[] => {
    const raw = (intro as HeritagePoint & { routePoints?: unknown })?.routePoints;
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
      }];
    });
  };

  const bundles: HeritageCourseBundle[] = [];
  for (const c of courseRows as CourseRow[]) {
    const stops = orderSpotsByRoute(spotsByCourse.get(c.id) ?? []);
    if (stops.length === 0) continue;

    bundles.push({
      course: {
        id: c.id,
        title: c.title,
        subtitle: c.subtitle,
        region: c.region,
        regionCategory: (c.region_category as CourseRegionCategory) || '기타',
        theme: (c.theme as CourseTheme) || '산사·불교',
        difficulty:
          c.difficulty === '가벼운 산책' ||
          c.difficulty === '심화 코스' ||
          c.difficulty === '보통 답사'
            ? c.difficulty
            : '보통 답사',
        coverImageUrl: c.cover_image_url,
        totalWalkMinutes: c.total_walk_minutes ?? 30,
        referenceBook: c.reference_book ?? '',
        trailheadName: c.trailhead_name ?? '',
        trailheadCoords: {
          latitude: c.trailhead_lat,
          longitude: c.trailhead_lng,
        },
        isCustom: true,
        stamp: {
          ...(c.stamp_json ?? {}),
          label: c.stamp_json?.label ?? `${c.title} 완주`,
          icon: c.stamp_json?.icon ?? '✦',
          color: c.stamp_json?.color ?? '#2E4739',
          imageUrl: c.stamp_json?.imageUrl ?? c.cover_image_url ?? undefined,
        },
      },
      intro: c.intro_json,
      stops,
      routePoints: routePointsFromIntro(c.intro_json),
    });
  }

  return bundles;
}

export async function saveRemoteCourse(
  bundle: HeritageCourseBundle,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const { course, intro, stops } = bundle;

  const { error: courseErr } = await supabase.from('courses').upsert({
    id: course.id,
    title: course.title,
    subtitle: course.subtitle,
    region: course.region,
    region_category: course.regionCategory,
    theme: course.theme,
    difficulty: course.difficulty,
    cover_image_url: course.coverImageUrl,
    total_walk_minutes: course.totalWalkMinutes,
    reference_book: course.referenceBook,
    trailhead_name: course.trailheadName,
    trailhead_lat: course.trailheadCoords.latitude,
    trailhead_lng: course.trailheadCoords.longitude,
    intro_json: intro,
    stamp_json: course.stamp ?? { label: `${course.title} 완주`, icon: '✦', color: '#2E4739', imageUrl: course.coverImageUrl },
    is_published: true,
    created_by: userId,
  });

  if (courseErr) {
    return { ok: false, error: courseErr.message };
  }

  const spotPayloads = stops.map((s) => ({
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
  }));

  const { error: spotsErr } = await supabase
    .from('heritage_spots')
    .upsert(spotPayloads);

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

  const { data, error } = await supabase
    .from('user_journals')
    .select('heritage_id, stamped_at, note, checked_items')
    .eq('user_id', userId);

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
  wavBytes: Uint8Array;
}): Promise<{ ok: boolean; publicUrl?: string; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase가 설정되지 않았습니다.' };

  const storagePath = `audio/${params.courseId}/${params.fileName}`;
  const { error: uploadErr } = await supabase.storage
    .from('docent-media')
    .upload(storagePath, params.wavBytes, {
      contentType: 'audio/wav',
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
  audioUrls: Partial<Record<DocentPersona | 'walk', string>>;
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

  const { data, error } = await supabase
    .from('user_course_plans')
    .select('course_id, status')
    .eq('user_id', userId);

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

  const { data, error } = await supabase
    .from('user_course_plans')
    .select('course_id, route_order')
    .eq('user_id', userId);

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
