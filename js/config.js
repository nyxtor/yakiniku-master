// 日式炭火燒肉達人 — 遊戲設定與資料配置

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

export const INGREDIENTS = [
  {
    id: 'wagyu',
    name: '和牛雪花',
    jp: '和牛カルビ',
    unlockDay: 1,
    cookRate: 7.8,      // % per second at center heat (1.0) — relaxed casual pacing
    fatLevel: 0.95,
    price: 520,
    idealDoneness: ['medium_rare', 'medium'],
    classicSauces: [['tare'], ['salt'], ['tare', 'shichimi'], ['garlic'], ['tare', 'garlic'], []],
    sprite: 'assets/sprites/wagyu_raw.png',
    width: 112,
    height: 76,
    cookProfile: 'wagyu',
    desc: '油花細緻，建議五分～七分熟',
  },
  {
    id: 'gyutan',
    name: '厚切牛舌',
    jp: '厚切り牛タン',
    unlockDay: 1,
    cookRate: 8.4,
    fatLevel: 0.65,
    price: 450,
    idealDoneness: ['medium', 'well'],
    classicSauces: [['lemon', 'salt'], ['lemon'], ['salt'], ['garlic', 'salt'], ['tare']],
    sprite: 'assets/sprites/gyutan_raw.png',
    width: 96,
    height: 86,
    cookProfile: 'gyutan',
    desc: '爽脆彈牙，絕配檸檬汁與海鹽',
  },
  {
    id: 'porkbelly',
    name: '豬五花',
    jp: '豚バラ',
    unlockDay: 1,
    cookRate: 7.4,
    fatLevel: 1.0,
    price: 340,
    idealDoneness: ['well'],
    classicSauces: [['tare'], ['salt'], ['tare', 'shichimi'], ['teriyaki'], ['garlic', 'salt']],
    sprite: 'assets/sprites/porkbelly_raw.png',
    width: 116,
    height: 66,
    cookProfile: 'pork',
    desc: '油脂豐厚滋滋作響，建議全熟',
  },
  {
    id: 'sausage',
    name: '脆皮香腸',
    jp: 'あらびき腸',
    unlockDay: 2,
    cookRate: 7.8,
    fatLevel: 0.75,
    price: 280,
    idealDoneness: ['well'],
    classicSauces: [['tare'], ['teriyaki'], ['shichimi'], ['garlic'], []],
    sprite: 'assets/sprites/sausage_raw.png',
    width: 108,
    height: 54,
    cookProfile: 'sausage',
    desc: '外脆內多汁，烤到微焦最香',
  },
  {
    id: 'chicken',
    name: '嫩雞腿肉',
    jp: '若鶏もも',
    unlockDay: 2,
    cookRate: 6.8,
    fatLevel: 0.72,
    price: 320,
    idealDoneness: ['well'],
    classicSauces: [['teriyaki'], ['teriyaki', 'shichimi'], ['salt'], ['garlic'], ['tare']],
    sprite: 'assets/sprites/chicken_raw.png',
    width: 94,
    height: 86,
    cookProfile: 'chicken',
    desc: '刷上蜂蜜照燒醬最對味，須全熟',
  },
  {
    id: 'shiitake',
    name: '鮮香菇',
    jp: '生椎茸',
    unlockDay: 3,
    cookRate: 8.2,
    fatLevel: 0.35,
    price: 240,
    idealDoneness: ['medium', 'well'],
    classicSauces: [['salt'], ['tare'], ['garlic'], ['teriyaki'], ['salt', 'lemon']],
    sprite: 'assets/sprites/shiitake_raw.png',
    width: 84,
    height: 84,
    cookProfile: 'shiitake',
    desc: '烤出鮮甜菇汁，配海鹽或燒肉醬',
  },
  {
    id: 'prawn',
    name: '特大明蝦',
    jp: '大海老',
    unlockDay: 4,
    cookRate: 7.8,
    fatLevel: 0.48,
    price: 490,
    idealDoneness: ['well'],
    classicSauces: [['salt', 'lemon'], ['garlic'], ['lemon'], ['salt'], ['tare']],
    sprite: 'assets/sprites/prawn_raw.png',
    width: 104,
    height: 90,
    cookProfile: 'prawn',
    desc: '烤至橘紅飽滿，蒜蓉與海鹽絕配',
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
    unlockDay: 1,
    color: '#6b2810',
    glazeColor: 'rgba(105, 35, 10, 0.56)',
    shineColor: 'rgba(255, 185, 120, 0.48)',
    accent: '#b84a20',
    iconType: 'tare',
  },
  {
    id: 'salt',
    name: '海鹽椒鹽',
    jp: '岩塩胡椒',
    short: '海鹽',
    type: 'shaker',
    unlockDay: 1,
    color: '#e8e4dc',
    accent: '#d6cfc2',
    iconType: 'salt',
  },
  {
    id: 'lemon',
    name: '檸檬汁',
    jp: '生レモン',
    short: '檸檬汁',
    type: 'squeeze',
    unlockDay: 1,
    color: '#f5d442',
    glazeColor: 'rgba(255, 240, 145, 0.24)',
    shineColor: 'rgba(255, 252, 210, 0.62)',
    accent: '#e8c125',
    iconType: 'lemon',
  },
  {
    id: 'teriyaki',
    name: '蜂蜜照燒',
    jp: '甘口照焼',
    short: '照燒醬',
    type: 'brush',
    unlockDay: 2,
    color: '#a34a10',
    glazeColor: 'rgba(158, 72, 12, 0.50)',
    shineColor: 'rgba(255, 214, 130, 0.58)',
    accent: '#d97822',
    iconType: 'teriyaki',
  },
  {
    id: 'garlic',
    name: '蒜蓉醬',
    jp: '特製にんにく',
    short: '蒜蓉醬',
    type: 'brush',
    unlockDay: 3,
    color: '#e0c078',
    glazeColor: 'rgba(222, 188, 110, 0.44)',
    shineColor: 'rgba(255, 244, 200, 0.45)',
    accent: '#c9a350',
    iconType: 'garlic',
  },
  {
    id: 'shichimi',
    name: '七味辣粉',
    jp: '七味唐辛子',
    short: '七味粉',
    type: 'shaker',
    unlockDay: 3,
    color: '#d9381e',
    accent: '#e04226',
    iconType: 'shichimi',
  },
];

