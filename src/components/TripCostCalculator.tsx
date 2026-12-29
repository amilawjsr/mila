import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Car, Bike, Footprints, Truck, Navigation, ExternalLink } from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { calculateTripCost } from '../utils/liveData';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import type {
  CalculatorTransport,
  FuelAndRideBenchmarks,
} from '../types/liveMarket';
import type { SupermarketId, UserLocation } from '../types/market';

export interface TripStoreCandidate {
  supermarketId: SupermarketId;
  branchName: string;
  distanceKm: number;
  shelfPrice: number;
  packLabel: string;
  brand: string;
  sourceUrl: string;
}

interface TripCostCalculatorProps {
  userLocation: UserLocation;
  candidates: TripStoreCandidate[];
  benchmarks: FuelAndRideBenchmarks;
  transport: CalculatorTransport;
  onChangeTransport: (t: CalculatorTransport) => void;
  selectedStoreId: SupermarketId | null;
  onSelectStore: (id: SupermarketId) => void;
}

const TRANSPORT_OPTIONS: Array<{
  id: CalculatorTransport;
  label: string;
  shortNote: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'walk', label: 'Walk', shortNote: 'Rs. 0', icon: Footprints },
  { id: 'bike', label: 'Motorbike', shortNote: 'Petrol 92', icon: Bike },
  { id: 'car', label: 'Your Car', shortNote: 'Petrol 92', icon: Car },
  { id: 'tuk', label: 'PickMe Tuk', shortNote: 'Ride hail', icon: Navigation },
  { id: 'ride_car', label: 'Uber / Zip', shortNote: 'Ride hail', icon: Car },
  { id: 'delivery', label: 'Delivery', shortNote: 'Home drop', icon: Truck },
];

export const TripCostCalculator: React.FC<TripCostCalculatorProps> = ({
  userLocation,
  candidates,
  benchmarks,
  transport,
  onChangeTransport,
  selectedStoreId,
  onSelectStore,
}) => {
  const [packQty, setPackQty] = useState<number>(1);
  const [carKpl, setCarKpl] = useState<number>(benchmarks.carKmPerLitre);

  if (candidates.length === 0) return null;

  const evaluated = candidates
    .map((c) => {
      const trip = calculateTripCost(c.distanceKm, transport, benchmarks, carKpl);
      const goodsTotal = c.shelfPrice * packQty;
      const grandTotal = goodsTotal + trip.travelCostLkr;
      return {
        ...c,
        goodsTotal,
        trip,
        grandTotal,
      };
    })
    .sort((a, b) => a.grandTotal - b.grandTotal);

  const winner = evaluated[0];
  const maxTotal = evaluated[evaluated.length - 1].grandTotal;
  const maxSavings = maxTotal - winner.grandTotal;

  return (
    <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-zinc-900">
            True Trip Cost Calculator
          </h3>
          <p className="text-base text-zinc-500 mt-1">
            Item price plus round trip travel from {userLocation.label} using Sri Lanka fuel and ride rates
          </p>
        </div>

        {/* Pack Quantity Selector */}
        <div className="inline-flex items-center gap-1.5 p-1 bg-zinc-100 rounded-2xl self-start sm:self-auto">
          {[1, 2, 4, 6].map((q) => (
            <button
              key={q}
              onClick={() => setPackQty(q)}
              className={`px-3.5 py-1.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                packQty === q
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {q === 1 ? '1 pack' : `${q} packs`}
            </button>
          ))}
        </div>
      </div>

      {/* Transport Mode Picker */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
        {TRANSPORT_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = transport === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => onChangeTransport(opt.id)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                active
                  ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                  : 'bg-[#FAFAF8] text-zinc-800 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-emerald-300' : 'text-zinc-500'}`} />
              <div className="text-sm font-semibold leading-tight">{opt.label}</div>
              <div className={`text-xs mt-0.5 ${active ? 'text-zinc-300' : 'text-zinc-500'}`}>
                {opt.shortNote}
              </div>
            </button>
          );
        })}
      </div>

      {/* Car Fuel Efficiency Slider (shown only when Car is active) */}
      {transport === 'car' && (
        <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-zinc-700">
            Car mileage <strong className="text-zinc-900">{carKpl} km per litre</strong> at Petrol 92 Rs. {benchmarks.petrol92LkrPerLitre}/L
          </div>
          <input
            type="range"
            min={7}
            max={22}
            step={1}
            value={carKpl}
            onChange={(e) => setCarKpl(Number(e.target.value))}
            className="w-full sm:w-48 accent-emerald-800 cursor-pointer"
          />
        </div>
      )}

      {/* Visual Stacked Cost Bars */}
      <div className="space-y-4 pt-1">
        {evaluated.map((row, idx) => {
          const store = SUPERMARKET_MAP[row.supermarketId];
          const isWinner = idx === 0;
          const isSelected = selectedStoreId === row.supermarketId;
          const goodsPct = Math.max(8, Math.round((row.goodsTotal / maxTotal) * 100));
          const travelPct = Math.round((row.trip.travelCostLkr / maxTotal) * 100);

          return (
            <button
              key={row.supermarketId}
              type="button"
              onClick={() => onSelectStore(row.supermarketId)}
              className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                isSelected
                  ? 'border-zinc-900 bg-zinc-50/70'
                  : isWinner
                  ? 'border-emerald-300 bg-emerald-50/35'
                  : 'border-zinc-200/80 bg-white hover:border-zinc-300'
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <SupermarketLogo id={row.supermarketId} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-semibold text-zinc-900">
                        {store.name}
                      </span>
                      {isWinner && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-900">
                          Cheapest Total
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-zinc-500">
                      {row.branchName} ({row.distanceKm} km away)
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="font-display text-2xl font-bold text-zinc-900 tabular-nums leading-none">
                    {formatLkr(row.grandTotal)}
                  </div>
                  <div className="text-xs text-zinc-500 mt-1 tabular-nums">
                    Items {formatLkr(row.goodsTotal)}
                    {row.trip.travelCostLkr > 0
                      ? ` + Travel ${formatLkr(row.trip.travelCostLkr)}`
                      : ' + Rs. 0 travel'}
                  </div>
                </div>
              </div>

              {/* Stacked Cost Bar */}
              <div className="h-3 w-full rounded-full bg-zinc-100 overflow-hidden flex">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${goodsPct}%` }}
                  transition={{ duration: 0.55 }}
                  className="h-full"
                  style={{ backgroundColor: isWinner ? '#059669' : '#3F3F46' }}
                  title={`Goods: ${formatLkr(row.goodsTotal)}`}
                />
                {travelPct > 0 && (
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${travelPct}%` }}
                    transition={{ duration: 0.55, delay: 0.08 }}
                    className="h-full bg-amber-400"
                    title={`Travel: ${formatLkr(row.trip.travelCostLkr)}`}
                  />
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                <span>{row.trip.formulaNote}</span>
                <a
                  href={row.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 text-emerald-800 hover:underline font-medium shrink-0"
                >
                  Verify on {store.shortName}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </button>
          );
        })}
      </div>

      {/* Clear Legend & Summary */}
      <div className="pt-3 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-600" />
            Verified item cost
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-400" />
            Round trip travel or delivery
          </span>
        </div>
        {maxSavings > 0 && (
          <span className="font-semibold text-emerald-800">
            Save {formatLkr(maxSavings)} with {SUPERMARKET_MAP[winner.supermarketId].shortName}
          </span>
        )}
      </div>
    </div>
  );
};
