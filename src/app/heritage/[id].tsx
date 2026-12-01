import React, { useState } from 'react';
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
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';
import { findHeritageAcrossCourses, findHeritageInBundle } from '@/data/courses';
import { askHeritageDocent } from '@/services/geminiDocent';
import { HeritageCourseBundle, HeritagePoint } from '@/types/heritage';
import { formatDistance } from '@/utils/geo';

const SPEECH_RATES = [0.85, 1.0, 1.15, 1.3];

export default function HeritageDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { allCourses } = useDocent();
  const found = findHeritageAcrossCourses(id ?? '', allCourses);

  if (!found) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundText}>문화유산 정보를 찾을 수 없습니다.</Text>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>돌아가기</Text>
        </Pressable>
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
  const {
    persona,
    speechRate,
    setSpeechRate,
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

  const dist = distancesById[heritage.id] ?? 0;
  const isStamped = Boolean(stamps[heritage.id]);
  const script = heritage.scripts[persona];
  const nextItem = heritage.nextId
    ? findHeritageInBundle(bundle, heritage.nextId)
    : undefined;
  const isIntroSpot = heritage.id === bundle.intro.id;
  const walkSpeechId = `${heritage.id}:walk`;
  const isWalkSpeaking = speakingId === walkSpeechId;
  const isWalkLoading = audioLoadingId === walkSpeechId;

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
      <Stack.Screen options={{ title: heritage.name }} />

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Card */}
        <View style={styles.card}>
          <View style={styles.badgeRow}>
            <View style={styles.desigPill}>
              <Text style={styles.desigText}>{heritage.designation}</Text>
            </View>
            <Text style={styles.distText}>현재 위치에서 {formatDistance(dist)}</Text>
          </View>

          <Text style={styles.title}>
            {heritage.order}. {heritage.name}
          </Text>
          <Text style={styles.subMeta}>
            {heritage.hanja} · {heritage.era}
          </Text>

          <SpotPhotoCard
            key={heritage.id}
            imageUrl={heritage.imageUrl}
            caption={heritage.imageCaption}
            height={210}
          />

          <Text style={styles.approachBox}>👀 {heritage.approachCue}</Text>

          {!isIntroSpot ? (
            <Pressable
              onPress={() => claimStamp(heritage.id)}
              style={[styles.stampWideBtn, isStamped && styles.stampWideBtnDone]}
            >
              <Ionicons
                name={isStamped ? 'checkmark-circle' : 'ribbon-outline'}
                size={18}
                color={isStamped ? '#FFFFFF' : THEME.gold}
              />
              <Text
                style={[
                  styles.stampWideText,
                  isStamped && styles.stampWideTextDone,
                ]}
              >
                {isStamped ? '현장 답사 스탬프 획득 완료' : '이 장소 답사 스탬프 찍기'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Docent Mode + Audio + Script */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🎙️ 도슨트 해설</Text>
          <Text style={styles.personaDesc}>
            {PERSONA_META[persona].label} · {PERSONA_META[persona].description}
          </Text>

          <AudioGuideBar
            heritage={heritage}
            persona={persona}
            speechRate={speechRate}
            isSpeaking={speakingId === heritage.id}
            onToggleSpeak={() => speakHeritage(heritage, persona)}
            onCycleRate={cycleSpeechRate}
          />

          <Text style={styles.scriptTitle}>{script.title}</Text>
          <Text style={styles.scriptBody}>{script.body}</Text>
        </View>

        {/* Checklist */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>👀 현장에서 놓치지 말 것</Text>
          <View style={styles.checkList}>
            {heritage.checklist.map((item) => {
              const checked = Boolean(checkedItems[`${heritage.id}:${item.id}`]);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleChecklistItem(heritage.id, item.id)}
                  style={[styles.checkRow, checked && styles.checkRowDone]}
                >
                  <Ionicons
                    name={checked ? 'checkbox' : 'square-outline'}
                    size={21}
                    color={checked ? THEME.primary : THEME.inkLight}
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
        </View>

        {/* AI Q&A */}
        <View style={styles.card}>
          <View style={styles.qaHeader}>
            <Text style={styles.sectionTitle}>💬 도슨트에게 바로 질문하기</Text>
            <Text style={styles.qaModeBadge}>
              {geminiApiKey.trim() ? 'Gemini AI 연결됨' : '오프라인 기본 Q&A'}
            </Text>
          </View>

          <View style={styles.faqChips}>
            {heritage.faqs.map((faq) => (
              <Pressable
                key={faq.question}
                onPress={() => handleAsk(faq.question)}
                style={styles.faqChip}
              >
                <Text style={styles.faqChipText}>{faq.question}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.askRow}>
            <TextInput
              value={question}
              onChangeText={setQuestion}
              placeholder="궁금한 점을 자유롭게 물어보세요..."
              placeholderTextColor={THEME.inkLight}
              style={styles.askInput}
              onSubmitEditing={() => handleAsk()}
            />
            <Pressable
              onPress={() => handleAsk()}
              disabled={qaLoading || !question.trim()}
              style={[
                styles.askBtn,
                (!question.trim() || qaLoading) && styles.askBtnDisabled,
              ]}
            >
              {qaLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={16} color="#FFFFFF" />
              )}
            </Pressable>
          </View>

          {qaReply && (
            <View style={styles.replyBox}>
              <Text style={styles.replyQuestion}>Q. {qaReply.question}</Text>
              <Text style={styles.replyAnswer}>{qaReply.answer}</Text>
              <Text style={styles.replyMeta}>
                {qaReply.source === 'gemini'
                  ? '✨ Gemini AI 도슨트 답변'
                  : '📚 내장 현장 Q&A 답변'}
              </Text>
            </View>
          )}
        </View>

        {/* Personal Note */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>✍️ 내 한 줄 답사 메모</Text>
          <TextInput
            value={noteDraft}
            onChangeText={setNoteDraft}
            placeholder="현장에서 느낀 점이나 기억하고 싶은 장면을 적어 보세요..."
            placeholderTextColor={THEME.inkLight}
            multiline
            numberOfLines={3}
            style={styles.noteInput}
          />
          <Pressable onPress={handleSaveNote} style={styles.saveNoteBtn}>
            <Text style={styles.saveNoteBtnText}>
              {noteSavedFeedback ? '메모가 저장되었습니다 ✓' : '답사 메모 저장'}
            </Text>
          </Pressable>
        </View>

        {/* Walking Interlude */}
        {heritage.walkingInterlude ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>🚶 다음 장소로 걸어가며 듣는 이야기</Text>
            <Text style={styles.walkInterludeTitle}>
              {heritage.walkingInterlude.title}
            </Text>
            <Text style={styles.scriptBody}>
              {heritage.walkingInterlude.body}
            </Text>
            <Pressable
              onPress={() => speakWalkingInterlude(heritage)}
              style={[
                styles.walkPlayBtn,
                (isWalkSpeaking || isWalkLoading) && styles.walkPlayBtnActive,
              ]}
            >
              <Ionicons
                name={isWalkSpeaking ? 'stop' : 'walk'}
                size={18}
                color="#FFFFFF"
              />
              <Text style={styles.walkPlayBtnText}>
                {isWalkLoading
                  ? '이동 이야기 준비 중...'
                  : isWalkSpeaking
                    ? '이동 이야기 멈추기'
                    : `걸어가며 듣기 (${heritage.walkingInterlude.durationLabel})`}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Next Stop Button */}
        {nextItem && (
          <Pressable
            onPress={() => router.replace(`/heritage/${nextItem.id}`)}
            style={styles.nextStopCard}
          >
            <View style={styles.nextStopCol}>
              <Text style={styles.nextStopLabel}>다음 답사 동선</Text>
              <Text style={styles.nextStopTitle}>
                {nextItem.order}. {nextItem.name}
              </Text>
            </View>
            <Ionicons name="arrow-forward-circle" size={28} color="#FFFFFF" />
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
    padding: 16,
    gap: 14,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  desigPill: {
    backgroundColor: THEME.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  desigText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.accent,
  },
  distText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primary,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME.ink,
  },
  subMeta: {
    fontSize: 13,
    color: THEME.inkMuted,
    marginTop: -6,
  },
  approachBox: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.ink,
    backgroundColor: THEME.cardWarm,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  stampWideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: THEME.goldSoft,
    borderWidth: 1,
    borderColor: THEME.gold,
  },
  stampWideBtnDone: {
    backgroundColor: THEME.gold,
  },
  stampWideText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.gold,
  },
  stampWideTextDone: {
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  personaDesc: {
    fontSize: 12,
    color: THEME.inkMuted,
    marginTop: -4,
  },
  scriptTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.primary,
    marginTop: 4,
  },
  scriptBody: {
    fontSize: 15,
    lineHeight: 24,
    color: THEME.ink,
  },
  checkList: {
    gap: 8,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
    borderRadius: 12,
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
    fontSize: 13,
    lineHeight: 19,
    color: THEME.ink,
  },
  checkTextDone: {
    color: THEME.primary,
    fontWeight: '700',
  },
  qaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  qaModeBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
    backgroundColor: THEME.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  faqChips: {
    gap: 8,
  },
  faqChip: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  faqChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.ink,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  askInput: {
    flex: 1,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: THEME.ink,
  },
  askBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askBtnDisabled: {
    backgroundColor: THEME.inkLight,
  },
  replyBox: {
    backgroundColor: THEME.primarySoft,
    borderRadius: 14,
    padding: 13,
    gap: 6,
  },
  replyQuestion: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.primary,
  },
  replyAnswer: {
    fontSize: 14,
    lineHeight: 21,
    color: THEME.ink,
  },
  replyMeta: {
    fontSize: 11,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  noteInput: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 86,
    textAlignVertical: 'top',
    fontSize: 14,
    color: THEME.ink,
  },
  saveNoteBtn: {
    backgroundColor: THEME.accent,
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveNoteBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  walkInterludeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.accent,
  },
  walkPlayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.accent,
    paddingVertical: 11,
    borderRadius: 12,
  },
  walkPlayBtnActive: {
    backgroundColor: THEME.ink,
  },
  walkPlayBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  nextStopCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: THEME.primary,
    borderRadius: 16,
    padding: 16,
  },
  nextStopCol: {
    gap: 3,
  },
  nextStopLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#D5E7DF',
  },
  nextStopTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: THEME.bg,
  },
  notFoundText: {
    fontSize: 15,
    color: THEME.inkMuted,
  },
  backBtn: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  backBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
