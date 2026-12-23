import React, { useEffect } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import { Button, Card, EmptyState, PageTitle, SectionTitle } from '@/components/ui';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { findHeritageAcrossCourses, findHeritageInBundle, getPersonaWalk } from '@/data/courses';
import { getSignedInUser } from '@/services/auth';
import { HeritageCourseBundle, HeritagePoint } from '@/types/heritage';
import {
  canClaimManualStamp,
  formatDistance,
  getDistanceMeters,
} from '@/utils/geo';
import { useLanguage, useT } from '@/i18n';
import { courseDurationLabel } from '@/utils/courseDuration';
import { formatDurationLabel, getDisplayWalkBody } from '@/i18n/content';


export default function HeritageDetailScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { allCourses } = useDocent();
  const found = findHeritageAcrossCourses(id ?? '', allCourses);

  if (!found) {
    return (
      <View style={styles.notFound}>
        <EmptyState
          icon="compass-outline"
          title={t('문화유산 정보를 찾을 수 없습니다')}
          message={t('주소가 바뀌었거나 코스에서 제외된 장소일 수 있어요.')}
          actionLabel={t('돌아가기')}
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <HeritageDetailContent
      key={found.heritage.id}
      bundle={found.bundle}
      heritage={found.heritage}
    />
  );
}

