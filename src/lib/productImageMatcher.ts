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

// Reliable, fast-loading product photos mapped across English, Romanized Hindi, and Romanized Nepali
const PRODUCT_CATALOG: CatalogEntry[] = [
  {
    label: 'Milk / Doodh',
    keywords: ['milk', 'doodh', 'dudh', 'dairy', 'curd', 'dahi', 'paneer'],
    imageUrl: 'https://images.unsplash.com/photo-1563636619-e9143da7973b?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Rice / Chawal / Chamal',
    keywords: ['rice', 'chawal', 'chamal', 'bhat', 'basmati', 'pulao', 'biryani'],
    imageUrl: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Wheat Flour / Atta / Maida',
    keywords: ['atta', 'flour', 'roti', 'chapati', 'maida', 'pitho', 'suji'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Lentils / Dal',
    keywords: ['dal', 'daal', 'lentil', 'lentils', 'pulses', 'chana', 'rajma', 'moong', 'toor', 'masoor'],
    imageUrl: 'https://images.unsplash.com/photo-1585996746349-9072d0a8a3d5?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Fresh Vegetables / Sabzi / Tarkari',
    keywords: ['vegetable', 'vegetables', 'veggies', 'sabzi', 'sabji', 'tarkari', 'greens', 'saag', 'palak'],
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Potatoes / Aalu',
    keywords: ['potato', 'potatoes', 'aloo', 'aalu', 'alu'],
    imageUrl: 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Onions / Pyaj / Pyaz',
    keywords: ['onion', 'onions', 'pyaj', 'pyaz', 'kanda'],
    imageUrl: 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Tomatoes / Tamatar / Golbheda',
    keywords: ['tomato', 'tomatoes', 'tamatar', 'golbheda'],
    imageUrl: 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Cooking Oil / Tel / Ghee',
    keywords: ['oil', 'tel', 'ghee', 'mustard', 'sunflower', 'refined', 'butter', 'makhan', 'ghi'],
    imageUrl: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Spices / Masala / Salt / Nun',
    keywords: ['masala', 'spice', 'spices', 'salt', 'namak', 'nun', 'haldi', 'besar', 'jeera', 'mirchi', 'khursani', 'sugar', 'chini'],
    imageUrl: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Eggs / Anda / Phul',
    keywords: ['egg', 'eggs', 'anda', 'ande', 'phul', 'ful'],
    imageUrl: 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Chicken / Meat / Masu',
    keywords: ['chicken', 'meat', 'mutton', 'masu', 'kukhura', 'fish', 'machha', 'machli'],
    imageUrl: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Bread / Biscuits / Snacks',
    keywords: ['bread', 'pav', 'bun', 'biscuit', 'biscuits', 'snacks', 'nasta', 'khaja', 'momo', 'chowmein', 'noodles', 'maggi', 'wai wai'],
    imageUrl: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Tea / Coffee / Chai / Chiya',
    keywords: ['tea', 'chai', 'chiya', 'coffee', 'patti', 'milk tea'],
    imageUrl: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Fruits / Falful',
    keywords: ['fruit', 'fruits', 'falful', 'banana', 'kela', 'kera', 'apple', 'syau', 'seb', 'orange', 'suntala', 'mango', 'aap'],
    imageUrl: 'https://images.unsplash.com/photo-1619566636858-adf3ef46400b?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Meal / Lunch / Dinner / Khana',
    keywords: ['lunch', 'dinner', 'breakfast', 'khana', 'meal', 'thali', 'tiffin', 'hotel', 'restaurant'],
    imageUrl: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Food'
  },
  {
    label: 'Drinking Water / Pani / Jar',
    keywords: ['water', 'pani', 'jar', 'bottle', 'bisleri', 'aquafina', 'can'],
    imageUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  },
  {
    label: 'Cooking Gas / LPG Cylinder',
    keywords: ['gas', 'cylinder', 'lpg', 'stove', 'indane', 'hp gas', 'bharat gas'],
    imageUrl: 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Electricity / Current / Bijuli Bill',
    keywords: ['electricity', 'electric', 'current', 'bijuli', 'batti', 'power', 'meter'],
    imageUrl: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'WiFi / Internet / Recharge',
    keywords: ['wifi', 'wi-fi', 'internet', 'broadband', 'fiber', 'router', 'recharge', 'data'],
    imageUrl: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Utilities'
  },
  {
    label: 'Room Rent / Bhada / Kiraya',
    keywords: ['rent', 'bhada', 'kiraya', 'room rent', 'flat rent', 'hostel', 'maintenance'],
    imageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Rent'
  },
  {
    label: 'Soap / Detergent / Cleaning / Sabun',
    keywords: ['soap', 'sabun', 'detergent', 'surf', 'vim', 'harpic', 'shampoo', 'toothpaste', 'brush', 'tissue', 'cleaning', 'broom', 'jhadu', 'kucho'],
    imageUrl: 'https://images.unsplash.com/photo-1584305574647-0cc949a2bb9f?auto=format&fit=crop&w=320&q=80',
    suggestedCategory: 'Groceries'
  }
];

export function findMatchingProducts(query: string): ProductMatch[] {
  const normalized = query.toLowerCase().trim();
  if (normalized.length < 2) return [];

  const tokens = normalized.split(/[\s,/-]+/).filter((t) => t.length >= 2);
  if (tokens.length === 0) return [];

  const scored = PRODUCT_CATALOG.map((entry) => {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normalized === kw) score += 10;
      else if (normalized.includes(kw)) score += 6;
      else if (tokens.some((t) => kw.startsWith(t) || t.startsWith(kw))) score += 3;
    }
    return { entry, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 3).map(({ entry }) => ({
    label: entry.label,
    imageUrl: entry.imageUrl,
    suggestedCategory: entry.suggestedCategory
  }));
}
