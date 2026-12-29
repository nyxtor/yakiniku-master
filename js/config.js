// 日式炭火燒肉達人 — 經營成本、創業資金、升級商店與經濟系統配置

export const STARTING_COINS = 500;

export const DONENESS = {
  RAW:         { id: 'raw',         label: '生肉',   short: '生',   min: 0,   max: 36,  color: '#f28b82' },
  MEDIUM_RARE: { id: 'medium_rare', label: '五分熟', short: '五分', min: 36,  max: 64,  ideal: 50, color: '#ff8a65' },
  MEDIUM:      { id: 'medium',      label: '七分熟', short: '七分', min: 64,  max: 88,  ideal: 76, color: '#ffb74d' },
  WELL:        { id: 'well',        label: '全熟',   short: '全熟', min: 88,  max: 120, ideal: 103, color: '#d48844' },
  CHARRED:     { id: 'charred',     label: '偏焦',   short: '微焦', min: 120, max: 138, color: '#8d5524' },
  BURNT:       { id: 'burnt',       label: '烤焦了', short: '烤焦', min: 138, max: 200, color: '#5d4037' },
};

export const DONENESS_BY_ID = {
  raw: DONENESS.RAW,
  medium_rare: DONENESS.MEDIUM_RARE,
  medium: DONENESS.MEDIUM,
  well: DONENESS.WELL,
  charred: DONENESS.CHARRED,
  burnt: DONENESS.BURNT,
};

export function getDonenessInfo(cookValue) {
  if (cookValue < DONENESS.MEDIUM_RARE.min) return DONENESS.RAW;
  if (cookValue < DONENESS.MEDIUM.min) return DONENESS.MEDIUM_RARE;
  if (cookValue < DONENESS.WELL.min) return DONENESS.MEDIUM;
  if (cookValue < DONENESS.CHARRED.min) return DONENESS.WELL;
  if (cookValue < DONENESS.BURNT.min) return DONENESS.CHARRED;
  return DONENESS.BURNT;
}

