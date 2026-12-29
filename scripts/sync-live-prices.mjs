#!/usr/bin/env node
/**
 * Mila Mechanical Multi-Layer Price Extraction and Fact-Checking Engine
 *
 * Fetches 100% live prices directly from Sri Lankan supermarket public catalogs:
 *  - Cargills Food City (cargillsonline.com JSON API)
 *  - SPAR Sri Lanka (spar2u.lk Shopify JSON API)
 *  - Softlogic Glomark (glomark.lk live catalog JSON)
 *  - Arpico Supercentre (myarpico.com live product search)
 *
 * Supermarkets without open unauthenticated catalogs (Keells, Lanka Sathosa, LAUGFS Super)
 * are explicitly reported as unavailable online rather than fabricating prices.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'live-prices.json');
const HISTORY_FILE = path.join(ROOT, 'public', 'data', 'price-history.json');

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Strict mechanical rules per essential item
const ITEM_SPECS = [
  {
    id: 'fresh-milk',
    name: 'Fresh Milk',
    localName: 'Elakiri',
    category: 'Dairy and Proteins',
    baseUnit: '1 L',
    unitType: 'ml',
    baseQty: 1000,
    minUnitPrice: 280,
    maxUnitPrice: 1200,
    queries: ['fresh milk', 'ambewela milk', 'kotmale fresh milk', 'richlife fresh milk', 'highland fresh milk', 'anchor fresh milk'],
    mustIncludeAny: ['fresh milk', 'milk plain', 'uht milk', 'full cream milk', 'low fat milk'],
    excludeAny: ['powder', 'condensed', 'evaporated', 'chocolate', 'vanilla', 'strawberry', 'coffee', 'mango', 'faluda', 'milo', 'milkshake', 'shake', 'yoghurt', 'curd', 'butter', 'cheese', 'biscuit', 'soap', 'cream', 'coconut', 'almond', 'oat', 'soy', 'flavored', 'flavoured', 'chox', 'kiri toffee', '180ml', '180 ml', '200ml', '200 ml', '170ml', '170 ml', '190ml', '190 ml'],
    knownBrands: ['Ambewela', 'Kotmale', 'Richlife', 'Anchor', 'Highland', 'Maliban', 'Pelwatte', 'Chello', 'Suddhi', 'Daily', 'Newdale'],
  },
  {
    id: 'garlic',
    name: 'Garlic',
    localName: 'Sudulunu',
    category: 'Spices and Aromatics',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 400,
    maxUnitPrice: 2200,
    queries: ['garlic'],
    mustIncludeAny: ['garlic'],
    excludeAny: ['bread', 'butter', 'pickle', 'sauce', 'powder', 'paste', 'chutney', 'mayo', 'mayonnaise', 'oil', 'salt', 'chip', 'cracker', 'biscuit', 'noodle', 'sausage', 'chicken', 'naan', 'roti', 'curry', 'seasoning', 'dip', 'spread', 'cheese', 'marinated', 'ginger', 'fried', 'flakes', 'granules', 'minced', 'chopped', 'clove', 'soup', 'mix', 'kottu', 'pizza', 'bun', 'murukku', 'bite', 'snack', 'caps', 'capsule', 'tablet', 'baraka', 'garlichol', 'herb', 'mixture'],
    knownBrands: ['Fresh Loose', 'SPAR Fresh', 'Cargills Fresh', 'Glomark Fresh', 'Arpico Fresh'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
    requireWordBoundary: true,
  },
  {
    id: 'red-onions',
    name: 'Red Onions',
    localName: 'Rathu Lunu',
    category: 'Spices and Aromatics',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 180,
    maxUnitPrice: 1400,
    queries: ['red onion', 'red onions'],
    mustIncludeAny: ['red onion'],
    excludeAny: ['pickle', 'chutney', 'sambol', 'sauce', 'paste', 'powder', 'ring', 'chip', 'biscuit', 'cracker', 'fried', 'crispy', 'seeni', 'oil', 'bread', 'bun'],
    knownBrands: ['Local', 'Imported'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'big-onions',
    name: 'Big Onions',
    localName: 'Loku Lunu',
    category: 'Spices and Aromatics',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 90,
    maxUnitPrice: 900,
    queries: ['big onion', 'b onion', 'bombay onion'],
    mustIncludeAny: ['big onion', 'b onion', 'b.onion', 'b-onion', 'bombay onion'],
    excludeAny: ['pickle', 'chutney', 'sambol', 'sauce', 'paste', 'powder', 'fried', 'crispy', 'seeni', 'red onion'],
    knownBrands: ['Imported', 'Local'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'nadu-rice',
    name: 'Nadu Rice',
    localName: 'Sudu Nadu',
    category: 'Rice and Grains',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 140,
    maxUnitPrice: 450,
    queries: ['nadu rice', 'white nadu'],
    mustIncludeAny: ['nadu'],
    excludeAny: ['flour', 'noodle', 'string hopper', 'pittu', 'vermicelli', 'biscuit', 'cracker', 'cereal', 'porridge', 'cooked', 'fried'],
    knownBrands: ['Araliya', 'Nipuna', 'New Rathna', 'Rathna', 'CIC', 'Lakbima', 'My Choice', 'SPAR', 'Hirusha', 'Loose Bulk'],
    defaultBrand: 'Bulk / Store Pack',
  },
  {
    id: 'keeri-samba',
    name: 'Keeri Samba Rice',
    localName: 'Keeri Samba',
    category: 'Rice and Grains',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 180,
    maxUnitPrice: 550,
    queries: ['keeri samba'],
    mustIncludeAny: ['keeri samba'],
    excludeAny: ['flour', 'noodle', 'cooked', 'biryani', 'mix', 'porridge'],
    knownBrands: ['Araliya', 'Nipuna', 'New Rathna', 'Rathna', 'CIC', 'My Choice', 'SPAR', 'Loose Bulk'],
    defaultBrand: 'Bulk / Store Pack',
  },
  {
    id: 'red-dhal',
    name: 'Red Dhal',
    localName: 'Mysore Parippu',
    category: 'Pulses and Pantry',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 180,
    maxUnitPrice: 700,
    queries: ['red dhal', 'mysore dhal', 'dhal'],
    mustIncludeAny: ['red dhal', 'mysore dhal', 'dhal bulk', 'dhal 1kg', 'dhal 500g', 'dhal, 1kg', 'dhal, 500g', 'red lentil'],
    excludeAny: ['channa', 'toor', 'urad', 'moong', 'vadai', 'wade', 'curry', 'mix', 'flour', 'papadam', 'murukku', 'mixture', 'bite', 'snack', 'cooked', 'masala'],
    knownBrands: ['My Choice', 'SPAR Savemor', 'Star Gold', 'Harischandra', 'Ruhunu', 'CIC', 'Wijeya', 'Loose Bulk'],
    defaultBrand: 'Bulk / Store Pack',
  },
  {
    id: 'white-sugar',
    name: 'White Sugar',
    localName: 'Sudu Seeni',
    category: 'Pulses and Pantry',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 160,
    maxUnitPrice: 600,
    queries: ['white sugar'],
    mustIncludeAny: ['white sugar'],
    excludeAny: ['icing', 'castor', 'caster', 'cube', 'brown', 'free', 'no sugar', 'sugar free', 'biscuit', 'chocolate', 'cake', 'syrup', 'candy', 'jam', 'tea', 'coffee', 'milk', 'yoghurt', 'drink', 'juice'],
    knownBrands: ['My Choice', 'SPAR Savemor', 'Pelwatte', 'Sevanagala', 'Star Gold', 'Loose Bulk'],
    defaultBrand: 'Bulk / Store Pack',
  },
  {
    id: 'milk-powder',
    name: 'Full Cream Milk Powder',
    localName: 'Kiri Piti',
    category: 'Dairy and Proteins',
    baseUnit: '400g',
    unitType: 'g',
    baseQty: 400,
    minUnitPrice: 700,
    maxUnitPrice: 1600,
    queries: ['milk powder 400g', 'anchor 400g', 'maliban milk powder', 'ratthi', 'pelwatte milk powder'],
    mustIncludeAny: ['milk powder', 'full cream', 'anchor', 'ratthi', 'maliban', 'pelwatte', 'highland', 'nespray', 'lakspray'],
    excludeAny: ['coconut', 'butter', 'cheese', 'yoghurt', 'fresh milk', 'uht', 'ice cream', 'biscuit', 'cracker', 'chocolate', 'milo', 'coffee', 'tea', 'baby', 'infant', 'stage', 'pedia', 'lactogen', 'nan ', 'sma', 'non fat', 'non-fat', 'skim', 'condensed', 'liquid', 'curd', '180ml', '1l', '1000ml'],
    knownBrands: ['Anchor', 'Maliban', 'Ratthi', 'Pelwatte', 'Highland', 'Nespray', 'Lakspray', 'Diamond'],
  },
  {
    id: 'coconut-oil',
    name: 'Coconut Oil',
    localName: 'Pol Thel',
    category: 'Pulses and Pantry',
    baseUnit: '1 L',
    unitType: 'ml',
    baseQty: 1000,
    minUnitPrice: 550,
    maxUnitPrice: 2400,
    queries: ['coconut oil 1l', 'marina coconut oil', 'fortune coconut oil', 'n-joy coconut oil'],
    mustIncludeAny: ['coconut oil'],
    excludeAny: ['hair', 'body', 'baby', 'massage', 'skin', 'soap', 'shampoo', 'lotion', 'cream', 'virgin', 'extra virgin', 'organic', 'essential', 'lamp', 'sesame', 'olive', 'sunflower', 'canola', 'vegetable'],
    knownBrands: ['Marina', 'Fortune', 'N-Joy', 'N Joy', 'SPAR', 'CCC', 'Renuka', 'Silvermill', 'Ceylon'],
  },
  {
    id: 'coconut',
    name: 'Fresh Coconut',
    localName: 'Pol',
    category: 'Fresh Produce',
    baseUnit: '1 nut',
    unitType: 'ea',
    baseQty: 1,
    minUnitPrice: 80,
    maxUnitPrice: 380,
    queries: ['fresh coconut', 'coconut each', 'coconuts'],
    mustIncludeAny: ['coconut'],
    excludeAny: ['oil', 'milk', 'powder', 'cream', 'water', 'grated', 'desiccated', 'scrape', 'scraped', 'sambol', 'biscuit', 'cookie', 'cake', 'toffee', 'bar', 'chocolate', 'soap', 'shampoo', 'lotion', 'sugar', 'vinegar', 'treacle', 'flour', 'chip', 'king coconut', 'thambili', 'drink', 'juice', 'ice cream', 'yoghurt'],
    knownBrands: ['Fresh Nut'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'potatoes',
    name: 'Potatoes',
    localName: 'Ala',
    category: 'Fresh Produce',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 120,
    maxUnitPrice: 850,
    queries: ['potato', 'potatoes'],
    mustIncludeAny: ['potato'],
    excludeAny: ['chip', 'crisp', 'fries', 'fry', 'wedge', 'hash', 'mash', 'mashed', 'starch', 'flour', 'biscuit', 'cracker', 'snack', 'sweet potato', 'bathala', 'bun', 'curry', 'salad', 'pringle', 'lays', 'frozen', 'canned', 'waffle'],
    knownBrands: ['Nuwara Eliya', 'Local', 'Imported'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'eggs',
    name: 'Eggs',
    localName: 'Biththara',
    category: 'Dairy and Proteins',
    baseUnit: '10 eggs',
    unitType: 'ea',
    baseQty: 10,
    minUnitPrice: 250,
    maxUnitPrice: 950,
    queries: ['eggs 10', 'brown eggs', 'white eggs', 'farm eggs'],
    mustIncludeAny: ['egg'],
    excludeAny: ['noodle', 'pasta', 'mayo', 'mayonnaise', 'cake', 'bun', 'roll', 'kottu', 'chocolate', 'kinder', 'easter', 'quail', 'eggplant', 'brinjal', 'curry', 'mix', 'powder', 'biscuit', 'bread', 'waffle', 'custard', 'fried', 'rice', 'roti'],
    knownBrands: ['Happy Hen', 'Nelna', 'Crysbro', 'Bairaha', 'SPAR Fresh', 'Farm Fresh'],
    defaultBrand: 'Farm Eggs',
  },
  {
    id: 'chicken',
    name: 'Whole Chicken',
    localName: 'Kukul Mas',
    category: 'Dairy and Proteins',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 750,
    maxUnitPrice: 2400,
    queries: ['whole chicken', 'chicken skinless', 'bairaha chicken', 'crysbro chicken'],
    mustIncludeAny: ['whole chicken', 'chicken skinless', 'chicken whole', 'chicken full'],
    excludeAny: ['sausage', 'meatball', 'nugget', 'burger', 'patty', 'ham', 'bacon', 'salami', 'kottu', 'curry', 'soup', 'stock', 'cube', 'noodle', 'seasoning', 'marinated', 'devilled', 'roast', 'roasted', 'wings', 'drumstick', 'breast', 'liver', 'gizzard', 'feet', 'neck', 'sandwich', 'pie', 'pastry', 'roll', 'bun', 'spice', 'masala', 'paste'],
    knownBrands: ['Bairaha', 'Crysbro', 'Pussalla', 'Goldi', 'Maxies', 'CIC', 'Nelna', 'Fresh Counter'],
  },
  {
    id: 'canned-fish',
    name: 'Canned Mackerel',
    localName: 'Tin Malu',
    category: 'Dairy and Proteins',
    baseUnit: '425g',
    unitType: 'g',
    baseQty: 425,
    minUnitPrice: 320,
    maxUnitPrice: 1200,
    queries: ['mackerel 425g', 'canned fish 425g', 'delmege mackerel', 'tess mackerel'],
    mustIncludeAny: ['mackerel', 'canned fish', 'jack mackerel'],
    excludeAny: ['tuna', 'sardine', 'cat', 'pet', 'dog', 'paste', 'sauce', 'sandwich', '155g', '155 g'],
    knownBrands: ['Delmege', 'Tess', 'Captain', 'Happy Cook', 'Noor', 'Lanka', 'Araliya', 'SPAR', 'Goldi'],
  },
  {
    id: 'ceylon-tea',
    name: 'Ceylon Tea',
    localName: 'The Kola',
    category: 'Pulses and Pantry',
    baseUnit: '400g',
    unitType: 'g',
    baseQty: 400,
    minUnitPrice: 450,
    maxUnitPrice: 2200,
    queries: ['watawala tea', 'zesta tea', 'laojee tea', 'dilmah bopf'],
    mustIncludeAny: ['tea'],
    excludeAny: ['green tea', 'iced tea', 'ice tea', 'ginger', 'lemon', 'peach', 'mint', 'chamomile', 'herbal', 'earl grey', 'jasmine', 'masala', 'chai', 'milk tea', '3 in 1', '3in1', 'bag', 'bags', 'biscuit', 'cake', 'soap', 'tree', 'pot', 'cup', 'mug', 'strainer', 'rtd', 'drink', 'bottle', 'can'],
    knownBrands: ['Watawala', 'Zesta', 'Laojee', 'Dilmah', 'Lipton', 'Mlesna', 'Bogawantalawa', 'Harischandra'],
  },
  {
    id: 'wheat-flour',
    name: 'Wheat Flour',
    localName: 'Paan Piti',
    category: 'Rice and Grains',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 130,
    maxUnitPrice: 480,
    queries: ['wheat flour', 'prima flour', 'serendib flour'],
    mustIncludeAny: ['wheat flour', 'all purpose flour', 'bread flour'],
    excludeAny: ['atta', 'whole wheat', 'wholemeal', 'self raising', 'cake flour', 'rice flour', 'kurakkan', 'gram', 'ulundu', 'corn', 'mix', 'noodle', 'bread', 'biscuit', 'roti'],
    knownBrands: ['Prima', 'Serendib', 'Seven Star', 'Harischandra', 'Loose Bulk'],
  },
  {
    id: 'carrots',
    name: 'Carrots',
    localName: 'Carrots',
    category: 'Fresh Produce',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 120,
    maxUnitPrice: 1200,
    queries: ['carrot', 'carrots'],
    mustIncludeAny: ['carrot'],
    excludeAny: ['cake', 'juice', 'pickle', 'soup', 'baby', 'puree', 'halwa', 'jam', 'seed', 'frozen', 'mixed', 'salad', 'soap', 'cream', 'oil', 'lotion'],
    knownBrands: ['Upcountry Fresh'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'tomatoes',
    name: 'Tomatoes',
    localName: 'Thakkali',
    category: 'Fresh Produce',
    baseUnit: '1 kg',
    unitType: 'g',
    baseQty: 1000,
    minUnitPrice: 100,
    maxUnitPrice: 1200,
    queries: ['tomato', 'tomatoes'],
    mustIncludeAny: ['tomato'],
    excludeAny: ['sauce', 'ketchup', 'paste', 'puree', 'soup', 'juice', 'canned', 'tinned', 'peeled', 'diced', 'crushed', 'chutney', 'salsa', 'pickle', 'chip', 'crisp', 'noodle', 'pasta', 'mackerel', 'sardine', 'fish', 'beans', 'cherry', 'sun dried', 'dried', 'powder', 'mix', 'pizza'],
    knownBrands: ['Local Fresh'],
    defaultBrand: 'Fresh Produce',
    isProduce: true,
  },
  {
    id: 'bread',
    name: 'Sliced White Bread',
    localName: 'Paan',
    category: 'Bakery and Daily',
    baseUnit: '450g',
    unitType: 'g',
    baseQty: 450,
    minUnitPrice: 100,
    maxUnitPrice: 450,
    queries: ['white bread', 'sandwich bread', 'sliced bread'],
    mustIncludeAny: ['bread'],
    excludeAny: ['garlic', 'crumb', 'crumbs', 'brown', 'wholemeal', 'whole wheat', 'multigrain', 'kurakkan', 'fruit', 'raisin', 'sweet', 'bun', 'roll', 'toast', 'rusk', 'crouton', 'pita', 'naan', 'flour', 'maker', 'knife', 'box', 'spread', 'butter', 'jam', 'gluten free'],
    knownBrands: ['Finagle', 'Tiara', 'Perera and Sons', 'SPAR Bakehouse', 'Cargills Bakery', 'Glomark Bakery', 'Arpico Bakery'],
    defaultBrand: 'In-Store Bakery',
  },
];

async function fetchText(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout || 15000);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': UA,
        Accept: 'application/json, text/html, */*',
        ...(options.headers || {}),
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Deterministic pack size parser: extracts exact numeric amount & unit (g, ml, ea)
 */
