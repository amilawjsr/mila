import type { CatalogProduct, ProductGroup } from '../types/catalog';
import type { SearchHit } from './semanticSearch';

function normalizePackKey(pack: string): string {
  const p = pack.toLowerCase().trim();
  if (!p) return '';
  const kg = p.match(/^(\d+(?:\.\d+)?)\s*kg$/);
  if (kg) return `${Math.round(parseFloat(kg[1]) * 1000)}g`;
  const g = p.match(/^(\d+(?:\.\d+)?)\s*g$/);
  if (g) return `${Math.round(parseFloat(g[1]))}g`;
  const l = p.match(/^(\d+(?:\.\d+)?)\s*l$/);
  if (l) return `${Math.round(parseFloat(l[1]) * 1000)}ml`;
  const ml = p.match(/^(\d+(?:\.\d+)?)\s*ml$/);
  if (ml) return `${Math.round(parseFloat(ml[1]))}ml`;
  return p.replace(/\s+/g, '');
}

const PACKAGING_NOISE = new Set([
  'pack',
  'pkt',
  'pouch',
  'bottle',
  'btl',
  'tetra',
  'carton',
  'box',
  'tin',
  'jar',
  'can',
  'bag',
  'tub',
  'cup',
  'sachet',
  'uht',
  'full',
  'cream',
  'premium',
  'new',
  'special',
  'online',
  'super',
]);

function buildCanonicalKey(product: CatalogProduct): string {
  const packKey = normalizePackKey(product.q);
  const brandKey = product.b.toLowerCase().replace(/[^a-z0-9]+/g, '');

  // Strip pack measurements and punctuation from title to find exact product identity
  let core = product.t
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(?:kg|kilo|g|gm|gms|grams|l|ltr|litre|liter|ml|pcs|pc|s|nos|rolls|bags)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const words = core
    .split(' ')
    .filter((w) => w.length >= 2)
    .filter((w) => {
      // Only strip packaging words if enough semantic words remain
      if (PACKAGING_NOISE.has(w)) return false;
      return true;
    });

  // Keep unique tokens sorted so "Fresh Milk Ambewela" and "Ambewela Fresh Milk" match
  const dedup = Array.from(new Set(words)).sort().slice(0, 5);
  const tokenSig = dedup.join('_') || core.replace(/\s+/g, '_');

  return `${brandKey || 'gen'}::${tokenSig}::${packKey || 'std'}`;
}

