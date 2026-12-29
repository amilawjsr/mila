import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X, Check } from 'lucide-react';
import { GROCERY_ITEMS, ITEM_CATEGORIES } from '../data/items';
import { computeDailyUnitPrice, formatLkr } from '../utils/analytics';
import type { ItemCategory } from '../types/market';

interface ItemPickerModalProps {
  open: boolean;
  onClose: () => void;
  selectedItemId: string;
  onSelect: (itemId: string) => void;
}

export const ItemPickerModal: React.FC<ItemPickerModalProps> = ({
  open,
  onClose,
  selectedItemId,
  onSelect,
}) => {
  const [query, setQuery] = useState('');
  const [activeCat, setActiveCat] = useState<ItemCategory | 'All'>('All');

  const filtered = useMemo(() => {
    return GROCERY_ITEMS.filter((item) => {
      const matchCat = activeCat === 'All' || item.category === activeCat;
      const q = query.trim().toLowerCase();
      const matchQ =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.localName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [query, activeCat]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-900/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative z-10 w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden max-h-[86vh] flex flex-col"
          >
            <div className="px-6 pt-6 pb-4 border-b border-zinc-100">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-2xl font-bold text-zinc-900">
                  All Supermarket Essentials
                </h2>
                <button
                  onClick={onClose}
                  className="p-2 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                  aria-label="Close item search"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative">
                <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Garlic, Sudulunu, Parippu, Rice, Coconut..."
                  className="w-full pl-12 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-base text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 transition-all"
                />
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-3.5 pb-0.5">
                {(['All', ...ITEM_CATEGORIES] as const).map((cat) => {
                  const active = activeCat === cat;
                  return (
                    <button
                      key={cat}
                      onClick={() => setActiveCat(cat)}
                      className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white'
                          : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((item) => {
                const lowest = Math.min(
                  computeDailyUnitPrice(item, 'sathosa', 0),
                  computeDailyUnitPrice(item, 'keells', 0),
                  computeDailyUnitPrice(item, 'cargills', 0)
                );
                const selected = item.id === selectedItemId;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelect(item.id);
                      onClose();
                    }}
                    className={`text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      selected
                        ? 'bg-emerald-50/70 border-emerald-600'
                        : 'bg-white border-zinc-200/90 hover:border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-lg font-semibold text-zinc-900 truncate">
                          {item.name}
                        </span>
                        {selected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                      </div>
                      <p className="text-sm text-zinc-500 truncate">{item.localName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs text-zinc-400">From</div>
                      <div className="text-base font-bold text-zinc-900 tabular-nums">
                        {formatLkr(lowest)}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.length === 0 && (
                <div className="col-span-full py-12 text-center text-base text-zinc-400">
                  No items matched your search. Try Garlic, Rice, Dhal, or Eggs.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