// 白手起家進貨成本制：下網烤肉即扣進貨成本（cost），烤好出餐賺取毛利，烤焦或送錯直接虧錢！
export const INGREDIENTS = [
  {
    id: 'sausage',
    name: '脆皮香腸',
    jp: 'あらびき腸',
    unlockCost: 0,
    cost: 50,
    price: 115,
    cookRate: 7.8,
    fatLevel: 0.75,
    idealDoneness: ['well'],
    classicSauces: [['tare'], ['teriyaki'], ['shichimi'], ['garlic'], ['salt'], []],
    sprite: 'assets/sprites/sausage_raw.png',
    spriteBack: 'assets/sprites/sausage_back.png',
    width: 142,
    height: 40,
    flipStyle: 'roll',
    thickness: 14,
    cookProfile: 'sausage',
    desc: '進貨低成本開張小品，外脆多汁',
  },
  {
    id: 'chicken',
    name: '嫩雞腿肉',
    jp: '若鶏もも',
    unlockCost: 0,
    cost: 55,
    price: 130,
    cookRate: 6.8,
    fatLevel: 0.72,
    idealDoneness: ['well'],
    classicSauces: [['tare'], ['salt'], ['lemon'], ['teriyaki'], ['teriyaki', 'shichimi'], ['garlic']],
    sprite: 'assets/sprites/chicken_raw.png',
    spriteBack: 'assets/sprites/chicken_back.png',
    width: 92,
    height: 88,
    flipStyle: 'thick',
    thickness: 15,
    cookProfile: 'chicken',
    desc: '鮮嫩多汁，翻面烤酥金黃雞皮最對味',
  },
  {
    id: 'porkbelly',
    name: '豬五花',
    jp: '豚バラ',
    unlockCost: 0,
    cost: 65,
    price: 150,
    cookRate: 7.4,
    fatLevel: 1.0,
    idealDoneness: ['well'],
    classicSauces: [['tare'], ['salt'], ['tare', 'shichimi'], ['teriyaki'], ['garlic', 'salt']],
    sprite: 'assets/sprites/porkbelly_raw.png',
    spriteBack: 'assets/sprites/porkbelly_back.png',
    width: 124,
    height: 62,
    flipStyle: 'thick',
    thickness: 8,
    cookProfile: 'pork',
    desc: '油脂豐厚滋滋作響，建議全熟',
  },
  {
    id: 'shiitake',
    name: '鮮香菇',
    jp: '生椎茸',
    unlockCost: 1400,
    cost: 75,
    price: 175,
    cookRate: 8.2,
    fatLevel: 0.35,
    idealDoneness: ['medium', 'well'],
    classicSauces: [['salt'], ['tare'], ['garlic'], ['teriyaki'], ['salt', 'lemon']],
    sprite: 'assets/sprites/shiitake_raw.png',
    spriteBack: 'assets/sprites/shiitake_back.png',
    width: 84,
    height: 84,
    flipStyle: 'thick',
    thickness: 15,
    cookProfile: 'shiitake',
    desc: '一面鮮嫩菇褶、一面花刀菇傘，利潤穩定',
  },
  {
    id: 'gyutan',
    name: '厚切牛舌',
    jp: '厚切り牛タン',
    unlockCost: 2800,
    cost: 115,
    price: 265,
    cookRate: 8.4,
    fatLevel: 0.65,
    idealDoneness: ['medium', 'well'],
    classicSauces: [['lemon', 'salt'], ['lemon'], ['salt'], ['garlic', 'salt'], ['tare']],
    sprite: 'assets/sprites/gyutan_raw.png',
    spriteBack: 'assets/sprites/gyutan_back.png',
    width: 98,
    height: 80,
    flipStyle: 'thick',
    thickness: 9,
    cookProfile: 'gyutan',
    desc: '爽脆彈牙高毛利名菜，絕配檸檬海鹽',
  },
  {
    id: 'prawn',
    name: '特大明蝦',
    jp: '大海老',
    unlockCost: 4500,
    cost: 145,
    price: 335,
    cookRate: 7.8,
    fatLevel: 0.48,
    idealDoneness: ['well'],
    classicSauces: [['salt', 'lemon'], ['garlic'], ['lemon'], ['salt'], ['tare']],
    sprite: 'assets/sprites/prawn_raw.png',
    spriteBack: 'assets/sprites/prawn_back.png',
    width: 84,
    height: 100,
    flipStyle: 'thick',
    thickness: 11,
    cookProfile: 'prawn',
    desc: '烤至橘紅飽滿，高利潤海味招牌',
  },
  {
    id: 'wagyu',
    name: '和牛雪花',
    jp: '極上和牛カルビ',
    unlockCost: 7000,
    cost: 185,
    price: 430,
    cookRate: 7.8,
    fatLevel: 0.95,
    idealDoneness: ['medium_rare', 'medium'],
    classicSauces: [['tare'], ['salt'], ['tare', 'shichimi'], ['garlic'], ['tare', 'garlic'], []],
    sprite: 'assets/sprites/wagyu_raw.png',
    spriteBack: 'assets/sprites/wagyu_back.png',
    width: 118,
    height: 65,
    flipStyle: 'thick',
    thickness: 11,
    cookProfile: 'wagyu',
    desc: '高進貨價頂級霜降和牛，絕品利潤極豐，烤焦超心痛！',
  },
];

export const INGREDIENTS_BY_ID = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

