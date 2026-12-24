import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import {
  DocentPersona,
  HeritageCourseBundle,
  HeritagePoint,
} from '@/types/heritage';
import { getPersonaScript, getPersonaWalk } from '@/data/courses';
import { getDisplayScript, getDisplayWalk } from '@/i18n/content';
import type { Language } from '@/i18n/types';
import { encodeWavToMp3 } from './mp3Encode';

export type GeminiVoiceName = 'Kore' | 'Charon' | 'Puck' | 'Orus';

export type GeminiTtsErrorCode =
  | 'NO_API_KEY'
  | 'QUOTA_EXCEEDED'
  | 'AUTH_ERROR'
  | 'OTHER';

export class GeminiTtsError extends Error {
  code: GeminiTtsErrorCode;
  status?: number;

  constructor(code: GeminiTtsErrorCode, message: string, status?: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s/g, '');
  const len = clean.length;
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLength = (len * 3) / 4 - padding;
  const bytes = new Uint8Array(byteLength);

  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);

    const triplet = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (p < byteLength) bytes[p++] = (triplet >> 16) & 0xff;
    if (p < byteLength) bytes[p++] = (triplet >> 8) & 0xff;
    if (p < byteLength) bytes[p++] = triplet & 0xff;
  }

  return bytes;
}

