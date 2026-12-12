import React from 'react';
import { StyleSheet, View } from 'react-native';
import * as Speech from 'expo-speech';
import { PERSONA_META, SPACE } from '@/constants/theme';
import { Chip } from '@/components/ui';
import { DocentPersona } from '@/types/heritage';

const PERSONA_ORDER: DocentPersona[] = [
  'story',
  'kids',
  'architecture',
  'travelogue',
];

/** 도슨트 페르소나 선택 칩 — 공용 Chip 기반. */
export function PersonaChips({
  value,
  onChange,
  playSampleOnTap = false,
}: {
  value: DocentPersona;
  onChange: (next: DocentPersona) => void;
  compact?: boolean;
  playSampleOnTap?: boolean;
}) {
  const handleSelect = (key: DocentPersona) => {
    onChange(key);
    if (playSampleOnTap) {
      Speech.stop().catch(() => {});
      Speech.speak(PERSONA_META[key].sampleGreeting, {
        language: 'ko-KR',
        rate: 1.0,
      });
    }
  };

  return (
    <View style={styles.row}>
      {PERSONA_ORDER.map((key) => (
        <Chip
          key={key}
          label={PERSONA_META[key].shortLabel}
          icon={PERSONA_META[key].icon}
          selected={value === key}
          onPress={() => handleSelect(key)}
        />
      ))}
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
