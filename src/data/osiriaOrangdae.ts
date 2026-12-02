import { HeritageCourseBundle } from '@/types/heritage';

const IMG_YONGGUNGSA_PANORAMA =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg/960px-Haedong_Yonggungsa_Temple%2C_Busan%2C_South_Korea.jpg';
const IMG_YONGGUNGSA_CLIFF =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Haedong_Yonggungsa_Temple_near_Busan.jpg/960px-Haedong_Yonggungsa_Temple_near_Busan.jpg';
const IMG_YONGGUNGSA_SEA =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Haedong_Yonggungsa_Temple_view_on_sea.JPG/960px-Haedong_Yonggungsa_Temple_view_on_sea.JPG';
const IMG_COASTAL_WALK =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Coastal_Walk_In_Busan_%28211939573%29.jpeg/960px-Coastal_Walk_In_Busan_%28211939573%29.jpeg';
const IMG_GIJANG_HARBOR =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Gijang_Harbor%2C_near_Busan.jpg/960px-Gijang_Harbor%2C_near_Busan.jpg';
const IMG_YEONHWARI =
  'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/297-5%2C_Yeonhwa-ri%2C_Gijang-eup%2C_Gijang-gun%2C_Busan.jpg/960px-297-5%2C_Yeonhwa-ri%2C_Gijang-eup%2C_Gijang-gun%2C_Busan.jpg';