function wrapPcmWithWavHeader(pcmBytes: Uint8Array, sampleRate: number): Uint8Array {
  const channels = 1;
  const bitDepth = 16;
  const blockAlign = channels * (bitDepth / 8);
  const byteRate = sampleRate * blockAlign;
  const dataLen = pcmBytes.byteLength;

  const wav = new Uint8Array(44 + dataLen);
  const view = new DataView(wav.buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      wav[offset + i] = str.charCodeAt(i);
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLen, true);

  wav.set(pcmBytes, 44);
  return wav;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;

    const triplet = (b1 << 16) | (b2 << 8) | b3;
    out += BASE64_CHARS[(triplet >> 18) & 0x3f];
    out += BASE64_CHARS[(triplet >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_CHARS[(triplet >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_CHARS[triplet & 0x3f] : '=';
  }
  return out;
}

const LANGUAGE_NAMES: Record<Language, string> = {
  ko: 'Korean',
  en: 'English',
  ja: 'Japanese',
  zh: 'Simplified Chinese',
  fr: 'French',
};

function getPersonaVoiceAndStyle(
  persona: DocentPersona,
  language: Language = 'ko'
): {
  voiceName: GeminiVoiceName;
  styleDirection: string;
} {
  if (language !== 'ko') {
    const voiceName: GeminiVoiceName =
      persona === 'travelogue'
        ? 'Charon'
        : persona === 'kids'
          ? 'Puck'
          : persona === 'architecture'
            ? 'Orus'
            : 'Kore';
    const tone =
      persona === 'kids'
        ? 'a warm, lively storyteller speaking to a child'
        : persona === 'architecture'
          ? 'a clear, trustworthy museum curator'
          : persona === 'travelogue'
            ? 'a calm cultural-documentary narrator'
            : 'a friendly audio docent walking beside the visitor';
    return {
      voiceName,
      styleDirection: `Read the script aloud in ${LANGUAGE_NAMES[language]} as ${tone}, with natural pacing and emotion. Pronounce Korean place names in the way written in the script.`,
    };
  }
  switch (persona) {
    case 'travelogue':
      return {
        voiceName: 'Charon',
        styleDirection:
          '차분하고 깊이 있는 한국 문화다큐멘터리 해설가처럼, 산사를 거닐며 말하듯 자연스러운 호흡과 감정을 담아 낭독하세요.',
      };
    case 'kids':
      return {
        voiceName: 'Puck',
        styleDirection:
          '아이에게 옛날 이야기를 들려주는 다정하고 생동감 있는 선생님처럼 따뜻하게 낭독하세요.',
      };
    case 'architecture':
      return {
        voiceName: 'Orus',
        styleDirection:
          '박물관 전문 큐레이터처럼 또렷하고 신뢰감 있으며 차분한 톤으로 낭독하세요.',
      };
    case 'story':
    default:
      return {
        voiceName: 'Kore',
        styleDirection:
          '현장에서 여행자에게 곁에서 들려주는 다정한 한국어 오디오 도슨트처럼 자연스럽고 편안하게 낭독하세요.',
      };
  }
}

const webAudioCache = new Map<string, string>();

export function getSpeechCacheKey(
  cacheId: string,
  persona: DocentPersona,
  language: Language = 'ko'
): string {
  const { voiceName } = getPersonaVoiceAndStyle(persona, language);
  // 한국어는 기존 캐시 키를 유지하고, 외국어 음성만 언어 접미사로 분리한다.
  const suffix = language === 'ko' ? '' : `_${language}`;
  return `docent_tts_v1_${cacheId}_${persona}_${voiceName}${suffix}.mp3`;
}

export function isGeminiSpeechCached(
  cacheId: string,
  persona: DocentPersona,
  language: Language = 'ko'
): boolean {
  const cacheKey = getSpeechCacheKey(cacheId, persona, language);
  if (Platform.OS === 'web') {
    return webAudioCache.has(cacheKey);
  }
  const cachedFile = new File(Paths.cache, cacheKey);
  return cachedFile.exists && (cachedFile.size ?? 0) > 44;
}

/**
 * 투어 플레이에서 바로 재생할 수 있는 준비된 음성 데이터가 있는지 판정한다.
 * 클라우드 음성·기기 캐시가 있을 때만 true다. Gemini 키로 새로 생성할 수
 * 있는지는 세지 않는다(TTS 데이터가 없는 코스는 비활성으로 표시해야 한다).
 * 기기 기본 TTS 폴백도 준비된 음성 데이터로 세지 않는다.
 * 대본 상세가 아직 안 실린 가벼운 번들이면 음성 URL도 함께 비어 있어
 * 판정을 미루도록 null을 돌려준다(로딩 중 비활성으로 오표시 방지).
 */
export function hasPlayableNarrationAudio(
  point: HeritagePoint,
  persona: DocentPersona,
  language: Language
): boolean | null {
  const hasScript = Object.values(point.scripts ?? {}).some((script) =>
    script?.body?.trim()
  );
  if (!hasScript) return null;

  // speakHeritage와 같은 규칙: 번역 본문이 있을 때만 언어별 음성을 찾고,
  // 번역이 없으면 한국어 음성으로 폴백한다.
  const translated =
    language !== 'ko' && getDisplayScript(point, persona).translated;
  const audioKey = translated ? `${persona}_${language}` : persona;
  if (
    point.audioUrls?.[audioKey as keyof typeof point.audioUrls]?.trim()
  ) {
    return true;
  }

  const cacheId = translated ? `${point.id}_${language}` : point.id;
  if (isGeminiSpeechCached(cacheId, persona, translated ? language : 'ko')) {
    return true;
  }

  return false;
}

export interface CourseAudioTask {
  cacheId: string;
  title: string;
  body: string;
  language: Language;
}

export function getCourseAudioTasks(
  bundle: HeritageCourseBundle,
  persona: DocentPersona,
  language: Language = 'ko'
): CourseAudioTask[] {
  const points = [bundle.intro, ...bundle.stops];
  const mainTasks: CourseAudioTask[] = [];
  const walkTasks: CourseAudioTask[] = [];

  // Prioritize main spot narrations before walking interludes so Free Tier limits cover all spots first
  for (const point of points) {
    const script = getPersonaScript(point, persona);
    const { body: displayBody, translated: hasTranslation } =
      getDisplayScript(point, persona);
    const translated = language !== 'ko' && hasTranslation;
    mainTasks.push({
      cacheId: translated ? `${point.id}_${language}` : point.id,
      title: `${point.name}. ${script.title}`,
      body: translated ? displayBody : script.body,
      language: translated ? language : 'ko',
    });
    const walk = getPersonaWalk(point, persona);
    if (walk) {
      const { body: displayWalkBody, translated: walkHasTranslation } =
        getDisplayWalk(point, persona);
      const walkTranslated = language !== 'ko' && walkHasTranslation;
      walkTasks.push({
        cacheId: walkTranslated
          ? `${point.id}_walk_${persona}_${language}`
          : `${point.id}_walk_${persona}`,
        title: walk.title,
        body: walkTranslated ? displayWalkBody : walk.body,
        language: walkTranslated ? language : 'ko',
      });
    }
  }
  return [...mainTasks, ...walkTasks];
}

export function getCourseCachedStats(
  bundle: HeritageCourseBundle,
  persona: DocentPersona,
  language: Language = 'ko'
): { cachedCount: number; totalCount: number } {
  const tasks = getCourseAudioTasks(bundle, persona, language);
  let cachedCount = 0;
  for (const t of tasks) {
    if (isGeminiSpeechCached(t.cacheId, persona, t.language)) {
      cachedCount += 1;
    }
  }
  return { cachedCount, totalCount: tasks.length };
}

export async function downloadCourseNarration(params: {
  bundle: HeritageCourseBundle;
  persona: DocentPersona;
  language?: Language;
  apiKey: string;
  onProgress?: (progress: {
    completed: number;
    succeeded: number;
    failed: number;
    total: number;
  }) => void;
  shouldCancel?: () => boolean;
}): Promise<{
  completed: number;
  succeeded: number;
  total: number;
  failed: number;
  quotaExhausted: boolean;
}> {
  const { bundle, persona, language = 'ko', apiKey, onProgress, shouldCancel } = params;
  const tasks = getCourseAudioTasks(bundle, persona, language);
  let completed = 0;
  let succeeded = 0;
  let failed = 0;
  let quotaExhausted = false;

  for (const task of tasks) {
    if (shouldCancel?.()) break;

    if (isGeminiSpeechCached(task.cacheId, persona, task.language)) {
      succeeded += 1;
      completed += 1;
      onProgress?.({ completed, succeeded, failed, total: tasks.length });
      continue;
    }

    try {
      await getOrCreateGeminiSpeechUri({
        cacheId: task.cacheId,
        title: task.title,
        body: task.body,
        persona,
        language: task.language,
        apiKey,
      });
      succeeded += 1;
      completed += 1;
      onProgress?.({ completed, succeeded, failed, total: tasks.length });

      // Gentle pacing to avoid tripping per-minute rate limits
      await new Promise((resolve) => setTimeout(resolve, 900));
    } catch (err) {
      failed += 1;
      completed += 1;
      onProgress?.({ completed, succeeded, failed, total: tasks.length });
      if (err instanceof GeminiTtsError && err.code === 'QUOTA_EXCEEDED') {
        quotaExhausted = true;
        break;
      }
      if (err instanceof GeminiTtsError && err.code === 'AUTH_ERROR') {
        break;
      }
    }
  }

  return { completed, succeeded, total: tasks.length, failed, quotaExhausted };
}

export async function generateGeminiSpeech(params: {
  cacheId: string;
  title: string;
  body: string;
  persona: DocentPersona;
  language?: Language;
  apiKey: string;
}): Promise<{ uri: string; audioBytes: Uint8Array; contentType: string }> {
  const { cacheId, body, persona, language = 'ko', apiKey } = params;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new GeminiTtsError('NO_API_KEY', 'API 키가 없습니다.');
  }

  const { voiceName, styleDirection } = getPersonaVoiceAndStyle(persona, language);
  const cacheKey = getSpeechCacheKey(cacheId, persona, language);

  // Return cached audio on web immediately without calling Gemini
  if (Platform.OS === 'web') {
    const cached = webAudioCache.get(cacheKey);
    if (cached) {
      return { uri: cached, audioBytes: base64ToUint8Array(cached), contentType: 'audio/mpeg' };
    }
  }

  const promptText =
    language === 'ko'
      ? `${styleDirection}\n` +
        `지시문은 읽지 말고 아래 원고만 자연스럽게 읽어 주세요.\n\n` +
        body
      : `${styleDirection}\n` +
        `Do not read these instructions; read only the script below.\n\n` +
        body;

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  // 응답이 오지 않으면 로딩 상태로 고착되므로 30초에서 끊고
  // 호출 쪽 기기 음성 폴백으로 넘긴다.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: promptText }],
          },
        ],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName,
              },
            },
          },
        },
      }),
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    if (response.status === 429) {
      throw new GeminiTtsError(
        'QUOTA_EXCEEDED',
        'Gemini TTS 무료 티어 일일/분당 한도를 초과했습니다.',
        429
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new GeminiTtsError(
        'AUTH_ERROR',
        'Gemini API 키 인증에 실패했습니다.',
        response.status
      );
    }
    throw new GeminiTtsError(
      'OTHER',
      `Gemini TTS 오류 (${response.status}): ${errText.slice(0, 100)}`,
      response.status
    );
  }

  const json = (await response.json()) as {
    candidates?: {
      content?: {
        parts?: {
          inlineData?: { mimeType?: string; data?: string };
        }[];
      };
    }[];
  };

  const inline = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data)
    ?.inlineData;

  if (!inline?.data) {
    throw new GeminiTtsError('OTHER', 'Gemini TTS 응답에 오디오 데이터가 없습니다.');
  }

  const mime = (inline.mimeType ?? '').toLowerCase();
  const rawBytes = base64ToUint8Array(inline.data);

  let wavBytes: Uint8Array;
  if (mime.includes('wav')) {
    wavBytes = rawBytes;
  } else {
    const rateMatch = mime.match(/rate=(\d+)/);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    wavBytes = wrapPcmWithWavHeader(rawBytes, sampleRate);
  }

  // wav 원본은 egress가 커서 mp3로 바꿔 캐시·업로드한다.
  // 변환 실패 시에만 wav 원본을 쓴다(재생 자체는 막지 않는다).
  const mp3Bytes = await encodeWavToMp3(wavBytes);
  const audioBytes = mp3Bytes ?? wavBytes;
  const contentType = mp3Bytes ? 'audio/mpeg' : 'audio/wav';

  if (Platform.OS === 'web') {
    const dataUri = `data:${contentType};base64,${uint8ArrayToBase64(audioBytes)}`;
    webAudioCache.set(cacheKey, dataUri);
    return { uri: dataUri, audioBytes, contentType };
  }

  const targetFile = new File(Paths.cache, cacheKey);
  targetFile.create({ overwrite: true });
  await targetFile.write(audioBytes);
  return { uri: targetFile.uri, audioBytes, contentType };
}

export async function getOrCreateGeminiSpeechUri(params: {
  cacheId: string;
  title: string;
  body: string;
  persona: DocentPersona;
  language?: Language;
  apiKey: string;
}): Promise<string> {
  const { cacheId, persona, language = 'ko' } = params;
  const cacheKey = getSpeechCacheKey(cacheId, persona, language);

  // Return cached audio immediately if available
  if (Platform.OS === 'web') {
    const cached = webAudioCache.get(cacheKey);
    if (cached) return cached;
  } else {
    const cachedFile = new File(Paths.cache, cacheKey);
    if (cachedFile.exists && (cachedFile.size ?? 0) > 44) {
      return cachedFile.uri;
    }
  }

  const { uri } = await generateGeminiSpeech(params);
  return uri;
}

export async function getOrCreateGeminiNarrationUri(params: {
  heritage: HeritagePoint;
  persona: DocentPersona;
  apiKey: string;
}): Promise<string> {
  const { heritage, persona, apiKey } = params;
  const script = getPersonaScript(heritage, persona);
  return getOrCreateGeminiSpeechUri({
    cacheId: heritage.id,
    title: `${heritage.name}. ${script.title}`,
    body: script.body,
    persona,
    apiKey,
  });
}
