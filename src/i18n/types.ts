// 화면 문구(UI 껍데기) 다국어 체계.
// 언어 코드는 표준 ISO 639-1(ko/en/ja/zh/fr)을 쓴다. 나중에 TTS 스튜디오에서
// 언어별 해설 데이터를 붙일 때도 이 코드를 그대로 키로 사용할 수 있게 한다.
// 해설 대본·코스 데이터 자체는 번역 대상이 아니다.
export type Language = 'ko' | 'en' | 'ja' | 'zh' | 'fr';

export const LANGUAGES: readonly Language[] = ['ko', 'en', 'ja', 'zh', 'fr'];

// 설정 화면 표시용 — 각 언어를 그 언어의 표기로 보여준다.
export const LANGUAGE_OPTIONS: readonly { code: Language; label: string; englishLabel: string }[] = [
  { code: 'ko', label: '한국어', englishLabel: 'Korean' },
  { code: 'en', label: 'English', englishLabel: 'English' },
  { code: 'ja', label: '日本語', englishLabel: 'Japanese' },
  { code: 'zh', label: '中文', englishLabel: 'Chinese' },
  { code: 'fr', label: 'Français', englishLabel: 'French' },
];

export const DEFAULT_LANGUAGE: Language = 'ko';
export const LANGUAGE_STORAGE_KEY = 'docent-language';

export function isLanguage(value: unknown): value is Language {
  return value === 'ko' || value === 'en' || value === 'ja' || value === 'zh' || value === 'fr';
}

// 번역 사전 한 조각: 한국어 원문 → 언어별 번역.
// 원문 자체가 키라 사전에 없으면 한국어로 폴백한다.
export type TranslationEntry = Partial<Record<Exclude<Language, 'ko'>, string>>;
export type TranslationDict = Record<string, TranslationEntry>;
