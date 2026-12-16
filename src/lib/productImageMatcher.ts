export interface ProductMatch {
  label: string;
  imageUrl: string;
  suggestedCategory?: string;
}

interface CatalogEntry {
  label: string;
  keywords: string[];
  imageUrl: string;
  suggestedCategory?: string;
}

// 1. Strict blocklist (English, Romanized Hindi, Romanized Nepali & Indian regional slurs/NSFW/anatomical terms)
const BLOCKED_TERMS = new Set([
  'anus',
  'anal',
  'ass',
  'asshole',
  'penis',
  'vagina',
  'boob',
  'boobs',
  'breast',
  'nipple',
  'dick',
  'cock',
  'pussy',
  'sex',
  'sexy',
  'porn',
  'porno',
  'hentai',
  'nude',
  'naked',
  'condom',
  'viagra',
  'fuck',
  'fucking',
  'shit',
  'bitch',
  'bastard',
  'slut',
  'whore',
  'cum',
  'sperm',
  'butt',
  'buttocks',
  'genital',
  'testicle',
  'scrotum',
  'vulva',
  'clitoris',
  'erection',
  'orgasm',
  'masturbate',
  'dildo',
  'lund',
  'lauda',
  'lado',
  'chut',
  'puti',
  'gand',
  'gaand',
  'chak',
  'chaak',
  'randi',
  'bhalu',
  'muji',
  'machikne',
  'madarchod',
  'behenchod',
  'bhosdike',
  'chutiya',
  'harami',
  'kamina',
  'kutta',
  'kukur',
  'suar',
  'sungur',
  'gada',
  'gadha',
  'ullu',
  'puk',
  'gudda',
  'modda',
  'pooku',
  'lanja',
  'oothu',
  'thevdiya',
  'oombu',
  'kunna',
  'poori'
]);

// Non-household / non-consumable topics to ignore if typed accidentally
const NON_HOUSEHOLD_TERMS = new Set([
  'weapon',
  'gun',
  'bomb',
  'knife attack',
  'blood',
  'gore',
  'murder',
  'suicide',
  'drug',
  'cocaine',
  'heroin',
  'ganja',
  'weed',
  'marijuana',
  'cigarette',
  'cigar',
  'tobacco',
  'gutkha',
  'khaini',
  'pan masala',
  'liquor',
  'whisky',
  'vodka',
  'rum',
  'beer',
  'wine',
  'alcohol',
  'raksi',
  'tongba',
  'chhang',
  'daru',
  'sharab'
]);

