import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, PERSONA_META, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { getPersonaScript } from '@/data/courses';
import { isGeminiSpeechCached } from '@/services/narrationTts';
import { DocentPersona, HeritagePoint } from '@/types/heritage';
import { useLanguage, useT } from '@/i18n';
import { formatDurationLabel } from '@/i18n/content';

interface AudioGuideBarProps {
  heritage: HeritagePoint;
  persona: DocentPersona;
  speechRate: number;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  onCycleRate: () => void;
}

export function AudioGuideBar({
  heritage,
  persona,
  speechRate,
  isSpeaking,
  onToggleSpeak,
  onCycleRate,
}: AudioGuideBarProps) {
  const { speechError, audioLoadingId, narrationSource } = useDocent();
  const t = useT();
  const { language } = useLanguage();
  const isLoading = audioLoadingId === heritage.id;
  const active = isSpeaking || isLoading;
  // 저장됨 표시는 설정 언어 음성 기준. 한국어 캐시만 있는데 외국어
  // 화면에서 저장됨으로 보이면 안 된다.
  const isCached =
    language === 'ko'
      ? isGeminiSpeechCached(heritage.id, persona)
      : isGeminiSpeechCached(`${heritage.id}_${language}`, persona, language);
  const script = getPersonaScript(heritage, persona);

  const statusText = isLoading
    ? t('AI 성우 나레이션을 만들고 있어요')
    : isSpeaking
      ? narrationSource === 'ai'
        ? t('AI 성우 나레이션 재생 중')
        : t('기기 음성으로 재생 중')
      : script.title;

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <Pressable
          onPress={onToggleSpeak}
          accessibilityRole="button"
          accessibilityLabel={isLoading ? t('나레이션 생성 취소') : isSpeaking ? t('음성 멈추기') : t('도슨트 듣기')}
          style={({ pressed }) => [styles.playButton, active && styles.stopButton, pressed && styles.pressed]}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={THEME.onPrimary} />
          ) : (
            <Ionicons
              name={isSpeaking ? 'stop' : 'play'}
              size={18}
              color={THEME.onPrimary}
            />
          )}
          <Text style={styles.playText}>
            {isLoading ? t('취소') : isSpeaking ? t('음성 멈추기') : t('도슨트 듣기')}
          </Text>
        </Pressable>

        <View style={styles.meta}>
          <View style={styles.metaTopRow}>
            <Text style={styles.metaTitle} numberOfLines={1}>
              {t(PERSONA_META[persona].label)} · {formatDurationLabel(script.durationLabel, language)}
            </Text>
            {isCached ? (
              <View style={styles.cachedPill}>
                <Text style={styles.cachedPillText}>{t('저장됨')}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.metaSub} numberOfLines={1}>
            {statusText}
          </Text>
        </View>

        <Pressable
          onPress={onCycleRate}
          accessibilityRole="button"
          accessibilityLabel={t('재생 속도 {rate}배, 눌러서 변경', { rate: speechRate.toFixed(1) })}
          style={({ pressed }) => [styles.ratePill, pressed && styles.pressed]}
        >
          <Text style={styles.rateText}>{speechRate.toFixed(1)}x</Text>
        </Pressable>
      </View>


      {speechError ? (
        <Text style={styles.errorText}>{speechError}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: SPACE.sm },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.lg,
    padding: SPACE.md,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.primary,
    minHeight: 48,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.md,
  },
  stopButton: { backgroundColor: THEME.accent },
  playText: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.onPrimary },
  meta: { flex: 1, gap: 2 },
  metaTopRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  cachedPill: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  cachedPillText: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.primary },
  metaTitle: { ...TYPE.caption, fontWeight: '600', fontFamily: FONT.sans, color: THEME.primary },
  metaSub: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  ratePill: {
    minWidth: 52,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  rateText: { ...TYPE.record, fontFamily: FONT.serif, color: THEME.ink },
  errorText: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.danger, paddingHorizontal: SPACE.xs },
});
