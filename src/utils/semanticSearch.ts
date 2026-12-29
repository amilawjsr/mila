import type { CatalogProduct } from '../types/catalog';

/**
 * Sri Lankan Multilingual Semantic Concept Dictionary (Sinhala, Singlish, Tamil, English)
 * Maps natural human search terms into semantic query expansions without any external LLM latency.
 */
const SEMANTIC_SYNONYMS: Record<string, string[]> = {
  sudulunu: ['garlic'],
  garlic: ['garlic'],
  parippu: ['dhal', 'mysoor', 'mysore', 'lentil'],
  dhal: ['dhal', 'mysoor', 'mysore', 'lentil'],
  lentils: ['dhal', 'mysoor', 'lentil'],
  elakiri: ['fresh milk', 'uht milk'],
  kiripiti: ['milk powder', 'full cream'],
  'kiri piti': ['milk powder', 'full cream'],
  'milk powder': ['milk powder', 'full cream', 'anchor', 'maliban', 'ratthi', 'pelwatte'],
  pol: ['coconut'],
  'pol thel': ['coconut oil'],
  'rathu lunu': ['red onion'],
  'loku lunu': ['big onion', 'b onion', 'bombay onion'],
  lunu: ['onion', 'salt'],
  biththara: ['egg', 'eggs'],
  eggs: ['egg', 'eggs'],
  'kukul mas': ['chicken'],
  chicken: ['chicken'],
  halmasso: ['sprat', 'sprats'],
  'tin malu': ['mackerel', 'canned fish'],
  paan: ['bread'],
  'paan piti': ['wheat flour'],
  seeni: ['sugar'],
  'the kola': ['tea', 'bopf'],
  thakkali: ['tomato'],
  ala: ['potato'],
  miris: ['chilli', 'chili'],
  haal: ['rice', 'nadu', 'samba', 'kekulu'],
  bath: ['rice', 'nadu', 'samba'],
  saban: ['soap'],
  detergent: ['washing powder', 'detergent', 'surf', 'diva', 'rin', 'sunlight'],
  biscuits: ['biscuit', 'cracker', 'munchee', 'maliban'],
  noodles: ['noodle', 'maggi', 'kottumee', 'prima'],
};

// If the user searches a raw staple (without naming a processed derivative), demote processed snacks
const STAPLE_NOISE_PENALTIES: Record<string, string[]> = {
  garlic: [
    'bread', 'butter', 'pickle', 'sauce', 'powder', 'paste', 'mayo', 'murukku',
    'caps', 'chip', 'noodle', 'sausage', 'sausages', 'oil', 'seasoning', 'curry',
    'chutney', 'cashew', 'cheese', 'honey', 'tea', 'pizza', 'peanut', 'peanuts',
    'nan', 'bite', 'snack', 'extract', 'flake', 'flakes', 'chicken', 'pork', 'dip', 'herbal',
  ],
  'fresh milk': ['milkshake', 'shake', 'chocolate', 'vanilla', 'strawberry', 'coffee', 'biscuit', 'powder', 'condensed', 'yoghurt', 'curd', 'soap', 'ice cream', 'coconut', 'milo', 'faluda'],
  'red onion': ['pickle', 'chutney', 'sambol', 'sauce', 'chip', 'fried', 'seeni'],
  'big onion': ['pickle', 'chutney', 'sambol', 'sauce', 'chip', 'fried'],
  coconut: ['oil', 'biscuit', 'cookie', 'soap', 'shampoo', 'chocolate', 'toffee', 'cake', 'lotion', 'cream', 'water', 'milk', 'powder', 'grated', 'desiccated'],
  potato: ['chip', 'crisp', 'fries', 'pringles', 'lays', 'biscuit', 'snack', 'sweet potato'],
  tomato: ['sauce', 'ketchup', 'paste', 'soup', 'puree', 'mackerel', 'sardine', 'beans', 'juice', 'chip'],
  carrot: ['cake', 'juice', 'soap', 'cream', 'baby', 'pickle'],
  sugar: ['biscuit', 'chocolate', 'cake', 'drink', 'juice', 'tea', 'coffee', 'candy', 'jam', 'sugar free', 'no sugar', 'icing'],
  egg: ['noodle', 'pasta', 'mayo', 'mayonnaise', 'cake', 'chocolate', 'kinder', 'eggplant', 'bun', 'roll', 'kottu'],
  dhal: ['murukku', 'mixture', 'vadai', 'papadam', 'snack', 'bite', 'flour', 'curry'],
  rice: ['flour', 'noodle', 'cracker', 'biscuit', 'porridge', 'string hopper', 'pittu', 'vermicelli'],
};

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim();
}

