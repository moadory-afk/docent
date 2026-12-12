import React from 'react';
import { StyleSheet, View } from 'react-native';
import * as Speech from 'expo-speech';
import { PERSONA_META, SPACE } from '@/constants/theme';
import { Chip } from '@/components/ui';
import { PERSONA_ORDER } from '@/data/courses';
import { DocentPersona } from '@/types/heritage';
import { useLanguage, type Language } from '@/i18n';

const SPEECH_LOCALE: Record<Language, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
  fr: 'fr-FR',
};

/** 도슨트 페르소나 선택 칩 — 공용 Chip 기반. */
export function PersonaChips({
  value,
  onChange,
  playSampleOnTap = false,
  availablePersonas,
}: {
  value: DocentPersona;
  onChange: (next: DocentPersona) => void;
  compact?: boolean;
  playSampleOnTap?: boolean;
  /** 실제 해설 데이터가 있는 종류만. 없으면 전부 사용 가능으로 본다. */
  availablePersonas?: DocentPersona[];
}) {
  const { language, t } = useLanguage();
  const handleSelect = (key: DocentPersona) => {
    onChange(key);
    if (playSampleOnTap) {
      Speech.stop().catch(() => {});
      Speech.speak(t(PERSONA_META[key].sampleGreeting), {
        language: SPEECH_LOCALE[language],
        rate: 1.0,
      });
    }
  };

  return (
    <View style={styles.row}>
      {PERSONA_ORDER.map((key) => {
        const disabled =
          availablePersonas !== undefined && !availablePersonas.includes(key);
        return (
          <Chip
            key={key}
            label={t(PERSONA_META[key].shortLabel)}
            icon={PERSONA_META[key].icon}
            selected={value === key}
            disabled={disabled}
            disabledReason={disabled ? t('준비 중') : undefined}
            onPress={() => handleSelect(key)}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
});
