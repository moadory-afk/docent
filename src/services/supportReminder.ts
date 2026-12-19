import AsyncStorage from '@react-native-async-storage/async-storage';
import { kstTodayStr } from '@/data/supportRegions';
import {
  removeSupportReminderFromServer,
  syncSupportReminderToServer,
} from './webPush';
import { ownerStorageKey } from './ownerStorage';

// 반값여행 신청일 하루 전 알림 예약(기기 저장 + 서버 동기화).
// 앱을 열 때 D-1 이하가 된 예약을 확인해 알림/배너로 보여주고,
// 웹푸시가 준비되면 서버 크론이 앱을 안 열어도 같은 날 한 번 보낸다.
export type SupportReminder = {
  courseId: string;
  courseTitle: string;
  region: string;
  applyDate: string; // YYYY-MM-DD (신청 마감일 또는 정산 마감일). ''이면 일정 발표 전
  kind?: 'apply' | 'settle';
  // 기기 알림을 마지막으로 띄운 날(KST). 같은 날 앱을 몇 번 열어도
  // 알림은 한 번만 뜨게 하는 표시다. 예전에는 이 표시가 없어
  // 기한 구간(D-1~당일) 내내 실행할 때마다 푸시가 떴다.
  lastNotifiedOn?: string;
};

// 계정별 키로 나눠 저장한다(ownerStorage). 로그아웃하면 다음 계정에 안 보인다.
const KEY = 'nagildong-support-reminders-v1';

function sameReminder(
  r: SupportReminder,
  courseId: string,
  kind: 'apply' | 'settle',
): boolean {
  return r.courseId === courseId && (r.kind || 'apply') === kind;
}

// 날짜가 지난 예약은 정리한다. 안 지우면 '알림 예정' 버튼이 지난
// 일정에 묶인 채 남고, 다음 일정으로 다시 예약할 수 없다.
// 날짜가 빈 예약(일정 발표 전)은 그대로 둔다.
function pruneExpired(list: SupportReminder[], todayStr: string): SupportReminder[] {
  return list.filter((r) => !r.applyDate || r.applyDate >= todayStr);
}

export async function loadSupportReminders(): Promise<SupportReminder[]> {
  try {
    const raw = await AsyncStorage.getItem(await ownerStorageKey(KEY));
    const list = raw ? (JSON.parse(raw) as SupportReminder[]) : [];
    const pruned = pruneExpired(list, kstTodayStr());
    if (pruned.length !== list.length) {
      await AsyncStorage.setItem(await ownerStorageKey(KEY), JSON.stringify(pruned)).catch(() => {});
    }
    return pruned;
  } catch {
    return [];
  }
}

export async function saveSupportReminder(reminder: SupportReminder): Promise<void> {
  const list = await loadSupportReminders();
  const kind = reminder.kind || 'apply';
  const existing = list.find((r) => sameReminder(r, reminder.courseId, kind));
  // 같은 날짜로 다시 저장하는 경우(일정 채우기 등)에는 오늘 이미 띄운
  // 표시를 유지한다. 날짜가 바뀌면 새 일정이므로 표시를 지운다.
  const lastNotifiedOn =
    reminder.lastNotifiedOn ??
    (existing && existing.applyDate === reminder.applyDate
      ? existing.lastNotifiedOn
      : undefined);
  const next = [
    ...list.filter((r) => !sameReminder(r, reminder.courseId, kind)),
    { ...reminder, lastNotifiedOn },
  ];
  await AsyncStorage.setItem(await ownerStorageKey(KEY), JSON.stringify(next));
  // 서버 발송용 동기화는 실패해도 기기 예약은 유효하므로 기다리지 않는다.
  void syncSupportReminderToServer(reminder).catch(() => {});
}

export async function removeSupportReminder(courseId: string, kind: 'apply' | 'settle' = 'apply'): Promise<void> {
  const list = await loadSupportReminders();
  await AsyncStorage.setItem(
    await ownerStorageKey(KEY),
    JSON.stringify(list.filter((r) => !sameReminder(r, courseId, kind))),
  );
  void removeSupportReminderFromServer(courseId, kind).catch(() => {});
}

function diffDays(fromStr: string, toStr: string): number | null {
  const parse = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return y && m && d ? Date.UTC(y, m - 1, d) : NaN;
  };
  const from = parse(fromStr);
  const to = parse(toStr);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / 86400000);
}

// 신청 마감 하루 전·당일, 정산 마감 이틀 전부터 당일까지인 예약만 반환.
// 날짜 판정은 한국시간 기준(기기 시간대가 달라도 마감일 기준이 흔들리지 않게).
export function dueSupportReminders(
  list: SupportReminder[],
  todayStr: string = kstTodayStr(),
): SupportReminder[] {
  return list.filter((r) => {
    if (!r.applyDate) return false;
    const diff = diffDays(todayStr, r.applyDate);
    if (diff === null) return false;
    return r.kind === 'settle' ? diff >= 0 && diff <= 2 : diff === 0 || diff === 1;
  });
}

// 기기 알림과 서버 푸시가 같은 알림으로 교체되도록 태그를 맞춘다.
// (api/push/send-due.js도 같은 규칙으로 태그를 만든다)
export function supportNotificationTag(r: SupportReminder): string {
  return `nagildong-support-${r.kind || 'apply'}-${r.courseId}-${r.applyDate}`;
}

// 오늘 아직 안 띄운 기한 임박 예약을 골라 '띄웠다'고 먼저 표시하고 반환한다.
// 표시를 먼저 저장하므로, 홈이 다시 마운트되거나 효과가 두 번 돌아도
// 같은 날 두 번째부터는 반환되지 않는다. 동시 호출은 줄 세워 처리한다.
let claimQueue: Promise<unknown> = Promise.resolve();

export function claimDueSupportRemindersForNotification(
  todayStr: string = kstTodayStr(),
): Promise<SupportReminder[]> {
  const run = claimQueue.then(async () => {
    const list = await loadSupportReminders();
    const claimed = dueSupportReminders(list, todayStr).filter(
      (r) => r.lastNotifiedOn !== todayStr,
    );
    if (claimed.length === 0) return claimed;
    const claimedKeys = new Set(
      claimed.map((r) => `${r.courseId}|${r.kind || 'apply'}`),
    );
    const next = list.map((r) =>
      claimedKeys.has(`${r.courseId}|${r.kind || 'apply'}`)
        ? { ...r, lastNotifiedOn: todayStr }
        : r,
    );
    await AsyncStorage.setItem(await ownerStorageKey(KEY), JSON.stringify(next));
    return claimed;
  });
  claimQueue = run.catch(() => {});
  return run;
}
