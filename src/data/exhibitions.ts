// 홈 히어로 기획전. 시즌·대상별로 코스를 묶어 보여주는 카드 목록이다.
// 기획전 교체는 이 파일만 고치면 된다(코드 고정 운영, 2026-12-17 결정).
// - 코스검색 테마(사찰·바다 등)와 겹치지 않는 시즌·대상 컨셉으로 잡는다.
// - 카드 이미지는 첫 코스의 대표사진을 쓴다. imageUrl을 직접 주면 그걸 우선한다.
// - 광고·홍보 카드는 kind: 'ad'로 같은 자리에 끼울 수 있다(linkUrl로 이동).
import { BTS_EXHIBITION_IMAGE } from './btsCoverImages';

export type Exhibition = {
  id: string;
  kind: 'courses' | 'support' | 'ad';
  badge: string;
  title: string;
  subtitle: string;
  intro: string;
  courseIds: string[];
  imageUrl?: string;
  linkUrl?: string;
};

export const EXHIBITIONS: Exhibition[] = [
  {
    id: 'bts-army',
    kind: 'courses',
    badge: 'BTS 기획전',
    title: '아미의 길, 일곱 멤버의 고향으로',
    subtitle: '서울 · 부산 · 대구 · 광주 · 고양',
    intro: '멤버들의 고향과 촬영지, 공연의 기억이 남은 자리를 지역별로 모았어요. 학교와 마을에서는 외관만 보고 배려하며 걸어 주세요.',
    imageUrl: BTS_EXHIBITION_IMAGE,
    // 지역별 코스 하나씩만 보여준다. 부산 다대포(bts-busan-2)는 코스검색에만 둔다.
    courseIds: [
      'bts-seoul',
      'bts-busan',
      'bts-daegu',
      'bts-gwangju',
      'bts-goyang',
    ],
  },
  {
    id: 'support',
    kind: 'support',
    badge: '반값여행',
    title: '대한민국 방방곡곡 반값 Tour',
    subtitle: '여행도 하고 지원금도 받아요!',
    intro: '지역사랑 휴가지원 반값여행으로 여행 경비의 절반을 돌려받아요. 지금 접수중인 지역 코스부터 보여드려요.',
    // 반값 기획전은 접수중 지역 코스를 동적으로 모은다(전용 화면에서 처리).
    courseIds: [],
  },
  {
    id: 'year-end',
    kind: 'courses',
    badge: '연말 기획전',
    title: '연말 전에 꼭 가봐야 할 곳',
    subtitle: '경복궁 · 범어사 · 광안리 야경',
    intro: '한 해를 보내기 전에, 조용히 걷기 좋은 길만 모았어요. 해설은 네 가지 중에서 골라요.',
    courseIds: [
      'gyeongbokgung-banquet-garden',
      'beomeosa-entrance',
      'busan-gwangalli',
      'bts-busan',
    ],
  },
  {
    id: 'year-closing',
    kind: 'courses',
    badge: '한 해 마무리',
    title: '조용히 한 해를 접는 길',
    subtitle: '해인사 · 대원사 · 하동 송림',
    intro: '북적이는 연말을 피해, 산사와 숲길에서 한 해를 천천히 접어 보세요. 말보다 발걸음이 앞서는 길입니다.',
    courseIds: [
      'gyeongnam-haein',
      'sancheong-daewonsa',
      'hadong-songnim',
      'yeongcheon-eunhaesa',
    ],
  },
  {
    id: 'winter-kids',
    kind: 'courses',
    badge: '겨울방학',
    title: '아이와 함께 걷는 겨울방학',
    subtitle: 'KIDS 해설로 듣는 답사',
    intro: '방학에 아이와 천천히 걷기 좋은 코스예요. KIDS 해설로 바꾸면 쉬운 말로 들려줘요.',
    courseIds: [
      'busan-gamcheon',
      'gyeongju-bulguksa',
      'busan-jagalchi',
      'gyeongbokgung-jeongjeon',
    ],
  },
  {
    id: 'new-year-sun',
    kind: 'courses',
    badge: '새해 기획전',
    title: '해 뜨고 지는 자리에서 새해 다짐',
    subtitle: '땅끝 · 노을길 · 꽃지',
    intro: '새해 첫 해와 마지막 노을을 만나는 자리예요. 일출과 일몰, 어느 쪽이든 다짐하기 좋은 길입니다.',
    courseIds: [
      'haenam-ttangkkeut',
      'yeonggwang-baeksu',
      'taean-kkotji',
      'busan-yeongdo',
    ],
  },
  {
    id: 'solo-slow',
    kind: 'courses',
    badge: '혼자 걷기',
    title: '혼자 천천히, 나를 위한 산책',
    subtitle: '선암사 · 하회마을 · 통영',
    intro: '누구와 맞추지 않아도 되는 길이에요. 해설을 들으며 내 속도로 걸어 보세요.',
    courseIds: [
      'jeonnam-seonamsa',
      'andong-hahoe',
      'gyeongnam-tongyeong',
      'busan-dongnae',
    ],
  },
];

export function exhibitionById(id: string): Exhibition | undefined {
  return EXHIBITIONS.find((e) => e.id === id);
}