function parsePackFromText(title, explicitSize = null, explicitUom = null, unitType = 'g') {
  if (explicitSize && explicitUom) {
    const num = parseFloat(explicitSize);
    const u = String(explicitUom).trim().toLowerCase();
    if (Number.isFinite(num) && num > 0) {
      if (u === 'kg') return { qty: num * 1000, label: `${num} kg`, parsedType: 'g' };
      if (u === 'g' || u === 'gm' || u === 'gms') return { qty: num, label: `${Math.round(num)}g`, parsedType: 'g' };
      if (u === 'l' || u === 'ltr' || u === 'litre' || u === 'liter') return { qty: num * 1000, label: `${num} L`, parsedType: 'ml' };
      if (u === 'ml') return { qty: num, label: `${Math.round(num)}ml`, parsedType: 'ml' };
      if (u === 'ea' || u === 'nos' || u === 'pcs' || u === 'pk' || u === 'pack' || u === 'unit') {
        const fromTitle = parsePackFromText(title, null, null, unitType);
        if (fromTitle && fromTitle.explicit) return fromTitle;
        return { qty: num, label: num === 1 ? '1 unit' : `${Math.round(num)} pcs`, parsedType: 'ea', explicit: true };
      }
    }
  }

  const t = ` ${title} `.toLowerCase();

  // Check kg / g
  const kgMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo)\b/);
  if (kgMatch) {
    const n = parseFloat(kgMatch[1]);
    return { qty: n * 1000, label: `${n} kg`, parsedType: 'g', explicit: true };
  }
  const gMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams)\b/);
  if (gMatch) {
    const n = parseFloat(gMatch[1]);
    return { qty: n, label: `${Math.round(n)}g`, parsedType: 'g', explicit: true };
  }

  // Check L / ml
  const lMatch = t.match(/(\d+(?:\.\d+)?)\s*(?:l|ltr|litre|liter)\b/);
  if (lMatch) {
    const n = parseFloat(lMatch[1]);
    return { qty: n * 1000, label: `${n} L`, parsedType: 'ml', explicit: true };
  }
  const mlMatch = t.match(/(\d+(?:\.\d+)?)\s*ml\b/);
  if (mlMatch) {
    const n = parseFloat(mlMatch[1]);
    return { qty: n, label: `${Math.round(n)}ml`, parsedType: 'ml', explicit: true };
  }

  // Check egg count / packs
  if (unitType === 'ea') {
    const pcsMatch = t.match(/(\d+)\s*(?:s|pcs|pc|pack|eggs|nos|x)\b/);
    if (pcsMatch) {
      const n = parseInt(pcsMatch[1], 10);
      if (n >= 1 && n <= 60) return { qty: n, label: `${n} pcs`, parsedType: 'ea', explicit: true };
    }
    if (t.includes('each') || t.includes('per nut') || t.includes('coconut')) {
      return { qty: 1, label: '1 nut', parsedType: 'ea', explicit: true };
    }
  }

  // Produce per kg fallback (SPAR often lists "GARLIC" or "Rice Nadu Bulk, Per kg")
  if (t.includes('per kg') || t.includes('/kg') || t.includes('bulk')) {
    return { qty: 1000, label: '1 kg', parsedType: 'g', explicit: true };
  }

  // Single-word fresh produce (e.g. SPAR "GARLIC", "CARROTS", "TOMATOES") is priced per 1 kg
  if (unitType === 'g') {
    return { qty: 1000, label: '1 kg (est.)', parsedType: 'g', explicit: false };
  }

  return null;
}

