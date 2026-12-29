import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Plus,
  Minus,
  ShoppingBag,
  ShieldCheck,
  ExternalLink,
  MapPin,
  Clock,
  Tag,
  Store,
  AlertCircle,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { findClosestChainBranch, type IslandBranch } from '../utils/branchStore';
import { sanitizeShelfText } from '../utils/productGrouper';
import { ProductVisual } from './ProductVisual';
import { SupermarketLogo } from './SupermarketLogo';
import {
  TravelPreferenceBar,
  computeTravelEstimate,
  type TravelProfile,
} from './TravelPreferenceBar';
import { OnlineDeliveryPanel } from './OnlineDeliveryPanel';
import type { FullCatalogPayload, ProductGroup } from '../types/catalog';
import type { UserLocation } from '../types/market';

interface ProductDetailViewProps {
  group: ProductGroup;
  catalog: FullCatalogPayload;
  allBranches: IslandBranch[];
  userLocation: UserLocation;
  travelProfile: TravelProfile;
  onChangeTravelProfile: (next: TravelProfile) => void;
  cartQty: number;
  totalCartCount: number;
  onAddToCart: (group: ProductGroup) => void;
  onUpdateCartQty: (delta: number) => void;
  onBack: () => void;
  onOpenCart: () => void;
  onOpenLocationModal: () => void;
  verifiedLabel: string;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  group,
  catalog,
  allBranches,
  userLocation,
  travelProfile,
  onChangeTravelProfile,
  cartQty,
  totalCartCount,
  onAddToCart,
  onUpdateCartQty,
  onBack,
  onOpenCart,
  onOpenLocationModal,
  verifiedLabel,
}) => {
  const storeRows = useMemo(() => {
    return group.offers
      .map((offer) => {
        const nearest = findClosestChainBranch(
          offer.s,
          userLocation.lat,
          userLocation.lng,
          allBranches
        );
        const driveMin = Math.max(3, Math.round(nearest.km * 3));
        const travel = computeTravelEstimate(nearest.km, driveMin, travelProfile);
        const deliveryFee =
          catalog.benchmarks.supermarketDeliveryFees[offer.s] ?? 350;

        return {
          offer,
          branchName: nearest.branch.name,
          distanceKm: nearest.km,
          travelCost: travel.travelCostLkr,
          routineMinutes: travel.totalRoutineMinutes,
          travelSummary: travel.summaryText,
          goTotal: offer.p + travel.travelCostLkr,
          deliveryFee,
          deliveredTotal: offer.p + deliveryFee,
          diffFromLowest: offer.p - group.minPrice,
        };
      })
      .sort((a, b) => a.offer.p - b.offer.p || a.distanceKm - b.distanceKm);
  }, [group, userLocation, allBranches, travelProfile, catalog]);

  const bestGoRow = useMemo(() => {
    if (storeRows.length === 0) return null;
    return [...storeRows].sort((a, b) => a.goTotal - b.goTotal)[0];
  }, [storeRows]);

  const missingLiveStores = useMemo(() => {
    const present = new Set(group.offers.map((o) => o.s));
    return catalog.liveSupermarkets.filter((sId) => !present.has(sId));
  }, [catalog.liveSupermarkets, group.offers]);

  const offlineSupermarkets = useMemo(
    () => SUPERMARKETS.filter((s) => !catalog.liveSupermarkets.includes(s.id)),
    [catalog.liveSupermarkets]
  );

  const directOnlineOptions = useMemo(
    () =>
      storeRows.map((row) => ({
        supermarketId: row.offer.s,
        productPriceLkr: row.offer.p,
        deliveryFeeLkr: row.deliveryFee,
        orderUrl: row.offer.url,
      })),
    [storeRows]
  );

  const maxRowCost = Math.max(1, ...storeRows.map((r) => r.goTotal));

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24 }}
      className="space-y-7"
    >
      {/* Clean Top Navigation Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-zinc-50 border border-zinc-200 text-sm sm:text-base font-semibold text-zinc-800 shadow-2xs transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to products</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-medium text-zinc-700 cursor-pointer"
          >
            <Search className="w-4 h-4 text-zinc-500" />
            <span>Add another product</span>
          </button>

          {totalCartCount > 0 && (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>View cart ({totalCartCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* HERO PRODUCT SHOWCASE */}
      <section className="editorial-card rounded-[32px] p-6 sm:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
          {/* Large Real Product Image */}
          <div className="md:col-span-5">
            <div className="aspect-square max-h-[300px] mx-auto w-full rounded-3xl bg-white border border-zinc-200/80 p-5 flex items-center justify-center shadow-[0_6px_24px_rgba(24,24,27,0.04)]">
              <ProductVisual
                images={group.images}
                alt={group.displayName}
                variant="detail"
                className="w-full h-full rounded-2xl"
                iconSize={72}
                eager={true}
              />
            </div>
          </div>

          {/* Product Info, Price Range & Add to Cart */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {group.brand && (
                  <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold uppercase tracking-wider text-emerald-900">
                    {group.brand}
                  </span>
                )}
                {group.packLabel && (
                  <span className="px-3 py-1 rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700">
                    {group.packLabel}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  {verifiedLabel}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900 leading-tight">
                {group.displayName}
              </h1>
            </div>

            {/* Lowest vs Highest Price Range Summary */}
            <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/90 p-5 space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 items-end">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                    Lowest shelf price
                  </div>
                  <div className="font-display text-3xl sm:text-4xl font-bold text-emerald-800 tabular-nums whitespace-nowrap leading-none mt-1">
                    {formatLkr(group.minPrice)}
                  </div>
                  <div className="text-xs text-zinc-500 mt-1">
                    at {SUPERMARKET_MAP[group.lowestStoreId].shortName}
                  </div>
                </div>

                {group.storeCount >= 2 && (
                  <div className="border-l border-zinc-200 pl-4">
                    <div className="text-xs font-medium text-zinc-500">
                      Highest price
                    </div>
                    <div className="font-display text-2xl sm:text-3xl font-bold text-zinc-700 tabular-nums whitespace-nowrap leading-none mt-1">
                      {formatLkr(group.maxPrice)}
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">
                      across {group.storeCount} supermarkets
                    </div>
                  </div>
                )}

                {group.bestUnitPrice > 0 && group.unitType && (
                  <div className="col-span-2 lg:col-span-1 lg:border-l border-zinc-200 lg:pl-4 pt-2 lg:pt-0 border-t lg:border-t-0">
                    <div className="text-xs font-medium text-zinc-500">
                      Best unit rate
                    </div>
                    <div className="text-lg font-bold text-zinc-900 tabular-nums whitespace-nowrap mt-0.5">
                      {formatLkr(group.bestUnitPrice)} / {group.unitType}
                    </div>
                  </div>
                )}
              </div>

              {group.savingsLkr >= 10 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-950 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800" />
                  Save {formatLkr(group.savingsLkr)} per item by choosing {SUPERMARKET_MAP[group.lowestStoreId].name}
                </div>
              )}
            </div>

            {/* Cart CTA Controls */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {cartQty === 0 ? (
                <button
                  type="button"
                  onClick={() => onAddToCart(group)}
                  className="px-7 py-3.5 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-base font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                  <span>Add to cart to compare full trip</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-emerald-50 border border-emerald-300">
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(-1)}
                      className="p-1 rounded-full bg-white border border-emerald-200 text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-semibold text-base text-emerald-950 tabular-nums min-w-[78px] text-center">
                      {cartQty} in cart
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateCartQty(1)}
                      className="p-1 rounded-full bg-white border border-emerald-200 text-emerald-900 hover:bg-emerald-100 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="px-6 py-3 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Compare cart and travel cost</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* GUIDED 1-TAP TRAVEL & FUEL SELECTOR */}
      <TravelPreferenceBar
        profile={travelProfile}
        onChange={onChangeTravelProfile}
        defaultOpen={false}
      />

      {/* ALL SUPERMARKETS CARRYING THIS PRODUCT */}
      <section className="editorial-card rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-800">
              <Store className="w-3.5 h-3.5" />
              Where to buy in store
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-0.5">
              Supermarket prices and travel cost
            </h2>
            <p className="text-sm sm:text-base text-zinc-500 mt-1">
              Product price is highlighted first with your round-trip travel cost from {userLocation.label} shown clearly beside it
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenLocationModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAFAF8] hover:bg-zinc-100 border border-zinc-200 text-sm font-semibold text-zinc-800 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-emerald-700" />
            <span>{userLocation.label}</span>
          </button>
        </div>

        <div className="space-y-3.5">
          {storeRows.map((row, idx) => {
            const store = SUPERMARKET_MAP[row.offer.s];
            const isCheapestShelf = idx === 0;
            const isBestTotal =
              bestGoRow && bestGoRow.offer.s === row.offer.s && storeRows.length > 1;
            const goodsPct = Math.max(14, Math.round((row.offer.p / maxRowCost) * 100));
            const travelPct = Math.round((row.travelCost / maxRowCost) * 100);

            return (
              <div
                key={row.offer.s}
                className={`p-5 rounded-3xl border space-y-4 transition-all ${
                  isCheapestShelf
                    ? 'bg-emerald-50/40 border-emerald-300'
                    : 'bg-white border-zinc-200/90'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <SupermarketLogo id={row.offer.s} size="md" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-semibold text-zinc-900">
                          {store.name}
                        </span>
                        {isCheapestShelf && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                            Lowest shelf price
                          </span>
                        )}
                        {isBestTotal && !isCheapestShelf && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900">
                            Lowest with travel
                          </span>
                        )}
                        {row.diffFromLowest > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600">
                            +{formatLkr(row.diffFromLowest)} vs lowest
                          </span>
                        )}
                      </div>

                      <div className="text-sm text-zinc-700 truncate">
                        {sanitizeShelfText(row.offer.t)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-500">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                          {row.branchName} ({row.distanceKm} km)
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-zinc-400" />
                          ~{row.routineMinutes} min trip
                        </span>
                        <a
                          href={row.offer.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                        >
                          Verify price
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Crystal-Clear 3-Part Price Equation: Product + Travel = Total */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-5 bg-white rounded-2xl border border-zinc-200/80 px-3 sm:px-4 py-3 shrink-0">
                    <div>
                      <div className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                        <Tag className="w-3 h-3 shrink-0" />
                        Product
                      </div>
                      <div className="font-display text-lg sm:text-2xl font-bold text-emerald-800 tabular-nums whitespace-nowrap leading-tight mt-0.5">
                        {formatLkr(row.offer.p)}
                      </div>
                    </div>

                    <div className="border-l border-zinc-100 pl-2 sm:pl-3">
                      <div className="text-xs font-medium text-amber-700">Travel</div>
                      <div className="font-display text-base sm:text-xl font-bold text-amber-700 tabular-nums whitespace-nowrap leading-tight mt-1">
                        +{formatLkr(row.travelCost)}
                      </div>
                    </div>

                    <div className="border-l border-zinc-200 pl-2 sm:pl-3">
                      <div className="text-xs font-medium text-zinc-500">Total</div>
                      <div className="font-display text-base sm:text-xl font-bold text-zinc-900 tabular-nums whitespace-nowrap leading-tight mt-1">
                        {formatLkr(row.goTotal)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Proportional Visual Bar */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-2.5 rounded-full bg-zinc-100 overflow-hidden flex">
                    <div
                      style={{ width: `${goodsPct}%` }}
                      className="h-full bg-emerald-600 transition-all duration-300"
                    />
                    {travelPct > 0 && (
                      <div
                        style={{ width: `${travelPct}%` }}
                        className="h-full bg-amber-400 transition-all duration-300"
                      />
                    )}
                  </div>
                  <span className="text-xs text-zinc-500 whitespace-nowrap">
                    {row.travelSummary}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Transparent Unavailable & In-Store Notice */}
        {(missingLiveStores.length > 0 || offlineSupermarkets.length > 0) && (
          <div className="pt-3 border-t border-zinc-100 space-y-2.5 text-sm text-zinc-600">
            {missingLiveStores.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <AlertCircle className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>
                  Exact pack not listed online today at{' '}
                  <strong className="text-zinc-800">
                    {missingLiveStores.map((id) => SUPERMARKET_MAP[id].shortName).join(', ')}
                  </strong>
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-zinc-500">
              <span>In-store or login-only chains (not publicly scrapable):</span>
              {offlineSupermarkets.map((s) => (
                <span
                  key={s.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAFAF8] border border-zinc-200/80 text-zinc-700"
                >
                  <SupermarketLogo id={s.id} size="xs" />
                  <span>{s.shortName}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ONLINE SHOPS & CELESTE DAILY QUICK-COMMERCE COMPARISON */}
      <OnlineDeliveryPanel
        catalog={catalog}
        userLocation={userLocation}
        directOptions={directOnlineOptions}
        itemLabel={group.displayName}
        lowestShelfPriceLkr={group.minPrice}
      />
    </motion.div>
  );
};
