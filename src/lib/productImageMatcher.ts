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

// Offline fallback catalog when device has no internet connection
const OFFLINE_CATALOG: CatalogEntry[] = [
  {
    label: 'Milk / Doodh',
    keywords: ['milk', 'doodh', 'dudh', 'curd', 'dahi', 'paneer'],
    imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Rice / Chawal / Chamal',
    keywords: ['rice', 'chawal', 'chamal', 'bhat', 'basmati'],
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Vegetables / Sabzi / Tarkari',
    keywords: ['vegetable', 'vegetables', 'sabzi', 'sabji', 'tarkari'],
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Eggs / Anda / Phul',
    keywords: ['egg', 'eggs', 'anda', 'ande', 'phul'],
    imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Cooking Gas / LPG Cylinder',
    keywords: ['gas', 'cylinder', 'lpg', 'indane', 'hp gas', 'bharat gas'],
    imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5d/LPG_cylinders.jpg/320px-LPG_cylinders.jpg',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Room Rent / Bhada / Kiraya',
    keywords: ['rent', 'bhada', 'kiraya', 'room rent', 'flat rent'],
    imageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Rent'
  }
];

// Translates common Hindi/Nepali household words so live product search finds exact items
const LOCAL_TERM_MAP: Record<string, string> = {
  doodh: 'milk',
  dudh: 'milk',
  dahi: 'curd yogurt',
  chamal: 'rice bag',
  chawal: 'rice bag',
  atta: 'wheat flour',
  pitho: 'wheat flour',
  dal: 'lentils dal',
  daal: 'lentils dal',
  tarkari: 'fresh vegetables',
  sabzi: 'fresh vegetables',
  sabji: 'fresh vegetables',
  aalu: 'potatoes',
  aloo: 'potatoes',
  pyaj: 'red onion',
  pyaz: 'red onion',
  tamatar: 'tomatoes',
  golbheda: 'tomatoes',
  tel: 'cooking oil bottle',
  ghee: 'ghee jar',
  nun: 'salt packet',
  namak: 'salt packet',
  chini: 'sugar packet',
  anda: 'eggs tray',
  phul: 'eggs tray',
  masu: 'raw chicken meat',
  kukhura: 'raw chicken meat',
  chiya: 'tea leaves',
  chai: 'tea leaves',
  pani: 'water jar bottle',
  gas: 'lpg gas cylinder',
  cylinder: 'lpg gas cylinder',
  'gas cylinder': 'lpg gas cylinder',
  lpg: 'lpg gas cylinder',
  bijuli: 'electricity meter bill',
  batti: 'led light bulb',
  sabun: 'bathing soap bar',
  surf: 'detergent powder',
  jhadu: 'floor broom',
  kucho: 'floor broom',
  bhada: 'apartment room',
  kiraya: 'apartment room'
};

const searchCache = new Map<string, ProductMatch[]>();

function inferCategoryFromQuery(normalized: string): string | undefined {
  if (/(gas|cylinder|lpg|wifi|internet|electric|bijuli|recharge|water bill)/.test(normalized)) {
    return 'Utilities';
  }
  if (/(rent|bhada|kiraya|hostel|maintenance)/.test(normalized)) {
    return 'Rent';
  }
  if (/(momo|chowmein|biryani|lunch|dinner|breakfast|khana|tea|chai|chiya|coffee|biscuit|maggi|noodle|chicken|meat|masu|egg|anda)/.test(normalized)) {
    return 'Food';
  }
  return 'Groceries';
}

function normalizeSearchQuery(raw: string): string {
  const cleaned = raw.toLowerCase().trim().replace(/\s+/g, ' ');
  if (LOCAL_TERM_MAP[cleaned]) return LOCAL_TERM_MAP[cleaned];
  const words = cleaned.split(' ').map((w) => LOCAL_TERM_MAP[w] || w);
  return words.join(' ');
}

export function findMatchingProducts(query: string): ProductMatch[] {
  const normalized = query.toLowerCase().trim().replace(/\s+/g, ' ');
  if (normalized.length < 2) return [];

  const tokens = normalized.split(/[\s,/-]+/).filter((t) => t.length >= 2);
  return OFFLINE_CATALOG.filter((entry) =>
    entry.keywords.some((kw) => normalized === kw || tokens.includes(kw))
  ).map(({ label, imageUrl, suggestedCategory }) => ({
    label,
    imageUrl,
    suggestedCategory
  }));
}

// Live Flipkart/Amazon-style product image search across Wikimedia Commons + Open Food Facts
export async function searchLiveProductImages(
  rawQuery: string,
  signal?: AbortSignal
): Promise<ProductMatch[]> {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2) return [];

  const expandedQuery = normalizeSearchQuery(trimmed);
  const cacheKey = expandedQuery.toLowerCase();
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey)!;
  }

  const suggestedCategory = inferCategoryFromQuery(trimmed.toLowerCase());
  const results: ProductMatch[] = [];
  const seenUrls = new Set<string>();

  const pushUnique = (label: string, imageUrl?: string) => {
    if (!imageUrl || seenUrls.has(imageUrl)) return;
    seenUrls.add(imageUrl);
    results.push({ label, imageUrl, suggestedCategory });
  };

  try {
    // 1. Query Wikimedia Commons for real object/product photos (e.g., LPG gas cylinder, bucket, fan, vegetables)
    const wikiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      expandedQuery
    )}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&iiurlwidth=320&format=json&origin=*`;

    // 2. Query Open Food Facts for packaged groceries & food items (e.g., Maggi, Amul Milk, Tata Salt, Oil)
    const offUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      expandedQuery
    )}&search_simple=1&action=process&json=1&page_size=5&fields=product_name,image_front_small_url`;

    const [wikiRes, offRes] = await Promise.allSettled([
      fetch(wikiUrl, { signal }).then((r) => (r.ok ? r.json() : null)),
      fetch(offUrl, { signal }).then((r) => (r.ok ? r.json() : null))
    ]);

    // Extract packaged grocery matches first when available
    if (offRes.status === 'fulfilled' && Array.isArray(offRes.value?.products)) {
      for (const prod of offRes.value.products) {
        const name = (prod.product_name || '').trim();
        const thumb = prod.image_front_small_url;
        if (name && thumb && !thumb.includes('invalid')) {
          pushUnique(name.slice(0, 36), thumb);
        }
        if (results.length >= 2) break;
      }
    }

    // Extract real object/product photos from Wikimedia Commons
    if (wikiRes.status === 'fulfilled' && wikiRes.value?.query?.pages) {
      const pages = Object.values(wikiRes.value.query.pages) as any[];
      for (const page of pages) {
        const info = page?.imageinfo?.[0];
        const thumbUrl: string | undefined = info?.thumburl || info?.url;
        if (!thumbUrl) continue;
        // Skip vector icons, PDFs, or audio/video files
        if (/\.(svg|pdf|ogg|ogv|webm|mp3|wav|tif|tiff)$/i.test(thumbUrl)) continue;
        const cleanTitle = (page.title || trimmed)
          .replace(/^File:/i, '')
          .replace(/\.[a-z0-9]+$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 36);
        pushUnique(cleanTitle || trimmed, thumbUrl);
        if (results.length >= 4) break;
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') return [];
  }

  // Fallback to offline catalog if offline or API returned nothing
  if (results.length === 0) {
    const offline = findMatchingProducts(trimmed);
    if (offline.length > 0) {
      searchCache.set(cacheKey, offline);
      return offline;
    }
  }

  if (results.length > 0) {
    searchCache.set(cacheKey, results);
  }
  return results;
}