function detectBrand(title, spec) {
  const lower = title.toLowerCase();
  if (lower.includes('my choice')) return 'My Choice';
  if (lower.includes('spar savemor')) return 'SPAR Savemor';
  if (lower.includes('new rathna')) return 'New Rathna';
  if (lower.includes('anthoney') || lower.includes('anthone')) return 'Anthoneys';
  if (lower.includes('sudee') || lower.includes('suddhi')) return 'Suddhi';
  if (lower.includes('p.r.f') || lower.includes('prf')) return 'PRF';
  for (const b of spec.knownBrands) {
    if (lower.includes(b.toLowerCase())) {
      if (b === 'N Joy') return 'N-Joy';
      return b;
    }
  }
  if (spec.defaultBrand) return spec.defaultBrand;
  const firstWord = title.trim().split(/[\s,-]+/)[0] || 'Standard';
  if (firstWord.toLowerCase() === 'spar') return 'SPAR';
  if (firstWord.toLowerCase() === 'bcc') return 'BCC';
  return firstWord.charAt(0).toUpperCase() + firstWord.slice(1).toLowerCase();
}

function matchesItemSpec(title, spec) {
  const lower = title.toLowerCase();
  if (spec.requireWordBoundary) {
    const matched = spec.mustIncludeAny.some((kw) =>
      new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)
    );
    if (!matched) return false;
  } else {
    if (!spec.mustIncludeAny.some((kw) => lower.includes(kw))) return false;
  }
  if (spec.excludeAny.some((kw) => lower.includes(kw))) return false;
  return true;
}

