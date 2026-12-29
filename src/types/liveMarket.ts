import type { SupermarketId } from './market';

export type VerificationStatus = 'verified_live' | 'price_outlier_checked';

export interface LiveListing {
  supermarketId: SupermarketId;
  brand: string;
  rawTitle: string;
  packLabel: string;
  packQty: number;
  shelfPrice: number;
  normalizedUnitPrice: number;
  inStock: boolean;
  sourceUrl: string;
  verifiedAt: string;
  verificationStatus: VerificationStatus;
}

export interface LiveItem {
  id: string;
  name: string;
  localName: string;
  category: string;
  baseUnit: string;
  unitType: 'g' | 'ml' | 'ea';
  baseQty: number;
  medianUnitPrice: number;
  brands: string[];
  listings: LiveListing[];
}

export interface OfflineSupermarketInfo {
  reason: string;
  checkUrl: string;
}

export interface FuelAndRideBenchmarks {
  updatedDate: string;
  petrol92LkrPerLitre: number;
  autoDieselLkrPerLitre: number;
  bikeKmPerLitre: number;
  carKmPerLitre: number;
  tukBaseLkr: number;
  tukPerKmLkr: number;
  rideCarBaseLkr: number;
  rideCarPerKmLkr: number;
  supermarketDeliveryAvgLkr: number;
}

export interface LivePricesPayload {
  generatedAt: string;
  pipelineVersion: string;
  liveSupermarkets: SupermarketId[];
  offlineOrAuthSupermarkets: Partial<Record<SupermarketId, OfflineSupermarketInfo>>;
  fuelAndRideBenchmarks: FuelAndRideBenchmarks;
  totalVerifiedListings: number;
  items: LiveItem[];
}

export interface PriceHistorySnapshot {
  date: string;
  prices: Record<
    string,
    {
      median: number;
      min: number;
      max: number;
      byStore: Partial<Record<SupermarketId, number>>;
    }
  >;
}

export interface PriceHistoryPayload {
  snapshots: PriceHistorySnapshot[];
}

export type CalculatorTransport =
  | 'walk'
  | 'bike'
  | 'car'
  | 'tuk'
  | 'ride_car'
  | 'delivery';
