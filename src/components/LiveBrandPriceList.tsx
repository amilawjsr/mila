import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  MapPin,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Plus,
  Check,
  Store,
} from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { findNearestBranch } from '../data/branches';
import { calculateTripCost } from '../utils/liveData';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import { AnimatedPrice } from './AnimatedNumber';
import type {
  CalculatorTransport,
  FuelAndRideBenchmarks,
  LiveItem,
  LiveListing,
  OfflineSupermarketInfo,
} from '../types/liveMarket';
import type { SupermarketId, UserLocation } from '../types/market';

interface LiveBrandPriceListProps {
  item: LiveItem;
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
  userLocation: UserLocation;
  transport: CalculatorTransport;
  benchmarks: FuelAndRideBenchmarks;
  liveSupermarkets: SupermarketId[];
  offlineSupermarkets: Partial<Record<SupermarketId, OfflineSupermarketInfo>>;
  onAddListingToBasket: (item: LiveItem, listing: LiveListing) => void;
  basketKeys: Set<string>;
}

export const LiveBrandPriceList: React.FC<LiveBrandPriceListProps> = ({
  item,
  selectedBrand,
  onSelectBrand,
  userLocation,
  transport,
  benchmarks,
  liveSupermarkets,
  offlineSupermarkets,
  onAddListingToBasket,
  basketKeys,
}) => {
  const [expandedStore, setExpandedStore] = useState<SupermarketId | null>(null);
  const [sortByTotal, setSortByTotal] = useState<boolean>(false);

  const filteredListings =
    selectedBrand === 'ALL'
      ? item.listings
      : item.listings.filter((l) => l.brand === selectedBrand);

  // Build rows for every live-scraped supermarket
  const liveRows = liveSupermarkets.map((storeId) => {
    const storeListings = filteredListings
      .filter((l) => l.supermarketId === storeId)
      .sort((a, b) => a.normalizedUnitPrice - b.normalizedUnitPrice);

    const bestListing = storeListings[0] || null;
    const nearest = findNearestBranch(storeId, userLocation.lat, userLocation.lng);
    const trip = calculateTripCost(nearest.km, transport, benchmarks);

    return {
      supermarketId: storeId,
      bestListing,
      allListings: storeListings,
      distanceKm: nearest.km,
      branchName: nearest.branch.branchName,
      travelCost: trip.travelCostLkr,
      totalCost: bestListing ? bestListing.shelfPrice + trip.travelCostLkr : null,
    };
  });

  const availableRows = liveRows
    .filter((r) => r.bestListing !== null)
    .sort((a, b) => {
      if (sortByTotal) {
        return (a.totalCost || Infinity) - (b.totalCost || Infinity);
      }
      return (
        (a.bestListing?.normalizedUnitPrice || Infinity) -
        (b.bestListing?.normalizedUnitPrice || Infinity)
      );
    });

  const missingInLiveRows = liveRows.filter((r) => r.bestListing === null);

  const offlineRows = SUPERMARKETS.filter(
    (s) => !liveSupermarkets.includes(s.id)
  ).map((s) => {
    const nearest = findNearestBranch(s.id, userLocation.lat, userLocation.lng);
    return {
      supermarketId: s.id,
      distanceKm: nearest.km,
      branchName: nearest.branch.branchName,
      info: offlineSupermarkets[s.id],
    };
  });

  const lowestNormalized =
    availableRows.length > 0
      ? Math.min(...availableRows.map((r) => r.bestListing!.normalizedUnitPrice))
      : 0;

  return (
    <section className="space-y-5">
      {/* Specific Brand Selector */}
      {item.brands.length > 1 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-sm font-semibold text-zinc-700">
              Filter by specific brand ({item.brands.length} verified)
            </span>
            {selectedBrand !== 'ALL' && (
              <button
                onClick={() => onSelectBrand('ALL')}
                className="text-sm font-medium text-emerald-800 hover:underline cursor-pointer"
              >
                Show all brands
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              onClick={() => onSelectBrand('ALL')}
              className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                selectedBrand === 'ALL'
                  ? 'bg-zinc-900 text-white border-zinc-900'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              All brands ({item.listings.length})
            </button>

            {item.brands.map((brand) => {
              const count = item.listings.filter((l) => l.brand === brand).length;
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  onClick={() => onSelectBrand(brand)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-emerald-800 text-white border-emerald-800'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  {brand} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Section Title + Sort Toggle */}
      <div className="flex flex-wrap items-end justify-between gap-3 px-1 pt-1">
        <div>
          <h2 className="font-display text-2xl font-bold text-zinc-900">
            {selectedBrand === 'ALL'
              ? `Live verified prices for ${item.name}`
              : `${selectedBrand} ${item.name}`}
          </h2>
          <p className="text-sm text-zinc-500 mt-0.5">
            Tap any supermarket to inspect every pack, brand listing, and direct source link
          </p>
        </div>

        <button
          onClick={() => setSortByTotal((v) => !v)}
          className={`px-4 py-2 rounded-full text-sm font-medium border transition-colors cursor-pointer ${
            sortByTotal
              ? 'bg-zinc-900 text-white border-zinc-900'
              : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
          }`}
        >
          {sortByTotal ? 'Sorted with travel cost' : 'Sort with travel cost'}
        </button>
      </div>

      {/* Main Verified Live Supermarkets Card */}
      <div className="editorial-card rounded-3xl overflow-hidden divide-y divide-zinc-100">
        {availableRows.map((row, idx) => {
          const store = SUPERMARKET_MAP[row.supermarketId];
          const best = row.bestListing!;
          const isLowest = best.normalizedUnitPrice === lowestNormalized;
          const isExpanded = expandedStore === row.supermarketId;
          const showNormalizedDiff = best.packLabel !== item.baseUnit;

          return (
            <motion.div
              key={row.supermarketId}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: idx * 0.03 }}
              className="bg-white"
            >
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
                      <span className="text-base sm:text-lg font-semibold text-zinc-900 leading-snug">
                        {store.name}
                      </span>
                      {isLowest && (
                        <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Best verified price
                        </span>
                      )}
                    </div>

                    <div className="text-sm text-zinc-600 mt-0.5 truncate">
                      {best.brand} ({best.packLabel})
                      {row.allListings.length > 1
                        ? ` + ${row.allListings.length - 1} more`
                        : ''}
                    </div>

                    <div className="text-sm text-zinc-500 mt-0.5 flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                        <span className="tabular-nums font-medium text-zinc-700">
                          {row.distanceKm} km
                        </span>
                      </span>

                      <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified live
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price Column */}
                <div className="flex items-center gap-2 sm:gap-4 shrink-0">
                  <div className="text-right">
                    <div className="font-display text-xl sm:text-[26px] font-bold text-zinc-900 leading-none">
                      <AnimatedPrice
                        value={sortByTotal ? row.totalCost! : best.shelfPrice}
                      />
                    </div>
                    <div className="text-xs sm:text-sm text-zinc-500 mt-1 tabular-nums">
                      {sortByTotal && row.travelCost > 0
                        ? `Shelf ${formatLkr(best.shelfPrice)}`
                        : showNormalizedDiff
                        ? `${formatLkr(best.normalizedUnitPrice)} per ${item.baseUnit}`
                        : `Per ${best.packLabel}`}
                    </div>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 sm:w-5 sm:h-5 text-zinc-400 transition-transform duration-200 ${
                      isExpanded ? 'rotate-180 text-zinc-800' : ''
                    }`}
                  />
                </div>
              </button>

              {/* Expanded Drawer: Every Specific Brand & Pack Found at This Supermarket */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden bg-[#FAFAF8] border-t border-zinc-100"
                  >
                    <div className="px-4 sm:px-6 py-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-zinc-600">
                        <span>
                          Closest branch <strong className="text-zinc-900">{row.branchName}</strong> ({row.distanceKm} km)
                        </span>
                        {row.travelCost > 0 && (
                          <span>
                            Est. round trip travel <strong className="text-zinc-900">{formatLkr(row.travelCost)}</strong>
                          </span>
                        )}
                      </div>

                      <div className="space-y-2">
                        {row.allListings.map((listing, lIdx) => {
                          const key = `${item.id}::${listing.supermarketId}::${listing.rawTitle}`;
                          const inBasket = basketKeys.has(key);
                          return (
                            <div
                              key={`${listing.rawTitle}-${lIdx}`}
                              className="bg-white rounded-2xl border border-zinc-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-base font-semibold text-zinc-900">
                                    {listing.rawTitle}
                                  </span>
                                  {!listing.inStock && (
                                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700">
                                      Out of stock
                                    </span>
                                  )}
                                  {listing.verificationStatus === 'price_outlier_checked' && (
                                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800">
                                      Unusual price check source
                                    </span>
                                  )}
                                </div>
                                <div className="text-sm text-zinc-500 flex items-center gap-3 flex-wrap">
                                  <span>Brand {listing.brand}</span>
                                  <span>Pack {listing.packLabel}</span>
                                  <span>
                                    Unit rate {formatLkr(listing.normalizedUnitPrice)} per {item.baseUnit}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                <span className="font-display text-xl font-bold text-zinc-900 tabular-nums">
                                  {formatLkr(listing.shelfPrice)}
                                </span>

                                <a
                                  href={listing.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1.5 rounded-full border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-700 inline-flex items-center gap-1 bg-zinc-50"
                                >
                                  Source
                                  <ExternalLink className="w-3 h-3" />
                                </a>

                                <button
                                  type="button"
                                  onClick={() => onAddListingToBasket(item, listing)}
                                  className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                    inBasket
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                  }`}
                                >
                                  {inBasket ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" /> Added
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" /> Basket
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}

        {/* Live supermarkets that DO NOT currently list this specific item/brand */}
        {missingInLiveRows.map((row) => {
          const store = SUPERMARKET_MAP[row.supermarketId];
          return (
            <div
              key={row.supermarketId}
              className="px-4 sm:px-6 py-4 bg-zinc-50/60 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <SupermarketLogo id={row.supermarketId} size="md" className="opacity-70" />
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-semibold text-zinc-700">
                    {store.name}
                  </div>
                  <div className="text-sm text-zinc-500 mt-0.5 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0" />
                    <span>
                      {selectedBrand === 'ALL'
                        ? `No active online listing found for ${item.name} today`
                        : `${selectedBrand} is not listed here today`}
                    </span>
                  </div>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full bg-zinc-200/70 text-zinc-600 text-xs sm:text-sm font-semibold shrink-0">
                Not available
              </span>
            </div>
          );
        })}
      </div>

      {/* Explicit Transparency Section: Supermarkets Without Open Public Online Catalogs */}
      <div className="rounded-3xl border border-zinc-200/80 bg-white/75 p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center gap-2 text-base font-semibold text-zinc-800">
          <Store className="w-5 h-5 text-zinc-500" />
          <span>Other major Sri Lankan supermarkets near {userLocation.label}</span>
        </div>
        <p className="text-sm text-zinc-500 leading-relaxed">
          To keep every price on Mila strictly accurate, we never estimate or guess prices for chains that do not expose an open online catalog.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {offlineRows.map((row) => {
            const store = SUPERMARKET_MAP[row.supermarketId];
            return (
              <div
                key={row.supermarketId}
                className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <SupermarketLogo id={row.supermarketId} size="sm" />
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-zinc-900 truncate">
                        {store.name}
                      </div>
                      <div className="text-xs text-zinc-500 tabular-nums">
                        {row.distanceKm} km away ({row.branchName})
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {row.info?.reason || 'In-store branch pricing only'}
                  </p>
                </div>

                {row.info?.checkUrl && (
                  <a
                    href={row.info.checkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    Visit {store.shortName} website
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
