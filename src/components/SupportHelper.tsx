import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { useT } from '@/i18n';
import { formatRecordDate } from '@/utils/dateFormat';
import { paymentMatchesRule, supportApplyUrlFor, supportRuleFor } from '@/data/supportRegions';
import {
  addDays, assignReceiptTrips, diffDays, emptyTrip, loadApplicant, loadReceipts, loadTrips, partySize, pickTripForRegion,
  saveApplicant, saveReceipts, saveTrip, saveTrips, todayStr,
  type SupportApplicant, type SupportReceipt, type SupportTrip,
} from '@/services/supportHelper';
import { loadSupportReminders, removeSupportReminder, saveSupportReminder } from '@/services/supportReminder';
import { ensureWebPushSubscription, getWebPushStatus, webPushStatusMessageKey, type WebPushStatus } from '@/services/webPush';

type Stage = 1 | 2 | 3;

// 웹 날짜 입력은 달력 아이콘뿐 아니라 입력 칸 어디를 눌러도 달력이 열리게 한다.
// (explore.tsx와 같은 방식 — 이미 스타일이 있으면 다시 넣지 않는다)
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('nagildong-date-style')) {
  const styleEl = document.createElement('style');
  styleEl.id = 'nagildong-date-style';
  styleEl.textContent =
    '.nagildong-date-field::-webkit-calendar-picker-indicator{opacity:0;position:absolute;right:0;width:100%;height:100%;cursor:pointer}' +
    '.nagildong-date-field{position:relative;cursor:pointer}';
  document.head.appendChild(styleEl);
}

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
  const [trip, setTrip] = useState<SupportTrip>(() => emptyTrip(region));
  const [receipts, setReceipts] = useState<SupportReceipt[]>([]);
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [manualCopyText, setManualCopyText] = useState('');
  const [reminders, setReminders] = useState<{ settle: boolean }>({ settle: false });
  const [pushStatus, setPushStatus] = useState<WebPushStatus | null>(null);

  useEffect(() => {
    if (!visible) return;
    loadApplicant().then(setApplicant);
    // 보관함과 같은 여행 단위로 본다. 기존 지역 단위 서류는 여행에 연결한다.
    (async () => {
      const [trips, all] = await Promise.all([loadTrips(), loadReceipts()]);
      const assigned = assignReceiptTrips(trips, all);
      if (assigned.changed) {
        await Promise.all([saveTrips(assigned.trips), saveReceipts(assigned.receipts)]);
      }
      const current = pickTripForRegion(assigned.trips, region);
      setTrip(current);
      setReceipts(assigned.receipts.filter((r) =>
        r.tripId === current.id || (!r.tripId && r.region === region)));
    })().catch(() => {});
    loadSupportReminders().then((list) => {
      const settle = list.some((r) => r.courseId === courseId && r.kind === 'settle');
      setReminders({ settle });
      if (settle) void getWebPushStatus().then(setPushStatus).catch(() => {});
      else setPushStatus(null);
    });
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

  // 보관함 항목 중 금액·환급 계산은 영수증만, 인증사진·숙박확인서는 챙긴 장수만 센다.
  const expenseReceipts = receipts.filter((r) => !r.kind || r.kind === 'receipt');
  const photoDocs = receipts.filter((r) => r.kind === 'photo');
  const lodgingDocs = receipts.filter((r) => r.kind === 'lodging');
  const spent = expenseReceipts.reduce((sum, r) => sum + r.amount, 0);
  const expectedRefund = Math.min(cap, Math.round(spent * rule.refundRate));
  const badReceipts = expenseReceipts.filter((r) => !paymentMatchesRule(rule, r.payment));

  // 신청 단계 제출물은 정보·날짜·신분증뿐이다. 결제수단·인증사진·소비액은
  // 신청 때 계획서를 내는 게 아니라 여행 중에 지키고 챙기는 조건이라 2단계에 둔다.
  const checklist: { id: string; label: string }[] = [
    { id: 'info', label: t('신청 정보 확인 — 대표자·동반자·개인정보 동의') },
    { id: 'dates', label: t('여행 날짜 확정') },
    { id: 'id', label: `${t('신분증 준비')} — ${t(rule.documents)}` },
  ];
  const travelList: { id: string; label: string }[] = [
    { id: 'photo', label: t('지정 관광지 {n}곳 인증사진 찍어 보관함에 넣기 (전원 얼굴이 보이게)', { n: rule.photoCount }) },
    { id: 'receipts', label: `${t('영수증 보관함에 넣기')} — ${t(rule.paymentLabel)}` },
    { id: 'minspend', label: t('최소 소비액 {amount}원 이상 사용하기', { amount: minSpend.toLocaleString() }) },
    { id: 'lodging', label: t('숙박 시 숙박확인서 받아 보관함에 넣기') },
  ];
  const settleList: { id: string; label: string }[] = [
    { id: 'photos', label: t('보관함 인증사진 {n}장 제출', { n: rule.photoCount }) },
    { id: 'receipts', label: t('보관함 영수증·결제내역 제출') },
    { id: 'lodging', label: t('숙박 시 숙박확인서·결제 영수증 제출') },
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
    const done = () => {
      setCopied(true);
      setManualCopyText('');
      setMessage(t('입력값을 복사했어요. 공식 신청 페이지에 붙여넣으세요.'));
      setTimeout(() => setCopied(false), 2500);
    };
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      // iOS 사파리는 비동기 대기 후에는 사용자 동작 권한이 풀려 복사가 막힌다.
      // 그래서 동기 방식(execCommand)을 먼저, 클릭 동작 안에서 바로 시도한다.
      try {
        const ta = document.createElement('textarea');
        ta.value = lines;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        ta.style.fontSize = '16px'; // iOS 자동 확대 방지
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, lines.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) { done(); return; }
      } catch {}
      // 클립보드 API 폴백 (권한 거부·비보안 컨텍스트면 실패할 수 있다)
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(lines);
          done();
          return;
        }
      } catch {}
      // 그래도 안 되면 조용히 실패하지 않고 직접 복사할 수 있게 내용을 보여준다.
      setManualCopyText(lines);
      setMessage(t('자동 복사가 안 됐어요. 아래 내용을 길게 눌러 복사해 주세요.'));
      return;
    }
    try {
      await Share.share({ message: lines });
    } catch {
      setManualCopyText(lines);
      setMessage(t('자동 복사가 안 됐어요. 아래 내용을 길게 눌러 복사해 주세요.'));
    }
  };

  const openOfficial = () => {
    const url = applyUrl && !applyUrl.includes('visitkorea') ? applyUrl : supportApplyUrlFor(region);
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank', 'noopener,noreferrer');
    else void Linking.openURL(url);
  };

  const toggleSettleReminder = async () => {
    if (reminders.settle) {
      await removeSupportReminder(courseId, 'settle');
      setReminders({ settle: false });
      setPushStatus(null);
      return;
    }
    if (!settleDeadline) { setMessage(t('여행 날짜를 먼저 입력해 주세요.')); return; }
    // 권한 요청 + 웹푸시 구독. 기다리면 iOS에서 Promise가 아닌 반환값에
    // 걸려 저장이 막힐 수 있어 시작만 하고 예약 저장을 먼저 끝낸다.
    const pushPromise = ensureWebPushSubscription().catch(() => 'error' as WebPushStatus);
    await saveSupportReminder({ courseId, courseTitle, region, applyDate: settleDeadline, kind: 'settle' });
    setReminders({ settle: true });
    // 구독 결과를 버리지 않고 미설정/거부/게스트를 구분해 보여준다.
    const status = await pushPromise;
    setPushStatus(status);
    setMessage(t(webPushStatusMessageKey(status)));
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

  // 여행 날짜는 직접 타이핑하지 않고 달력에서 고른다. 웹에서는 입력 칸
  // 어디를 눌러도(showPicker + 달력 아이콘 영역을 칸 전체로 확장) 달력이 열린다.
  const dateInput = (value: string, onChange: (v: string) => void, label: string) => (
    <View style={styles.flex}>
      <Text style={styles.dateLabel}>{label}</Text>
      {Platform.OS === 'web' ? React.createElement('input', {
        type: 'date',
        value,
        'aria-label': label,
        className: 'nagildong-date-field',
        onClick: (e: any) => { try { e.currentTarget.showPicker(); } catch {} },
        onChange: (e: any) => onChange(e.target.value),
        style: {
          width: '100%', boxSizing: 'border-box', minWidth: 0,
          border: `1px solid ${THEME.border}`, borderRadius: RADIUS.md,
          padding: '10px 12px', fontSize: 15, fontFamily: 'inherit',
          background: THEME.card, color: THEME.ink, cursor: 'pointer',
        },
      }) : (
        <TextInput
          value={value} onChangeText={onChange} placeholder="2026-12-20"
          placeholderTextColor={THEME.inkMuted} style={styles.input}
        />
      )}
    </View>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t(region)} {t('반값여행 신청 도우미')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('닫기')} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={THEME.ink} />
            </Pressable>
          </View>
          <View style={styles.stageRow}>
            {([t('1 신청'), t('2 여행 중'), t('3 정산 제출')] as const).map((label, i) => (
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

                <View style={styles.row2}>
                  <Text style={[styles.section, styles.flex]}>{t('여행 날짜')}</Text>
                  <Pressable
                    onPress={() => { setTrip(emptyTrip(region)); setReceipts([]); setMessage(t('새 여행으로 시작해요. 날짜를 입력하면 보관함에 별도 여행으로 나타나요.')); }}
                    accessibilityRole="button"
                    style={styles.newTripBtn}
                  >
                    <Text style={styles.newTripText}>+ {t('새 여행')}</Text>
                  </Pressable>
                </View>
                <View style={styles.row2}>
                  {dateInput(trip.startDate, (v) => updateTrip({ startDate: v }), t('시작일'))}
                  {dateInput(trip.endDate, (v) => updateTrip({ endDate: v }), t('종료일'))}
                </View>
                {dateOrderBad ? <Text style={styles.warn}>{t('종료일이 시작일보다 빨라요.')}</Text> : null}
                {applyDeadline ? (
                  <Text style={applyLate ? styles.warn : styles.helper}>
                    {t('신청 마감: {date} (출발 {n}일 전까지)', { date: applyDeadline, n: rule.applyLeadDays })}
                    {applyLate ? ` — ${t('마감이 지났어요. 날짜를 바꿔 보세요.')}` : ''}
                  </Text>
                ) : null}

                <Text style={styles.section}>{t('신청 체크리스트')}</Text>
                <Text style={styles.helper}>
                  {t('신청 때는 정보·날짜·신분증만 내요. 인증사진·영수증·숙박확인서는 여행 중에 챙겨 보관함에 넣어두고 정산 때 제출해요.')}
                </Text>
                {checklist.map((item) => checkRow(item, !!trip.checks[item.id], () =>
                  updateTrip({ checks: { ...trip.checks, [item.id]: !trip.checks[item.id] } })))}

                <Pressable onPress={() => void copySummary()} accessibilityRole="button" style={styles.outlineBtn}>
                  <Text style={styles.outlineBtnText}>{copied ? `✓ ${t('복사됨')}` : t('입력값 복사하기')}</Text>
                </Pressable>
                {manualCopyText ? (
                  <TextInput
                    value={manualCopyText} editable={false} multiline selectTextOnFocus
                    style={[styles.input, styles.manualCopy]}
                  />
                ) : null}

                <Text style={styles.section}>{t('승인번호')}</Text>
                {input(trip.approvalNo, (v) => updateTrip({ approvalNo: v }), t('승인 문자·알림톡의 승인번호'))}
              </>
            ) : null}

            {stage === 2 ? (
              <>
                <Text style={styles.section}>{t('여행 중 챙기기')}</Text>
                <Text style={styles.helper}>
                  {t('인증사진·영수증·숙박확인서는 신청 때 내는 게 아니에요. 여행 중에 챙겨 내 산책의 지원금 보관함에 넣어두세요.')}
                </Text>
                {travelList.map((item) => checkRow(item, !!trip.travelChecks[item.id], () =>
                  updateTrip({ travelChecks: { ...trip.travelChecks, [item.id]: !trip.travelChecks[item.id] } })))}
                <Text style={styles.helper}>
                  {t('보관함 현황')}: {t('인증사진')} {photoDocs.length}{t('장')} · {t('영수증')} {expenseReceipts.length}{t('건')} · {t('숙박확인서')} {lodgingDocs.length}{t('건')}
                </Text>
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
                <Text style={styles.helper}>{t('결제수단')}: {t(rule.paymentLabel)}</Text>
                {badReceipts.length > 0 ? (
                  <Text style={styles.warn}>
                    {t('결제수단이 지역 규칙과 다른 영수증이 {n}건 있어요. 인정되지 않을 수 있어요.', { n: badReceipts.length })}
                  </Text>
                ) : null}
                {expenseReceipts.map((r) => (
                  <View key={r.id} style={styles.receiptRow}>
                    <Text style={styles.flex}>{r.title} · {formatRecordDate(r.date)}</Text>
                    <Text style={!paymentMatchesRule(rule, r.payment) ? styles.warn : undefined}>
                      {r.amount.toLocaleString()}{t('원')}
                    </Text>
                  </View>
                ))}
                {expenseReceipts.length === 0 ? (
                  <Text style={styles.helper}>{t('아직 영수증이 없어요. 내 산책의 지원금 보관함에서 영수증을 추가하세요.')}</Text>
                ) : null}
              </>
            ) : null}

            {stage === 3 ? (
              <>
                <Text style={styles.section}>{t('정산 제출')}</Text>
                <Text style={styles.helper}>
                  {t('여행 중에 보관함에 챙겨둔 인증사진·영수증·숙박확인서를 여기서 제출해요.')}
                </Text>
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
                <Pressable onPress={() => void toggleSettleReminder()} accessibilityRole="button" style={styles.outlineBtn}>
                  <Text style={styles.outlineBtnText}>
                    {reminders.settle ? t('정산 마감 알림 예약됨 (누르면 취소)') : t('정산 마감 이틀 전 알림 예약')}
                  </Text>
                </Pressable>
                {reminders.settle && pushStatus ? (
                  <Text style={styles.helper} accessibilityLiveRegion="polite">
                    {t(webPushStatusMessageKey(pushStatus))}
                  </Text>
                ) : null}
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
  dateLabel: { ...TYPE.caption, fontFamily: FONT.sans, fontWeight: '700', color: THEME.inkMuted, marginBottom: 4 },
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
  manualCopy: { minHeight: 120, textAlignVertical: 'top', lineHeight: 21 },
  newTripBtn: { alignSelf: 'center', borderWidth: 1, borderColor: THEME.primary, borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6 },
  newTripText: { fontFamily: FONT.sans, fontWeight: '700', fontSize: 13, color: THEME.primary },
});
