import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Truck,
  Clock,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Tag,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { findClosestChainBranch, type IslandBranch } from '../utils/branchStore';
import { fetchRoadRoute } from '../utils/routingService';
import { formatLkr } from '../utils/analytics';
import { sanitizeShelfText } from '../utils/productGrouper';
import { SupermarketLogo } from './SupermarketLogo';
import { RoadRouteMap, type MapStoreNode } from './RoadRouteMap';
import {
  TravelPreferenceBar,
  computeTravelEstimate,
  type TravelProfile,
} from './TravelPreferenceBar';
import { OnlineDeliveryPanel } from './OnlineDeliveryPanel';
import type { FullCatalogPayload, RoadRouteInfo } from '../types/catalog';
import type { SupermarketId, UserLocation } from '../types/market';

export interface MatchedCartLine {
  requestedTitle: string;
  requestedPack?: string;
  matchedTitle: string;
  matchedPack?: string;
  unitPriceLkr: number;
  qty: number;
  lineTotalLkr: number;
  url: string;
}

export interface StoreRoutineInput {
  supermarketId: SupermarketId;
  goodsTotal: number;
  matchedCount: number;
  totalRequestedCount: number;
  missingLabels: string[];
  matchedLines?: MatchedCartLine[];
  sampleSourceUrl: string;
}

interface GoVsOrderPlannerProps {
  catalog: FullCatalogPayload;
  allBranches: IslandBranch[];
  userLocation: UserLocation;
  travelProfile: TravelProfile;
  onChangeTravelProfile: (next: TravelProfile) => void;
  storeInputs: StoreRoutineInput[];
  contextLabel: string;
  onOpenLocationModal: () => void;
}

