import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Car, Bike, Footprints, Navigation, Fuel, ChevronDown } from 'lucide-react';
import type { RoutineTransport } from '../types/catalog';

export type FuelType = 'petrol_92' | 'petrol_95' | 'diesel_auto' | 'diesel_super';

export interface TravelProfile {
  mode: RoutineTransport;
  fuelType: FuelType;
  carKmPerL: number;
  bikeKmPerL: number;
  customFuelPrice?: number;
}

export const FUEL_TYPES: Array<{
  id: FuelType;
  label: string;
  shortLabel: string;
  lkrPerLitre: number;
  forBike?: boolean;
}> = [
  { id: 'petrol_92', label: 'Petrol 92', shortLabel: 'Petrol 92', lkrPerLitre: 309, forBike: true },
  { id: 'petrol_95', label: 'Petrol 95', shortLabel: 'Petrol 95', lkrPerLitre: 335, forBike: true },
  { id: 'diesel_auto', label: 'Auto Diesel', shortLabel: 'Diesel', lkrPerLitre: 286, forBike: false },
  { id: 'diesel_super', label: 'Super Diesel', shortLabel: 'Super Diesel', lkrPerLitre: 313, forBike: false },
];

export const DEFAULT_TRAVEL_PROFILE: TravelProfile = {
  mode: 'car',
  fuelType: 'petrol_92',
  carKmPerL: 12,
  bikeKmPerL: 45,
};

const STORAGE_KEY = 'mila_travel_profile_v1';

export function loadTravelProfile(): TravelProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TRAVEL_PROFILE;
    const p = JSON.parse(raw);
    if (p && p.mode) return { ...DEFAULT_TRAVEL_PROFILE, ...p };
  } catch {
    // ignore
  }
  return DEFAULT_TRAVEL_PROFILE;
}

export function saveTravelProfile(profile: TravelProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function getFuelPriceForProfile(profile: TravelProfile): number {
  if (profile.customFuelPrice && profile.customFuelPrice > 100) {
    return profile.customFuelPrice;
  }
  const found = FUEL_TYPES.find((f) => f.id === profile.fuelType);
  return found ? found.lkrPerLitre : 309;
}

export function computeTravelEstimate(
  oneWayKm: number,
  driveOneWayMin: number,
  profile: TravelProfile
): {
  roundTripKm: number;
  travelCostLkr: number;
  roundTripMinutes: number;
  totalRoutineMinutes: number;
  summaryText: string;
} {
  const roundTripKm = Number((oneWayKm * 2).toFixed(1));
  const fuelPrice = getFuelPriceForProfile(profile);
  const fuelLabel = FUEL_TYPES.find((f) => f.id === profile.fuelType)?.shortLabel || 'Petrol 92';

  switch (profile.mode) {
    case 'walk': {
      const rtMin = Math.max(6, Math.round((roundTripKm / 4.8) * 60));
      return {
        roundTripKm,
        travelCostLkr: 0,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `${roundTripKm} km walking (Rs. 0 fuel)`,
      };
    }
    case 'bicycle': {
      const rtMin = Math.max(5, Math.round((roundTripKm / 15) * 60));
      return {
        roundTripKm,
        travelCostLkr: 0,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `${roundTripKm} km cycling (Rs. 0 fuel)`,
      };
    }
    case 'motorbike': {
      const kpl = Math.max(15, profile.bikeKmPerL);
      const litres = roundTripKm / kpl;
      const cost = Math.round(litres * fuelPrice);
      const rtMin = Math.max(4, Math.round(driveOneWayMin * 1.65));
      return {
        roundTripKm,
        travelCostLkr: cost,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `${roundTripKm} km motorbike (${fuelLabel}, ${kpl} km/L)`,
      };
    }
    case 'car': {
      const kpl = Math.max(4, profile.carKmPerL);
      const litres = roundTripKm / kpl;
      const cost = Math.round(litres * fuelPrice);
      const rtMin = Math.max(4, driveOneWayMin * 2);
      return {
        roundTripKm,
        travelCostLkr: cost,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `${roundTripKm} km car (${fuelLabel}, ${kpl} km/L)`,
      };
    }
    case 'tuk': {
      const eachWay = Math.round(100 + Math.max(0, oneWayKm - 1) * 85);
      const rtMin = Math.max(5, Math.round(driveOneWayMin * 1.85));
      return {
        roundTripKm,
        travelCostLkr: eachWay * 2,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `PickMe or Uber Tuk (Rs. ${eachWay} each way)`,
      };
    }
    case 'ride_car': {
      const eachWay = Math.round(160 + Math.max(0, oneWayKm - 1) * 130);
      const rtMin = Math.max(4, driveOneWayMin * 2);
      return {
        roundTripKm,
        travelCostLkr: eachWay * 2,
        roundTripMinutes: rtMin,
        totalRoutineMinutes: rtMin + 10,
        summaryText: `PickMe or Uber Car (Rs. ${eachWay} each way)`,
      };
    }
  }
}

const MODE_CARDS: Array<{
  id: RoutineTransport;
  label: string;
  sub: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'walk', label: 'On foot', sub: 'Rs. 0', icon: Footprints },
  { id: 'bicycle', label: 'Bicycle', sub: 'Rs. 0', icon: Bike },
  { id: 'motorbike', label: 'Motorbike', sub: 'Fuel', icon: Bike },
  { id: 'car', label: 'Car', sub: 'Fuel', icon: Car },
  { id: 'tuk', label: 'PickMe Tuk', sub: 'Ride', icon: Navigation },
  { id: 'ride_car', label: 'Uber / Zip', sub: 'Ride', icon: Car },
];

