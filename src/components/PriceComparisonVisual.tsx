import React from 'react';
import { motion } from 'framer-motion';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import type { SupermarketId } from '../types/market';

export interface StorePriceVisualItem {
  supermarketId: SupermarketId;
  productTitle: string;
  productPrice: number;
  unitPrice: number;
  unitType: string;
  distanceKm: number;
}

interface PriceComparisonVisualProps {
  queryLabel: string;
  stores: StorePriceVisualItem[];
  onSelectStore: (id: SupermarketId) => void;
}

/**
 * Effortless horizontal visual comparison showing exact verified product prices side by side.
 * Designed for 0.5-second visual comprehension without mental math.
 */
export const PriceComparisonVisual: React.FC<PriceComparisonVisualProps> = ({
  queryLabel,
  stores,
  onSelectStore,
}) => {
  if (stores.length < 2) return null;

  const prices = stores.map((s) => s.productPrice);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const savings = maxP - minP;
  const savingsPct = maxP > 0 ? Math.round((savings / maxP) * 100) : 0;

  return (
    <div className="editorial-card rounded-3xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
            Product price at a glance
          </h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Exact shelf price for {queryLabel} across live supermarkets (before travel)
          </p>
        </div>

        {savings > 0 && (
          <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900">
            Up to {formatLkr(savings)} ({savingsPct}%) cheaper
          </span>
        )}
      </div>

      <div className="space-y-3.5">
        {stores.map((row, idx) => {
          const store = SUPERMARKET_MAP[row.supermarketId];
          const isBest = row.productPrice === minP;
          const extra = row.productPrice - minP;
          const barPct = maxP > 0 ? Math.max(18, Math.round((row.productPrice / maxP) * 100)) : 50;

          return (
            <button
              key={row.supermarketId}
              type="button"
              onClick={() => onSelectStore(row.supermarketId)}
              className="w-full text-left group cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <SupermarketLogo id={row.supermarketId} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-semibold text-zinc-900 group-hover:text-emerald-800 transition-colors">
                        {store.name}
                      </span>
                      {isBest && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                          Lowest shelf price
                        </span>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-500 truncate">
                      {row.productTitle}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-display text-xl sm:text-2xl font-bold tabular-nums leading-none ${
                      isBest ? 'text-emerald-800' : 'text-zinc-900'
                    }`}
                  >
                    {formatLkr(row.productPrice)}
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 tabular-nums">
                    {extra > 0 ? `+${formatLkr(extra)} more` : `${row.distanceKm} km away`}
                  </div>
                </div>
              </div>

              {/* Clean Proportional Price Bar */}
              <div className="h-3 w-full rounded-full bg-zinc-100 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${barPct}%` }}
                  transition={{ duration: 0.55, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: isBest ? '#059669' : '#D4D4D8',
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