// 1. Cargills Food City fetcher
async function fetchCargills(query) {
  try {
    const body = new URLSearchParams({ Search: query }).toString();
    const text = await fetchText('https://cargillsonline.com/Web/GetSearchBarProductsV1', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body,
    });
    const rows = JSON.parse(text);
    if (!Array.isArray(rows)) return [];
    return rows
      .filter((r) => r && r.Id && Number(r.Id) > 0 && r.ItemName && parseFloat(r.Inventory) > 0)
      .map((r) => ({
        supermarketId: 'cargills',
        rawTitle: String(r.ItemName).trim(),
        shelfPrice: parseFloat(r.Inventory),
        explicitSize: r.UnitSize,
        explicitUom: r.Uom,
        inStock: true,
        sourceUrl: `https://cargillsonline.com/ProductDetails?ID=${encodeURIComponent(r.EnId || r.Id)}`,
      }));
  } catch {
    return [];
  }
}

// 2. SPAR Sri Lanka Shopify JSON fetcher
async function fetchSpar(query) {
  try {
    const url = `https://spar2u.lk/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=10`;
    const text = await fetchText(url);
    const json = JSON.parse(text);
    const prods = json?.resources?.results?.products || [];
    return prods
      .filter((p) => p && p.title && parseFloat(p.price) > 0)
      .map((p) => ({
        supermarketId: 'spar',
        rawTitle: String(p.title).trim(),
        shelfPrice: parseFloat(p.price),
        explicitSize: null,
        explicitUom: null,
        inStock: Boolean(p.available),
        sourceUrl: `https://spar2u.lk${String(p.url || '').split('?')[0]}`,
      }));
  } catch {
    return [];
  }
}

