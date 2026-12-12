import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TRANSLATIONS } from './translations';
import {
  DEFAULT_LANGUAGE,
  isLanguage,
  LANGUAGE_STORAGE_KEY,
  type Language,
} from './types';

export {
  LANGUAGE_OPTIONS,
  LANGUAGES,
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  isLanguage,
  type Language,
} from './types';

export type TranslateParams = Record<string, string | number>;
export type Translate = (source: string, params?: TranslateParams) => string;

// 한국어 원문을 키로 번역을 찾는다. 사전에 없으면 원문 그대로(한국어 폴백).
// {name} 형태 자리표시자는 params로 채운다. 번역문에도 같은 자리표시자를 쓴다.
export function translate(
  language: Language,
  source: string,
  params?: TranslateParams,
): string {
  const template =
    language === 'ko' ? source : (TRANSLATIONS[source]?.[language] ?? source);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  );
}

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translate;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  t: (source, params) => translate(DEFAULT_LANGUAGE, source, params),
});

// 웹에서는 localStorage를 동기적으로 읽어 첫 화면부터 저장된 언어로 뜬다.
function readStoredLanguageSync(): Language {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguage(saved)) return saved;
    }
  } catch {
    // 접근 불가 환경은 기본값
  }
  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readStoredLanguageSync);

  // 네이티브(및 웹 동기 읽기가 비었던 경우) 저장값을 비동기로 복원한다.
  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)
      .then((saved) => {
        if (!cancelled && isLanguage(saved)) {
          setLanguageState((prev) => (prev === saved ? prev : saved));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
      }
    } catch {
      // 저장 실패해도 화면 전환은 유지
    }
    AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, next).catch(() => {});
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      t: (source, params) => translate(language, source, params),
    }),
    [language, setLanguage],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

// 컴포넌트에서 const t = useT(); t('홈') 형태로 쓴다.
export function useT(): Translate {
  return useContext(LanguageContext).t;
}