export const SEASONINGS = [
  {
    id: 'tare',
    name: '燒肉醬',
    jp: '秘伝タレ',
    short: '燒肉醬',
    type: 'brush',
    unlockCost: 0,
    bonusTip: 0,
    color: '#6b2810',
    glazeColor: 'rgba(105, 35, 10, 0.56)',
    shineColor: 'rgba(255, 185, 120, 0.48)',
    accent: '#b84a20',
    iconType: 'tare',
    desc: '開張必備經典秘製燒肉醬',
  },
  {
    id: 'salt',
    name: '海鹽椒鹽',
    jp: '岩塩胡椒',
    short: '海鹽',
    type: 'shaker',
    unlockCost: 0,
    bonusTip: 0,
    color: '#e8e4dc',
    accent: '#d6cfc2',
    iconType: 'salt',
    desc: '天然岩鹽與現磨黑胡椒粒',
  },
  {
    id: 'lemon',
    name: '檸檬汁',
    jp: '生レモン',
    short: '檸檬汁',
    type: 'squeeze',
    unlockCost: 0,
    bonusTip: 0,
    color: '#f5d442',
    glazeColor: 'rgba(255, 240, 145, 0.24)',
    shineColor: 'rgba(255, 252, 210, 0.62)',
    accent: '#e8c125',
    iconType: 'lemon',
    desc: '現擠清爽果香，解膩提鮮',
  },
  {
    id: 'teriyaki',
    name: '蜂蜜照燒',
    jp: '甘口照焼',
    short: '照燒醬',
    type: 'brush',
    unlockCost: 1300,
    bonusTip: 0.08,
    color: '#a34a10',
    glazeColor: 'rgba(158, 72, 12, 0.50)',
    shineColor: 'rgba(255, 214, 130, 0.58)',
    accent: '#d97822',
    iconType: 'teriyaki',
    desc: '焦糖蜜香濃郁，照燒點單小費 +8%',
  },
  {
    id: 'garlic',
    name: '蒜蓉醬',
    jp: '特製にんにく',
    short: '蒜蓉醬',
    type: 'brush',
    unlockCost: 2600,
    bonusTip: 0.12,
    color: '#e0c078',
    glazeColor: 'rgba(222, 188, 110, 0.44)',
    shineColor: 'rgba(255, 244, 200, 0.45)',
    accent: '#c9a350',
    iconType: 'garlic',
    desc: '金黃香蒜末醬，蒜香點單小費 +12%',
  },
  {
    id: 'shichimi',
    name: '七味辣粉',
    jp: '七味唐辛子',
    short: '七味粉',
    type: 'shaker',
    unlockCost: 4000,
    bonusTip: 0.16,
    color: '#d9381e',
    accent: '#e04226',
    iconType: 'shichimi',
    desc: '京都風味香辣提味，辣味點單小費 +16%',
  },
];

export const SEASONINGS_BY_ID = Object.fromEntries(SEASONINGS.map((s) => [s.id, s]));

// 爐具、烤網與店鋪裝潢升級（價格適度拉長目標感，升級後外觀＋肉片質感＋實質手感同步提升！）
export const EQUIPMENT_UPGRADES = {
  stove: {
    id: 'stove',
    categoryName: '🔥 炭火烤爐',
    levels: [
      {
        level: 1,
        name: '一般黑鐵炭爐',
        cost: 0,
        desc: '經典樸實的傳統黑鐵炭火小爐。',
        visualNote: '標準黑鐵爐緣與木炭火光',
      },
      {
        level: 2,
        name: '紀州備長炭・銅鍛爐',
        cost: 3200,
        desc: '升級赤銅槌目爐緣＋熾熱備長炭火！烤肉速度 +12%、熟度容錯區放寬、肉片更飽滿油亮。',
        visualNote: '赤銅鍛造爐緣・炭火紅光擴散・肉片泛暖油光',
      },
      {
        level: 3,
        name: '職人極上金邊七輪',
        cost: 8500,
        desc: '頂級黑漆雙金邊職人烤爐！烤肉速度 +22%、外圈保溫區永不烤焦、絕品小費 +20%。',
        visualNote: '雙金邊職人七輪・白熱炭心・肉片極上琥珀油亮光澤',
      },
    ],
  },
  grate: {
    id: 'grate',
    categoryName: '🕸️ 職人烤網',
    levels: [
      {
        level: 1,
        name: '標準鐵絲烤網',
        cost: 0,
        desc: '傳統粗條鐵絲烤網，同時最多可烤 5 塊食材。',
        visualNote: '標準平行鐵條・經典條狀焦痕',
      },
      {
        level: 2,
        name: '細目不鏽鋼交織網',
        cost: 2600,
        desc: '亮銀不鏽鋼交織細網，烤網容量擴增至 7 塊，肉片烤出誘人菱格網紋焦痕！',
        visualNote: '亮銀交織細網・肉片呈現職人菱格焦痕',
      },
      {
        level: 3,
        name: '不沾黃金鑄鐵烤網',
        cost: 7200,
        desc: '奢華香檳金不沾烤網！過熟燒焦速度減緩 35%，烤出極致焦糖色澤與金亮肉汁。',
        visualNote: '香檳金不沾網・高對比焦糖菱紋與金亮油花',
      },
    ],
  },
  decor: {
    id: 'decor',
    categoryName: '🏮 店鋪裝潢',
    levels: [
      {
        level: 1,
        name: '溫馨巷口小攤',
        cost: 0,
        desc: '質樸原木桌面與手工黑陶盤。',
        visualNote: '深色原木桌面',
      },
      {
        level: 2,
        name: '赤提燈與竹簾餐墊',
        cost: 3800,
        desc: '掛上居酒屋紅燈籠與和風竹簾墊！全營業收入 +15%、任務模式客人耐心時間 +15%。',
        visualNote: '赤提燈暖光映照桌面・黑陶盤添和風竹簾墊',
      },
      {
        level: 3,
        name: '名店金邊漆盤與招財貓',
        cost: 9500,
        desc: '鋪上金邊黑漆御膳盤與招財擺飾！全營業收入 +30%、任務模式客人耐心時間 +30%。',
        visualNote: '金箔暖光氛圍・金邊漆器托盤・桌角招財小金幣',
      },
    ],
  },
};

