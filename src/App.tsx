import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  MapPin,
  ShoppingBasket,
  TrendingUp,
  Compass,
  Navigation,
  ChevronDown,
  BarChart3,
  Tag,
  Loader2,
} from 'lucide-react';
import { GROCERY_ITEMS, ITEM_MAP } from './data/items';
import { PRESET_LOCATIONS } from './data/branches';
import { SUPERMARKET_MAP } from './data/supermarkets';
import {
  computeBuyDecision,
  formatLkr,
  getPackOption,
  getStoreSnapshots,
} from './utils/analytics';
import { detectExactBrowserLocation } from './utils/locationService';
import { MilaLogo } from './components/MilaLogo';
import { SupermarketLogo } from './components/SupermarketLogo';
import { AnimatedPrice } from './components/AnimatedNumber';
import { StorePriceList } from './components/StorePriceList';
import { PriceHistoryChart } from './components/PriceHistoryChart';
import { BuyVerdictCard } from './components/BuyVerdictCard';
import { ItemPickerModal } from './components/ItemPickerModal';
import { LocationModal } from './components/LocationModal';
import { MarketOverviewTab } from './components/MarketOverviewTab';
import { BasketOptimizerTab } from './components/BasketOptimizerTab';
import type { BasketEntry, TravelMode, UserLocation } from './types/market';

type AppTab = 'prices' | 'market' | 'basket';
type DeepPanel = 'none' | 'trends' | 'timing';

const QUICK_PICKS = ['garlic', 'red-onions', 'nadu-rice', 'red-dhal', 'coconut', 'potatoes', 'eggs'];

