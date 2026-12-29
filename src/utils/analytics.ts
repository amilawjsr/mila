import { GROCERY_ITEMS, ITEM_MAP } from '../data/items';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { findNearestBranch, TRAVEL_MODES } from '../data/branches';
import type {
  BasketEntry,
  BuyDecision,
  GroceryItem,
  HistoryPoint,
  PackOption,
  StorePriceSnapshot,
  SupermarketId,
  TimeRange,
  TravelMode,
  UserLocation,
} from '../types/market';

const REFERENCE_DATE = new Date('2026-12-29T09:00:00+05:30');

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function roundToFive(n: number): number {
  if (n < 100) return Math.round(n);
  return Math.round(n / 5) * 5;
}

export function formatLkr(amount: number): string {
  const formatted = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
  return `Rs. ${formatted}`;
}

export function getPackOption(item: GroceryItem, packId?: string): PackOption {
  const id = packId || item.defaultPackId;
  return item.packOptions.find((p) => p.id === id) || item.packOptions[0];
}

export function computeDailyUnitPrice(
  item: GroceryItem,
  supermarketId: SupermarketId,
  dayOffset: number
): number {
  const store = SUPERMARKET_MAP[supermarketId];
  const adj = item.storeAdjustments[supermarketId];
  const storeFactor = adj?.factor ?? store.priceTier;

  const t = dayOffset;
  const annualWave = Math.sin((t / 365) * Math.PI * 2 + item.seasonalPhase) * item.volatility * 0.65;
  const mediumWave = Math.cos((t / 48) * Math.PI * 2 + item.seasonalPhase * 1.7) * item.volatility * 0.35;
  const shortRipple =
    Math.sin((t / 13) * Math.PI * 2 + hashString(item.id + supermarketId) * 6.28) *
    (item.volatility * 0.14);

  const clampedTrendDays = Math.max(-60, Math.min(20, t));
  const trendComponent = (clampedTrendDays / 30) * item.trendSlope;

  const storeNoise =
    (hashString(`${item.id}-${supermarketId}-${Math.floor((t + 400) / 4)}`) - 0.5) *
    (item.volatility * 0.16);

  const zeroBaseline =
    Math.sin(item.seasonalPhase) * item.volatility * 0.65 +
    Math.cos(item.seasonalPhase * 1.7) * item.volatility * 0.35 +
    Math.sin(hashString(item.id + supermarketId) * 6.28) * (item.volatility * 0.14);

  const delta = annualWave + mediumWave + shortRipple + trendComponent + storeNoise - zeroBaseline;
  const raw = item.basePriceLkr * storeFactor * (1 + delta);

  return Math.max(Math.round(item.basePriceLkr * 0.55), roundToFive(raw));
}

export function getStoreSnapshots(
  item: GroceryItem,
  packId: string,
  location: UserLocation,
  travelMode: TravelMode
): StorePriceSnapshot[] {
  const pack = getPackOption(item, packId);
  const mode = TRAVEL_MODES.find((m) => m.id === travelMode) || TRAVEL_MODES[0];

  return SUPERMARKETS.map((store) => {
    const unitToday = computeDailyUnitPrice(item, store.id, 0);
    const unitWeekAgo = computeDailyUnitPrice(item, store.id, -7);

    const packPrice = roundToFive(unitToday * pack.multiplier * pack.unitFactor);
    const weekChangePct = Number((((unitToday - unitWeekAgo) / unitWeekAgo) * 100).toFixed(1));

    const nearest = findNearestBranch(store.id, location.lat, location.lng);
    const travelCostLkr = Math.round(nearest.km * 2 * mode.costPerKmLkr);
    const adj = item.storeAdjustments[store.id];
    const updatedMinsAgo = Math.round(10 + hashString(item.id + store.id) * 40);

    return {
      supermarketId: store.id,
      packPrice,
      unitPrice: unitToday,
      weekChangePct,
      promoLabel: adj?.promoLabel,
      brandVariant: adj?.brandVariant || `${store.shortName} Standard`,
      updatedMinsAgo,
      distanceKm: nearest.km,
      branchName: nearest.branch.branchName,
      travelCostLkr,
      netEffectiveCost: packPrice + travelCostLkr,
    };
  }).sort((a, b) => a.packPrice - b.packPrice);
}

