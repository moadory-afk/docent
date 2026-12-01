import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { isGeminiSpeechCached } from '@/services/narrationTts';
import { DocentPersona, HeritagePoint } from '@/types/heritage';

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
  const { speechError, audioLoadingId, narrationSource, geminiApiKey } = useDocent();
  const isLoading = audioLoadingId === heritage.id;
  const active = isSpeaking || isLoading;
  const isCached = isGeminiSpeechCached(heritage.id, persona);
  const script = heritage.scripts[persona];

  const statusText = isLoading
    ? '✨ AI 성우 나레이션 생성 중...'
    : isSpeaking
      ? narrationSource === 'ai'
        ? '✨ AI 성우 나레이션 재생 중'
        : '🔊 기기 음성(TTS) 재생 중'
      : script.title;

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        <Pressable
          onPress={onToggleSpeak}
          style={[styles.playButton, active && styles.stopButton]}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name={isSpeaking ? 'stop' : 'play'}
              size={18}
              color="#FFFFFF"
            />
          )}
          <Text style={styles.playText}>
            {isLoading ? '취소' : isSpeaking ? '음성 멈추기' : '도슨트 듣기'}
          </Text>
        </Pressable>

        <View style={styles.meta}>
          <View style={styles.metaTopRow}>
            <Text style={styles.metaTitle} numberOfLines={1}>
              {PERSONA_META[persona].label} · {script.durationLabel}
            </Text>
            {isCached ? (
              <View style={styles.cachedPill}>
                <Text style={styles.cachedPillText}>저장됨</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.metaSub} numberOfLines={1}>
            {statusText}
          </Text>
        </View>

        <Pressable onPress={onCycleRate} style={styles.ratePill}>
          <Text style={styles.rateText}>{speechRate.toFixed(1)}x</Text>
        </Pressable>
      </View>

      {!geminiApiKey.trim() && !speechError ? (
        <Text style={styles.tipText}>
          💡 [기록·설정]에 Gemini API 키를 입력하면 자연스러운 AI 성우 나레이션으로 들을 수 있습니다.
        </Text>
      ) : null}

      {speechError ? (
        <Text style={styles.errorText}>{speechError}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 10,
  },
  playButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  stopButton: {
    backgroundColor: THEME.accent,
  },
  playText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  meta: {
    flex: 1,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cachedPill: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  cachedPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: THEME.primary,
  },
  metaTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  metaSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  ratePill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  rateText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.ink,
  },
  tipText: {
    fontSize: 11,
    color: THEME.inkMuted,
    paddingHorizontal: 4,
  },
  errorText: {
    fontSize: 12,
    color: THEME.danger,
    paddingHorizontal: 4,
  },
});
