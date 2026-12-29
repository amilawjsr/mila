import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  X,
  MapPin,
  Navigation,
  ChevronDown,
  ShieldCheck,
  ExternalLink,
  Plus,
  Check,
  Minus,
  Trash2,
  Route,
  AlertCircle,
  Loader2,
  Store,
  ShoppingBag,
  Compass,
} from 'lucide-react';
import { PRESET_LOCATIONS } from './data/branches';
import { SUPERMARKETS, SUPERMARKET_MAP } from './data/supermarkets';
import { formatLkr } from './utils/analytics';
import {
  findClosestChainBranch,
  getBranchesSnapshot,
  loadAllSriLankaBranches,
  type IslandBranch,
} from './utils/branchStore';
import {
  findBestStoreMatchForListItem,
  semanticSearchCatalog,
} from './utils/semanticSearch';
import {
  detectExactBrowserLocation,
  loadSavedLocation,
  saveLocation,
} from './utils/locationService';
import { MilaLogo } from './components/MilaLogo';
import { SupermarketLogo } from './components/SupermarketLogo';
import { WelcomeSpotlight } from './components/WelcomeSpotlight';
import { NearbyExplorer } from './components/NearbyExplorer';
import { PriceComparisonVisual } from './components/PriceComparisonVisual';
import {
  TravelPreferenceBar,
  computeTravelEstimate,
  loadTravelProfile,
  saveTravelProfile,
  type TravelProfile,
} from './components/TravelPreferenceBar';
import {
  GoVsOrderPlanner,
  type StoreRoutineInput,
} from './components/GoVsOrderPlanner';
import { LocationModal } from './components/LocationModal';
import type {
  CatalogProduct,
  FullCatalogPayload,
  ShoppingListItem,
} from './types/catalog';
import type { SupermarketId, UserLocation } from './types/market';

type AppView = 'search' | 'nearby' | 'plan';

const QUICK_SEARCHES = [
  'Fresh Milk',
  'Garlic',
  'Red Dhal',
  'Nadu Rice',
  'Milk Powder',
  'Coconut Oil',
  'Eggs',
  'Milo',
  'Sunlight',
];

function formatVerifiedStamp(iso: string): string {
  const dt = new Date(iso);
  const diffMins = Math.max(0, Math.round((Date.now() - dt.getTime()) / 60000));
  const timeStr = dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const dateStr = dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  if (diffMins < 3) return `Verified just now (${dateStr}, ${timeStr})`;
  if (diffMins < 60) return `Verified ${diffMins} min ago (${dateStr}, ${timeStr})`;
  const hrs = Math.round(diffMins / 60);
  if (hrs < 24) return `Verified ${hrs} hr ago (${dateStr}, ${timeStr})`;
  return `Verified ${dateStr} at ${timeStr}`;
}

