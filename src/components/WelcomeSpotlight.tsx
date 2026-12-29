import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  ArrowRight,
  MapPin,
  Navigation,
  ShieldCheck,
  Plus,
  X,
  Compass,
  Loader2,
  Check,
  ShoppingBag,
} from 'lucide-react';
import { formatLkr } from '../utils/analytics';
import { semanticSearchCatalog } from '../utils/semanticSearch';
import { groupSearchHitsToProducts } from '../utils/productGrouper';
import { MilaLogo } from './MilaLogo';
import { SupermarketLogo } from './SupermarketLogo';
import { ProductVisual } from './ProductVisual';
import type {
  FullCatalogPayload,
  ProductGroup,
  ShoppingListItem,
} from '../types/catalog';
import type { UserLocation } from '../types/market';

interface WelcomeSpotlightProps {
  catalog: FullCatalogPayload;
  location: UserLocation;
  quickLocating: boolean;
  onQuickGPS: () => void;
  onOpenLocationModal: () => void;
  shoppingList: ShoppingListItem[];
  onAddGroup: (group: ProductGroup) => void;
  onInspectGroup: (group: ProductGroup, searchTerm: string) => void;
  onRemoveListItem: (id: string) => void;
  onStartCompare: (searchQuery: string) => void;
  onSkipToSite: () => void;
  onOpenNearby: () => void;
  verifiedLabel: string;
}

const STARTER_CHIPS = [
  'Fresh Milk',
  'Garlic',
  'Red Dhal',
  'Nadu Rice',
  'Eggs',
  'Coconut Oil',
  'Milo',
];

