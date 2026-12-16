import AsyncStorage from '@react-native-async-storage/async-storage';

// 반값여행 신청일 하루 전 알림 예약(기기 저장).
// 앱을 열 때 D-1 이하가 된 예약을 확인해 알림/배너로 보여준다.
export type SupportReminder = {
  courseId: string;
  courseTitle: string;
  region: string;
  applyDate: string; // YYYY-MM-DD (신청 마감일 또는 정산 마감일)
  kind?: 'apply' | 'settle';
};

const KEY = 'nagildong-support-reminders-v1';

export async function loadSupportReminders(): Promise<SupportReminder[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SupportReminder[]) : [];
  } catch {
    return [];
  }
}

export async function saveSupportReminder(reminder: SupportReminder): Promise<void> {
  const list = await loadSupportReminders();
  const next = [...list.filter((r) => !(r.courseId === reminder.courseId && (r.kind || 'apply') === (reminder.kind || 'apply'))), reminder];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
}

export async function removeSupportReminder(courseId: string, kind: 'apply' | 'settle' = 'apply'): Promise<void> {
  const list = await loadSupportReminders();
  await AsyncStorage.setItem(KEY, JSON.stringify(list.filter((r) => !(r.courseId === courseId && (r.kind || 'apply') === kind))));
}

// 신청 마감 하루 전·당일, 정산 마감 이틀 전부터 당일까지인 예약만 반환
export function dueSupportReminders(list: SupportReminder[], now = new Date()): SupportReminder[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return list.filter((r) => {
    const [y, m, d] = r.applyDate.split('-').map(Number);
    if (!y || !m || !d) return false;
    const apply = new Date(y, m - 1, d).getTime();
    const diffDays = Math.round((apply - today) / 86400000);
    return r.kind === 'settle' ? diffDays >= 0 && diffDays <= 2 : diffDays === 0 || diffDays === 1;
  });
}
