import React, { useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { FONT, RADIUS, SPACE, THEME, TYPE } from '@/constants/theme';
import { Card } from '@/components/ui';
import { SUPPORT_PAYMENT_OPTIONS, SUPPORT_REGIONS, paymentMatchesRule, supportRuleFor } from '@/data/supportRegions';
import { useT } from '@/i18n';

// 지자체 여행지원(지역사랑 휴가지원 등) 신청 서류 보관함.
// 영수증·지출 내역을 지역별로 모아 합계와 예상 환급액(50%)을 보여준다.
type Receipt = {
  id: string;
  region: string;
  title: string;
  amount: number;
  date: string;
  memo: string;
  payment?: string;
  photoDataUrl?: string;
};

const STORAGE_KEY = 'nagildong-support-receipts-v1';
const REFUND_RATIO = 0.5;

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function SupportVault() {
  const t = useT();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [region, setRegion] = useState(SUPPORT_REGIONS[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today());
  const [memo, setMemo] = useState('');
  const [payment, setPayment] = useState('card');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) setReceipts(JSON.parse(raw) as Receipt[]);
      })
      .catch(() => {});
  }, []);

  const persist = (next: Receipt[]) => {
    setReceipts(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  const pickPhoto = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setMessage(t('영수증 사진은 웹에서 올릴 수 있어요.'));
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

  const addReceipt = () => {
    const value = Number(amount.replace(/[^0-9]/g, ''));
    if (!title.trim() || !value) {
      setMessage(t('항목과 금액을 입력해 주세요.'));
      return;
    }
    persist([
      {
        id: `${Date.now()}`,
        region,
        title: title.trim(),
        amount: value,
        date: date || today(),
        memo: memo.trim(),
        payment,
        photoDataUrl: photoDataUrl || undefined,
      },
      ...receipts,
    ]);
    setTitle('');
    setAmount('');
    setMemo('');
    setPhotoDataUrl('');
    setMessage(t('보관함에 넣었어요.'));
  };

  const totals = useMemo(() => {
    const byRegion = new Map<string, number>();
    for (const r of receipts) byRegion.set(r.region, (byRegion.get(r.region) || 0) + r.amount);
    return [...byRegion.entries()].sort((a, b) => b[1] - a[1]);
  }, [receipts]);
  const grandTotal = receipts.reduce((sum, r) => sum + r.amount, 0);

  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <Text style={styles.heading}>{t('지원금 보관함')}</Text>
        <Text style={styles.helper}>
          {t('지역사랑 휴가지원(반값여행) 신청에 필요한 영수증과 지출 내역을 지역별로 모아둡니다. 신청은 지자체·관광공사 페이지에서 본인인증 후 진행해요.')}
        </Text>
        {totals.length > 0 ? (
          <View style={styles.totalBox}>
            {totals.map(([name, sum]) => (
              <Text key={name} style={styles.totalLine}>
                {name} · {sum.toLocaleString()}{t('원')} → {t('예상 환급')} {Math.round(sum * REFUND_RATIO).toLocaleString()}{t('원')}
              </Text>
            ))}
            <Text style={styles.grandTotal}>
              {t('전체')} {grandTotal.toLocaleString()}{t('원')} · {t('예상 환급')} {Math.round(grandTotal * REFUND_RATIO).toLocaleString()}{t('원')} (50%)
            </Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={styles.heading}>{t('영수증 추가')}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {SUPPORT_REGIONS.map((name) => (
            <Pressable
              key={name}
              onPress={() => setRegion(name)}
              accessibilityRole="radio"
              accessibilityState={{ selected: region === name }}
              style={[styles.chip, region === name && styles.chipSelected]}
            >
              <Text style={[styles.chipText, region === name && styles.chipTextSelected]}>{name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <TextInput value={title} onChangeText={setTitle} placeholder={t('항목 (예: 숙소, 식당, 입장료)')} placeholderTextColor={THEME.inkMuted} style={styles.input} />
        <View style={styles.row2}>
          <TextInput value={amount} onChangeText={setAmount} placeholder={t('금액 (원)')} placeholderTextColor={THEME.inkMuted} keyboardType="numeric" style={[styles.input, styles.flex]} />
          <TextInput value={date} onChangeText={setDate} placeholder="2026-12-15" placeholderTextColor={THEME.inkMuted} style={[styles.input, styles.flex]} />
        </View>
        <TextInput value={memo} onChangeText={setMemo} placeholder={t('메모 (선택)')} placeholderTextColor={THEME.inkMuted} style={styles.input} />
        <Text style={styles.helper}>{t('결제수단')}</Text>
        <View style={styles.chipRowWrap}>
          {SUPPORT_PAYMENT_OPTIONS.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => setPayment(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: payment === option.value }}
              style={[styles.chip, payment === option.value && styles.chipSelected]}
            >
              <Text style={[styles.chipText, payment === option.value && styles.chipTextSelected]}>{t(option.label)}</Text>
            </Pressable>
          ))}
        </View>
        {!paymentMatchesRule(supportRuleFor(region), payment) ? (
          <Text style={styles.warn}>{t('이 지역은 {label} 결제만 인정돼요. 다른 결제수단은 환급에서 빠질 수 있어요.', { label: supportRuleFor(region).paymentLabel })}</Text>
        ) : null}
        <View style={styles.row2}>
          <Pressable onPress={pickPhoto} accessibilityRole="button" style={({ pressed }) => [styles.photoBtn, pressed && styles.pressed]}>
            <Ionicons name="camera-outline" size={18} color={THEME.primary} />
            <Text style={styles.photoBtnText}>{photoDataUrl ? t('영수증 사진 선택됨') : t('영수증 사진')}</Text>
          </Pressable>
          <Pressable onPress={addReceipt} accessibilityRole="button" style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
            <Text style={styles.addBtnText}>{t('보관하기')}</Text>
          </Pressable>
        </View>
        {photoDataUrl ? <Image source={{ uri: photoDataUrl }} style={styles.photoPreview} resizeMode="cover" /> : null}
        {message ? <Text style={styles.helper}>{message}</Text> : null}
      </Card>

      {receipts.map((r) => (
        <Card key={r.id} style={styles.card}>
          <View style={styles.receiptHead}>
            <View style={styles.flex}>
              <Text style={styles.receiptTitle}>{r.region} · {r.title}</Text>
              <Text style={styles.helper}>{r.date} · {r.amount.toLocaleString()}{t('원')}{r.memo ? ` · ${r.memo}` : ''}{r.payment && !paymentMatchesRule(supportRuleFor(r.region), r.payment) ? ` · ${t('결제수단 주의')}` : ''}</Text>
            </View>
            <Pressable
              onPress={() => persist(receipts.filter((item) => item.id !== r.id))}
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
      {receipts.length === 0 ? (
        <Text style={[styles.helper, styles.empty]}>{t('아직 보관한 영수증이 없어요. 여행 중 영수증을 찍어 바로 넣어두세요.')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACE.md },
  card: { gap: SPACE.sm },
  heading: { ...TYPE.heading, fontFamily: FONT.sans, color: THEME.ink },
  helper: { ...TYPE.caption, fontFamily: FONT.sans, color: THEME.inkMuted },
  totalBox: { backgroundColor: THEME.primarySoft, borderRadius: RADIUS.md, padding: SPACE.md, gap: 4 },
  totalLine: { ...TYPE.body, fontFamily: FONT.sans, color: THEME.ink },
  grandTotal: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '800', color: THEME.primary },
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
    flex: 1, backgroundColor: THEME.primary, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', paddingVertical: 12,
  },
  addBtnText: { color: THEME.onPrimary, fontWeight: '700', fontFamily: FONT.sans },
  photoPreview: { width: '100%', height: 180, borderRadius: RADIUS.md },
  receiptHead: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACE.sm },
  receiptTitle: { ...TYPE.body, fontFamily: FONT.sans, fontWeight: '700', color: THEME.ink },
  deleteBtn: { padding: 4 },
  empty: { textAlign: 'center', paddingVertical: SPACE.lg },
  pressed: { opacity: 0.75 },
});