// 2. Curated instant offline catalog for everyday room utilities, rent, staples, grains & produce
const OFFLINE_CATALOG: CatalogEntry[] = [
  {
    label: 'Maize / Corn / Makai / Bhutta',
    keywords: ['maize', 'corn', 'sweet corn', 'makai', 'makka', 'bhutta', 'mokka jonna', 'popcorn'],
    imageUrl: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Milk / Doodh / Dudh / Paalu',
    keywords: ['milk', 'doodh', 'dudh', 'paalu', 'palu', 'amul milk', 'packet milk'],
    imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Curd / Dahi / Paneer / Perugu',
    keywords: ['curd', 'dahi', 'yogurt', 'perugu', 'majjiga', 'lassi', 'chaas', 'paneer', 'butter', 'makkhan', 'ghee', 'ghiu', 'neyyi'],
    imageUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Rice / Chawal / Chamal / Biyyam',
    keywords: ['rice', 'chawal', 'chamal', 'bhat', 'basmati', 'sona masoori', 'biyyam', 'poha', 'chiura', 'aval', 'atukulu', 'murmura', 'bhuja'],
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Flour / Atta / Pitho / Millets',
    keywords: ['atta', 'aata', 'pitho', 'flour', 'wheat', 'wheat flour', 'maida', 'besan', 'suji', 'rava', 'ragi', 'kodo', 'bajra', 'jowar', 'phapar', 'buckwheat', 'oats', 'sattu'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Lentils / Dal / Daal / Pulses',
    keywords: ['dal', 'daal', 'lentils', 'toor dal', 'arhar', 'moong', 'mung', 'masoor', 'urad', 'chana', 'rajma', 'chole', 'kabuli chana', 'pappu', 'gedagudi', 'kwati', 'bhatmas', 'soyabean', 'soya chunks', 'nutrela'],
    imageUrl: 'https://images.unsplash.com/photo-1585996746349-858315726525?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Potato / Aloo / Aalu',
    keywords: ['potato', 'potatoes', 'aloo', 'aalu', 'batata', 'bangaladumpa', 'urulaikizhangu'],
    imageUrl: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Onion / Pyaj / Pyaz / Ullipaya',
    keywords: ['onion', 'onions', 'pyaj', 'pyaz', 'pyaaz', 'kanda', 'ullipaya', 'vengayam'],
    imageUrl: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Tomato / Tamatar / Golbheda',
    keywords: ['tomato', 'tomatoes', 'tamatar', 'golbheda', 'tamata', 'thakkali'],
    imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Vegetables / Sabzi / Tarkari',
    keywords: [
      'vegetable', 'vegetables', 'sabzi', 'sabji', 'tarkari', 'saag', 'spinach', 'palak',
      'cabbage', 'banda', 'patta gobhi', 'cauliflower', 'gobhi', 'phool gobhi', 'kauli',
      'brinjal', 'eggplant', 'baingan', 'bhanta', 'vankaya',
      'okra', 'ladyfinger', 'bhindi', 'ramtoriya', 'bendakaya',
      'carrot', 'gajar', 'radish', 'mula', 'mooli',
      'cucumber', 'kheera', 'kakro', 'dosakaya',
      'pumpkin', 'kaddu', 'farsi', 'gourd', 'lauki', 'lauka', 'sorakaya',
      'bitter gourd', 'karela', 'tite karela', 'kakarakaya',
      'ridge gourd', 'torai', 'ghiraula', 'beerakaya',
      'bottle gourd', 'chayote', 'iskus', 'squash',
      'beans', 'simi', 'green peas', 'matar', 'kerau',
      'capsicum', 'shimla mirch', 'bhede khursani',
      'mushroom', 'chyau', 'khumbi',
      'garlic', 'lasun', 'lahsun', 'ginger', 'aduwa', 'adrak',
      'chilli', 'green chilli', 'mirchi', 'khursani', 'coriander', 'dhaniya', 'mint', 'pudina',
      'drumstick', 'moringa', 'munagakaya', 'gundruk', 'sinka'
    ],
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Cooking Oil / Tel / Nune',
    keywords: ['oil', 'cooking oil', 'tel', 'nune', 'sunflower oil', 'mustard oil', 'tori ko tel', 'sarso tel', 'refined oil', 'groundnut oil', 'coconut oil', 'olive oil'],
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Spices / Masala / Salt / Sugar',
    keywords: ['masala', 'spice', 'spices', 'salt', 'nun', 'namak', 'uppu', 'sugar', 'chini', 'shakkar', 'jaggery', 'gud', 'chaku', 'turmeric', 'haldi', 'besar', 'jeera', 'cumin', 'dhaniya powder', 'garam masala', 'meat masala', 'chicken masala', 'pickle', 'achar', 'tamarind', 'imli', 'chintapandu'],
    imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Eggs / Anda / Phul / Guddu',
    keywords: ['egg', 'eggs', 'anda', 'ande', 'phul', 'guddu', 'muttai', 'boiled egg', 'omelette'],
    imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Chicken / Meat / Fish / Masu',
    keywords: ['chicken', 'meat', 'masu', 'kukhura', 'mutton', 'khasi', 'pork', 'buff', 'fish', 'machha', 'machli', 'chepa', 'prawns', 'shrimp'],
    imageUrl: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Bread / Roti / South Indian / Breakfast',
    keywords: ['bread', 'roti', 'chapati', 'paratha', 'puri', 'pav', 'bun', 'biscuit', 'biscuits', 'rusk', 'toast', 'cornflakes', 'muesli', 'idli', 'dosa', 'upma', 'vada', 'uttapam', 'pesarattu', 'sambar', 'chutney'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Noodles / Maggi / Momo / Snacks',
    keywords: ['maggi', 'noodle', 'noodles', 'wai wai', 'waiwai', 'chowmein', 'thukpa', 'pasta', 'macaroni', 'momo', 'dumpling', 'samosa', 'pakoda', 'snacks', 'chips', 'kurkure', 'lays', 'namkeen', 'mixture', 'sel roti', 'sekuwa', 'biryani', 'fried rice', 'thali', 'khana', 'lunch', 'dinner', 'breakfast'],
    imageUrl: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Tea / Chai / Chiya / Coffee / Drinks',
    keywords: ['tea', 'chai', 'chiya', 'tea powder', 'chiyapatti', 'green tea', 'coffee', 'nescafe', 'bru', 'horlicks', 'bournvita', 'boost', 'juice', 'mango juice', 'frooti', 'maaza', 'slice', 'cold drink', 'soft drink', 'coke', 'pepsi', 'sprite', 'limca', 'lemonade', 'nimbu pani', 'coconut water', 'nariyal pani'],
    imageUrl: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Drinking Water / Pani Can',
    keywords: ['water', 'pani', 'paani', 'neellu', 'thanni', 'water can', 'water jar', 'mineral water', 'bisleri', 'kinley', 'aquafina', 'drinking water'],
    imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Fruits / Falful / Phal / Pandlu',
    keywords: ['fruit', 'fruits', 'falful', 'phal', 'pandlu', 'banana', 'kera', 'kela', 'arati pandu', 'apple', 'syau', 'seb', 'orange', 'suntala', 'santra', 'mosambi', 'sweet lime', 'mango', 'aap', 'aam', 'mamidi', 'grapes', 'angoor', 'draksha', 'papaya', 'mewa', 'papita', 'guava', 'amba', 'amrud', 'jama', 'watermelon', 'tarbooj', 'kharbuja', 'pomegranate', 'anar', 'darim', 'pineapple', 'bhuikatahar', 'ananas', 'lemon', 'kagati', 'nimbu', 'nimmakaya', 'pear', 'naspati', 'lychee', 'litchi', 'kiwi', 'dates', 'khajoor'],
    imageUrl: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Dry Fruits / Nuts / Badam / Kaju',
    keywords: ['dry fruits', 'nuts', 'almond', 'badam', 'cashew', 'kaju', 'raisin', 'kismis', 'walnut', 'okhar', 'akhrot', 'peanut', 'badam', 'mungfali', 'palli', 'pistachio', 'pista'],
    imageUrl: 'https://images.unsplash.com/photo-1596591606975-97ee5cef3a1e?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Soap / Detergent / Toiletries',
    keywords: ['soap', 'sabun', 'detergent', 'surf', 'surf excel', 'tide', 'rin', 'wheel', 'aerial', 'vim', 'dishwash', 'pril', 'harpic', 'lizol', 'phenyl', 'cleaner', 'dettol', 'savlon', 'sanitizer', 'handwash', 'shampoo', 'conditioner', 'toothpaste', 'colgate', 'pepsodent', 'toothbrush', 'brush', 'razor', 'tissue', 'toilet paper', 'mosquito coil', 'good knight', 'all out'],
    imageUrl: 'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Broom / Bucket / Kitchen & Room Items',
    keywords: ['broom', 'jhadu', 'kucho', 'mop', 'pocha', 'bucket', 'balti', 'mug', 'dustbin', 'garbage bag', 'towel', 'bedsheet', 'pillow', 'blanket', 'sirak', 'mat', 'curtain', 'hanger', 'lock', 'key', 'plate', 'thali', 'glass', 'cup', 'spoon', 'chamcha', 'pan', 'tawa', 'kadai', 'cooker', 'pressure cooker', 'thermos', 'flask', 'bottle'],
    imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Other'
  },
  {
    label: 'Cooking Gas / LPG Cylinder',
    keywords: ['gas', 'cylinder', 'gas cylinder', 'lpg', 'indane', 'hp gas', 'bharat gas', 'stove', 'gas stove', 'lighter', 'matchbox', 'sलाई', 'machis', 'regulator', 'pipe'],
    imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Electricity / Bijuli / Bulb / Fan',
    keywords: ['electricity', 'electric', 'electric bill', 'current bill', 'bijuli', 'batti', 'bulb', 'led bulb', 'tube light', 'extension box', 'switch', 'charger', 'fan', 'table fan', 'heater', 'iron'],
    imageUrl: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'WiFi / Internet / Mobile Recharge',
    keywords: ['wifi', 'wi-fi', 'internet', 'broadband', 'router', 'fiber', 'jiofiber', 'airtel fiber', 'act fibernet', 'recharge', 'data pack', 'sim'],
    imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Room Rent / Bhada / Kiraya',
    keywords: ['rent', 'bhada', 'kiraya', 'room rent', 'flat rent', 'house rent', 'pg rent', 'hostel', 'advance', 'deposit', 'maintenance'],
    imageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Rent'
  }
];

// 3. Comprehensive Romanized Nepali, Hindi, Telugu & Indian regional -> English food/household translator
const LOCAL_TERM_MAP: Record<string, string> = {
  // Grains, pulses & staples
  makai: 'corn',
  makka: 'corn',
  bhutta: 'corn',
  'mokka jonna': 'corn',
  chamal: 'rice',
  chawal: 'rice',
  bhat: 'rice',
  biyyam: 'rice',
  chiura: 'flattened rice',
  poha: 'flattened rice',
  atukulu: 'flattened rice',
  murmura: 'puffed rice',
  bhuja: 'puffed rice',
  atta: 'wheat flour',
  aata: 'wheat flour',
  pitho: 'wheat flour',
  maida: 'refined flour',
  besan: 'gram flour',
  suji: 'semolina',
  rava: 'semolina',
  kodo: 'millet',
  ragi: 'finger millet',
  bajra: 'pearl millet',
  jowar: 'sorghum',
  phapar: 'buckwheat',
  dal: 'lentils',
  daal: 'lentils',
  pappu: 'lentils',
  gedagudi: 'beans',
  kwati: 'sprouted beans',
  bhatmas: 'soybean',
  chana: 'chickpeas',
  chole: 'chickpeas',
  rajma: 'kidney beans',
  moong: 'mung bean',
  masoor: 'red lentils',
  urad: 'black gram',
  toor: 'pigeon pea',
  sabudana: 'tapioca pearls',

  // Dairy & fats
  doodh: 'milk',
  dudh: 'milk',
  paalu: 'milk',
  dahi: 'yogurt',
  perugu: 'yogurt',
  majjiga: 'buttermilk',
  chaas: 'buttermilk',
  mohi: 'buttermilk',
  makkhan: 'butter',
  nauni: 'butter',
  ghee: 'ghee',
  ghiu: 'ghee',
  neyyi: 'ghee',
  paneer: 'cottage cheese',
  khoya: 'milk solids',
  tel: 'cooking oil',
  nune: 'cooking oil',

  // Vegetables
  tarkari: 'vegetables',
  sabzi: 'vegetables',
  sabji: 'vegetables',
  aalu: 'potato',
  aloo: 'potato',
  batata: 'potato',
  bangaladumpa: 'potato',
  pyaj: 'onion',
  pyaz: 'onion',
  pyaaz: 'onion',
  kanda: 'onion',
  ullipaya: 'onion',
  tamatar: 'tomato',
  golbheda: 'tomato',
  tamata: 'tomato',
  banda: 'cabbage',
  gobhi: 'cauliflower',
  kauli: 'cauliflower',
  baingan: 'eggplant',
  bhanta: 'eggplant',
  vankaya: 'eggplant',
  bhindi: 'okra',
  ramtoriya: 'okra',
  bendakaya: 'okra',
  gajar: 'carrot',
  mula: 'radish',
  mooli: 'radish',
  kheera: 'cucumber',
  kakro: 'cucumber',
  dosakaya: 'cucumber',
  kaddu: 'pumpkin',
  farsi: 'pumpkin',
  lauki: 'bottle gourd',
  lauka: 'bottle gourd',
  sorakaya: 'bottle gourd',
  karela: 'bitter gourd',
  kakarakaya: 'bitter gourd',
  torai: 'ridge gourd',
  ghiraula: 'ridge gourd',
  beerakaya: 'ridge gourd',
  iskus: 'chayote',
  simi: 'green beans',
  matar: 'green peas',
  kerau: 'green peas',
  palak: 'spinach',
  saag: 'leafy greens',
  chyau: 'mushroom',
  lasun: 'garlic',
  lahsun: 'garlic',
  aduwa: 'ginger',
  adrak: 'ginger',
  mirchi: 'chili pepper',
  khursani: 'chili pepper',
  dhaniya: 'coriander',
  pudina: 'mint',
  nimbu: 'lemon',
  kagati: 'lemon',
  nimmakaya: 'lemon',

  // Fruits
  falful: 'fruit',
  phal: 'fruit',
  pandlu: 'fruit',
  kera: 'banana',
  kela: 'banana',
  syau: 'apple',
  seb: 'apple',
  suntala: 'orange',
  santra: 'orange',
  mosambi: 'sweet lime',
  aap: 'mango',
  aam: 'mango',
  angoor: 'grapes',
  draksha: 'grapes',
  mewa: 'papaya',
  papita: 'papaya',
  amba: 'guava',
  amrud: 'guava',
  tarbooj: 'watermelon',
  anar: 'pomegranate',
  bhuikatahar: 'pineapple',
  ananas: 'pineapple',
  naspati: 'pear',
  khajoor: 'dates',
  nariyal: 'coconut',
  kaju: 'cashew',
  badam: 'almond',
  kismis: 'raisin',
  okhar: 'walnut',
  akhrot: 'walnut',

  // Protein, meals & beverages
  anda: 'egg',
  phul: 'egg',
  guddu: 'egg',
  masu: 'meat',
  kukhura: 'chicken',
  khasi: 'mutton',
  machha: 'fish',
  machli: 'fish',
  chiya: 'tea',
  chai: 'tea',
  pani: 'water',
  paani: 'water',
  neellu: 'water',
  nun: 'salt',
  namak: 'salt',
  uppu: 'salt',
  chini: 'sugar',
  shakkar: 'sugar',
  gud: 'jaggery',
  chaku: 'jaggery',
  haldi: 'turmeric',
  besar: 'turmeric',
  jeera: 'cumin',
  imli: 'tamarind',
  achar: 'pickle',
  momo: 'dumpling',
  khana: 'meal',

  // Household & utilities
  sabun: 'soap',
  surf: 'detergent',
  jhadu: 'broom',
  kucho: 'broom',
  pocha: 'mop',
  balti: 'bucket',
  bijuli: 'electricity',
  batti: 'light bulb',
  bhada: 'rent',
  kiraya: 'rent'
};

const searchCache = new Map<string, ProductMatch[]>();

function containsBlockedContent(raw: string): boolean {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  for (const t of tokens) {
    if (BLOCKED_TERMS.has(t) || NON_HOUSEHOLD_TERMS.has(t)) return true;
  }
  const compact = tokens.join('');
  for (const bad of BLOCKED_TERMS) {
    if (bad.length >= 4 && compact.includes(bad)) return true;
  }
  for (const nonHouse of NON_HOUSEHOLD_TERMS) {
    if (nonHouse.length >= 4 && compact.includes(nonHouse.replace(/\s+/g, ''))) return true;
  }
  return false;
}

function inferCategoryFromQuery(normalized: string): string {
  if (/(gas|cylinder|lpg|wifi|wi-fi|internet|broadband|router|electric|bijuli|current bill|recharge|water bill|bulb|tube light|fan|heater|iron)/.test(normalized)) {
    return 'Utilities';
  }
  if (/(rent|bhada|kiraya|hostel|pg|maintenance|deposit|advance)/.test(normalized)) {
    return 'Rent';
  }
  if (/(broom|jhadu|kucho|mop|pocha|bucket|balti|dustbin|towel|bedsheet|pillow|blanket|sirak|lock|plate|pan|tawa|kadai|cooker)/.test(normalized)) {
    return 'Other';
  }
  if (/(momo|chowmein|thukpa|biryani|lunch|dinner|breakfast|khana|tea|chai|chiya|coffee|biscuit|maggi|noodle|wai wai|pasta|samosa|chips|snacks|chicken|meat|masu|fish|machha|egg|anda|phul|bread|roti|idli|dosa|upma|vada|juice|drink)/.test(normalized)) {
    return 'Food';
  }
  return 'Groceries';
}

function normalizeSearchQuery(raw: string): string {
  const cleaned = raw.toLowerCase().trim().replace(/\s+/g, ' ');
  if (LOCAL_TERM_MAP[cleaned]) return LOCAL_TERM_MAP[cleaned];
  return cleaned
    .split(' ')
    .map((w) => LOCAL_TERM_MAP[w] || w)
    .join(' ');
}

export function findMatchingProducts(query: string): ProductMatch[] {
  const normalized = query.toLowerCase().trim().replace(/\s+/g, ' ');
  if (normalized.length < 2 || containsBlockedContent(normalized)) return [];

  const tokens = normalized.split(/[\s,/-]+/).filter((t) => t.length >= 2);
  return OFFLINE_CATALOG.filter((entry) =>
    entry.keywords.some(
      (kw) =>
        normalized === kw ||
        tokens.includes(kw) ||
        (normalized.length >= 3 && kw.startsWith(normalized))
    )
  )
    .slice(0, 4)
    .map(({ label, imageUrl, suggestedCategory }) => ({
      label,
      imageUrl,
      suggestedCategory
    }));
}

export async function searchLiveProductImages(
  rawQuery: string,
  signal?: AbortSignal
): Promise<ProductMatch[]> {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2 || containsBlockedContent(trimmed)) return [];

  const offlineMatches = findMatchingProducts(trimmed);
  const expandedQuery = normalizeSearchQuery(trimmed);
  if (containsBlockedContent(expandedQuery)) return [];

  const cacheKey = expandedQuery.toLowerCase();
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey)!;
  }

  const suggestedCategory = inferCategoryFromQuery(trimmed.toLowerCase());
  const results: ProductMatch[] = [...offlineMatches];
  const seenUrls = new Set<string>(offlineMatches.map((m) => m.imageUrl));

  const pushUnique = (label: string, imageUrl?: string) => {
    if (!imageUrl || seenUrls.has(imageUrl) || containsBlockedContent(label)) return;
    seenUrls.add(imageUrl);
    results.push({
      label: label.slice(0, 38),
      imageUrl,
      suggestedCategory
    });
  };

  // Skip food API calls for non-food utilities/rent/hardware items already matched offline
  const isNonFoodUtility =
    suggestedCategory === 'Rent' ||
    suggestedCategory === 'Utilities' ||
    suggestedCategory === 'Other';

  if (isNonFoodUtility && offlineMatches.length > 0) {
    searchCache.set(cacheKey, offlineMatches);
    return offlineMatches;
  }

  try {
    // 1. Open Food Facts: global human food, fruit, grain, dairy, spice & drink database (no NSFW/random wiki uploads)
    const offUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      expandedQuery
    )}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,image_front_small_url,image_front_url`;

    // 2. TheMealDB: clean culinary & ingredient database for dishes, fruits, meats & cooked food
    const mealUrl = `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(
      expandedQuery
    )}`;

    const [offRes, mealRes] = await Promise.allSettled([
      fetch(offUrl, { signal }).then((r) => (r.ok ? r.json() : null)),
      fetch(mealUrl, { signal }).then((r) => (r.ok ? r.json() : null))
    ]);

    if (offRes.status === 'fulfilled' && Array.isArray(offRes.value?.products)) {
      for (const prod of offRes.value.products) {
        const name = (prod.product_name || '').trim();
        const thumb = prod.image_front_small_url || prod.image_front_url;
        if (name && thumb && !thumb.includes('invalid')) {
          pushUnique(name, thumb);
        }
        if (results.length >= 3) break;
      }
    }

    if (results.length < 4 && mealRes.status === 'fulfilled' && Array.isArray(mealRes.value?.meals)) {
      for (const meal of mealRes.value.meals) {
        const name = (meal.strMeal || '').trim();
        const thumb = meal.strMealThumb ? `${meal.strMealThumb}/preview` : undefined;
        if (name && thumb) {
          pushUnique(name, thumb);
        }
        if (results.length >= 4) break;
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return offlineMatches;
  }

  if (results.length > 0) {
    searchCache.set(cacheKey, results);
  }
  return results;
}
