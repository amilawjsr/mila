import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Trash2, Plus, Minus, MapPin } from 'lucide-react';
import { GROCERY_ITEMS, ITEM_MAP } from '../data/items';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { evaluateUserBasket, formatLkr, getPackOption } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import { AnimatedPrice } from './AnimatedNumber';
import type { BasketEntry, TravelMode, UserLocation } from '../types/market';

interface BasketOptimizerTabProps {
  entries: BasketEntry[];
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemove: (itemId: string) => void;
  onAddQuickItem: (itemId: string) => void;
  location: UserLocation;
  travelMode: TravelMode;
  onOpenLocationModal: () => void;
}

export const BasketOptimizerTab: React.FC<BasketOptimizerTabProps> = ({
  entries,
  onUpdateQty,
  onRemove,
  onAddQuickItem,
  location,
  travelMode,
  onOpenLocationModal,
}) => {
  const result = useMemo(
    () => evaluateUserBasket(entries, location, travelMode),
    [entries, location, travelMode]
  );

  const bestSingle = result.stores[0];
  const worstSingle = result.stores[result.stores.length - 1];
  const oneStopSavings =
    bestSingle && worstSingle ? worstSingle.grandTotal - bestSingle.grandTotal : 0;

  const quickAddCandidates = GROCERY_ITEMS.filter(
    (g) => !entries.some((e) => e.itemId === g.id)
  ).slice(0, 6);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
            Your Smart Basket
          </h1>
          <p className="text-base text-zinc-600 mt-1">
            Compare your full grocery bill near {location.label}
          </p>
        </div>

        <button
          onClick={onOpenLocationModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-medium text-zinc-800 cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-emerald-700" />
          <span>{location.label}</span>
        </button>
      </div>

      {/* Winner Banner */}
      {bestSingle && entries.length > 0 && (
        <div className="editorial-card rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-emerald-50/60 via-white to-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <SupermarketLogo id={bestSingle.supermarketId} size="lg" />
            <div>
              <div className="text-sm font-semibold text-emerald-800">
                Best one stop store near you
              </div>
              <div className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-0.5">
                {SUPERMARKET_MAP[bestSingle.supermarketId].name}
              </div>
              <div className="text-sm text-zinc-500 mt-0.5">
                {bestSingle.branchName} ({bestSingle.distanceKm} km away)
              </div>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-sm text-zinc-500">
              {travelMode === 'walk' ? 'Total bill' : 'Total with travel'}
            </div>
            <div className="font-display text-4xl font-bold text-emerald-800 mt-0.5">
              <AnimatedPrice value={bestSingle.grandTotal} />
            </div>
            {oneStopSavings > 0 && (
              <div className="text-sm font-medium text-emerald-700 mt-1">
                Saves {formatLkr(oneStopSavings)} compared to the highest chain
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Basket Items */}
        <div className="lg:col-span-5 editorial-card rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-zinc-900">
            Items ({entries.length})
          </h2>

          {entries.length === 0 ? (
            <p className="py-8 text-base text-zinc-400 text-center">
              Your basket is empty. Add items below to compare bills.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {entries.map((entry) => {
                const item = ITEM_MAP[entry.itemId];
                if (!item) return null;
                const pack = getPackOption(item, entry.packId);
                return (
                  <div
                    key={entry.itemId}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-zinc-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-sm text-zinc-500">{pack.label}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center bg-zinc-100 rounded-xl p-1">
                        <button
                          onClick={() => onUpdateQty(entry.itemId, -1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-semibold text-zinc-900 w-7 text-center tabular-nums">
                          {entry.qty}
                        </span>
                        <button
                          onClick={() => onUpdateQty(entry.itemId, 1)}
                          className="p-1.5 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        onClick={() => onRemove(entry.itemId)}
                        className="p-2 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {quickAddCandidates.length > 0 && (
            <div className="pt-4 border-t border-zinc-100 space-y-2.5">
              <div className="text-sm font-medium text-zinc-500">Quick add</div>
              <div className="flex flex-wrap gap-2">
                {quickAddCandidates.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onAddQuickItem(g.id)}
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

        {/* Right: All Stores Bill Comparison */}
        <div className="lg:col-span-7 editorial-card rounded-3xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-zinc-900">
            Total bill at every chain
          </h2>

          <div className="space-y-4">
            {result.stores.map((s, idx) => {
              const store = SUPERMARKET_MAP[s.supermarketId];
              const maxGrand = worstSingle?.grandTotal || 1;
              const pctWidth = Math.round((s.grandTotal / maxGrand) * 100);
              const extra = bestSingle ? s.grandTotal - bestSingle.grandTotal : 0;

              return (
                <div key={s.supermarketId} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <SupermarketLogo id={s.supermarketId} size="sm" />
                      <div className="min-w-0">
                        <div className="text-base font-semibold text-zinc-900 truncate">
                          {store.name}
                        </div>
                        <div className="text-sm text-zinc-500">
                          {s.distanceKm} km away
                          {s.travelCost > 0 ? ` (${formatLkr(s.travelCost)} travel)` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-display text-xl font-bold text-zinc-900 tabular-nums">
                        {formatLkr(s.grandTotal)}
                      </div>
                      {extra > 0 && (
                        <div className="text-sm text-zinc-400 tabular-nums">
                          +{formatLkr(extra)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pctWidth}%` }}
                      transition={{ duration: 0.6, delay: idx * 0.04 }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: store.brandColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