export const STAGES = [
  {
    day: 1,
    rankLabel: 'Lv.1',
    difficulty: '★',
    shortTitle: '炭火屋台',
    title: '下町・路邊炭火屋台',
    subtitle: '同時 1 客・4 位客人｜新手起家小攤',
    ordersCount: 4,
    maxConcurrent: 1,
    basePatience: 68,
    spawnInterval: 3,
    maxItemsPerOrder: 1,
    twoItemChance: 0,
    twoSeasoningChance: 0.25,
    plainChance: 0.14,
    clearBonus: 300,
    starThresholds: [58, 74, 85],
    rewardNote: '首次 ★★★ 通關獎金 ¥300（平均 ≥85 分晉級）',
  },
  {
    day: 2,
    rankLabel: 'Lv.2',
    difficulty: '★★',
    shortTitle: '昭和小館',
    title: '橫丁・昭和燒肉小館',
    subtitle: '同時 2 客・6 位客人｜下班人潮雙品點單',
    ordersCount: 6,
    maxConcurrent: 2,
    basePatience: 72,
    spawnInterval: 9,
    maxItemsPerOrder: 2,
    twoItemChance: 0.35,
    twoSeasoningChance: 0.35,
    plainChance: 0.1,
    clearBonus: 500,
    starThresholds: [60, 75, 86],
    rewardNote: '首次 ★★★ 通關獎金 ¥500（平均 ≥86 分晉級）',
  },
  {
    day: 3,
    rankLabel: 'Lv.3',
    difficulty: '★★★',
    shortTitle: '炭燒酒場',
    title: '繁華街・人氣炭燒酒場',
    subtitle: '同時 2 客・7 位客人｜多樣調料客製化考驗',
    ordersCount: 7,
    maxConcurrent: 2,
    basePatience: 68,
    spawnInterval: 8.5,
    maxItemsPerOrder: 2,
    twoItemChance: 0.52,
    twoSeasoningChance: 0.48,
    plainChance: 0.08,
    clearBonus: 750,
    starThresholds: [62, 76, 87],
    rewardNote: '首次 ★★★ 通關獎金 ¥750（平均 ≥87 分晉級）',
  },
  {
    day: 4,
    rankLabel: 'Lv.4',
    difficulty: '★★★★',
    shortTitle: '京都割烹',
    title: '京都・備長炭割烹燒肉',
    subtitle: '同時 3 客滿座・8 位客人｜升級爐具大顯身手',
    ordersCount: 8,
    maxConcurrent: 3,
    basePatience: 66,
    spawnInterval: 8,
    maxItemsPerOrder: 2,
    twoItemChance: 0.58,
    twoSeasoningChance: 0.56,
    plainChance: 0.08,
    clearBonus: 1050,
    starThresholds: [64, 78, 88],
    rewardNote: '首次 ★★★ 通關獎金 ¥1,050（平均 ≥88 分晉級）',
  },
  {
    day: 5,
    rankLabel: 'Lv.5',
    difficulty: '★★★★★',
    shortTitle: '銀座料亭',
    title: '銀座・極上和牛料亭「匠」',
    subtitle: '同時 3 客滿座・10 位客人｜頂級職人終極考驗',
    ordersCount: 10,
    maxConcurrent: 3,
    basePatience: 62,
    spawnInterval: 7.5,
    maxItemsPerOrder: 2,
    twoItemChance: 0.72,
    twoSeasoningChance: 0.65,
    plainChance: 0.06,
    clearBonus: 1450,
    starThresholds: [66, 80, 90],
    rewardNote: '首次 ★★★ 制霸獎金 ¥1,450（平均 ≥90 分稱霸）',
  },
];

