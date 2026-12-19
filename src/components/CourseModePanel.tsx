import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, EmptyState, PlayButton } from '@/components/ui';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import {
  hasPlayableNarrationAudio,
  isGeminiSpeechCached,
} from '@/services/narrationTts';
import { formatDistance } from '@/utils/geo';
import { useLanguage, useT } from '@/i18n';

/**
 * 투어 플레이 '코스 모드' 패널.
 * 스팟 목록만 남기고, 스팟명을 누르면 부모(live)가
 * 지도/포켓 모드와 같은 하단 슬라이드 창을 올려 보여준다.
 * 페르소나·속도 등 설정 버튼은 부모(live)의 플로팅 컨트롤을 쓴다.
 */
export function CourseModePanel({
  currentStopId,
  onSelectStop,
  topInset = 0,
}: {
  currentStopId?: string;
  /** 스팟명 탭: 해당 스팟으로 포커스를 옮기고 슬라이드 창을 연다 */
  onSelectStop?: (stopIndex: number) => void;
  /** 플로팅 모드 스위치 아래로 콘텐츠를 내리는 여백 */
  topInset?: number;
}) {
  const t = useT();
  const { language } = useLanguage();
  const {
    activeBundle,
    distancesById,
    stamps,
    speakingId,
    audioLoadingId,
    speakHeritage,
    persona,
  } = useDocent();

  const activeStops = activeBundle.stops;
  const totalCount = activeStops.length;

  if (totalCount === 0) {
    return (
      <View style={[styles.screen, styles.emptyWrap, { paddingTop: topInset }]}>
        <EmptyState
          icon="map-outline"
          title={t('아직 고른 코스가 없어요')}
          message={t('코스를 고르면 이곳에서 답사 순서를 볼 수 있어요.')}
          actionLabel={t('코스 고르기')}
          onAction={() => router.push('/explore')}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: SPACE.lg + topInset }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.list}>
        {activeStops.map((item, stopIdx) => {
          const isStamped = Boolean(stamps[item.id]);
          const dist = distancesById[item.id];
          const isSpeaking = speakingId === item.id;
          const isAudioLoading = audioLoadingId === item.id;
          const ttsUnavailable =
            hasPlayableNarrationAudio(
              item,
              persona,
              language,
            ) === false;
          const isAudioCached = isGeminiSpeechCached(item.id, persona);
          const isCurrent = item.id === currentStopId;
          // 데이터가 없거나 0인 값은 더미 표기 대신 생략한다
          const subParts = [
            item.designation || null,
            dist != null && dist > 0 ? formatDistance(dist) : null,
          ].filter(Boolean);

          return (
            <Card
              key={item.id}
              onPress={() => onSelectStop?.(stopIdx)}
              accessibilityLabel={
                isStamped
                  ? t('{order}번 {name}, 스탬프 완료, 현장 정보 열기', {
                      order: item.order,
                      name: item.name,
                    })
                  : t('{order}번 {name}, 현장 정보 열기', {
                      order: item.order,
                      name: item.name,
                    })
              }
              style={[styles.stopCard, isCurrent && styles.stopCardCurrent]}
            >
              <View style={styles.stopHeader}>
                <View style={styles.orderRow}>
                  <View
                    style={[
                      styles.orderCircle,
                      isStamped && styles.orderCircleDone,
                    ]}
                  >
                    {isStamped ? (
                      <Ionicons name="checkmark" size={16} color={THEME.onPrimary} />
                    ) : (
                      <Text style={styles.orderText}>{item.order}</Text>
                    )}
                  </View>
                  <View style={styles.stopTitleCol}>
                    <View style={styles.stopNameRow}>
                      <Text style={styles.stopName}>{item.name}</Text>
                      {isCurrent ? (
                        <View style={styles.currentBadge}>
                          <Text style={styles.currentBadgeText}>{t('지금 여기')}</Text>
                        </View>
                      ) : null}
                      {isAudioCached ? (
                        <View style={styles.spotAudioBadge}>
                          <Ionicons
                            name="cloud-done-outline"
                            size={12}
                            color={THEME.primary}
                          />
                          <Text style={styles.spotAudioBadgeText}>{t('음성 저장됨')}</Text>
                        </View>
                      ) : null}
                    </View>
                    {subParts.length > 0 ? (
                      <Text style={styles.stopSub}>{subParts.join(' · ')}</Text>
                    ) : null}
                  </View>
                </View>

                <PlayButton
                  playing={isSpeaking}
                  loading={isAudioLoading}
                  unavailable={ttsUnavailable}
                  onPress={(e) => {
                    e.stopPropagation();
                    speakHeritage(item);
                  }}
                  accessibilityLabel={
                    isAudioLoading
                      ? t('{name} 해설 불러오는 중, 눌러서 취소', { name: item.name })
                      : isSpeaking
                        ? t('{name} 해설 정지', { name: item.name })
                        : ttsUnavailable
                          ? t('{name} 음성 해설 없음', { name: item.name })
                          : t('{name} 해설 재생', { name: item.name })
                  }
                />
              </View>
            </Card>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: SPACE.lg,
    gap: SPACE.md,
    paddingBottom: SPACE.xxl,
  },
  list: {
    gap: SPACE.md,
  },
  emptyWrap: {
    justifyContent: 'center',
    padding: SPACE.lg,
  },
  stopCardCurrent: {
    borderWidth: 1.5,
    borderColor: THEME.accent,
  },
  currentBadge: {
    flexShrink: 0,
    backgroundColor: THEME.accent,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  currentBadgeText: {
    ...TYPE.caption,
    fontWeight: '700',
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  stopCard: {
    gap: SPACE.md,
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    flex: 1,
    minWidth: 0,
  },
  orderCircle: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 스탬프 완료 = 딥그린
  orderCircleDone: {
    backgroundColor: THEME.primary,
  },
  orderText: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  stopTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  stopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  spotAudioBadge: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  spotAudioBadgeText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  stopName: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
    flexShrink: 1,
    minWidth: 0,
  },
  stopSub: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    marginTop: 2,
  },
});
