import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT } from '@/i18n';
import { SUPPORT_OFFICIAL_URL, paymentMatchesRule, supportRuleFor } from '@/data/supportRegions';
import {
  addDays, diffDays, loadApplicant, loadReceipts, loadTrip, partySize,
  saveApplicant, saveTrip, todayStr,
  type SupportApplicant, type SupportReceipt, type SupportTrip,
} from '@/services/supportHelper';
import { loadSupportReminders, removeSupportReminder, saveSupportReminder } from '@/services/supportReminder';

type Stage = 1 | 2 | 3;

export default function SupportHelper({
  visible, onClose, region, courseId, courseTitle, applyUrl,
}: {
  visible: boolean;
  onClose: () => void;
  region: string;
  courseId: string;
  courseTitle: string;
  applyUrl?: string;
}) {
  const t = useT();
  const rule = useMemo(() => supportRuleFor(region), [region]);
  const [stage, setStage] = useState<Stage>(1);
  const [applicant, setApplicant] = useState<SupportApplicant>({ name: '', phone: '', residence: '', companions: '' });
  const [trip, setTrip] = useState<SupportTrip>({ region, startDate: '', endDate: '', approvalNo: '', checks: {}, settleChecks: {} });
  const [receipts, setReceipts] = useState<SupportReceipt[]>([]);
  const [message, setMessage] = useState('');
  const [reminders, setReminders] = useState<{ apply: boolean; settle: boolean }>({ apply: false, settle: false });

  useEffect(() => {
    if (!visible) return;
    loadApplicant().then(setApplicant);
    loadTrip(region).then(setTrip);
    loadReceipts().then((all) => setReceipts(all.filter((r) => r.region === region)));
    loadSupportReminders().then((list) => setReminders({
      apply: list.some((r) => r.courseId === courseId && (r.kind || 'apply') === 'apply'),
      settle: list.some((r) => r.courseId === courseId && r.kind === 'settle'),
    }));
  }, [visible, region, courseId]);

  const updateApplicant = (patch: Partial<SupportApplicant>) => {
    const next = { ...applicant, ...patch };
    setApplicant(next);
    void saveApplicant(next);
  };
  const updateTrip = (patch: Partial<SupportTrip>) => {
    const next = { ...trip, ...patch };
    setTrip(next);
    void saveTrip(next);
  };

  const size = partySize(applicant);
  const isTeam = size >= 2;
  const minSpend = isTeam ? rule.minSpendTeam : rule.minSpendPersonal;
  const cap = isTeam ? rule.refundCapTeam : rule.refundCapPersonal;
  const applyDeadline = trip.startDate ? addDays(trip.startDate, -rule.applyLeadDays) : '';
  const settleDeadline = trip.endDate ? addDays(trip.endDate, rule.settleDays) : '';
  const today = todayStr();
  const applyLate = applyDeadline && diffDays(today, applyDeadline) !== null && (diffDays(today, applyDeadline) as number) < 0;
  const dateOrderBad = trip.startDate && trip.endDate && (diffDays(trip.startDate, trip.endDate) as number) < 0;
  const settleLeft = settleDeadline ? diffDays(today, settleDeadline) : null;

  const spent = receipts.reduce((sum, r) => sum + r.amount, 0);
  const expectedRefund = Math.min(cap, Math.round(spent * rule.refundRate));
  const badReceipts = receipts.filter((r) => !paymentMatchesRule(rule, r.payment));

  const checklist: { id: string; label: string }[] = [
    { id: 'id', label: `${t('신분증 준비')} — ${rule.documents}` },
    { id: 'payment', label: `${t('결제수단 준비')} — ${rule.paymentLabel}` },
    { id: 'photo', label: t('지정 관광지 {n}곳 인증사진 계획 (전원 얼굴이 보이게)', { n: rule.photoCount }) },
    { id: 'minspend', label: t('최소 소비액 {amount}원 이상 사용 계획', { amount: minSpend.toLocaleString() }) },
    { id: 'consent', label: t('개인정보 동의와 대표자 명의 결제 확인') },
  ];
  const settleList: { id: string; label: string }[] = [
    { id: 'photos', label: t('인증사진 {n}장 준비', { n: rule.photoCount }) },
    { id: 'receipts', label: t('영수증·결제내역 준비') },
    { id: 'lodging', label: t('숙박 시 숙박확인서·결제 영수증 준비') },
    { id: 'submit', label: t('정산 신청 1회만 가능 — 빠진 것 없는지 확인') },
  ];

  const copySummary = async () => {
    const lines = [
      `[${region} 반값여행 신청 정보]`,
      `유형: ${isTeam ? `팀 (${size}인)` : '개인 (1인)'}`,
      `대표자: ${applicant.name}`,
      `휴대폰: ${applicant.phone}`,
      `거주지: ${applicant.residence}`,
      applicant.companions ? `동반자: ${applicant.companions}` : '',
      trip.startDate ? `여행기간: ${trip.startDate} ~ ${trip.endDate || trip.startDate}` : '',
      trip.approvalNo ? `승인번호: ${trip.approvalNo}` : '',
    ].filter(Boolean).join('\n');
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(lines);
        setMessage(t('입력값을 복사했어요. 공식 신청 페이지에 붙여넣으세요.'));
      } else {
        await Share.share({ message: lines });
      }
    } catch {}
  };

  const openOfficial = () => {
    const url = applyUrl || SUPPORT_OFFICIAL_URL;
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
    else void Linking.openURL(url);
  };

  const toggleReminder = async (kind: 'apply' | 'settle') => {
    const date = kind === 'apply' ? applyDeadline : settleDeadline;
    if (reminders[kind]) {
      await removeSupportReminder(courseId, kind);
      setReminders({ ...reminders, [kind]: false });
      return;
    }
    if (!date) { setMessage(t('여행 날짜를 먼저 입력해 주세요.')); return; }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    await saveSupportReminder({ courseId, courseTitle, region, applyDate: date, kind });
    setReminders({ ...reminders, [kind]: true });
    setMessage(kind === 'apply' ? t('신청 마감 하루 전 알림을 예약했어요.') : t('정산 마감 이틀 전 알림을 예약했어요.'));
  };

  const checkRow = (
    item: { id: string; label: string },
    checked: boolean,
    onToggle: () => void,
  ) => (
    <Pressable key={item.id} onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }} style={styles.checkRow}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? THEME.primary : THEME.inkMuted} />
      <Text style={[styles.checkText, checked && styles.checkTextDone]}>{item.label}</Text>
    </Pressable>
  );

  const input = (
    value: string, onChangeText: (v: string) => void, placeholder: string,
    keyboardType?: 'phone-pad' | 'numeric',
  ) => (
    <TextInput
      value={value} onChangeText={onChangeText} placeholder={placeholder}
      placeholderTextColor={THEME.inkMuted} keyboardType={keyboardType} style={styles.input}
    />
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{region} {t('반값여행 신청 도우미')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('닫기')} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={THEME.ink} />
            </Pressable>
          </View>
          <View style={styles.stageRow}>
            {([t('1 신청 준비'), t('2 여행 중'), t('3 정산')] as const).map((label, i) => (
              <Pressable
                key={label} onPress={() => setStage((i + 1) as Stage)}
                accessibilityRole="tab" accessibilityState={{ selected: stage === i + 1 }}
                style={[styles.stageBtn, stage === i + 1 && styles.stageBtnActive]}
              >
                <Text style={[styles.stageText, stage === i + 1 && styles.stageTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {!rule.confirmed ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>
                  {t('⚠ 2026년 기준 안내입니다. 2027년 일정과 지원조건은 발표 후 달라질 수 있어요.')}
                </Text>
              </View>
            ) : null}
            {message ? <Text style={styles.message}>{message}</Text> : null}

            {stage === 1 ? (
              <>
                <Text style={styles.section}>{t('신청 정보 (이 기기에만 저장돼요)')}</Text>
                {input(applicant.name, (v) => updateApplicant({ name: v }), t('대표자 이름'))}
                {input(applicant.phone, (v) => updateApplicant({ phone: v }), t('휴대폰 번호'), 'phone-pad')}
                {input(applicant.residence, (v) => updateApplicant({ residence: v }), t('거주지 (예: 부산광역시)'))}
                {input(applicant.companions, (v) => updateApplicant({ companions: v }), t('동반자 이름 (쉼표 구분) 또는 인원수'))}
                <Text style={styles.helper}>
                  {isTeam ? t('팀 ({n}인) · 최소 {min}원 · 최대 {cap}원 환급', { n: size, min: minSpend.toLocaleString(), cap: cap.toLocaleString() })
                    : t('개인 (1인) · 최소 {min}원 · 최대 {cap}원 환급', { min: minSpend.toLocaleString(), cap: cap.toLocaleString() })}
                </Text>

                <Text style={styles.section}>{t('여행 날짜')}</Text>
                <View style={styles.row2}>
                  <View style={styles.flex}>{input(trip.startDate, (v) => updateTrip({ startDate: v }), t('시작일 2026-12-20'))}</View>
                  <View style={styles.flex}>{input(trip.endDate, (v) => updateTrip({ endDate: v }), t('종료일 2026-12-21'))}</View>
                </View>
                {dateOrderBad ? <Text style={styles.warn}>{t('종료일이 시작일보다 빨라요.')}</Text> : null}
                {applyDeadline ? (
                  <Text style={applyLate ? styles.warn : styles.helper}>
                    {t('신청 마감: {date} (출발 {n}일 전까지)', { date: applyDeadline, n: rule.applyLeadDays })}
                    {applyLate ? ` — ${t('마감이 지났어요. 날짜를 바꿔 보세요.')}` : ''}
                  </Text>
                ) : null}

                <Text style={styles.section}>{t('지역별 체크리스트')}</Text>
                {checklist.map((item) => checkRow(item, !!trip.checks[item.id], () =>
                  updateTrip({ checks: { ...trip.checks, [item.id]: !trip.checks[item.id] } })))}

                <View style={styles.row2}>
                  <Pressable onPress={openOfficial} accessibilityRole="button" style={[styles.primaryBtn, styles.flex]}>
                    <Text style={styles.primaryBtnText}>{t('공식 신청 페이지 열기')}</Text>
                  </Pressable>
                  <Pressable onPress={() => void copySummary()} accessibilityRole="button" style={[styles.outlineBtn, styles.flex]}>
                    <Text style={styles.outlineBtnText}>{t('입력값 복사하기')}</Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => void toggleReminder('apply')} accessibilityRole="button" style={styles.outlineBtn}>
                  <Text style={styles.outlineBtnText}>
                    {reminders.apply ? t('신청 마감 알림 예약됨 (누르면 취소)') : t('신청 마감 하루 전 알림 예약')}
                  </Text>
                </Pressable>

                <Text style={styles.section}>{t('승인번호')}</Text>
                {input(trip.approvalNo, (v) => updateTrip({ approvalNo: v }), t('승인 문자·알림톡의 승인번호'))}
              </>
            ) : null}

            {stage === 2 ? (
              <>
                <Text style={styles.section}>{t('소비 현황')}</Text>
                <View style={styles.totalBox}>
                  <Text style={styles.totalLine}>{t('누적 소비')} {spent.toLocaleString()}{t('원')}</Text>
                  <Text style={styles.totalLine}>
                    {spent >= minSpend
                      ? t('최소 소비액 {min}원을 채웠어요.', { min: minSpend.toLocaleString() })
                      : t('최소 소비액까지 {left}원 남았어요.', { left: (minSpend - spent).toLocaleString() })}
                  </Text>
                  <Text style={styles.grandTotal}>
                    {t('예상 환급')} {expectedRefund.toLocaleString()}{t('원')} ({Math.round(rule.refundRate * 100)}%, {t('한도')} {cap.toLocaleString()}{t('원')})
                  </Text>
                </View>
                <Text style={styles.helper}>{t('결제수단')}: {rule.paymentLabel}</Text>
                {badReceipts.length > 0 ? (
                  <Text style={styles.warn}>
                    {t('결제수단이 지역 규칙과 다른 영수증이 {n}건 있어요. 인정되지 않을 수 있어요.', { n: badReceipts.length })}
                  </Text>
                ) : null}
                {receipts.map((r) => (
                  <View key={r.id} style={styles.receiptRow}>
                    <Text style={styles.flex}>{r.title} · {r.date}</Text>
                    <Text style={!paymentMatchesRule(rule, r.payment) ? styles.warn : undefined}>
                      {r.amount.toLocaleString()}{t('원')}
                    </Text>
                  </View>
                ))}
                {receipts.length === 0 ? (
                  <Text style={styles.helper}>{t('아직 영수증이 없어요. 내 산책의 지원금 보관함에서 영수증을 추가하세요.')}</Text>
                ) : null}
              </>
            ) : null}

            {stage === 3 ? (
              <>
                <Text style={styles.section}>{t('정산 준비')}</Text>
                {settleDeadline ? (
                  <Text style={settleLeft !== null && settleLeft < 0 ? styles.warn : styles.helper}>
                    {t('정산 마감: {date} (여행 종료 후 {n}일 이내)', { date: settleDeadline, n: rule.settleDays })}
                    {settleLeft !== null && settleLeft >= 0 ? ` — ${t('{n}일 남았어요.', { n: settleLeft })}` : ''}
                    {settleLeft !== null && settleLeft < 0 ? ` — ${t('마감이 지났어요.')}` : ''}
                  </Text>
                ) : (
                  <Text style={styles.helper}>{t('1단계에서 여행 종료일을 입력하면 정산 마감일을 계산해요.')}</Text>
                )}
                {settleList.map((item) => checkRow(item, !!trip.settleChecks[item.id], () =>
                  updateTrip({ settleChecks: { ...trip.settleChecks, [item.id]: !trip.settleChecks[item.id] } })))}
                <View style={styles.totalBox}>
                  <Text style={styles.totalLine}>{t('누적 소비')} {spent.toLocaleString()}{t('원')}</Text>
                  <Text style={styles.grandTotal}>{t('예상 환급')} {expectedRefund.toLocaleString()}{t('원')}</Text>
                </View>
                <Pressable onPress={openOfficial} accessibilityRole="button" style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>{t('공식 정산·신청 페이지 열기')}</Text>
                </Pressable>
                <Pressable onPress={() => void toggleReminder('settle')} accessibilityRole="button" style={styles.outlineBtn}>
                  <Text style={styles.outlineBtnText}>
                    {reminders.settle ? t('정산 마감 알림 예약됨 (누르면 취소)') : t('정산 마감 이틀 전 알림 예약')}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: THEME.scrim, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '92%', backgroundColor: THEME.bg,
    borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg,
    paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, paddingBottom: SPACE.lg, gap: SPACE.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...TYPE.heading, fontFamily: FONT.serif, color: THEME.ink, flex: 1 },
  closeBtn: { width: 40, height: 40, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: THEME.cardWarm },
  stageRow: { flexDirection: 'row', gap: SPACE.sm },
  stageBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: THEME.border, backgroundColor: THEME.card,
  },
  stageBtnActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  stageText: { fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  stageTextActive: { color: THEME.onPrimary },
  body: { gap: SPACE.sm, paddingBottom: SPACE.lg },
  notice: { padding: SPACE.md, borderRadius: RADIUS.md, backgroundColor: THEME.accentSoft, borderWidth: 1, borderColor: THEME.accent },
  noticeText: { fontFamily: FONT.sans, fontWeight: '700', fontSize: 13, lineHeight: 19, color: THEME.accent },
  message: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.primary, fontWeight: '700' },
  section: { ...TYPE.bodyStrong, fontFamily: FONT.sans, color: THEME.ink, marginTop: SPACE.sm },
  helper: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, lineHeight: 18 },
  warn: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.danger, fontWeight: '700', lineHeight: 18 },
  input: {
    borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 10, fontSize: 15,
    fontFamily: FONT.sans, color: THEME.ink, backgroundColor: THEME.card,
  },
  row2: { flexDirection: 'row', gap: SPACE.sm },
  flex: { flex: 1 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm, paddingVertical: 6 },
  checkText: { flex: 1, ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink, lineHeight: 21 },
  checkTextDone: { color: THEME.inkMuted, textDecorationLine: 'line-through' },
  primaryBtn: { backgroundColor: THEME.accent, borderRadius: RADIUS.md, alignItems: 'center', paddingVertical: 13 },
  primaryBtnText: { color: THEME.onAccent, fontWeight: '700', fontFamily: FONT.sans },
  outlineBtn: { borderWidth: 1, borderColor: THEME.primary, borderRadius: RADIUS.md, alignItems: 'center', paddingVertical: 13 },
  outlineBtnText: { color: THEME.primary, fontWeight: '700', fontFamily: FONT.sans },
  totalBox: { backgroundColor: THEME.primarySoft, borderRadius: RADIUS.md, padding: SPACE.md, gap: 4 },
  totalLine: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink },
  grandTotal: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '800', color: THEME.primary },
  receiptRow: { flexDirection: 'row', gap: SPACE.sm, paddingVertical: 4 },
});
