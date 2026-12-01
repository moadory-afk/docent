import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AudioGuideBar } from '@/components/AudioGuideBar';
import { HeritageMap } from '@/components/HeritageMap';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import { THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { formatDistance, getBearingDirection } from '@/utils/geo';

const SPEECH_RATES = [0.85, 1.0, 1.15, 1.3];

export default function LiveDocentScreen() {
  const {
    activeBundle,
    locationMode,
    gpsStatus,
    gpsError,
    simStopIndex,
    setSimStopIndex,
    setCustomSimCoords,
    moveToNextSimStop,
    currentCoords,
    nearestHeritage,
    nearestDistance,
    activeZoneHeritage,
    notifyRadiusMeters,
    autoPlayOnApproach,
    persona,
    speechRate,
    setSpeechRate,
    stamps,
    claimStamp,
    speakingId,
    audioLoadingId,
    courseAudioStats,
    audioDownload,
    downloadActiveCourseAudio,
    cancelCourseAudioDownload,
    speakHeritage,
    speakWalkingInterlude,
  } = useDocent();

  const activeCourse = activeBundle.course;
  const activeIntro = activeBundle.intro;
  const activeStops = activeBundle.stops;

  const isAtTrailhead =
    locationMode === 'sim' && simStopIndex === -1 && !activeZoneHeritage;
  const focusHeritage = isAtTrailhead
    ? activeIntro
    : (activeZoneHeritage ?? nearestHeritage);
  const isInActiveZone = isAtTrailhead || Boolean(activeZoneHeritage);
  const bearingLabel = getBearingDirection(currentCoords, focusHeritage.coords);
  const isStamped = Boolean(stamps[focusHeritage.id]);
  const walkSpeechId = `${focusHeritage.id}:walk`;
  const isWalkSpeaking = speakingId === walkSpeechId;
  const isWalkLoading = audioLoadingId === walkSpeechId;
  const isIntroSpot = focusHeritage.id === activeIntro.id;

  const cycleSpeechRate = () => {
    const idx = SPEECH_RATES.findIndex((r) => Math.abs(r - speechRate) < 0.05);
    const next = SPEECH_RATES[(idx + 1) % SPEECH_RATES.length];
    setSpeechRate(next);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Active Course & Mode Switch */}
      <View style={styles.topCard}>
        <View style={styles.courseHeader}>
          <Pressable
            onPress={() => router.push('/explore')}
            style={styles.courseBadge}
          >
            <Ionicons name="leaf" size={12} color={THEME.primary} />
            <Text style={styles.courseBadgeText}>
              {activeCourse.region} · 코스 변경 ›
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/notes')}
            style={styles.statusChip}
          >
            <Ionicons
              name={locationMode === 'gps' ? 'navigate' : 'footsteps-outline'}
              size={12}
              color={THEME.primary}
            />
            <Text style={styles.statusChipText}>
              {locationMode === 'gps' ? '실제 GPS' : '가상 답사'}
              {autoPlayOnApproach ? ' · 자동재생' : ''}
            </Text>
          </Pressable>
        </View>

        <Text style={styles.courseTitle}>{activeCourse.title}</Text>
        <Text style={styles.courseSub}>{activeCourse.subtitle}</Text>

        <View style={styles.preloadRow}>
          {audioDownload.downloading ? (
            <Pressable
              onPress={cancelCourseAudioDownload}
              style={styles.preloadBtnActive}
            >
              <Ionicons name="cloud-download" size={14} color="#FFFFFF" />
              <Text style={styles.preloadBtnActiveText}>
                다운로드 중 ({audioDownload.completed}/{audioDownload.total}) ·
                취소
              </Text>
            </Pressable>
          ) : courseAudioStats.cachedCount >= courseAudioStats.totalCount &&
            courseAudioStats.totalCount > 0 ? (
            <View style={styles.preloadDonePill}>
              <Ionicons
                name="checkmark-circle"
                size={15}
                color="#FFFFFF"
              />
              <Text style={styles.preloadDoneText}>
                다운로드 완료 · 즉시 재생 가능 ({courseAudioStats.totalCount}/
                {courseAudioStats.totalCount})
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={downloadActiveCourseAudio}
              style={styles.preloadBtn}
            >
              <Ionicons
                name="cloud-download-outline"
                size={14}
                color={THEME.primary}
              />
              <Text style={styles.preloadBtnText}>
                {courseAudioStats.cachedCount > 0
                  ? `일부 저장됨 (${courseAudioStats.cachedCount}/${courseAudioStats.totalCount}) · 나머지 받기`
                  : `코스 음성 미리 받기 (0/${courseAudioStats.totalCount})`}
              </Text>
            </Pressable>
          )}
          {audioDownload.error ? (
            <Text style={styles.preloadErrorText}>{audioDownload.error}</Text>
          ) : null}
        </View>

        {locationMode === 'gps' && (
          <View style={styles.gpsBanner}>
            <Ionicons
              name={gpsStatus === 'active' ? 'radio' : 'alert-circle-outline'}
              size={15}
              color={gpsStatus === 'active' ? THEME.primary : THEME.accent}
            />
            <Text style={styles.gpsBannerText}>
              {gpsStatus === 'requesting' && '현재 GPS 위치를 확인하는 중...'}
              {gpsStatus === 'active' &&
                `실시간 GPS 수신 중 · 가장 가까운 유산까지 ${formatDistance(nearestDistance)}`}
              {(gpsStatus === 'denied' || gpsStatus === 'error') &&
                (gpsError ?? '위치 정보를 불러오지 못해 가상 좌표를 표시합니다.')}
              {gpsStatus === 'idle' && 'GPS 연결 준비 중...'}
            </Text>
          </View>
        )}
      </View>

      {/* Map */}
      <HeritageMap
        items={activeStops}
        trailheadCoords={activeCourse.trailheadCoords}
        currentCoords={currentCoords}
        activeId={focusHeritage.id}
        stamps={stamps}
        notifyRadiusMeters={notifyRadiusMeters}
        isSimMode={locationMode === 'sim'}
        onSelectHeritage={(item) => router.push(`/heritage/${item.id}`)}
        onSimMoveToCoords={setCustomSimCoords}
      />

      {/* Simulation Walk Controls */}
      {locationMode === 'sim' && (
        <View style={styles.simCard}>
          <View style={styles.simHeader}>
            <Text style={styles.simTitle}>🚶 현장 걷기 시뮬레이터</Text>
            <Pressable onPress={moveToNextSimStop} style={styles.nextWalkBtn}>
              <Text style={styles.nextWalkBtnText}>다음 스팟으로 이동</Text>
              <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.simChipsRow}
          >
            <Pressable
              onPress={() => setSimStopIndex(-1)}
              style={[
                styles.simChip,
                simStopIndex === -1 && styles.simChipActive,
              ]}
            >
              <Text
                style={[
                  styles.simChipText,
                  simStopIndex === -1 && styles.simChipTextActive,
                ]}
              >
                0. 출발지
              </Text>
            </Pressable>

            {activeStops.map((item, idx) => {
              const active = simStopIndex === idx;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSimStopIndex(idx)}
                  style={[styles.simChip, active && styles.simChipActive]}
                >
                  <Text
                    style={[
                      styles.simChipText,
                      active && styles.simChipTextActive,
                    ]}
                  >
                    {item.order}. {item.name.split(' ')[0]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Proximity Docent Card */}
      <View
        style={[
          styles.docentCard,
          isInActiveZone && styles.docentCardActiveZone,
        ]}
      >
        <View style={styles.zoneStatusRow}>
          <View
            style={[
              styles.zonePill,
              isInActiveZone ? styles.zonePillNear : styles.zonePillFar,
            ]}
          >
            <Ionicons
              name={isInActiveZone ? 'location' : 'walk-outline'}
              size={13}
              color={isInActiveZone ? '#FFFFFF' : THEME.primary}
            />
            <Text
              style={[
                styles.zonePillText,
                isInActiveZone && styles.zonePillTextNear,
              ]}
            >
              {isInActiveZone
                ? `해설 반경 진입 (${formatDistance(nearestDistance)})`
                : `${bearingLabel} · ${formatDistance(nearestDistance)} 거리`}
            </Text>
          </View>

          <Text style={styles.designationText}>{focusHeritage.designation}</Text>
        </View>

        <View style={styles.titleRow}>
          <View style={styles.titleCol}>
            <Text style={styles.heritageName}>
              {focusHeritage.order}. {focusHeritage.name}
            </Text>
            <Text style={styles.heritageHanja}>{focusHeritage.hanja}</Text>
          </View>

          {!isIntroSpot ? (
            <Pressable
              onPress={() => claimStamp(focusHeritage.id)}
              style={[styles.stampBtn, isStamped && styles.stampBtnDone]}
            >
              <Ionicons
                name={isStamped ? 'checkmark-circle' : 'ribbon-outline'}
                size={16}
                color={isStamped ? '#FFFFFF' : THEME.gold}
              />
              <Text
                style={[
                  styles.stampBtnText,
                  isStamped && styles.stampBtnTextDone,
                ]}
              >
                {isStamped ? '방문 완료' : '스탬프'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.approachCue}>👀 {focusHeritage.approachCue}</Text>

        <View style={styles.playerWrap}>
          <AudioGuideBar
            heritage={focusHeritage}
            persona={persona}
            speechRate={speechRate}
            isSpeaking={speakingId === focusHeritage.id}
            onToggleSpeak={() => speakHeritage(focusHeritage)}
            onCycleRate={cycleSpeechRate}
          />
        </View>

        <SpotPhotoCard
          key={focusHeritage.id}
          imageUrl={focusHeritage.imageUrl}
          caption={focusHeritage.imageCaption}
          height={190}
          onPress={() => router.push(`/heritage/${focusHeritage.id}`)}
        />

        {focusHeritage.walkingInterlude ? (
          <View style={styles.walkBox}>
            <View style={styles.walkHeader}>
              <Text style={styles.walkBadge}>🚶 이동 중 이어지는 이야기</Text>
              {locationMode === 'sim' ? (
                <Pressable onPress={moveToNextSimStop} style={styles.walkNextPill}>
                  <Text style={styles.walkNextText}>다음 스팟 도착 →</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.walkTitle}>{focusHeritage.walkingInterlude.title}</Text>
            <Pressable
              onPress={() => speakWalkingInterlude(focusHeritage)}
              style={[
                styles.walkPlayBtn,
                (isWalkSpeaking || isWalkLoading) && styles.walkPlayBtnActive,
              ]}
            >
              <Ionicons
                name={isWalkSpeaking ? 'stop' : 'walk'}
                size={16}
                color="#FFFFFF"
              />
              <Text style={styles.walkPlayText}>
                {isWalkLoading
                  ? '이동 이야기 준비 중...'
                  : isWalkSpeaking
                    ? '이동 이야기 멈추기'
                    : `걸어가며 듣기 (${focusHeritage.walkingInterlude.durationLabel})`}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => router.push(`/heritage/${focusHeritage.id}`)}
          style={styles.detailBtn}
        >
          <Text style={styles.detailBtnText}>
            전체 해설 · 체크리스트 · AI 질문 열기
          </Text>
          <Ionicons name="chevron-forward" size={16} color={THEME.primary} />
        </Pressable>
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
  topCard: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  courseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  courseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  courseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.cardWarm,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  courseTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.ink,
  },
  courseSub: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 3,
    lineHeight: 17,
  },
  preloadRow: {
    marginTop: 10,
  },
  preloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.primarySoft,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  preloadBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  preloadBtnActive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.accent,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  preloadBtnActiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  preloadDonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  preloadDoneText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  preloadErrorText: {
    fontSize: 11,
    color: THEME.accent,
    marginTop: 5,
    lineHeight: 16,
  },
  gpsBanner: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.cardWarm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  gpsBannerText: {
    flex: 1,
    fontSize: 12,
    color: THEME.ink,
  },
  simCard: {
    backgroundColor: THEME.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 10,
  },
  simHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  simTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.ink,
  },
  nextWalkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accent,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  nextWalkBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  simChipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  simChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  simChipActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accent,
  },
  simChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  simChipTextActive: {
    color: THEME.accent,
    fontWeight: '800',
  },
  docentCard: {
    backgroundColor: THEME.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  docentCardActiveZone: {
    borderColor: THEME.primary,
    borderWidth: 1.5,
  },
  zoneStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  zonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  zonePillNear: {
    backgroundColor: THEME.primary,
  },
  zonePillFar: {
    backgroundColor: THEME.primarySoft,
  },
  zonePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  zonePillTextNear: {
    color: '#FFFFFF',
  },
  designationText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.accent,
    flexShrink: 1,
    textAlign: 'right',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleCol: {
    flex: 1,
  },
  heritageName: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.ink,
  },
  heritageHanja: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  stampBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: THEME.goldSoft,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  stampBtnDone: {
    backgroundColor: THEME.gold,
  },
  stampBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.gold,
  },
  stampBtnTextDone: {
    color: '#FFFFFF',
  },
  approachCue: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.ink,
    backgroundColor: THEME.cardWarm,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  playerWrap: {
    marginTop: 2,
  },
  walkBox: {
    backgroundColor: THEME.cardWarm,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 8,
  },
  walkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  walkBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.accent,
  },
  walkNextPill: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  walkNextText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.accent,
  },
  walkTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  walkPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.accent,
    paddingVertical: 10,
    borderRadius: 11,
  },
  walkPlayBtnActive: {
    backgroundColor: THEME.ink,
  },
  walkPlayText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: THEME.primarySoft,
  },
  detailBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.primary,
  },
});
