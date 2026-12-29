import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Search,
  X,
  MapPin,
  Navigation,
  ChevronDown,
  ShieldCheck,
  Plus,
  Minus,
  Trash2,
  Route,
  Loader2,
  ShoppingBag,
  Compass,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { PRESET_LOCATIONS } from './data/branches';
import { formatLkr } from './utils/analytics';
import {
  getBranchesSnapshot,
  loadAllSriLankaBranches,
  type IslandBranch,
} from './utils/branchStore';
import {
  findBestStoreMatchForListItem,
  semanticSearchCatalog,
} from './utils/semanticSearch';
import {
  groupSearchHitsToProducts,
  type ProductSortMode,
} from './utils/productGrouper';
import {
  detectExactBrowserLocation,
  loadSavedLocation,
  saveLocation,
} from './utils/locationService';
import { MilaLogo } from './components/MilaLogo';
import { WelcomeSpotlight } from './components/WelcomeSpotlight';
import { NearbyExplorer } from './components/NearbyExplorer';
import { ProductCard } from './components/ProductCard';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductVisual } from './components/ProductVisual';
import {
  loadTravelProfile,
  saveTravelProfile,
  type TravelProfile,
} from './components/TravelPreferenceBar';
import {
  GoVsOrderPlanner,
  type MatchedCartLine,
  type StoreRoutineInput,
} from './components/GoVsOrderPlanner';
import { LocationModal } from './components/LocationModal';
import type {
  FullCatalogPayload,
  ProductGroup,
  ShoppingListItem,
} from './types/catalog';
import type { UserLocation } from './types/market';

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

const CART_STORAGE_KEY = 'mila_cart_v1';