export const OSIRIA_ORANGDAE_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'busan-osiria-orangdae',
    title: '부산 기장 용궁사~오랑대 해안길',
    subtitle:
      '절벽 사찰 해동용궁사에서 시랑대·해송 숲길·동암항·오랑대를 지나 연화리까지 걷는 바다 답사',
    region: '부산광역시 기장군 기장읍',
    regionCategory: '경상',
    theme: '산사·불교',
    difficulty: '가벼운 산책',
    coverImageUrl: IMG_YONGGUNGSA_PANORAMA,
    totalWalkMinutes: 85,
    referenceBook:
      '기장군 문화관광 안내 · 부산 갈맷길 1코스(오시리아 해안산책로) 자료',
    trailheadName: '해동용궁사 입구 · 십이지신상 길',
    trailheadCoords: { latitude: 35.1886, longitude: 129.2226 },
  },
  intro: {
    id: 'osiria-trailhead',
    order: 0,
    name: '해동용궁사 입구 · 십이지신상 길',
    hanja: '海東龍宮寺 十二支神像',
    designation: '기장 해안 답사 출발점',
    era: '고려 공민왕 ~ 현대',
    coords: { latitude: 35.1886, longitude: 129.2226 },
    triggerRadiusMeters: 45,
    walkMinutesFromPrev: 0,
    summary:
      '열두 띠 동물 석상이 반기는 진입로에서 시작해 바다 절벽 사찰과 오시리아 해안산책로, 동암항, 오랑대, 연화리 해녀촌까지 이어지는 3.5km 남하 해안 코스입니다.',
    approachCue:
      '해동용궁사 입구 십이지신상 앞 광장에서 바다 쪽 내리막길이 시작되는 지점입니다.',
    imageUrl: IMG_YONGGUNGSA_PANORAMA,
    imageCaption: '해동용궁사와 기장 앞바다 전경',
    aliases: ['용궁사 입구', '십이지신상', '오시리아 출발점'],
    scripts: {
      story: {
        durationLabel: '약 1분 30초',
        title: '산이 아닌 바다로 내려가는 특별한 사찰 길',
        body: '우리나라 대부분의 전통 사찰은 깊은 산중으로 올라가야 만날 수 있지만, 해동용궁사는 바다를 향해 아래로 내려가며 만나는 매우 드문 사찰입니다. 입구에 늘어선 열두 띠 석상 앞에서 자신의 띠를 찾아 잠시 인사를 건네 보세요. 오늘 답사는 이곳에서 시작해 바다 절벽 위 용궁사를 둘러본 뒤, 시랑대와 해송 숲길, 동암항을 지나 오랑대 용왕단과 연화리 해녀촌까지 약 3.5킬로미터의 바닷길을 천천히 걸으며 기장의 자연과 신앙, 어촌의 삶을 함께 만나는 여정입니다.',
      },
      kids: {
        durationLabel: '약 1분 20초',
        title: '내 띠 동물을 찾으며 바다 용궁으로 출발!',
        body: '자, 오늘 모험은 쥐·소·호랑이·토끼처럼 열두 마리 띠 동물이 줄지어 서 있는 길에서 시작해요! 먼저 내 띠 동물을 찾아서 반갑게 손 흔들어 볼까요? 이제 파도 소리가 찰싹찰싹 들리는 바다 절벽을 따라 용왕님이 산다는 오랑대까지 신나는 바닷길 탐험을 떠나봅시다!',
      },
      architecture: {
        durationLabel: '약 1분 30초',
        title: '해안 암반 지형과 순차적 진입 동선',
        body: '이 코스는 화강암 해안 암반 위에 조성된 해동용궁사 가람에서 출발해, 자연 해안선과 목재 데크가 어우러진 오시리아 해안산책로를 따라 남쪽으로 이동합니다. 거대한 해안 절벽 사찰, 현대식 해양 연구 시설 아래의 데크길, 조선 시대 선비들의 바위 누대, 어촌 포구, 그리고 바위 위 소형 신앙 건축인 용왕단이 한 동선 안에서 극적인 대비를 이룹니다.',
      },
      travelogue: {
        durationLabel: '약 1분 20초',
        title: '짭조름한 바닷바람과 함께 여는 기장 답사',
        body: '차에서 내리자마자 갯내음과 시원한 파도 소리가 먼저 여행자를 반깁니다. 북적이는 관광지 입구를 지나 조금만 남쪽 해안산책로로 접어들면, 기장의 진짜 속살 같은 조용한 갯바위와 해송 숲, 소박한 어촌 마을이 차례로 모습을 드러냅니다.',
      },
    },
    checklist: [
      { id: 'osiria-intro-1', text: '십이지신상 중 내 띠 동물 찾기' },
      { id: 'osiria-intro-2', text: '편한 운동화와 바닷바람 대비 확인' },
    ],
    faqs: [
      {
        question: '용궁사에서 오랑대·연화리까지 걸어서 얼마나 걸리나요?',
        keywords: ['소요시간', '거리', '도보'],
        answer:
          '해안산책로를 따라 천천히 둘러보며 걸으면 약 80~90분 정도 소요됩니다.',
      },
    ],
    nextId: 'osiria-yonggungsa-cliff',
  },
  stops: [
    {
      id: 'osiria-yonggungsa-cliff',
      order: 1,
      name: '해동용궁사 대웅보전 & 해안 절벽',
      hanja: '海東龍宮寺 大雄寶殿',
      designation: '한국 3대 관음성지',
      era: '1376년 창건 (나옹화상)',
      coords: { latitude: 35.1884, longitude: 129.2233 },
      triggerRadiusMeters: 35,
      walkMinutesFromPrev: 5,
      summary:
        '검은 갯바위 절벽과 푸른 동해 바다가 맞닿은 곳에 세워진 사찰의 중심 전각과 해수관음대불입니다.',
      approachCue:
        '108계단을 내려와 돌다리를 건너면 바다 절벽 위에 자리한 대웅보전이 보입니다.',
      imageUrl: IMG_YONGGUNGSA_CLIFF,
      imageCaption: '바다 절벽 위에 세워진 해동용궁사',
      aliases: ['해동용궁사', '대웅보전', '해수관음대불'],
      scripts: {
        story: {
          durationLabel: '약 1분 40초',
          title: '파도 소리가 목탁 소리처럼 울리는 절벽 사찰',
          body: '고려 우왕 2년인 1376년, 공민왕의 왕사였던 나옹화상이 이곳에 왔을 때 바닷가 바위 위에 관음보살이 나타나는 꿈을 꾸고 절을 세웠다고 전해집니다. 원래 이름은 보문사였으나 임진왜란 때 소실된 뒤 오랜 세월 터만 남아 있었습니다. 이후 1970년대에 정암스님이 다시 중창하면서 바닷가 용왕 설화를 담아 해동용궁사로 이름을 바꾸었고, 양양 낙산사·남해 보리암과 함께 한국의 대표적인 바닷가 관음성지로 널리 알려지게 되었습니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '파도가 치는 바위 위에 어떻게 절을 지었을까?',
          body: '와, 절 바로 아래에서 하얀 파도가 찰싹찰싹 부딪히고 있어요! 옛날 스님이 꿈에서 바다의 신비한 기운을 보고 이곳 바위 위에 절을 세웠대요. 저 위에서 바다를 바라보는 커다란 해수관음대불 부처님과, 바위 틈을 지나는 용문석굴도 꼭 찾아보세요.',
        },
        architecture: {
          durationLabel: '약 1분 40초',
          title: '좁은 해안 암반에 맞춘 다단식 가람 배치',
          body: '평지가 거의 없는 해안 절벽 지형 특성상 전통 산사처럼 일주문·금강문·대웅전을 일직선으로 놓지 않고, 갯바위의 높낮이를 따라 층층이 배치했습니다. 용문석굴과 108계단, 반룡교 돌다리를 거쳐 대웅보전으로 이어지는 극적인 공간 전환은 지형의 제약을 오히려 건축적 매력으로 승화시킨 사례입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '절벽 끝에서 만나는 동해의 수평선',
          body: '법당 처마 너머로 곧장 망망대해가 펼쳐지는 풍경은 언제 보아도 비현실적입니다. 이제 화려하고 활기찬 경내를 천천히 빠져나와, 본격적으로 한적한 오시리아 해안산책로로 발걸음을 옮겨 봅니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 8분 이동',
        title: '용궁사를 나와 해안산책로로 내려서는 길',
        body: '용궁사 입구 쪽으로 다시 올라와 북쪽 해안 데크길로 접어들면, 북적였던 인파가 잦아들고 오롯이 파도 소리와 나란히 걷는 바닷길이 시작됩니다.',
      },
      checklist: [
        { id: 'yg-1', text: '절벽 아래 파도와 대웅보전 함께 조망하기' },
        { id: 'yg-2', text: '해안산책로 데크 입구 방향 확인' },
      ],
      faqs: [
        {
          question: '108장수계단은 왜 108개인가요?',
          keywords: ['108계단', '번뇌', '장수'],
          answer:
            '불교에서 말하는 인간의 108가지 번뇌를 계단을 오르내리며 하나씩 내려놓는다는 의미를 담고 있습니다.',
        },
      ],
      nextId: 'osiria-fisheries-deck',
    },
    {
      id: 'osiria-fisheries-deck',
      order: 2,
      name: '국립수산과학원 해안 전망대',
      hanja: '國立水産科學院 海岸展望臺',
      designation: '오시리아 해안산책로 북단',
      era: '현대',
      coords: { latitude: 35.1902, longitude: 129.222 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 8,
      summary:
        '용궁사 바로 북측 해안을 감싸고 도는 전망 데크로, 기장 앞바다와 용궁사 전경을 한눈에 담을 수 있습니다.',
      approachCue:
        '수산과학관 아래쪽 바다를 따라 길게 뻗은 나무 데크 전망대 구간입니다.',
      imageUrl: IMG_YONGGUNGSA_SEA,
      imageCaption: '해안 데크에서 바라본 기장 바다와 용궁사 방향',
      aliases: ['수산과학관', '수산과학원 전망대', '해안 데크'],
      scripts: {
        story: {
          durationLabel: '약 1분 30초',
          title: '바다를 연구하는 공간 아래 열린 산책길',
          body: '이곳은 우리나라 해양 환경과 수산 자원을 연구하는 국립수산과학원 바로 아래 해안입니다. 예전에는 연구소 보안 구역 때문에 일반인이 쉽게 접근하기 어려웠던 해안 절벽이었으나, 부산 갈맷길과 오시리아 해안산책로가 개방되면서 용궁사 전체를 가장 입체적으로 바라볼 수 있는 숨은 명소가 되었습니다.',
        },
        kids: {
          durationLabel: '약 1분 15초',
          title: '바다 물고기를 연구하는 과학원 옆 산책길!',
          body: '이 위에는 바다와 물고기, 해조류를 연구하는 아주 큰 과학원이 있어요. 바다 위 나무 다리를 걸으면서 뒤를 돌아보면, 저 멀리 용궁사가 바다 위에 둥둥 떠 있는 것처럼 보이는 멋진 모습도 구경할 수 있답니다.',
        },
        architecture: {
          durationLabel: '약 1분 30초',
          title: '자연 암반을 훼손하지 않는 캔틸레버형 데크',
          body: '거친 해안 암반 위에 최소한의 지주만 세워 바다 쪽으로 내민 목재 데크 구조입니다. 암반의 굴곡을 그대로 따라가며 보행자의 시선을 수평선과 용궁사 측면으로 자연스럽게 유도하도록 설계되었습니다.',
        },
        travelogue: {
          durationLabel: '약 1분 15초',
          title: '뒤돌아보면 그림이 되는 풍경',
          body: '용궁사 안에 있을 때는 몰랐던 사찰의 전체 윤곽이 이곳 데크에 서면 비로소 한 폭의 그림처럼 눈에 들어옵니다. 이제 남쪽 시랑대와 오랑대를 향해 본격적으로 걸음을 내딛습니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 12분 이동',
        title: '시랑대로 향하는 솔숲과 바닷바람',
        body: '데크길을 지나 남쪽으로 이어지는 길에는 바닷바람을 견뎌낸 곰솔(해송)들이 늘어서 있습니다. 짠 내음 섞인 솔향을 맡으며 시랑대 바위로 이동합니다.',
      },
      checklist: [{ id: 'fd-1', text: '데크에서 해동용궁사 전경 사진 남기기' }],
      faqs: [],
      nextId: 'osiria-sirangdae',
    },
    {
      id: 'osiria-sirangdae',
      order: 3,
      name: '시랑대 (기장 8경)',
      hanja: '侍郎臺',
      designation: '기장 8경 · 부산 문화유산 명소',
      era: '조선 시대',
      coords: { latitude: 35.1846, longitude: 129.2222 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 12,
      summary:
        '조선 시대 시인 묵객들이 바다를 바라보며 시를 읊었던 기장 8경 중 하나로, 평평한 바위와 절벽이 어우러진 곳입니다.',
      approachCue:
        '오시리아 해안산책로 중간, 바다 쪽으로 넓게 펼쳐진 바위 전망터입니다.',
      imageUrl: IMG_COASTAL_WALK,
      imageCaption: '시랑대 일대 기장 해안산책로',
      aliases: ['시랑대', '기장 8경', '시랑리'],
      scripts: {
        story: {
          durationLabel: '약 1분 40초',
          title: '조선의 문인들이 벼슬을 내려놓고 찾았던 바위',
          body: '시랑대라는 이름은 조선 영조 때 이조참의를 지낸 권적 등이 이곳에 머물며 바다 풍경에 반해 시를 읊은 데서 유래했다고 전해집니다. 참의는 옛 벼슬 이름으로 시랑이라고도 불렀기 때문입니다. 기장의 여덟 가지 아름다운 풍경인 기장 8경 중 하나로 꼽히며, 바위 위에 오르면 탁 트인 동해가 가슴까지 시원하게 열어줍니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '옛날 선비들이 시를 쓰던 멋진 바위 무대!',
          body: '옛날에 공부 잘하던 선비님들이 이곳 바위에 앉아서 파도 소리를 들으며 시를 지었대요. 바위가 꼭 넓은 무대처럼 평평하게 생겼죠? 우리도 바위 앞에서 바다를 배경으로 멋진 포즈를 취해 볼까요?',
        },
        architecture: {
          durationLabel: '약 1분 30초',
          title: '판상 절리가 만든 천연 전망 단상',
          body: '화강암이 수평 방향으로 갈라지는 판상 절리 현상 덕분에, 인공 구조물 없이도 사람이 올라서서 바다를 조망하기 좋은 넓은 바위 단상이 형성되어 있습니다. 바위 면에 새겨진 옛 글자 흔적을 찾아보는 것도 답사의 묘미입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '바람과 파도가 깎아낸 시의 자리',
          body: '수백 년 전 선비들이 바라보았을 그 파도가 지금도 똑같이 바위 아래에서 부서집니다. 잠시 걸음을 멈추고 수평선 끝을 바라보며 호흡을 고르기 좋은 자리입니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 10분 이동',
        title: '시랑대에서 갯바위 지질 구간으로 가는 길',
        body: '시랑대를 지나면 바닷가 갯바위들이 더욱 가까워집니다. 썰물 때면 바위 틈 사이로 작은 게와 따개비, 해조류가 햇볕을 쬐는 모습도 볼 수 있습니다.',
      },
      checklist: [{ id: 'sr-1', text: '시랑대 바위 위에서 동해 수평선 바라보기' }],
      faqs: [
        {
          question: '기장 8경에는 어떤 곳들이 있나요?',
          keywords: ['기장8경', '명소'],
          answer:
            '시랑대 외에도 오랑대, 해동용궁사, 죽성리 해송, 일광해수욕장, 장안사 계곡 등이 기장 8경으로 손꼽힙니다.',
        },
      ],
      nextId: 'osiria-coastal-rock',
    },
    {
      id: 'osiria-coastal-rock',
      order: 4,
      name: '오시리아 해안 데크 & 갯바위 지질 포인트',
      hanja: '海岸 岩盤 地形',
      designation: '오시리아 해안산책로 핵심 구간',
      era: '중생대 백악기 ~ 현재',
      coords: { latitude: 35.1828, longitude: 129.2216 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 10,
      summary:
        '파도의 침식 작용으로 빚어진 기암괴석과 해식애가 이어지며, 동암항을 향해 완만하게 내려가는 산책로 구간입니다.',
      approachCue:
        '기암괴석 갯바위 바로 옆을 지나는 해안 산책 데크 구간입니다.',
      imageUrl: IMG_COASTAL_WALK,
      imageCaption: '파도가 깎아낸 기장 해안 갯바위와 산책로',
      aliases: ['갯바위', '해안 데크', '오시리아 산책로'],
      scripts: {
        story: {
          durationLabel: '약 1분 30초',
          title: '수천만 년 동안 파도가 조각한 바위 전시장',
          body: '이곳의 울퉁불퉁한 바위들은 오랜 세월 동안 동해의 거친 파도와 바람이 바위의 약한 틈을 깎아내며 만든 자연의 작품입니다. 바위 결을 따라 파도가 드나들며 만든 웅덩이와 틈새 덕분에, 비가 오거나 파도가 높은 날에는 물보라가 치솟아 장관을 이룹니다.',
        },
        kids: {
          durationLabel: '약 1분 15초',
          title: '바다 파도가 만든 거대한 바위 조각품!',
          body: '저기 바위들을 자세히 보면 거북이 등 같기도 하고 사자 얼굴 같기도 하죠? 파도가 수만 년 동안 바위를 톡톡 두드려서 만든 자연 조각품이랍니다! 여러분 눈에는 어떤 모양으로 보이나요?',
        },
        architecture: {
          durationLabel: '약 1분 30초',
          title: '해안 침식 지형과 보행 데크의 공존',
          body: '해식애(파도에 깎인 절벽)와 파식대(평평하게 깎인 바위 바닥)가 번갈아 나타나는 전형적인 암석 해안입니다. 데크 난간을 낮게 설계해 보행 중 시야를 가리지 않도록 배려한 점이 돋보입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 15초',
          title: '파도 소리에 맞춰 걷는 무심한 걸음',
          body: '특별한 유적지가 아니어도 좋습니다. 발밑에서 들려오는 자갈 구르는 소리와 바위에 부딪히는 하얀 포말만으로도 이 길은 충분히 훌륭한 야외 박물관이 됩니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 6분 이동',
        title: '바위 해안을 지나 해송 숲길로 접어드는 길',
        body: '햇볕이 따가운 바닷가 데크가 끝날 무렵, 바닷바람을 막아주는 짙은 초록빛 해송 숲 그늘이 반갑게 나타납니다.',
      },
      checklist: [{ id: 'cr-1', text: '파도에 깎인 기암괴석 관찰하기' }],
      faqs: [],
      nextId: 'osiria-haesong-forest',
    },
    {
      id: 'osiria-haesong-forest',
      order: 5,
      name: '기장 해송(곰솔) 숲길 & 바다 쉼터',
      hanja: '機張 海松 林',
      designation: '해안 방풍림 · 힐링 산책 구간',
      era: '근현대',
      coords: { latitude: 35.1819, longitude: 129.2213 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 6,
      summary:
        '바닷바람과 염분을 막아주던 해송 숲 사이로 난 호젓한 오솔길로, 나무 그늘 아래서 바다를 내려다보며 쉬어갈 수 있습니다.',
      approachCue:
        '해안 데크에서 이어지는 소나무 숲 그늘과 벤치 쉼터 구간입니다.',
      imageUrl: IMG_COASTAL_WALK,
      imageCaption: '바다와 어우러진 기장 해송 숲길',
      aliases: ['해송 숲길', '곰솔 숲', '바다 쉼터'],
      scripts: {
        story: {
          durationLabel: '약 1분 30초',
          title: '어촌 마을을 지켜준 바닷가 소나무 방풍림',
          body: '해송은 바닷가의 짠 바람과 모래를 잘 견뎌내어 곰솔이라고도 불립니다. 예로부터 기장 어촌 마을 사람들은 태풍과 해풍으로부터 집과 밭을 보호하기 위해 바닷가에 소나무를 심고 가꾸었습니다. 지금 우리가 걷는 이 시원한 숲 그늘은 옛 어민들의 지혜가 남긴 선물입니다.',
        },
        kids: {
          durationLabel: '약 1분 15초',
          title: '짠 바닷바람도 이겨내는 씩씩한 소나무!',
          body: '바닷가에는 소금기 있는 바람이 불어서 보통 나무들은 자라기 힘들대요. 그런데 여기 소나무들은 껍질이 까맣고 튼튼해서 곰솔이라고 불릴 만큼 씩씩하답니다! 솔방울도 한번 찾아볼까요?',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '자연 식생과 보행로 경계의 완충 공간',
          body: '해안 암반과 내륙 마을 사이에 형성된 녹지 완충 구간입니다. 인위적인 포장을 최소화한 흙길과 목재 벤치가 배치되어 있어, 시각적 피로를 덜고 다음 목적지인 동암항으로 자연스럽게 연결됩니다.',
        },
        travelogue: {
          durationLabel: '약 1분 15초',
          title: '솔향과 파도 소리가 섞이는 쉼표',
          body: '잠시 벤치에 앉아 물 한 모금 마시며 소나무 가지 사이로 반짝이는 윤슬을 바라봅니다. 걷기 여행에서 가장 행복한 순간은 바로 이런 뜻밖의 그늘을 만날 때입니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 5분 이동',
        title: '어촌 마을의 정취가 다가오는 길',
        body: '해송 숲길이 끝날 무렵, 저 멀리 빨간 등대와 작은 어선들이 정박해 있는 아담한 동암항 포구가 시야에 들어오기 시작합니다.',
      },
      checklist: [{ id: 'hf-1', text: '해송 숲 그늘 아래서 잠시 호흡 고르기' }],
      faqs: [],
      nextId: 'osiria-dongam-port',
    },
    {
      id: 'osiria-dongam-port',
      order: 6,
      name: '동암항 · 동암마을 방파제',
      hanja: '東岩港',
      designation: '기장 어촌 포구',
      era: '조선 ~ 현대',
      coords: { latitude: 35.181, longitude: 129.221 },
      triggerRadiusMeters: 50,
      walkMinutesFromPrev: 6,
      summary:
        '해녀들과 어민들의 삶이 녹아 있는 조용한 어촌 항구로, 오랑대로 넘어가기 전 잠시 쉬어가기 좋은 포구입니다.',
      approachCue:
        '작은 어선들이 정박해 있는 동암항 방파제와 어촌 마을 입구입니다.',
      imageUrl: IMG_GIJANG_HARBOR,
      imageCaption: '기장 어촌 포구와 방파제 풍경',
      aliases: ['동암항', '동암마을', '방파제'],
      scripts: {
        story: {
          durationLabel: '약 1분 30초',
          title: '기장 미역과 해녀의 삶이 숨 쉬는 작은 포구',
          body: '동암항은 화려한 관광지 사이에 자리한 소박한 어촌 항구입니다. 기장 앞바다는 한류와 난류가 만나 플랑크톤이 풍부하고 암반이 발달해 예로부터 기장 미역과 다시마, 전복, 성게가 유명했습니다. 지금도 이른 새벽이면 작은 배들이 조업을 나가고, 해녀들이 물질을 준비하는 활기찬 일상을 만날 수 있습니다.',
        },
        kids: {
          durationLabel: '약 1분 15초',
          title: '작은 배들과 등대가 쉬고 있는 어촌 항구!',
          body: '방파제 안쪽에는 파도를 피해 쉬고 있는 귀여운 고깃배들이 모여 있어요. 이곳 바다에서는 맛있는 기장 미역과 전복이 아주 많이 자란답니다. 배들이 물 위에서 흔들흔들 춤추는 모습을 구경해 보세요.',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '외해를 막아주는 방파제와 내항 배치',
          body: '거친 동해의 너울을 막기 위해 바다 쪽으로 길게 방파제를 쌓고, 그 안쪽 잔잔한 수면에 어선 계류장을 배치한 전형적인 소규모 어항 구조입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 15초',
          title: '관광지와 일상이 교차하는 쉼표',
          body: '그물을 손질하는 어민의 손길과 방파제 위 갈매기 떼를 지나면, 오늘의 하이라이트인 오랑대 용왕단이 바로 눈앞에 나타납니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 10분 이동',
        title: '오랑대 용왕단으로 가는 마지막 바닷길',
        body: '동암마을을 지나 남쪽 해안으로 조금만 더 걸으면, 바다 한가운데 솟은 바위 위에 작은 법당이 올라앉은 신비로운 풍경이 펼쳐집니다.',
      },
      checklist: [{ id: 'da-1', text: '동암항 방파제와 어선 풍경 둘러보기' }],
      faqs: [],
      nextId: 'osiria-orangdae',
    },
    {
      id: 'osiria-orangdae',
      order: 7,
      name: '오랑대 (용왕단)',
      hanja: '五郎臺 龍王壇',
      designation: '기장 8경 · 일출 명소',
      era: '조선 ~ 현대',
      coords: { latitude: 35.1772, longitude: 129.2182 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 10,
      summary:
        '바다 위 기암괴석 위에 세워진 작은 용왕단과 파도가 어우러지는 기장의 대표 일출·해안 명소입니다.',
      approachCue:
        '바다 쪽 바위 위에 작은 기와집 형태의 용왕단이 서 있는 오랑대 공원입니다.',
      imageUrl: IMG_YONGGUNGSA_SEA,
      imageCaption: '바다 바위와 어우러진 기장 해안 신앙 공간',
      aliases: ['오랑대', '용왕단', '오랑대 공원'],
      scripts: {
        story: {
          durationLabel: '약 1분 40초',
          title: '바다 위 바위에 깃든 기도와 일출의 명소',
          body: '오랑대는 옛날 다섯 명의 선비가 이곳에 모여 술잔을 기울이며 풍류를 즐겼다고 해서 붙은 이름이라는 이야기가 전해집니다. 바다에 솟은 바위 위에 소박하게 자리한 용왕단은 거친 바다로 나가는 어민들의 안전과 풍어를 빌던 민간 신앙의 공간입니다. 해 뜰 무렵 붉은 태양과 바위에 부딪히는 파도가 어우러져, 오늘날에는 사진가들이 손꼽는 대한민국 최고의 일출 명소 중 하나가 되었습니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '용왕님께 소원을 비는 바다 위 작은 집!',
          body: '우와! 파도가 출렁이는 바위 위에 용왕님께 인사를 드리는 작은 집이 서 있네요! 옛날 어부 아저씨들이 바다에 나가기 전에 안전하게 돌아오게 해 달라고 빌던 곳이에요. 우리도 바다를 보며 소원을 하나 빌어볼까요?',
        },
        architecture: {
          durationLabel: '약 1분 30초',
          title: '자연 암반을 기단으로 삼은 극소형 신앙 건축',
          body: '별도의 인공 석축 기단을 높게 쌓지 않고, 해안 바위 봉우리의 평탄면을 그대로 기단 삼아 작은 목조·기와 전각을 얹었습니다. 거친 해풍을 견디기 위해 지붕 물매를 낮추고 간결한 비례를 유지한 점이 인상적입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '용궁사에서 오랑대까지, 바다와 함께한 걸음',
          body: '화려한 용궁사에서 출발해 시랑대와 해송 숲, 동암항을 지나 이곳 오랑대에 서니, 바다를 대하는 사람들의 다양한 마음이 하나로 이어지는 듯합니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 8분 이동',
        title: '연화리 해녀촌으로 이어지는 마무리 산책',
        body: '오랑대를 뒤로하고 남쪽으로 조금만 더 걸어 내려가면, 기장 바다가 내어준 싱싱한 해산물과 해녀들의 이야기가 기다리는 연화리 포구에 닿습니다.',
      },
      checklist: [
        { id: 'or-1', text: '오랑대 용왕단과 파도 어우러진 풍경 감상' },
      ],
      faqs: [
        {
          question: '오랑대에서 가장 사진이 잘 나오는 시간대는 언제인가요?',
          keywords: ['일출', '사진', '시간'],
          answer:
            '해가 뜨는 일출 시간대에 파도가 바위를 감싸며 붉게 물드는 장면이 가장 유명합니다.',
        },
      ],
      nextId: 'osiria-yeonhwari-haenyeo',
    },
    {
      id: 'osiria-yeonhwari-haenyeo',
      order: 8,
      name: '연화리 해녀촌 · 기장 바다 마무리',
      hanja: '蓮花里 海女村',
      designation: '기장 대표 어촌 · 해녀 문화 공간',
      era: '조선 ~ 현대',
      coords: { latitude: 35.1742, longitude: 129.2165 },
      triggerRadiusMeters: 50,
      walkMinutesFromPrev: 8,
      summary:
        '붉은 등대와 방파제, 해녀들이 직접 채취한 해산물로 유명한 연화리 포구에서 기장 해안 답사를 마무리합니다.',
      approachCue:
        '연화리 해안도로와 포장마차·해녀촌 방파제가 보이는 코스 종착지입니다.',
      imageUrl: IMG_YEONHWARI,
      imageCaption: '기장 연화리 해안 마을 전경',
      aliases: ['연화리', '해녀촌', '연화리 방파제'],
      scripts: {
        story: {
          durationLabel: '약 1분 30초',
          title: '연꽃을 닮은 포구에서 만나는 해녀의 삶',
          body: '연화리는 마을 앞바다의 지형이 연꽃이 핀 모습과 닮았다고 해서 붙은 이름입니다. 이곳은 기장 해녀들이 직접 바다에 들어가 채취한 전복, 해삼, 멍게, 소라를 맛볼 수 있는 해녀촌으로 전국에 널리 알려져 있습니다. 해동용궁사에서 시작해 오랑대를 거쳐 연화리까지 이어진 오늘의 길은, 기장의 신앙과 풍류, 그리고 바다 사람들의 삶까지 모두 품은 완성된 해안 답사입니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '바다 속 보물을 따오는 해녀 할머니들의 마을!',
          body: '드디어 오늘 답사의 마지막 종착지, 연화리에 도착했어요! 이곳에는 산소통 없이도 깊은 바다에 들어가 전복과 소라를 따오는 멋진 해녀 할머니들이 계세요. 긴 바닷길을 끝까지 걸어온 여러분, 정말 대단해요!',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '자연 만(灣) 지형을 활용한 어촌 취락 구조',
          body: '연꽃 모양처럼 완만하게 굽은 해안선 안쪽에 방파제와 선착장을 두고, 그 뒤편 완경사 지대에 민가와 상업 공간이 자연스럽게 자리 잡은 전형적인 남동해안 어촌 취락입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '파도 소리를 기억에 남기며 마치는 기장 해안길',
          body: '약 85분 동안 걸어온 기장의 바닷길이 연화리의 따뜻한 온기 속에서 마무리됩니다. 오늘 걸었던 길의 바람과 파도 소리를 오래 기억에 남기며, 다음 답사지에서 또 만나뵙겠습니다.',
        },
      },
      checklist: [
        { id: 'yh-1', text: '연화리 포구에서 기장 해안길 완주 스탬프 찍기' },
      ],
      faqs: [
        {
          question: '연화리에서 대중교통으로 돌아가려면 어떻게 하나요?',
          keywords: ['교통', '버스', '기장역', '오시리아역'],
          answer:
            '연화리 입구 버스정류장에서 기장역·오시리아역(동해선)이나 해운대 방면 버스를 편리하게 이용할 수 있습니다.',
        },
      ],
    },
  ],
};
