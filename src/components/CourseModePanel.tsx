import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, EmptyState, PlayButton, SectionTitle } from '@/components/ui';
import {
  FONT,
  PERSONA_META,
  RADIUS,
  SPACE,
  THEME,
  TYPE,
} from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { searchStopsWithAlias } from '@/data/courses';
import { isGeminiSpeechCached } from '@/services/narrationTts';
import { formatDistance } from '@/utils/geo';
import { useT } from '@/i18n';

/**
 * 투어 플레이 '코스 모드' 패널 (구 답사 코스 탭).
 * 진행 요약·영수증·검색·스팟 목록을 그대로 담고,
 * 스팟 이동은 부모(live)가 모드 전환까지 책임진다.
 */
export function CourseModePanel({
  currentStopId,
  onMoveToStop,
  topInset = 0,
}: {
  currentStopId?: string;
  onMoveToStop?: (stopIndex: number) => void;
  /** 플로팅 모드 스위치 아래로 콘텐츠를 내리는 여백 */
  topInset?: number;
}) {
  const t = useT();
  const [query, setQuery] = useState('');
  const {
    activeBundle,
    distancesById,
    stamps,
    speakingId,
    audioLoadingId,
    speakHeritage,
    locationMode,
    setSimStopIndex,
    persona,
    userProfile,
    courseAudioStats,
    audioDownload,
    uploadActiveCourseAudioToCloud,
    cancelCourseAudioDownload,
  } = useDocent();

  const activeCourse = activeBundle.course;
  const activeStops = activeBundle.stops;

  const { matches, aliasHint } = useMemo(
    () => searchStopsWithAlias(query, activeStops),
    [query, activeStops]
  );

  const stampedCount = activeStops.filter((item) => stamps[item.id]).length;
  const totalCount = activeStops.length;
  const progressPct = totalCount > 0 ? Math.round((stampedCount / totalCount) * 100) : 0;
  const isComplete = totalCount > 0 && stampedCount >= totalCount;

  // 영수증 카드 전용 정보: 가장 최근 스탬프 날짜 (요약 카드와 겹치지 않는 기록)
  const lastStampDate = useMemo(() => {
    const dates = activeStops
      .map((item) => stamps[item.id])
      .filter(Boolean)
      .sort();
    const last = dates[dates.length - 1];
    if (!last) return null;
    const d = new Date(last);
    if (Number.isNaN(d.getTime())) return null;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  }, [activeStops, stamps]);

  const cloudComplete =
    courseAudioStats.totalCount > 0 &&
    courseAudioStats.cloudCount >= courseAudioStats.totalCount;
  const cloudPartial = !cloudComplete && courseAudioStats.cloudCount > 0;

  if (totalCount === 0) {
    return (
      <View style={[styles.screen, styles.emptyWrap, { paddingTop: topInset }]}>
        <EmptyState
          icon="map-outline"
          title={t('아직 고른 코스가 없어요')}
          message={t('코스를 고르면 이곳에서 답사 순서와 스탬프 진행률을 볼 수 있어요.')}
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
      {/* Course Summary & Stamp Progress */}
      <Card>
        <Text style={styles.courseTitle}>{activeCourse.title}</Text>
        <Text style={styles.courseMeta}>
          {t('총 {total}개 문화유산 · 예상 도보 약 {minutes}분', {
            total: totalCount,
            minutes: activeCourse.totalWalkMinutes,
          })}
        </Text>

        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>{t('답사 스탬프 달성률')}</Text>
          <Text style={[styles.progressValue, isComplete && styles.progressValueDone]}>
            {stampedCount} / {totalCount} ({progressPct}%)
          </Text>
        </View>
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityLabel={t('답사 스탬프 달성률 {pct}퍼센트', { pct: progressPct })}
          accessibilityValue={{ min: 0, max: 100, now: progressPct }}
        >
          <View
            style={[
              styles.progressFill,
              isComplete ? styles.progressFillDone : styles.progressFillGoing,
              { width: `${progressPct}%` },
            ]}
          />
        </View>

        {activeCourse.referenceBook ? (
          <View style={styles.refBox}>
            <Ionicons name="book-outline" size={16} color={THEME.accent} />
            <Text style={styles.refText}>{activeCourse.referenceBook}</Text>
          </View>
        ) : null}
      </Card>

      {/* 답사 영수증: 진행이 있을 때만. 방문 수·도보 시간은 요약 카드에만 둔다 */}
      {stampedCount > 0 ? (
        <View style={styles.receiptCard}>
          <View style={styles.receiptHeader}>
            <View style={styles.receiptTitleRow}>
              <Ionicons name="receipt-outline" size={18} color={THEME.accent} />
              <Text style={styles.receiptTitle}>{t('나의 답사 걸음 영수증')}</Text>
            </View>
            <Button
              label={t('공유하기')}
              icon="share-social-outline"
              variant="text"
              onPress={() => {
                void Share.share({
                  message: t(
                    '[나길동] {title} 답사 기록\n- 방문 스팟: {stamped} / {total}곳 ({pct}%)\n- 예상 도보: 약 {minutes}분\n- 동행 도슨트: {character} ({label})',
                    {
                      title: activeCourse.title,
                      stamped: stampedCount,
                      total: totalCount,
                      pct: progressPct,
                      minutes: activeCourse.totalWalkMinutes,
                      character: t(PERSONA_META[persona].characterName),
                      label: t(PERSONA_META[persona].label),
                    }
                  ),
                }).catch(() => {});
              }}
            />
          </View>
          <View style={styles.receiptRow}>
            <Text style={styles.receiptKey}>{t('동행 도슨트')}</Text>
            <View style={styles.receiptValRow}>
              <Ionicons
                name={PERSONA_META[persona].icon}
                size={15}
                color={THEME.primary}
              />
              <Text style={styles.receiptVal}>
                {t(PERSONA_META[persona].characterName)}
              </Text>
            </View>
          </View>
          {lastStampDate ? (
            <View style={styles.receiptRow}>
              <Text style={styles.receiptKey}>{t('최근 스탬프')}</Text>
              <Text style={styles.receiptDate}>{lastStampDate}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Admin Only: Generate & Upload Course Audio to Supabase Storage */}
      {userProfile?.role === 'admin' ? (
        <Card style={styles.downloadCard}>
          <View style={styles.downloadTitleRow}>
            <View style={styles.downloadTitleWrap}>
              <Ionicons name="cloud-outline" size={18} color={THEME.primary} />
              <Text style={styles.downloadTitle} numberOfLines={1}>
                {t('클라우드 음성 관리 ({label})', {
                  label: t(PERSONA_META[persona].label),
                })}
              </Text>
            </View>
            <View
              style={[
                styles.dlStatusPill,
                cloudComplete
                  ? styles.dlStatusDone
                  : cloudPartial
                    ? styles.dlStatusPartial
                    : styles.dlStatusNone,
              ]}
            >
              <Text
                style={[
                  styles.dlStatusText,
                  cloudComplete && styles.dlStatusTextLight,
                  cloudPartial && styles.dlStatusTextGoing,
                ]}
              >
                {audioDownload.downloading
                  ? t('업로드 중')
                  : cloudComplete
                    ? t('완료')
                    : cloudPartial
                      ? t('일부 ({cloud}/{total})', {
                          cloud: courseAudioStats.cloudCount,
                          total: courseAudioStats.totalCount,
                        })
                      : t('미업로드')}
              </Text>
            </View>
          </View>
          <Text style={styles.downloadSub}>
            {cloudComplete
              ? t(
                  '전체 {total}개 음성이 Supabase에 저장되어 모든 사용자가 즉시 재생할 수 있습니다.',
                  { total: courseAudioStats.totalCount }
                )
              : t(
                  '클라우드 저장 {cloud} / {total}개 · 한 번 올려두면 모든 사용자가 API 호출 없이 재생합니다.',
                  {
                    cloud: courseAudioStats.cloudCount,
                    total: courseAudioStats.totalCount,
                  }
                )}
          </Text>

          {courseAudioStats.totalCount > 0 ? (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  cloudComplete && !audioDownload.downloading
                    ? styles.progressFillDone
                    : styles.progressFillGoing,
                  {
                    width: `${Math.round(
                      ((audioDownload.downloading
                        ? audioDownload.completed
                        : courseAudioStats.cloudCount) /
                        courseAudioStats.totalCount) *
                        100
                    )}%`,
                  },
                ]}
              />
            </View>
          ) : null}

          {audioDownload.error ? (
            <Text style={styles.downloadError}>{audioDownload.error}</Text>
          ) : null}

          {audioDownload.downloading ? (
            <Button
              label={t('생성 · 업로드 중 ({completed}/{total}) · 취소', {
                completed: audioDownload.completed,
                total: audioDownload.total,
              })}
              icon="close-circle-outline"
              variant="outline"
              onPress={cancelCourseAudioDownload}
            />
          ) : cloudComplete ? (
            <View style={styles.downloadDoneBadge}>
              <Ionicons name="checkmark-circle" size={18} color={THEME.primary} />
              <Text style={styles.downloadDoneText}>
                {t('클라우드 음성 업로드 완료 ({cloud}/{total})', {
                  cloud: courseAudioStats.totalCount,
                  total: courseAudioStats.totalCount,
                })}
              </Text>
            </View>
          ) : (
            <Button
              label={
                cloudPartial
                  ? t('남은 음성 생성 · Supabase 업로드')
                  : t('코스 음성 생성 · Supabase 업로드')
              }
              icon="cloud-upload-outline"
              onPress={uploadActiveCourseAudioToCloud}
            />
          )}
        </Card>
      ) : null}

      {/* Search with Alias Hint */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={THEME.inkMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('문화유산 이름 검색 (예: 승선교, 해우소, 승주문)')}
          placeholderTextColor={THEME.inkLight}
          style={styles.searchInput}
          clearButtonMode="while-editing"
          accessibilityLabel={t('문화유산 이름 검색')}
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => setQuery('')}
            style={({ pressed }) => [styles.searchClearBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={t('검색어 지우기')}
          >
            <Ionicons name="close-circle" size={20} color={THEME.inkMuted} />
          </Pressable>
        )}
      </View>

      {aliasHint && (
        <View style={styles.aliasHintBox}>
          <Ionicons name="bulb-outline" size={16} color={THEME.accent} />
          <Text style={styles.aliasHintText}>{aliasHint}</Text>
        </View>
      )}

      {/* Itinerary List */}
      <SectionTitle title={t('답사 순서')} icon="list" />
      <View style={styles.list}>
        {matches.map((item) => {
          const isStamped = Boolean(stamps[item.id]);
          const dist = distancesById[item.id];
          const isSpeaking = speakingId === item.id;
          const stopIdx = activeStops.findIndex((h) => h.id === item.id);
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
              onPress={() => router.push(`/heritage/${item.id}`)}
              accessibilityLabel={
                isStamped
                  ? t('{order}번 {name}, 스탬프 완료, 해설 보기', {
                      order: item.order,
                      name: item.name,
                    })
                  : t('{order}번 {name}, 해설 보기', {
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
                  loading={audioLoadingId === item.id}
                  onPress={(e) => {
                    e.stopPropagation();
                    speakHeritage(item);
                  }}
                  accessibilityLabel={
                    audioLoadingId === item.id
                      ? t('{name} 해설 불러오는 중, 눌러서 취소', { name: item.name })
                      : isSpeaking
                        ? t('{name} 해설 정지', { name: item.name })
                        : t('{name} 해설 재생', { name: item.name })
                  }
                />
              </View>

              <Text style={styles.stopSummary}>{item.summary}</Text>

              <View style={styles.stopFooter}>
                {item.walkMinutesFromPrev > 0 ? (
                  <View style={styles.walkHintRow}>
                    <Ionicons
                      name="footsteps-outline"
                      size={14}
                      color={THEME.inkMuted}
                    />
                    <Text style={styles.walkHint}>
                      {t('이전 지점 도보 약 {minutes}분', {
                        minutes: item.walkMinutesFromPrev,
                      })}
                    </Text>
                  </View>
                ) : (
                  <View />
                )}

                <View style={styles.footerActions}>
                  {locationMode === 'sim' && stopIdx >= 0 && (
                    <Chip
                      label={t('여기 위치로 이동')}
                      icon="navigate-outline"
                      onPress={() => {
                        if (onMoveToStop) {
                          onMoveToStop(stopIdx);
                        } else {
                          setSimStopIndex(stopIdx);
                          router.push('/live');
                        }
                      }}
                    />
                  )}
                  <View style={styles.openLinkRow}>
                    <Text style={styles.openLink}>{t('해설 보기')}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={15}
                      color={THEME.primary}
                    />
                  </View>
                </View>
              </View>
            </Card>
          );
        })}

        {matches.length === 0 && (
          <EmptyState
            icon="search-outline"
            title={t('검색 결과 없음')}
            message={t('검색어와 일치하는 문화유산이 없습니다.')}
            actionLabel={query ? t('검색어 지우기') : undefined}
            onAction={query ? () => setQuery('') : undefined}
          />
        )}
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
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  courseTitle: {
    ...TYPE.heading,
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  courseMeta: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    marginTop: SPACE.xs,
  },
  progressHeader: {
    marginTop: SPACE.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACE.sm,
  },
  progressLabel: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  // 진행 중 = 테라코타, 완료 = 딥그린
  progressValue: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  progressValueDone: {
    color: THEME.primary,
  },
  progressTrack: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: THEME.primarySoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  progressFillGoing: {
    backgroundColor: THEME.accent,
  },
  progressFillDone: {
    backgroundColor: THEME.primary,
  },
  refBox: {
    marginTop: SPACE.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.cardWarm,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  refText: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.inkMuted,
  },
  receiptCard: {
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.accent,
    gap: SPACE.sm,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  receiptTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    flex: 1,
  },
  receiptTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 28,
  },
  receiptKey: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  receiptValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  receiptVal: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  receiptDate: {
    ...TYPE.record,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  downloadCard: {
    gap: SPACE.md,
  },
  downloadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
  },
  downloadTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    flex: 1,
  },
  downloadTitle: {
    ...TYPE.title,
    fontWeight: '700',
    fontFamily: FONT.serif,
    color: THEME.ink,
    flex: 1,
  },
  dlStatusPill: {
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.pill,
  },
  dlStatusDone: {
    backgroundColor: THEME.primary,
  },
  dlStatusPartial: {
    backgroundColor: THEME.accentSoft,
  },
  dlStatusNone: {
    backgroundColor: THEME.cardWarm,
  },
  dlStatusText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  dlStatusTextLight: {
    color: THEME.onPrimary,
  },
  dlStatusTextGoing: {
    color: THEME.accent,
  },
  downloadSub: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  downloadError: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.danger,
  },
  downloadDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.primarySoft,
    minHeight: 48,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.md,
  },
  downloadDoneText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    backgroundColor: THEME.card,
    borderRadius: RADIUS.md,
    paddingLeft: SPACE.md,
    paddingRight: SPACE.xs,
    minHeight: 52,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.ink,
    minHeight: 44,
  },
  searchClearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aliasHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    padding: SPACE.md,
  },
  aliasHintText: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    flex: 1,
    color: THEME.ink,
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
  },
  stopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  spotAudioBadge: {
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
  },
  stopSub: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  stopSummary: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  stopFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    paddingTop: SPACE.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.border,
  },
  walkHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    flexShrink: 1,
  },
  walkHint: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  openLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
  },
  openLink: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
});
