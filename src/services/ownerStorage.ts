import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabase } from './supabaseClient';

// 기기 기록을 계정별로 나눠 저장한다. 로그아웃 후 다른 계정(또는 게스트)이
// 들어와도 이전 계정의 신청 정보·알림 예약이 보이지 않게 하는 장치다.
// 키 형태: {base}:{userId} / 게스트는 {base}:guest
//
// 계정 분리 전 저장분({base} 그대로)은 처음 읽는 계정이 이어받는다.
// 업데이트 직후 첫 실행자는 대개 기록 주인 본인이므로, 지우지 않고 옮긴다.

export async function currentOwnerId(): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) return 'guest';
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? 'guest';
  } catch {
    return 'guest';
  }
}

export async function ownerStorageKey(base: string): Promise<string> {
  const owner = await currentOwnerId();
  const key = `${base}:${owner}`;
  try {
    const existing = await AsyncStorage.getItem(key);
    if (existing === null) {
      const legacy = await AsyncStorage.getItem(base);
      if (legacy !== null) {
        await AsyncStorage.setItem(key, legacy);
        await AsyncStorage.removeItem(base);
      }
    }
  } catch {
    // 저장소 접근 실패 시에도 키 자체는 돌려준다(읽기 쪽이 빈 값 처리).
  }
  return key;
}
