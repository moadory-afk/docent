import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { Card } from '@/components/ui';
import { SUPPORT_PAYMENT_OPTIONS, SUPPORT_REGIONS, paymentMatchesRule, supportRuleFor } from '@/data/supportRegions';
import {
  addDays, assignReceiptTrips, deleteTrip, diffDays, emptyTrip, loadApplicant,
  loadReceipts, loadTrips, newDocId, partySize, saveReceipts, saveTrip, saveTrips, todayStr,
  type SupportDocKind, type SupportReceipt, type SupportTrip,
} from '@/services/supportHelper';
import { useT } from '@/i18n';
import { formatRecordDate } from '@/utils/dateFormat';

// 지자체 여행지원(지역사랑 휴가지원 등) 정산 서류 보관함.
// 서류는 지역이 아니라 여행(지역+날짜) 단위로 관리한다. 같은 지역을 두 번
// 가도 날짜가 다르면 별도 여행 카드가 되고, 소비액·예상 환급도 여행별로 센다.
// 신청 도우미에서 만든 여행이 그대로 여기로 이어진다.
type KindFilter = 'all' | SupportDocKind;

export default function SupportVault() {
  const t = useT();
  const [trips, setTrips] = useState<SupportTrip[]>([]);
  const [receipts, setReceipts] = useState<SupportReceipt[]>([]);
  const [party, setParty] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [message, setMessage] = useState('');

  // 새 여행 만들기 폼
  const [showNewTrip, setShowNewTrip] = useState(false);
  const [newRegion, setNewRegion] = useState(SUPPORT_REGIONS[0]);
  const [newStart, setNewStart] = useState(todayStr());
  const [newEnd, setNewEnd] = useState(todayStr());
  const [newApproval, setNewApproval] = useState('');

  // 서류 추가 폼 (선택한 여행에 바로 저장, 지역을 다시 고르지 않는다)
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayStr());
  const [memo, setMemo] = useState('');
  const [payment, setPayment] = useState('card');
  const [kind, setKind] = useState<SupportDocKind>('receipt');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  useEffect(() => {
    (async () => {
      const [loadedTrips, loadedReceipts, applicant] = await Promise.all([
        loadTrips(), loadReceipts(), loadApplicant(),
      ]);
      // 기존 지역 단위 서류를 여행에 연결해 저장한다.
      const assigned = assignReceiptTrips(loadedTrips, loadedReceipts);
      if (assigned.changed) {
        await Promise.all([saveTrips(assigned.trips), saveReceipts(assigned.receipts)]);
      }
      setTrips(assigned.trips);
      setReceipts(assigned.receipts);
      setParty(partySize(applicant));
    })().catch(() => {});
  }, []);

  const selected = trips.find((trip) => trip.id === selectedId) || null;
  const today = todayStr();

  const docsOf = (tripId: string) => receipts.filter((r) => r.tripId === tripId);
  const summaryOf = (trip: SupportTrip) => {
    const docs = docsOf(trip.id);
    const expense = docs.filter((r) => !r.kind || r.kind === 'receipt');
    const spent = expense.reduce((sum, r) => sum + r.amount, 0);
    const rule = supportRuleFor(trip.region);
    const isTeam = party >= 2;
    const minSpend = isTeam ? rule.minSpendTeam : rule.minSpendPersonal;
    const cap = isTeam ? rule.refundCapTeam : rule.refundCapPersonal;
    return {
      docs,
      spent,
      minSpend,
      refund: Math.min(cap, Math.round(spent * rule.refundRate)),
      photoCount: docs.filter((r) => r.kind === 'photo').length,
      receiptCount: expense.length,
      lodgingCount: docs.filter((r) => r.kind === 'lodging').length,
      settleDeadline: trip.endDate ? addDays(trip.endDate, rule.settleDays) : '',
    };
  };

  const statusOf = (trip: SupportTrip): string => {
    if (trip.settleChecks.submit) return t('정산 완료');
    if (trip.startDate && trip.endDate && trip.startDate <= today && today <= trip.endDate) return t('여행 중');
    if (trip.endDate && trip.endDate < today) return t('정산 대기');
    if (trip.approvalNo) return t('신청 완료');
    return t('신청 준비');
  };

  const sortedTrips = useMemo(() => [...trips].sort((a, b) => {
    const rank = (trip: SupportTrip) => {
      if (trip.settleChecks.submit) return 3;
      if (trip.startDate && trip.endDate && trip.startDate <= today && today <= trip.endDate) return 0;
      if (trip.startDate && trip.startDate > today) return 1;
      return 2;
    };
    return rank(a) - rank(b)
      || (a.startDate || '9999').localeCompare(b.startDate || '9999')
      || (b.updatedAt || 0) - (a.updatedAt || 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [trips]);

  const persistReceipts = (next: SupportReceipt[]) => {
    setReceipts(next);
    void saveReceipts(next);
  };

  const createTrip = () => {
    if (!newStart || !newEnd || newEnd < newStart) {
      setMessage(t('여행 날짜를 확인해 주세요.'));
      return;
    }
    const duplicate = trips.find((trip) =>
      trip.region === newRegion && trip.startDate === newStart && trip.endDate === newEnd);
    if (duplicate) {
      setSelectedId(duplicate.id);
      setShowNewTrip(false);
      setMessage(t('같은 지역·날짜 여행이 이미 있어요.'));
      return;
    }
    const trip: SupportTrip = {
      ...emptyTrip(newRegion),
      startDate: newStart,
      endDate: newEnd,
      approvalNo: newApproval.trim(),
    };
    setTrips([...trips, trip]);
    void saveTrip(trip);
    setSelectedId(trip.id);
    setShowNewTrip(false);
    setNewApproval('');
    setMessage('');
  };

  const confirmRemoveTrip = (trip: SupportTrip) => {
    const text = t('이 여행과 보관한 서류를 모두 지울까요?');
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(text)) void removeTrip(trip);
      return;
    }
    Alert.alert(t('여행 삭제'), text, [
      { text: t('취소'), style: 'cancel' },
      { text: t('삭제'), style: 'destructive', onPress: () => void removeTrip(trip) },
    ]);
  };

  const removeTrip = async (trip: SupportTrip) => {
    setTrips(trips.filter((item) => item.id !== trip.id));
    persistReceipts(receipts.filter((r) => r.tripId !== trip.id));
    setSelectedId(null);
    await deleteTrip(trip.id);
  };

  const updateSelected = (patch: Partial<SupportTrip>) => {
    if (!selected) return;
    const next = { ...selected, ...patch };
    setTrips(trips.map((trip) => (trip.id === next.id ? next : trip)));
    void saveTrip(next);
  };

  const pickPhoto = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setMessage(t('사진은 웹에서 올릴 수 있어요.'));
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        // 기기 보관 용량을 아끼려고 가로 1000px로 줄여 저장한다.
        const img = new window.Image();
        img.onload = () => {
          const scale = Math.min(1, 1000 / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const addDoc = () => {
    if (!selected) return;
    const value = Number(amount.replace(/[^0-9]/g, ''));
    if (!title.trim() || (kind === 'receipt' && !value)) {
      setMessage(kind === 'receipt' ? t('항목과 금액을 입력해 주세요.') : t('항목을 입력해 주세요.'));
      return;
    }
    persistReceipts([
      {
        id: newDocId(),
        tripId: selected.id,
        kind,
        region: selected.region,
        title: title.trim(),
        amount: kind === 'receipt' ? value : 0,
        date: date || todayStr(),
        memo: memo.trim(),
        payment: kind === 'receipt' ? payment : undefined,
        photoDataUrl: photoDataUrl || undefined,
      },
      ...receipts,
    ]);
    setTitle('');
    setAmount('');
    setMemo('');
    setPhotoDataUrl('');
    setMessage(t('이 여행 보관함에 넣었어요.'));
  };

  const kindLabel = (k?: SupportDocKind) =>
    k === 'photo' ? t('인증사진') : k === 'lodging' ? t('숙박확인서') : t('영수증');
  const dateRange = (trip: SupportTrip) =>
    trip.startDate ? `${formatRecordDate(trip.startDate)} ~ ${formatRecordDate(trip.endDate || trip.startDate)}` : t('날짜 미정');

  const chip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipSelected]}
    >
      <Text style={[styles.chipText, active && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );

  // ── 여행 상세 ──
  if (selected) {
    const summary = summaryOf(selected);
    const rule = supportRuleFor(selected.region);
    const settleLeft = summary.settleDeadline ? diffDays(today, summary.settleDeadline) : null;
    const visibleDocs = summary.docs.filter((r) =>
      kindFilter === 'all' || (r.kind || 'receipt') === kindFilter);
    return (
      <View style={styles.wrap}>
        <Pressable onPress={() => { setSelectedId(null); setMessage(''); }} accessibilityRole="button" style={styles.backRow}>
          <Ionicons name="chevron-back" size={18} color={THEME.primary} />
          <Text style={styles.backText}>{t('여행 목록')}</Text>
        </Pressable>

        <Card style={styles.card}>
          <View style={styles.receiptHead}>
            <View style={styles.flex}>
              <Text style={styles.heading}>{t(selected.region)} · {dateRange(selected)}</Text>
              <Text style={styles.helper}>
                {statusOf(selected)}
                {selected.approvalNo ? ` · ${t('승인번호')} ${selected.approvalNo}` : ''}
                {settleLeft !== null && !selected.settleChecks.submit
                  ? ` · ${t('정산 마감')} ${summary.settleDeadline} (${settleLeft >= 0 ? `D-${settleLeft}` : t('마감 지남')})`
                  : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => confirmRemoveTrip(selected)}
              accessibilityRole="button"
              accessibilityLabel={t('여행 삭제')}
              style={styles.deleteBtn}
            >
              <Ionicons name="trash-outline" size={18} color={THEME.danger} />
            </Pressable>
          </View>
          <View style={styles.totalBox}>
            <Text style={styles.totalLine}>
              {t('누적 소비')} {summary.spent.toLocaleString()}{t('원')} · {t('예상 환급')} {summary.refund.toLocaleString()}{t('원')}
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, {
                width: `${Math.min(100, summary.minSpend ? (summary.spent / summary.minSpend) * 100 : 0)}%`,
              }]} />
            </View>
            <Text style={styles.helper}>
              {summary.spent >= summary.minSpend
                ? t('최소 소비액 {min}원을 채웠어요.', { min: summary.minSpend.toLocaleString() })
                : t('최소 소비액까지 {left}원 남았어요.', { left: (summary.minSpend - summary.spent).toLocaleString() })}
              {` · ${t('인증사진')} ${summary.photoCount}${t('장')} · ${t('영수증')} ${summary.receiptCount}${t('건')} · ${t('숙박확인서')} ${summary.lodgingCount}${t('건')}`}
            </Text>
          </View>
          <View style={styles.row2}>
            <TextInput
              value={selected.startDate}
              onChangeText={(v) => updateSelected({ startDate: v })}
              placeholder={t('시작일 2026-12-20')} placeholderTextColor={THEME.inkMuted}
              style={[styles.input, styles.flex]}
            />
            <TextInput
              value={selected.endDate}
              onChangeText={(v) => updateSelected({ endDate: v })}
              placeholder={t('종료일 2026-12-21')} placeholderTextColor={THEME.inkMuted}
              style={[styles.input, styles.flex]}
            />
          </View>
          <TextInput
            value={selected.approvalNo}
            onChangeText={(v) => updateSelected({ approvalNo: v })}
            placeholder={t('승인 문자·알림톡의 승인번호')} placeholderTextColor={THEME.inkMuted}
            style={styles.input}
          />
          <Pressable
            onPress={() => updateSelected({
              settleChecks: { ...selected.settleChecks, submit: !selected.settleChecks.submit },
            })}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!selected.settleChecks.submit }}
            style={styles.checkRow}
          >
            <Ionicons
              name={selected.settleChecks.submit ? 'checkbox' : 'square-outline'}
              size={22}
              color={selected.settleChecks.submit ? THEME.primary : THEME.inkMuted}
            />
            <Text style={styles.checkText}>{t('정산 제출 완료')}</Text>
          </Pressable>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.heading}>{t('이 여행에 넣기')}</Text>
          <View style={styles.chipRowWrap}>
            {(['receipt', 'photo', 'lodging'] as SupportDocKind[]).map((k) =>
              chip(kindLabel(k), kind === k, () => setKind(k)))}
          </View>
          <TextInput value={title} onChangeText={setTitle} placeholder={t('항목 (예: 숙소, 식당, 입장료)')} placeholderTextColor={THEME.inkMuted} style={styles.input} />
          {kind === 'receipt' ? (
            <View style={styles.row2}>
              <TextInput value={amount} onChangeText={setAmount} placeholder={t('금액 (원)')} placeholderTextColor={THEME.inkMuted} keyboardType="numeric" style={[styles.input, styles.flex]} />
              <TextInput value={date} onChangeText={setDate} placeholder="2026-12-15" placeholderTextColor={THEME.inkMuted} style={[styles.input, styles.flex]} />
            </View>
          ) : (
            <TextInput value={date} onChangeText={setDate} placeholder="2026-12-15" placeholderTextColor={THEME.inkMuted} style={styles.input} />
          )}
          <TextInput value={memo} onChangeText={setMemo} placeholder={t('메모 (선택)')} placeholderTextColor={THEME.inkMuted} style={styles.input} />
          {kind === 'receipt' ? (
            <>
              <Text style={styles.helper}>{t('결제수단')}</Text>
              <View style={styles.chipRowWrap}>
                {SUPPORT_PAYMENT_OPTIONS.map((option) =>
                  chip(t(option.label), payment === option.value, () => setPayment(option.value)))}
              </View>
              {!paymentMatchesRule(rule, payment) ? (
                <Text style={styles.warn}>{t('이 지역은 {label} 결제만 인정돼요. 다른 결제수단은 환급에서 빠질 수 있어요.', { label: t(rule.paymentLabel) })}</Text>
              ) : null}
            </>
          ) : null}
          <View style={styles.row2}>
            <Pressable onPress={pickPhoto} accessibilityRole="button" style={({ pressed }) => [styles.photoBtn, pressed && styles.pressed]}>
              <Ionicons name="camera-outline" size={18} color={THEME.primary} />
              <Text style={styles.photoBtnText}>{photoDataUrl ? t('사진 선택됨') : t('사진 선택')}</Text>
            </Pressable>
            <Pressable onPress={addDoc} accessibilityRole="button" style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
              <Text style={styles.addBtnText}>{t('이 여행에 보관하기')}</Text>
            </Pressable>
          </View>
          {photoDataUrl ? <Image source={{ uri: photoDataUrl }} style={styles.photoPreview} resizeMode="cover" /> : null}
          {message ? <Text style={styles.helper}>{message}</Text> : null}
        </Card>

        <View style={styles.chipRowWrap}>
          {chip(t('전체'), kindFilter === 'all', () => setKindFilter('all'))}
          {(['receipt', 'photo', 'lodging'] as SupportDocKind[]).map((k) =>
            chip(kindLabel(k), kindFilter === k, () => setKindFilter(k)))}
        </View>

        {visibleDocs.map((r) => (
          <Card key={r.id} style={styles.card}>
            <View style={styles.receiptHead}>
              <View style={styles.flex}>
                <Text style={styles.receiptTitle}>{kindLabel(r.kind)} · {r.title}</Text>
                <Text style={styles.helper}>
                  {formatRecordDate(r.date)}
                  {(!r.kind || r.kind === 'receipt') ? ` · ${r.amount.toLocaleString()}${t('원')}` : ''}
                  {r.memo ? ` · ${r.memo}` : ''}
                  {r.payment && !paymentMatchesRule(rule, r.payment) ? ` · ${t('결제수단 주의')}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => persistReceipts(receipts.filter((item) => item.id !== r.id))}
                accessibilityRole="button"
                accessibilityLabel={t('삭제')}
                style={styles.deleteBtn}
              >
                <Ionicons name="trash-outline" size={18} color={THEME.danger} />
              </Pressable>
            </View>
            {r.photoDataUrl ? <Image source={{ uri: r.photoDataUrl }} style={styles.photoPreview} resizeMode="cover" /> : null}
          </Card>
        ))}
        {visibleDocs.length === 0 ? (
          <Text style={[styles.helper, styles.empty]}>{t('아직 이 여행에 보관한 서류가 없어요.')}</Text>
        ) : null}
      </View>
    );
  }

  // ── 여행 목록 ──
  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <Text style={styles.heading}>{t('지원금 보관함')}</Text>
        <Text style={styles.helper}>
          {t('여행별로 인증사진·영수증·숙박확인서를 챙겨 넣어두고 정산 때 제출하세요. 같은 지역도 날짜가 다르면 별도 여행으로 관리돼요.')}
        </Text>
        <Pressable
          onPress={() => setShowNewTrip(!showNewTrip)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
        >
          <Text style={styles.addBtnText}>+ {t('새 여행')}</Text>
        </Pressable>
        {message ? <Text style={styles.helper}>{message}</Text> : null}
      </Card>

      {showNewTrip ? (
        <Card style={styles.card}>
          <Text style={styles.heading}>{t('새 여행 만들기')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {SUPPORT_REGIONS.map((name) => chip(name, newRegion === name, () => setNewRegion(name)))}
          </ScrollView>
          <View style={styles.row2}>
            <TextInput value={newStart} onChangeText={setNewStart} placeholder={t('시작일 2026-12-20')} placeholderTextColor={THEME.inkMuted} style={[styles.input, styles.flex]} />
            <TextInput value={newEnd} onChangeText={setNewEnd} placeholder={t('종료일 2026-12-21')} placeholderTextColor={THEME.inkMuted} style={[styles.input, styles.flex]} />
          </View>
          <TextInput value={newApproval} onChangeText={setNewApproval} placeholder={t('승인번호 (선택)')} placeholderTextColor={THEME.inkMuted} style={styles.input} />
          <Pressable onPress={createTrip} accessibilityRole="button" style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.addBtnText}>{t('여행 만들기')}</Text>
          </Pressable>
        </Card>
      ) : null}

      {sortedTrips.map((trip) => {
        const summary = summaryOf(trip);
        const settleLeft = summary.settleDeadline ? diffDays(today, summary.settleDeadline) : null;
        return (
          <Pressable
            key={trip.id}
            onPress={() => { setSelectedId(trip.id); setKindFilter('all'); setMessage(''); }}
            accessibilityRole="button"
            style={({ pressed }) => [pressed && styles.pressed]}
          >
            <Card style={styles.card}>
              <View style={styles.receiptHead}>
                <View style={styles.flex}>
                  <Text style={styles.receiptTitle}>{t(trip.region)} · {dateRange(trip)}</Text>
                  <Text style={styles.helper}>
                    {statusOf(trip)}
                    {settleLeft !== null && !trip.settleChecks.submit
                      ? ` · ${t('정산 마감')} ${settleLeft >= 0 ? `D-${settleLeft}` : t('마감 지남')}`
                      : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.inkMuted} />
              </View>
              <Text style={styles.totalLine}>
                {t('누적 소비')} {summary.spent.toLocaleString()}{t('원')} · {t('예상 환급')} {summary.refund.toLocaleString()}{t('원')}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, {
                  width: `${Math.min(100, summary.minSpend ? (summary.spent / summary.minSpend) * 100 : 0)}%`,
                }]} />
              </View>
              <Text style={styles.helper}>
                {`${t('인증사진')} ${summary.photoCount}${t('장')} · ${t('영수증')} ${summary.receiptCount}${t('건')} · ${t('숙박확인서')} ${summary.lodgingCount}${t('건')}`}
              </Text>
            </Card>
          </Pressable>
        );
      })}
      {sortedTrips.length === 0 ? (
        <Text style={[styles.helper, styles.empty]}>
          {t('아직 여행이 없어요. 새 여행을 만들거나 신청 도우미에서 여행 날짜를 입력하면 여기에 나타나요.')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.md },
  card: { gap: SPACE.sm },
  heading: { ...TYPE.heading, fontFamily: FONT.sans, color: THEME.ink },
  helper: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted, lineHeight: 18 },
  totalBox: { backgroundColor: THEME.primarySoft, borderRadius: RADIUS.md, padding: SPACE.md, gap: 6 },
  totalLine: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink },
  progressTrack: { height: 8, borderRadius: RADIUS.pill, backgroundColor: THEME.border, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: THEME.primary },
  chipRow: { gap: 6, paddingVertical: 2 },
  chipRowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  warn: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.danger, fontWeight: '700', lineHeight: 18 },
  chip: {
    borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.pill,
    paddingHorizontal: 12, paddingVertical: 6, backgroundColor: THEME.card,
  },
  chipSelected: { borderColor: THEME.primary, backgroundColor: THEME.primarySoft },
  chipText: { fontSize: 13, fontFamily: FONT.sans, color: THEME.inkMuted },
  chipTextSelected: { color: THEME.primary, fontWeight: '700' },
  input: {
    borderWidth: 1, borderColor: THEME.border, borderRadius: RADIUS.md,
    paddingHorizontal: SPACE.md, paddingVertical: 10, fontSize: 15,
    fontFamily: FONT.sans, color: THEME.ink, backgroundColor: THEME.card,
  },
  row2: { flexDirection: 'row', gap: SPACE.sm },
  flex: { flex: 1 },
  photoBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: THEME.primary, borderRadius: RADIUS.md, paddingVertical: 12,
  },
  photoBtnText: { color: THEME.primary, fontWeight: '700', fontFamily: FONT.sans },
  addBtn: {
    backgroundColor: THEME.primary, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: SPACE.md,
  },
  addBtnText: { color: THEME.onPrimary, fontWeight: '700', fontFamily: FONT.sans },
  photoPreview: { width: '100%', height: 180, borderRadius: RADIUS.md },
  receiptHead: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm },
  receiptTitle: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  deleteBtn: { padding: 4 },
  empty: { textAlign: 'center', paddingVertical: SPACE.lg },
  pressed: { opacity: 0.75 },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
  backText: { fontFamily: FONT.sans, fontWeight: '700', color: THEME.primary },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, paddingVertical: 6 },
  checkText: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink },
});
