import { HeritageCourseBundle } from '@/types/heritage';

const YONGGUNGSA_COVER =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Haedong_Yonggungsa_2019.jpg/960px-Haedong_Yonggungsa_2019.jpg';
const YONGGUNGSA_CLIFF =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Haedong_Yonggungsa_Temple_in_Busan.jpg/960px-Haedong_Yonggungsa_Temple_in_Busan.jpg';
const ORANGDAE_COAST =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Orangdae_Park_Busan.jpg/960px-Orangdae_Park_Busan.jpg';

export const OSIRIA_ORANGDAE_BUNDLE: HeritageCourseBundle = {
  course: {
    id: 'busan-osiria-orangdae',
    title: '부산 기장 용궁사~오랑대 해안길',
    subtitle:
      '절벽 사찰 해동용궁사에서 시랑대·동암항을 지나 오랑대 용왕단까지 걷는 바다 답사',
    region: '부산광역시 기장군 기장읍',
    regionCategory: '경상',
    theme: '산사·불교',
    difficulty: '가벼운 산책',
    coverImageUrl: YONGGUNGSA_COVER,
    totalWalkMinutes: 75,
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
      '열두 띠 동물 석상이 반기는 진입로에서 시작해 바다 절벽 사찰과 오시리아 해안산책로를 따라 오랑대까지 이어지는 남하 해안 코스입니다.',
    approachCue:
      '해동용궁사 입구 십이지신상 앞 광장에서 바다 쪽 내리막길이 시작되는 지점입니다.',
    imageUrl: YONGGUNGSA_COVER,
    imageCaption: '해동용궁사와 기장 앞바다 전경',
    aliases: ['용궁사 입구', '십이지신상', '오시리아 출발점'],
    scripts: {
      story: {
        durationLabel: '약 1분 20초',
        title: '산이 아닌 바다로 내려가는 특별한 사찰 길',
        body: '보통 절은 산을 올라가야 만나지만, 해동용궁사는 바다를 향해 아래로 내려가며 만나는 드문 사찰입니다. 입구에 늘어선 열두 띠 석상 앞에서 자신의 띠를 찾아 인사하고, 용궁사에서 시작해 시랑대와 동암항을 거쳐 오랑대까지 약 3킬로미터의 바닷길을 함께 걸어보겠습니다.',
      },
      kids: {
        durationLabel: '약 1분 20초',
        title: '내 띠 동물을 찾으며 바다 용궁으로 출발!',
        body: '자, 오늘 여행은 쥐·소·호랑이·토끼처럼 열두 마리 띠 동물이 줄지어 서 있는 길에서 시작해요! 내 띠 동물을 찾았다면 반갑게 인사하고, 파도 소리가 들리는 바다 절벽을 따라 용왕님이 산다는 오랑대까지 모험을 떠나볼까요?',
      },
      architecture: {
        durationLabel: '약 1분 20초',
        title: '해안 암반 지형과 순차적 진입 동선',
        body: '이 코스는 화강암 해안 암반 위에 조성된 해동용궁사 가람에서 출발해, 자연 해안선과 목재 데크가 어우러진 오시리아 해안산책로를 따라 남쪽으로 이동합니다. 사찰 건축과 어촌 항구, 바위 위 소규모 암자(용왕단)가 한 동선에서 대비를 이룹니다.',
      },
      travelogue: {
        durationLabel: '약 1분 20초',
        title: '짭조름한 바닷바람과 함께 여는 기장 답사',
        body: '차에서 내리자마자 갯내음과 파도 소리가 먼저 반깁니다. 관광객의 활기찬 발걸음을 뒤로하고 조금만 남쪽으로 내려서면, 기장의 진짜 속살 같은 조용한 갯바위와 어촌 마을이 차례로 모습을 드러냅니다.',
      },
    },
    checklist: [
      { id: 'osiria-intro-1', text: '십이지신상 중 내 띠 동물 찾기' },
      { id: 'osiria-intro-2', text: '편한 운동화와 바닷바람 대비 확인' },
    ],
    faqs: [
      {
        question: '용궁사에서 오랑대까지 걸어서 얼마나 걸리나요?',
        keywords: [],

        answer:
          '해안산책로를 따라 천천히 둘러보며 걸으면 약 70~90분 정도 소요됩니다.',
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
      imageUrl: YONGGUNGSA_CLIFF,
      imageCaption: '바다 절벽 위에 세워진 해동용궁사',
      aliases: ['해동용궁사', '대웅보전', '해수관음대불'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '파도 소리가 목탁 소리처럼 울리는 절벽 사찰',
          body: '고려 우왕 2년인 1376년, 나옹화상이 이곳에서 바닷가 바위 위에 관음보살이 나타나는 꿈을 꾸고 절을 세웠다고 전해집니다. 임진왜란 때 소실되었다가 1970년대에 정암스님이 다시 중창하면서 지금의 바다 절벽 사찰 모습을 갖추게 되었습니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '파도가 치는 바위 위에 어떻게 절을 지었을까?',
          body: '와, 절 바로 아래에서 하얀 파도가 찰싹찰싹 부딪히고 있어요! 옛날 스님이 꿈에서 바다의 신비한 기운을 보고 이곳에 절을 세웠대요. 저 위에서 바다를 바라보는 커다란 부처님도 꼭 찾아보세요.',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '좁은 해안 암반에 맞춘 다단식 가람 배치',
          body: '평지가 거의 없는 해안 절벽 지형 특성상 전각들을 일직선으로 놓지 않고, 갯바위의 높낮이를 따라 층층이 배치했습니다. 용문석굴과 108계단, 돌다리를 거쳐 대웅보전으로 이어지는 극적인 공간 전환이 특징입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '절벽 끝에서 만나는 동해의 수평선',
          body: '법당 처마 너머로 곧장 바다가 펼쳐지는 풍경은 언제 보아도 비현실적입니다. 이제 화려한 경내를 천천히 빠져나와, 본격적으로 한적한 오시리아 해안산책로로 발걸음을 옮겨 봅니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 8분 이동',
        title: '용궁사를 나와 해안산책로로 내려서는 길',
        body: '용궁사 입구 쪽으로 다시 올라와 오른쪽 해안 데크길로 접어들면, 북적였던 인파가 잦아들고 오롯이 파도 소리와 나란히 걷는 바닷길이 시작됩니다.',
      },
      checklist: [
        { id: 'yg-1', text: '절벽 아래 파도와 대웅보전 함께 조망하기' },
        { id: 'yg-2', text: '해안산책로 데크 입구 방향 확인' },
      ],
      faqs: [
        {
          question: '108장수계단은 왜 108개인가요?',
          keywords: [],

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
      imageUrl: YONGGUNGSA_COVER,
      imageCaption: '해안 데크에서 바라본 기장 바다',
      aliases: ['수산과학관', '수산과학원 전망대', '해안 데크'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '바다를 연구하는 공간 아래 열린 산책길',
          body: '이곳은 우리나라 해양과 수산 자원을 연구하는 국립수산과학원 바로 아래 해안입니다. 예전에는 일반인이 쉽게 접근하기 어려웠던 해안 절벽에 산책 데크가 열리면서, 용궁사를 가장 입체적으로 바라볼 수 있는 숨은 명소가 되었습니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '바다 물고기를 연구하는 과학원 옆 산책길!',
          body: '이 위에는 바다와 물고기를 연구하는 아주 큰 과학원이 있어요. 바다 위 나무 다리를 걸으면서 저 멀리 용궁사가 바다 위에 둥둥 떠 있는 것처럼 보이는 멋진 모습도 구경해 보세요.',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '자연 암반을 훼손하지 않는 캔틸레버형 데크',
          body: '거친 해안 암반 위에 최소한의 지주만 세워 바다 쪽으로 내민 목재 데크 구조입니다. 지형의 굴곡을 그대로 따라가며 보행자의 시선을 수평선과 용궁사 측면으로 자연스럽게 유도합니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '뒤돌아보면 그림이 되는 풍경',
          body: '용궁사 안에 있을 때는 몰랐던 사찰의 전체 윤곽이 이곳 데크에 서면 비로소 한 폭의 그림처럼 눈에 들어옵니다. 이제 남쪽 시랑대와 오랑대를 향해 본격적으로 걸음을 내딛습니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 12분 이동',
        title: '시랑대로 향하는 솔숲과 바닷바람',
        body: '데크길을 지나 남쪽으로 이어지는 길에는 바닷바람을 견뎌낸 곰솔(해송)들이 늘어서 있습니다. 짠 내음 섞인 솔향을 맡으며 시랑대 바위로 이동합니다.',
      },
      checklist: [
        { id: 'fd-1', text: '데크에서 해동용궁사 전경 사진 남기기' },
      ],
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
      imageUrl: ORANGDAE_COAST,
      imageCaption: '시랑대 일대 기장 해안 바위',
      aliases: ['시랑대', '기장 8경', '시랑리'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '조선의 문인들이 벼슬을 내려놓고 찾았던 바위',
          body: '시랑대라는 이름은 조선 영조 때 이조참의를 지낸 권적 등이 이곳에 머물며 바다 풍경에 반해 시를 읊은 데서 유래했다고 전해집니다. 기장의 여덟 가지 아름다운 풍경인 기장 8경 중 하나로 꼽히며, 바위 위에 오르면 탁 트인 동해가 가슴까지 시원하게 열어줍니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '옛날 선비들이 시를 쓰던 멋진 바위 무대!',
          body: '옛날에 공부 잘하던 선비님들이 이곳 바위에 앉아서 파도 소리를 들으며 시를 지었대요. 바위가 꼭 넓은 무대처럼 생겼죠? 우리도 바위 앞에서 멋진 포즈를 취해 볼까요?',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '판상 절리가 만든 천연 전망 단상',
          body: '화강암이 수평 방향으로 갈라지는 판상 절리 현상 덕분에, 인공 구조물 없이도 사람이 올라서서 바다를 조망하기 좋은 넓은 바위 단상이 형성되어 있습니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '바람과 파도가 깎아낸 시의 자리',
          body: '수백 년 전 선비들이 바라보았을 그 파도가 지금도 똑같이 바위 아래에서 부서집니다. 잠시 걸음을 멈추고 수평선 끝을 바라보며 호흡을 고르기 좋은 자리입니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 10분 이동',
        title: '시랑대에서 동암항으로 이어지는 갯바위 길',
        body: '시랑대를 지나면 바닷가 갯바위들이 더욱 가까워집니다. 썰물 때면 바위 틈 사이로 작은 게와 따개비, 해조류가 햇볕을 쬐는 모습도 볼 수 있습니다.',
      },
      checklist: [
        { id: 'sr-1', text: '시랑대 바위 위에서 동해 수평선 바라보기' },
      ],
      faqs: [
        {
          question: '기장 8경에는 어떤 곳들이 있나요?',
          keywords: [],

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
      imageUrl: ORANGDAE_COAST,
      imageCaption: '파도가 깎아낸 기장 해안 갯바위',
      aliases: ['갯바위', '해안 데크', '오시리아 산책로'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '수천만 년 동안 파도가 조각한 바위 전시장',
          body: '이곳의 울퉁불퉁한 바위들은 오랜 세월 동안 동해의 거친 파도와 바람이 바위의 약한 틈을 깎아내며 만든 작품입니다. 비가 오거나 파도가 높은 날에는 바위 틈으로 물보라가 치솟아 장관을 이룹니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '바다 파도가 만든 거대한 바위 조각품!',
          body: '저기 바위들을 자세히 보면 거북이 등 같기도 하고 사자 얼굴 같기도 하죠? 파도가 수만 년 동안 바위를 톡톡 두드려서 만든 자연 조각품이랍니다!',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '해안 침식 지형과 보행 데크의 공존',
          body: '해식애(파도에 깎인 절벽)와 파식대(평평하게 깎인 바위 바닥)가 번갈아 나타나는 전형적인 암석 해안입니다. 데크 난간을 낮게 설계해 보행 중 시야를 가리지 않도록 배려했습니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '파도 소리에 맞춰 걷는 무심한 걸음',
          body: '특별한 유적지가 아니어도 좋습니다. 발밑에서 들려오는 자갈 구르는 소리와 바위에 부딪히는 하얀 포말만으로도 이 길은 충분히 훌륭한 야외 박물관이 됩니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 10분 이동',
        title: '어촌 마을의 정취가 다가오는 길',
        body: '갯바위 구간이 끝날 무렵, 저 멀리 빨간 등대와 작은 어선들이 정박해 있는 아담한 포구가 시야에 들어오기 시작합니다.',
      },
      checklist: [{ id: 'cr-1', text: '파도에 깎인 기암괴석 관찰하기' }],
      faqs: [],
      nextId: 'osiria-dongam-port',
    },
    {
      id: 'osiria-dongam-port',
      order: 5,
      name: '동암항 · 동암마을 방파제',
      hanja: '東岩港',
      designation: '기장 어촌 포구',
      era: '조선 ~ 현대',
      coords: { latitude: 35.181, longitude: 129.221 },
      triggerRadiusMeters: 50,
      walkMinutesFromPrev: 10,
      summary:
        '해녀들과 어민들의 삶이 녹아 있는 조용한 어촌 항구로, 오랑대로 넘어가기 전 잠시 쉬어가기 좋은 포구입니다.',
      approachCue:
        '작은 어선들이 정박해 있는 동암항 방파제와 어촌 마을 입구입니다.',
      imageUrl: YONGGUNGSA_COVER,
      imageCaption: '기장 동암항 일대 해안 풍경',
      aliases: ['동암항', '동암마을', '방파제'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '기장 미역과 해녀의 삶이 숨 쉬는 작은 포구',
          body: '동암항은 화려한 관광지 사이에 자리한 소박한 어촌 항구입니다. 기장 앞바다는 물살이 적당하고 암반이 발달해 예로부터 미역과 전복, 성게가 풍부하기로 유명했으며, 지금도 새벽이면 작은 배들이 물질과 조업을 나가는 모습을 볼 수 있습니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '작은 배들과 등대가 쉬고 있는 어촌 항구!',
          body: '방파제 안쪽에는 파도를 피해 쉬고 있는 귀여운 고깃배들이 모여 있어요. 이곳 바다에서는 맛있는 기장 미역과 전복이 아주 많이 자란답니다.',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '외해를 막아주는 방파제와 내항 배치',
          body: '거친 동해의 너울을 막기 위해 바다 쪽으로 길게 방파제를 쌓고, 그 안쪽 잔잔한 수면에 어선 계류장을 배치한 전형적인 소규모 어항 구조입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '관광지와 일상이 교차하는 쉼표',
          body: '그물을 손질하는 어민의 손길과 방파제 위 갈매기 떼를 지나면, 오늘의 종착지인 오랑대가 바로 눈앞에 나타납니다.',
        },
      },
      walkingInterlude: {
        durationLabel: '약 12분 이동',
        title: '오랑대 용왕단으로 가는 마지막 바닷길',
        body: '동암마을을 지나 남쪽 해안으로 조금만 더 걸으면, 바다 한가운데 솟은 바위 위에 작은 법당이 올라앉은 신비로운 풍경이 펼쳐집니다.',
      },
      checklist: [{ id: 'da-1', text: '동암항 방파제와 어선 풍경 둘러보기' }],
      faqs: [],
      nextId: 'osiria-orangdae',
    },
    {
      id: 'osiria-orangdae',
      order: 6,
      name: '오랑대 (용왕단)',
      hanja: '五郎臺 龍王壇',
      designation: '기장 8경 · 일출 명소',
      era: '조선 ~ 현대',
      coords: { latitude: 35.1772, longitude: 129.2182 },
      triggerRadiusMeters: 45,
      walkMinutesFromPrev: 12,
      summary:
        '바다 위 기암괴석 위에 세워진 작은 용왕단과 파도가 어우러지는 기장의 대표 일출·해안 명소입니다.',
      approachCue:
        '바다 쪽 바위 위에 작은 기와집 형태의 용왕단이 서 있는 오랑대 공원입니다.',
      imageUrl: ORANGDAE_COAST,
      imageCaption: '파도 치는 바위 위의 오랑대 용왕단',
      aliases: ['오랑대', '용왕단', '오랑대 공원'],
      scripts: {
        story: {
          durationLabel: '약 1분 20초',
          title: '바다 위 바위에 깃든 기도와 일출의 명소',
          body: '오랑대는 옛날 다섯 명의 선비가 이곳에 모여 술잔을 기울이며 풍류를 즐겼다고 해서 붙은 이름이라는 이야기가 전해집니다. 바다에 솟은 바위 위에 소박하게 자리한 용왕단은 어민들의 안전과 풍어를 빌던 민간 신앙의 공간으로, 오늘날에는 사진가들이 손꼽는 대한민국 최고의 일출 명소 중 하나입니다.',
        },
        kids: {
          durationLabel: '약 1분 20초',
          title: '용왕님께 소원을 비는 바다 위 작은 집!',
          body: '드디어 오늘 모험의 마지막 목적지, 오랑대에 도착했어요! 파도가 출렁이는 바위 위에 용왕님께 인사를 드리는 작은 집이 서 있네요. 우리도 바다를 보며 소원을 하나 빌어볼까요?',
        },
        architecture: {
          durationLabel: '약 1분 20초',
          title: '자연 암반을 기단으로 삼은 극소형 신앙 건축',
          body: '별도의 인공 석축 기단을 높게 쌓지 않고, 해안 바위 봉우리의 평탄면을 그대로 기단 삼아 작은 목조·기와 전각을 얹었습니다. 거친 해풍을 견디기 위해 지붕 물매를 낮추고 간결한 비례를 유지한 점이 인상입니다.',
        },
        travelogue: {
          durationLabel: '약 1분 20초',
          title: '용궁사에서 오랑대까지, 바다와 함께한 75분',
          body: '화려한 용궁사에서 출발해 시랑대와 동암항을 지나 이곳 오랑대에 서니, 바다를 대하는 사람들의 다양한 마음이 하나로 이어지는 듯합니다. 파도 소리를 오래 기억에 남기며 오늘의 기장 해안 답사를 마칩니다.',
        },
      },
      checklist: [
        { id: 'or-1', text: '오랑대 용왕단과 파도 어우러진 풍경 감상' },
        { id: 'or-2', text: '오시리아~오랑대 해안길 완주 스탬프 찍기' },
      ],
      faqs: [
        {
          question: '오랑대에서 연화리나 기장역으로 이동하기 편한가요?',
          keywords: [],

          answer:
            '네, 오랑대 바로 위 도로변에서 버스나 택시를 이용하면 기장역·오시리아역·연화리 해녀촌으로 쉽게 이동할 수 있습니다.',
        },
      ],
    },
  ],
};