export const GoVsOrderPlanner: React.FC<GoVsOrderPlannerProps> = ({
  catalog,
  allBranches,
  userLocation,
  travelProfile,
  onChangeTravelProfile,
  storeInputs,
  contextLabel,
  onOpenLocationModal,
}) => {
  const [selectedStoreId, setSelectedStoreId] = useState<SupermarketId | null>(null);
  const [expandedBreakdown, setExpandedBreakdown] = useState<SupermarketId | null>(null);
  const [routesByStore, setRoutesByStore] = useState<Partial<Record<SupermarketId, RoadRouteInfo>>>({});

  // Fetch real OSRM road routes from user's exact location to the true closest branch of each chain
  useEffect(() => {
    let cancelled = false;
    async function loadRoutes() {
      const entries = await Promise.all(
        SUPERMARKETS.map(async (s) => {
          const nearest = findClosestChainBranch(s.id, userLocation.lat, userLocation.lng, allBranches);
          const route = await fetchRoadRoute(
            userLocation.lat,
            userLocation.lng,
            nearest.branch.lat,
            nearest.branch.lng
          );
          return [s.id, route] as const;
        })
      );
      if (cancelled) return;
      const map: Partial<Record<SupermarketId, RoadRouteInfo>> = {};
      for (const [id, r] of entries) {
        map[id] = r;
      }
      setRoutesByStore(map);
    }
    loadRoutes();
    return () => {
      cancelled = true;
    };
  }, [userLocation.lat, userLocation.lng, allBranches]);

  const evaluatedStores = useMemo(() => {
    return storeInputs
      .filter((inp) => inp.matchedCount > 0)
      .map((inp) => {
        const nearest = findClosestChainBranch(
          inp.supermarketId,
          userLocation.lat,
          userLocation.lng,
          allBranches
        );
        const route = routesByStore[inp.supermarketId];
        const oneWayKm = route ? route.distanceKm : nearest.km;
        const driveOneWayMin = route
          ? route.driveMinutes
          : Math.max(3, Math.round(oneWayKm * 3.1));

        const est = computeTravelEstimate(oneWayKm, driveOneWayMin, travelProfile);
        const goAndBuyTotal = inp.goodsTotal + est.travelCostLkr;
        const deliveryFee =
          catalog.benchmarks.supermarketDeliveryFees[inp.supermarketId] ?? 350;
        const orderOnlineTotal = inp.goodsTotal + deliveryFee;

        return {
          ...inp,
          branchName: nearest.branch.name,
          oneWayKm,
          roundTripKm: est.roundTripKm,
          driveOneWayMin,
          totalRoutineMinutes: est.totalRoutineMinutes,
          travelCost: est.travelCostLkr,
          travelShortLabel: est.summaryText,
          goAndBuyTotal,
          deliveryFee,
          orderOnlineTotal,
        };
      })
      .sort((a, b) => {
        if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount;
        return a.goAndBuyTotal - b.goAndBuyTotal;
      });
  }, [storeInputs, userLocation, allBranches, routesByStore, travelProfile, catalog]);

  const bestGo = evaluatedStores[0] || null;
  const bestOrder = useMemo(() => {
    if (evaluatedStores.length === 0) return null;
    return [...evaluatedStores].sort((a, b) => {
      if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount;
      return a.orderOnlineTotal - b.orderOnlineTotal;
    })[0];
  }, [evaluatedStores]);

  const effectiveSelectedStore: SupermarketId | null =
    selectedStoreId || bestGo?.supermarketId || null;

  const mapNodes: MapStoreNode[] = useMemo(() => {
    return SUPERMARKETS.map((s) => {
      const nearest = findClosestChainBranch(s.id, userLocation.lat, userLocation.lng, allBranches);
      const route = routesByStore[s.id];
      const evalMatch = evaluatedStores.find((e) => e.supermarketId === s.id);
      const isLive = catalog.liveSupermarkets.includes(s.id);
      return {
        supermarketId: s.id,
        branchName: nearest.branch.name,
        lat: nearest.branch.lat,
        lng: nearest.branch.lng,
        distanceKm: route ? route.distanceKm : nearest.km,
        driveMinutes: route ? route.driveMinutes : Math.max(3, Math.round(nearest.km * 3)),
        priceLkr: evalMatch ? evalMatch.goodsTotal : null,
        isWinner: Boolean(bestGo && bestGo.supermarketId === s.id),
        statusLabel: isLive ? 'Not listed' : 'In-store',
      };
    });
  }, [userLocation, allBranches, routesByStore, evaluatedStores, bestGo, catalog.liveSupermarkets]);

  const activeRoute = effectiveSelectedStore
    ? routesByStore[effectiveSelectedStore] || null
    : null;

  const recommendation = useMemo(() => {
    if (!bestGo || !bestOrder) return null;
    const diffDeliveryMinusGo = bestOrder.orderOnlineTotal - bestGo.goAndBuyTotal;

    if (diffDeliveryMinusGo <= 0) {
      return {
        winner: 'order' as const,
        headline: `Order online from ${SUPERMARKET_MAP[bestOrder.supermarketId].name}`,
        reason: `Ordering online saves you ${formatLkr(Math.abs(diffDeliveryMinusGo))} compared to travelling and saves ${bestGo.totalRoutineMinutes} minutes.`,
      };
    }

    if (diffDeliveryMinusGo <= 120 && bestGo.totalRoutineMinutes >= 25) {
      return {
        winner: 'order' as const,
        headline: `Order online from ${SUPERMARKET_MAP[bestOrder.supermarketId].name} to save time`,
        reason: `Going yourself only saves ${formatLkr(diffDeliveryMinusGo)} while taking about ${bestGo.totalRoutineMinutes} minutes (${bestGo.roundTripKm} km round trip).`,
      };
    }

    return {
      winner: 'go' as const,
      headline: `Go and buy at ${bestGo.branchName}`,
      reason: `Products cost ${formatLkr(bestGo.goodsTotal)} plus ${formatLkr(bestGo.travelCost)} for travel, saving you ${formatLkr(diffDeliveryMinusGo)} over delivery for ${bestGo.totalRoutineMinutes} minutes of your time.`,
    };
  }, [bestGo, bestOrder]);

  const maxVisualCost = Math.max(
    1,
    ...evaluatedStores.map((e) => Math.max(e.goAndBuyTotal, e.orderOnlineTotal))
  );

  const directOnlineOptions = useMemo(
    () =>
      evaluatedStores.map((row) => ({
        supermarketId: row.supermarketId,
        productPriceLkr: row.goodsTotal,
        deliveryFeeLkr: row.deliveryFee,
        orderUrl: row.sampleSourceUrl || 'https://cargillsonline.com/',
      })),
    [evaluatedStores]
  );

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
            Total cart cost, travel, and best supermarket
          </h2>
          <p className="text-base text-zinc-600 mt-1">
            Comparing {contextLabel} from {userLocation.label} with real road distance and time
          </p>
        </div>

        <button
          onClick={onOpenLocationModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-semibold text-zinc-800 cursor-pointer"
        >
          <MapPin className="w-4 h-4 text-emerald-700" />
          <span>{userLocation.label}</span>
        </button>
      </div>

      {/* 1-Tap Guided Travel, Fuel Type (Petrol/Diesel) & Mileage Selector */}
      <TravelPreferenceBar
        profile={travelProfile}
        onChange={onChangeTravelProfile}
        defaultOpen={true}
      />

      {/* Zero-Confusion Visual Verdict Card */}
      {recommendation && bestGo && bestOrder && (
        <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-6">
          <div className="space-y-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                recommendation.winner === 'go'
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-indigo-100 text-indigo-900'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {recommendation.winner === 'go'
                ? 'Smartest option: Go and buy'
                : 'Smartest option: Order online'}
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
              {recommendation.headline}
            </h3>
            <p className="text-base text-zinc-600 leading-relaxed max-w-3xl">
              {recommendation.reason}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option 1 */}
            <div
              className={`rounded-2xl p-5 border space-y-3 ${
                recommendation.winner === 'go'
                  ? 'bg-emerald-50/45 border-emerald-300'
                  : 'bg-[#FAFAF8] border-zinc-200/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-semibold text-zinc-700">
                  Option 1: Go to {SUPERMARKET_MAP[bestGo.supermarketId].shortName}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 bg-white px-2.5 py-1 rounded-full border border-zinc-200 whitespace-nowrap">
                  <Clock className="w-3.5 h-3.5" />
                  ~{bestGo.totalRoutineMinutes} min ({bestGo.roundTripKm} km)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <div className="text-xs text-zinc-500">Product price</div>
                  <div className="font-display text-lg sm:text-2xl font-bold text-emerald-800 tabular-nums whitespace-nowrap mt-0.5">
                    {formatLkr(bestGo.goodsTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Travel cost</div>
                  <div className="font-display text-base sm:text-xl font-bold text-amber-700 tabular-nums whitespace-nowrap mt-1">
                    +{formatLkr(bestGo.travelCost)}
                  </div>
                </div>
                <div className="border-l border-zinc-200 pl-2.5 sm:pl-3">
                  <div className="text-xs text-zinc-500">Total spent</div>
                  <div className="font-display text-base sm:text-xl font-bold text-zinc-900 tabular-nums whitespace-nowrap mt-1">
                    {formatLkr(bestGo.goAndBuyTotal)}
                  </div>
                </div>
              </div>
            </div>

            {/* Option 2 */}
            <div
              className={`rounded-2xl p-5 border space-y-3 ${
                recommendation.winner === 'order'
                  ? 'bg-indigo-50/45 border-indigo-300'
                  : 'bg-[#FAFAF8] border-zinc-200/90'
              }`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm font-semibold text-zinc-700">
                  Option 2: Order online ({SUPERMARKET_MAP[bestOrder.supermarketId].shortName})
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-800 bg-white px-2.5 py-1 rounded-full border border-indigo-200 whitespace-nowrap">
                  <Truck className="w-3.5 h-3.5" />
                  0 min travel
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <div className="text-xs text-zinc-500">Product price</div>
                  <div className="font-display text-lg sm:text-2xl font-bold text-emerald-800 tabular-nums whitespace-nowrap mt-0.5">
                    {formatLkr(bestOrder.goodsTotal)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500">Delivery fee</div>
                  <div className="font-display text-base sm:text-xl font-bold text-indigo-700 tabular-nums whitespace-nowrap mt-1">
                    +{formatLkr(bestOrder.deliveryFee)}
                  </div>
                </div>
                <div className="border-l border-zinc-200 pl-2.5 sm:pl-3">
                  <div className="text-xs text-zinc-500">Total spent</div>
                  <div className="font-display text-base sm:text-xl font-bold text-zinc-900 tabular-nums whitespace-nowrap mt-1">
                    {formatLkr(bestOrder.orderOnlineTotal)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Road Route Map */}
      <RoadRouteMap
        userLocation={userLocation}
        stores={mapNodes}
        selectedStoreId={effectiveSelectedStore}
        onSelectStore={setSelectedStoreId}
        activeRoute={activeRoute}
      />

      {/* Store-by-Store Clear Equation Cards */}
      <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl font-bold text-zinc-900">
            Supermarket breakdown
          </h3>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-zinc-600">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-sm bg-emerald-600" />
              Product price
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-sm bg-amber-400" />
              Travel cost
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3 h-3 rounded-sm bg-indigo-400" />
              Delivery fee
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {evaluatedStores.map((row, idx) => {
            const store = SUPERMARKET_MAP[row.supermarketId];
            const isSelected = effectiveSelectedStore === row.supermarketId;
            const isExpanded = expandedBreakdown === row.supermarketId;
            const goodsPct = Math.max(12, Math.round((row.goodsTotal / maxVisualCost) * 100));
            const travelPct = Math.round((row.travelCost / maxVisualCost) * 100);
            const deliveryPct = Math.round((row.deliveryFee / maxVisualCost) * 100);

            return (
              <div
                key={row.supermarketId}
                onClick={() => setSelectedStoreId(row.supermarketId)}
                className={`w-full text-left p-5 rounded-3xl border transition-all cursor-pointer space-y-4 ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-50/75 shadow-sm'
                    : idx === 0
                    ? 'border-emerald-300 bg-emerald-50/25'
                    : 'border-zinc-200/90 bg-white hover:border-zinc-300'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SupermarketLogo id={row.supermarketId} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-lg font-semibold text-zinc-900">
                          {store.name}
                        </span>
                        {idx === 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                            Best overall value
                          </span>
                        )}
                        {row.totalRequestedCount > 1 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-700">
                            {row.matchedCount} of {row.totalRequestedCount} items matched
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-zinc-500 mt-0.5">
                        {row.branchName} ({row.oneWayKm} km away, ~{row.totalRoutineMinutes} min trip)
                      </div>
                    </div>
                  </div>

                  {/* 3-Column Equation: Products (Bold Hero) + Travel = Total */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-5 bg-white rounded-2xl border border-zinc-200/80 px-3 sm:px-4 py-3 shrink-0">
                    <div>
                      <div className="text-xs font-medium text-emerald-800 flex items-center gap-1">
                        <Tag className="w-3 h-3 shrink-0" />
                        Products
                      </div>
                      <div className="font-display text-lg sm:text-2xl font-bold text-emerald-800 tabular-nums whitespace-nowrap leading-tight mt-0.5">
                        {formatLkr(row.goodsTotal)}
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
                        {formatLkr(row.goAndBuyTotal)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Dual Stacked Bars: Go vs Delivery */}
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-xs">
                    <span className="col-span-3 sm:col-span-2 font-semibold text-zinc-700 whitespace-nowrap">
                      <span className="sm:hidden">Go</span>
                      <span className="hidden sm:inline">Go yourself</span>
                    </span>
                    <div className="col-span-6 sm:col-span-8 h-3 rounded-full bg-zinc-100 overflow-hidden flex">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${goodsPct}%` }}
                        transition={{ duration: 0.45 }}
                        className="h-full bg-emerald-600"
                      />
                      {travelPct > 0 && (
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${travelPct}%` }}
                          transition={{ duration: 0.45, delay: 0.05 }}
                          className="h-full bg-amber-400"
                        />
                      )}
                    </div>
                    <span className="col-span-3 sm:col-span-2 text-right font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                      {formatLkr(row.goAndBuyTotal)}
                    </span>
                  </div>

                  <div className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-xs">
                    <span className="col-span-3 sm:col-span-2 font-medium text-zinc-500 whitespace-nowrap">
                      Delivery
                    </span>
                    <div className="col-span-6 sm:col-span-8 h-3 rounded-full bg-zinc-100 overflow-hidden flex">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${goodsPct}%` }}
                        transition={{ duration: 0.45 }}
                        className="h-full bg-emerald-600/75"
                      />
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${deliveryPct}%` }}
                        transition={{ duration: 0.45, delay: 0.05 }}
                        className="h-full bg-indigo-400"
                      />
                    </div>
                    <span className="col-span-3 sm:col-span-2 text-right font-medium text-zinc-600 tabular-nums whitespace-nowrap">
                      {formatLkr(row.orderOnlineTotal)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 pt-1">
                  <span>{row.travelShortLabel}</span>
                  <div className="flex items-center gap-3">
                    <span>Direct delivery fee {formatLkr(row.deliveryFee)}</span>
                    {row.matchedLines && row.matchedLines.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedBreakdown(isExpanded ? null : row.supermarketId);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline cursor-pointer"
                      >
                        <span>{isExpanded ? 'Hide item prices' : 'See item prices'}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${
                            isExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && row.matchedLines && row.matchedLines.length > 0 && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="rounded-2xl bg-white border border-zinc-200/80 divide-y divide-zinc-100 overflow-hidden"
                  >
                    {row.matchedLines.map((line, lIdx) => {
                      const packDiffers =
                        line.requestedPack &&
                        line.matchedPack &&
                        line.requestedPack.toLowerCase() !== line.matchedPack.toLowerCase();
                      return (
                        <div
                          key={`${line.matchedTitle}-${lIdx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-zinc-900 truncate">
                              {sanitizeShelfText(line.matchedTitle)}
                            </div>
                            <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-2">
                              <span>
                                Qty {line.qty} x {formatLkr(line.unitPriceLkr)}
                              </span>
                              {packDiffers && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-medium">
                                  Sold as {line.matchedPack}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-semibold text-zinc-900 tabular-nums whitespace-nowrap">
                              {formatLkr(line.lineTotalLkr)}
                            </span>
                            <a
                              href={line.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-800 hover:text-emerald-950"
                              title="Verify price on supermarket site"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {row.missingLabels.length > 0 && (
                  <div className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Not listed at {store.shortName}: {row.missingLabels.join(', ')}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Online Shops & Celeste Daily Quick-Commerce Comparison */}
      <OnlineDeliveryPanel
        catalog={catalog}
        userLocation={userLocation}
        directOptions={directOnlineOptions}
        itemLabel={contextLabel}
        lowestShelfPriceLkr={bestGo ? bestGo.goodsTotal : null}
      />
    </div>
  );
};