interface TravelPreferenceBarProps {
  profile: TravelProfile;
  onChange: (next: TravelProfile) => void;
  defaultOpen?: boolean;
}

export const TravelPreferenceBar: React.FC<TravelPreferenceBarProps> = ({
  profile,
  onChange,
  defaultOpen = true,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [unitMode, setUnitMode] = useState<'km_per_l' | 'l_per_100'>('km_per_l');

  const isVehicle = profile.mode === 'car' || profile.mode === 'motorbike';
  const fuelInfo = FUEL_TYPES.find((f) => f.id === profile.fuelType) || FUEL_TYPES[0];
  const activeModeLabel = MODE_CARDS.find((m) => m.id === profile.mode)?.label || 'Car';
  const currentKpl = profile.mode === 'car' ? profile.carKmPerL : profile.bikeKmPerL;

  const setKpl = (val: number) => {
    const clean = Math.max(4, Math.min(90, Math.round(val)));
    if (profile.mode === 'car') {
      onChange({ ...profile, carKmPerL: clean });
    } else {
      onChange({ ...profile, bikeKmPerL: clean });
    }
  };

  const carPresets = [
    { label: 'Default (12 km/L)', kpl: 12 },
    { label: 'SUV (8 km/L)', kpl: 8 },
    { label: 'Sedan (15 km/L)', kpl: 15 },
    { label: 'Hybrid (20 km/L)', kpl: 20 },
  ];

  const bikePresets = [
    { label: 'Default (45 km/L)', kpl: 45 },
    { label: 'Heavy (35 km/L)', kpl: 35 },
    { label: 'Scooter (50 km/L)', kpl: 50 },
    { label: 'Commuter (65 km/L)', kpl: 65 },
  ];

  const presets = profile.mode === 'car' ? carPresets : bikePresets;
  const availableFuels =
    profile.mode === 'motorbike'
      ? FUEL_TYPES.filter((f) => f.forBike)
      : FUEL_TYPES;

  return (
    <div className="editorial-card rounded-3xl overflow-hidden">
      {/* Compact Header Bar */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-zinc-50/70 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="p-2.5 rounded-2xl bg-amber-50 text-amber-800 border border-amber-200/80 shrink-0">
            <Fuel className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <div className="text-base font-semibold text-zinc-900">
              How are you planning to travel?
            </div>
            <div className="text-sm text-zinc-500 truncate">
              {isVehicle
                ? `${activeModeLabel} using ${fuelInfo.label} (Rs. ${getFuelPriceForProfile(profile)}/L) at ${currentKpl} km per litre`
                : `Selected: ${activeModeLabel}`}
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 shrink-0">
          <span>{open ? 'Done' : 'Change'}</span>
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {/* Guided 1-Tap Steps */}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="overflow-hidden border-t border-zinc-100 bg-[#FAFAF8]"
          >
            <div className="p-5 sm:p-6 space-y-5">
              {/* Step 1: Travel Mode */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                {MODE_CARDS.map((m) => {
                  const Icon = m.icon;
                  const active = profile.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        const nextFuel =
                          m.id === 'motorbike' &&
                          (profile.fuelType === 'diesel_auto' || profile.fuelType === 'diesel_super')
                            ? 'petrol_92'
                            : profile.fuelType;
                        onChange({ ...profile, mode: m.id, fuelType: nextFuel });
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-zinc-900 text-white border-zinc-900 shadow-sm'
                          : 'bg-white text-zinc-800 border-zinc-200 hover:border-zinc-300'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 mb-1.5 ${
                          active ? 'text-emerald-300' : 'text-zinc-500'
                        }`}
                      />
                      <div className="text-sm font-semibold leading-tight">{m.label}</div>
                      <div
                        className={`text-xs mt-0.5 ${
                          active ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {m.sub}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Step 2: Petrol / Diesel + Mileage (Shown seamlessly ONLY for Car or Motorbike!) */}
              {isVehicle && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  {/* Fuel Type Picker */}
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 space-y-2.5">
                    <div className="text-sm font-semibold text-zinc-800">
                      Fuel type (Sri Lanka rates)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {availableFuels.map((f) => {
                        const active = profile.fuelType === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() =>
                              onChange({
                                ...profile,
                                fuelType: f.id,
                                customFuelPrice: undefined,
                              })
                            }
                            className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-emerald-50 border-emerald-600 text-emerald-950'
                                : 'bg-[#FAFAF8] border-zinc-200 text-zinc-700 hover:border-zinc-300'
                            }`}
                          >
                            <div className="text-sm font-semibold">{f.label}</div>
                            <div className="text-xs text-zinc-500 tabular-nums">
                              Rs. {f.lkrPerLitre} / L
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fuel Efficiency Picker (Default 1-tap OR Custom km/L or L/100km) */}
                  <div className="bg-white rounded-2xl border border-zinc-200/80 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-800">
                        Fuel economy estimate
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setUnitMode((u) => (u === 'km_per_l' ? 'l_per_100' : 'km_per_l'))
                        }
                        className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                      >
                        {unitMode === 'km_per_l' ? 'Switch to L / 100 km' : 'Switch to km / L'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {presets.map((p) => {
                        const active = currentKpl === p.kpl;
                        return (
                          <button
                            key={p.kpl}
                            type="button"
                            onClick={() => setKpl(p.kpl)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-zinc-900 text-white border-zinc-900'
                                : 'bg-[#FAFAF8] text-zinc-700 border-zinc-200 hover:border-zinc-300'
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <input
                        type="range"
                        min={profile.mode === 'car' ? 5 : 20}
                        max={profile.mode === 'car' ? 28 : 75}
                        step={1}
                        value={currentKpl}
                        onChange={(e) => setKpl(Number(e.target.value))}
                        className="flex-1 accent-emerald-800 cursor-pointer"
                      />
                      <span className="text-sm font-bold text-zinc-900 tabular-nums whitespace-nowrap bg-zinc-100 px-3 py-1 rounded-xl">
                        {unitMode === 'km_per_l'
                          ? `${currentKpl} km/L`
                          : `${(100 / currentKpl).toFixed(1)} L/100km`}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