const INITIAL_BASKET: BasketEntry[] = [
  { itemId: 'garlic', packId: '500g', qty: 1 },
  { itemId: 'nadu-rice', packId: '5kg', qty: 1 },
  { itemId: 'red-dhal', packId: '1kg', qty: 1 },
  { itemId: 'coconut', packId: '5nuts', qty: 1 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('prices');
  const [selectedItemId, setSelectedItemId] = useState<string>('garlic');
  const [selectedPackByItem, setSelectedPackByItem] = useState<Record<string, string>>({});
  const [deepPanel, setDeepPanel] = useState<DeepPanel>('none');

  const [location, setLocation] = useState<UserLocation>(PRESET_LOCATIONS[1]);
  const [travelMode, setTravelMode] = useState<TravelMode>('car');
  const [sortByNetCost, setSortByNetCost] = useState<boolean>(false);
  const [quickLocating, setQuickLocating] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [basket, setBasket] = useState<BasketEntry[]>(INITIAL_BASKET);

  const item = ITEM_MAP[selectedItemId] || GROCERY_ITEMS[0];
  const activePackId = selectedPackByItem[item.id] || item.defaultPackId;
  const activePack = getPackOption(item, activePackId);

  const snapshots = useMemo(
    () => getStoreSnapshots(item, activePack.id, location, travelMode),
    [item, activePack.id, location, travelMode]
  );

  const decision = useMemo(
    () => computeBuyDecision(item, activePack.id),
    [item, activePack.id]
  );

  const cheapestSnap = snapshots[0];
  const highestSnap = snapshots[snapshots.length - 1];
  const maxSave = highestSnap && cheapestSnap ? highestSnap.packPrice - cheapestSnap.packPrice : 0;

  const bestNearbySnap = useMemo(() => {
    return snapshots.reduce((best, curr) =>
      curr.netEffectiveCost < best.netEffectiveCost ? curr : best
    );
  }, [snapshots]);

  const isInBasket = basket.some((b) => b.itemId === item.id);
  const totalBasketItems = basket.reduce((acc, b) => acc + b.qty, 0);

  const handleSelectItem = (id: string) => {
    setSelectedItemId(id);
    setActiveTab('prices');
  };

  const handleQuickGPS = async () => {
    setQuickLocating(true);
    try {
      const exact = await detectExactBrowserLocation();
      setLocation(exact);
    } catch {
      setLocationModalOpen(true);
    } finally {
      setQuickLocating(false);
    }
  };

  const handleToggleBasket = (itemId: string) => {
    const targetItem = ITEM_MAP[itemId];
    if (!targetItem) return;
    setBasket((prev) => {
      const exists = prev.find((b) => b.itemId === itemId);
      if (exists) {
        return prev.map((b) => (b.itemId === itemId ? { ...b, qty: b.qty + 1 } : b));
      }
      return [
        ...prev,
        {
          itemId,
          packId: selectedPackByItem[itemId] || targetItem.defaultPackId,
          qty: 1,
        },
      ];
    });
  };

  const handleUpdateBasketQty = (itemId: string, delta: number) => {
    setBasket((prev) =>
      prev
        .map((b) => (b.itemId === itemId ? { ...b, qty: b.qty + delta } : b))
        .filter((b) => b.qty > 0)
    );
  };

  const handleRemoveBasketItem = (itemId: string) => {
    setBasket((prev) => prev.filter((b) => b.itemId !== itemId));
  };

  const verdictPillColor =
    decision.code === 'STRONG_BUY' || decision.code === 'GOOD_BUY'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : decision.code === 'FAIR'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : 'bg-rose-50 text-rose-700 border-rose-200';

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 pb-28 sm:pb-16">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF8]/90 backdrop-blur-xl border-b border-zinc-200/70">
        <div className="max-w-4xl mx-auto px-5 sm:px-6 h-20 flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveTab('prices')}
            className="text-left cursor-pointer focus:outline-none"
          >
            <MilaLogo />
          </button>

          {/* Clean Desktop Nav */}
          <nav className="hidden md:flex items-center gap-2">
            {(
              [
                { id: 'prices', label: 'Prices' },
                { id: 'market', label: 'Market Index' },
                { id: 'basket', label: 'Basket' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-4 py-2 rounded-full text-base font-medium transition-colors cursor-pointer ${
                    active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="topNavPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 bg-white border border-zinc-200/90 rounded-full shadow-2xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {tab.label}
                    {tab.id === 'basket' && totalBasketItems > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-white text-xs font-semibold">
                        {totalBasketItems}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Exact Location Control */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm font-medium text-zinc-800 shadow-2xs transition-colors cursor-pointer max-w-[175px] sm:max-w-[230px]"
              title="Change or detect your exact location"
            >
              <MapPin
                className={`w-4 h-4 shrink-0 ${
                  location.source === 'gps' ? 'text-emerald-700' : 'text-zinc-500'
                }`}
              />
              <span className="truncate">{location.label}</span>
              <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            <button
              onClick={handleQuickGPS}
              disabled={quickLocating}
              className="p-2.5 rounded-full bg-white hover:bg-emerald-50 border border-zinc-200 text-emerald-800 transition-colors cursor-pointer"
              title="Detect exact GPS location now"
              aria-label="Detect exact GPS location"
            >
              {quickLocating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Navigation className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Editorial Canvas */}
      <main className="max-w-4xl mx-auto px-5 sm:px-6 pt-8 sm:pt-10">
        <AnimatePresence mode="wait">
          {activeTab === 'prices' && (
            <motion.div
              key="tab-prices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="space-y-9"
            >
              {/* Calm Search Trigger + Quick Picks */}
              <div className="space-y-4">
                <button
                  onClick={() => setItemModalOpen(true)}
                  className="w-full px-5 py-4 rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-300 shadow-[0_2px_10px_rgba(24,24,27,0.03)] flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
                >
                  <span className="flex items-center gap-3 text-base sm:text-lg text-zinc-400 group-hover:text-zinc-600">
                    <Search className="w-5 h-5 text-zinc-400" />
                    Search any essential like Garlic, Rice, Dhal, Coconut...
                  </span>
                  <span className="hidden sm:inline-block px-3 py-1 rounded-full bg-zinc-100 text-xs font-medium text-zinc-500">
                    {GROCERY_ITEMS.length} items
                  </span>
                </button>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_PICKS.map((id) => {
                    const g = ITEM_MAP[id];
                    if (!g) return null;
                    const active = selectedItemId === id;
                    return (
                      <button
                        key={id}
                        onClick={() => handleSelectItem(id)}
                        className={`relative px-4 py-2 rounded-full text-sm sm:text-base font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                          active
                            ? 'text-white'
                            : 'bg-white text-zinc-700 border border-zinc-200/90 hover:border-zinc-300'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="itemQuickPill"
                            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                            className="absolute inset-0 bg-zinc-900 rounded-full"
                          />
                        )}
                        <span className="relative z-10">{g.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Hero Essential Answer Card */}
              <motion.section
                key={item.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="editorial-card rounded-3xl p-6 sm:p-8 space-y-6"
              >
                {/* Title Row + Pack Selector */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-zinc-500">{item.localName}</p>
                    <h1 className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 mt-1">
                      {item.name}
                    </h1>
                  </div>

                  {/* Simple Pack Size Pills */}
                  <div className="inline-flex items-center p-1 bg-zinc-100 rounded-2xl self-start sm:self-auto">
                    {item.packOptions.map((pack) => {
                      const active = pack.id === activePack.id;
                      return (
                        <button
                          key={pack.id}
                          onClick={() =>
                            setSelectedPackByItem((prev) => ({
                              ...prev,
                              [item.id]: pack.id,
                            }))
                          }
                          className={`relative px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                            active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="packSelectorPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 bg-white rounded-xl shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{pack.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Crystal-Clear Instant Answer */}
                <div className="pt-6 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                  <div className="flex items-center gap-4">
                    <SupermarketLogo id={cheapestSnap.supermarketId} size="lg" />
                    <div>
                      <div className="text-sm text-zinc-500">
                        Lowest today at {SUPERMARKET_MAP[cheapestSnap.supermarketId].name}
                      </div>
                      <div className="font-display text-4xl font-bold text-emerald-800 mt-0.5 leading-none">
                        <AnimatedPrice value={cheapestSnap.packPrice} />
                      </div>
                      <div className="text-sm text-zinc-500 mt-1.5">
                        Save up to {formatLkr(maxSave)} over the highest shelf price
                      </div>
                    </div>
                  </div>

                  <div className="sm:border-l sm:border-zinc-100 sm:pl-6 space-y-2.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span
                        className={`px-3.5 py-1 rounded-full text-sm font-semibold border ${verdictPillColor}`}
                      >
                        {decision.shortTag}
                      </span>
                    </div>
                    <p className="text-base text-zinc-600 leading-relaxed">
                      From <strong className="text-zinc-900">{location.label}</strong>,{' '}
                      <strong className="text-zinc-900">
                        {SUPERMARKET_MAP[bestNearbySnap.supermarketId].name}
                      </strong>{' '}
                      is {bestNearbySnap.distanceKm} km away and gives the best overall value today.
                    </p>
                  </div>
                </div>
              </motion.section>

              {/* Clean Supermarket Price List */}
              <StorePriceList
                item={item}
                snapshots={snapshots}
                packLabel={activePack.label}
                travelMode={travelMode}
                sortByNetCost={sortByNetCost}
                onToggleSortByNetCost={() => setSortByNetCost((v) => !v)}
                onAddToBasket={handleToggleBasket}
                inBasket={isInBasket}
              />

              {/* Progressive Disclosure: Dig Deeper Section */}
              <section className="space-y-4 pt-2">
                <div className="px-1">
                  <h2 className="font-display text-2xl font-bold text-zinc-900">
                    Dig deeper into {item.name}
                  </h2>
                  <p className="text-sm text-zinc-500 mt-0.5">
                    Open charts and timing advice whenever you want more detail
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    onClick={() =>
                      setDeepPanel(deepPanel === 'trends' ? 'none' : 'trends')
                    }
                    className={`p-5 rounded-3xl border text-left transition-all flex items-center justify-between gap-4 cursor-pointer ${
                      deepPanel === 'trends'
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-md'
                        : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`p-3 rounded-2xl ${
                          deepPanel === 'trends'
                            ? 'bg-white/10 text-emerald-300'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        <TrendingUp className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-base font-semibold">
                          Price history and forecast
                        </div>
                        <div
                          className={`text-sm mt-0.5 ${
                            deepPanel === 'trends' ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          Up to 1 year trends and 14 day outlook
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        deepPanel === 'trends' ? 'rotate-180 text-white' : 'text-zinc-400'
                      }`}
                    />
                  </button>

                  <button
                    onClick={() =>
                      setDeepPanel(deepPanel === 'timing' ? 'none' : 'timing')
                    }
                    className={`p-5 rounded-3xl border text-left transition-all flex items-center justify-between gap-4 cursor-pointer ${
                      deepPanel === 'timing'
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-md'
                        : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`p-3 rounded-2xl ${
                          deepPanel === 'timing'
                            ? 'bg-white/10 text-amber-300'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        <Compass className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-base font-semibold">
                          Should you buy now?
                        </div>
                        <div
                          className={`text-sm mt-0.5 ${
                            deepPanel === 'timing' ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          90 day gauge and market outlook
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        deepPanel === 'timing' ? 'rotate-180 text-white' : 'text-zinc-400'
                      }`}
                    />
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {deepPanel === 'trends' && (
                    <motion.div
                      key="panel-trends"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                    >
                      <PriceHistoryChart
                        item={item}
                        packId={activePack.id}
                        packLabel={activePack.label}
                      />
                    </motion.div>
                  )}

                  {deepPanel === 'timing' && (
                    <motion.div
                      key="panel-timing"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                    >
                      <BuyVerdictCard
                        decision={decision}
                        packLabel={activePack.label}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}

          {activeTab === 'market' && (
            <MarketOverviewTab key="tab-market" onSelectItem={handleSelectItem} />
          )}

          {activeTab === 'basket' && (
            <BasketOptimizerTab
              key="tab-basket"
              entries={basket}
              onUpdateQty={handleUpdateBasketQty}
              onRemove={handleRemoveBasketItem}
              onAddQuickItem={handleToggleBasket}
              location={location}
              travelMode={travelMode}
              onOpenLocationModal={() => setLocationModalOpen(true)}
            />
          )}
        </AnimatePresence>

        <footer className="mt-16 pt-6 border-t border-zinc-200/70 text-center text-sm text-zinc-400">
          Mila tracks everyday Sri Lankan supermarket prices across Keells, Cargills Food City, Lanka Sathosa, SPAR, Glomark, LAUGFS Super, and Arpico Supercentre.
        </footer>
      </main>

      {/* Clean Mobile Bottom Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200 px-4 py-2.5">
        <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
          {(
            [
              { id: 'prices', label: 'Prices', icon: Tag },
              { id: 'market', label: 'Market', icon: BarChart3 },
              { id: 'basket', label: 'Basket', icon: ShoppingBasket },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition-colors cursor-pointer ${
                  active ? 'bg-zinc-100 text-zinc-900' : 'text-zinc-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.id === 'basket' && totalBasketItems > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-800 text-white text-[11px] font-semibold flex items-center justify-center">
                      {totalBasketItems}
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold mt-1">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ItemPickerModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        selectedItemId={selectedItemId}
        onSelect={handleSelectItem}
      />

      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        currentLocation={location}
        onSelectLocation={setLocation}
        travelMode={travelMode}
        onSelectTravelMode={setTravelMode}
      />
    </div>
  );
}
