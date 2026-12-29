import type {
  CalculatorTransport,
  FuelAndRideBenchmarks,
  LivePricesPayload,
  PriceHistoryPayload,
} from '../types/liveMarket';

export async function loadLivePrices(): Promise<LivePricesPayload> {
  const res = await fetch('./data/live-prices.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Unable to load verified live supermarket prices');
  return res.json();
}

export async function loadPriceHistory(): Promise<PriceHistoryPayload> {
  try {
    const res = await fetch('./data/price-history.json', { cache: 'no-cache' });
    if (!res.ok) return { snapshots: [] };
    return res.json();
  } catch {
    return { snapshots: [] };
  }
}

export interface TripCostBreakdown {
  roundTripKm: number;
  travelCostLkr: number;
  formulaNote: string;
  estimatedMinutes: number;
}

export function calculateTripCost(
  oneWayKm: number,
  mode: CalculatorTransport,
  benchmarks: FuelAndRideBenchmarks,
  customCarKmPerLitre?: number
): TripCostBreakdown {
  const roundTripKm = Number((oneWayKm * 2).toFixed(1));

  switch (mode) {
    case 'walk':
      return {
        roundTripKm,
        travelCostLkr: 0,
        formulaNote: 'Walking costs Rs. 0',
        estimatedMinutes: Math.max(3, Math.round(oneWayKm * 12)),
      };

    case 'bike': {
      const litres = roundTripKm / benchmarks.bikeKmPerLitre;
      const cost = Math.round(litres * benchmarks.petrol92LkrPerLitre);
      return {
        roundTripKm,
        travelCostLkr: cost,
        formulaNote: `${roundTripKm} km round trip at ${benchmarks.bikeKmPerLitre} km/L (Petrol 92 Rs. ${benchmarks.petrol92LkrPerLitre}/L)`,
        estimatedMinutes: Math.max(2, Math.round(oneWayKm * 2.5)),
      };
    }

    case 'car': {
      const kpl = customCarKmPerLitre || benchmarks.carKmPerLitre;
      const litres = roundTripKm / kpl;
      const cost = Math.round(litres * benchmarks.petrol92LkrPerLitre);
      return {
        roundTripKm,
        travelCostLkr: cost,
        formulaNote: `${roundTripKm} km round trip at ${kpl} km/L (Petrol 92 Rs. ${benchmarks.petrol92LkrPerLitre}/L)`,
        estimatedMinutes: Math.max(3, Math.round(oneWayKm * 3.2)),
      };
    }

    case 'tuk': {
      const oneWayFare = Math.round(
        benchmarks.tukBaseLkr + Math.max(0, oneWayKm - 1) * benchmarks.tukPerKmLkr
      );
      return {
        roundTripKm,
        travelCostLkr: oneWayFare * 2,
        formulaNote: `PickMe or Uber Tuk estimate (Rs. ${oneWayFare} each way)`,
        estimatedMinutes: Math.max(3, Math.round(oneWayKm * 3.0)),
      };
    }

    case 'ride_car': {
      const oneWayFare = Math.round(
        benchmarks.rideCarBaseLkr + Math.max(0, oneWayKm - 1) * benchmarks.rideCarPerKmLkr
      );
      return {
        roundTripKm,
        travelCostLkr: oneWayFare * 2,
        formulaNote: `PickMe or Uber Zip Car estimate (Rs. ${oneWayFare} each way)`,
        estimatedMinutes: Math.max(3, Math.round(oneWayKm * 3.2)),
      };
    }

    case 'delivery':
      return {
        roundTripKm: 0,
        travelCostLkr: benchmarks.supermarketDeliveryAvgLkr,
        formulaNote: `Average supermarket delivery fee (Rs. ${benchmarks.supermarketDeliveryAvgLkr})`,
        estimatedMinutes: 45,
      };
  }
}

export function formatRelativeVerifiedTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 2) return 'Just verified live';
  if (mins < 60) return `Verified ${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `Verified ${hrs} hr ago`;
  return `Verified ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