export function sanitizeShelfText(str: string): string {
  return String(str || '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/[·•]/g, ' ')
    .replace(/;/g, ',')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDisplayTitle(title: string, pack: string): string {
  let clean = sanitizeShelfText(title);
  // Convert shouting ALL CAPS titles (e.g. from SPAR) into readable Title Case
  const letters = clean.replace(/[^a-zA-Z]/g, '');
  const upperCount = (clean.match(/[A-Z]/g) || []).length;
  if (letters.length > 4 && upperCount / letters.length > 0.72) {
    clean = clean
      .toLowerCase()
      .replace(/(^|\s)([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`)
      .replace(/\b(Uht|Spar|Cic|Md|Prf|Bopf|Lkr)\b/g, (m) => m.toUpperCase())
      .replace(/(\d)(Ml|Kg|G|L)\b/g, (_, d, u) => `${d}${u.toLowerCase()}`);
  }
  // If title has no pack size and pack is known, keep it crisp
  if (pack && !clean.toLowerCase().includes(pack.toLowerCase().replace(/\s+/g, ''))) {
    // Only append if the title doesn't already mention a numeric unit
    if (!/\b\d+\s*(?:ml|l|g|kg|pcs)\b/i.test(clean)) {
      clean = `${clean} ${pack}`;
    }
  }
  return clean;
}

// Prefer crispest product image sources first: SPAR Shopify > Arpico > Glomark CDN > Cargills
const IMG_PRIORITY: Record<string, number> = {
  spar: 1,
  arpico: 2,
  glomark: 3,
  cargills: 4,
};

export type ProductSortMode = 'relevance' | 'price_low' | 'most_stores';

/**
 * Groups raw supermarket search hits into Product-First cards (Brand + Product + Pack)
 * so users see products with real photos and their full lowest-to-highest price range
 * across supermarkets before drilling down.
 */
export function groupSearchHitsToProducts(
  hits: SearchHit[],
  sortMode: ProductSortMode = 'relevance'
): ProductGroup[] {
  const buckets = new Map<
    string,
    {
      hits: SearchHit[];
      bestScore: number;
    }
  >();

  for (const hit of hits) {
    const key = buildCanonicalKey(hit.product);
    const existing = buckets.get(key);
    if (existing) {
      existing.hits.push(hit);
      if (hit.score > existing.bestScore) existing.bestScore = hit.score;
    } else {
      buckets.set(key, { hits: [hit], bestScore: hit.score });
    }
  }

  const groups: ProductGroup[] = [];

  for (const [key, bucket] of buckets.entries()) {
    const allMatches = bucket.hits.map((h) => h.product);

    // Pick 1 best offer per supermarket (preferring in-stock, lowest price)
    const byStore = new Map<string, CatalogProduct>();
    for (const prod of allMatches) {
      const current = byStore.get(prod.s);
      if (!current) {
        byStore.set(prod.s, prod);
      } else {
        const betterStock = prod.k > current.k;
        const sameStockCheaper = prod.k === current.k && prod.p < current.p;
        if (betterStock || sameStockCheaper) {
          byStore.set(prod.s, prod);
        }
      }
    }

    const rawOffers = Array.from(byStore.values()).sort((a, b) => {
      if (b.k !== a.k) return b.k - a.k;
      return a.p - b.p;
    });

    if (rawOffers.length === 0) continue;

    // Guard against apples-to-oranges merges (e.g. 100g loose produce Rs. 93 vs 1kg bag Rs. 980 when pack label is missing)
    const offerClusters: CatalogProduct[][] = [];
    for (const offer of rawOffers) {
      const targetCluster = offerClusters.find((cluster) => {
        const refPrice = cluster[0].p;
        const ratio = Math.max(offer.p, refPrice) / Math.max(1, Math.min(offer.p, refPrice));
        return ratio <= 2.3;
      });
      if (targetCluster) {
        targetCluster.push(offer);
      } else {
        offerClusters.push([offer]);
      }
    }

    for (let cIdx = 0; cIdx < offerClusters.length; cIdx++) {
      const offers = offerClusters[cIdx];
      const clusterStores = new Set(offers.map((o) => o.s));
      const clusterMatches = allMatches.filter((m) => clusterStores.has(m.s));

      // Collect verified unique product images in priority order
      const imgCandidates = [...clusterMatches]
        .filter((m) => Boolean(m.img))
        .sort((a, b) => (IMG_PRIORITY[a.s] || 9) - (IMG_PRIORITY[b.s] || 9));
      const images: string[] = [];
      for (const c of imgCandidates) {
        if (c.img && !images.includes(c.img)) images.push(c.img);
      }

      // Pick cleanest title and pack label
      const preferredTitleSource =
        offers.find((o) => o.s === 'cargills' || o.s === 'glomark') || offers[0];
      const packLabel = offers.find((o) => o.q)?.q || '';
      const brand = offers.find((o) => o.b)?.b || '';
      const unitType = offers.find((o) => o.ut)?.ut || '';

      const prices = offers.map((o) => o.p);
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      const unitPrices = offers.filter((o) => o.u > 0).map((o) => o.u);
      const bestUnitPrice = unitPrices.length > 0 ? Math.min(...unitPrices) : 0;

      groups.push({
        id: cIdx === 0 ? key : `${key}::${offers[0].s}`,
        displayName: cleanDisplayTitle(preferredTitleSource.t, packLabel),
        brand,
        packLabel,
        unitType,
        images,
        offers,
        allMatches: clusterMatches,
        minPrice,
        maxPrice,
        bestUnitPrice,
        savingsLkr: Math.max(0, maxPrice - minPrice),
        storeCount: offers.length,
        lowestStoreId: offers[0].s,
        relevanceScore:
          bucket.bestScore + (offers.length > 1 ? Math.min(18, (offers.length - 1) * 7) : 0),
      });
    }
  }

  if (sortMode === 'price_low') {
    groups.sort((a, b) => a.minPrice - b.minPrice || b.storeCount - a.storeCount);
  } else if (sortMode === 'most_stores') {
    groups.sort((a, b) => b.storeCount - a.storeCount || b.relevanceScore - a.relevanceScore);
  } else {
    groups.sort((a, b) => b.relevanceScore - a.relevanceScore || a.minPrice - b.minPrice);
  }

  return groups;
}
