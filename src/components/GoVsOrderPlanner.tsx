import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Car,
  Bike,
  Footprints,
  Navigation,
  Truck,
  Clock,
  Fuel,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Tag,
} from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { findNearestBranch } from '../data/branches';
import { fetchRoadRoute } from '../utils/routingService';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import { RoadRouteMap, type MapStoreNode } from './RoadRouteMap';
import type {
  FullCatalogPayload,
  RoadRouteInfo,
  RoutineTransport,
} from '../types/catalog';
import type { SupermarketId, UserLocation } from '../types/market';

export interface StoreRoutineInput {
  supermarketId: SupermarketId;
  goodsTotal: number;
  matchedCount: number;
  totalRequestedCount: number;
  missingLabels: string[];
  sampleSourceUrl: string;
}

interface GoVsOrderPlannerProps {
  catalog: FullCatalogPayload;
  userLocation: UserLocation;
  storeInputs: StoreRoutineInput[];
  contextLabel: string;
  onOpenLocationModal: () => void;
}

const TRANSPORT_MODES: Array<{
  id: RoutineTransport;
  label: string;
  note: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'car', label: 'Your Car', note: 'Set km/L', icon: Car },
  { id: 'motorbike', label: 'Motorbike', note: 'Set km/L', icon: Bike },
  { id: 'bicycle', label: 'Bicycle', note: 'Zero fuel', icon: Bike },
  { id: 'walk', label: 'Walk', note: 'Zero fuel', icon: Footprints },
  { id: 'tuk', label: 'PickMe Tuk', note: 'Ride hail', icon: Navigation },
  { id: 'ride_car', label: 'Uber / Zip', note: 'Ride hail', icon: Car },
];