export const WelcomeSpotlight: React.FC<WelcomeSpotlightProps> = ({
  catalog,
  location,
  quickLocating,
  onQuickGPS,
  onOpenLocationModal,
  shoppingList,
  onAddGroup,
  onInspectGroup,
  onRemoveListItem,
  onStartCompare,
  onSkipToSite,
  onOpenNearby,
  verifiedLabel,
}) => {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const groupedSuggestions = useMemo(() => {
    if (!input.trim()) return [];
    const hits = semanticSearchCatalog(catalog.products, input, 80);
    return groupSearchHitsToProducts(hits, 'relevance').slice(0, 6);
  }, [catalog.products, input]);

  const selectedIds = useMemo(() => new Set(shoppingList.map((s) => s.id)), [shoppingList]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      onStartCompare(input.trim());
    } else if (shoppingList.length > 0) {
      onStartCompare(shoppingList[0].queryLabel);
    } else {
      onSkipToSite();
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 relative overflow-x-clip flex flex-col">
      {/* Subtle organic editorial dawn glow */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-[480px] -z-10"
        style={{
          background:
            'radial-gradient(60% 70% at 50% 0%, rgba(16, 185, 129, 0.08) 0%, rgba(251, 191, 36, 0.05) 45%, rgba(250, 250, 248, 0) 100%)',
        }}
      />

      {/* Ultra-Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 sm:px-8 h-20 flex items-center justify-between gap-4">
        <MilaLogo />

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={onOpenNearby}
            className="px-4 py-2 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm font-medium text-zinc-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Compass className="w-4 h-4 text-emerald-700" />
            <span className="hidden sm:inline">Supermarkets nearby</span>
            <span className="sm:hidden">Nearby</span>
          </button>

          <button
            onClick={onSkipToSite}
            className="px-3.5 sm:px-4 py-2 rounded-full text-sm font-semibold text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Open site
          </button>
        </div>
      </header>

      {/* Centered Spotlight Stage */}
      <main className="flex-1 flex flex-col items-center justify-center px-5 sm:px-8 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-2xl space-y-8"
        >
          {/* Editorial Headline */}
          <div className="text-center space-y-3.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-zinc-200/90 shadow-2xs text-sm text-zinc-600">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>
                <strong className="text-zinc-900">{catalog.totalProducts.toLocaleString()}</strong> live Sri Lankan products
              </span>
              <span className="hidden sm:inline text-zinc-400">{verifiedLabel}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold text-zinc-900 leading-[1.08]">
              Pick your products first. Compare stores next.
            </h1>

            <p className="text-base sm:text-lg text-zinc-500 max-w-xl mx-auto leading-relaxed">
              Search any grocery item to browse brands with real photos, compare prices across Sri Lankan supermarkets, calculate travel cost, or check online delivery including Celeste.
            </p>
          </div>

          {/* Visually Magnetic Floating Composer Box */}
          <form
            onSubmit={handleSubmit}
            className={`bg-white rounded-[28px] border transition-all duration-200 ${
              focused
                ? 'border-emerald-700/60 shadow-[0_20px_60px_-15px_rgba(6,78,59,0.16)] ring-4 ring-emerald-700/8'
                : 'border-zinc-200/90 shadow-[0_14px_45px_-16px_rgba(24,24,27,0.1)]'
            }`}
          >
            {/* Selected Products Cart Pill Tray */}
            <AnimatePresence initial={false}>
              {shoppingList.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-zinc-100"
                >
                  <div className="px-5 pt-4 pb-3 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-emerald-800 mr-1">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Cart
                    </span>
                    {shoppingList.map((item) => (
                      <motion.span
                        key={item.id}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-950"
                      >
                        <span className="w-6 h-6 rounded-full bg-white border border-emerald-100 overflow-hidden shrink-0">
                          <ProductVisual
                            images={item.referenceImg ? [item.referenceImg] : []}
                            alt={item.referenceTitle}
                            className="w-full h-full"
                            iconSize={14}
                          />
                        </span>
                        <span className="max-w-[175px] truncate">{item.referenceTitle}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveListItem(item.id)}
                          className="p-0.5 rounded-full hover:bg-emerald-200/70 text-emerald-800 cursor-pointer"
                          aria-label={`Remove ${item.referenceTitle}`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </motion.span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Search Input Row */}
            <div className="relative px-5 pt-4 pb-3">
              <div className="flex items-center gap-3.5">
                <Search className="w-6 h-6 text-zinc-400 shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setTimeout(() => setFocused(false), 180)}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    shoppingList.length > 0
                      ? 'Add another product (Garlic, Rice, Eggs, Sunlight)...'
                      : 'Search a product or brand (Fresh Milk, Ambewela, Parippu, Milo)...'
                  }
                  className="w-full py-2 text-lg sm:text-xl text-zinc-900 placeholder:text-zinc-400 bg-transparent focus:outline-none"
                />
                {input && (
                  <button
                    type="button"
                    onClick={() => setInput('')}
                    className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                    aria-label="Clear"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Product-First Visual Dropdown Inside Box */}
              <AnimatePresence>
                {groupedSuggestions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="mt-3 rounded-2xl border border-zinc-200/80 bg-[#FAFAF8] overflow-hidden divide-y divide-zinc-200/60"
                  >
                    {groupedSuggestions.map((group) => {
                      const isAdded = selectedIds.has(group.id);
                      const hasRange = group.storeCount >= 2 && group.maxPrice > group.minPrice;

                      return (
                        <div
                          key={group.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white transition-colors"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => onInspectGroup(group, input.trim())}
                            className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="w-12 h-12 rounded-xl bg-white border border-zinc-200/80 overflow-hidden shrink-0">
                              <ProductVisual
                                images={group.images}
                                alt={group.displayName}
                                className="w-full h-full"
                                iconSize={22}
                                eager={true}
                              />
                            </div>

                            <div className="min-w-0">
                              <div className="text-base font-semibold text-zinc-900 truncate">
                                {group.displayName}
                              </div>
                              <div className="text-xs sm:text-sm text-zinc-500 flex items-center gap-2 flex-wrap">
                                {group.brand && (
                                  <span className="font-semibold text-emerald-800">
                                    {group.brand}
                                  </span>
                                )}
                                <span>
                                  {group.storeCount}{' '}
                                  {group.storeCount === 1 ? 'supermarket' : 'supermarkets'}
                                </span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <div className="font-display text-lg font-bold text-emerald-800 tabular-nums leading-tight">
                                {formatLkr(group.minPrice)}
                              </div>
                              {hasRange && (
                                <div className="text-xs text-zinc-500 tabular-nums">
                                  to {formatLkr(group.maxPrice)}
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                onAddGroup(group);
                                setInput('');
                                inputRef.current?.focus();
                              }}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                isAdded
                                  ? 'bg-emerald-700 text-white'
                                  : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <Check className="w-3.5 h-3.5" /> Added
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" /> Cart
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quick Starter Pills */}
              {!input.trim() && (
                <div className="pt-3 flex flex-wrap items-center gap-2">
                  {STARTER_CHIPS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => onStartCompare(term)}
                      className="px-3.5 py-1.5 rounded-full bg-[#FAFAF8] hover:bg-zinc-900 hover:text-white border border-zinc-200/90 text-sm font-medium text-zinc-700 transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Box Action Footer */}
            <div className="px-5 py-3.5 bg-[#FAFAF8] border-t border-zinc-100 rounded-b-[28px] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenLocationModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-medium text-zinc-800 cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-emerald-700" />
                  <span>{location.label}</span>
                </button>

                <button
                  type="button"
                  onClick={onQuickGPS}
                  disabled={quickLocating}
                  className="p-2 rounded-full bg-white border border-zinc-200 hover:bg-emerald-50 text-emerald-800 transition-colors cursor-pointer"
                  title="Detect exact GPS location"
                  aria-label="Detect exact GPS location"
                >
                  {quickLocating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Navigation className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                {(shoppingList.length > 0 || input.trim().length > 0) && (
                  <button
                    type="button"
                    onClick={onSkipToSite}
                    className="px-4 py-2.5 rounded-full text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                  >
                    Browse all
                  </button>
                )}

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <span>
                    {shoppingList.length > 0
                      ? `Compare ${shoppingList.length} ${shoppingList.length === 1 ? 'item' : 'items'}`
                      : input.trim()
                      ? `Find "${input.trim()}"`
                      : 'Browse products'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>

          {/* Verified Supermarkets & Celeste Strip */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {catalog.liveSupermarkets.map((sId) => (
                <SupermarketLogo key={sId} id={sId} size="sm" />
              ))}
              <span className="inline-flex items-center justify-center w-20 h-10 p-1.5 rounded-lg bg-white border border-zinc-200/90 shadow-2xs">
                <img
                  src="./logos/celeste.png"
                  alt="Celeste Daily"
                  className="w-full h-full object-contain"
                />
              </span>
            </div>
            <p className="text-sm text-zinc-500 text-center">
              Live prices verified across Cargills, SPAR, Glomark, and Arpico plus online delivery options including Celeste Daily.
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