const RANGE_DAYS: Record<TimeRange, number> = {
  '7D': 7,
  '30D': 30,
  '90D': 90,
  '6M': 180,
  '1Y': 365,
};

function formatShortDate(d: Date, includeYear = false): string {
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: '2-digit' } : {}),
  });
}

export function buildItemHistoryAndForecast(
  item: GroceryItem,
  packId: string,
  range: TimeRange,
  includeForecast = true
): HistoryPoint[] {
  const pack = getPackOption(item, packId);
  const totalDays = RANGE_DAYS[range];
  const step = totalDays <= 30 ? 1 : totalDays <= 90 ? 2 : totalDays <= 180 ? 4 : 7;

  const points: HistoryPoint[] = [];
  const scale = pack.multiplier * pack.unitFactor;

  for (let offset = -totalDays; offset <= 0; offset += step) {
    const d = new Date(REFERENCE_DATE);
    d.setDate(d.getDate() + offset);

    const point: HistoryPoint = {
      date: d.toISOString().slice(0, 10),
      label: formatShortDate(d, range === '1Y'),
      isForecast: false,
      marketAvg: 0,
    };

    let sumRetail = 0;
    for (const store of SUPERMARKETS) {
      const price = roundToFive(computeDailyUnitPrice(item, store.id, offset) * scale);
      point[store.id] = price;
      sumRetail += price;
    }
    point.marketAvg = Math.round(sumRetail / SUPERMARKETS.length);
    points.push(point);
  }

  const last = points[points.length - 1];
  if (!last || last.date !== REFERENCE_DATE.toISOString().slice(0, 10)) {
    const d = new Date(REFERENCE_DATE);
    const point: HistoryPoint = {
      date: d.toISOString().slice(0, 10),
      label: 'Today',
      isForecast: false,
      marketAvg: 0,
    };
    let sumRetail = 0;
    for (const store of SUPERMARKETS) {
      const price = roundToFive(computeDailyUnitPrice(item, store.id, 0) * scale);
      point[store.id] = price;
      sumRetail += price;
    }
    point.marketAvg = Math.round(sumRetail / SUPERMARKETS.length);
    points.push(point);
  } else {
    last.label = 'Today';
  }

  if (includeForecast) {
    const todayPoint = points[points.length - 1];
    todayPoint.forecastMid = todayPoint.marketAvg;
    todayPoint.forecastLow = todayPoint.marketAvg;
    todayPoint.forecastHigh = todayPoint.marketAvg;

    const forecastSteps = range === '7D' ? [2, 4, 7] : [3, 7, 10, 14];
    for (const fwd of forecastSteps) {
      const d = new Date(REFERENCE_DATE);
      d.setDate(d.getDate() + fwd);

      let sumRetail = 0;
      for (const store of SUPERMARKETS) {
        sumRetail += roundToFive(computeDailyUnitPrice(item, store.id, fwd) * scale);
      }
      const mid = Math.round(sumRetail / SUPERMARKETS.length);
      const spread = Math.max(
        Math.round(mid * 0.015),
        Math.round(mid * item.volatility * 0.32 * Math.sqrt(fwd / 14))
      );

      points.push({
        date: d.toISOString().slice(0, 10),
        label: `+${fwd}d`,
        isForecast: true,
        marketAvg: mid,
        forecastMid: mid,
        forecastLow: Math.max(10, mid - spread),
        forecastHigh: mid + spread,
      });
    }
  }

  return points;
}