export const CUSTOMERS = [
  {
    id: 'sato',
    name: '佐藤先生',
    role: '下班上班族',
    avatarBg: '#394b61',
    hairColor: '#1f242c',
    shirtColor: '#2c3d55',
    accentColor: '#c94c4c',
    greetings: ['辛苦一天，就想聽烤肉滋滋聲！', '老闆，照舊來點炭火香的！', '聞到炭香肚子都叫了～'],
    happy: ['うまい！這熟度太神了！', '太療癒了，疲勞全消！', '肉汁鎖得剛剛好，絕品！'],
    okay: ['嗯，味道還不錯喔！', '挺香的，謝謝招待！'],
    bad: ['哎呀，好像不太對味或送錯菜了…', '稍微烤過頭或少刷醬了呢'],
  },
  {
    id: 'misaki',
    name: '美咲',
    role: '女大學生',
    avatarBg: '#6e4555',
    hairColor: '#3d251e',
    shirtColor: '#e8d5c4',
    accentColor: '#d97b8c',
    greetings: ['看起來好好吃！拜託老闆了♪', '這家炭火燒肉超有氣氛的～', '好期待剛烤好的香氣！'],
    happy: ['最高！！醬料完全是我要的！', '入口即化～拍張照再吃！', '超好吃！下次帶朋友來！'],
    okay: ['不錯吃耶，謝謝老闆！', '香噴噴的～還不賴！'],
    bad: ['嗚…跟我想的味道不太一樣', '這塊好像不是我點的，或烤焦了耶…'],
  },
  {
    id: 'kenji',
    name: '健一主廚',
    role: '老饕常客',
    avatarBg: '#4c5743',
    hairColor: '#4a4a4a',
    shirtColor: '#2a2d28',
    accentColor: '#c99b49',
    greetings: ['讓我見識一下備長炭的火候吧。', '不急，慢慢烤出梅納反應。', '火候與調味可是燒肉的靈魂。'],
    happy: ['火候精準、調味恰如其分，職人之作！', '這炭香與肉汁的平衡，滿分！', '好手藝，佩服！'],
    okay: ['火候尚可，還能更講究一點。', '嗯，中規中矩的好味道。'],
    bad: ['可惜了這塊好肉啊…', '火候或品項出了差錯，這單我不能給高分。'],
  },
  {
    id: 'yoko',
    name: '陽子阿姨',
    role: '親切鄰居',
    avatarBg: '#69533f',
    hairColor: '#3b2c25',
    shirtColor: '#8c5642',
    accentColor: '#e3b261',
    greetings: ['老闆生意真好，慢慢烤別急喔～', '今天也飄好香的味道呢！', '給阿姨烤份香噴噴的吧！'],
    happy: ['哎呀太好吃了！多給你一點小費！', '軟嫩多汁，越嚼越香！', '手藝越來越好囉！'],
    okay: ['熱呼呼的挺不錯！', '謝謝你呀，辛苦了！'],
    bad: ['哎呀這塊有點焦啦，小心火喔～', '咦，好像送錯或少加醬了呢'],
  },
  {
    id: 'takuya',
    name: '拓也',
    role: '深夜樂手',
    avatarBg: '#4d3d5c',
    hairColor: '#261e2e',
    shirtColor: '#1f1f24',
    accentColor: '#e06336',
    greetings: ['剛練完團超餓，來點夠味的！', '這炭火聲比節拍還迷人！', '慢慢來，我在這聽烤肉聲放空～'],
    happy: ['超讚！這才是靈魂宵夜！', '香到不行，太過癮了！', '神級烤功！再接再厲！'],
    okay: ['夠熱夠香，OK啦！', '吃飽有力氣了，謝啦！'],
    bad: ['兄弟這塊火候失手啦哈哈', '這盤好像跟點的對不上喔？'],
  },
];

export const DEFAULT_UNLOCKED_INGREDIENTS = INGREDIENTS.filter((i) => i.unlockCost === 0).map((i) => i.id);
export const DEFAULT_UNLOCKED_SEASONINGS = SEASONINGS.filter((s) => s.unlockCost === 0).map((s) => s.id);

export const STORAGE_KEY = 'yakiniku_master_save_v3';

