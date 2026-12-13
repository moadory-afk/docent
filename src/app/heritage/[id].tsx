import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AudioGuideBar } from '@/components/AudioGuideBar';
import { SpotPhotoCard } from '@/components/SpotPhotoCard';
import { Button, Card, EmptyState, PageTitle, SectionTitle } from '@/components/ui';
import { FONT, PERSONA_META, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { findHeritageAcrossCourses, findHeritageInBundle, getPersonaScript, getPersonaWalk } from '@/data/courses';
import { askHeritageDocent } from '@/services/geminiDocent';
import { HeritageCourseBundle, HeritagePoint } from '@/types/heritage';
import { formatDistance, getDistanceMeters } from '@/utils/geo';
import { useLanguage, useT } from '@/i18n';
import { formatDurationLabel, getDisplayScriptBody, getDisplayWalkBody } from '@/i18n/content';

const SPEECH_RATES = [0.85, 1.0, 1.15, 1.3];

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
    speechRate,
    setSpeechRate,
    locationMode,
    gpsStatus,
    currentCoords,
    distancesById,
    stamps,
    claimStamp,
    checkedItems,
    toggleChecklistItem,
    notes,
    saveNote,
    speakingId,
    audioLoadingId,
    speakHeritage,
    speakWalkingInterlude,
    geminiApiKey,
    ensureCourseDetail,
  } = useDocent();

  const [noteDraft, setNoteDraft] = useState(() => notes[heritage.id] ?? '');
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);

  const [question, setQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaReply, setQaReply] = useState<{
    question: string;
    answer: string;
    source: 'gemini' | 'offline';
  } | null>(null);

  // 상세 화면 진입 시 대본·체크리스트·FAQ를 불러온다.
  const hasScript = Object.values(heritage.scripts ?? {}).some((s) =>
    s?.body?.trim()
  );
  useEffect(() => {
    if (!hasScript) void ensureCourseDetail(bundle.course.id);
  }, [bundle.course.id, ensureCourseDetail, hasScript]);

  const dist = distancesById[heritage.id];
  const isStamped = Boolean(stamps[heritage.id]);
  // 스탬프는 실제 GPS가 인정 반경 안에 있을 때만 찍힌다.
  // 가상 모드나 멀리서는 버튼을 잠그고 이유를 보여준다.
  const gpsDistance =
    locationMode === 'gps' && gpsStatus === 'active'
      ? getDistanceMeters(currentCoords, heritage.coords)
      : undefined;
  const canClaimStamp =
    !isStamped &&
    gpsDistance !== undefined &&
    gpsDistance <= heritage.triggerRadiusMeters;
  const stampButtonLabel = isStamped
    ? t('현장 답사 스탬프 획득 완료')
    : canClaimStamp
      ? t('이 장소 답사 스탬프 찍기')
      : locationMode === 'sim'
        ? t('가상 모드에서는 스탬프를 찍을 수 없어요')
        : gpsStatus !== 'active'
          ? t('GPS 위치를 확인하면 스탬프를 찍을 수 있어요')
          : t('가까이 가면 스탬프가 자동으로 찍혀요');
  const script = getPersonaScript(heritage, persona);
  const nextItem = heritage.nextId
    ? findHeritageInBundle(bundle, heritage.nextId)
    : undefined;
  const isIntroSpot = heritage.id === bundle.intro.id;
  const walkSpeechId = `${heritage.id}:walk`;
  const isWalkSpeaking = speakingId === walkSpeechId;
  const isWalkLoading = audioLoadingId === walkSpeechId;
  const subMeta = [heritage.hanja, heritage.era, heritage.address].filter(Boolean).join(' · ');

  const cycleSpeechRate = () => {
    const idx = SPEECH_RATES.findIndex((r) => Math.abs(r - speechRate) < 0.05);
    setSpeechRate(SPEECH_RATES[(idx + 1) % SPEECH_RATES.length]);
  };

  const handleAsk = async (customQ?: string) => {
    const q = (customQ ?? question).trim();
    if (!q || qaLoading) return;
    setQaLoading(true);
    try {
      const result = await askHeritageDocent({
        heritage,
        persona,
        question: q,
        language,
        apiKey: geminiApiKey,
      });
      setQaReply({
        question: q,
        answer: result.answer,
        source: result.source,
      });
      if (!customQ) {
        setQuestion('');
      }
    } finally {
      setQaLoading(false);
    }
  };

  const handleSaveNote = () => {
    saveNote(heritage.id, noteDraft.trim());
    setNoteSavedFeedback(true);
    setTimeout(() => setNoteSavedFeedback(false), 1800);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen options={{ title: '' }} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Card */}
        <Card style={styles.cardGap}>
          <View style={styles.badgeRow}>
            <View style={styles.desigPill}>
              <Text style={styles.desigText}>{heritage.designation}</Text>
            </View>
            {typeof dist === 'number' && dist > 0 ? (
              <View style={styles.distRow}>
                <Ionicons name="navigate-outline" size={14} color={THEME.primary} />
                <Text style={styles.distText}>
                  {t('현재 위치에서 {distance}', { distance: formatDistance(dist) })}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.titleBlock}>
            <PageTitle title={`${heritage.order}. ${heritage.name}`} icon="pin" />
            {subMeta ? <Text style={styles.subMeta}>{subMeta}</Text> : null}
          </View>

          <SpotPhotoCard
            width={800}
            key={heritage.id}
            imageUrl={heritage.imageUrl}
            caption={heritage.imageCaption}
            height={210}
          />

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
        </Card>

        {/* Docent Mode + Audio + Script */}
        <Card style={styles.cardGap}>
          <View>
            <SectionTitle title={t('도슨트 해설')} icon="tour" />
            <Text style={styles.personaDesc}>
              {t(PERSONA_META[persona].label)} · {t(PERSONA_META[persona].description)}
            </Text>
          </View>

          <AudioGuideBar
            heritage={heritage}
            persona={persona}
            speechRate={speechRate}
            isSpeaking={speakingId === heritage.id}
            onToggleSpeak={() => speakHeritage(heritage, persona)}
            onCycleRate={cycleSpeechRate}
          />

          <View style={styles.scriptBlock}>
            <Text style={styles.scriptTitle}>{script.title}</Text>
            <Text style={styles.scriptBody}>{getDisplayScriptBody(heritage, persona)}</Text>
          </View>
        </Card>

        {/* Checklist */}
        <Card style={styles.cardGap}>
          <SectionTitle title={t('현장에서 놓치지 말 것')} icon="eye" />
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

        {/* Q&A */}
        <Card style={styles.cardGap}>
          <SectionTitle title={t('도슨트에게 바로 질문하기')} icon="chat" />

          <View style={styles.faqChips}>
            {heritage.faqs.map((faq) => (
              <Pressable
                key={faq.question}
                onPress={() => handleAsk(faq.question)}
                accessibilityRole="button"
                accessibilityLabel={faq.question}
                style={({ pressed }) => [styles.faqChip, pressed && styles.pressed]}
              >
                <Ionicons name="chatbubble-outline" size={16} color={THEME.primary} />
                <Text style={styles.faqChipText}>{faq.question}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.askRow}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder={t('궁금한 점을 자유롭게 물어보세요')}
              placeholderTextColor={THEME.inkMuted}
              style={styles.askInput}
              onSubmitEditing={() => handleAsk()}
              accessibilityLabel={t('도슨트에게 질문 입력')}
              returnKeyType="send"
            />
            <Pressable
              onPress={() => handleAsk()}
              disabled={qaLoading || !question.trim()}
              accessibilityRole="button"
              accessibilityLabel={t('질문 보내기')}
              accessibilityState={{ disabled: qaLoading || !question.trim() }}
              style={({ pressed }) => [
                styles.askBtn,
                (!question.trim() || qaLoading) && styles.askBtnDisabled,
                pressed && styles.pressed,
              ]}
            >
              {qaLoading ? (
                <ActivityIndicator size="small" color={THEME.onPrimary} />
              ) : (
                <Ionicons name="send" size={18} color={THEME.onPrimary} />
              )}
            </Pressable>
          </View>

          {qaReply && (
            <View style={styles.replyBox}>
              <Text style={styles.replyQuestion}>Q. {qaReply.question}</Text>
              <Text style={styles.replyAnswer}>{qaReply.answer}</Text>
              <View style={styles.replyMetaRow}>
                <Ionicons
                  name={qaReply.source === 'gemini' ? 'sparkles-outline' : 'book-outline'}
                  size={14}
                  color={THEME.inkMuted}
                />
                <Text style={styles.replyMeta}>
                  {qaReply.source === 'gemini' ? t('도슨트 답변') : t('현장 안내 답변')}
                </Text>
              </View>
            </View>
          )}
        </Card>

        {/* Personal Note — 본문 카드보다 가벼운 메모지 위계 */}
        <View style={styles.noteCard}>
          <View style={styles.noteHeader}>
            <Ionicons name="create-outline" size={18} color={THEME.accent} />
            <Text style={styles.noteTitle}>{t('내 한 줄 답사 메모')}</Text>
          </View>
          <TextInput
            value={noteDraft}
            onChangeText={setNoteDraft}
            placeholder={t('현장에서 느낀 점이나 기억하고 싶은 장면을 적어 보세요')}
            placeholderTextColor={THEME.inkMuted}
            multiline
            numberOfLines={3}
            style={styles.noteInput}
            accessibilityLabel={t('답사 메모 입력')}
          />
          <Button
            label={noteSavedFeedback ? t('메모가 저장되었습니다') : t('답사 메모 저장')}
            icon={noteSavedFeedback ? 'checkmark' : undefined}
            variant="outline"
            onPress={handleSaveNote}
          />
        </View>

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
            accessibilityLabel={t('다음 답사 동선 {order}. {name}', { order: nextItem.order, name: nextItem.name })}
            style={({ pressed }) => [styles.nextStopCard, pressed && styles.pressed]}
          >
            <View style={styles.nextStopCol}>
              <Text style={styles.nextStopLabel}>{t('다음 답사 동선')}</Text>
              <Text style={styles.nextStopTitle}>
                {nextItem.order}. {nextItem.name}
              </Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={28} color={THEME.onPrimary} />
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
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
  desigPill: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs,
    borderRadius: RADIUS.pill,
  },
  desigText: {
    ...TYPE.caption,
    fontWeight: '600',
    fontFamily: FONT.sans,
    color: THEME.accent,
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