export function computeBuyDecision(item: GroceryItem, packId: string): BuyDecision {
  const pack = getPackOption(item, packId);
  const scale = pack.multiplier * pack.unitFactor;

  const avgAt = (offset: number) => {
    const sum = SUPERMARKETS.reduce(
      (acc, s) => acc + computeDailyUnitPrice(item, s.id, offset) * scale,
      0
    );
    return sum / SUPERMARKETS.length;
  };

  const todayPrice = avgAt(0);
  const prices90d: number[] = [];
  for (let i = -90; i <= 0; i += 2) {
    prices90d.push(avgAt(i));
  }
  const min90 = Math.min(...prices90d);
  const max90 = Math.max(...prices90d);
  const span = Math.max(1, max90 - min90);
  const percentile90d = Math.round(Math.min(100, Math.max(0, ((todayPrice - min90) / span) * 100)));

  const forecast14d = avgAt(14);
  const predicted14dPct = Number((((forecast14d - todayPrice) / todayPrice) * 100).toFixed(1));
  const predicted14dPrice = roundToFive(forecast14d);
  const confidencePct = Math.round(Math.max(72, Math.min(94, 95 - item.volatility * 85)));

  let code: BuyDecision['code'];
  let shortTag: string;
  let headline: string;
  let subline: string;
  let bestAction: string;

  if (percentile90d <= 28 && predicted14dPct >= -1) {
    code = 'STRONG_BUY';
    shortTag = 'Great time to buy';
    headline = 'Strong time to buy';
    subline = `Near 90 day lows with prices likely to ${
      predicted14dPct > 0 ? `rise ${predicted14dPct}%` : 'stay steady'
    } over the next two weeks.`;
    bestAction = 'Stock up for the next two or three weeks at the lowest chain today.';
  } else if (percentile90d <= 48 || predicted14dPct >= 3.0) {
    code = 'GOOD_BUY';
    shortTag = 'Good time to buy';
    headline = 'Good time to buy';
    subline =
      predicted14dPct >= 3
        ? `Expected to climb around ${predicted14dPct}% over the next fortnight. Buying now locks in savings.`
        : 'Trading below its 90 day midpoint across Sri Lankan supermarkets.';
    bestAction = 'Buy your usual weekly amount today before prices edge higher.';
  } else if (percentile90d <= 72 && predicted14dPct > -3.0) {
    code = 'FAIR';
    shortTag = 'Fair price';
    headline = 'Fair everyday price';
    subline = `Sitting close to seasonal norms with mild ${
      predicted14dPct >= 0 ? `+${predicted14dPct}%` : `${predicted14dPct}%`
    } movement expected.`;
    bestAction = 'Buy what you need this week and pick the top ranked chain to beat the average.';
  } else {
    code = 'WAIT';
    shortTag = 'Buy lightly';
    headline = 'Prices are elevated';
    subline =
      predicted14dPct < 0
        ? `Currently near 90 day highs. Our forecast points to a ${Math.abs(predicted14dPct)}% dip within two weeks.`
        : 'Short term supply tightness is keeping shelf prices high right now.';
    bestAction = 'Pick up a smaller pack for immediate cooking and wait for rates to soften.';
  }

  const drivers = [
    item.marketNote,
    `90 day supermarket range sits between ${formatLkr(min90)} and ${formatLkr(max90)} for ${pack.label}.`,
    `Primary source is ${item.origin}.`,
  ];

  return {
    code,
    shortTag,
    headline,
    subline,
    percentile90d,
    predicted14dPct,
    predicted14dPrice,
    confidencePct,
    bestAction,
    drivers,
  };
}

export interface SupermarketIndexRow {
  supermarketId: SupermarketId;
  todayTotal: number;
  monthChangePct: number;
  vsAveragePct: number;
}

export function computeMarketWideBasketIndex(): {
  rows: SupermarketIndexRow[];
  history: Array<Record<string, number | string>>;
  basketItemCount: number;
} {
  const essentialItems = GROCERY_ITEMS.filter((i) => (i.essentialBasketQty ?? 0) > 0);

  const basketTotalAt = (storeId: SupermarketId, dayOffset: number) =>
    Math.round(
      essentialItems.reduce(
        (sum, item) =>
          sum + computeDailyUnitPrice(item, storeId, dayOffset) * (item.essentialBasketQty || 1),
        0
      )
    );

  const todayTotals = SUPERMARKETS.map((s) => ({
    id: s.id,
    today: basketTotalAt(s.id, 0),
    monthAgo: basketTotalAt(s.id, -30),
  }));

  const meanToday = todayTotals.reduce((acc, r) => acc + r.today, 0) / todayTotals.length;

  const rows: SupermarketIndexRow[] = todayTotals
    .map((r) => ({
      supermarketId: r.id,
      todayTotal: r.today,
      monthChangePct: Number((((r.today - r.monthAgo) / r.monthAgo) * 100).toFixed(1)),
      vsAveragePct: Number((((r.today - meanToday) / meanToday) * 100).toFixed(1)),
    }))
    .sort((a, b) => a.todayTotal - b.todayTotal);

  const history: Array<Record<string, number | string>> = [];
  for (let offset = -90; offset <= 0; offset += 6) {
    const d = new Date(REFERENCE_DATE);
    d.setDate(d.getDate() + offset);
    const pt: Record<string, number | string> = {
      label: offset === 0 ? 'Today' : formatShortDate(d),
    };
    for (const s of SUPERMARKETS) {
      pt[s.id] = basketTotalAt(s.id, offset);
    }
    history.push(pt);
  }

  return { rows, history, basketItemCount: essentialItems.length };
}