function loadSavedCart(): ShoppingListItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (i) => i && typeof i.id === 'string' && typeof i.referenceTitle === 'string' && i.qty > 0
      );
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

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
  const [sortMode, setSortMode] = useState<ProductSortMode>('relevance');
  const [visibleCount, setVisibleCount] = useState<number>(24);

  // Selected product for Stage 2 drill-down (Product -> Supermarkets & Online Delivery)
  const [selectedGroup, setSelectedGroup] = useState<ProductGroup | null>(null);

  const [location, setLocationState] = useState<UserLocation>(
    () => loadSavedLocation() || PRESET_LOCATIONS[1]
  );
  const [travelProfile, setTravelProfileState] = useState<TravelProfile>(() =>
    loadTravelProfile()
  );
  const [locationModalOpen, setLocationModalOpen] = useState<boolean>(false);
  const [quickLocating, setQuickLocating] = useState<boolean>(false);

  const [shoppingList, setShoppingList] = useState<ShoppingListItem[]>(() =>
    loadSavedCart()
  );

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(shoppingList));
    } catch {
      // ignore storage errors
    }
  }, [shoppingList]);

  const setLocation = useCallback((next: UserLocation) => {
    setLocationState(next);
    saveLocation(next);
  }, []);

  const setTravelProfile = useCallback((next: TravelProfile) => {
    setTravelProfileState(next);
    saveTravelProfile(next);
  }, []);

  // Load 10,303 verified products with images AND complete 974+ Sri Lankan branch database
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

  // Semantic search -> grouped Product-First cards
  const rawHits = useMemo(() => {
    if (!catalog || !query.trim()) return [];
    return semanticSearchCatalog(catalog.products, query, 240);
  }, [catalog, query]);

  const allGroupedProducts = useMemo(
    () => groupSearchHitsToProducts(rawHits, sortMode),
    [rawHits, sortMode]
  );

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const g of allGroupedProducts) {
      if (g.brand) {
        counts.set(g.brand, (counts.get(g.brand) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [allGroupedProducts]);

  const visibleGroups = useMemo(() => {
    if (brandFilter === 'ALL') return allGroupedProducts;
    return allGroupedProducts.filter((g) => g.brand === brandFilter);
  }, [allGroupedProducts, brandFilter]);

  const cartQtyById = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of shoppingList) {
      map.set(item.id, item.qty);
    }
    return map;
  }, [shoppingList]);

  const totalListQty = shoppingList.reduce((acc, i) => acc + i.qty, 0);

  // Cart / Trip comparison inputs for GoVsOrderPlanner
  const { routineInputs, routineContextLabel } = useMemo(() => {
    if (!catalog) {
      return { routineInputs: [] as StoreRoutineInput[], routineContextLabel: '' };
    }

    if (shoppingList.length > 0) {
      const inputs: StoreRoutineInput[] = catalog.liveSupermarkets.map((storeId) => {
        let goodsTotal = 0;
        let matchedCount = 0;
        const missingLabels: string[] = [];
        const matchedLines: MatchedCartLine[] = [];
        let sampleUrl = '';

        for (const item of shoppingList) {
          const match = findBestStoreMatchForListItem(catalog.products, item, storeId);
          if (match) {
            const lineTotalLkr = match.p * item.qty;
            goodsTotal += lineTotalLkr;
            matchedCount++;
            if (!sampleUrl) sampleUrl = match.url;
            matchedLines.push({
              requestedTitle: item.referenceTitle,
              requestedPack: item.referencePack,
              matchedTitle: match.t,
              matchedPack: match.q,
              unitPriceLkr: match.p,
              qty: item.qty,
              lineTotalLkr,
              url: match.url,
            });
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
          matchedLines,
          sampleSourceUrl: sampleUrl,
        };
      });

      return {
        routineInputs: inputs,
        routineContextLabel: `your ${totalListQty} item cart`,
      };
    }

    // Fallback when opening Cart & Trip tab before adding items: compare the top product in view
    const activeGroup = selectedGroup || visibleGroups[0];
    if (!activeGroup) {
      return { routineInputs: [] as StoreRoutineInput[], routineContextLabel: 'your selection' };
    }

    const inputs: StoreRoutineInput[] = activeGroup.offers.map((offer) => ({
      supermarketId: offer.s,
      goodsTotal: offer.p,
      matchedCount: 1,
      totalRequestedCount: 1,
      missingLabels: [],
      matchedLines: [
        {
          requestedTitle: activeGroup.displayName,
          matchedTitle: offer.t,
          unitPriceLkr: offer.p,
          qty: 1,
          lineTotalLkr: offer.p,
          url: offer.url,
        },
      ],
      sampleSourceUrl: offer.url,
    }));

    return {
      routineInputs: inputs,
      routineContextLabel: activeGroup.displayName,
    };
  }, [catalog, shoppingList, totalListQty, selectedGroup, visibleGroups]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setBrandFilter('ALL');
    setSelectedGroup(null);
    setVisibleCount(24);
  };

  const handleAddGroupToCart = (group: ProductGroup) => {
    setShoppingList((prev) => {
      const exists = prev.find((i) => i.id === group.id);
      if (exists) {
        return prev.map((i) => (i.id === group.id ? { ...i, qty: i.qty + 1 } : i));
      }
      const alreadyHasBrand =
        group.brand &&
        group.displayName.toLowerCase().includes(group.brand.toLowerCase());
      return [
        ...prev,
        {
          id: group.id,
          queryLabel:
            group.brand && !alreadyHasBrand
              ? `${group.brand} ${group.displayName}`
              : group.displayName,
          brandFilter: group.brand,
          referenceTitle: group.displayName,
          referencePack: group.packLabel,
          referenceImg: group.images[0],
          referencePrice: group.minPrice,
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

  const handleSelectProduct = (group: ProductGroup) => {
    setSelectedGroup(group);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
          Loading verified Sri Lankan products and photos...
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
          onAddGroup={handleAddGroupToCart}
          onInspectGroup={(group, searchTerm) => {
            setQuery(searchTerm || group.displayName);
            setSelectedGroup(group);
            setView('search');
            setShowWelcome(false);
          }}
          onRemoveListItem={handleRemoveListItem}
          onStartCompare={(searchTerm) => {
            if (shoppingList.length >= 2) {
              setQuery(searchTerm || shoppingList[0].queryLabel);
              setSelectedGroup(null);
              setView('plan');
            } else {
              setQuery(searchTerm || 'Fresh Milk');
              setBrandFilter('ALL');
              setSelectedGroup(null);
              setView('search');
            }
            setShowWelcome(false);
          }}
          onSkipToSite={() => {
            setSelectedGroup(null);
            setView('search');
            setShowWelcome(false);
          }}
          onOpenNearby={() => {
            setSelectedGroup(null);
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

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-zinc-900 pb-32 sm:pb-24">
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
                { id: 'search', label: 'Products' },
                { id: 'nearby', label: 'Nearby' },
                { id: 'plan', label: 'Cart & Trip' },
              ] as const
            ).map((tab) => {
              const active = view === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (tab.id === 'search' && view === 'search') {
                      setSelectedGroup(null);
                    }
                    setView(tab.id);
                  }}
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
              key={selectedGroup ? `detail-${selectedGroup.id}` : 'view-products'}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="space-y-7"
            >
              {selectedGroup ? (
                /* STAGE 2: PRODUCT DETAIL & SUPERMARKET + CELESTE COMPARISON */
                <ProductDetailView
                  group={selectedGroup}
                  catalog={catalog}
                  allBranches={allBranches}
                  userLocation={location}
                  travelProfile={travelProfile}
                  onChangeTravelProfile={setTravelProfile}
                  cartQty={cartQtyById.get(selectedGroup.id) || 0}
                  totalCartCount={totalListQty}
                  onAddToCart={handleAddGroupToCart}
                  onUpdateCartQty={(delta) =>
                    handleUpdateListQty(selectedGroup.id, delta)
                  }
                  onBack={() => setSelectedGroup(null)}
                  onOpenCart={() => setView('plan')}
                  onOpenLocationModal={() => setLocationModalOpen(true)}
                  verifiedLabel={verifiedLabel}
                />
              ) : (
                /* STAGE 1: PRODUCT-FIRST SEARCH & BRAND VISUAL GALLERY */
                <>
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
                          Search products first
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
                        placeholder="Search any product in English or Sinhala (Fresh Milk, Garlic, Parippu, Milo)..."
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

                  {/* Product Results Stage */}
                  {query.trim() ? (
                    <section className="space-y-5">
                      {/* Brand Filters & Sort Controls */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="text-sm sm:text-base text-zinc-600">
                            Showing{' '}
                            <strong className="text-zinc-900">
                              {visibleGroups.length}
                            </strong>{' '}
                            {visibleGroups.length === 1 ? 'product' : 'products'} for{' '}
                            <strong className="text-zinc-900">
                              {brandFilter === 'ALL'
                                ? query.trim()
                                : `${brandFilter} ${query.trim()}`}
                            </strong>
                            . Tap any product to compare every supermarket and travel cost.
                          </div>

                          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-white border border-zinc-200/90">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400 ml-2 mr-1" />
                            {(
                              [
                                { id: 'relevance', label: 'Best match' },
                                { id: 'price_low', label: 'Lowest price' },
                                { id: 'most_stores', label: 'Most stores' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setSortMode(opt.id)}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                  sortMode === opt.id
                                    ? 'bg-zinc-900 text-white'
                                    : 'text-zinc-600 hover:text-zinc-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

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
                              All brands ({allGroupedProducts.length})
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
                      </div>

                      {/* Visual Product Card Grid */}
                      {visibleGroups.length > 0 ? (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                            {visibleGroups.slice(0, visibleCount).map((group) => (
                              <ProductCard
                                key={group.id}
                                group={group}
                                cartQty={cartQtyById.get(group.id) || 0}
                                onSelect={handleSelectProduct}
                                onQuickAdd={handleAddGroupToCart}
                              />
                            ))}
                          </div>

                          {visibleGroups.length > visibleCount && (
                            <div className="flex justify-center pt-2">
                              <button
                                type="button"
                                onClick={() => setVisibleCount((n) => n + 24)}
                                className="px-6 py-3 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm sm:text-base font-semibold text-zinc-800 shadow-2xs cursor-pointer"
                              >
                                Show more products ({visibleGroups.length - visibleCount} remaining)
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="editorial-card rounded-3xl p-8 text-center space-y-3">
                          <div className="font-display text-2xl font-bold text-zinc-900">
                            No verified products found for &ldquo;{query.trim()}&rdquo;
                          </div>
                          <p className="text-base text-zinc-500">
                            Try a broader word like Fresh Milk, Rice, Dhal, Garlic, Eggs, Soap, or Tea.
                          </p>
                          <button
                            onClick={() => handleQueryChange('Fresh Milk')}
                            className="px-5 py-2.5 rounded-full bg-zinc-900 text-white text-sm font-semibold cursor-pointer"
                          >
                            Reset search
                          </button>
                        </div>
                      )}
                    </section>
                  ) : (
                    <div className="editorial-card rounded-3xl p-8 text-center space-y-2">
                      <div className="font-display text-2xl font-bold text-zinc-900">
                        Search across {catalog.totalProducts.toLocaleString()} real Sri Lankan grocery products
                      </div>
                      <p className="text-base text-zinc-500">
                        Type any product or brand above to see photos, price ranges, and supermarket comparisons.
                      </p>
                    </div>
                  )}
                </>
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
              onJumpToSearch={() => {
                setSelectedGroup(null);
                setView('search');
              }}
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
              {/* Multi-Product Visual Cart */}
              <section className="editorial-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <ShoppingBag className="w-5 h-5 text-emerald-800" />
                    <h1 className="font-display text-2xl font-bold text-zinc-900">
                      Your shopping cart ({totalListQty} {totalListQty === 1 ? 'item' : 'items'})
                    </h1>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGroup(null);
                      setView('search');
                    }}
                    className="px-4 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add another product</span>
                  </button>
                </div>

                {shoppingList.length > 0 ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    {shoppingList.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/90 p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-14 h-14 rounded-xl bg-white border border-zinc-200/80 overflow-hidden shrink-0">
                            <ProductVisual
                              images={entry.referenceImg ? [entry.referenceImg] : []}
                              alt={entry.referenceTitle}
                              className="w-full h-full"
                              iconSize={24}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm sm:text-base font-semibold text-zinc-900 leading-snug line-clamp-2">
                              {entry.referenceTitle}
                            </div>
                            <div className="text-xs text-zinc-500 mt-0.5 truncate">
                              {entry.brandFilter ? `${entry.brandFilter} ` : ''}
                              {entry.referencePack}
                              {entry.referencePrice
                                ? ` from ${formatLkr(entry.referencePrice)}`
                                : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateListQty(entry.id, -1)}
                            className="p-1.5 rounded-full bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-semibold text-sm w-6 text-center tabular-nums">
                            {entry.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateListQty(entry.id, 1)}
                            className="p-1.5 rounded-full bg-white border border-zinc-200 text-zinc-600 hover:text-zinc-900 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveListItem(entry.id)}
                            className="p-1.5 rounded-full text-zinc-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm sm:text-base text-zinc-500">
                    Your cart is empty right now. Add products from the Products tab to calculate your full basket cost across supermarkets, or view the live sample comparison below.
                  </p>
                )}
              </section>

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
            Mila checks {catalog.totalProducts.toLocaleString()} live products across Cargills Food City, SPAR, Glomark, and Arpico Supercentre every 2 hours and links directly to Celeste Daily hubs.
          </div>
          <div>{verifiedLabel}</div>
        </footer>
      </main>

      {/* Floating Persistent Cart Dock (Visible on Products / Detail when Cart has items) */}
      <AnimatePresence>
        {view !== 'plan' && shoppingList.length > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="fixed bottom-[76px] md:bottom-6 inset-x-0 z-30 px-4 pointer-events-none"
          >
            <div className="max-w-xl mx-auto pointer-events-auto">
              <button
                type="button"
                onClick={() => setView('plan')}
                className="w-full px-4 sm:px-5 py-3 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white shadow-[0_18px_45px_rgba(24,24,27,0.28)] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex -space-x-2 shrink-0">
                    {shoppingList.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="w-9 h-9 rounded-full bg-white border-2 border-zinc-900 overflow-hidden"
                      >
                        <ProductVisual
                          images={item.referenceImg ? [item.referenceImg] : []}
                          alt={item.referenceTitle}
                          className="w-full h-full"
                          iconSize={16}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="text-left min-w-0">
                    <div className="text-sm sm:text-base font-semibold truncate">
                      {totalListQty} {totalListQty === 1 ? 'product' : 'products'} in your cart
                    </div>
                    <div className="text-xs text-zinc-300 truncate">
                      See best supermarket, travel cost, and Celeste delivery
                    </div>
                  </div>
                </div>

                <span className="px-3.5 py-1.5 rounded-full bg-emerald-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1 shrink-0">
                  Compare
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Clean Mobile 3-Tab Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-zinc-200 px-4 py-2">
        <div className="max-w-md mx-auto grid grid-cols-3 gap-2">
          {(
            [
              { id: 'search', label: 'Products', icon: Search },
              { id: 'nearby', label: 'Nearby', icon: Compass },
              { id: 'plan', label: 'Cart & Trip', icon: Route },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'search' && view === 'search') {
                    setSelectedGroup(null);
                  }
                  setView(tab.id);
                }}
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
