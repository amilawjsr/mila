import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  MapPin,
  ShoppingBasket,
  Navigation,
  ChevronDown,
  Map as MapIcon,
  Tag,
  ShieldCheck,
  Loader2,
  BarChart3,
  Calculator,
  ExternalLink,
} from 'lucide-react';
import { PRESET_LOCATIONS, findNearestBranch } from './data/branches';
import { SUPERMARKETS, SUPERMARKET_MAP } from './data/supermarkets';
import { formatLkr } from './utils/analytics';
import {
  calculateTripCost,
  formatRelativeVerifiedTime,
  loadLivePrices,
  loadPriceHistory,
} from './utils/liveData';
import { detectExactBrowserLocation } from './utils/locationService';
import { MilaLogo } from './components/MilaLogo';
import { SupermarketLogo } from './components/SupermarketLogo';
import { AnimatedPrice } from './components/AnimatedNumber';
import { LiveBrandPriceList } from './components/LiveBrandPriceList';
import { SupermarketMap, type MapStorePoint } from './components/SupermarketMap';
import {
  TripCostCalculator,
  type TripStoreCandidate,
} from './components/TripCostCalculator';
import { PriceInsightsPanel } from './components/PriceInsightsPanel';
import { LiveItemPickerModal } from './components/LiveItemPickerModal';
import { LocationModal } from './components/LocationModal';
import { LiveBasketTab, type LiveBasketEntry } from './components/LiveBasketTab';
import type {
  CalculatorTransport,
  LiveItem,
  LiveListing,
  LivePricesPayload,
  PriceHistoryPayload,
} from './types/liveMarket';
import type { SupermarketId, TravelMode, UserLocation } from './types/market';

type AppTab = 'prices' | 'map' | 'basket';
type DeepPanel = 'none' | 'trip' | 'insights';

const QUICK_ITEM_IDS = [
  'fresh-milk',
  'garlic',
  'red-dhal',
  'nadu-rice',
  'milk-powder',
  'coconut-oil',
  'eggs',
  'potatoes',
];

