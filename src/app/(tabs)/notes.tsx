import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PersonaChips } from '@/components/PersonaChips';
import { PERSONA_META, THEME } from '@/constants/theme';
import { useDocent } from '@/context/DocentContext';

const RADIUS_OPTIONS = [35, 50, 80];
const RATE_OPTIONS = [0.85, 1.0, 1.15, 1.3];

export default function NotesAndSettingsScreen() {
  const {
    allCourses,
    locationMode,
    setLocationMode,
    gpsStatus,
    gpsError,
    persona,
    setPersona,
    speechRate,
    setSpeechRate,
    notifyRadiusMeters,
    setNotifyRadiusMeters,
    autoPlayOnApproach,
    setAutoPlayOnApproach,
    geminiApiKey,
    setGeminiApiKey,
    stamps,
    notes,
    checkedItems,
    resetAllProgress,
    supabaseEnabled,
    userProfile,
    cloudSyncing,
    cloudMessage,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    syncCloudNow,
  } = useDocent();

  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [emailDraft, setEmailDraft] = useState('');
  const [passwordDraft, setPasswordDraft] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const allStops = allCourses.flatMap((bundle) => bundle.stops);
  const stampedList = allStops.filter((item) => stamps[item.id]);
  const notedList = allStops.filter((item) =>
    (notes[item.id] ?? '').trim().length > 0
  );
  const checkedCount = Object.values(checkedItems).filter(Boolean).length;

  const handleSaveKey = () => {
    setGeminiApiKey(keyDraft.trim());
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleAuth = async (mode: 'signin' | 'signup') => {
    if (!emailDraft.trim() || passwordDraft.length < 6) {
      setAuthError('이메일과 6자 이상의 비밀번호를 입력해 주세요.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    const res =
      mode === 'signin'
        ? await signInWithEmail(emailDraft, passwordDraft)
        : await signUpWithEmail(emailDraft, passwordDraft);
    setAuthLoading(false);
    if (!res.ok) {
      setAuthError(res.error ?? '인증에 실패했습니다.');
    } else {
      setPasswordDraft('');
    }
  };

  const handleReset = () => {
    Alert.alert(
      '답사 기록 초기화',
      '저장된 스탬프, 체크리스트, 답사 메모를 모두 초기화할까요? (API 키는 유지됩니다)',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '초기화',
          style: 'destructive',
          onPress: () => {
            resetAllProgress();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Journal Summary */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📒 나의 답사 기록장</Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{stampedList.length}</Text>
            <Text style={styles.statLabel}>방문 스탬프</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{checkedCount}</Text>
            <Text style={styles.statLabel}>감상 포인트</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{notedList.length}</Text>
            <Text style={styles.statLabel}>답사 메모</Text>
          </View>
        </View>

        {stampedList.length === 0 && notedList.length === 0 ? (
          <Text style={styles.emptyHint}>
            아직 남긴 스탬프나 답사 메모가 없습니다. 코스에서 문화유산을 눌러 현장
            체크리스트와 한 줄 감상을 남겨 보세요!
          </Text>
        ) : (
          <View style={styles.journalList}>
            {allStops.filter(
              (item) => stamps[item.id] || (notes[item.id] ?? '').trim()
            ).map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/heritage/${item.id}`)}
                style={styles.journalItem}
              >
                <View style={styles.journalTop}>
                  <Text style={styles.journalName}>
                    {item.order}. {item.name}
                  </Text>
                  {stamps[item.id] && (
                    <View style={styles.stampTag}>
                      <Text style={styles.stampTagText}>스탬프 완료</Text>
                    </View>
                  )}
                </View>
                {(notes[item.id] ?? '').trim().length > 0 && (
                  <Text style={styles.journalNote}>{notes[item.id]}</Text>
                )}
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/* Docent Preferences */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🎧 도슨트 해설 · GPS 설정</Text>

        <Text style={styles.fieldLabel}>답사 위치 방식</Text>
        <View style={styles.optionRow}>
          <Pressable
            onPress={() => setLocationMode('sim')}
            style={[
              styles.optionPill,
              locationMode === 'sim' && styles.optionPillActive,
            ]}
          >
            <Text
              style={[
                styles.optionText,
                locationMode === 'sim' && styles.optionTextActive,
              ]}
            >
              가상 답사 (시뮬레이션)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setLocationMode('gps')}
            style={[
              styles.optionPill,
              locationMode === 'gps' && styles.optionPillActive,
            ]}
          >
            <Text
              style={[
                styles.optionText,
                locationMode === 'gps' && styles.optionTextActive,
              ]}
            >
              실제 답사 (GPS)
            </Text>
          </Pressable>
        </View>
        {locationMode === 'gps' ? (
          <Text style={styles.helperText}>
            {gpsStatus === 'active'
              ? '✓ 실시간 GPS 위치 수신 중입니다.'
              : gpsStatus === 'requesting'
                ? 'GPS 위치 권한 및 신호를 확인하는 중...'
                : gpsError ?? 'GPS 연결을 준비하고 있습니다.'}
          </Text>
        ) : null}

        <Text style={styles.fieldLabel}>해설 스타일 (이야기 · 어린이 · 건축심화 · 답사기)</Text>
        <PersonaChips value={persona} onChange={setPersona} />
        <Text style={styles.helperText}>{PERSONA_META[persona].description}</Text>

        <View style={styles.switchRow}>
          <View style={styles.switchTextCol}>
            <Text style={styles.switchTitle}>위치 기반 자동 해설 재생</Text>
            <Text style={styles.switchSub}>
              스팟 반경에 진입하면 도슨트 음성을 자동으로 재생합니다.
            </Text>
          </View>
          <Switch
            value={autoPlayOnApproach}
            onValueChange={setAutoPlayOnApproach}
            trackColor={{ false: '#D5CFC0', true: THEME.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text style={styles.fieldLabel}>음성 재생 속도</Text>
        <View style={styles.optionRow}>
          {RATE_OPTIONS.map((rate) => {
            const active = Math.abs(speechRate - rate) < 0.05;
            return (
              <Pressable
                key={rate}
                onPress={() => setSpeechRate(rate)}
                style={[styles.optionPill, active && styles.optionPillActive]}
              >
                <Text
                  style={[
                    styles.optionText,
                    active && styles.optionTextActive,
                  ]}
                >
                  {rate.toFixed(2).replace(/\.00$/, '.0')}x
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.fieldLabel}>자동 해설 진입 반경</Text>
        <View style={styles.optionRow}>
          {RADIUS_OPTIONS.map((radius) => {
            const active = notifyRadiusMeters === radius;
            return (
              <Pressable
                key={radius}
                onPress={() => setNotifyRadiusMeters(radius)}
                style={[styles.optionPill, active && styles.optionPillActive]}
              >
                <Text
                  style={[
                    styles.optionText,
                    active && styles.optionTextActive,
                  ]}
                >
                  {radius}m 이내
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Supabase Cloud Sync & Auth */}
      <View style={styles.card}>
        <View style={styles.cloudHeader}>
          <Text style={styles.sectionTitle}>☁️ 클라우드 동기화 · 로그인</Text>
          <View
            style={[
              styles.cloudPill,
              supabaseEnabled ? styles.cloudPillOn : styles.cloudPillOff,
            ]}
          >
            <Text
              style={[
                styles.cloudPillText,
                supabaseEnabled && styles.cloudPillTextOn,
              ]}
            >
              {supabaseEnabled ? 'Supabase 연결됨' : '로컬 모드'}
            </Text>
          </View>
        </View>

        {!supabaseEnabled ? (
          <Text style={styles.helperText}>
            `.env.local` 또는 Vercel 환경변수에 `EXPO_PUBLIC_SUPABASE_URL`과
            `EXPO_PUBLIC_SUPABASE_ANON_KEY`를 설정하면 답사 기록 동기화와 관리자
            클라우드 코스 등록이 활성화됩니다.
          </Text>
        ) : userProfile ? (
          <View style={styles.authLoggedBox}>
            <View style={styles.userRow}>
              <Text style={styles.userEmail}>
                {userProfile.email || userProfile.displayName}
              </Text>
              <View
                style={[
                  styles.roleBadge,
                  userProfile.role === 'admin' && styles.roleBadgeAdmin,
                ]}
              >
                <Text
                  style={[
                    styles.roleBadgeText,
                    userProfile.role === 'admin' && styles.roleBadgeTextAdmin,
                  ]}
                >
                  {userProfile.role === 'admin' ? '관리자' : '일반 회원'}
                </Text>
              </View>
            </View>

            <View style={styles.authBtnRow}>
              <Pressable
                onPress={syncCloudNow}
                disabled={cloudSyncing}
                style={[styles.syncBtn, styles.col]}
              >
                {cloudSyncing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.syncBtnText}>☁️ 지금 동기화</Text>
                )}
              </Pressable>
              <Pressable onPress={signOut} style={styles.logoutBtn}>
                <Text style={styles.logoutBtnText}>로그아웃</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.authForm}>
            <TextInput
              value={emailDraft}
              onChangeText={setEmailDraft}
              placeholder="이메일 주소"
              placeholderTextColor={THEME.inkLight}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.authInput}
            />
            <TextInput
              value={passwordDraft}
              onChangeText={setPasswordDraft}
              placeholder="비밀번호 (6자 이상)"
              placeholderTextColor={THEME.inkLight}
              secureTextEntry
              style={styles.authInput}
            />
            {authError ? <Text style={styles.authErr}>{authError}</Text> : null}
            <View style={styles.authBtnRow}>
              <Pressable
                onPress={() => handleAuth('signin')}
                disabled={authLoading}
                style={[styles.syncBtn, styles.col]}
              >
                <Text style={styles.syncBtnText}>
                  {authLoading ? '처리 중...' : '로그인'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleAuth('signup')}
                disabled={authLoading}
                style={[styles.signupBtn, styles.col]}
              >
                <Text style={styles.signupBtnText}>회원가입</Text>
              </Pressable>
            </View>
          </View>
        )}

        {cloudMessage ? (
          <Text style={styles.cloudMsg}>{cloudMessage}</Text>
        ) : null}
      </View>

      {/* Admin Course Management */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🛠️ 관리자 · 답사 코스 관리</Text>
        <Text style={styles.helperText}>
          새로운 지역과 테마의 답사 코스를 직접 등록해 현장 도슨트에 추가할 수 있습니다.
        </Text>
        <Pressable
          onPress={() => router.push('/admin/add-course')}
          style={styles.adminBtn}
        >
          <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
          <Text style={styles.adminBtnText}>새 답사 코스 추가하기</Text>
        </Pressable>
      </View>

      {/* Gemini API Key Settings */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>✨ AI 성우 나레이션 · 실시간 Q&A 연동</Text>
        <Text style={styles.helperText}>
          Gemini API 키를 저장하면 자연스러운 AI 성우 나레이션(캐시 재사용)과
          문화유산 실시간 Q&A가 활성화됩니다. 키가 없어도 기기 음성(TTS)과 오프라인
          Q&A로 기본 동작합니다.
        </Text>

        <View style={styles.inputRow}>
          <TextInput
            value={keyDraft}
            onChangeText={setKeyDraft}
            placeholder="AIza... 형태의 Gemini API 키 입력"
            placeholderTextColor={THEME.inkLight}
            secureTextEntry={!showKey}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.apiInput}
          />
          <Pressable
            onPress={() => setShowKey((prev) => !prev)}
            style={styles.eyeBtn}
          >
            <Ionicons
              name={showKey ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={THEME.inkMuted}
            />
          </Pressable>
        </View>

        <Pressable onPress={handleSaveKey} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>
            {savedNotice ? '저장되었습니다 ✓' : 'API 키 로컬에 저장'}
          </Text>
        </Pressable>
      </View>

      {/* Reset Button */}
      <Pressable onPress={handleReset} style={styles.resetBtn}>
        <Ionicons name="trash-outline" size={16} color={THEME.danger} />
        <Text style={styles.resetBtnText}>스탬프 · 체크 · 메모 초기화</Text>
      </Pressable>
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
    paddingBottom: 32,
  },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.ink,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: THEME.cardWarm,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.primary,
  },
  statLabel: {
    fontSize: 11,
    color: THEME.inkMuted,
    marginTop: 2,
  },
  emptyHint: {
    fontSize: 13,
    lineHeight: 19,
    color: THEME.inkMuted,
  },
  journalList: {
    gap: 8,
  },
  journalItem: {
    backgroundColor: THEME.cardWarm,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    gap: 6,
  },
  journalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  journalName: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.ink,
  },
  stampTag: {
    backgroundColor: THEME.goldSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stampTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.gold,
  },
  journalNote: {
    fontSize: 13,
    lineHeight: 18,
    color: THEME.inkMuted,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
    marginTop: 4,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  optionPill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.cardWarm,
    alignItems: 'center',
  },
  optionPillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  optionText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  optionTextActive: {
    color: '#FFFFFF',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
    color: THEME.inkMuted,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 4,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  switchSub: {
    fontSize: 11,
    color: THEME.inkMuted,
    lineHeight: 15,
  },
  adminBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.accent,
    paddingVertical: 12,
    borderRadius: 12,
  },
  adminBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  cloudHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cloudPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  cloudPillOn: {
    backgroundColor: THEME.primarySoft,
  },
  cloudPillOff: {
    backgroundColor: THEME.bg,
  },
  cloudPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  cloudPillTextOn: {
    color: THEME.primary,
  },
  authLoggedBox: {
    gap: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  userEmail: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
    flex: 1,
  },
  roleBadge: {
    backgroundColor: THEME.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  roleBadgeAdmin: {
    backgroundColor: THEME.goldSoft,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.inkMuted,
  },
  roleBadgeTextAdmin: {
    color: THEME.gold,
  },
  authForm: {
    gap: 8,
  },
  authInput: {
    backgroundColor: THEME.cardWarm,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.ink,
  },
  authErr: {
    fontSize: 12,
    color: THEME.danger,
  },
  authBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  col: {
    flex: 1,
  },
  syncBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  signupBtn: {
    backgroundColor: THEME.primarySoft,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signupBtnText: {
    color: THEME.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  logoutBtn: {
    backgroundColor: THEME.bg,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
  },
  logoutBtnText: {
    color: THEME.inkMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  cloudMsg: {
    fontSize: 12,
    color: THEME.primary,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    backgroundColor: THEME.cardWarm,
    paddingHorizontal: 12,
  },
  apiInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: THEME.ink,
  },
  eyeBtn: {
    padding: 6,
  },
  saveBtn: {
    backgroundColor: THEME.primary,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EBC8C8',
    backgroundColor: '#FFF7F7',
  },
  resetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.danger,
  },
});