function HeritageDetailContent({
  bundle,
  heritage,
}: {
  bundle: HeritageCourseBundle;
  heritage: HeritagePoint;
}) {
  const t = useT();
  const { language } = useLanguage();
  const {
    persona,
    locationMode,
    gpsStatus,
    currentCoords,
    distancesById,
    stamps,
    claimStamp,
    checkedItems,
    toggleChecklistItem,
    speakingId,
    audioLoadingId,
    speakWalkingInterlude,
    ensureCourseDetail,
    selectCourse,
    coursePlans,
    toggleCoursePlanned,
  } = useDocent();

  // 상세 화면 진입 시 체크리스트 등을 불러온다.
  const hasScript = Object.values(heritage.scripts ?? {}).some((s) =>
    s?.body?.trim()
  );
  useEffect(() => {
    if (!hasScript) void ensureCourseDetail(bundle.course.id);
  }, [bundle.course.id, ensureCourseDetail, hasScript]);

  const dist = distancesById[heritage.id];
  const isStamped = Boolean(stamps[heritage.id]);
  // 자동 스탬프는 인정 반경 안에서 찍히고, 좌표가 조금 어긋난 스팟에서도
  // 현장에서 막히지 않도록 GPS 150m 이내에서는 수동 스탬프를 허용한다.
  // 가상 모드나 150m 밖에서는 버튼을 잠그고 이유를 보여준다.
  const gpsDistance =
    locationMode === 'gps' && gpsStatus === 'active'
      ? getDistanceMeters(currentCoords, heritage.coords)
      : undefined;
  const canClaimStamp =
    !isStamped &&
    canClaimManualStamp(gpsDistance, heritage.triggerRadiusMeters);
  const isManualStampZone =
    canClaimStamp &&
    gpsDistance !== undefined &&
    gpsDistance > heritage.triggerRadiusMeters;
  const stampButtonLabel = isStamped
    ? t('현장 답사 스탬프 획득 완료')
    : isManualStampZone
      ? t('가까이 왔어요 · 여기서 스탬프 찍기 ({distance})', {
          distance: formatDistance(gpsDistance),
        })
      : t('이 장소 답사 스탬프 찍기');
  const stampHint = isStamped
    ? null
    : locationMode !== 'gps'
      ? t('가상 모드에서는 스탬프를 찍을 수 없어요')
      : gpsDistance === undefined
        ? t('GPS 위치를 확인하면 스탬프를 찍을 수 있어요')
        : !canClaimStamp
          ? t('가까이 가면 스탬프가 자동으로 찍혀요')
          : null;
  const nextItem = heritage.nextId
    ? findHeritageInBundle(bundle, heritage.nextId)
    : undefined;
  const isIntroSpot = heritage.id === bundle.intro.id;
  const walkSpeechId = `${heritage.id}:walk`;
  const isWalkSpeaking = speakingId === walkSpeechId;
  const isWalkLoading = audioLoadingId === walkSpeechId;
  const subMeta = [heritage.hanja, heritage.era, heritage.address].filter(Boolean).join(' · ');
  // 코스 맥락: 풍경 사진 등에서 바로 들어와도 어느 코스 소속인지 알 수 있게 한다.
  const courseMeta = [
    bundle.course.region ? t(bundle.course.region) : '',
    courseDurationLabel(bundle.course, t),
    t('스팟 {count}개', { count: bundle.stops.length }),
  ]
    .filter(Boolean)
    .join(' · ');
  const handleOpenCourse = () => {
    if (bundle.course.id && bundle.course.id !== 'loading') {
      selectCourse(bundle.course.id);
    }
    router.push({
      pathname: '/live',
      params: { mode: 'pocket', courseId: bundle.course.id },
    });
  };

  const isCourseSaved = coursePlans[bundle.course.id] === 'planned';
  const handleToggleSaveCourse = async () => {
    const user = await getSignedInUser().catch(() => null);
    if (!user) { router.push('/auth' as never); return; }
    toggleCoursePlanned(bundle.course.id);
  };

  return (
    <View style={styles.flex}>
      <Stack.Screen options={{ title: t('눈여겨볼 풍경') }} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Card */}
        <Card style={styles.cardGap}>
          {typeof dist === 'number' && dist > 0 ? (
            <View style={styles.badgeRow}>
              <View style={styles.distRow}>
                <Ionicons name="navigate-outline" size={14} color={THEME.primary} />
                <Text style={styles.distText}>
                  {t('현재 위치에서 {distance}', { distance: formatDistance(dist) })}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.titleBlock}>
            <PageTitle title={heritage.name} icon="pin" lines={2} />
            {subMeta ? <Text style={styles.subMeta}>{subMeta}</Text> : null}
          </View>

          <SpotPhotoCard
            width={800}
            key={heritage.id}
            imageUrl={heritage.imageUrl}
            caption={heritage.imageCaption}
            height={210}
          />

          {/* 소속 코스 맥락 */}
          <View style={styles.courseContextBox}>
            <View style={styles.courseContextText}>
              <Text style={styles.courseContextLabel}>
                {t('이 스팟이 속한 코스')}
              </Text>
              <Text style={styles.courseContextTitle} numberOfLines={2}>
                {bundle.course.title}
              </Text>
              <Text style={styles.courseContextMeta} numberOfLines={2}>
                {courseMeta}
              </Text>
            </View>
            <View style={styles.courseActionRow}>
              <Pressable
                onPress={() => void handleToggleSaveCourse()}
                accessibilityRole="button"
                accessibilityLabel={isCourseSaved ? t('담기 취소') : t('이 스팟의 코스를 담기')}
                accessibilityState={{ selected: isCourseSaved }}
                style={({ pressed }) => [
                  styles.saveCourseBtn,
                  isCourseSaved && styles.saveCourseBtnActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={isCourseSaved ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color={isCourseSaved ? THEME.onAccent : THEME.accent}
                />
                <Text style={[styles.saveCourseText, isCourseSaved && styles.saveCourseTextActive]}>
                  {isCourseSaved ? t('담았어요') : t('이 스팟의 코스를 담기')}
                </Text>
              </Pressable>
              <Button
                label={t('이 코스 소개 보기')}
                icon="map-outline"
                variant="outline"
                onPress={handleOpenCourse}
              />
            </View>
          </View>

          {heritage.approachCue ? (
            <View style={styles.approachBox}>
              <Ionicons name="eye-outline" size={18} color={THEME.accent} />
              <Text style={styles.approachText}>{heritage.approachCue}</Text>
            </View>
          ) : null}

          {!isIntroSpot ? (
            <Pressable
              onPress={() => claimStamp(heritage, 'manual')}
              disabled={!canClaimStamp}
              accessibilityRole="button"
              accessibilityLabel={stampButtonLabel}
              accessibilityState={{ selected: isStamped, disabled: !canClaimStamp }}
              style={({ pressed }) => [
                styles.stampWideBtn,
                isStamped && styles.stampWideBtnDone,
                !canClaimStamp && !isStamped && styles.stampWideBtnDisabled,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={
                  isStamped
                    ? 'checkmark-circle'
                    : canClaimStamp
                      ? 'ribbon-outline'
                      : 'lock-closed-outline'
                }
                size={18}
                color={THEME.onPrimary}
              />
              <Text
                style={[
                  styles.stampWideText,
                  isStamped && styles.stampWideTextDone,
                ]}
              >
                {stampButtonLabel}
              </Text>
            </Pressable>
          ) : null}
          {!isIntroSpot && stampHint ? (
            <Text style={styles.stampHint}>{stampHint}</Text>
          ) : null}
        </Card>

        {/* Checklist */}
        <Card style={styles.cardGap}>
          <SectionTitle title={t('이건 꼭 확인하자')} icon="eye" />
          <View style={styles.checkList}>
            {heritage.checklist.map((item) => {
              const checked = Boolean(checkedItems[`${heritage.id}:${item.id}`]);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleChecklistItem(heritage.id, item.id)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={item.text}
                  accessibilityState={{ checked }}
                  style={({ pressed }) => [
                    styles.checkRow,
                    checked && styles.checkRowDone,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={checked ? THEME.primary : THEME.inkMuted}
                  />
                  <Text
                    style={[
                      styles.checkText,
                      checked && styles.checkTextDone,
                    ]}
                  >
                    {item.text}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        {/* Walking Interlude */}
        {getPersonaWalk(heritage, persona) ? (
          <Card style={styles.cardGap}>
            <SectionTitle title={t('다음 장소로 걸어가며 듣는 이야기')} icon="stroll" />
            <View style={styles.scriptBlock}>
              <Text style={styles.walkInterludeTitle}>
                {getPersonaWalk(heritage, persona)?.title}
              </Text>
              <Text style={styles.scriptBody}>
                {getDisplayWalkBody(heritage, persona)}
              </Text>
            </View>
            <Button
              label={
                isWalkLoading
                  ? t('이동 이야기 준비 중')
                  : isWalkSpeaking
                    ? t('이동 이야기 멈추기')
                    : heritage.walkingInterlude?.durationLabel
                      ? t('걸어가며 듣기 ({duration})', {
                          duration: formatDurationLabel(heritage.walkingInterlude.durationLabel, language),
                        })
                      : t('걸어가며 듣기')
              }
              icon={isWalkSpeaking ? 'stop' : 'walk'}
              variant="solid"
              onPress={() => speakWalkingInterlude(heritage)}
            />
          </Card>
        ) : null}

        {/* Next Stop Button */}
        {nextItem && (
          <Pressable
            onPress={() => router.replace(`/heritage/${nextItem.id}`)}
            accessibilityRole="button"
            accessibilityLabel={t('다음 답사 동선 {name}', { name: nextItem.name })}
            style={({ pressed }) => [styles.nextStopCard, pressed && styles.pressed]}
          >
            <View style={styles.nextStopCol}>
              <Text style={styles.nextStopLabel}>{t('다음 답사 동선')}</Text>
              <Text style={styles.nextStopTitle}>
                {nextItem.name}
              </Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={28} color={THEME.onPrimary} />
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  screen: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  content: {
    padding: SPACE.lg,
    gap: SPACE.lg,
    paddingBottom: SPACE.xxl,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  cardGap: { gap: SPACE.md },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.sm,
    flexWrap: 'wrap',
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  distText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  titleBlock: { gap: SPACE.xs },
  subMeta: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  approachBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    backgroundColor: THEME.cardWarm,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  approachText: {
    flex: 1,
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  courseContextBox: {
    gap: SPACE.md,
    backgroundColor: THEME.primarySoft,
    padding: SPACE.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  courseContextText: { gap: SPACE.xs },
  courseContextLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
  },
  courseContextTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.ink,
  },
  courseContextMeta: {
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  courseActionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.sm, alignItems: 'center' },
  saveCourseBtn: {
    flexDirection: 'row', alignItems: 'center', gap: SPACE.sm,
    minHeight: 44, paddingHorizontal: SPACE.lg, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: THEME.accent, backgroundColor: THEME.card,
  },
  saveCourseBtnActive: { backgroundColor: THEME.accent },
  saveCourseText: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.accent },
  saveCourseTextActive: { color: THEME.onAccent },
  stampWideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
    minHeight: 48,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.accent,
    borderWidth: 1,
    borderColor: THEME.accent,
  },
  stampWideBtnDone: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  stampWideBtnDisabled: { opacity: 0.55 },
  stampHint: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    textAlign: 'center',
    marginTop: SPACE.sm,
  },
  stampWideText: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.onAccent,
  },
  stampWideTextDone: {
    color: THEME.onPrimary,
  },
  personaDesc: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
    marginTop: -SPACE.sm,
  },
  scriptBlock: { gap: SPACE.sm },
  scriptTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.primary,
  },
  scriptBody: {
    fontSize: TYPE.title.fontSize,
    lineHeight: 27,
    fontWeight: '400',
    letterSpacing: -0.2,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  checkList: {
    gap: SPACE.sm,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    minHeight: 48,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  checkRowDone: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primary,
  },
  checkText: {
    flex: 1,
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  checkTextDone: {
    color: THEME.primary,
    fontWeight: '600',
  },
  faqChips: {
    gap: SPACE.sm,
  },
  faqChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    minHeight: 44,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  faqChipText: {
    flex: 1,
    ...TYPE.body,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  askInput: {
    flex: 1,
    minHeight: 48,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  askBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askBtnDisabled: {
    opacity: 0.45,
  },
  replyBox: {
    backgroundColor: THEME.primarySoft,
    borderRadius: RADIUS.md,
    padding: SPACE.lg,
    gap: SPACE.sm,
  },
  replyQuestion: {
    ...TYPE.bodyStrong,
    fontFamily: FONT.sans,
    color: THEME.primary,
  },
  replyAnswer: {
    fontSize: TYPE.title.fontSize,
    lineHeight: 26,
    fontWeight: '400',
    letterSpacing: -0.2,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  replyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
  },
  replyMeta: {
    ...TYPE.caption,
    fontFamily: FONT.sans,
    color: THEME.inkMuted,
  },
  noteCard: {
    backgroundColor: THEME.cardWarm,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: THEME.border,
    padding: SPACE.lg,
    gap: SPACE.md,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  noteTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.ink,
  },
  noteInput: {
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: RADIUS.md,
    padding: SPACE.md,
    minHeight: 86,
    textAlignVertical: 'top',
    ...TYPE.body,
    fontFamily: FONT.sans,
    color: THEME.ink,
  },
  walkInterludeTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.accent,
  },
  nextStopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACE.md,
    minHeight: 64,
    backgroundColor: THEME.primary,
    borderRadius: RADIUS.lg,
    padding: SPACE.lg,
  },
  nextStopCol: {
    flex: 1,
    gap: SPACE.xs,
  },
  nextStopLabel: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.onPrimary,
  },
  nextStopTitle: {
    ...TYPE.title,
    fontFamily: FONT.serif,
    fontWeight: '700',
    color: THEME.onPrimary,
  },
  notFound: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: THEME.bg,
    padding: SPACE.lg,
  },
});
