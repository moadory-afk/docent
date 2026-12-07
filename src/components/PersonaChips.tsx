import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Speech from 'expo-speech';
import { PERSONA_META, THEME } from '@/constants/theme';
import { DocentPersona } from '@/types/heritage';

interface PersonaChipsProps {
  value: DocentPersona;
  onChange: (next: DocentPersona) => void;
  compact?: boolean;
  playSampleOnTap?: boolean;
}

const PERSONA_ORDER: DocentPersona[] = [
  'story',
  'kids',
  'architecture',
  'travelogue',
];

export function PersonaChips({
  value,
  onChange,
  compact,
  playSampleOnTap = false,
}: PersonaChipsProps) {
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
      {PERSONA_ORDER.map((key) => {
        const active = value === key;
        const meta = PERSONA_META[key];
        const isTravelogue = key === 'travelogue';
        return (
          <Pressable
            key={key}
            onPress={() => handleSelect(key)}
            style={[
              styles.chip,
              compact && styles.chipCompact,
              isTravelogue && !active && styles.chipHighlight,
              active && (isTravelogue ? styles.chipTravelogueActive : styles.chipActive),
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                isTravelogue && !active && styles.labelHighlight,
                active && styles.labelActive,
              ]}
            >
              {meta.shortLabel}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
  },
  chip: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.cardWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipCompact: {
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  chipHighlight: {
    backgroundColor: THEME.goldSoft,
    borderColor: THEME.gold,
  },
  chipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  chipTravelogueActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  labelHighlight: {
    color: THEME.accent,
  },
  labelActive: {
    color: '#FFFFFF',
  },
});