export const SEASONINGS_BY_ID = Object.fromEntries(SEASONINGS.map((s) => [s.id, s]));

export const STAGES = [
  {
    day: 1,
    title: '暖簾初開',
    subtitle: '開張試營運・經典三品',
    ordersCount: 4,
    maxItemsPerOrder: 1,
    twoItemChance: 0.25,
    twoSeasoningChance: 0.2,
    plainChance: 0.15,
    starThresholds: [60, 78, 90],
    unlockNote: '和牛雪花、厚切牛舌、豬五花＋基礎三味',
  },
  {
    day: 2,
    title: '炭火飄香',
    subtitle: '下班小酌・解鎖照燒與雞腿香腸',
    ordersCount: 5,
    maxItemsPerOrder: 2,
    twoItemChance: 0.45,
    twoSeasoningChance: 0.35,
    plainChance: 0.1,
    starThresholds: [62, 80, 91],
    unlockNote: '新登場：脆皮香腸、嫩雞腿肉、蜂蜜照燒醬',
  },
  {
    day: 3,
    title: '熟客盈門',
    subtitle: '風味升級・解鎖蒜蓉七味與鮮香菇',
    ordersCount: 6,
    maxItemsPerOrder: 2,
    twoItemChance: 0.6,
    twoSeasoningChance: 0.48,
    plainChance: 0.08,
    starThresholds: [64, 82, 92],
    unlockNote: '新登場：鮮香菇、蒜蓉醬、七味辣粉',
  },
  {
    day: 4,
    title: '海陸饗宴',
    subtitle: '週末滿席・特大明蝦登場',
    ordersCount: 7,
    maxItemsPerOrder: 2,
    twoItemChance: 0.72,
    twoSeasoningChance: 0.55,
    plainChance: 0.08,
    starThresholds: [66, 83, 92],
    unlockNote: '新登場：特大明蝦！全食材到齊',
  },
  {
    day: 5,
    title: '燒肉職人',
    subtitle: '深夜食堂・究極炭火饗宴',
    ordersCount: 8,
    maxItemsPerOrder: 3,
    twoItemChance: 0.85,
    threeItemChance: 0.35,
    twoSeasoningChance: 0.65,
    plainChance: 0.06,
    starThresholds: [68, 84, 93],
    unlockNote: '職人級多品拼盤與細膩熟度考驗',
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
    bad: ['哎呀，好像有點不太對味…', '稍微烤過頭或少刷醬了呢'],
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
    bad: ['嗚…跟我想的味道有點落差', '好像烤得不太剛好耶…'],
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
    bad: ['可惜了這塊好肉啊…', '火候或調料差了點意思。'],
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
    bad: ['哎呀這塊有點焦啦，小心火喔～', '味道跟點的不太一樣呢'],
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
    bad: ['兄弟這塊火候失手啦哈哈', '醬好像塗錯了喔？'],
  },
];

export const STORAGE_KEY = 'yakiniku_master_save_v1';

export function loadSaveData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const parsed = JSON.parse(raw);
    return {
      unlockedDay: Math.max(1, parsed.unlockedDay || 1),
      stageStars: parsed.stageStars || {},
      totalCoins: parsed.totalCoins || 0,
      endlessServed: parsed.endlessServed || 0,
      endlessBestStreak: parsed.endlessBestStreak || 0,
      endlessBestEarnings: parsed.endlessBestEarnings || 0,
      showDonenessHint: parsed.showDonenessHint !== undefined ? parsed.showDonenessHint : true,
      sfxEnabled: parsed.sfxEnabled !== undefined ? parsed.sfxEnabled : true,
      bgmEnabled: parsed.bgmEnabled !== undefined ? parsed.bgmEnabled : true,
    };
  } catch {
    return {
      unlockedDay: 1,
      stageStars: {},
      totalCoins: 0,
      endlessServed: 0,
      endlessBestStreak: 0,
      endlessBestEarnings: 0,
      showDonenessHint: true,
      sfxEnabled: true,
      bgmEnabled: true,
    };
  }
}

export function saveGameData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
