import React from 'react';
import { motion } from 'framer-motion';
import { Trash2, Plus, Minus, MapPin, ExternalLink, AlertCircle } from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { findNearestBranch } from '../data/branches';
import { calculateTripCost } from '../utils/liveData';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import { AnimatedPrice } from './AnimatedNumber';
import type {
  CalculatorTransport,
  FuelAndRideBenchmarks,
  LiveItem,
} from '../types/liveMarket';
import type { SupermarketId, UserLocation } from '../types/market';

export interface LiveBasketEntry {
  key: string;
  itemId: string;
  itemName: string;
  brand: string;
  rawTitle: string;
  packLabel: string;
  supermarketId: SupermarketId;
  shelfPrice: number;
  sourceUrl: string;
  qty: number;
}

interface LiveBasketTabProps {
  entries: LiveBasketEntry[];
  items: LiveItem[];
  liveSupermarkets: SupermarketId[];
  userLocation: UserLocation;
  transport: CalculatorTransport;
  benchmarks: FuelAndRideBenchmarks;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onOpenLocationModal: () => void;
  onQuickAddItem: (item: LiveItem) => void;
}

export const LiveBasketTab: React.FC<LiveBasketTabProps> = ({
  entries,
  items,
  liveSupermarkets,
  userLocation,
  transport,
  benchmarks,
  onUpdateQty,
  onRemove,
  onOpenLocationModal,
  onQuickAddItem,
}) => {
  // Compare total basket across live supermarkets for items each chain actually carries
  const storeTotals = liveSupermarkets
    .map((storeId) => {
      let goodsTotal = 0;
      let matchedCount = 0;
      let missingNames: string[] = [];

      for (const entry of entries) {
        const liveItem = items.find((i) => i.id === entry.itemId);
        if (!liveItem) continue;

        // First look for exact same brand at this store, then fallback to lowest verified listing of this item at this store
        const exactBrand = liveItem.listings
          .filter((l) => l.supermarketId === storeId && l.brand === entry.brand)
          .sort((a, b) => a.shelfPrice - b.shelfPrice)[0];

        const fallbackItem = liveItem.listings
          .filter((l) => l.supermarketId === storeId)
          .sort((a, b) => a.normalizedUnitPrice - b.normalizedUnitPrice)[0];

        const chosen = exactBrand || fallbackItem;
        if (chosen) {
          goodsTotal += chosen.shelfPrice * entry.qty;
          matchedCount += 1;
        } else {
          missingNames.push(entry.itemName);
        }
      }

      const nearest = findNearestBranch(storeId, userLocation.lat, userLocation.lng);
      const trip = calculateTripCost(nearest.km, transport, benchmarks);

      return {
        supermarketId: storeId,
        goodsTotal,
        travelCost: trip.travelCostLkr,
        grandTotal: goodsTotal + trip.travelCostLkr,
        matchedCount,
        missingNames,
        distanceKm: nearest.km,
        branchName: nearest.branch.branchName,
      };
    })
    .sort((a, b) => {
      // Prioritize stores that carry the most items in the user's basket, then lowest grand total
      if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount;
      return a.grandTotal - b.grandTotal;
    });

  const bestStore = storeTotals[0];
  const maxGrand = Math.max(1, ...storeTotals.map((s) => s.grandTotal));

  const quickSuggestions = items
    .filter((it) => it.listings.length > 0 && !entries.some((e) => e.itemId === it.id))
    .slice(0, 6);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
            Your Verified Basket
          </h1>
          <p className="text-base text-zinc-600 mt-1">
            Live supermarket totals plus round trip travel from {userLocation.label}
          </p>
        </div>

        <button
          onClick={onOpenLocationModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-medium text-zinc-800 cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-emerald-700" />
          <span>{userLocation.label}</span>
        </button>
      </div>

      {entries.length > 0 && bestStore && bestStore.matchedCount > 0 && (
        <div className="editorial-card rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-emerald-50/60 via-white to-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <SupermarketLogo id={bestStore.supermarketId} size="lg" />
            <div>
              <div className="text-sm font-semibold text-emerald-800">
                Best live one stop total near you
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-0.5">
                {SUPERMARKET_MAP[bestStore.supermarketId].name}
              </div>
              <div className="text-sm text-zinc-500 mt-0.5">
                {bestStore.branchName} ({bestStore.distanceKm} km)
              </div>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-sm text-zinc-500">
              {bestStore.matchedCount} of {entries.length} items verified
            </div>
            <div className="font-display text-4xl font-bold text-emerald-800 mt-0.5">
              <AnimatedPrice value={bestStore.grandTotal} />
            </div>
            <div className="text-sm text-zinc-500 mt-1">
              Goods {formatLkr(bestStore.goodsTotal)} + Travel {formatLkr(bestStore.travelCost)}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Basket List */}
        <div className="lg:col-span-5 editorial-card rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-zinc-900">
            Items in basket ({entries.length})
          </h2>

          {entries.length === 0 ? (
            <p className="py-8 text-base text-zinc-400 text-center">
              Your basket is empty. Add verified items from Prices or quick picks below.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {entries.map((entry) => (
                <div
                  key={entry.key}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-zinc-900 truncate">
                      {entry.rawTitle}
                    </div>
                    <div className="text-sm text-zinc-500 flex items-center gap-2">
                      <span>{entry.brand}</span>
                      <span>{entry.packLabel}</span>
                      <a
                        href={entry.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-800 hover:underline inline-flex items-center gap-0.5"
                      >
                        Verify
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center bg-zinc-100 rounded-xl p-1">
                      <button
                        onClick={() => onUpdateQty(entry.key, -1)}
                        className="p-1.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="text-sm font-semibold text-zinc-900 w-7 text-center tabular-nums">
                        {entry.qty}
                      </span>
                      <button
                        onClick={() => onUpdateQty(entry.key, 1)}
                        className="p-1.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      onClick={() => onRemove(entry.key)}
                      className="p-2 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {quickSuggestions.length > 0 && (
            <div className="pt-4 border-t border-zinc-100 space-y-2.5">
              <div className="text-sm font-medium text-zinc-500">Quick add verified essentials</div>
              <div className="flex flex-wrap gap-2">
                {quickSuggestions.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onQuickAddItem(g)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-50 hover:bg-zinc-900 hover:text-white text-zinc-800 border border-zinc-200 text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Store Total Comparison */}
        <div className="lg:col-span-7 editorial-card rounded-3xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-zinc-900">
            Live bill comparison across supermarkets
          </h2>

          <div className="space-y-4">
            {storeTotals.map((s) => {
              const store = SUPERMARKET_MAP[s.supermarketId];
              const pct = Math.max(8, Math.round((s.grandTotal / maxGrand) * 100));
              return (
                <div key={s.supermarketId} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <SupermarketLogo id={s.supermarketId} size="sm" />
                      <div className="min-w-0">
                        <div className="text-base font-semibold text-zinc-900">
                          {store.name}
                        </div>
                        <div className="text-sm text-zinc-500">
                          {s.distanceKm} km away ({formatLkr(s.travelCost)} travel)
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-display text-xl font-bold text-zinc-900 tabular-nums">
                        {formatLkr(s.grandTotal)}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {s.matchedCount} of {entries.length} items found
                      </div>
                    </div>
                  </div>

                  <div className="h-2.5 rounded-full bg-zinc-100 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.55 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: store.brandColor }}
                    />
                  </div>

                  {s.missingNames.length > 0 && (
                    <div className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Not listed online here: {s.missingNames.join(', ')}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