function trigrams(s: string): Set<string> {
  const padded = ` ${s} `;
  const set = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) {
    set.add(padded.slice(i, i + 3));
  }
  return set;
}

function trigramSimilarity(a: string, b: string): number {
  if (a.length < 3 || b.length < 3) return 0;
  const ta = trigrams(a);
  const tb = trigrams(b);
  let overlap = 0;
  for (const g of ta) {
    if (tb.has(g)) overlap++;
  }
  return overlap / Math.max(1, ta.size);
}

export interface SearchHit {
  product: CatalogProduct;
  score: number;
}

/**
 * Runs hybrid semantic + synonym + prefix + fuzzy search across the full live supermarket catalog.
 */
export function semanticSearchCatalog(
  products: CatalogProduct[],
  rawQuery: string,
  limit = 160
): SearchHit[] {
  const clean = normalizeText(rawQuery);
  if (!clean) return [];

  // Expand Sinhala / Singlish / Sri Lankan semantic synonyms
  const expandedPhrases = new Set<string>([clean]);
  for (const [key, expansions] of Object.entries(SEMANTIC_SYNONYMS)) {
    if (clean === key || clean.includes(key)) {
      for (const ex of expansions) {
        expandedPhrases.add(clean.replace(key, ex));
        expandedPhrases.add(ex);
      }
    }
  }

  const tokens = clean.split(' ').filter((t) => t.length >= 2);
  const expandedTokenGroups: string[][] = tokens.map((tok) => {
    const group = new Set<string>([tok]);
    if (SEMANTIC_SYNONYMS[tok]) {
      for (const ex of SEMANTIC_SYNONYMS[tok]) {
        for (const sub of ex.split(' ')) group.add(sub);
      }
    }
    // Common singular/plural stems
    if (tok.endsWith('s') && tok.length > 3) group.add(tok.slice(0, -1));
    else group.add(`${tok}s`);
    return Array.from(group);
  });

  // Determine noise penalties only if user did NOT explicitly type the derivative word
  const activePenalties: string[] = [];
  for (const [staple, badWords] of Object.entries(STAPLE_NOISE_PENALTIES)) {
    if (clean === staple || expandedPhrases.has(staple)) {
      for (const bw of badWords) {
        if (!clean.includes(bw)) activePenalties.push(bw);
      }
    }
  }

  const hits: SearchHit[] = [];

  for (const product of products) {
    const titleNorm = normalizeText(`${product.t} ${product.q}`);
    const brandNorm = normalizeText(product.b);
    const haystack = `${titleNorm} ${brandNorm}`;

    let score = 0;

    // 1. Exact phrase boost (word-boundary safe so "dhal" never matches "siddhalepa")
    for (const phrase of expandedPhrases) {
      if (titleNorm === phrase) {
        score += 120;
      } else {
        const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`).test(titleNorm)) {
          score += 60;
        } else if (phrase.length >= 5 && titleNorm.includes(phrase)) {
          score += 38;
        }
      }
    }

    // 2. Token & synonym match coverage (word-boundary safe!)
    let matchedGroups = 0;
    const hayWords = haystack.split(' ');
    for (const group of expandedTokenGroups) {
      let groupBest = 0;
      for (const term of group) {
        if (hayWords.includes(term)) {
          groupBest = Math.max(groupBest, 36);
        } else if (term.length >= 3 && hayWords.some((w) => w.startsWith(term))) {
          groupBest = Math.max(groupBest, 26);
        } else if (term.length >= 4) {
          // Fuzzy typo recovery against individual words
          for (const w of hayWords) {
            if (Math.abs(w.length - term.length) <= 2) {
              const sim = trigramSimilarity(term, w);
              if (sim >= 0.56) {
                groupBest = Math.max(groupBest, Math.round(sim * 24));
              }
            }
          }
        }
      }
      if (groupBest > 0) {
        matchedGroups++;
        score += groupBest;
      }
    }

    // Require strong coverage for multi-word queries
    if (expandedTokenGroups.length >= 2 && matchedGroups < expandedTokenGroups.length) {
      if (score < 45) continue;
      score *= 0.45;
    }

    if (score <= 0) continue;

    // 3. Brand match boost
    if (brandNorm && tokens.some((t) => brandNorm.includes(t))) {
      score += 20;
    }

    // 4. Demote processed noise when user searched a raw staple (e.g. Garlic vs Garlic Bread)
    let penalized = false;
    for (const bad of activePenalties) {
      if (titleNorm.includes(bad)) {
        score -= 70;
        penalized = true;
        break;
      }
    }

    // Drop heavily penalized false positives when clean matches exist
    if (penalized && score < 15) continue;

    // Prefer regular/plain variants over low-fat / non-fat / flavored when user didn't request them
    if (
      !/\b(low\s*fat|law\s*fat|non\s*fat|skim|zero\s*fat)\b/.test(clean) &&
      /\b(low\s*fat|law\s*fat|non\s*fat|skim|zero\s*fat)\b/.test(titleNorm)
    ) {
      score -= 8;
    }

    // Prefer shorter, cleaner titles when scores tie (e.g. "Garlic 1Kg" > "Garlic Flavored Mix")
    score -= Math.min(8, titleNorm.length * 0.08);
    if (product.k === 1) score += 3;

    if (score > 14) {
      hits.push({ product, score });
    }
  }

  hits.sort((a, b) => b.score - a.score || a.product.p - b.product.p);
  return hits.slice(0, limit);
}

/**
 * Finds the best verified matching product for a ShoppingListItem inside a specific supermarket.
 */
export function findBestStoreMatchForListItem(
  products: CatalogProduct[],
  listItem: { queryLabel: string; brandFilter: string; referenceTitle: string; referencePack: string },
  storeId: string
): CatalogProduct | null {
  const storeProds = products.filter((p) => p.s === storeId);
  if (storeProds.length === 0) return null;

  // 1. Exact title + pack match inside this supermarket
  const refNorm = normalizeText(listItem.referenceTitle);
  const exact = storeProds.find((p) => normalizeText(p.t) === refNorm);
  if (exact) return exact;

  // 2. Semantic search constrained to this supermarket & brand (if brand specified)
  // Strip trailing pack sizes from queryLabel so "Garlic 250g" never matches "Garlic Cashew 250g"
  const cleanCoreQuery = listItem.queryLabel
    .replace(/\b\d+(?:\.\d+)?\s*(?:kg|kilo|g|gm|gms|l|ltr|ml|pcs|pc)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || listItem.queryLabel;

  const searchPool = listItem.brandFilter
    ? storeProds.filter((p) => p.b.toLowerCase() === listItem.brandFilter.toLowerCase())
    : storeProds;

  const hits = semanticSearchCatalog(
    searchPool.length > 0 ? searchPool : storeProds,
    cleanCoreQuery,
    8
  );
  if (hits.length === 0) return null;

  // Prefer matching pack size ONLY if its semantic relevance is nearly identical to the top match
  if (listItem.referencePack) {
    const samePack = hits.find(
      (h) =>
        h.product.q.toLowerCase() === listItem.referencePack.toLowerCase() &&
        h.score >= hits[0].score * 0.88
    );
    if (samePack) {
      return samePack.product;
    }
  }

  // If brandFilter was set, ensure we don't return a totally unrelated brand silently
  if (
    listItem.brandFilter &&
    hits[0].product.b.toLowerCase() !== listItem.brandFilter.toLowerCase()
  ) {
    return null;
  }

  return hits[0].product;
}
