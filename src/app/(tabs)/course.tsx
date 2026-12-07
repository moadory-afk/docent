import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { searchStopsWithAlias } from '@/data/courses';
import { isGeminiSpeechCached } from '@/services/narrationTts';
import { formatDistance } from '@/utils/geo';

export default function CourseScreen() {
  const [query, setQuery] = useState('');
  const {
    activeBundle,
    distancesById,
    stamps,
    speakingId,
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Course Summary & Stamp Progress */}
      <View style={styles.summaryCard}>
        <Text style={styles.courseTitle}>{activeCourse.title}</Text>
        <Text style={styles.courseMeta}>
          총 {totalCount}개 문화유산 · 예상 도보 약 {activeCourse.totalWalkMinutes}분
        </Text>

        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>답사 스탬프 달성률</Text>
          <Text style={styles.progressValue}>
            {stampedCount} / {totalCount} ({progressPct}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>

        <View style={styles.refBox}>
          <Ionicons name="book-outline" size={15} color={THEME.accent} />
          <Text style={styles.refText}>{activeCourse.referenceBook}</Text>
        </View>
      </View>

      {/* Walking Receipt (Tour Completion / Summary Ticket) */}
      <View style={styles.receiptCard}>
        <View style={styles.receiptHeader}>
          <Text style={styles.receiptTitle}>🧾 나의 답사 걸음 영수증</Text>
          <Pressable
            onPress={() => {
              void Share.share({
                message: `[문화유산 도슨트] ${activeCourse.title} 답사 기록\n- 방문 스팟: ${stampedCount} / ${totalCount}곳 (${progressPct}%)\n- 예상 도보: 약 ${activeCourse.totalWalkMinutes}분\n- 동행 도슨트: ${PERSONA_META[persona].characterName} (${PERSONA_META[persona].label})`,
              }).catch(() => {});
            }}
            style={styles.shareBtn}
          >
            <Ionicons name="share-social-outline" size={14} color="#FFFFFF" />
            <Text style={styles.shareBtnText}>공유하기</Text>
          </Pressable>
        </View>
        <View style={styles.receiptRow}>
          <Text style={styles.receiptKey}>동행 도슨트</Text>
          <Text style={styles.receiptVal}>
            {PERSONA_META[persona].avatar} {PERSONA_META[persona].characterName}
          </Text>
        </View>
        <View style={styles.receiptRow}>
          <Text style={styles.receiptKey}>방문 스팟 · 도보</Text>
          <Text style={styles.receiptVal}>
            {stampedCount}/{totalCount}곳 · 약 {activeCourse.totalWalkMinutes}분
          </Text>
        </View>
      </View>

      {/* Admin Only: Generate & Upload Course Audio to Supabase Storage */}
      {userProfile?.role === 'admin' ? (
        <View style={styles.downloadCard}>
          <View style={styles.downloadTop}>
            <View style={styles.downloadTitleCol}>
              <View style={styles.downloadTitleRow}>
                <Text style={styles.downloadTitle}>
                  ☁️ 클라우드 음성 관리 ({PERSONA_META[persona].label})
                </Text>
                <View
                  style={[
                    styles.dlStatusPill,
                    courseAudioStats.cloudCount >= courseAudioStats.totalCount &&
                    courseAudioStats.totalCount > 0
                      ? styles.dlStatusDone
                      : courseAudioStats.cloudCount > 0
                        ? styles.dlStatusPartial
                        : styles.dlStatusNone,
                  ]}
                >
                  <Text
                    style={[
                      styles.dlStatusText,
                      courseAudioStats.cloudCount >=
                        courseAudioStats.totalCount &&
                        courseAudioStats.totalCount > 0 &&
                        styles.dlStatusTextLight,
                    ]}
                  >
                    {audioDownload.downloading
                      ? '업로드 중'
                      : courseAudioStats.cloudCount >=
                            courseAudioStats.totalCount &&
                          courseAudioStats.totalCount > 0
                        ? '완료'
                        : courseAudioStats.cloudCount > 0
                          ? `일부 (${courseAudioStats.cloudCount}/${courseAudioStats.totalCount})`
                          : '미업로드'}
                  </Text>
                </View>
              </View>
              <Text style={styles.downloadSub}>
                {courseAudioStats.cloudCount >= courseAudioStats.totalCount &&
                courseAudioStats.totalCount > 0
                  ? `전체 ${courseAudioStats.totalCount}개 음성이 Supabase에 저장되어 모든 사용자가 즉시 재생할 수 있습니다.`
                  : `클라우드 저장 ${courseAudioStats.cloudCount} / ${courseAudioStats.totalCount}개 · 한 번 올려두면 모든 사용자가 API 호출 없이 재생합니다.`}
              </Text>
            </View>
          </View>

          {courseAudioStats.totalCount > 0 ? (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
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
            <Pressable
              onPress={cancelCourseAudioDownload}
              style={styles.downloadCancelBtn}
            >
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.downloadBtnText}>
                생성 · 업로드 중... ({audioDownload.completed}/
                {audioDownload.total}) · 취소
              </Text>
            </Pressable>
          ) : courseAudioStats.cloudCount >= courseAudioStats.totalCount &&
            courseAudioStats.totalCount > 0 ? (
            <View style={styles.downloadDoneBadge}>
              <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
              <Text style={styles.downloadDoneText}>
                클라우드 음성 업로드 완료 ({courseAudioStats.totalCount}/
                {courseAudioStats.totalCount})
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={uploadActiveCourseAudioToCloud}
              style={styles.downloadBtn}
            >
              <Ionicons name="cloud-upload-outline" size={17} color="#FFFFFF" />
              <Text style={styles.downloadBtnText}>
                {courseAudioStats.cloudCount > 0
                  ? '남은 음성 생성 · Supabase 업로드'
                  : '코스 음성 생성 · Supabase 업로드'}
              </Text>
            </Pressable>
          )}
        </View>
      ) : null}

      {/* Search with Alias Hint */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={THEME.inkLight} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="문화유산 이름 검색 (예: 승선교, 해우소, 승주문)"
          placeholderTextColor={THEME.inkLight}
          style={styles.searchInput}
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={THEME.inkLight} />
          </Pressable>
        )}
      </View>

      {aliasHint && (
        <View style={styles.aliasHintBox}>
          <Ionicons name="bulb-outline" size={16} color={THEME.gold} />
          <Text style={styles.aliasHintText}>{aliasHint}</Text>
        </View>
      )}

      {/* Itinerary List */}
      <View style={styles.list}>
        {matches.map((item) => {
          const isStamped = Boolean(stamps[item.id]);
          const dist = distancesById[item.id] ?? 0;
          const isSpeaking = speakingId === item.id;
          const stopIdx = activeStops.findIndex((h) => h.id === item.id);
          const isAudioCached = isGeminiSpeechCached(item.id, persona);

          return (
            <Pressable
              key={item.id}
              onPress={() => router.push(`/heritage/${item.id}`)}
              style={styles.stopCard}
            >
              <View style={styles.stopHeader}>
                <View style={styles.orderRow}>
                  <View
                    style={[
                      styles.orderCircle,
                      isStamped && styles.orderCircleDone,
                    ]}
                  >
                    <Text style={styles.orderText}>
                      {isStamped ? '✓' : item.order}
                    </Text>
                  </View>
                  <View style={styles.stopTitleCol}>
                    <View style={styles.stopNameRow}>
                      <Text style={styles.stopName}>{item.name}</Text>
                      {isAudioCached ? (
                        <View style={styles.spotAudioBadge}>
                          <Text style={styles.spotAudioBadgeText}>음성 저장됨</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.stopSub}>
                      {item.designation} · {formatDistance(dist)}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    speakHeritage(item);
                  }}
                  style={[
                    styles.audioIconBtn,
                    isSpeaking && styles.audioIconBtnActive,
                  ]}
                >
                  <Ionicons
                    name={isSpeaking ? 'stop' : 'volume-high'}
                    size={18}
                    color={isSpeaking ? '#FFFFFF' : THEME.primary}
                  />
                </Pressable>
              </View>

              <Text style={styles.stopSummary}>{item.summary}</Text>

              <View style={styles.stopFooter}>
                <Text style={styles.walkHint}>
                  이전 지점 도보 약 {item.walkMinutesFromPrev}분
                </Text>

                <View style={styles.footerActions}>
                  {locationMode === 'sim' && stopIdx >= 0 && (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        setSimStopIndex(stopIdx);
                        router.push('/live');
                      }}
                      style={styles.simJumpBtn}
                    >
                      <Text style={styles.simJumpText}>여기 위치로 이동</Text>
                    </Pressable>
                  )}
                  <Text style={styles.openLink}>해설 보기 →</Text>
                </View>
              </View>
            </Pressable>
          );
        })}

        {matches.length === 0 && (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              검색어와 일치하는 문화유산이 없습니다.
            </Text>
          </View>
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
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  summaryCard: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  courseTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.ink,
  },
  courseMeta: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 4,
  },
  progressHeader: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.ink,
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: THEME.primary,
    borderRadius: 999,
  },
  refBox: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.cardWarm,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  refText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: THEME.inkMuted,
  },
  downloadCard: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
  },
  downloadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  downloadTitleCol: {
    flex: 1,
    gap: 3,
  },
  downloadTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.ink,
  },
  downloadTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dlStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  dlStatusDone: {
    backgroundColor: THEME.primary,
  },
  dlStatusPartial: {
    backgroundColor: THEME.goldSoft,
  },
  dlStatusNone: {
    backgroundColor: THEME.bg,
  },
  dlStatusText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.inkMuted,
  },
  dlStatusTextLight: {
    color: '#FFFFFF',
  },
  downloadSub: {
    fontSize: 12,
    lineHeight: 17,
    color: THEME.inkMuted,
  },
  downloadError: {
    fontSize: 12,
    color: THEME.danger,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  downloadCancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.accent,
    paddingVertical: 11,
    borderRadius: 12,
  },
  downloadBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  downloadDoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  downloadDoneText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.card,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.ink,
    paddingVertical: 2,
  },
  aliasHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: THEME.goldSoft,
    borderWidth: 1,
    borderColor: THEME.gold,
    borderRadius: 14,
    padding: 12,
  },
  aliasHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: THEME.ink,
  },
  list: {
    gap: 12,
  },
  stopCard: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
  },
  stopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  orderCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderCircleDone: {
    backgroundColor: THEME.gold,
  },
  orderText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  stopTitleCol: {
    flex: 1,
  },
  stopNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  spotAudioBadge: {
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  spotAudioBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: THEME.primary,
  },
  stopName: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  stopSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  audioIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioIconBtnActive: {
    backgroundColor: THEME.accent,
  },
  stopSummary: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.inkMuted,
  },
  stopFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: THEME.bg,
  },
  walkHint: {
    fontSize: 11,
    color: THEME.inkLight,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  simJumpBtn: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  simJumpText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.accent,
  },
  openLink: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  emptyBox: {
    padding: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: THEME.inkMuted,
  },
  receiptCard: {
    backgroundColor: '#FCF9F2',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.gold,
    gap: 8,
  },
  receiptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  receiptTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.ink,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  receiptKey: {
    fontSize: 12,
    color: THEME.inkMuted,
  },
  receiptVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: THEME.ink,
  },
});
