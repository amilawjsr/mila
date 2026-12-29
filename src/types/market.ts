export type SupermarketId =
  | 'keells'
  | 'cargills'
  | 'spar'
  | 'glomark'
  | 'laugfs'
  | 'sathosa'
  | 'arpico';

export type ItemCategory =
  | 'Spices and Aromatics'
  | 'Rice and Grains'
  | 'Pulses and Pantry'
  | 'Fresh Produce'
  | 'Proteins and Dairy'
  | 'Bakery and Daily';

export type TimeRange = '7D' | '30D' | '90D' | '6M' | '1Y';

export type TravelMode = 'walk' | 'bike' | 'car' | 'tuk';

export type BuyVerdictCode = 'STRONG_BUY' | 'GOOD_BUY' | 'FAIR' | 'WAIT';

export interface Supermarket {
  id: SupermarketId;
  name: string;
  shortName: string;
  logoPath: string;
  logoBg?: string;
  brandColor: string;
  priceTier: number;
  deliveryAvailable: boolean;
  hoursLabel: string;
}

export interface PackOption {
  id: string;
  label: string;
  multiplier: number;
  unitFactor: number;
}

export interface GroceryItem {
  id: string;
  name: string;
  localName: string;
  category: ItemCategory;
  baseUnitLabel: string;
  unitShort: string;
  basePriceLkr: number;
  volatility: number;
  trendSlope: number;
  seasonalPhase: number;
  origin: string;
  marketNote: string;
  packOptions: PackOption[];
  defaultPackId: string;
  storeAdjustments: Partial<
    Record<
      SupermarketId,
      {
        factor: number;
        promoLabel?: string;
        brandVariant?: string;
      }
    >
  >;
  essentialBasketQty?: number;
}

export interface UserLocation {
  label: string;
  detail: string;
  lat: number;
  lng: number;
  source: 'gps' | 'search' | 'preset';
  accuracyMeters?: number;
}

export interface StoreBranch {
  supermarketId: SupermarketId;
  branchName: string;
  city: string;
  lat: number;
  lng: number;
}

export interface StorePriceSnapshot {
  supermarketId: SupermarketId;
  packPrice: number;
  unitPrice: number;
  weekChangePct: number;
  promoLabel?: string;
  brandVariant: string;
  updatedMinsAgo: number;
  distanceKm: number;
  branchName: string;
  travelCostLkr: number;
  netEffectiveCost: number;
}

export interface HistoryPoint {
  date: string;
  label: string;
  isForecast: boolean;
  marketAvg: number;
  forecastMid?: number;
  forecastLow?: number;
  forecastHigh?: number;
  keells?: number;
  cargills?: number;
  spar?: number;
  glomark?: number;
  laugfs?: number;
  sathosa?: number;
  arpico?: number;
}

export interface BuyDecision {
  code: BuyVerdictCode;
  shortTag: string;
  headline: string;
  subline: string;
  percentile90d: number;
  predicted14dPct: number;
  predicted14dPrice: number;
  confidencePct: number;
  bestAction: string;
  drivers: string[];
}

export interface BasketEntry {
  itemId: string;
  packId: string;
  qty: number;
}