export const GoVsOrderPlanner: React.FC<GoVsOrderPlannerProps> = ({
  catalog,
  userLocation,
  storeInputs,
  contextLabel,
  onOpenLocationModal,
}) => {
  const [transport, setTransport] = useState<RoutineTransport>('car');
  const [carKmPerL, setCarKmPerL] = useState<number>(catalog.benchmarks.defaultCarKmPerLitre);
  const [bikeKmPerL, setBikeKmPerL] = useState<number>(catalog.benchmarks.defaultBikeKmPerLitre);
  const [petrolPrice, setPetrolPrice] = useState<number>(catalog.benchmarks.petrol92LkrPerLitre);
  const [selectedStoreId, setSelectedStoreId] = useState<SupermarketId | null>(null);

  const [routesByStore, setRoutesByStore] = useState<Partial<Record<SupermarketId, RoadRouteInfo>>>({});

  useEffect(() => {
    let cancelled = false;
    async function loadRoutes() {
      const entries = await Promise.all(
        SUPERMARKETS.map(async (s) => {
          const nearest = findNearestBranch(s.id, userLocation.lat, userLocation.lng);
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
  }, [userLocation.lat, userLocation.lng]);

  const evaluatedStores = useMemo(() => {
    return storeInputs
      .filter((inp) => inp.matchedCount > 0)
      .map((inp) => {
        const nearest = findNearestBranch(inp.supermarketId, userLocation.lat, userLocation.lng);
        const route = routesByStore[inp.supermarketId];
        const oneWayKm = route ? route.distanceKm : nearest.km;
        const roundTripKm = Number((oneWayKm * 2).toFixed(1));
        const driveOneWayMin = route ? route.driveMinutes : Math.max(3, Math.round(oneWayKm * 3.1));

        let travelCost = 0;
        let roundTripMinutes = 0;
        let travelShortLabel = '';

        switch (transport) {
          case 'car': {
            const litres = roundTripKm / Math.max(4, carKmPerL);
            travelCost = Math.round(litres * petrolPrice);
            roundTripMinutes = driveOneWayMin * 2;
            travelShortLabel = `${roundTripKm} km petrol (${carKmPerL} km/L)`;
            break;
          }
          case 'motorbike': {
            const litres = roundTripKm / Math.max(15, bikeKmPerL);
            travelCost = Math.round(litres * petrolPrice);
            roundTripMinutes = Math.max(4, Math.round(driveOneWayMin * 1.65));
            travelShortLabel = `${roundTripKm} km bike fuel (${bikeKmPerL} km/L)`;
            break;
          }
          case 'bicycle': {
            travelCost = 0;
            roundTripMinutes = Math.max(6, Math.round((roundTripKm / 15) * 60));
            travelShortLabel = `${roundTripKm} km cycling`;
            break;
          }
          case 'walk': {
            travelCost = 0;
            roundTripMinutes = Math.max(6, Math.round((roundTripKm / 4.8) * 60));
            travelShortLabel = `${roundTripKm} km walking`;
            break;
          }
          case 'tuk': {
            const eachWay = Math.round(
              catalog.benchmarks.tukBaseLkr +
                Math.max(0, oneWayKm - 1) * catalog.benchmarks.tukPerKmLkr
            );
            travelCost = eachWay * 2;
            roundTripMinutes = Math.max(5, Math.round(driveOneWayMin * 1.85));
            travelShortLabel = `Tuk (${formatLkr(eachWay)} each way)`;
            break;
          }
          case 'ride_car': {
            const eachWay = Math.round(
              catalog.benchmarks.rideCarBaseLkr +
                Math.max(0, oneWayKm - 1) * catalog.benchmarks.rideCarPerKmLkr
            );
            travelCost = eachWay * 2;
            roundTripMinutes = driveOneWayMin * 2;
            travelShortLabel = `Ride car (${formatLkr(eachWay)} each way)`;
            break;
          }
        }

        const totalRoutineMinutes = roundTripMinutes + 10;
        const goAndBuyTotal = inp.goodsTotal + travelCost;
        const deliveryFee =
          catalog.benchmarks.supermarketDeliveryFees[inp.supermarketId] ?? 350;
        const orderOnlineTotal = inp.goodsTotal + deliveryFee;

        return {
          ...inp,
          branchName: nearest.branch.branchName,
          oneWayKm,
          roundTripKm,
          driveOneWayMin,
          roundTripMinutes,
          totalRoutineMinutes,
          travelCost,
          travelShortLabel,
          goAndBuyTotal,
          deliveryFee,
          orderOnlineTotal,
        };
      })
      .sort((a, b) => {
        if (b.matchedCount !== a.matchedCount) return b.matchedCount - a.matchedCount;
        return a.goAndBuyTotal - b.goAndBuyTotal;
      });
  }, [storeInputs, userLocation, routesByStore, transport, carKmPerL, bikeKmPerL, petrolPrice, catalog]);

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
      const nearest = findNearestBranch(s.id, userLocation.lat, userLocation.lng);
      const route = routesByStore[s.id];
      const evalMatch = evaluatedStores.find((e) => e.supermarketId === s.id);
      const isLive = catalog.liveSupermarkets.includes(s.id);
      return {
        supermarketId: s.id,
        branchName: nearest.branch.branchName,
        lat: nearest.branch.lat,
        lng: nearest.branch.lng,
        distanceKm: route ? route.distanceKm : nearest.km,
        driveMinutes: route ? route.driveMinutes : Math.max(3, Math.round(nearest.km * 3)),
        priceLkr: evalMatch ? evalMatch.goodsTotal : null,
        isWinner: Boolean(bestGo && bestGo.supermarketId === s.id),
        statusLabel: isLive ? 'Not listed' : 'In-store',
      };
    });
  }, [userLocation, routesByStore, evaluatedStores, bestGo, catalog.liveSupermarkets]);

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
        reason: `Ordering online saves you ${formatLkr(Math.abs(diffDeliveryMinusGo))} compared to travelling AND saves ${bestGo.totalRoutineMinutes} minutes.`,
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

  return (
    <div className="space-y-6">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
            Product price, travel cost, and best choice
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

      {/* Zero-Confusion Visual Verdict Card (Always separates Product Price + Travel vs Delivery!) */}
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

          {/* Crystal-Clear Visual Side-by-Side: Go Yourself vs Direct Delivery */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option A: Go and Buy */}
            <div
              className={`rounded-2xl p-5 border space-y-3 ${
                recommendation.winner === 'go'
                  ? 'bg-emerald-50/45 border-emerald-300'
                  : 'bg-[#FAFAF8] border-zinc-200/90'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-700">
                  Option 1: Go to {SUPERMARKET_MAP[bestGo.supermarketId].shortName}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 bg-white px-2.5 py-1 rounded-full border border-zinc-200">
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

            {/* Option B: Order Online */}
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

      {/* Transport Mode & Visual Breakdown Matrix */}
      <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="space-y-3">
          <div className="text-base font-semibold text-zinc-900">
            Select how you travel to see exact fuel or ride cost
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {TRANSPORT_MODES.map((m) => {
              const Icon = m.icon;
              const active = transport === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setTransport(m.id)}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                      : 'bg-[#FAFAF8] text-zinc-800 border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-emerald-300' : 'text-zinc-500'}`} />
                  <div className="text-sm font-semibold leading-tight">{m.label}</div>
                  <div className={`text-xs mt-0.5 ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                    {m.note}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fuel Economy Sliders for Car or Motorbike */}
        {(transport === 'car' || transport === 'motorbike') && (
          <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                  <Fuel className="w-4 h-4 text-emerald-700" />
                  {transport === 'car' ? 'Your car mileage' : 'Your motorbike mileage'}
                </span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  {transport === 'car' ? `${carKmPerL} km / L` : `${bikeKmPerL} km / L`}
                </span>
              </div>
              <input
                type="range"
                min={transport === 'car' ? 6 : 25}
                max={transport === 'car' ? 25 : 70}
                step={1}
                value={transport === 'car' ? carKmPerL : bikeKmPerL}
                onChange={(e) =>
                  transport === 'car'
                    ? setCarKmPerL(Number(e.target.value))
                    : setBikeKmPerL(Number(e.target.value))
                }
                className="w-full accent-emerald-800 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-zinc-500">
                <span>{transport === 'car' ? '6 km/L (SUV)' : '25 km/L (Heavy)'}</span>
                <span>{transport === 'car' ? '25 km/L (Hybrid)' : '70 km/L (Commuter)'}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-800">Fuel price per litre</span>
                <span className="font-bold text-zinc-900 tabular-nums">
                  Rs. {petrolPrice} / L
                </span>
              </div>
              <input
                type="range"
                min={260}
                max={420}
                step={1}
                value={petrolPrice}
                onChange={(e) => setPetrolPrice(Number(e.target.value))}
                className="w-full accent-emerald-800 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-zinc-500">
                <span>Diesel Rs. {catalog.benchmarks.autoDieselLkrPerLitre}</span>
                <span>Petrol 92 Rs. {catalog.benchmarks.petrol92LkrPerLitre}</span>
              </div>
            </div>
          </div>
        )}

        {/* Clear Legend for Visual Dual-Bar Breakdown */}
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-zinc-600 pt-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-sm bg-emerald-600" />
            Verified product price
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-sm bg-amber-400" />
            Round trip travel cost
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-sm bg-indigo-400" />
            Direct delivery fee
          </span>
        </div>

        {/* Store-by-Store Clear Equation Cards (Product Price ALWAYS Highlighted First!) */}
        <div className="space-y-4">
          {evaluatedStores.map((row, idx) => {
            const store = SUPERMARKET_MAP[row.supermarketId];
            const isSelected = effectiveSelectedStore === row.supermarketId;
            const goodsPct = Math.max(12, Math.round((row.goodsTotal / maxVisualCost) * 100));
            const travelPct = Math.round((row.travelCost / maxVisualCost) * 100);
            const deliveryPct = Math.round((row.deliveryFee / maxVisualCost) * 100);

            return (
              <button
                key={row.supermarketId}
                type="button"
                onClick={() => setSelectedStoreId(row.supermarketId)}
                className={`w-full text-left p-5 rounded-3xl border transition-all cursor-pointer space-y-4 ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-50/75 shadow-sm'
                    : idx === 0
                    ? 'border-emerald-300 bg-emerald-50/25'
                    : 'border-zinc-200/90 bg-white hover:border-zinc-300'
                }`}
              >
                {/* Top Row: Store Identity + Clear 3-Part Price Equation */}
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
                      </div>
                      <div className="text-sm text-zinc-500 mt-0.5">
                        {row.branchName} ({row.oneWayKm} km away, ~{row.totalRoutineMinutes} min trip)
                      </div>
                    </div>
                  </div>

                  {/* 3-Part Visual Equation: Product Price (HERO!) + Travel = Total */}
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

                {/* Smart Dual Visual Bars: Instantly compare Going vs Ordering Online */}
                <div className="space-y-2 pt-1">
                  {/* Bar 1: Go and Buy */}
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
                    <span className="col-span-3 sm:col-span-2 text-right font-semibold text-zinc-900 tabular-nums">
                      {formatLkr(row.goAndBuyTotal)}
                    </span>
                  </div>

                  {/* Bar 2: Direct Delivery */}
                  <div className="grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-3 sm:col-span-2 font-medium text-zinc-500">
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
                    <span className="col-span-3 sm:col-span-2 text-right font-medium text-zinc-600 tabular-nums">
                      {formatLkr(row.orderOnlineTotal)}
                    </span>
                  </div>
                </div>

                {/* Travel Detail Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 pt-1">
                  <span>{row.travelShortLabel}</span>
                  <span>Direct delivery fee {formatLkr(row.deliveryFee)}</span>
                </div>

                {row.missingLabels.length > 0 && (
                  <div className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Not listed at {store.shortName}: {row.missingLabels.join(', ')}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Honest Uber Eats & PickMe Market Box */}
        <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/90 p-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-zinc-900">
            <Truck className="w-5 h-5 text-zinc-600" />
            <span>Ordering via Uber Eats or PickMe Market</span>
          </div>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Mila cannot check live Uber Eats or PickMe Market prices automatically because neither app offers an open public catalog. Compare their app fees directly below against the verified product prices above.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={catalog.deliveryAppsNote.uberEats.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-sm font-semibold text-zinc-800 inline-flex items-center gap-1.5 transition-colors"
            >
              Check Uber Eats Sri Lanka
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href={catalog.deliveryAppsNote.pickMe.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-sm font-semibold text-zinc-800 inline-flex items-center gap-1.5 transition-colors"
            >
              Check PickMe Market
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
