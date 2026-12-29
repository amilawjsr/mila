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
} from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { semanticSearchCatalog } from '../utils/semanticSearch';
import { MilaLogo } from './MilaLogo';
import { SupermarketLogo } from './SupermarketLogo';
import type {
  CatalogProduct,
  FullCatalogPayload,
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
  onAddProduct: (prod: CatalogProduct) => void;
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
  onAddProduct,
  onRemoveListItem,
  onStartCompare,
  onSkipToSite,
  onOpenNearby,
  verifiedLabel,
}) => {
  const [input, setInput] = useState('');
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(() => {
    if (!input.trim()) return [];
    const hits = semanticSearchCatalog(catalog.products, input, 32);
    // Surface up to 6 distinct crisp product matches across supermarkets
    const picked: Array<{ prod: CatalogProduct; lowestAcross: number; storesCount: number }> = [];
    const seenTitle = new Set<string>();
    for (const h of hits) {
      const norm = h.product.t.toLowerCase();
      if (seenTitle.has(norm)) continue;
      seenTitle.add(norm);
      picked.push({
        prod: h.product,
        lowestAcross: h.product.p,
        storesCount: 1,
      });
      if (picked.length >= 6) break;
    }
    return picked;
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
                <strong className="text-zinc-900">{catalog.totalProducts.toLocaleString()}</strong> live Sri Lankan prices
              </span>
              <span className="hidden sm:inline text-zinc-400">({verifiedLabel})</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold text-zinc-900 leading-[1.08]">
              Know the real price before you go.
            </h1>

            <p className="text-base sm:text-lg text-zinc-500 max-w-xl mx-auto leading-relaxed">
              Add one product or build your whole shopping list below to compare live supermarket prices, road routes, and delivery costs.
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
            {/* Selected Products Pill Tray */}
            <AnimatePresence initial={false}>
              {shoppingList.length > 0 && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-zinc-100"
                >
                  <div className="px-5 pt-4 pb-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mr-1">
                      Selected
                    </span>
                    {shoppingList.map((item) => (
                      <motion.span
                        key={item.id}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-950"
                      >
                        <span className="max-w-[185px] truncate">{item.referenceTitle}</span>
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

              {/* Instant Multi-Pick Dropdown Inside Box */}
              <AnimatePresence>
                {suggestions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="mt-3 rounded-2xl border border-zinc-200/80 bg-[#FAFAF8] overflow-hidden divide-y divide-zinc-200/60"
                  >
                    {suggestions.map(({ prod }, idx) => {
                      const pid = `${prod.b || 'any'}::${prod.t.toLowerCase()}`;
                      const isAdded = selectedIds.has(pid);
                      const store = SUPERMARKET_MAP[prod.s];
                      return (
                        <div
                          key={`${prod.s}-${prod.t}-${idx}`}
                          className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white transition-colors"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              onAddProduct(prod);
                              setInput('');
                              inputRef.current?.focus();
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <SupermarketLogo id={prod.s} size="sm" />
                            <div className="min-w-0">
                              <div className="text-base font-semibold text-zinc-900 truncate">
                                {prod.t}
                              </div>
                              <div className="text-xs sm:text-sm text-zinc-500">
                                {store.shortName} {prod.q ? `(${prod.q})` : ''}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-display text-lg font-bold text-zinc-900 tabular-nums">
                              {formatLkr(prod.p)}
                            </span>
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                onAddProduct(prod);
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
                                  <Plus className="w-3.5 h-3.5" /> Add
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

              {/* Quick Starter Pills (shown when input is empty) */}
              {!input.trim() && (
                <div className="pt-3 flex flex-wrap items-center gap-2">
                  {STARTER_CHIPS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setInput(term)}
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
              {/* Location Controls */}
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

              {/* Submit / Compare CTA */}
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={onSkipToSite}
                  className="px-4 py-2.5 rounded-full text-sm font-medium text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                >
                  Browse site
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <span>
                    {shoppingList.length > 0
                      ? `Compare ${shoppingList.length} ${shoppingList.length === 1 ? 'item' : 'items'}`
                      : input.trim()
                      ? `Search "${input.trim()}"`
                      : 'Compare prices'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>

          {/* Subtle Supermarket Verification Strip */}
          <div className="flex flex-col items-center gap-3 pt-2">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {catalog.liveSupermarkets.map((sId) => (
                <SupermarketLogo key={sId} id={sId} size="sm" />
              ))}
            </div>
            <p className="text-sm text-zinc-500 text-center">
              Live prices verified directly from Cargills Online, SPAR, Glomark, and Arpico with real road routing across Sri Lanka.
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
