import { getSupabase } from '@/services/supabaseClient';
import {
  SUPPORT_NOTES,
  SUPPORT_OFFICE,
  SUPPORT_PHONES,
  supportProgramFor,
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
  conditions: string[];
  applyUrl?: string;
};

const DEFAULT_CONDITIONS = [
  '여행 전 사전신청 필수 (미신청 시 환급 불가)',
  '영수증 제출',
  '거주지 인접지역 신청 불가',
  '예산 소진 시 조기 마감',
  '환급 지역화폐 사용기한 내 사용',
];

export function localSupportProgram(region: string): SupportProgramInfo {
  const program = supportProgramFor(region);
  return {
    region,
    office: SUPPORT_OFFICE[region] || region,
    phone: SUPPORT_PHONES[region] || '1660-3609',
    maxAmount: '최대 10만원 (2인 이상 20만원)',
    rate: '여행경비의 50% (청년 70%)',
    method: '모바일 지역사랑상품권',
    applyMethod: '사전신청 후 여행, 사후 정산 신청',
    selection: program?.note?.includes('선착순') ? program.note : '예산 소진 시 마감',
    openDate: program?.openDate,
    closeDate: program?.closeDate,
    travelStart: program?.travelStart,
    travelEnd: program?.travelEnd,
    conditions: [
      ...(SUPPORT_NOTES[region] ? [SUPPORT_NOTES[region]] : []),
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
      applyMethod: data.apply_method || fallback.applyMethod,
      selection: data.selection || fallback.selection,
      openDate: data.open_date || fallback.openDate,
      closeDate: data.close_date || fallback.closeDate,
      travelStart: data.travel_start || fallback.travelStart,
      travelEnd: data.travel_end || fallback.travelEnd,
      conditions:
        Array.isArray(data.conditions) && data.conditions.length
          ? data.conditions
          : fallback.conditions,
      applyUrl: data.apply_url || undefined,
    };
  } catch {
    return fallback;
  }
}