export default function App() {
  const [payload, setPayload] = useState<LivePricesPayload | null>(null);
  const [history, setHistory] = useState<PriceHistoryPayload>({ snapshots: [] });
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('prices');
  const [selectedItemId, setSelectedItemId] = useState<string>('fresh-milk');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [deepPanel, setDeepPanel] = useState<DeepPanel>('none');
  const [selectedMapStore, setSelectedMapStore] = useState<SupermarketId | null>(null);

  const [location, setLocation] = useState<UserLocation>(PRESET_LOCATIONS[1]);
  const [transport, setTransport] = useState<CalculatorTransport>('car');
  const [quickLocating, setQuickLocating] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [basket, setBasket] = useState<LiveBasketEntry[]>([]);

  useEffect(() => {
    Promise.all([loadLivePrices(), loadPriceHistory()])
      .then(([live, hist]) => {
        setPayload(live);
        setHistory(hist);

        // Pre-seed a helpful starter basket from genuine live listings
        const starters: LiveBasketEntry[] = [];
        for (const id of ['fresh-milk', 'garlic', 'red-dhal', 'nadu-rice']) {
          const it = live.items.find((x) => x.id === id);
          if (it && it.listings.length > 0) {
            const best = it.listings[0];
            starters.push({
              key: `${it.id}::${best.supermarketId}::${best.rawTitle}`,
              itemId: it.id,
              itemName: it.name,
              brand: best.brand,
              rawTitle: best.rawTitle,
              packLabel: best.packLabel,
              supermarketId: best.supermarketId,
              shelfPrice: best.shelfPrice,
              sourceUrl: best.sourceUrl,
              qty: 1,
            });
          }
        }
        setBasket(starters);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Failed to load live price data');
      });
  }, []);

  const item: LiveItem | null = useMemo(() => {
    if (!payload) return null;
    return payload.items.find((i) => i.id === selectedItemId) || payload.items[0] || null;
  }, [payload, selectedItemId]);

  const activeListings = useMemo(() => {
    if (!item) return [];
    if (selectedBrand === 'ALL') return item.listings;
    return item.listings.filter((l) => l.brand === selectedBrand);
  }, [item, selectedBrand]);

  const cheapestListing = activeListings[0] || null;
  const highestListing = activeListings[activeListings.length - 1] || null;
  const maxUnitSpread =
    cheapestListing && highestListing
      ? highestListing.normalizedUnitPrice - cheapestListing.normalizedUnitPrice
      : 0;

  // Build nearby map points & trip calculator candidates dynamically from current GPS location
  const { mapPoints, tripCandidates, bestNearbyCandidate } = useMemo(() => {
    if (!payload || !item) {
      return {
        mapPoints: [] as MapStorePoint[],
        tripCandidates: [] as TripStoreCandidate[],
        bestNearbyCandidate: null as (TripStoreCandidate & { grandTotal: number }) | null,
      };
    }

    const candidates: TripStoreCandidate[] = [];
    for (const storeId of payload.liveSupermarkets) {
      const storeBest = activeListings
        .filter((l) => l.supermarketId === storeId)
        .sort((a, b) => a.normalizedUnitPrice - b.normalizedUnitPrice)[0];
      if (!storeBest) continue;
      const nearest = findNearestBranch(storeId, location.lat, location.lng);
      candidates.push({
        supermarketId: storeId,
        branchName: nearest.branch.branchName,
        distanceKm: nearest.km,
        shelfPrice: storeBest.shelfPrice,
        packLabel: storeBest.packLabel,
        brand: storeBest.brand,
        sourceUrl: storeBest.sourceUrl,
      });
    }

    const evaluated = candidates
      .map((c) => {
        const trip = calculateTripCost(c.distanceKm, transport, payload.fuelAndRideBenchmarks);
        return { ...c, grandTotal: c.shelfPrice + trip.travelCostLkr };
      })
      .sort((a, b) => a.grandTotal - b.grandTotal);

    const bestNearby = evaluated[0] || null;
    const minShelf =
      candidates.length > 0 ? Math.min(...candidates.map((c) => c.shelfPrice)) : null;

    const points: MapStorePoint[] = SUPERMARKETS.map((s) => {
      const nearest = findNearestBranch(s.id, location.lat, location.lng);
      const found = evaluated.find((e) => e.supermarketId === s.id);
      const isLive = payload.liveSupermarkets.includes(s.id);
      return {
        supermarketId: s.id,
        branchName: nearest.branch.branchName,
        lat: nearest.branch.lat,
        lng: nearest.branch.lng,
        distanceKm: nearest.km,
        priceLkr: found ? found.shelfPrice : null,
        totalWithTravelLkr: found ? found.grandTotal : null,
        isLowest: Boolean(found && minShelf !== null && found.shelfPrice === minShelf),
        statusLabel: isLive ? 'Not listed' : 'In-store',
      };
    });

    return {
      mapPoints: points,
      tripCandidates: candidates,
      bestNearbyCandidate: bestNearby,
    };
  }, [payload, item, activeListings, location, transport]);

  const basketKeys = useMemo(() => new Set(basket.map((b) => b.key)), [basket]);
  const totalBasketItems = basket.reduce((acc, b) => acc + b.qty, 0);

  const handleSelectItem = (id: string, brand?: string) => {
    setSelectedItemId(id);
    setSelectedBrand(brand || 'ALL');
    setSelectedMapStore(null);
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

  const handleAddListingToBasket = (targetItem: LiveItem, listing: LiveListing) => {
    const key = `${targetItem.id}::${listing.supermarketId}::${listing.rawTitle}`;
    setBasket((prev) => {
      const exists = prev.find((b) => b.key === key);
      if (exists) {
        return prev.map((b) => (b.key === key ? { ...b, qty: b.qty + 1 } : b));
      }
      return [
        ...prev,
        {
          key,
          itemId: targetItem.id,
          itemName: targetItem.name,
          brand: listing.brand,
          rawTitle: listing.rawTitle,
          packLabel: listing.packLabel,
          supermarketId: listing.supermarketId,
          shelfPrice: listing.shelfPrice,
          sourceUrl: listing.sourceUrl,
          qty: 1,
        },
      ];
    });
  };

  const handleQuickAddItem = (targetItem: LiveItem) => {
    if (targetItem.listings.length === 0) return;
    handleAddListingToBasket(targetItem, targetItem.listings[0]);
  };

  const handleUpdateBasketQty = (key: string, delta: number) => {
    setBasket((prev) =>
      prev
        .map((b) => (b.key === key ? { ...b, qty: b.qty + delta } : b))
        .filter((b) => b.qty > 0)
    );
  };

  const handleRemoveBasketItem = (key: string) => {
    setBasket((prev) => prev.filter((b) => b.key !== key));
  };

  const modalTravelMode: TravelMode =
    transport === 'walk' || transport === 'bike' || transport === 'car' || transport === 'tuk'
      ? transport
      : 'car';

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center p-6">
        <div className="editorial-card rounded-3xl p-8 max-w-md text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-zinc-900">Unable to load live prices</h1>
          <p className="text-base text-zinc-600">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!payload || !item) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center gap-4 p-6">
        <MilaLogo />
        <div className="inline-flex items-center gap-2 text-base text-zinc-500">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
          Loading live verified Sri Lankan supermarket prices...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 pb-28 sm:pb-16">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF8]/92 backdrop-blur-xl border-b border-zinc-200/70">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 h-20 flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveTab('prices')}
            className="text-left cursor-pointer focus:outline-none"
          >
            <MilaLogo />
          </button>

          <nav className="hidden md:flex items-center gap-2">
            {(
              [
                { id: 'prices', label: 'Live Prices' },
                { id: 'map', label: 'Nearby Map' },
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

          {/* Exact GPS & Location Control */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm font-medium text-zinc-800 shadow-2xs transition-colors cursor-pointer max-w-[165px] sm:max-w-[230px]"
              title="Change or detect your exact Sri Lankan location"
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
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-5 sm:px-6 pt-7 sm:pt-9">
        <AnimatePresence mode="wait">
          {activeTab === 'prices' && (
            <motion.div
              key="tab-prices"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="space-y-8"
            >
              {/* Search Bar + Quick Essential Pills */}
              <div className="space-y-4">
                <button
                  onClick={() => setItemModalOpen(true)}
                  className="w-full px-5 py-4 rounded-2xl bg-white border border-zinc-200/90 hover:border-zinc-300 shadow-[0_2px_10px_rgba(24,24,27,0.03)] flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
                >
                  <span className="flex items-center gap-3 text-base sm:text-lg text-zinc-400 group-hover:text-zinc-600">
                    <Search className="w-5 h-5 text-zinc-400 shrink-0" />
                    Search Fresh Milk, Ambewela, Garlic, Red Dhal, Anchor...
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-xs font-semibold text-emerald-800 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {payload.totalVerifiedListings} live prices
                  </span>
                </button>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_ITEM_IDS.map((id) => {
                    const g = payload.items.find((x) => x.id === id);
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
                  <button
                    onClick={() => setItemModalOpen(true)}
                    className="px-4 py-2 rounded-full text-sm sm:text-base font-medium whitespace-nowrap bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100/70 transition-colors cursor-pointer shrink-0"
                  >
                    All {payload.items.length} items
                  </button>
                </div>
              </div>

              {/* Clean Instant Answer Hero Card */}
              <motion.section
                key={`${item.id}-${selectedBrand}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
                className="editorial-card rounded-3xl p-6 sm:p-8 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-zinc-500">
                      {item.localName} ({item.baseUnit} benchmark)
                    </p>
                    <h1 className="font-display text-4xl sm:text-5xl font-bold text-zinc-900 mt-1">
                      {selectedBrand === 'ALL' ? item.name : `${selectedBrand} ${item.name}`}
                    </h1>
                  </div>

                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-200/90 text-sm font-semibold text-emerald-900 self-start sm:self-auto">
                    <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    <span>{formatRelativeVerifiedTime(payload.generatedAt)}</span>
                  </div>
                </div>

                {cheapestListing ? (
                  <div className="pt-6 border-t border-zinc-100 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="flex items-center gap-4">
                      <SupermarketLogo id={cheapestListing.supermarketId} size="lg" />
                      <div>
                        <div className="text-sm text-zinc-500">
                          Lowest verified at {SUPERMARKET_MAP[cheapestListing.supermarketId].name}
                        </div>
                        <div className="font-display text-4xl font-bold text-emerald-800 mt-0.5 leading-none">
                          <AnimatedPrice value={cheapestListing.shelfPrice} />
                        </div>
                        <div className="text-sm text-zinc-600 mt-1.5 flex items-center gap-2 flex-wrap">
                          <span>
                            {cheapestListing.brand} ({cheapestListing.packLabel})
                          </span>
                          <a
                            href={cheapestListing.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-800 font-semibold hover:underline"
                          >
                            Check source
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    </div>

                    <div className="md:border-l md:border-zinc-100 md:pl-6 space-y-2.5">
                      {bestNearbyCandidate && (
                        <p className="text-base text-zinc-600 leading-relaxed">
                          From <strong className="text-zinc-900">{location.label}</strong>,{' '}
                          <strong className="text-zinc-900">
                            {SUPERMARKET_MAP[bestNearbyCandidate.supermarketId].name}
                          </strong>{' '}
                          ({bestNearbyCandidate.distanceKm} km away) gives the lowest true total at{' '}
                          <strong className="text-zinc-900">
                            {formatLkr(bestNearbyCandidate.grandTotal)}
                          </strong>{' '}
                          including round trip travel.
                        </p>
                      )}
                      {maxUnitSpread > 0 && (
                        <div className="text-sm text-emerald-800 font-medium">
                          Live spread across brands and chains is {formatLkr(maxUnitSpread)} per {item.baseUnit} today.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pt-6 border-t border-zinc-100 text-base text-zinc-500">
                    No active live listings matched this filter today.
                  </div>
                )}
              </motion.section>

              {/* Brand Selector + Verified Supermarket Comparison List */}
              <LiveBrandPriceList
                item={item}
                selectedBrand={selectedBrand}
                onSelectBrand={setSelectedBrand}
                userLocation={location}
                transport={transport}
                benchmarks={payload.fuelAndRideBenchmarks}
                liveSupermarkets={payload.liveSupermarkets}
                offlineSupermarkets={payload.offlineOrAuthSupermarkets}
                onAddListingToBasket={handleAddListingToBasket}
                basketKeys={basketKeys}
              />

              {/* Progressive Disclosure: Dig Deeper Controls */}
              <section className="space-y-4 pt-2">
                <div className="px-1">
                  <h2 className="font-display text-2xl font-bold text-zinc-900">
                    Dig deeper
                  </h2>
                  <p className="text-sm text-zinc-500 mt-0.5">
                    Explore the interactive supermarket map, travel calculator, or brand spread audit
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <button
                    onClick={() => setDeepPanel(deepPanel === 'trip' ? 'none' : 'trip')}
                    className={`p-5 rounded-3xl border text-left transition-all flex items-center justify-between gap-4 cursor-pointer ${
                      deepPanel === 'trip'
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-md'
                        : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`p-3 rounded-2xl ${
                          deepPanel === 'trip'
                            ? 'bg-white/10 text-emerald-300'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        <Calculator className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-base font-semibold">
                          Map and trip cost calculator
                        </div>
                        <div
                          className={`text-sm mt-0.5 ${
                            deepPanel === 'trip' ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          Petrol 92, motorbike, car, PickMe, Uber
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        deepPanel === 'trip' ? 'rotate-180 text-white' : 'text-zinc-400'
                      }`}
                    />
                  </button>

                  <button
                    onClick={() =>
                      setDeepPanel(deepPanel === 'insights' ? 'none' : 'insights')
                    }
                    className={`p-5 rounded-3xl border text-left transition-all flex items-center justify-between gap-4 cursor-pointer ${
                      deepPanel === 'insights'
                        ? 'bg-zinc-900 text-white border-zinc-900 shadow-md'
                        : 'bg-white text-zinc-900 border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`p-3 rounded-2xl ${
                          deepPanel === 'insights'
                            ? 'bg-white/10 text-amber-300'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        <BarChart3 className="w-5 h-5" />
                      </span>
                      <div>
                        <div className="text-base font-semibold">
                          Brand spread and fact check
                        </div>
                        <div
                          className={`text-sm mt-0.5 ${
                            deepPanel === 'insights' ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          Visual comparison, history, 3 layer audit
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        deepPanel === 'insights' ? 'rotate-180 text-white' : 'text-zinc-400'
                      }`}
                    />
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {deepPanel === 'trip' && (
                    <motion.div
                      key="panel-trip"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                      className="space-y-5"
                    >
                      <SupermarketMap
                        userLocation={location}
                        stores={mapPoints}
                        selectedStoreId={selectedMapStore}
                        onSelectStore={setSelectedMapStore}
                      />
                      <TripCostCalculator
                        userLocation={location}
                        candidates={tripCandidates}
                        benchmarks={payload.fuelAndRideBenchmarks}
                        transport={transport}
                        onChangeTransport={setTransport}
                        selectedStoreId={selectedMapStore}
                        onSelectStore={setSelectedMapStore}
                      />
                    </motion.div>
                  )}

                  {deepPanel === 'insights' && (
                    <motion.div
                      key="panel-insights"
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.25 }}
                    >
                      <PriceInsightsPanel
                        item={item}
                        selectedBrand={selectedBrand}
                        generatedAt={payload.generatedAt}
                        history={history}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}

          {activeTab === 'map' && (
            <motion.div
              key="tab-map"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
                    Supermarkets near {location.label}
                  </h1>
                  <p className="text-base text-zinc-600 mt-1">
                    Showing live {selectedBrand === 'ALL' ? item.name : `${selectedBrand} ${item.name}`} prices and round trip travel costs from your exact location
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedBrand !== 'ALL' && (
                    <button
                      onClick={() => setSelectedBrand('ALL')}
                      className="px-3.5 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900 cursor-pointer"
                    >
                      Brand: {selectedBrand} (Clear)
                    </button>
                  )}
                  <button
                    onClick={() => setItemModalOpen(true)}
                    className="px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-semibold text-zinc-800 cursor-pointer"
                  >
                    Item: {item.name}
                  </button>
                  <button
                    onClick={() => setLocationModalOpen(true)}
                    className="px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-4 h-4" />
                    Change location
                  </button>
                </div>
              </div>

              <SupermarketMap
                userLocation={location}
                stores={mapPoints}
                selectedStoreId={selectedMapStore}
                onSelectStore={setSelectedMapStore}
              />

              <TripCostCalculator
                userLocation={location}
                candidates={tripCandidates}
                benchmarks={payload.fuelAndRideBenchmarks}
                transport={transport}
                onChangeTransport={setTransport}
                selectedStoreId={selectedMapStore}
                onSelectStore={setSelectedMapStore}
              />
            </motion.div>
          )}

          {activeTab === 'basket' && (
            <LiveBasketTab
              key="tab-basket"
              entries={basket}
              items={payload.items}
              liveSupermarkets={payload.liveSupermarkets}
              userLocation={location}
              transport={transport}
              benchmarks={payload.fuelAndRideBenchmarks}
              onUpdateQty={handleUpdateBasketQty}
              onRemove={handleRemoveBasketItem}
              onOpenLocationModal={() => setLocationModalOpen(true)}
              onQuickAddItem={handleQuickAddItem}
            />
          )}
        </AnimatePresence>

        <footer className="mt-16 pt-6 border-t border-zinc-200/70 text-center text-sm text-zinc-400">
          Mila mechanically verifies live prices from Cargills Online, SPAR2U, Softlogic Glomark, and MyArpico. Chains without open online catalogs are shown honestly without estimates.
        </footer>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200 px-4 py-2.5">
        <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
          {(
            [
              { id: 'prices', label: 'Prices', icon: Tag },
              { id: 'map', label: 'Nearby Map', icon: MapIcon },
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
      <LiveItemPickerModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        items={payload.items}
        selectedItemId={selectedItemId}
        onSelect={handleSelectItem}
      />

      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        currentLocation={location}
        onSelectLocation={setLocation}
        travelMode={modalTravelMode}
        onSelectTravelMode={(m) => setTransport(m)}
      />
    </div>
  );
}
