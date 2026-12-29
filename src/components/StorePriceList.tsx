import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, MapPin, Plus, Check, Truck, TrendingDown, TrendingUp } from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import { AnimatedPrice } from './AnimatedNumber';
import type {
  GroceryItem,
  StorePriceSnapshot,
  SupermarketId,
  TravelMode,
} from '../types/market';

interface StorePriceListProps {
  item: GroceryItem;
  snapshots: StorePriceSnapshot[];
  packLabel: string;
  travelMode: TravelMode;
  sortByNetCost: boolean;
  onToggleSortByNetCost: () => void;
  onAddToBasket: (itemId: string) => void;
  inBasket: boolean;
}

export const StorePriceList: React.FC<StorePriceListProps> = ({
  item,
  snapshots,
  packLabel,
  travelMode,
  sortByNetCost,
  onToggleSortByNetCost,
  onAddToBasket,
  inBasket,
}) => {
  const [expandedId, setExpandedId] = useState<SupermarketId | null>(null);

  const lowestPrice = snapshots.length > 0 ? Math.min(...snapshots.map((s) => s.packPrice)) : 0;

  const sorted = [...snapshots].sort((a, b) =>
    sortByNetCost ? a.netEffectiveCost - b.netEffectiveCost : a.packPrice - b.packPrice
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-2xl font-bold text-zinc-900">
            Today across 7 supermarkets
          </h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Tap any store to see branch details and travel cost
          </p>
        </div>

        <button
          onClick={onToggleSortByNetCost}
          className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
            sortByNetCost
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
          }`}
        >
          {sortByNetCost ? 'Sorted with travel cost' : 'Include travel cost'}
        </button>
      </div>

      <div className="editorial-card rounded-3xl overflow-hidden divide-y divide-zinc-100">
        {sorted.map((snap, idx) => {
          const store = SUPERMARKET_MAP[snap.supermarketId];
          const isLowest = snap.packPrice === lowestPrice;
          const isExpanded = expandedId === snap.supermarketId;
          const diff = snap.packPrice - lowestPrice;

          return (
            <motion.div
              key={snap.supermarketId}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: idx * 0.03 }}
              className="bg-white"
            >
              <button
                type="button"
                onClick={() =>
                  setExpandedId(isExpanded ? null : snap.supermarketId)
                }
                className="w-full px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
              >
                {/* Left: Real Logo + Name + Distance */}
                <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                  <SupermarketLogo id={snap.supermarketId} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base sm:text-lg font-semibold text-zinc-900 leading-snug">
                        {store.name}
                      </span>
                      {isLowest && (
                        <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Lowest
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-zinc-500 mt-0.5 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="tabular-nums font-medium text-zinc-700 whitespace-nowrap">
                        {snap.distanceKm} km
                      </span>
                      {isLowest && (
                        <span className="sm:hidden px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Lowest
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Large Readable Price + Expand Arrow */}
                <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                  <div className="text-right">
                    <div className="font-display text-xl sm:text-[26px] font-bold text-zinc-900 leading-none">
                      <AnimatedPrice
                        value={sortByNetCost ? snap.netEffectiveCost : snap.packPrice}
                      />
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-500 mt-1 tabular-nums">
                      {sortByNetCost && snap.travelCostLkr > 0
                        ? `Shelf ${formatLkr(snap.packPrice)}`
                        : diff > 0
                        ? `+${formatLkr(diff)}`
                        : packLabel}
                    </div>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 sm:w-5 sm:h-5 text-zinc-400 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180 text-zinc-700' : ''
                    }`}
                  />
                </div>
              </button>

              {/* Progressive Disclosure Details Drawer */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden bg-[#FAFAF8] border-t border-zinc-100"
                  >
                    <div className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5 text-sm text-zinc-600">
                        <div>
                          <span className="text-zinc-400">Nearest branch </span>
                          <strong className="font-semibold text-zinc-900">
                            {snap.branchName}
                          </strong>
                        </div>
                        <div>
                          <span className="text-zinc-400">Pack on shelf </span>
                          <span className="text-zinc-800">
                            {snap.brandVariant} ({packLabel})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              snap.weekChangePct <= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {snap.weekChangePct <= 0 ? (
                              <TrendingDown className="w-4 h-4" />
                            ) : (
                              <TrendingUp className="w-4 h-4" />
                            )}
                            {snap.weekChangePct > 0
                              ? `Up ${snap.weekChangePct}% this week`
                              : `Down ${Math.abs(snap.weekChangePct)}% this week`}
                          </span>

                          {travelMode !== 'walk' && (
                            <span className="text-zinc-600">
                              Estimated travel {formatLkr(snap.travelCostLkr)}
                            </span>
                          )}

                          {store.deliveryAvailable && (
                            <span className="inline-flex items-center gap-1 text-zinc-500">
                              <Truck className="w-4 h-4" />
                              Delivery available
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddToBasket(item.id)}
                        className={`px-4 py-2.5 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                          inBasket
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                        }`}
                      >
                        {inBasket ? (
                          <>
                            <Check className="w-4 h-4" />
                            In your basket
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4" />
                            Add to basket
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