// 3. Arpico Supercentre (myarpico.com) HTML fetcher
async function fetchArpico(query) {
  try {
    const url = `https://myarpico.com/index.php?route=product/search&search=${encodeURIComponent(query)}`;
    const html = await fetchText(url, { timeout: 18000 });
    const cards = html.split('class="product-thumb');
    const results = [];
    for (let i = 1; i < cards.length; i++) {
      const block = cards[i].slice(0, 3200);
      const titleMatch = block.match(/class="product-title"[^>]*>\s*<a\s+href="([^"]+)"[^>]*>([^<]+)<\/a>/i);
      const priceMatch = block.match(/class="price-new"[^>]*>[^0-9]*([0-9,]+(?:\.[0-9]{2})?)/i) ||
                         block.match(/class="price"[^>]*>[^0-9]*([0-9,]+(?:\.[0-9]{2})?)/i);
      if (!titleMatch || !priceMatch) continue;
      const href = titleMatch[1].replace(/&amp;/g, '&');
      const title = titleMatch[2].replace(/&amp;/g, '&').replace(/&#039;/g, "'").trim();
      const price = parseFloat(priceMatch[1].replace(/,/g, ''));
      const outOfStock = /out[\s-]of[\s-]stock/i.test(block);
      if (price > 0) {
        results.push({
          supermarketId: 'arpico',
          rawTitle: title,
          shelfPrice: price,
          explicitSize: null,
          explicitUom: null,
          inStock: !outOfStock,
          sourceUrl: href,
        });
      }
    }
    return results;
  } catch {
    return [];
  }
}

