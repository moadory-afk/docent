import type {
  CourseInfo,
  HeritageCourseBundle,
  HeritagePoint,
  HeritageRoutePoint,
} from '@/types/heritage';
import type { Language } from './types';

// DB에 저장된 콘텐츠 번역(translations_json)을 표시용으로 입힌다.
// 한국어 원본 필드는 건드리지 않고 복사본만 바꾸므로, 번역이 없는
// 필드·언어는 한국어 원문으로 폴백한다. 해설·이동 본문 번역은
// displayScriptBodies/displayWalkingBodies(표시 전용)에 담아,
// 음성 생성 원문(scripts.body)은 한국어로 유지한다.
function pick(value: string | undefined, fallback: string): string {
  return value && value.trim() ? value : fallback;
}

export function localizePoint(point: HeritagePoint, language: Language): HeritagePoint {
  if (language === 'ko') return point;
  const tr = point.translations?.[language];
  if (!tr) return point;
  const scripts = { ...point.scripts };
  if (tr.scriptTitles) {
    for (const [persona, title] of Object.entries(tr.scriptTitles)) {
      const key = persona as keyof typeof scripts;
      if (scripts[key] && title?.trim()) {
        scripts[key] = { ...scripts[key], title };
      }
    }
  }
  return {
    ...point,
    name: pick(tr.name, point.name),
    address: pick(tr.address, point.address ?? ''),
    designation: pick(tr.designation, point.designation),
    era: pick(tr.era, point.era),
    summary: pick(tr.summary, point.summary),
    approachCue: pick(tr.approachCue, point.approachCue),
    imageCaption: pick(tr.imageCaption, point.imageCaption),
    aliases: tr.aliases?.length ? tr.aliases : point.aliases,
    checklist: point.checklist.map((item, i) => ({
      ...item,
      text: pick(tr.checklist?.[i], item.text),
    })),
    faqs: point.faqs.map((faq, i) => ({
      ...faq,
      question: pick(tr.faqs?.[i]?.question, faq.question),
      answer: pick(tr.faqs?.[i]?.answer, faq.answer),
    })),
    scripts,
    displayScriptBodies: tr.scriptBodies,
    displayWalkingBodies: tr.walkingBodies,
    walkingInterlude: point.walkingInterlude
      ? {
          ...point.walkingInterlude,
          title: pick(tr.walkingTitle, point.walkingInterlude.title),
        }
      : point.walkingInterlude,
  };
}

export function localizeCourse(course: CourseInfo, language: Language): CourseInfo {
  if (language === 'ko') return course;
  const tr = course.translations?.[language];
  if (!tr) return course;
  return {
    ...course,
    title: pick(tr.title, course.title),
    address: pick(tr.address, course.address ?? ''),
    subtitle: pick(tr.subtitle, course.subtitle),
    region: pick(tr.region, course.region),
    // regionCategory/theme/difficulty는 분류 키라 한국어 원본을 유지한다.
    // 표시 라벨은 UI 사전 t()가 번역하고, 탐색 필터 비교도 원본 키로 한다.
    referenceBook: pick(tr.referenceBook, course.referenceBook),
    trailheadName: pick(tr.trailheadName, course.trailheadName),
    stamp: course.stamp
      ? { ...course.stamp, label: pick(tr.stampLabel, course.stamp.label) }
      : course.stamp,
  };
}

export function localizeRoutePoint(
  point: HeritageRoutePoint,
  language: Language
): HeritageRoutePoint {
  if (language === 'ko') return point;
  const tr = point.translations?.[language];
  if (!tr) return point;
  return {
    ...point,
    label: pick(tr.label, point.label),
    note: pick(tr.note, point.note ?? ''),
  };
}

export function localizeBundle(
  bundle: HeritageCourseBundle,
  language: Language
): HeritageCourseBundle {
  if (language === 'ko') return bundle;
  return {
    ...bundle,
    course: localizeCourse(bundle.course, language),
    intro: localizePoint(bundle.intro, language),
    stops: bundle.stops.map((stop) => localizePoint(stop, language)),
    routePoints: bundle.routePoints?.map((point) =>
      localizeRoutePoint(point, language)
    ),
  };
}

const PERSONA_FALLBACK = ['story', 'kids', 'architecture', 'travelogue'] as const;

/** 설정 언어 해설 본문. 번역이 없으면 한국어 원문. 페르소나 폴백은 getPersonaScript와 동일. */
export function getDisplayScriptBody(
  point: HeritagePoint,
  persona: (typeof PERSONA_FALLBACK)[number]
): string {
  const order = [persona, ...PERSONA_FALLBACK.filter((p) => p !== persona)];
  for (const key of order) {
    if (point.scripts?.[key]?.body?.trim()) {
      return point.displayScriptBodies?.[key]?.trim() || point.scripts[key].body;
    }
  }
  return point.scripts?.[persona]?.body ?? '';
}

/** 설정 언어 이동 멘트 본문. 번역이 없으면 한국어 원문. */
export function getDisplayWalkBody(
  point: HeritagePoint,
  persona: (typeof PERSONA_FALLBACK)[number]
): string {
  const walk = point.walkingInterlude;
  if (!walk) return '';
  if (walk.personas?.[persona]?.body?.trim()) {
    return point.displayWalkingBodies?.[persona]?.trim() || walk.personas[persona].body;
  }
  return point.displayWalkingBodies?.story?.trim() || walk.body || '';
}

const DURATION_TEMPLATES: Record<Language, (min: number, sec: number) => string> = {
  ko: (m, s) => `약 ${m ? `${m}분` : ''}${m && s ? ' ' : ''}${s ? `${s}초` : ''}`,
  en: (m, s) => `about ${m ? `${m} min` : ''}${m && s ? ' ' : ''}${s ? `${s} sec` : ''}`,
  ja: (m, s) => `約${m ? `${m}分` : ''}${s ? `${s}秒` : ''}`,
  zh: (m, s) => `约${m ? `${m}分钟` : ''}${s ? `${s}秒` : ''}`,
  fr: (m, s) => `environ ${m ? `${m} min` : ''}${m && s ? ' ' : ''}${s ? `${s} s` : ''}`,
};

/** DB의 한국어 소요시간 표기("약 1분 30초")를 설정 언어로 바꿔 표시한다. */
export function formatDurationLabel(label: string, language: Language): string {
  if (!label || language === 'ko') return label;
  const min = label.match(/(\d+)\s*분/);
  const sec = label.match(/(\d+)\s*초/);
  if (!min && !sec) return label;
  return DURATION_TEMPLATES[language](
    min ? Number(min[1]) : 0,
    sec ? Number(sec[1]) : 0
  );
}
