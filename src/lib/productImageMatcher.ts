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

// Strict blocklist (English, Romanized Hindi & Romanized Nepali) to prevent inappropriate/NSFW matches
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
  'nude',
  'naked',
  'condom',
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
  'genital',
  'testicle',
  'scrotum',
  'vulva',
  'clitoris',
  'erection',
  'orgasm',
  'masturbate',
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
  'kutta',
  'kukur'
]);

const OFFLINE_CATALOG: CatalogEntry[] = [
  {
    label: 'Milk / Doodh / Dudh',
    keywords: ['milk', 'doodh', 'dudh', 'amul milk', 'packet milk'],
    imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Curd / Dahi / Paneer',
    keywords: ['curd', 'dahi', 'yogurt', 'paneer', 'butter', 'makkhan', 'ghee', 'ghiu'],
    imageUrl: 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Rice / Chawal / Chamal',
    keywords: ['rice', 'chawal', 'chamal', 'bhat', 'basmati', 'sona masoori', 'biyyam'],
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Wheat Flour / Atta / Pitho',
    keywords: ['atta', 'aata', 'pitho', 'flour', 'wheat flour', 'maida', 'besan', 'suji', 'rava'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Lentils / Dal / Daal',
    keywords: ['dal', 'daal', 'lentils', 'toor dal', 'moong dal', 'masoor dal', 'chana', 'rajma', 'pappu'],
    imageUrl: 'https://images.unsplash.com/photo-1585996746349-858315726525?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Potato / Aloo / Aalu',
    keywords: ['potato', 'potatoes', 'aloo', 'aalu', 'batata', 'bangaladumpa'],
    imageUrl: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Onion / Pyaj / Pyaz',
    keywords: ['onion', 'onions', 'pyaj', 'pyaz', 'pyaaz', 'kanda', 'ullipaya'],
    imageUrl: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Tomato / Tamatar / Golbheda',
    keywords: ['tomato', 'tomatoes', 'tamatar', 'golbheda', 'tamata'],
    imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Vegetables / Sabzi / Tarkari',
    keywords: ['vegetable', 'vegetables', 'sabzi', 'sabji', 'tarkari', 'greens', 'saag', 'garlic', 'lasun', 'ginger', 'aduwa', 'adrak', 'chilli', 'mirchi', 'khursani'],
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Cooking Oil / Tel',
    keywords: ['oil', 'cooking oil', 'tel', 'sunflower oil', 'mustard oil', 'tori ko tel', 'refined oil'],
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Spices / Masala / Salt / Sugar',
    keywords: ['masala', 'spice', 'spices', 'salt', 'nun', 'namak', 'sugar', 'chini', 'turmeric', 'haldi', 'besar', 'jeera', 'cumin'],
    imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Eggs / Anda / Phul',
    keywords: ['egg', 'eggs', 'anda', 'ande', 'phul', 'guddu'],
    imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Chicken / Meat / Masu',
    keywords: ['chicken', 'meat', 'masu', 'kukhura', 'mutton', 'fish', 'machha', 'machli'],
    imageUrl: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Bread / Roti / Breakfast',
    keywords: ['bread', 'roti', 'chapati', 'pav', 'bun', 'biscuit', 'biscuits', 'rusk', 'toast', 'oats', 'cornflakes'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Noodles / Maggi / Snacks',
    keywords: ['maggi', 'noodle', 'noodles', 'wai wai', 'waiwai', 'chowmein', 'pasta', 'momo', 'samosa', 'snacks', 'chips'],
    imageUrl: 'https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Tea / Chai / Chiya / Coffee',
    keywords: ['tea', 'chai', 'chiya', 'tea powder', 'chiyapatti', 'coffee', 'nescafe', 'bru'],
    imageUrl: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Drinking Water / Pani Can',
    keywords: ['water', 'pani', 'paani', 'water can', 'water jar', 'mineral water', 'bisleri', 'drinking water'],
    imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Fruits / Falful / Phal',
    keywords: ['fruit', 'fruits', 'falful', 'phal', 'banana', 'kera', 'kela', 'apple', 'syau', 'seb', 'orange', 'suntala', 'mango', 'aap', 'aam'],
    imageUrl: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Soap / Detergent / Cleaning',
    keywords: ['soap', 'sabun', 'detergent', 'surf', 'surf excel', 'tide', 'vim', 'dishwash', 'harpic', 'phenyl', 'cleaner', 'shampoo', 'toothpaste', 'colgate', 'brush'],
    imageUrl: 'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Broom / Bucket / Room Supplies',
    keywords: ['broom', 'jhadu', 'kucho', 'mop', 'pocha', 'bucket', 'balti', 'mug', 'dustbin', 'garbage bag', 'towel', 'bedsheet', 'pillow', 'mat'],
    imageUrl: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Other'
  },
  {
    label: 'Cooking Gas / LPG Cylinder',
    keywords: ['gas', 'cylinder', 'gas cylinder', 'lpg', 'indane', 'hp gas', 'bharat gas', 'stove', 'regulator'],
    imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Electricity / Bijuli / Bulb',
    keywords: ['electricity', 'electric', 'electric bill', 'current bill', 'bijuli', 'batti', 'bulb', 'led bulb', 'tube light', 'extension box', 'fan'],
    imageUrl: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'WiFi / Internet / Recharge',
    keywords: ['wifi', 'wi-fi', 'internet', 'broadband', 'router', 'fiber', 'jiofiber', 'airtel fiber', 'recharge', 'data pack'],
    imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Room Rent / Bhada / Kiraya',
    keywords: ['rent', 'bhada', 'kiraya', 'room rent', 'flat rent', 'house rent', 'advance', 'maintenance'],
    imageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=300&q=80',
    suggestedCategory: 'Rent'
  }
];

const LOCAL_TERM_MAP: Record<string, string> = {
  doodh: 'milk',
  dudh: 'milk',
  dahi: 'curd',
  chamal: 'rice',
  chawal: 'rice',
  bhat: 'rice',
  atta: 'wheat flour',
  aata: 'wheat flour',
  pitho: 'wheat flour',
  dal: 'lentils',
  daal: 'lentils',
  tarkari: 'vegetables',
  sabzi: 'vegetables',
  sabji: 'vegetables',
  aalu: 'potato',
  aloo: 'potato',
  pyaj: 'onion',
  pyaz: 'onion',
  pyaaz: 'onion',
  tamatar: 'tomato',
  golbheda: 'tomato',
  tel: 'cooking oil',
  ghiu: 'ghee',
  nun: 'salt',
  namak: 'salt',
  chini: 'sugar',
  anda: 'eggs',
  phul: 'eggs',
  masu: 'chicken',
  kukhura: 'chicken',
  chiya: 'tea',
  chai: 'tea',
  pani: 'water',
  paani: 'water',
  sabun: 'soap',
  surf: 'detergent',
  jhadu: 'broom',
  kucho: 'broom',
  balti: 'bucket',
  bijuli: 'electricity',
  batti: 'bulb',
  bhada: 'rent',
  kiraya: 'rent'
};

// Only allow live Open Food Facts search for recognized household/grocery food terms
const ALLOWED_LIVE_SEARCH_TERMS = new Set([
  'milk',
  'curd',
  'paneer',
  'butter',
  'ghee',
  'cheese',
  'rice',
  'basmati',
  'wheat flour',
  'flour',
  'atta',
  'oats',
  'bread',
  'biscuit',
  'biscuits',
  'noodles',
  'maggi',
  'pasta',
  'oil',
  'cooking oil',
  'sunflower oil',
  'mustard oil',
  'lentils',
  'dal',
  'salt',
  'sugar',
  'tea',
  'coffee',
  'water',
  'juice',
  'sauce',
  'ketchup',
  'jam',
  'honey',
  'cornflakes',
  'soap',
  'detergent',
  'shampoo',
  'toothpaste'
]);

const searchCache = new Map<string, ProductMatch[]>();

function containsBlockedContent(raw: string): boolean {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.some((t) => BLOCKED_TERMS.has(t))) return true;
  const compact = tokens.join('');
  for (const bad of BLOCKED_TERMS) {
    if (bad.length >= 4 && compact.includes(bad)) return true;
  }
  return false;
}

function inferCategoryFromQuery(normalized: string): string | undefined {
  if (/(gas|cylinder|lpg|wifi|internet|electric|bijuli|recharge|water bill|bulb)/.test(normalized)) {
    return 'Utilities';
  }
  if (/(rent|bhada|kiraya|hostel|maintenance)/.test(normalized)) {
    return 'Rent';
  }
  if (/(momo|chowmein|biryani|lunch|dinner|breakfast|khana|tea|chai|chiya|coffee|biscuit|maggi|noodle|chicken|meat|masu|egg|anda|bread|roti)/.test(normalized)) {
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
  const cacheKey = expandedQuery.toLowerCase();

  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey)!;
  }

  // Check if the query is an approved household/grocery term before querying Open Food Facts
  const queryTokens = expandedQuery.toLowerCase().split(/\s+/);
  const isApprovedHouseholdQuery =
    ALLOWED_LIVE_SEARCH_TERMS.has(expandedQuery.toLowerCase()) ||
    queryTokens.some((t) => ALLOWED_LIVE_SEARCH_TERMS.has(t));

  // If it's not a packaged grocery item (e.g., rent, cylinder, broom, vegetables, or unknown words),
  // rely strictly on our curated household catalog and never query external APIs.
  if (!isApprovedHouseholdQuery) {
    if (offlineMatches.length > 0) {
      searchCache.set(cacheKey, offlineMatches);
    }
    return offlineMatches;
  }

  const suggestedCategory = inferCategoryFromQuery(trimmed.toLowerCase());
  const results: ProductMatch[] = [...offlineMatches];
  const seenUrls = new Set<string>(offlineMatches.map((m) => m.imageUrl));

  try {
    const offUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      expandedQuery
    )}&search_simple=1&action=process&json=1&page_size=5&fields=product_name,image_front_small_url,image_front_url`;

    const res = await fetch(offUrl, { signal });
    const data = res.ok ? await res.json() : null;

    if (Array.isArray(data?.products)) {
      for (const prod of data.products) {
        const name = (prod.product_name || '').trim();
        const thumb = prod.image_front_small_url || prod.image_front_url;
        if (
          name &&
          thumb &&
          !thumb.includes('invalid') &&
          !containsBlockedContent(name) &&
          !seenUrls.has(thumb)
        ) {
          seenUrls.add(thumb);
          results.push({
            label: name.slice(0, 36),
            imageUrl: thumb,
            suggestedCategory
          });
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