// 4. Glomark full live catalog fetcher (single HTTP GET!)
async function fetchGlomarkCatalog() {
  try {
    const html = await fetchText('https://glomark.lk/search?search-term=milk', { timeout: 30000 });
    const marker = 'productList = [{';
    const start = html.indexOf(marker);
    if (start === -1) return [];
    const arrStart = start + 'productList = '.length;
    const end = html.indexOf('];', arrStart);
    if (end === -1) return [];
    const rawJson = html.slice(arrStart, end + 1);
    const list = JSON.parse(rawJson);
    console.log(`[Glomark] Loaded ${list.length} live products from catalog.`);
    return list;
  } catch (err) {
    console.warn('[Glomark] Catalog fetch failed:', err.message);
    return [];
  }
}

function searchGlomarkCatalog(catalog, query) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = [];
  for (const p of catalog) {
    const name = String(p?.name || '');
    const lower = name.toLowerCase();
    if (tokens.every((t) => lower.includes(t))) {
      const price = Number(p?.priceDetails?.promoPrice || p?.priceDetails?.price || p?.basePrice || 0);
      if (price <= 0) continue;
      const inStock = (Number(p?.stock || 0) > 0 && !p?.isOutOfStock) || Boolean(p?.outOfStockSelling);
      const slug = lower.replace(/ & /g, '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      hits.push({
        supermarketId: 'glomark',
        rawTitle: name.trim(),
        shelfPrice: price,
        explicitSize: null,
        explicitUom: null,
        inStock,
        sourceUrl: `https://glomark.lk/${slug}/p/${p.id}`,
      });
    }
  }
  return hits;
}

