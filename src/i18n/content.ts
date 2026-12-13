import type {
  CourseInfo,
  HeritageCourseBundle,
  HeritagePoint,
  HeritageRoutePoint,
} from '@/types/heritage';
import type { Language } from './types';

// DB에 저장된 콘텐츠 번역(translations_json)을 표시용으로 입힌다.
// 한국어 원본 필드는 건드리지 않고 복사본만 바꾸므로, 번역이 없는
// 필드·언어는 한국어 원문으로 폴백한다. 해설 대본 본문(scripts.body)과
// 이동 멘트 본문은 음성 해설 원문이라 번역 표시 대상에서 제외한다.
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
    regionCategory: pick(
      tr.regionCategory,
      course.regionCategory
    ) as CourseInfo['regionCategory'],
    theme: pick(tr.theme, course.theme) as CourseInfo['theme'],
    difficulty: pick(tr.difficulty, course.difficulty) as CourseInfo['difficulty'],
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