export function createFreshSaveData() {
  return {
    coins: STARTING_COINS,
    totalEarned: 0,
    totalSpentOnMeat: 0,
    unlockedDay: 1,
    stageStars: {},
    claimedStageBonuses: {},
    unlockedIngredients: [...DEFAULT_UNLOCKED_INGREDIENTS],
    unlockedSeasonings: [...DEFAULT_UNLOCKED_SEASONINGS],
    upgrades: {
      stove: 1,
      grate: 1,
      decor: 1,
    },
    endlessServed: 0,
    endlessBestStreak: 0,
    totalServedAllModes: 0,
    showDonenessHint: true,
    sfxEnabled: true,
    bgmEnabled: true,
  };
}

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshSaveData();
    const parsed = JSON.parse(raw);
    const base = createFreshSaveData();
    const unlockedIngs = Array.isArray(parsed.unlockedIngredients)
      ? Array.from(new Set([...DEFAULT_UNLOCKED_INGREDIENTS, ...parsed.unlockedIngredients]))
      : base.unlockedIngredients;
    const unlockedSeasons = Array.isArray(parsed.unlockedSeasonings)
      ? Array.from(new Set([...DEFAULT_UNLOCKED_SEASONINGS, ...parsed.unlockedSeasonings]))
      : base.unlockedSeasonings;

    return {
      ...base,
      coins: Math.max(0, Number(parsed.coins) || 0),
      totalEarned: Math.max(0, Number(parsed.totalEarned) || 0),
      totalSpentOnMeat: Math.max(0, Number(parsed.totalSpentOnMeat) || 0),
      unlockedDay: Math.max(1, Number(parsed.unlockedDay) || 1),
      stageStars: parsed.stageStars || {},
      claimedStageBonuses: parsed.claimedStageBonuses || {},
      unlockedIngredients: unlockedIngs,
      unlockedSeasonings: unlockedSeasons,
      upgrades: {
        stove: Math.min(3, Math.max(1, Number(parsed.upgrades?.stove) || 1)),
        grate: Math.min(3, Math.max(1, Number(parsed.upgrades?.grate) || 1)),
        decor: Math.min(3, Math.max(1, Number(parsed.upgrades?.decor) || 1)),
      },
      endlessServed: Math.max(0, Number(parsed.endlessServed) || 0),
      endlessBestStreak: Math.max(0, Number(parsed.endlessBestStreak) || 0),
      totalServedAllModes: Math.max(0, Number(parsed.totalServedAllModes) || 0),
      showDonenessHint: parsed.showDonenessHint !== undefined ? parsed.showDonenessHint : true,
      sfxEnabled: parsed.sfxEnabled !== undefined ? parsed.sfxEnabled : true,
      bgmEnabled: parsed.bgmEnabled !== undefined ? parsed.bgmEnabled : true,
    };
  } catch {
    return createFreshSaveData();
  }
}

export function saveGameData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCheapestUnlockedMeatCost(saveData) {
  const owned = new Set(saveData.unlockedIngredients || DEFAULT_UNLOCKED_INGREDIENTS);
  let minCost = Infinity;
  for (const ing of INGREDIENTS) {
    if ((ing.unlockCost === 0 || owned.has(ing.id)) && ing.cost < minCost) {
      minCost = ing.cost;
    }
  }
  return Number.isFinite(minCost) ? minCost : 50;
}

export function getRecommendedWorkingCapital(saveData, extraMeatId = null) {
  const owned = new Set(saveData.unlockedIngredients || DEFAULT_UNLOCKED_INGREDIENTS);
  if (extraMeatId) owned.add(extraMeatId);
  let maxCost = 50;
  for (const ing of INGREDIENTS) {
    if ((ing.unlockCost === 0 || owned.has(ing.id)) && ing.cost > maxCost) {
      maxCost = ing.cost;
    }
  }
  // Recommend at least ¥250 or 1.5x the most expensive unlocked meat so orders stay comfortable!
  return Math.max(250, Math.ceil((maxCost * 1.5) / 10) * 10);
}

export function hasAffordableUpgrade(saveData) {
  const c = saveData.coins || 0;
  for (const ing of INGREDIENTS) {
    if (!saveData.unlockedIngredients.includes(ing.id) && c >= ing.unlockCost) return true;
  }
  for (const s of SEASONINGS) {
    if (!saveData.unlockedSeasonings.includes(s.id) && c >= s.unlockCost) return true;
  }
  for (const key of ['stove', 'grate', 'decor']) {
    const curLv = saveData.upgrades[key] || 1;
    const nextLv = EQUIPMENT_UPGRADES[key].levels.find((l) => l.level === curLv + 1);
    if (nextLv && c >= nextLv.cost) return true;
  }
  return false;
}