export interface MarketMover {
  item: GroceryItem;
  weekChangePct: number;
  cheapestStore: SupermarketId;
  cheapestPrice: number;
}

export function computeMarketMovers(): { drops: MarketMover[]; rises: MarketMover[] } {
  const all: MarketMover[] = GROCERY_ITEMS.map((item) => {
    const todayPrices = SUPERMARKETS.map((s) => ({
      id: s.id,
      p: computeDailyUnitPrice(item, s.id, 0),
    }));
    const weekPrices = SUPERMARKETS.map((s) => computeDailyUnitPrice(item, s.id, -7));

    const todayAvg = todayPrices.reduce((a, b) => a + b.p, 0) / todayPrices.length;
    const weekAvg = weekPrices.reduce((a, b) => a + b, 0) / weekPrices.length;
    const weekChangePct = Number((((todayAvg - weekAvg) / weekAvg) * 100).toFixed(1));

    todayPrices.sort((a, b) => a.p - b.p);

    return {
      item,
      weekChangePct,
      cheapestStore: todayPrices[0].id,
      cheapestPrice: todayPrices[0].p,
    };
  });

  const drops = [...all].sort((a, b) => a.weekChangePct - b.weekChangePct).slice(0, 5);
  const rises = [...all].sort((a, b) => b.weekChangePct - a.weekChangePct).slice(0, 5);

  return { drops, rises };
}

export interface BasketStoreComparison {
  supermarketId: SupermarketId;
  subtotal: number;
  travelCost: number;
  grandTotal: number;
  distanceKm: number;
  branchName: string;
}

export function evaluateUserBasket(
  entries: BasketEntry[],
  location: UserLocation,
  travelMode: TravelMode
): {
  stores: BasketStoreComparison[];
  splitOptimalTotal: number;
} {
  const mode = TRAVEL_MODES.find((m) => m.id === travelMode) || TRAVEL_MODES[0];

  const stores: BasketStoreComparison[] = SUPERMARKETS.map((store) => {
    let subtotal = 0;

    for (const entry of entries) {
      const item = ITEM_MAP[entry.itemId];
      if (!item) continue;
      const pack = getPackOption(item, entry.packId);
      const unit = computeDailyUnitPrice(item, store.id, 0);
      subtotal += roundToFive(unit * pack.multiplier * pack.unitFactor) * entry.qty;
    }

    const nearest = findNearestBranch(store.id, location.lat, location.lng);
    const travelCost = Math.round(nearest.km * 2 * mode.costPerKmLkr);

    return {
      supermarketId: store.id,
      subtotal,
      travelCost,
      grandTotal: subtotal + travelCost,
      distanceKm: nearest.km,
      branchName: nearest.branch.branchName,
    };
  }).sort((a, b) => a.grandTotal - b.grandTotal);

  let splitOptimalTotal = 0;
  for (const entry of entries) {
    const item = ITEM_MAP[entry.itemId];
    if (!item) continue;
    const pack = getPackOption(item, entry.packId);
    let bestPrice = Infinity;
    for (const s of SUPERMARKETS) {
      const unit = computeDailyUnitPrice(item, s.id, 0);
      const line = roundToFive(unit * pack.multiplier * pack.unitFactor) * entry.qty;
      if (line < bestPrice) bestPrice = line;
    }
    splitOptimalTotal += bestPrice;
  }

  return { stores, splitOptimalTotal };
}
