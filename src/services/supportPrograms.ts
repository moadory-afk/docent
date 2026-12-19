import { getSupabase } from '@/services/supabaseClient';
import {
  SUPPORT_NOTES,
  SUPPORT_OFFICE,
  SUPPORT_PHONES,
  supportApplyUrlFor,
  supportProgramFor,
  type SupportLodging,
} from '@/data/supportRegions';

export type SupportProgramInfo = {
  region: string;
  office: string;
  phone: string;
  maxAmount: string;
  rate: string;
  method: string;
  applyMethod: string;
  selection: string;
  openDate?: string;
  closeDate?: string;
  travelStart?: string;
  travelEnd?: string;
  lodging?: SupportLodging;
  conditions: string[];
  applyUrl?: string;
};

// 숙박/당일 정보는 지원조건이 아니라 신청(여행)기간에 표시한다.
const DEFAULT_CONDITIONS = ['관광지 2곳 이상 방문 인증 사진 제출'];

const APPLY_DEADLINE: Record<string, string> = {
  화천: '출발 이틀 전 17시까지 사전신청',
  거창: '출발 3일 전까지 사전신청',
  강진: '출발 하루 전까지 사전신청',
  밀양: '출발 하루 전까지 사전신청',
};

const SELECTION_TEAMS: Record<string, string> = {
  밀양: '1,000팀',
};

export function localSupportProgram(region: string): SupportProgramInfo {
  const program = supportProgramFor(region);
  return {
    region,
    office: SUPPORT_OFFICE[region] || region,
    phone: SUPPORT_PHONES[region] || '1660-3609',
    maxAmount: '최대 10만원 (2인 이상 20만원)',
    rate: '여행경비의 50% (청년 70%)',
    method: '모바일 지역사랑상품권',
    applyMethod: `${APPLY_DEADLINE[region] || '여행 전 사전신청'}, 여행 후 정산 신청`,
    selection: SELECTION_TEAMS[region] || '',
    openDate: program?.openDate,
    closeDate: program?.closeDate,
    travelStart: program?.travelStart,
    travelEnd: program?.travelEnd,
    lodging: program?.lodging,
    applyUrl: supportApplyUrlFor(region),
    conditions: [
      ...(SUPPORT_NOTES[region] &&
      !/선착순|사전신청|출발/.test(SUPPORT_NOTES[region])
        ? [SUPPORT_NOTES[region]]
        : []),
      ...DEFAULT_CONDITIONS,
    ],
  };
}

// DB(support_programs)에 있으면 그 값을, 없으면 로컬 기본값을 쓴다.
export async function fetchSupportProgram(
  region: string
): Promise<SupportProgramInfo> {
  const fallback = localSupportProgram(region);
  try {
    const supabase = getSupabase();
    if (!supabase) return fallback;
    const { data, error } = await supabase
      .from('support_programs')
      .select('*')
      .eq('region', region)
      .maybeSingle();
    if (error || !data) return fallback;
    return {
      region,
      office: data.office || fallback.office,
      phone: data.phone || fallback.phone,
      maxAmount: data.max_amount || fallback.maxAmount,
      rate: data.rate || fallback.rate,
      method: data.method || fallback.method,
      applyMethod: fallback.applyMethod,
      selection: fallback.selection,
      openDate: data.open_date || fallback.openDate,
      closeDate: data.close_date || fallback.closeDate,
      travelStart: data.travel_start || fallback.travelStart,
      travelEnd: data.travel_end || fallback.travelEnd,
      lodging: fallback.lodging,
      conditions:
        Array.isArray(data.conditions) && data.conditions.length
          ? data.conditions.filter(
              (c: string) =>
                !/선착순|사전신청|출발.*신청/.test(c) &&
                !/숙박.*당일|당일.*가능|숙박.*필수|1박/.test(c) &&
                // 아래 둘은 화면 고정 행(필요서류·기타)과 중복이라 뺀다.
                c !== '영수증 제출' &&
                c !== '거주지 인접지역 신청 불가'
            )
          : fallback.conditions,
      // DB에 포털 주소가 들어 있어도 지자체 신청 화면을 우선한다.
      applyUrl: supportApplyUrlFor(region),
    };
  } catch {
    return fallback;
  }
}
