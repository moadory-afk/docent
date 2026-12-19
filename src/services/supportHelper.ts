import AsyncStorage from '@react-native-async-storage/async-storage';
import { ownerStorageKey } from './ownerStorage';

// 반값여행 신청 도우미 기기 로컬 저장.
// 개인정보(대표자·동반자)는 서버로 보내지 않고 이 기기에만 둔다.
// 저장 키는 계정별로 나눠(ownerStorage) 로그아웃 후 다음 계정에 보이지 않게 한다.
export type SupportApplicant = {
  name: string;
  phone: string;
  residence: string;
  companions: string; // 동반자 이름(쉼표 구분) 또는 인원 메모
};

export type SupportTrip = {
  id: string; // 여행 식별자. 날짜를 고쳐도 영수증 연결이 끊기지 않게 고정한다.
  region: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  approvalNo: string;
  checks: Record<string, boolean>; // 신청 체크리스트 (정보·날짜·신분증)
  travelChecks: Record<string, boolean>; // 여행 중 챙기기 (인증사진·영수증·숙박확인서)
  settleChecks: Record<string, boolean>; // 정산 제출 체크
  createdAt?: number;
  updatedAt?: number;
};

const APPLICANT_KEY = 'nagildong-support-applicant-v1';
const TRIPS_KEY = 'nagildong-support-trips-v1';
export const RECEIPTS_KEY = 'nagildong-support-receipts-v1';

export type SupportDocKind = 'receipt' | 'photo' | 'lodging';

export type SupportReceipt = {
  id: string;
  tripId?: string; // 소속 여행. 없으면 기존 저장분이라 지역·날짜로 연결한다.
  kind?: SupportDocKind; // 없으면 영수증 (기존 저장분)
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
    const raw = await AsyncStorage.getItem(await ownerStorageKey(APPLICANT_KEY));
    if (raw) return { name: '', phone: '', residence: '', companions: '', ...JSON.parse(raw) };
  } catch {}
  return { name: '', phone: '', residence: '', companions: '' };
}

export async function saveApplicant(applicant: SupportApplicant): Promise<void> {
  await AsyncStorage.setItem(await ownerStorageKey(APPLICANT_KEY), JSON.stringify(applicant)).catch(() => {});
}