export default function App() {
  const [catalog, setCatalog] = useState<FullCatalogPayload | null>(null);
  const [allBranches, setAllBranches] = useState<IslandBranch[]>(() => getBranchesSnapshot());
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showWelcome, setShowWelcome] = useState<boolean>(true);
  const [view, setView] = useState<AppView>('search');
  const [query, setQuery] = useState<string>('Fresh Milk');
  const [brandFilter, setBrandFilter] = useState<string>('ALL');
  const [expandedStore, setExpandedStore] = useState<SupermarketId | null>(null);
  const [showInlinePlanner, setShowInlinePlanner] = useState<boolean>(false);

  const [location, setLocationState] = useState<UserLocation>(
    () => loadSavedLocation() || PRESET_LOCATIONS[1]
  );
  const [travelProfile, setTravelProfileState] = useState<TravelProfile>(() =>
    loadTravelProfile()
  );
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(false);
  const [quickLocating, setQuickLocating] = useState<boolean>(false);

  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>([]);

  const setLocation = (next: UserLocation) => {
    setLocationState(next);
    saveLocation(next);
  };

  const setTravelProfile = (next: TravelProfile) => {
    setTravelProfileState(next);
    saveTravelProfile(next);
  };

  // Load 10,303 verified products AND complete 1,000+ islandwide Sri Lankan branch database on startup
  useEffect(() => {
    Promise.all([
      fetch('./data/catalog.json', { cache: 'no-cache' }).then((res) => {
        if (!res.ok) throw new Error('Could not load verified supermarket catalog');
        return res.json() as Promise<FullCatalogPayload>;
      }),
      loadAllSriLankaBranches(),
    ])
      .then(([cat, branches]) => {
        setCatalog(cat);
        setAllBranches(branches);
      })
      .catch((err) =>
        setLoadError(err instanceof Error ? err.message : 'Unable to load catalog')
      );
  }, []);

  // Keyboard shortcut: Cmd/Ctrl + K summons Spotlight
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowWelcome(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const rawHits = useMemo(() => {
    if (!catalog || !query.trim()) return [];
    return semanticSearchCatalog(catalog.products, query, 180);
  }, [catalog, query]);

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of rawHits) {
      if (h.product.b) {
        counts.set(h.product.b, (counts.get(h.product.b) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [rawHits]);

  const filteredProducts = useMemo(() => {
    const list = rawHits.map((h) => h.product);
    if (brandFilter === 'ALL') return list;
    return list.filter((p) => p.b === brandFilter);
  }, [rawHits, brandFilter]);

  const storeResults = useMemo(() => {
    if (!catalog) return [];
    return catalog.liveSupermarkets.map((storeId) => {
      const storeProds = filteredProducts
        .filter((p) => p.s === storeId)
        .sort((a, b) => {
          if (a.u > 0 && b.u > 0 && a.ut === b.ut) return a.u - b.u;
          return a.p - b.p;
        });

      const nearest = findClosestChainBranch(storeId, location.lat, location.lng, allBranches);
      const driveMin = Math.max(3, Math.round(nearest.km * 3));
      const travel = computeTravelEstimate(nearest.km, driveMin, travelProfile);

      return {
        supermarketId: storeId,
        best: storeProds[0] || null,
        products: storeProds,
        distanceKm: nearest.km,
        branchName: nearest.branch.name,
        travelCost: travel.travelCostLkr,
        routineMinutes: travel.totalRoutineMinutes,
      };
    });
  }, [catalog, filteredProducts, location, allBranches, travelProfile]);

  const availableStores = useMemo(
    () =>
      storeResults
        .filter((r) => r.best !== null)
        .sort((a, b) => {
          const pa = a.best!;
          const pb = b.best!;
          if (pa.u > 0 && pb.u > 0 && pa.ut === pb.ut) return pa.u - pb.u;
          return pa.p - pb.p;
        }),
    [storeResults]
  );

  const missingStores = useMemo(
    () => storeResults.filter((r) => r.best === null),
    [storeResults]
  );

  const bestStoreOverall = availableStores[0] || null;

  const { routineInputs, routineContextLabel } = useMemo(() => {
    if (!catalog) {
      return { routineInputs: [] as StoreRoutineInput[], routineContextLabel: '' };
    }

    if (shoppingList.length > 0) {
      const inputs: StoreRoutineInput[] = catalog.liveSupermarkets.map((storeId) => {
        let goodsTotal = 0;
        let matchedCount = 0;
        const missingLabels: string[] = [];
        let sampleUrl = '';

        for (const item of shoppingList) {
          const match = findBestStoreMatchForListItem(catalog.products, item, storeId);
          if (match) {
            goodsTotal += match.p * item.qty;
            matchedCount++;
            if (!sampleUrl) sampleUrl = match.url;
          } else {
            missingLabels.push(item.referenceTitle);
          }
        }

        return {
          supermarketId: storeId,
          goodsTotal,
          matchedCount,
          totalRequestedCount: shoppingList.length,
          missingLabels,
          sampleSourceUrl: sampleUrl,
        };
      });

      const totalQty = shoppingList.reduce((sum, i) => sum + i.qty, 0);
      return {
        routineInputs: inputs,
        routineContextLabel: `your ${totalQty} item shopping set`,
      };
    }

    const inputs: StoreRoutineInput[] = availableStores.map((row) => ({
      supermarketId: row.supermarketId,
      goodsTotal: row.best!.p,
      matchedCount: 1,
      totalRequestedCount: 1,
      missingLabels: [],
      sampleSourceUrl: row.best!.url,
    }));

    const label =
      brandFilter !== 'ALL' ? `${brandFilter} ${query.trim()}` : query.trim() || 'your item';
    return { routineInputs: inputs, routineContextLabel: label };
  }, [catalog, shoppingList, availableStores, brandFilter, query]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setBrandFilter('ALL');
    setExpandedStore(null);
  };

  const handleAddProductToList = (prod: CatalogProduct) => {
    const id = `${prod.b || 'any'}::${prod.t.toLowerCase()}`;
    setShoppingList((prev) => {
      const exists = prev.find((i) => i.id === id);
      if (exists) {
        return prev.map((i) => (i.id === id ? { ...i, qty: i.qty + 1 } : i));
      }
      const alreadyHasBrand =
        prod.b && prod.t.toLowerCase().includes(prod.b.toLowerCase());
      return [
        ...prev,
        {
          id,
          queryLabel: prod.b && !alreadyHasBrand ? `${prod.b} ${prod.t}` : prod.t,
          brandFilter: prod.b,
          referenceTitle: prod.t,
          referencePack: prod.q,
          qty: 1,
        },
      ];
    });
  };

  const handleUpdateListQty = (id: string, delta: number) => {
    setShoppingList((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const handleRemoveListItem = (id: string) => {
    setShoppingList((prev) => prev.filter((i) => i.id !== id));
  };

  const handleQuickGPS = async () => {
    setQuickLocating(true);
    try {
      const { location: exact } = await detectExactBrowserLocation();
      setLocation(exact);
    } catch {
      setLocationModalOpen(true);
    } finally {
      setQuickLocating(false);
    }
  };

  const listIds = useMemo(() => new Set(shoppingList.map((i) => i.id)), [shoppingList]);
  const totalListQty = shoppingList.reduce((acc, i) => acc + i.qty, 0);

  if (loadError) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex items-center justify-center p-6">
        <div className="editorial-card rounded-3xl p-8 max-w-md text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-zinc-900">Catalog unavailable</h1>
          <p className="text-base text-zinc-600">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!catalog) {
    return (
      <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center gap-4 p-6">
        <MilaLogo />
        <div className="inline-flex items-center gap-2 text-base text-zinc-500">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
          Loading verified Sri Lankan supermarket catalog...
        </div>
      </div>
    );
  }

  const verifiedLabel = formatVerifiedStamp(catalog.verifiedAt);

  if (showWelcome) {
    return (
      <>
        <WelcomeSpotlight
          catalog={catalog}
          location={location}
          quickLocating={quickLocating}
          onQuickGPS={handleQuickGPS}
          onOpenLocationModal={() => setLocationModalOpen(true)}
          shoppingList={shoppingList}
          onAddProduct={handleAddProductToList}
          onRemoveListItem={handleRemoveListItem}
          onStartCompare={(searchTerm) => {
            if (shoppingList.length >= 2) {
              setQuery(searchTerm || shoppingList[0].queryLabel);
              setView('plan');
            } else {
              setQuery(searchTerm || 'Fresh Milk');
              setBrandFilter('ALL');
              setView('search');
            }
            setShowWelcome(false);
          }}
          onSkipToSite={() => {
            setView('search');
            setShowWelcome(false);
          }}
          onOpenNearby={() => {
            setView('nearby');
            setShowWelcome(false);
          }}
          verifiedLabel={verifiedLabel}
        />

        <LocationModal
          open={locationModalOpen}
          onClose={() => setLocationModalOpen(false)}
          currentLocation={location}
          onSelectLocation={setLocation}
        />
      </>
    );
  }

  const offlineSupermarkets = SUPERMARKETS.filter(
    (s) => !catalog.liveSupermarkets.includes(s.id)
  );

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 pb-28 sm:pb-16">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FAFAF8]/94 backdrop-blur-xl border-b border-zinc-200/70">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 h-20 flex items-center justify-between gap-3">
          <button
            onClick={() => setShowWelcome(true)}
            className="text-left cursor-pointer focus:outline-none"
            title="Return to Spotlight search"
          >
            <MilaLogo />
          </button>

          <nav className="hidden md:flex items-center gap-1.5">
            {(
              [
                { id: 'search', label: 'Search' },
                { id: 'nearby', label: 'Nearby' },
                { id: 'plan', label: 'Trip Plan' },
              ] as const
            ).map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setView(tab.id)}
                  className={`relative px-4 py-2 rounded-full text-base font-medium transition-colors cursor-pointer ${
                    active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mainNavPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white border border-zinc-200 rounded-full shadow-2xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    {tab.label}
                    {tab.id === 'plan' && totalListQty > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-800 text-white text-xs font-semibold">
                        {totalListQty}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLocationModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm font-medium text-zinc-800 shadow-2xs transition-colors cursor-pointer max-w-[155px] sm:max-w-[220px]"
              title="Set your exact location"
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
      <main className="max-w-5xl mx-auto px-5 sm:px-6 pt-7 sm:pt-10">
        <AnimatePresence mode="wait">
          {view === 'search' && (
            <motion.div
              key="view-search"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="space-y-7"
            >
              {/* Search Bar */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
                      Compare verified prices
                    </h1>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-zinc-500 mt-1">
                      <span className="inline-flex items-center gap-1.5 text-emerald-800 font-semibold">
                        <ShieldCheck className="w-4 h-4" />
                        {catalog.totalProducts.toLocaleString()} live products
                      </span>
                      <span>{verifiedLabel}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setView('nearby')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-medium text-zinc-800 cursor-pointer"
                  >
                    <Compass className="w-4 h-4 text-emerald-700" />
                    Supermarkets nearby
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-6 h-6 text-zinc-400 absolute left-5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    placeholder="Type anything in English or Sinhala (Fresh Milk, Ambewela, Parippu, Milo)..."
                    className="w-full pl-14 pr-12 py-4 sm:py-5 rounded-3xl bg-white border border-zinc-200 shadow-[0_4px_20px_rgba(24,24,27,0.04)] text-lg sm:text-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-emerald-800 focus:ring-4 focus:ring-emerald-800/10 transition-all"
                  />
                  {query && (
                    <button
                      onClick={() => handleQueryChange('')}
                      className="p-2 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 absolute right-4 top-1/2 -translate-y-1/2 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {QUICK_SEARCHES.map((term) => {
                    const active = query.trim().toLowerCase() === term.toLowerCase();
                    return (
                      <button
                        key={term}
                        onClick={() => handleQueryChange(term)}
                        className={`px-4 py-2 rounded-full text-sm sm:text-base font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                        }`}
                      >
                        {term}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Multi-Product Set / Shopping List Strip */}
              {shoppingList.length > 0 && (
                <section className="editorial-card rounded-3xl p-5 bg-emerald-50/40 border-emerald-200/90 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 text-emerald-800" />
                      <span className="text-base font-semibold text-zinc-900">
                        Your product set ({totalListQty} {totalListQty === 1 ? 'item' : 'items'})
                      </span>
                    </div>

                    <button
                      onClick={() => setView('plan')}
                      className="px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Route className="w-4 h-4" />
                      Compare full set and trip cost
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {shoppingList.map((entry) => (
                      <div
                        key={entry.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-zinc-200 text-sm text-zinc-800"
                      >
                        <span className="font-medium max-w-[200px] truncate">
                          {entry.referenceTitle}
                        </span>
                        <div className="inline-flex items-center gap-1 pl-1 border-l border-zinc-200">
                          <button
                            onClick={() => handleUpdateListQty(entry.id, -1)}
                            className="p-0.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                            aria-label="Decrease"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-semibold text-xs w-4 text-center tabular-nums">
                            {entry.qty}
                          </span>
                          <button
                            onClick={() => handleUpdateListQty(entry.id, 1)}
                            className="p-0.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
                            aria-label="Increase"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleRemoveListItem(entry.id)}
                            className="p-0.5 text-zinc-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                            aria-label="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Search Results */}
              {query.trim() ? (
                <section className="space-y-6">
                  {/* Brand Filter Chips */}
                  {availableBrands.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                      <button
                        onClick={() => setBrandFilter('ALL')}
                        className={`px-3.5 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                          brandFilter === 'ALL'
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                        }`}
                      >
                        All brands ({rawHits.length})
                      </button>
                      {availableBrands.map(([brand, count]) => (
                        <button
                          key={brand}
                          onClick={() => setBrandFilter(brand)}
                          className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                            brandFilter === brand
                              ? 'bg-emerald-800 text-white border-emerald-800'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                          }`}
                        >
                          {brand} ({count})
                        </button>
                      ))}
                    </div>
                  )}

                  {/* TOP ALL-SUPERMARKET PRICE SNAPSHOT CARD (Shows ALL supermarkets right at the top!) */}
                  {availableStores.length > 0 ? (
                    <div className="editorial-card rounded-3xl p-5 sm:p-6 space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm text-zinc-500">
                            All live supermarket prices for{' '}
                            <strong className="text-zinc-900">
                              {brandFilter === 'ALL' ? query.trim() : `${brandFilter} ${query.trim()}`}
                            </strong>
                          </div>
                        </div>

                        <button
                          onClick={() => setShowInlinePlanner((v) => !v)}
                          className="px-4 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Route className="w-4 h-4" />
                          {showInlinePlanner ? 'Hide map and delivery comparison' : 'Show map and Go vs Order'}
                        </button>
                      </div>

                      {/* Side-by-Side All Supermarkets Top Price Strip */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {storeResults.map((row) => {
                          const store = SUPERMARKET_MAP[row.supermarketId];
                          const isBest =
                            bestStoreOverall?.supermarketId === row.supermarketId &&
                            row.best !== null;
                          return (
                            <button
                              key={row.supermarketId}
                              type="button"
                              onClick={() =>
                                row.best &&
                                setExpandedStore((curr) =>
                                  curr === row.supermarketId ? null : row.supermarketId
                                )
                              }
                              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                                isBest
                                  ? 'bg-emerald-50/55 border-emerald-300 shadow-2xs'
                                  : row.best
                                  ? 'bg-[#FAFAF8] border-zinc-200/90 hover:border-zinc-300'
                                  : 'bg-zinc-50 border-zinc-200/60 opacity-75'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <SupermarketLogo id={row.supermarketId} size="sm" />
                                {isBest && (
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-900">
                                    Lowest
                                  </span>
                                )}
                              </div>

                              <div>
                                <div className="text-xs font-medium text-zinc-500 truncate">
                                  {store.shortName} ({row.distanceKm} km)
                                </div>
                                {row.best ? (
                                  <>
                                    <div
                                      className={`font-display text-2xl font-bold tabular-nums leading-tight mt-0.5 ${
                                        isBest ? 'text-emerald-800' : 'text-zinc-900'
                                      }`}
                                    >
                                      {formatLkr(row.best.p)}
                                    </div>
                                    <div className="text-xs font-medium text-amber-700 mt-0.5 tabular-nums">
                                      Travel +{formatLkr(row.travelCost)}
                                    </div>
                                  </>
                                ) : (
                                  <div className="text-sm font-semibold text-zinc-400 mt-1">
                                    Not listed today
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="editorial-card rounded-3xl p-8 text-center space-y-3">
                      <div className="font-display text-2xl font-bold text-zinc-900">
                        No verified online matches found for &ldquo;{query.trim()}&rdquo;
                      </div>
                      <p className="text-base text-zinc-500">
                        Try a broader word like Fresh Milk, Rice, Dhal, Garlic, Soap, Biscuit, or Tea.
                      </p>
                      <button
                        onClick={() => handleQueryChange('Fresh Milk')}
                        className="px-5 py-2.5 rounded-full bg-zinc-900 text-white text-sm font-semibold cursor-pointer"
                      >
                        Reset search
                      </button>
                    </div>
                  )}

                  {/* Quick 1-Tap Guided Travel Ask (Mode -> Petrol/Diesel -> km/L or Default!) */}
                  {availableStores.length > 0 && (
                    <TravelPreferenceBar
                      profile={travelProfile}
                      onChange={setTravelProfile}
                      defaultOpen={false}
                    />
                  )}

                  {/* Inline Map & Go vs Order Comparison */}
                  <AnimatePresence>
                    {showInlinePlanner && availableStores.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.25 }}
                      >
                        <GoVsOrderPlanner
                          catalog={catalog}
                          allBranches={allBranches}
                          userLocation={location}
                          travelProfile={travelProfile}
                          onChangeTravelProfile={setTravelProfile}
                          storeInputs={routineInputs}
                          contextLabel={routineContextLabel}
                          onOpenLocationModal={() => setLocationModalOpen(true)}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Product Price at a Glance Visual Bars */}
                  {availableStores.length >= 2 && (
                    <PriceComparisonVisual
                      queryLabel={
                        brandFilter === 'ALL' ? query.trim() : `${brandFilter} ${query.trim()}`
                      }
                      stores={availableStores.map((row) => ({
                        supermarketId: row.supermarketId,
                        productTitle: row.best!.t,
                        productPrice: row.best!.p,
                        unitPrice: row.best!.u,
                        unitType: row.best!.ut,
                        distanceKm: row.distanceKm,
                      }))}
                      onSelectStore={(id) =>
                        setExpandedStore((curr) => (curr === id ? null : id))
                      }
                    />
                  )}

                  {/* Detailed Expandable Supermarket Rows */}
                  {availableStores.length > 0 && (
                    <div className="editorial-card rounded-3xl overflow-hidden divide-y divide-zinc-100">
                      {availableStores.map((row, idx) => {
                        const store = SUPERMARKET_MAP[row.supermarketId];
                        const best = row.best!;
                        const isExpanded = expandedStore === row.supermarketId;
                        const diff = bestStoreOverall ? best.p - bestStoreOverall.best!.p : 0;

                        return (
                          <div key={row.supermarketId} className="bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedStore(isExpanded ? null : row.supermarketId)
                              }
                              className="w-full px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                                <SupermarketLogo id={row.supermarketId} size="md" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-base sm:text-lg font-semibold text-zinc-900">
                                      {store.name}
                                    </span>
                                    {idx === 0 && (
                                      <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                        Lowest verified
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-sm text-zinc-600 mt-0.5 truncate">
                                    {best.t}
                                    {row.products.length > 1
                                      ? ` (+${row.products.length - 1} more options)`
                                      : ''}
                                  </div>
                                  <div className="text-xs sm:text-sm text-zinc-500 mt-1 flex items-center gap-3 flex-wrap">
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                                      <span className="font-medium text-zinc-700 tabular-nums">
                                        {row.distanceKm} km
                                      </span>
                                    </span>
                                    <span className="text-amber-700 font-medium tabular-nums">
                                      Travel +{formatLkr(row.travelCost)}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                      <ShieldCheck className="w-3.5 h-3.5" />
                                      Verified
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                                <div className="text-right">
                                  <div className="font-display text-xl sm:text-[26px] font-bold text-emerald-800 leading-none tabular-nums">
                                    {formatLkr(best.p)}
                                  </div>
                                  <div className="text-xs sm:text-sm text-zinc-500 mt-1 tabular-nums">
                                    {best.u > 0 && best.ut
                                      ? `${formatLkr(best.u)} / ${best.ut}`
                                      : diff > 0
                                      ? `+${formatLkr(diff)}`
                                      : best.q || 'Per pack'}
                                  </div>
                                </div>
                                <ChevronDown
                                  className={`w-4 h-4 sm:w-5 sm:h-5 text-zinc-400 transition-transform ${
                                    isExpanded ? 'rotate-180 text-zinc-800' : ''
                                  }`}
                                />
                              </div>
                            </button>

                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.22 }}
                                  className="overflow-hidden bg-[#FAFAF8] border-t border-zinc-100"
                                >
                                  <div className="px-4 sm:px-6 py-4 space-y-2.5">
                                    <div className="text-sm text-zinc-600 flex flex-wrap justify-between gap-2 pb-1">
                                      <span>
                                        Nearest branch <strong className="text-zinc-900">{row.branchName}</strong> ({row.distanceKm} km)
                                      </span>
                                      <span className="text-xs text-zinc-500">{verifiedLabel}</span>
                                    </div>

                                    {row.products.slice(0, 16).map((prod, pIdx) => {
                                      const pid = `${prod.b || 'any'}::${prod.t.toLowerCase()}`;
                                      const added = listIds.has(pid);
                                      return (
                                        <div
                                          key={`${prod.t}-${pIdx}`}
                                          className="bg-white rounded-2xl border border-zinc-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                          <div className="min-w-0 space-y-0.5">
                                            <div className="flex items-center gap-2 flex-wrap">
                                              <span className="text-base font-semibold text-zinc-900">
                                                {prod.t}
                                              </span>
                                              {prod.k === 0 && (
                                                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700">
                                                  Out of stock
                                                </span>
                                              )}
                                            </div>
                                            <div className="text-xs sm:text-sm text-zinc-500 flex items-center gap-3 flex-wrap">
                                              {prod.b && <span>Brand {prod.b}</span>}
                                              {prod.q && <span>Pack {prod.q}</span>}
                                              {prod.u > 0 && prod.ut && (
                                                <span>
                                                  {formatLkr(prod.u)} per {prod.ut}
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                                            <span className="font-display text-xl font-bold text-zinc-900 tabular-nums">
                                              {formatLkr(prod.p)}
                                            </span>

                                            <a
                                              href={prod.url}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="px-3 py-1.5 rounded-full border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 bg-zinc-50"
                                            >
                                              Verify
                                              <ExternalLink className="w-3 h-3" />
                                            </a>

                                            <button
                                              type="button"
                                              onClick={() => handleAddProductToList(prod)}
                                              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                                added
                                                  ? 'bg-emerald-700 text-white'
                                                  : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                              }`}
                                            >
                                              {added ? (
                                                <>
                                                  <Check className="w-3.5 h-3.5" /> In set
                                                </>
                                              ) : (
                                                <>
                                                  <Plus className="w-3.5 h-3.5" /> Add to set
                                                </>
                                              )}
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}

                      {missingStores.map((row) => {
                        const store = SUPERMARKET_MAP[row.supermarketId];
                        return (
                          <div
                            key={row.supermarketId}
                            className="px-4 sm:px-6 py-4 bg-zinc-50/60 flex items-center justify-between gap-4"
                          >
                            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                              <SupermarketLogo id={row.supermarketId} size="md" className="opacity-70" />
                              <div className="min-w-0">
                                <div className="text-base font-semibold text-zinc-700">
                                  {store.name}
                                </div>
                                <div className="text-sm text-zinc-500 mt-0.5 flex items-center gap-1.5">
                                  <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0" />
                                  <span>Not listed online for this search today</span>
                                </div>
                              </div>
                            </div>
                            <span className="px-3 py-1 rounded-full bg-zinc-200/70 text-zinc-600 text-xs font-semibold shrink-0">
                              Not available
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Honest Offline Chains Card */}
                  <div className="rounded-3xl border border-zinc-200/80 bg-white/80 p-5 sm:p-6 space-y-3">
                    <div className="flex items-center gap-2 text-base font-semibold text-zinc-800">
                      <Store className="w-5 h-5 text-zinc-500" />
                      <span>Other Sri Lankan supermarkets near {location.label}</span>
                    </div>
                    <p className="text-sm text-zinc-500 leading-relaxed">
                      Mila never invents prices. The chains below require an account login or publish prices only inside physical branches.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      {offlineSupermarkets.map((s) => {
                        const nearest = findClosestChainBranch(
                          s.id,
                          location.lat,
                          location.lng,
                          allBranches
                        );
                        const info = catalog.unavailableOnline[s.id];
                        return (
                          <div
                            key={s.id}
                            className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4 flex flex-col justify-between gap-2.5"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2.5">
                                <SupermarketLogo id={s.id} size="sm" />
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-zinc-900 truncate">
                                    {s.name}
                                  </div>
                                  <div className="text-xs text-zinc-500 tabular-nums">
                                    {nearest.km} km ({nearest.branch.name})
                                  </div>
                                </div>
                              </div>
                              <p className="text-xs text-zinc-500 leading-relaxed">
                                {info?.reason || 'In-store branch pricing only'}
                              </p>
                            </div>
                            {info?.url && (
                              <a
                                href={info.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                              >
                                Check {s.shortName}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              ) : (
                <div className="editorial-card rounded-3xl p-8 text-center space-y-2">
                  <div className="font-display text-2xl font-bold text-zinc-900">
                    Search across {catalog.totalProducts.toLocaleString()} real Sri Lankan grocery products
                  </div>
                  <p className="text-base text-zinc-500">
                    Type any brand or item above, or tap a quick suggestion to compare verified prices instantly.
                  </p>
                </div>
              )}
            </motion.div>
          )}

          {view === 'nearby' && (
            <NearbyExplorer
              key="view-nearby"
              allBranches={allBranches}
              userLocation={location}
              onSelectLocation={setLocation}
              onOpenLocationModal={() => setLocationModalOpen(true)}
              onQuickGPS={handleQuickGPS}
              quickLocating={quickLocating}
              onJumpToSearch={() => setView('search')}
            />
          )}

          {view === 'plan' && (
            <motion.div
              key="view-plan"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="space-y-6"
            >
              {shoppingList.length > 0 && (
                <div className="editorial-card rounded-3xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-base font-semibold text-zinc-900">
                      Your product set ({totalListQty} {totalListQty === 1 ? 'item' : 'items'})
                    </div>
                    <button
                      onClick={() => setView('search')}
                      className="text-sm font-semibold text-emerald-800 hover:underline cursor-pointer"
                    >
                      + Add more products
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {shoppingList.map((entry) => (
                      <span
                        key={entry.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAFAF8] border border-zinc-200 text-sm text-zinc-800"
                      >
                        <span className="font-medium">{entry.referenceTitle}</span>
                        <span className="text-xs font-semibold text-zinc-500">x{entry.qty}</span>
                        <button
                          onClick={() => handleRemoveListItem(entry.id)}
                          className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Remove"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <GoVsOrderPlanner
                catalog={catalog}
                allBranches={allBranches}
                userLocation={location}
                travelProfile={travelProfile}
                onChangeTravelProfile={setTravelProfile}
                storeInputs={routineInputs}
                contextLabel={routineContextLabel}
                onOpenLocationModal={() => setLocationModalOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <footer className="mt-16 pt-6 border-t border-zinc-200/70 text-center text-sm text-zinc-400 space-y-1">
          <div>
            Mila checks {catalog.totalProducts.toLocaleString()} live products across Cargills Food City, SPAR, Glomark, and Arpico Supercentre every 2 hours.
          </div>
          <div>{verifiedLabel}</div>
        </footer>
      </main>

      {/* Clean Mobile 3-Tab Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200 px-4 py-2">
        <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
          {(
            [
              { id: 'search', label: 'Search', icon: Search },
              { id: 'nearby', label: 'Nearby', icon: Compass },
              { id: 'plan', label: 'Trip Plan', icon: Route },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setView(tab.id)}
                className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-colors cursor-pointer ${
                  active ? 'bg-zinc-900 text-white' : 'text-zinc-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.id === 'plan' && totalListQty > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold flex items-center justify-center">
                      {totalListQty}
                    </span>
                  )}
                </div>
                <span className="text-xs font-semibold mt-1">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Location Modal with GPS, IP Fallback, Street Search & Tap-on-Map Pin */}
      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        currentLocation={location}
        onSelectLocation={setLocation}
      />
    </div>
  );
}
