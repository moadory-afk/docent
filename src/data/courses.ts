import { OSIRIA_ORANGDAE_BUNDLE } from '@/data/osiriaOrangdae';
import { SEONAMSA_BUNDLE } from '@/data/seonamsa';
import {
  CourseRegionCategory,
  CourseTheme,
  HeritageCourseBundle,
  HeritagePoint,
} from '@/types/heritage';

export const REGION_FILTERS: ('전체' | CourseRegionCategory)[] = [
  '전체',
  '전라',
  '경상',
  '서울·경기',
  '충청',
  '강원·제주',
  '기타',
];

export const THEME_FILTERS: ('전체' | CourseTheme)[] = [
  '전체',
  '산사·불교',
  '고궁·왕실',
  '서원·유교',
  '성곽·마을',
];

const BULGUKSA_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'gyeongju-bulguksa',
    title: '경주 토함산 불국사 답사 코스',
    subtitle: '부처의 나라를 돌로 세운 신라 석조 예술의 결정판',
    region: '경상북도 경주시 진현동',
    regionCategory: '경상',
    theme: '산사·불교',
    difficulty: '가벼운 산책',
    coverImageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg',
    totalWalkMinutes: 30,
    referenceBook:
      '함께 읽으면 좋은 책: 유홍준 『나의 문화유산 답사기 2 (산은 강을 넘지 못하고)』 · 국가유산청 공식 안내',
    trailheadName: '불국사 정문 · 천왕문 입구',
    trailheadCoords: { latitude: 35.7888, longitude: 129.3316 },
  },
  intro: {
    id: 'bulguksa-trailhead',
    order: 0,
    name: '불국사 정문 · 회랑 진입로',
    hanja: '吐含山 佛國寺',
    designation: '유네스코 세계유산',
    era: '통일신라 경덕왕 10년(751년) 김대성 창건',
    coords: { latitude: 35.7888, longitude: 129.3316 },
    triggerRadiusMeters: 45,
    walkMinutesFromPrev: 0,
    summary: '이 땅 위에 구현한 불국토, 신라 건축과 석조 미학의 시작점',
    approachCue: '천왕문을 지나 연화교·칠보교와 청운교·백운교가 펼쳐지는 돌축대 앞쪽으로 걸어가 보세요.',
    imageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/091011-F-7045D-002.jpg/960px-091011-F-7045D-002.jpg',
    imageCaption: '경주 불국사 전경 (Wikimedia Commons)',
    aliases: ['불국사 입구', '천왕문'],
    scripts: {
      story: {
        title: '토함산 자락에 돌로 쌓아 올린 이상향, 불국사',
        durationLabel: '약 1분 40초',
        body:
          '경주 토함산 불국사 답사에 오신 것을 환영합니다. 불국사는 통일신라 재상 김대성이 현세의 부모를 위해 불국사를, 전생의 부모를 위해 석굴암을 지으며 세운 기념비적 사찰입니다.\n\n' +
          '잠시 숨을 고르고 정면을 바라보시면, 거대한 자연석 기단 위에 정갈하게 다듬은 돌을 맞물려 쌓은 축대가 나타납니다. ' +
          '이제 앞쪽의 무지개 돌다리, 청운교와 백운교 앞으로 걸어가며 본격적인 안내를 이어가겠습니다.',
      },
      kids: {
        title: '돌로 만든 부처님의 나라, 불국사 출발!',
        durationLabel: '약 1분 10초',
        body:
          '안녕! 여기는 천이백 년도 더 전에 신라 사람들이 만든 불국사예요. 하늘나라처럼 아름다운 절을 땅 위에 만들겠다고 해서 이름이 불국사랍니다.\n\n' +
          '앞에 보이는 멋진 돌계단 다리, 청운교와 백운교 쪽으로 함께 걸어가 볼까요?',
      },
      architecture: {
        title: '그랭이 공법과 중층 기단으로 완성한 신라 가람의 백미',
        durationLabel: '약 1분 50초',
        body:
          '불국사는 자연석의 굴곡에 맞춰 인공 석재를 깎아 맞물리는 그랭이 공법으로 내진성과 조형미를 동시에 확보한 사찰입니다. ' +
          '정면의 자하문과 대웅전 영역을 향해 청운교·백운교 앞으로 이동하며 석조 가구 기법을 살펴보겠습니다.',
      },
      travelogue: {
        title: '기단에서 시작해 기단에서 끝나는 불국사의 감동',
        durationLabel: '약 1분 50초',
        body:
          '불국사를 여러 번 찾은 이들이 입을 모아 말하는 아름다움은 지붕이나 단청이 아니라 바로 이 거대한 돌축대, 기단에 있습니다. ' +
          '울퉁불퉁한 자연 바위 위에 네모난 돌을 어쩌면 저리도 빈틈없이 깎아 얹었을까요. 자, 이제 청운교·백운교 앞마당으로 걸음을 옮겨 보겠습니다.',
      },
    },
    walkingInterlude: {
      title: '청운교·백운교로 걸어가며 듣는 김대성 이야기',
      durationLabel: '약 50초',
      body:
        '정면 돌계단으로 걸어가시는 동안 불국사를 지은 김대성 이야기를 떠올려 보세요. ' +
        '가난한 집에서 태어나 절에 밭을 시주한 공덕으로 재상 집에 다시 태어났다는 전설이 삼국유사에 전해집니다. 곧 자하문 아래 돌다리에 닿습니다.',
    },
    checklist: [{ id: 'stone-base', text: '자연 바위와 다듬은 돌이 맞물린 기단 보기' }],
    faqs: [],
    nextId: 'bulguksa-cheongungyo',
  },
  stops: [
    {
      id: 'bulguksa-cheongungyo',
      order: 1,
      name: '청운교 · 백운교',
      hanja: '靑雲橋 · 白雲橋',
      designation: '국보 제23호',
      era: '통일신라 (8세기 중엽)',
      coords: { latitude: 35.7894, longitude: 129.332 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 3,
      summary: '속세와 부처의 세계를 잇는 33계단의 무지개다리',
      approachCue: '다리 옆 정면에서 33개 계단과 아래 무지개 홍예 아치를 함께 올려다보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/091011-F-7045D-011.jpg/960px-091011-F-7045D-011.jpg',
      imageCaption: '불국사 청운교 · 백운교 (Wikimedia Commons)',
      aliases: ['청운교', '백운교', '자하문 계단'],
      scripts: {
        story: {
          title: '구름을 밟고 불국토로 오르는 돌다리',
          durationLabel: '약 1분 40초',
          body:
            '자하문 아래에 우뚝 솟은 청운교와 백운교 앞에 도착했습니다. ' +
            '아래쪽 백운교 18단과 위쪽 청운교 16단(총 33계단)은 불교에서 말하는 33천을 상징하며, 계단이자 다리로 불립니다.\n\n' +
            '이제 오른편 회랑 통로를 돌아 대웅전 앞마당으로 올라가 볼까요? 그곳에는 우리 모두가 아는 두 국보 석탑이 기다리고 있습니다.',
        },
        kids: {
          title: '하늘 구름을 밟고 올라가는 돌다리 계단!',
          durationLabel: '약 1분 10초',
          body:
            '우와, 계단인데 이름이 "다리(교)"예요! 옛날 사람들은 이 계단 아래에 구름과 연못이 있다고 생각해서 구름 다리라고 불렀대요. ' +
            '이제 옆길을 따라 대웅전 마당으로 올라가서 다보탑과 석가탑을 만나 볼까요?',
        },
        architecture: {
          title: '45도 경사 계단과 홍예 아치의 조화',
          durationLabel: '약 1분 40초',
          body:
            '국보 제23호 청운교·백운교는 45도 각도로 가파르게 뻗은 계단 하부에 정교한 홍예 아치를 뚫어 구조적 경쾌함을 더했습니다. ' +
            '이제 측면 진입로를 통해 대웅전 중정의 다보탑으로 이동하겠습니다.',
        },
        travelogue: {
          title: '계단을 다리라 부른 신라인의 시심(詩心)',
          durationLabel: '약 1분 40초',
          body:
            '분명 돌계단인데 신라인들은 이를 굳이 "청운교", "백운교"라 불렀습니다. ' +
            '다리 아래 구름 같은 못을 건너 부처의 세계로 든다는 그 낭만적인 상상력이 돌 위에서 살아 숨 쉽니다. 자, 이제 대웅전 마당으로 올라가 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '대웅전 마당으로 오르며 듣는 두 석탑의 대조미',
        durationLabel: '약 45초',
        body:
          '회랑을 돌아 마당에 올라서면 왼쪽과 오른쪽에 전혀 다른 분위기의 두 탑이 나란히 서 있습니다. 한눈에 비교해 보세요.',
      },
      checklist: [
        { id: 'bridge-arch', text: '계단 아래 둥근 홍예 아치 구조 살펴보기' },
      ],
      faqs: [],
      nextId: 'bulguksa-dabotap',
    },
    {
      id: 'bulguksa-dabotap',
      order: 2,
      name: '다보탑 · 석가탑',
      hanja: '多寶塔 · 釋迦塔',
      designation: '국보 제20호 · 제21호',
      era: '통일신라 경덕왕 10년(751년)',
      coords: { latitude: 35.7899, longitude: 129.3321 },
      triggerRadiusMeters: 40,
      walkMinutesFromPrev: 3,
      summary: '화려함의 극치 다보탑과 절제미의 극치 석가탑이 이루는 완벽한 대비',
      approachCue: '마당 중앙에서 왼쪽 석가탑과 오른쪽 다보탑의 실루엣을 동시에 바라보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Dabotap_02.jpg/960px-Dabotap_02.jpg',
      imageCaption: '불국사 다보탑 (Wikimedia Commons)',
      aliases: ['다보탑', '석가탑', '쌍탑'],
      scripts: {
        story: {
          title: '목조 건축을 돌로 빚은 다보탑, 단순함의 극치 석가탑',
          durationLabel: '약 1분 50초',
          body:
            '대웅전 앞마당에 들어섰습니다. 오른쪽의 다보탑은 돌을 마치 나무처럼 깎아 난간과 기둥을 세운 화려함의 절정이고, ' +
            '왼쪽의 석가탑은 오직 비례와 선만으로 빚어낸 단아함의 결정체입니다. ' +
            '전혀 다른 두 탑이 마당 한가운데 대웅전을 사이에 두고 묘한 균형을 이루고 있죠. 이것으로 불국사 핵심 답사를 마칩니다.',
        },
        kids: {
          title: '십원짜리 동전 속 주인공, 다보탑을 만났어요!',
          durationLabel: '약 1분 10초',
          body:
            '오른쪽 탑은 십원짜리 동전에 나오는 화려한 다보탑, 왼쪽 탑은 깔끔하고 씩씩한 석가탑이에요! ' +
            '두 탑이 서로 다르게 생겼지만 마당에 나란히 서 있으니까 정말 멋지죠?',
        },
        architecture: {
          title: '쌍탑 가람 배치의 파격과 조화',
          durationLabel: '약 1분 50초',
          body:
            '같은 크기와 양식의 쌍탑을 두는 관례를 깨고, 다보여래의 화려함과 석가여래의 단순함을 이형 쌍탑으로 구현한 통일신라 석조 건축의 정점입니다.',
        },
        travelogue: {
          title: '다르기에 더 완벽한 한 쌍의 걸작',
          durationLabel: '약 1분 50초',
          body:
            '세상 어디에 똑같은 탑 두 개를 세우는 대신 이렇게 극과 극의 아름다움을 마주 세워 조화를 빚어낸 안목이 있을까요. ' +
            '다보탑의 정교함과 석가탑의 묵직한 비례를 번갈아 바라보는 것만으로도 경주 답사의 보람이 차고 넘칩니다.',
        },
      },
      checklist: [
        { id: 'compare-pagodas', text: '다보탑(화려함)과 석가탑(단아함) 비례 비교하기' },
      ],
      faqs: [],
    },
  ],
};

const GYEONGBOKGUNG_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'seoul-gyeongbokgung',
    title: '서울 경복궁 법궁 답사 코스',
    subtitle: '광화문에서 근정전까지, 조선 500년 왕실의 정문과 정전을 걷다',
    region: '서울특별시 종로구 사직로',
    regionCategory: '서울·경기',
    theme: '고궁·왕실',
    difficulty: '가벼운 산책',
    coverImageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/2012-05-11_Geunjeongjeon.jpg/960px-2012-05-11_Geunjeongjeon.jpg',
    totalWalkMinutes: 30,
    referenceBook:
      '함께 읽으면 좋은 책: 유홍준 『나의 문화유산 답사기 (서울편)』 · 국가유산청 궁능유적본부 안내',
    trailheadName: '경복궁 광화문 앞 광장',
    trailheadCoords: { latitude: 37.5759, longitude: 126.9768 },
  },
  intro: {
    id: 'gb-trailhead',
    order: 0,
    name: '광화문 앞 · 월대 출발',
    hanja: '景福宮 光化門',
    designation: '사적 제117호',
    era: '조선 태조 4년(1395년) 창건',
    coords: { latitude: 37.5759, longitude: 126.9768 },
    triggerRadiusMeters: 50,
    walkMinutesFromPrev: 0,
    summary: '북악산을 등지고 한양 중심에 선 조선의 법궁, 경복궁 답사 오프닝',
    approachCue: '광화문 정면에서 뒤쪽 북악산 스카이라인과 함께 궁궐 정문을 바라보세요.',
    imageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/2012-05-06_Gyeongbokgung.jpg/960px-2012-05-06_Gyeongbokgung.jpg',
    imageCaption: '서울 경복궁 광화문 (Wikimedia Commons)',
    aliases: ['광화문 광장', '경복궁 입구'],
    scripts: {
      story: {
        title: '조선의 첫 번째 궁궐, 경복궁의 문을 열며',
        durationLabel: '약 1분 40초',
        body:
          '조선 왕조의 으뜸 궁궐, 경복궁 답사에 오신 것을 환영합니다. ' +
          '"경복"이라는 이름은 시경에 나오는 "큰 복을 누리라"는 뜻에서 정도전이 지었습니다.\n\n' +
          '잠시 광화문 너머 북악산 능선을 함께 바라보신 뒤, 이제 세 개의 아치 문 가운데로 걸어 들어가며 광화문과 근정전을 차례로 만나 보겠습니다.',
      },
      kids: {
        title: '조선 임금님이 살던 가장 큰 궁궐, 경복궁 출발!',
        durationLabel: '약 1분 10초',
        body:
          '반가워요! 여기는 조선 시대 임금님과 신하들이 나라의 큰일을 의논하던 경복궁이에요. ' +
          '커다란 광화문을 지나 임금님이 앉으시던 근정전까지 함께 걸어가 볼까요?',
      },
      architecture: {
        title: '북악산 주산과 삼문삼조(三門三朝) 축선의 시작',
        durationLabel: '약 1분 40초',
        body:
          '경복궁은 북악산을 주산으로 삼고 광화문-흥례문-근정문-근정전으로 이어지는 남북 중심 축선 위에 권위를 구현한 법궁입니다. ' +
          '광화문 앞 월대를 지나 정문 앞으로 이동하겠습니다.',
      },
      travelogue: {
        title: '도심 한복판에서 만나는 조선의 중심 축선',
        durationLabel: '약 1분 40초',
        body:
          '빌딩 숲이 둘러싼 서울 한가운데서 광화문 앞에 서면, 뒤로 솟은 북악산과 겹쳐지는 처마 선 덕분에 시대가 잠시 거슬러 올라가는 기분이 듭니다. ' +
          '자, 이제 광화문을 지나 근정전까지 천천히 걸어 들어가 보겠습니다.',
      },
    },
    walkingInterlude: {
      title: '광화문을 지나며 듣는 홍예문 세 칸의 의미',
      durationLabel: '약 45초',
      body:
        '광화문 아래 아치형 문이 세 개 나란히 있죠? 가운데 가장 큰 문은 임금님이 다니시던 어도이고, 좌우 문은 신하들이 다니던 길입니다.',
    },
    checklist: [{ id: 'gb-skyline', text: '광화문 지붕과 뒤쪽 북악산 능선 겹침 보기' }],
    faqs: [],
    nextId: 'gb-gwanghwamun',
  },
  stops: [
    {
      id: 'gb-gwanghwamun',
      order: 1,
      name: '광화문',
      hanja: '光化門',
      designation: '사적 제117호',
      era: '1395년 창건 · 2010년 원위치 복원',
      coords: { latitude: 37.5761, longitude: 126.9768 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 2,
      summary: '임금의 덕화가 온 나라에 빛난다는 뜻을 담은 경복궁의 남쪽 정문',
      approachCue: '문 앞 좌우 해태상과 문루 천장의 주작 그림을 올려다보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/2012-05-06_Gyeongbokgung.jpg/960px-2012-05-06_Gyeongbokgung.jpg',
      imageCaption: '경복궁 광화문 (Wikimedia Commons)',
      aliases: ['광화문'],
      scripts: {
        story: {
          title: '화재와 액운을 막는 해태, 그리고 천장의 사신도',
          durationLabel: '약 1분 30초',
          body:
            '경복궁의 정문 광화문 앞에 섰습니다. 문 좌우에서 궁궐을 지키는 해태상은 한양의 불 기운을 막아 달라는 뜻으로 세워졌고, ' +
            '문을 지나실 때 천장을 올려다보시면 남쪽을 지키는 붉은 새 주작 그림이 그려져 있습니다.\n\n' +
            '이제 흥례문과 금천교를 건너 경복궁의 심장부인 근정전으로 걸어가 보겠습니다.',
        },
        kids: {
          title: '궁궐을 지키는 해태와 천장 속 붉은 새!',
          durationLabel: '약 1분 10초',
          body:
            '광화문 앞 양쪽에 앉아 있는 상상 속 동물, 해태를 찾았나요? 불을 막아 주는 고마운 수호신이랍니다. ' +
            '문 아래를 지나갈 땐 천장에 그려진 멋진 새 그림도 꼭 올려다보고, 이제 임금님의 방 근정전으로 가 볼까요?',
        },
        architecture: {
          title: '화강암 홍예 기단 위의 중층 문루 건축',
          durationLabel: '약 1분 40초',
          body:
            '광화문은 육축(석축)에 세 개의 홍예를 뚫고 그 위에 정면 3칸·측면 2칸의 중층 문루를 올린 조선 법궁 정문 형식입니다. ' +
            '이제 중심 어도를 따라 근정전으로 이동하겠습니다.',
        },
        travelogue: {
          title: '수난을 딛고 제자리를 되찾은 경복궁의 얼굴',
          durationLabel: '약 1분 40초',
          body:
            '일제강점기 철거와 한국전쟁의 상처를 딛고 원래의 자리와 목조 형식을 되찾은 광화문입니다. ' +
            '가운데 어도를 지나 흥례문 마당을 건너면 곧 조선 왕실의 상징 근정전이 나타납니다.',
        },
      },
      walkingInterlude: {
        title: '근정전으로 걸어가며 듣는 어도와 품계석 이야기',
        durationLabel: '약 45초',
        body:
          '흥례문을 지나 영제교를 건너면 곧 근정문입니다. 마당에 깔린 박석의 거친 질감은 햇빛 눈부심을 막고 신발이 미끄러지지 않게 해 주는 배려랍니다.',
      },
      checklist: [{ id: 'haetae', text: '광화문 앞 해태상과 천장 주작 그림 보기' }],
      faqs: [],
      nextId: 'gb-geunjeongjeon',
    },
    {
      id: 'gb-geunjeongjeon',
      order: 2,
      name: '근정전',
      hanja: '勤政殿',
      designation: '국보 제223호',
      era: '조선 고종 4년(1867년) 중건',
      coords: { latitude: 37.5786, longitude: 126.977 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 5,
      summary: '임금이 신하들의 조하를 받고 국가의 큰 의식을 치르던 경복궁의 정전',
      approachCue: '마당 양쪽 품계석과 2층 월대 위 웅장한 팔작지붕, 난간 조각을 살펴보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/2012-05-11_Geunjeongjeon.jpg/960px-2012-05-11_Geunjeongjeon.jpg',
      imageCaption: '경복궁 근정전 (Wikimedia Commons)',
      aliases: ['근정전', '정전'],
      scripts: {
        story: {
          title: '부지런히 나라를 다스리라, 국보 근정전',
          durationLabel: '약 1분 50초',
          body:
            '경복궁의 중심 건물, 국보 근정전에 도착했습니다. "근정"은 천하의 일은 부지런히 하면 다스려진다는 뜻에서 붙여진 이름입니다.\n\n' +
            '앞마당에 서 있는 품계석은 문관과 무관의 자리를 표시한 돌이고, 2단 월대 위 난간에는 사방신과 십이지신 조각이 정교하게 새겨져 있습니다. ' +
            '오늘 경복궁 핵심 답사는 여기서 마무리합니다.',
        },
        kids: {
          title: '임금님의 커다란 보물 전각, 근정전!',
          durationLabel: '약 1분 10초',
          body:
            '와, 정말 크고 멋진 2층 지붕 건물, 근정전이에요! 마당에 줄지어 서 있는 작은 돌비석들은 신하들이 자기 계급에 맞춰 서던 자리랍니다. ' +
            '오늘 경복궁 답사 스탬프도 꼭 찍고 가세요!',
        },
        architecture: {
          title: '이중 월대 위에 세운 중층 팔작지붕 정전 건축',
          durationLabel: '약 1분 50초',
          body:
            '국보 제223호 근정전은 정면 5칸·측면 5칸의 중층 건물로, 내부가 통층으로 트여 있어 웅장한 공간감을 자아냅니다.',
        },
        travelogue: {
          title: '박석 마당과 월대가 빚어내는 왕실의 품격',
          durationLabel: '약 1분 50초',
          body:
            '근정전 앞마당에 서면 햇빛을 부드럽게 받아내는 거친 박석과 2단 월대, 그리고 중층 지붕의 비례가 한눈에 들어옵니다. ' +
            '권위적이면서도 하늘을 향해 열려 있는 조선 건축의 멋을 느끼며 오늘 답사를 마칩니다.',
        },
      },
      checklist: [{ id: 'pumgyeseok', text: '마당 양쪽 문무백관 품계석 줄지어 선 모습 보기' }],
      faqs: [],
    },
  ],
};

const BUSAN_JASEONGDAE_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'busan-jaseongdae',
    title: '부산 자성대 (부산진성) 답사 코스',
    subtitle: '임진왜란의 격전지에서 조선 수군진성과 조선통신사의 출발점까지',
    region: '부산광역시 동구 범일동',
    regionCategory: '경상',
    theme: '성곽·마을',
    difficulty: '보통 답사',
    coverImageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/0/0d/%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1.jpg',
    totalWalkMinutes: 50,
    referenceBook:
      '참고 안내: 부산광역시 기념물 제7호 부산진성 · 유네스코 세계기록유산 조선통신사 기록',
    trailheadName: '부산진성공원 서문 앞 출발지',
    trailheadCoords: { latitude: 35.13555, longitude: 129.0601 },
  },
  intro: {
    id: 'jaseongdae-trailhead',
    order: 0,
    name: '부산진성공원 · 자성대 입구 출발',
    hanja: '釜山鎭城 · 子城臺',
    designation: '부산광역시 기념물 제7호',
    era: '임진왜란(1593년) 축성 · 조선 후기 수군진성 개조',
    coords: { latitude: 35.13555, longitude: 129.0602 },
    triggerRadiusMeters: 45,
    walkMinutesFromPrev: 0,
    summary: '도심 속에 남은 바다의 관문, 부산진성과 자성대의 겹친 역사를 여는 오프닝',
    approachCue: '부산진시장 방면 서문(금루관) 앞쪽에서 성벽의 높이와 입구를 먼저 바라보세요.',
    imageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/0/0d/%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1.jpg',
    imageCaption: '부산진성(자성대) 전경 (Wikimedia Commons)',
    aliases: ['자성대', '자성대공원', '부산진성 입구'],
    scripts: {
      story: {
        title: '부산 도심 속 언덕, 두 나라의 시간이 겹쳐진 자성대',
        durationLabel: '약 1분 50초',
        body:
          '부산 동구 자성대, 부산진성공원 답사에 오신 것을 환영합니다. ' +
          '지금은 빌딩과 시장으로 둘러싸인 도심 공원이지만, 조선 시대에는 바로 이 앞까지 바닷물이 출렁이던 바다의 최전선이었습니다.\n\n' +
          '임진왜란 당시 왜군이 쌓은 왜성의 본성 아래쪽 작은 성이라는 뜻에서 "자성대"라 불렸고, 전쟁이 끝난 뒤에는 우리 조선 수군이 다시 성을 고쳐 쌓아 부산진성으로 사용했습니다.\n\n' +
          '자, 이제 바로 앞 서문(금루관)으로 걸어가며 양옆에 서 있는 두 개의 커다란 돌기둥부터 살펴보겠습니다.',
      },
      kids: {
        title: '옛날 바닷가 성곽 보물찾기, 부산 자성대 출발!',
        durationLabel: '약 1분 20초',
        body:
          '안녕! 지금 우리가 서 있는 부산 자성대는 옛날에 바닷물이 바로 앞까지 들어오던 아주 중요한 성이었어요. ' +
          '임진왜란이라는 큰 전쟁의 흔적도 남아 있고, 일본으로 평화 사절단이 떠나던 출발점이기도 했답니다.\n\n' +
          '앞에 보이는 멋진 성문, 서문(금루관)으로 들어가면서 양옆 돌기둥에 새겨진 비밀 글씨를 함께 찾아볼까요?',
      },
      architecture: {
        title: '임란 왜성의 외성과 조선 후기 수군진성의 중첩 구조',
        durationLabel: '약 1분 50초',
        body:
          '부산진성은 원래 구릉 정상부의 내성과 사면을 감싸는 외성으로 구성된 성곽 유적입니다. ' +
          '매립 이전에는 서남쪽 해안과 직접 맞닿은 해안 방어 거점이었으며, 1974년 정화 공사를 통해 문루와 성곽이 복원되었습니다.\n\n' +
          '첫 번째 지점인 서문 금루관으로 이동해 성문 좌우의 우주석 명문부터 확인하겠습니다.',
      },
      travelogue: {
        title: '도심 한복판에 섬처럼 남은 바다의 요새',
        durationLabel: '약 1분 50초',
        body:
          '분주한 부산진시장 골목을 빠져나와 작은 언덕길로 들어서면, 거짓말처럼 조선의 성문과 울창한 숲이 눈앞을 가로막습니다. 바로 자성대입니다. ' +
          '지금은 매립으로 바다가 저만치 물러났지만, 성벽에 손을 대고 서 보면 400년 전 남해의 바람과 긴장이 아직도 돌 틈에 배어 있는 듯합니다.\n\n' +
          '먼저 서문 금루관 앞에 서서 양쪽 돌기둥에 새겨진 비장한 글귀부터 읽어 보겠습니다.',
      },
    },
    walkingInterlude: {
      title: '서문 금루관으로 다가가며 보는 부산진성의 위치',
      durationLabel: '약 45초',
      body:
        '서문 문루 아래로 걸어가시는 동안 문 좌우에 우뚝 선 두 개의 네모난 돌기둥을 눈여겨보세요. ' +
        '그 기둥에 조선이 이 성을 얼마나 중요하게 여겼는지 알려 주는 여덟 글자가 새겨져 있습니다.',
    },
    checklist: [{ id: 'jsd-start', text: '도심 속 구릉 위에 자리한 자성대 입구 풍경 보기' }],
    faqs: [],
    nextId: 'jsd-seomun',
  },
  stops: [
    {
      id: 'jsd-seomun',
      order: 1,
      name: '서문 · 금루관 (우주석)',
      hanja: '西門 · 金壘關',
      designation: '부산진성 서문 (1974년 복원 · 우주석 원형)',
      era: '조선 후기 우주석 · 1974년 문루 복원',
      coords: { latitude: 35.13572, longitude: 129.06045 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 2,
      summary: '나라의 목이자 자물쇠라 새겨진 우주석이 지키는 부산진성 정문',
      approachCue: '서문 양옆 돌기둥(우주석)에 새겨진 "남요인후", "서문쇄약" 글씨를 찾아보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1_%EC%84%9C%EB%AC%B8.jpg/960px-%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1_%EC%84%9C%EB%AC%B8.jpg',
      imageCaption: '부산진성 서문 금루관 (Wikimedia Commons)',
      aliases: ['금루관', '서문', '우주석', '남요인후', '서문쇄약'],
      scripts: {
        story: {
          title: '나라의 목이자 자물쇠, 금루관 앞 두 돌기둥',
          durationLabel: '약 1분 50초',
          body:
            '부산진성의 서쪽 출입구, 금루관 앞에 도착했습니다. 문 좌우에 단단히 서 있는 돌기둥(우주석)을 자세히 들여다보실까요?\n\n' +
            '한쪽에는 "남요인후(南徼咽喉)", 다른 쪽에는 "서문쇄약(西門鎖鑰)"이라는 글씨가 힘차게 새겨져 있습니다. ' +
            '"이곳은 나라 남쪽 변경의 목구멍처럼 중요한 곳이고, 서문은 나라를 잠그는 자물쇠와 같다"는 뜻입니다. 임진왜란 이후 바다를 굳게 지키겠다는 결연한 다짐이 담겨 있죠.\n\n' +
            '이제 성문을 지나 공원 안쪽 비탈길로 올라가 볼까요? 올라가는 길목에서는 일본식 성벽의 흔적도 함께 살펴보겠습니다.',
        },
        kids: {
          title: '나라를 지키는 단단한 자물쇠, 금루관!',
          durationLabel: '약 1분 20초',
          body:
            '서문 금루관에 도착했어요! 문 양옆에 서 있는 큰 돌기둥에 한자가 새겨져 있는 걸 찾았나요? ' +
            '"여기는 나라를 지키는 가장 중요한 목이고, 이 문은 튼튼한 자물쇠다!"라는 뜻이랍니다.\n\n' +
            '이제 문을 지나 숲길 언덕을 따라 올라가면서 옛날 성벽 돌들이 어떻게 쌓여 있는지 구경해 볼까요?',
        },
        architecture: {
          title: '금루관 문루와 성문 좌우 방어 명문 우주석',
          durationLabel: '약 1분 50초',
          body:
            '금루관은 1974년 정화 사업으로 복원된 중층 문루이며, 양측의 우주석에 새겨진 "남요인후·서문쇄약" 명문은 조선 후기 부산진성 개축 당시의 전략적 인식을 전합니다.\n\n' +
            '이제 경사로를 따라 자성대 성곽 기단부로 올라가며 축성 기법의 차이를 확인하겠습니다.',
        },
        travelogue: {
          title: '여덟 글자에 담긴 조선 수군의 결기',
          durationLabel: '약 1분 50초',
          body:
            '금루관 자체는 근대에 복원된 문루지만, 양옆을 지키는 두 돌기둥의 글씨만큼은 세월의 무게를 그대로 이고 있습니다. ' +
            '"남요인후", "서문쇄약". 지금 우리가 무심히 지나치는 이 도심 문턱이 한때는 나라 전체의 숨통을 쥐고 있던 최전선이었음을 이 여덟 글자가 증언합니다. ' +
            '이제 언덕길을 따라 성곽 위쪽으로 올라가 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '언덕길로 오르며 만나는 왜성 성벽의 기울기',
        durationLabel: '약 50초',
        body:
          '서문을 지나 공원 정상으로 올라가는 길에는 성벽 돌을 쌓은 방식이 눈에 띕니다. ' +
          '우리나라 전통 성벽이 수직에 가깝게 쌓이는 것과 달리, 비스듬하게 안으로 기울어져 올라간 구간이 보인다면 바로 임진왜란 때 왜성이 남긴 흔적입니다.',
      },
      checklist: [
        { id: 'jsd-pillar', text: '서문 양옆 돌기둥의 "남요인후·서문쇄약" 글씨 찾기' },
      ],
      faqs: [
        {
          keywords: ['남요인후', '서문쇄약', '뜻'],
          question: '"남요인후"와 "서문쇄약"은 무슨 뜻인가요?',
          answer:
            '"남요인후"는 남쪽 국경의 목구멍 같은 요충지라는 뜻이고, "서문쇄약"은 서문이 나라를 지키는 자물쇠와 열쇠 역할을 한다는 뜻입니다.',
        },
      ],
      nextId: 'jsd-wall',
    },
    {
      id: 'jsd-wall',
      order: 2,
      name: '자성대 성곽 · 왜성 기단',
      hanja: '子城臺 城郭',
      designation: '부산광역시 기념물 제7호',
      era: '임진왜란(1593년) 축성 흔적',
      coords: { latitude: 35.1359, longitude: 129.0609 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 3,
      summary: '경사진 성벽 축조 방식이 남은 임진왜란 왜성터와 조선 진성의 흔적',
      approachCue: '산책로 옆 비탈에 드러난 성벽 돌의 기울기와 맞물림을 살펴보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Jaseongdaewaeseong2.jpg/960px-Jaseongdaewaeseong2.jpg',
      imageCaption: '자성대 왜성 성곽 기단 (Wikimedia Commons)',
      aliases: ['왜성', '자성대 성벽', '성곽'],
      scripts: {
        story: {
          title: '아픈 역사를 지우지 않고 남겨 둔 돌벽',
          durationLabel: '약 1분 40초',
          body:
            '공원 산책로를 따라 오르다 보면 성벽 돌들이 안쪽으로 비스듬히 기울어 쌓여 있는 구간을 만납니다. ' +
            '임진왜란 당시 모리 데루모토 등 왜군이 부산포를 거점 삼아 쌓았던 자성대 왜성의 기단부 흔적입니다.\n\n' +
            '전쟁 후 우리 조선은 이 성을 허물어 버리는 대신, 수군이 주둔하는 부산진성으로 개조해 오히려 국방의 방패로 삼았습니다. ' +
            '이제 조금만 더 올라 공원 가장 높은 정상부, 장수가 군사를 지휘하던 진남대로 향하겠습니다.',
        },
        kids: {
          title: '비스듬히 누운 성벽 돌이 들려주는 옛날 이야기',
          durationLabel: '약 1분 10초',
          body:
            '성벽이 똑바로 서 있지 않고 안쪽으로 살짝 기울어져 있죠? 임진왜란 때 일본군이 무너지지 않게 하려고 비스듬히 쌓은 성벽 흔적이에요. ' +
            '하지만 전쟁이 끝난 뒤 우리 조선 군인들이 이 성을 멋지게 고쳐서 우리나라를 지키는 기지로 썼답니다. 이제 꼭대기로 올라가 볼까요?',
        },
        architecture: {
          title: '일본식 경사 석축(이시가키)과 조선 성곽의 공존',
          durationLabel: '약 1분 50초',
          body:
            '성벽 사면이 상부로 갈수록 내경(內傾)하는 일본식 석축 기단부의 전형적인 특징을 볼 수 있습니다. ' +
            '이제 구릉 정상부의 지휘 누각인 진남대(승가정)와 천장군 공덕비로 올라가겠습니다.',
        },
        travelogue: {
          title: '빼앗은 성을 다시 방패로 삼았던 역사의 겹',
          durationLabel: '약 1분 50초',
          body:
            '기울어진 성벽을 따라 오르다 보면 묘한 감정이 듭니다. 침략자가 쌓은 돌 위에 조선 수군이 다시 성가퀴를 올리고 나라를 지켰다는 사실이, ' +
            '이 언덕을 단순한 공원이 아니라 살아 있는 역사 교과서로 만듭니다. 이제 가장 높은 곳, 진남대로 올라서 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '정상부 진남대로 오르며 듣는 부산포 해전 이야기',
        durationLabel: '약 50초',
        body:
          '꼭대기까지 몇 걸음 남지 않았습니다. 바로 이 앞바다가 임진왜란 당시 이순신 장군의 조선 수군이 적선 100여 척을 격파하며 제해권을 장악했던 부산포 해전의 현장입니다. ' +
          '정상 누각에 오르시면 남쪽 하늘과 도심 너머 부산항 쪽 방향을 가늠해 보세요.',
      },
      checklist: [{ id: 'jsd-slope-wall', text: '안쪽으로 비스듬히 기울어진 성벽 석축 확인하기' }],
      faqs: [],
      nextId: 'jsd-jinnamdae',
    },
    {
      id: 'jsd-jinnamdae',
      order: 3,
      name: '진남대 (승가정)',
      hanja: '鎭南臺 · 昇嘉亭',
      designation: '부산진성 정상 장대 (1974년 복원)',
      era: '조선 후기 장대 · 1974년 승가정 복원',
      coords: { latitude: 35.13615, longitude: 129.06115 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 3,
      summary: '부산진성 최고 지점에서 사방을 살피며 군사를 지휘하던 장대 누각',
      approachCue: '정상 누각에 올라 남쪽 부산항과 도심 방향 조망을 둘러보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Jaseongdae_in_2012.jpg/960px-Jaseongdae_in_2012.jpg',
      imageCaption: '자성대 정상 진남대(승가정) 일대 (Wikimedia Commons)',
      aliases: ['진남대', '승가정', '장대'],
      scripts: {
        story: {
          title: '장수가 바람을 가르며 남해를 굽어보던 진남대',
          durationLabel: '약 1분 40초',
          body:
            '자성대 공원의 가장 높은 정상부, 진남대(현 승가정)에 올라섰습니다. ' +
            '이름 그대로 "남쪽을 진압하고 지킨다"는 뜻을 지닌 이곳은 조선 시대 부산진성 장수가 올라 사방을 지휘하던 장대였습니다.\n\n' +
            '잠시 난간 쪽으로 다가가 남쪽을 바라보세요. 오늘날의 고층 빌딩과 항만 너머로 옛 부산포 바다가 성벽 바로 아래까지 들어와 있었음을 가늠해 볼 수 있습니다.\n\n' +
            '이제 정상부 바로 옆에 서 있는 비석, 임진왜란 때 명나라 원군으로 왔다가 조선에 귀화한 천만리 장군 기념비로 걸어가 보겠습니다.',
        },
        kids: {
          title: '성 꼭대기 대장님의 지휘 본부, 진남대!',
          durationLabel: '약 1분 10초',
          body:
            '와, 공원 꼭대기에 도착했어요! 이곳 진남대는 옛날 대장님이 사방을 살펴보며 군인들을 지휘하던 본부였답니다. ' +
            '바로 옆에 서 있는 커다란 비석, 천장군 기념비로 이동해 볼까요?',
        },
        architecture: {
          title: '구릉 정상부 장대(將臺) 배치와 전망 축선',
          durationLabel: '약 1분 40초',
          body:
            '구릉 정상 평탄지에 배치된 장대 유적으로, 1974년 복원된 승가정 누각이 자리합니다. ' +
            '인접한 천만리 장군 공덕비로 이동해 임진왜란 당시 국제 연합군의 흔적을 확인하겠습니다.',
        },
        travelogue: {
          title: '사방이 트인 정상에서 내려다보는 시간의 풍경',
          durationLabel: '약 1분 40초',
          body:
            '진남대에 올라 숨을 돌리면 고층 아파트와 항만 크레인이 어우러진 오늘날의 부산이 한눈에 들어옵니다. ' +
            '저 빌딩들이 들어서기 전, 수군 장수의 눈에는 푸른 부산포 바다와 오가는 배들이 손에 잡힐 듯 보였을 겁니다. ' +
            '이제 바로 곁의 천장군 기념비 앞으로 발걸음을 옮겨 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '천장군 기념비로 걸어가며 듣는 귀화 장수 이야기',
        durationLabel: '약 40초',
        body:
          '진남대 바로 옆에 서 있는 비석의 주인공 천만리 장군은 전쟁이 끝난 뒤에도 고국으로 돌아가지 않고 조선에 남아 후손을 남겼습니다.',
      },
      checklist: [
        { id: 'jsd-jinnamdae-view', text: '정상 진남대(승가정)에서 남쪽 부산항 방향 조망 보기' },
      ],
      faqs: [],
      nextId: 'jsd-cheon',
    },
    {
      id: 'jsd-cheon',
      order: 4,
      name: '천장군 기념비 (천만리 공덕비)',
      hanja: '千萬里 將軍 功德碑',
      designation: '부산진성 정상부 기념비',
      era: '임진왜란·정유재란 참전 명장 기적비',
      coords: { latitude: 35.13625, longitude: 129.06155 },
      triggerRadiusMeters: 30,
      walkMinutesFromPrev: 1,
      summary: '임진왜란 때 명나라 원군으로 참전해 귀화한 천만리 장군을 기리는 비석',
      approachCue: '비석 앞면에 새겨진 공덕 기록과 임진왜란 참전 사연을 살펴보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Jaseongdaewaeseong3.jpg/960px-Jaseongdaewaeseong3.jpg',
      imageCaption: '자성대 정상부 유적 일대 (Wikimedia Commons)',
      aliases: ['천장군비', '천만리', '공덕비'],
      scripts: {
        story: {
          title: '조선의 땅에 뿌리내린 명나라 장수, 천만리 기념비',
          durationLabel: '약 1분 40초',
          body:
            '진남대 인근에 우뚝 서 있는 천장군 기념비 앞에 도착했습니다. ' +
            '임진왜란과 정유재란 당시 명나라의 지원군 장수로 조선에 건너와 평양성 탈환과 울산성 전투 등에서 큰 공을 세운 천만리 장군을 기리는 비석입니다.\n\n' +
            '전쟁이 끝난 뒤 천만리 장군은 귀국하지 않고 조선에 귀화하여 영양 천씨의 시조가 되었고, 그의 후손들이 부산과 경상도 일대에 터를 잡았습니다.\n\n' +
            '이제 정상부에서 동쪽 숲길로 조금만 내려가 볼까요? 고려 말 왜구를 물리친 명장 최영 장군을 모신 사당과 비각이 기다리고 있습니다.',
        },
        kids: {
          title: '우리나라를 도와주고 한국 사람이 된 천만리 장군!',
          durationLabel: '약 1분 10초',
          body:
            '이 비석은 임진왜란 때 우리나라를 도와주러 왔다가 전쟁이 끝난 뒤에도 한국이 좋아서 아예 눌러앉아 한국 사람이 된 천만리 장군을 기념하는 비석이에요. ' +
            '이제 동쪽 산책로를 따라 최영 장군 사당으로 내려가 볼까요?',
        },
        architecture: {
          title: '정상부 군사 유적 내 인물 기적비 배치',
          durationLabel: '약 1분 30초',
          body:
            '부산진성 정상부 장대 영역과 함께 조성된 천만리 장군 공덕비입니다. ' +
            '이제 동측 사면 산책로를 따라 최영 장군 사당 및 비각으로 이동하겠습니다.',
        },
        travelogue: {
          title: '전쟁이 남긴 또 하나의 인연, 천만리 장군 비',
          durationLabel: '약 1분 40초',
          body:
            '국경과 언어를 넘어 함께 싸우고 이 땅에 뼈를 묻은 장수의 흔적이 이 작은 비석에 담겨 있습니다. ' +
            '이제 동쪽 숲길을 따라 고려의 명장 최영 장군 사당으로 걸음을 옮겨 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '최영 장군 사당으로 내려가며 듣는 "황금 보기를 돌같이"',
        durationLabel: '약 45초',
        body:
          '고려 말 왜구가 남해안을 휩쓸 때 직접 군사를 이끌고 물리친 최영 장군을 부산 백성들은 수백 년이 지나도 잊지 않고 사당에 모셨습니다.',
      },
      checklist: [
        { id: 'jsd-cheon-stele', text: '천만리 장군 공덕비 비문과 건립 취지 확인하기' },
      ],
      faqs: [],
      nextId: 'jsd-choiyoung',
    },
    {
      id: 'jsd-choiyoung',
      order: 5,
      name: '최영 장군 사당 · 비각',
      hanja: '崔瑩 將軍 祠堂 · 碑閣',
      designation: '부산진성 내 민속·추모 유적',
      era: '고려 말 명장 추모 사당 · 비각',
      coords: { latitude: 35.13585, longitude: 129.06185 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 3,
      summary: '고려 말 왜구 토벌에 앞장선 최영 장군을 지역 주민들이 모신 사당과 비각',
      approachCue: '사당과 비각 주변에서 왜구 침입에 맞서 평안을 빌던 옛 주민들의 마음을 느껴 보세요.',
      imageUrl:
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Jaseongdaewaeseong4.jpg/960px-Jaseongdaewaeseong4.jpg',
      imageCaption: '부산진성 공원 동측 유적 및 성곽길 (Wikimedia Commons)',
      aliases: ['최영', '최영장군', '사당', '비각'],
      scripts: {
        story: {
          title: '백성의 마음속에 살아 남은 고려의 명장, 최영 장군 사당',
          durationLabel: '약 1분 40초',
          body:
            '동쪽 산책로 옆에 단정히 자리한 최영 장군 사당과 비각 앞에 도착했습니다. ' +
            '"황금을 보기를 돌같이 하라"는 아버지의 유언을 평생 지켰던 고려 말 명장 최영 장군은, 남해안에 출몰하던 왜구를 소탕해 백성들의 큰 존경을 받았습니다.\n\n' +
            '지역 주민들은 장군이 세상을 떠난 뒤에도 이곳에 사당을 세워 매년 단오마다 제를 올리며 고장의 안녕을 기원했습니다.\n\n' +
            '이제 사당에서 몇 걸음 더 내려가면 부산진성의 동쪽 출입구, 진동문(건춘문)이 모습을 드러냅니다.',
        },
        kids: {
          title: '황금을 돌처럼 여긴 정직한 영웅, 최영 장군!',
          durationLabel: '약 1분 10초',
          body:
            '여기는 "황금을 보기를 돌같이 하라"는 멋진 말을 남긴 최영 장군을 모신 사당이에요. ' +
            '옛날 바닷가 마을 사람들이 무서운 해적을 물리쳐 준 장군님께 고마워서 세운 곳이랍니다. 이제 동쪽 성문 진동문으로 가 볼까요?',
        },
        architecture: {
          title: '성곽 내 민간 호국 신앙 공간의 공존',
          durationLabel: '약 1분 30초',
          body:
            '군사 방어 시설인 부산진성 내부에 지역민의 무속·유교적 추모 공간인 최영 장군 사당이 함께 자리한 사례입니다. ' +
            '이제 동측 성문인 진동문(건춘문)으로 내려가겠습니다.',
        },
        travelogue: {
          title: '영웅을 기억하는 가장 오래된 방식',
          durationLabel: '약 1분 40초',
          body:
            '나라가 세운 화려한 기념관보다 백성들이 스스로 지어 올린 작은 사당 하나가 인물의 삶과 품격을 더 오래 기억하게 합니다. ' +
            '이제 동쪽 출입구인 진동문 앞으로 발걸음을 옮겨 보겠습니다.',
        },
      },
      walkingInterlude: {
        title: '동문 진동문으로 걸어가며 보는 시장과 성곽의 경계',
        durationLabel: '약 40초',
        body:
          '조금만 내려가시면 성벽 너머로 활기찬 부산진시장 거리가 보입니다. 400년 전 성문과 오늘날의 시장이 바로 맞닿아 있는 풍경이 정겹습니다.',
      },
      checklist: [
        { id: 'jsd-choiyoung-shrine', text: '최영 장군 사당과 비각 안내판 살펴보기' },
      ],
      faqs: [],
      nextId: 'jsd-dongmun',
    },
    {
      id: 'jsd-dongmun',
      order: 6,
      name: '동문 · 진동문 (건춘문)',
      hanja: '東門 · 鎭東門',
      designation: '부산진성 동문 (1974년 복원)',
      era: '1974년 복원 성문',
      coords: { latitude: 35.13535, longitude: 129.06205 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 2,
      summary: '부산진성의 동쪽을 지키던 성문, 건춘문으로도 불렸던 동쪽 관문',
      approachCue: '동문 문루와 성곽이 도심 거리와 만나는 풍경을 살펴본 뒤 남쪽 영가대로 이동해 보세요.',
      imageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/0/0d/%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1.jpg',
      imageCaption: '부산진성 동문 · 성곽 일대 (Wikimedia Commons)',
      aliases: ['동문', '진동문', '건춘문'],
      scripts: {
        story: {
          title: '성곽과 시장이 맞닿은 동쪽 문, 진동문',
          durationLabel: '약 1분 30초',
          body:
            '부산진성의 동쪽 문, 진동문(옛 이름 건춘문) 앞에 섰습니다. 1974년 정화 공사 때 복원된 이 문은 공원 동쪽과 부산진시장 방면을 이어 주는 통로 역할을 합니다.\n\n' +
            '성문 밖으로 뻗은 활기찬 시장 골목과 성 안의 고요한 숲길이 한 걸음 사이로 나뉘어 있어 부산 도심 답사만의 독특한 매력을 느낄 수 있습니다.\n\n' +
            '이제 동문 외곽을 따라 남쪽 도로변에 복원된 마지막 장소, 영가대와 조선통신사역사관으로 걸어가 보겠습니다.',
        },
        kids: {
          title: '옛날 성문 밖으로 시장이 펼쳐지는 동문 진동문!',
          durationLabel: '약 1분 10초',
          body:
            '여기는 부산진성의 동쪽 문, 진동문이에요! 문 밖으로 조금만 나가면 커다란 시장과 한복 거리가 나온답니다. ' +
            '이제 마지막 장소인 영가대로 내려가 볼까요?',
        },
        architecture: {
          title: '부산진성 동측 출입 성문 복원 구조',
          durationLabel: '약 1분 30초',
          body:
            '서문 금루관에 대응하는 동측 성문으로 1974년 복원되었습니다. 이제 남측 도로변의 영가대와 조선통신사역사관으로 이동해 답사를 마무리하겠습니다.',
        },
        travelogue: {
          title: '과거의 성문이 오늘의 시장과 만나는 자리',
          durationLabel: '약 1분 30초',
          body:
            '성문을 하나 지났을 뿐인데 천년 숲길에서 사람들의 삶이 부대끼는 시장 골목으로 공기가 바뀝니다. ' +
            '이제 남쪽 끝자락에 자리한 영가대에서 조선통신사의 뱃길을 떠올리며 답사를 마무리하겠습니다.',
        },
      },
      walkingInterlude: {
        title: '영가대로 이동하며 듣는 조선통신사 출발 이야기',
        durationLabel: '약 50초',
        body:
          '남쪽 공원 외곽으로 내려가면 아담한 전통 누각 영가대와 조선통신사역사관이 나란히 자리하고 있습니다. ' +
          '임진왜란이 끝난 뒤, 조선과 일본이 평화의 사절단을 주고받을 때 수백 명의 통신사 일행이 바로 영가대 앞바다에서 배를 타고 대마도로 향했습니다.',
      },
      checklist: [
        { id: 'jsd-dongmun-view', text: '동문(진동문)과 주변 성곽 연결 모습 보기' },
      ],
      faqs: [],
      nextId: 'jsd-yeonggadae',
    },
    {
      id: 'jsd-yeonggadae',
      order: 7,
      name: '영가대 · 조선통신사역사관',
      hanja: '永嘉臺 · 朝鮮通信使',
      designation: '부산진성 남측 복원 유적 · 조선통신사 출발지',
      era: '조선 광해군 6년(1614년) 창건 · 2003년 복원',
      coords: { latitude: 35.1348, longitude: 129.06145 },
      triggerRadiusMeters: 40,
      walkMinutesFromPrev: 3,
      summary: '조선통신사가 바다 건너기 전 무사 항해를 빌며 해신제를 올리던 출발점',
      approachCue: '영가대 누각과 바로 옆 조선통신사역사관을 함께 둘러보며 답사를 마무리하세요.',
      imageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/5/5a/%EB%B6%80%EC%82%B0%EC%A7%84%EC%84%B1_%EC%84%9C%EB%AC%B8_%EC%84%B1%EA%B3%BD%EC%9A%B0%EC%A3%BC%EC%84%9D.jpg',
      imageCaption: '부산진성 영가대·우주석 일대 역사 유적 (Wikimedia Commons)',
      aliases: ['영가대', '조선통신사', '조선통신사역사관', '해신제'],
      scripts: {
        story: {
          title: '평화의 사절단이 바다를 향해 닻을 올리던 영가대',
          durationLabel: '약 1분 50초',
          body:
            '오늘 부산 자성대 답사의 마지막 지점, 영가대에 도착했습니다. ' +
            '1614년 경상도 안동 출신 부사가 바다 방어를 위해 못을 파면서 나온 흙으로 언덕을 쌓아 세운 누각으로, 안동의 옛 이름 "영가"를 따서 영가대라 불렀습니다.\n\n' +
            '이곳은 임진왜란 이후 일본으로 파견되던 조선통신사들이 바다의 신에게 안전을 비는 해신제를 올리고 첫 배를 띄우던 공식 출발점이기도 합니다. ' +
            '전쟁의 성곽에서 평화의 외교 출발지로 이어지는 부산 자성대의 깊은 이야기를 마음에 담으며 오늘 답사를 마칩니다.',
        },
        kids: {
          title: '일본으로 평화 사절단이 떠나던 멋진 출발점!',
          durationLabel: '약 1분 20초',
          body:
            '마지막 장소 영가대에 도착했어요! 옛날 조선통신사 아저씨들이 큰 배를 타고 일본으로 갈 때, "바다가 잠잠하고 무사히 다녀오게 해 주세요" 하고 기도한 뒤 출발하던 곳이랍니다. ' +
            '바로 옆 조선통신사역사관도 함께 구경하면 더욱 재미있을 거예요!',
        },
        architecture: {
          title: '해자 준설토로 축조한 해안 누대 유적의 현대 복원',
          durationLabel: '약 1분 40초',
          body:
            '원래 영가대는 부산진성 서측 해안 선창 언덕에 위치했으나 근대 매립으로 소실된 뒤 2003년 현 위치에 복원되었습니다. ' +
            '인근 조선통신사역사관과 연계하여 조선 후기 한일 외교사의 공간적 맥락을 이해하며 답사를 마무리합니다.',
        },
        travelogue: {
          title: '전쟁의 성곽에서 평화의 뱃길로 이어진 자리',
          durationLabel: '약 1분 50초',
          body:
            '서문 우주석의 비장한 결기에서 시작해 왜성의 돌벽과 진남대, 최영 장군 사당과 동문을 거쳐 이곳 영가대에 이르면 자성대의 역사가 전쟁에서 평화로 둥글게 이어집니다. ' +
            '통신사들이 험한 현해탄을 앞두고 마음을 다잡았을 이 자리를 돌아보며 오늘 부산 자성대 답사를 마무리합니다.',
        },
      },
      checklist: [
        { id: 'jsd-yeonggadae-plaque', text: '영가대 안내문에서 조선통신사 해신제 기록 확인하기' },
      ],
      faqs: [],
    },
  ],
};

export const BUILTIN_COURSES: HeritageCourseBundle[] = [
  SEONAMSA_BUNDLE,
  BUSAN_JASEONGDAE_BUNDLE,
  OSIRIA_ORANGDAE_BUNDLE,
  BULGUKSA_BUNDLE,
  GYEONGBOKGUNG_BUNDLE,
];

export function findHeritageInBundle(
  bundle: HeritageCourseBundle,
  id: string
): HeritagePoint | undefined {
  if (bundle.intro.id === id) {
    return bundle.intro;
  }
  return bundle.stops.find((item) => item.id === id);
}

export function findHeritageAcrossCourses(
  id: string,
  courses: HeritageCourseBundle[]
): { bundle: HeritageCourseBundle; heritage: HeritagePoint } | undefined {
  for (const bundle of courses) {
    const found = findHeritageInBundle(bundle, id);
    if (found) {
      return { bundle, heritage: found };
    }
  }
  return undefined;
}

export function searchStopsWithAlias(
  query: string,
  stops: HeritagePoint[]
): {
  matches: HeritagePoint[];
  aliasHint: string | null;
} {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { matches: stops, aliasHint: null };
  }

  let aliasHint: string | null = null;
  if (q.includes('승주') && (q.includes('문') || q === '승주문')) {
    aliasHint =
      '참고: 선암사가 있는 행정구역이 "승주읍"이라 "승주문"으로 불리기도 하지만, 실제 문화유산은 진입로의 "승선교"와 사찰 정문 "일주문(조계문)"입니다.';
  }

  const matches = stops.filter((item) => {
    const haystack = [
      item.name,
      item.hanja,
      item.designation,
      item.summary,
      ...item.aliases,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  return { matches, aliasHint };
}
