import React from 'react';
import { motion } from 'framer-motion';
import { Plus, Check, ArrowUpRight, Store } from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { ProductVisual } from './ProductVisual';
import { SupermarketLogo } from './SupermarketLogo';
import type { ProductGroup } from '../types/catalog';

interface ProductCardProps {
  group: ProductGroup;
  cartQty: number;
  onSelect: (group: ProductGroup) => void;
  onQuickAdd: (group: ProductGroup) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  group,
  cartQty,
  onSelect,
  onQuickAdd,
}) => {
  const lowestStore = SUPERMARKET_MAP[group.lowestStoreId];
  const hasRange = group.storeCount >= 2 && group.maxPrice > group.minPrice;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      onClick={() => onSelect(group)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(group);
        }
      }}
      className="group editorial-card rounded-3xl overflow-hidden flex flex-col text-left cursor-pointer hover:border-emerald-700/45 hover:shadow-[0_14px_36px_-14px_rgba(6,78,59,0.16)] transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-emerald-700/15"
    >
      {/* Visual Product Photo Stage */}
      <div className="relative h-44 sm:h-48 w-full bg-white border-b border-zinc-100 flex items-center justify-center p-3">
        <ProductVisual
          images={group.images}
          alt={group.displayName}
          variant="thumb"
          className="w-full h-full rounded-2xl"
          iconSize={44}
        />

        {/* Pack Size Pill */}
        {group.packLabel && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-zinc-200/90 text-xs font-semibold text-zinc-700 shadow-2xs">
            {group.packLabel}
          </span>
        )}

        {/* Store Count Pill */}
        <span
          className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 shadow-2xs ${
            group.storeCount >= 2
              ? 'bg-emerald-900 text-white'
              : 'bg-zinc-100 text-zinc-700 border border-zinc-200/80'
          }`}
        >
          <Store className="w-3 h-3" />
          {group.storeCount} {group.storeCount === 1 ? 'store' : 'stores'}
        </span>
      </div>

      {/* Product Details & Price Range */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          {group.brand && (
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              {group.brand}
            </div>
          )}
          <h3 className="text-base sm:text-lg font-semibold text-zinc-900 leading-snug line-clamp-2 group-hover:text-emerald-950 transition-colors">
            {group.displayName}
          </h3>
        </div>

        <div className="space-y-3">
          {/* Lowest to Highest Price Block */}
          <div className="space-y-1">
            <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
              <span className="font-display text-2xl sm:text-[26px] font-bold text-emerald-800 tabular-nums leading-none">
                {formatLkr(group.minPrice)}
              </span>
              {hasRange && (
                <span className="text-sm font-medium text-zinc-500 tabular-nums">
                  to {formatLkr(group.maxPrice)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
              <span className="truncate">
                Lowest at <strong className="text-zinc-800">{lowestStore.shortName}</strong>
              </span>
              {group.savingsLkr >= 10 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold whitespace-nowrap shrink-0">
                  Save {formatLkr(group.savingsLkr)}
                </span>
              )}
            </div>
          </div>

          {/* Mini Store Logos Strip */}
          <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-100">
            <div className="flex items-center gap-1.5 overflow-hidden">
              {group.offers.slice(0, 4).map((offer) => (
                <div
                  key={offer.s}
                  title={`${SUPERMARKET_MAP[offer.s].shortName} ${formatLkr(offer.p)}`}
                  className={`rounded-lg p-0.5 border ${
                    offer.s === group.lowestStoreId
                      ? 'border-emerald-300 bg-emerald-50/40'
                      : 'border-zinc-200/80 bg-white'
                  }`}
                >
                  <SupermarketLogo id={offer.s} size="xs" />
                </div>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickAdd(group);
                }}
                className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  cartQty > 0
                    ? 'bg-emerald-800 text-white hover:bg-emerald-900'
                    : 'bg-zinc-900 text-white hover:bg-zinc-800'
                }`}
              >
                {cartQty > 0 ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    In cart ({cartQty})
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Cart
                  </>
                )}
              </button>

              <span
                className="p-1.5 rounded-full bg-zinc-100 text-zinc-600 group-hover:bg-emerald-100 group-hover:text-emerald-900 transition-colors"
                aria-hidden="true"
              >
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
