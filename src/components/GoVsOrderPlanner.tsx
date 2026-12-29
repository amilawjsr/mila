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

  // Live OSRM road route cache per supermarket from current GPS location
  const [routesByStore, setRoutesByStore] = useState<Partial<Record<SupermarketId, RoadRouteInfo>>>({});

  // Fetch real OSRM road routes for all 7 nearest branches whenever userLocation changes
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
        let travelFormula = '';

        switch (transport) {
          case 'car': {
            const litres = roundTripKm / Math.max(4, carKmPerL);
            travelCost = Math.round(litres * petrolPrice);
            roundTripMinutes = driveOneWayMin * 2;
            travelFormula = `${roundTripKm} km round trip at ${carKmPerL} km/L (${litres.toFixed(2)} L petrol)`;
            break;
          }
          case 'motorbike': {
            const litres = roundTripKm / Math.max(15, bikeKmPerL);
            travelCost = Math.round(litres * petrolPrice);
            roundTripMinutes = Math.max(4, Math.round(driveOneWayMin * 1.65));
            travelFormula = `${roundTripKm} km round trip at ${bikeKmPerL} km/L (${litres.toFixed(2)} L petrol)`;
            break;
          }
          case 'bicycle': {
            travelCost = 0;
            roundTripMinutes = Math.max(6, Math.round((roundTripKm / 15) * 60));
            travelFormula = `${roundTripKm} km round trip cycling (zero fuel)`;
            break;
          }
          case 'walk': {
            travelCost = 0;
            roundTripMinutes = Math.max(6, Math.round((roundTripKm / 4.8) * 60));
            travelFormula = `${roundTripKm} km round trip walking (zero fuel)`;
            break;
          }
          case 'tuk': {
            const eachWay = Math.round(
              catalog.benchmarks.tukBaseLkr +
                Math.max(0, oneWayKm - 1) * catalog.benchmarks.tukPerKmLkr
            );
            travelCost = eachWay * 2;
            roundTripMinutes = Math.max(5, Math.round(driveOneWayMin * 1.85));
            travelFormula = `PickMe or Uber Tuk estimate (${formatLkr(eachWay)} each way)`;
            break;
          }
          case 'ride_car': {
            const eachWay = Math.round(
              catalog.benchmarks.rideCarBaseLkr +
                Math.max(0, oneWayKm - 1) * catalog.benchmarks.rideCarPerKmLkr
            );
            travelCost = eachWay * 2;
            roundTripMinutes = driveOneWayMin * 2;
            travelFormula = `PickMe or Uber Car estimate (${formatLkr(eachWay)} each way)`;
            break;
          }
        }

        // Total routine time includes realistic ~10 min parking and checkout time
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
          travelFormula,
          goAndBuyTotal,
          deliveryFee,
          orderOnlineTotal,
          isRealRoadRoute: Boolean(route?.isRealRoadRoute),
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

  // Keep a valid default selected store so the road path always displays on the map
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

  // Smart Human Verdict: Go & Buy vs Order Online
  const recommendation = useMemo(() => {
    if (!bestGo || !bestOrder) return null;
    const diffDeliveryMinusGo = bestOrder.orderOnlineTotal - bestGo.goAndBuyTotal;

    if (diffDeliveryMinusGo <= 0) {
      return {
        winner: 'order' as const,
        headline: `Order online from ${SUPERMARKET_MAP[bestOrder.supermarketId].name}`,
        reason: `Ordering online (${formatLkr(bestOrder.orderOnlineTotal)}) actually costs ${formatLkr(Math.abs(diffDeliveryMinusGo))} less than going yourself and saves you ${bestGo.totalRoutineMinutes} minutes and ${bestGo.roundTripKm} km of travel.`,
      };
    }

    if (diffDeliveryMinusGo <= 120 && bestGo.totalRoutineMinutes >= 25) {
      return {
        winner: 'order' as const,
        headline: `Order online from ${SUPERMARKET_MAP[bestOrder.supermarketId].name} to save time`,
        reason: `Going yourself only saves ${formatLkr(diffDeliveryMinusGo)}, while taking about ${bestGo.totalRoutineMinutes} minutes (${bestGo.roundTripKm} km round trip). Direct delivery saves your time and effort.`,
      };
    }

    return {
      winner: 'go' as const,
      headline: `Go and buy at ${bestGo.branchName}`,
      reason: `Going yourself costs ${formatLkr(bestGo.goAndBuyTotal)} total (${bestGo.roundTripKm} km round trip, about ${bestGo.totalRoutineMinutes} minutes) and saves ${formatLkr(diffDeliveryMinusGo)} compared to online delivery.`,
    };
  }, [bestGo, bestOrder]);

  const maxCostBar = Math.max(
    1,
    ...evaluatedStores.map((e) => Math.max(e.goAndBuyTotal, e.orderOnlineTotal))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
            Go and buy or order online?
          </h2>
          <p className="text-base text-zinc-600 mt-1">
            Full routine cost, real road path, and travel time for {contextLabel} from {userLocation.label}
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

      {/* Crystal-Clear Human Verdict Banner */}
      {recommendation && bestGo && bestOrder && (
        <div
          className={`editorial-card rounded-3xl p-6 sm:p-7 border ${
            recommendation.winner === 'go'
              ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/70 via-white to-white'
              : 'border-indigo-200 bg-gradient-to-br from-indigo-50/60 via-white to-white'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                  recommendation.winner === 'go'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-indigo-100 text-indigo-900'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {recommendation.winner === 'go'
                  ? 'Best choice: Go and buy'
                  : 'Best choice: Order online'}
              </span>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
                {recommendation.headline}
              </h3>
              <p className="text-base text-zinc-600 leading-relaxed">
                {recommendation.reason}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 shrink-0 lg:min-w-[300px]">
              <div className="rounded-2xl bg-white border border-zinc-200/90 p-4">
                <div className="text-xs font-semibold text-zinc-500">Go and buy</div>
                <div className="font-display text-2xl font-bold text-zinc-900 mt-1 tabular-nums">
                  {formatLkr(bestGo.goAndBuyTotal)}
                </div>
                <div className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  ~{bestGo.totalRoutineMinutes} min ({bestGo.roundTripKm} km)
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-zinc-200/90 p-4">
                <div className="text-xs font-semibold text-zinc-500">Direct delivery</div>
                <div className="font-display text-2xl font-bold text-zinc-900 mt-1 tabular-nums">
                  {formatLkr(bestOrder.orderOnlineTotal)}
                </div>
                <div className="text-xs text-zinc-500 mt-1 flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" />
                  0 km travel
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Road Path Map */}
      <RoadRouteMap
        userLocation={userLocation}
        stores={mapNodes}
        selectedStoreId={effectiveSelectedStore}
        onSelectStore={setSelectedStoreId}
        activeRoute={activeRoute}
      />

      {/* Vehicle & Fuel Efficiency Calculator Controls */}
      <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="space-y-3">
          <div className="text-base font-semibold text-zinc-900">
            How will you travel back and forth?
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

        {/* Custom Fuel Consumption Controls for Car or Motorbike */}
        {(transport === 'car' || transport === 'motorbike') && (
          <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                  <Fuel className="w-4 h-4 text-emerald-700" />
                  {transport === 'car' ? 'Your car fuel economy' : 'Your motorbike fuel economy'}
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

        {/* Store-by-Store Routine Comparison */}
        <div className="space-y-3.5">
          {evaluatedStores.map((row, idx) => {
            const store = SUPERMARKET_MAP[row.supermarketId];
            const isSelected = effectiveSelectedStore === row.supermarketId;
            const goodsPct = Math.max(10, Math.round((row.goodsTotal / maxCostBar) * 100));
            const travelPct = Math.round((row.travelCost / maxCostBar) * 100);

            return (
              <button
                key={row.supermarketId}
                type="button"
                onClick={() => setSelectedStoreId(row.supermarketId)}
                className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-50/80 shadow-xs'
                    : idx === 0
                    ? 'border-emerald-300 bg-emerald-50/30'
                    : 'border-zinc-200/80 bg-white hover:border-zinc-300'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SupermarketLogo id={row.supermarketId} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-base sm:text-lg font-semibold text-zinc-900">
                          {store.name}
                        </span>
                        {idx === 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                            Best Go Total
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-zinc-500">
                        {row.branchName} ({row.oneWayKm} km each way, ~{row.totalRoutineMinutes} min routine)
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-display text-2xl font-bold text-zinc-900 tabular-nums leading-none">
                      {formatLkr(row.goAndBuyTotal)}
                    </div>
                    <div className="text-xs text-zinc-500 mt-1 tabular-nums">
                      Goods {formatLkr(row.goodsTotal)} + Travel {formatLkr(row.travelCost)}
                    </div>
                  </div>
                </div>

                {/* Stacked Cost Bar */}
                <div className="h-3 w-full rounded-full bg-zinc-100 overflow-hidden flex">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${goodsPct}%` }}
                    transition={{ duration: 0.5 }}
                    className="h-full"
                    style={{ backgroundColor: idx === 0 ? '#059669' : '#3F3F46' }}
                  />
                  {travelPct > 0 && (
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${travelPct}%` }}
                      transition={{ duration: 0.5, delay: 0.06 }}
                      className="h-full bg-amber-400"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                  <span>{row.travelFormula}</span>
                  <span className="font-medium text-zinc-700">
                    Direct delivery option: {formatLkr(row.orderOnlineTotal)} (Rs. {row.deliveryFee} fee)
                  </span>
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

        {/* Honest Uber Eats & PickMe Market Check Box */}
        <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/90 p-5 space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-zinc-900">
            <Truck className="w-5 h-5 text-zinc-600" />
            <span>Ordering via Uber Eats or PickMe Market</span>
          </div>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Mila cannot retrieve live Uber Eats or PickMe Market prices automatically because neither app exposes a public unauthenticated price API. Delivery apps can also add item markups or surge delivery fees compared to direct supermarket orders. Check both directly below before placing an app order.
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