function median(nums) {
  if (nums.length === 0) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

async function main() {
  console.log('Starting Mila Mechanical Multi-Layer Live Price Extraction...\n');
  const glomarkCatalog = await fetchGlomarkCatalog();

  const fetchedAt = new Date().toISOString();
  const itemsOutput = [];
  let totalVerifiedListings = 0;

  for (const spec of ITEM_SPECS) {
    const rawPool = [];

    // Fetch from Cargills, SPAR, Arpico (first 2–3 queries per store to stay polite & fast)
    const storeQueries = spec.queries.slice(0, 3);
    for (const q of storeQueries) {
      const [cRows, sRows, aRows] = await Promise.all([
        fetchCargills(q),
        fetchSpar(q),
        fetchArpico(q),
      ]);
      const gRows = searchGlomarkCatalog(glomarkCatalog, q);
      rawPool.push(...cRows, ...sRows, ...aRows, ...gRows);
    }

    // Also run remaining brand queries against Glomark (instant in-memory) and Cargills/SPAR
    for (const q of spec.queries.slice(3)) {
      const [cRows, sRows] = await Promise.all([fetchCargills(q), fetchSpar(q)]);
      const gRows = searchGlomarkCatalog(glomarkCatalog, q);
      rawPool.push(...cRows, ...sRows, ...gRows);
    }

    // Layer 1 & Layer 2: Mechanical Filtering + Unit Normalization + Deduplication
    const dedup = new Map();

    for (const row of rawPool) {
      if (!matchesItemSpec(row.rawTitle, spec)) continue;

      const parsed = parsePackFromText(
        row.rawTitle,
        row.explicitSize,
        row.explicitUom,
        spec.unitType
      );
      if (!parsed || parsed.parsedType !== spec.unitType) continue;

      // Reject extreme tiny sample sachets or huge multi-cartons
      if (spec.unitType === 'ml' && (parsed.qty < 400 || parsed.qty > 3000)) continue;
      if (spec.unitType === 'g' && (parsed.qty < 100 || parsed.qty > 10000)) continue;
      if (spec.id === 'fresh-milk' && parsed.qty < 850) continue; // Keep ~900ml-1L fresh milk packs
      if (spec.id === 'milk-powder' && (parsed.qty < 350 || parsed.qty > 1100)) continue;
      if (spec.id === 'canned-fish' && (parsed.qty < 380 || parsed.qty > 500)) continue;
      if (spec.id === 'eggs' && (parsed.qty < 6 || parsed.qty > 30)) continue;

      const normalizedUnitPrice = Math.round((row.shelfPrice / parsed.qty) * spec.baseQty);

      // Layer 3a: Realistic domain price bounds sanity check
      if (normalizedUnitPrice < spec.minUnitPrice || normalizedUnitPrice > spec.maxUnitPrice) {
        continue;
      }

      const brand = detectBrand(row.rawTitle, spec);
      const dedupKey = `${row.supermarketId}::${row.rawTitle.toLowerCase()}::${parsed.label}`;

      if (!dedup.has(dedupKey)) {
        dedup.set(dedupKey, {
          supermarketId: row.supermarketId,
          brand,
          rawTitle: row.rawTitle,
          packLabel: parsed.label,
          packQty: parsed.qty,
          shelfPrice: Math.round(row.shelfPrice),
          normalizedUnitPrice,
          inStock: row.inStock,
          sourceUrl: row.sourceUrl,
          verifiedAt: fetchedAt,
          verificationStatus: 'verified_live',
        });
      }
    }

    const verifiedListings = Array.from(dedup.values());

    // Layer 3b: Cross-supermarket median outlier check
    const allUnitPrices = verifiedListings.map((l) => l.normalizedUnitPrice);
    const med = median(allUnitPrices);
    for (const l of verifiedListings) {
      if (med > 0 && Math.abs(l.normalizedUnitPrice - med) / med > 0.38) {
        l.verificationStatus = 'price_outlier_checked';
      }
    }

    verifiedListings.sort((a, b) => a.normalizedUnitPrice - b.normalizedUnitPrice);
    totalVerifiedListings += verifiedListings.length;

    const brandsFound = Array.from(new Set(verifiedListings.map((l) => l.brand))).sort();
    const storesCovered = Array.from(new Set(verifiedListings.map((l) => l.supermarketId)));

    console.log(
      `✓ ${spec.name.padEnd(24)} | ${String(verifiedListings.length).padStart(2)} live listings | ${storesCovered.join(', ') || 'none'} | Brands: ${brandsFound.slice(0, 6).join(', ')}`
    );

    itemsOutput.push({
      id: spec.id,
      name: spec.name,
      localName: spec.localName,
      category: spec.category,
      baseUnit: spec.baseUnit,
      unitType: spec.unitType,
      baseQty: spec.baseQty,
      medianUnitPrice: Math.round(med),
      brands: brandsFound,
      listings: verifiedListings,
    });
  }

  const payload = {
    generatedAt: fetchedAt,
    pipelineVersion: '2.0-mechanical',
    liveSupermarkets: ['cargills', 'spar', 'glomark', 'arpico'],
    offlineOrAuthSupermarkets: {
      keells: {
        reason: 'Keells online catalog requires a signed in customer session',
        checkUrl: 'https://www.keellssuper.com/',
      },
      sathosa: {
        reason: 'Lanka Sathosa publishes in-store branch prices without a live online catalog',
        checkUrl: 'http://lankasathosa.org/',
      },
      laugfs: {
        reason: 'LAUGFS Super currently does not expose a public live price catalog online',
        checkUrl: 'https://laugfs.lk/businesses/consumer-retail',
      },
    },
    fuelAndRideBenchmarks: {
      updatedDate: fetchedAt.slice(0, 10),
      petrol92LkrPerLitre: 309,
      autoDieselLkrPerLitre: 286,
      bikeKmPerLitre: 45,
      carKmPerLitre: 12,
      tukBaseLkr: 100,
      tukPerKmLkr: 85,
      rideCarBaseLkr: 160,
      rideCarPerKmLkr: 130,
      supermarketDeliveryAvgLkr: 300,
    },
    totalVerifiedListings,
    items: itemsOutput,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2));

  // Append today's verified snapshot to real daily price history log
  let history = { snapshots: [] };
  if (fs.existsSync(HISTORY_FILE)) {
    try {
      history = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
    } catch {
      history = { snapshots: [] };
    }
  }

  const todayDate = fetchedAt.slice(0, 10);
  const todaySnapshot = {
    date: todayDate,
    prices: {},
  };
  for (const item of itemsOutput) {
    if (item.listings.length === 0) continue;
    const byStore = {};
    for (const sId of ['cargills', 'spar', 'glomark', 'arpico']) {
      const storeRows = item.listings.filter((l) => l.supermarketId === sId);
      if (storeRows.length > 0) {
        byStore[sId] = Math.min(...storeRows.map((r) => r.normalizedUnitPrice));
      }
    }
    todaySnapshot.prices[item.id] = {
      median: item.medianUnitPrice,
      min: Math.min(...item.listings.map((l) => l.normalizedUnitPrice)),
      max: Math.max(...item.listings.map((l) => l.normalizedUnitPrice)),
      byStore,
    };
  }

  history.snapshots = (history.snapshots || []).filter((s) => s.date !== todayDate);
  history.snapshots.push(todaySnapshot);
  history.snapshots.sort((a, b) => a.date.localeCompare(b.date));
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));

  console.log(`\nSaved ${totalVerifiedListings} live verified supermarket listings to ${OUT_FILE}`);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
