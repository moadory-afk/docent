import AsyncStorage from '@react-native-async-storage/async-storage';

// 반값여행 신청 도우미 기기 로컬 저장.
// 개인정보(대표자·동반자)는 서버로 보내지 않고 이 기기에만 둔다.
export type SupportApplicant = {
  name: string;
  phone: string;
  residence: string;
  companions: string; // 동반자 이름(쉼표 구분) 또는 인원 메모
};

export type SupportTrip = {
  region: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  approvalNo: string;
  checks: Record<string, boolean>; // 신청 준비 체크리스트
  settleChecks: Record<string, boolean>; // 정산 준비 체크
};

const APPLICANT_KEY = 'nagildong-support-applicant-v1';
const TRIPS_KEY = 'nagildong-support-trips-v1';
export const RECEIPTS_KEY = 'nagildong-support-receipts-v1';

export type SupportReceipt = {
  id: string;
  region: string;
  title: string;
  amount: number;
  date: string;
  memo: string;
  payment?: string;
  photoDataUrl?: string;
};

export async function loadApplicant(): Promise<SupportApplicant> {
  try {
    const raw = await AsyncStorage.getItem(APPLICANT_KEY);
    if (raw) return { name: '', phone: '', residence: '', companions: '', ...JSON.parse(raw) };
  } catch {}
  return { name: '', phone: '', residence: '', companions: '' };
}

export async function saveApplicant(applicant: SupportApplicant): Promise<void> {
  await AsyncStorage.setItem(APPLICANT_KEY, JSON.stringify(applicant)).catch(() => {});
}

export async function loadTrip(region: string): Promise<SupportTrip> {
  const empty: SupportTrip = { region, startDate: '', endDate: '', approvalNo: '', checks: {}, settleChecks: {} };
  try {
    const raw = await AsyncStorage.getItem(TRIPS_KEY);
    if (raw) {
      const all = JSON.parse(raw) as Record<string, SupportTrip>;
      if (all[region]) return { ...empty, ...all[region] };
    }
  } catch {}
  return empty;
}

export async function saveTrip(trip: SupportTrip): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(TRIPS_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, SupportTrip>) : {};
    all[trip.region] = trip;
    await AsyncStorage.setItem(TRIPS_KEY, JSON.stringify(all));
  } catch {}
}

export async function loadReceipts(): Promise<SupportReceipt[]> {
  try {
    const raw = await AsyncStorage.getItem(RECEIPTS_KEY);
    return raw ? (JSON.parse(raw) as SupportReceipt[]) : [];
  } catch {
    return [];
  }
}

// ── 날짜 유틸 (로컬 날짜 기준) ──
export function parseDate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(value: string, days: number): string {
  const d = parseDate(value);
  if (!d) return '';
  d.setDate(d.getDate() + days);
  return formatDate(d);
}

export function todayStr(): string {
  return formatDate(new Date());
}

export function diffDays(from: string, to: string): number | null {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) return null;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

// 동반자 입력에서 총 인원 추정: 쉼표 이름 수 + 대표자, 숫자만 있으면 그 수 + 대표자
export function partySize(applicant: SupportApplicant): number {
  const text = applicant.companions.trim();
  if (!text) return 1;
  if (/^\d+$/.test(text)) return 1 + Number(text);
  return 1 + text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).length;
}