export function newDocId(): string {
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function newTripId(): string {
  return `trip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyTrip(region: string): SupportTrip {
  return {
    id: newTripId(), region, startDate: '', endDate: '', approvalNo: '',
    checks: {}, travelChecks: {}, settleChecks: {}, createdAt: Date.now(), updatedAt: Date.now(),
  };
}

function normalizeTrip(raw: Partial<SupportTrip>, regionFallback = ''): SupportTrip {
  const region = raw.region || regionFallback;
  return {
    ...emptyTrip(region),
    ...raw,
    // 기존 지역 키 저장분은 지역+날짜로 결정적 ID를 줘서 재실행해도 같은 여행이 된다.
    id: raw.id || `legacy-${region}-${raw.startDate || 'nodate'}-${raw.endDate || 'nodate'}`,
    region,
    checks: raw.checks || {},
    travelChecks: raw.travelChecks || {},
    settleChecks: raw.settleChecks || {},
  };
}

// 여행 목록. 기존 저장 형태(지역을 키로 한 객체)와 새 형태(배열)를 모두 읽고,
// 같은 지역을 날짜가 다르게 여러 번 가도 각각 별도 여행으로 유지한다.
export async function loadTrips(): Promise<SupportTrip[]> {
  try {
    const raw = await AsyncStorage.getItem(await ownerStorageKey(TRIPS_KEY));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SupportTrip[] | Record<string, SupportTrip>;
    const list = Array.isArray(parsed)
      ? parsed.map((trip) => normalizeTrip(trip))
      : Object.entries(parsed).map(([region, trip]) => normalizeTrip(trip, region));
    if (!Array.isArray(parsed)) {
      await AsyncStorage.setItem(await ownerStorageKey(TRIPS_KEY), JSON.stringify(list)).catch(() => {});
    }
    return list;
  } catch {
    return [];
  }
}

export async function saveTrips(trips: SupportTrip[]): Promise<void> {
  await AsyncStorage.setItem(await ownerStorageKey(TRIPS_KEY), JSON.stringify(trips)).catch(() => {});
}

// 도우미에서 열 여행 고르기: 여행 중 > 다가오는 여행 > 최근 수정 순.
// 없으면 새 여행(아직 저장 안 됨)을 돌려준다.
export function pickTripForRegion(trips: SupportTrip[], region: string): SupportTrip {
  const mine = trips.filter((trip) => trip.region === region);
  if (mine.length === 0) return emptyTrip(region);
  const today = todayStr();
  const rank = (trip: SupportTrip) => {
    if (trip.startDate && trip.endDate && trip.startDate <= today && today <= trip.endDate) return 0;
    if (trip.startDate && trip.startDate > today) return 1;
    if (!trip.startDate) return 2;
    return 3;
  };
  return [...mine].sort((a, b) =>
    rank(a) - rank(b)
    || (a.startDate || '9999').localeCompare(b.startDate || '9999')
    || (b.updatedAt || 0) - (a.updatedAt || 0))[0];
}

export async function loadTrip(region: string): Promise<SupportTrip> {
  return pickTripForRegion(await loadTrips(), region);
}

export async function saveTrip(trip: SupportTrip): Promise<void> {
  const trips = await loadTrips();
  const next = { ...trip, updatedAt: Date.now() };
  const idx = trips.findIndex((item) => item.id === trip.id);
  if (idx >= 0) trips[idx] = next;
  else trips.push(next);
  await saveTrips(trips);
}

export async function deleteTrip(tripId: string): Promise<void> {
  await saveTrips((await loadTrips()).filter((trip) => trip.id !== tripId));
}

export async function loadReceipts(): Promise<SupportReceipt[]> {
  try {
    const raw = await AsyncStorage.getItem(await ownerStorageKey(RECEIPTS_KEY));
    return raw ? (JSON.parse(raw) as SupportReceipt[]) : [];
  } catch {
    return [];
  }
}

export async function saveReceipts(receipts: SupportReceipt[]): Promise<void> {
  await AsyncStorage.setItem(await ownerStorageKey(RECEIPTS_KEY), JSON.stringify(receipts)).catch(() => {});
}

// tripId 없는 기존 서류를 여행에 연결한다. 날짜가 여행 기간 안에 드는 여행을
// 우선하고, 맞는 여행이 없으면 지역별 기존 여행을 하나 만들어 붙인다.
export function assignReceiptTrips(
  trips: SupportTrip[],
  receipts: SupportReceipt[],
): { trips: SupportTrip[]; receipts: SupportReceipt[]; changed: boolean } {
  const nextTrips = [...trips];
  let changed = false;
  const nextReceipts = receipts.map((receipt) => {
    if (receipt.tripId && nextTrips.some((trip) => trip.id === receipt.tripId)) return receipt;
    const sameRegion = nextTrips.filter((trip) => trip.region === receipt.region);
    const inRange = sameRegion.find((trip) =>
      trip.startDate && receipt.date >= trip.startDate && receipt.date <= (trip.endDate || trip.startDate));
    let target = inRange || (sameRegion.length === 1 ? sameRegion[0] : undefined);
    if (!target) {
      target = {
        ...emptyTrip(receipt.region),
        id: `legacy-${receipt.region}-docs`,
        startDate: receipt.date,
        endDate: receipt.date,
      };
      nextTrips.push(target);
    } else if (target.id.endsWith('-docs')) {
      // 기존 서류 묶음 여행은 서류 날짜 범위로 기간을 넓힌다.
      if (receipt.date < target.startDate) target.startDate = receipt.date;
      if (receipt.date > target.endDate) target.endDate = receipt.date;
    }
    changed = true;
    return { ...receipt, tripId: target.id };
  });
  return { trips: nextTrips, receipts: nextReceipts, changed };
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
