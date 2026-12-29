import type { SupermarketId } from './market';

export interface CatalogProduct {
  s: SupermarketId; // supermarketId
  t: string;        // exact raw shelf title
  b: string;        // detected brand (empty string if generic/produce)
  p: number;        // verified live shelf price in LKR
  q: string;        // parsed pack label e.g. "1 L", "500g"
  u: number;        // normalized unit price (per 1 kg or 1 L, 0 if N/A)
  ut: string;       // unit type e.g. "1 kg", "1 L", ""
  k: 0 | 1;         // 1 = in stock, 0 = out of stock
  url: string;      // direct product source URL for 1-click user verification
  img?: string;     // compact verified product image reference
}

export interface ProductGroup {
  id: string;
  displayName: string;
  brand: string;
  packLabel: string;
  unitType: string;
  images: string[];
  offers: CatalogProduct[]; // 1 best offer per supermarket, sorted lowest price first
  allMatches: CatalogProduct[];
  minPrice: number;
  maxPrice: number;
  bestUnitPrice: number;
  savingsLkr: number;
  storeCount: number;
  lowestStoreId: SupermarketId;
  relevanceScore: number;
}

export interface FullCatalogPayload {
  verifiedAt: string;
  syncCadenceLabel: string;
  totalProducts: number;
  countsByStore: Partial<Record<SupermarketId, number>>;
  liveSupermarkets: SupermarketId[];
  unavailableOnline: Partial<
    Record<
      SupermarketId,
      {
        reason: string;
        url: string;
      }
    >
  >;
  deliveryAppsNote: {
    uberEats: {
      availableAutomatically: boolean;
      reason: string;
      url: string;
    };
    pickMe: {
      availableAutomatically: boolean;
      reason: string;
      url: string;
    };
  };
  benchmarks: {
    petrol92LkrPerLitre: number;
    autoDieselLkrPerLitre: number;
    defaultCarKmPerLitre: number;
    defaultBikeKmPerLitre: number;
    tukBaseLkr: number;
    tukPerKmLkr: number;
    rideCarBaseLkr: number;
    rideCarPerKmLkr: number;
    supermarketDeliveryFees: Partial<Record<SupermarketId, number>>;
  };
  products: CatalogProduct[];
}

export interface ShoppingListItem {
  id: string;
  queryLabel: string;       // e.g. "Ambewela Fresh Milk 1 L" or "Red Dhal"
  brandFilter: string;      // "" for any brand, or specific brand name
  referenceTitle: string;   // clean product title user selected
  referencePack: string;
  referenceImg?: string;    // verified product image ref for cart thumbnail
  referencePrice?: number;  // lowest known price when added
  qty: number;
}

export interface RoadRouteInfo {
  distanceKm: number;
  driveMinutes: number;
  coordinates: Array<[number, number]>; // [lat, lng] path geometry
  isRealRoadRoute: boolean;
}

export type RoutineTransport =
  | 'car'
  | 'motorbike'
  | 'bicycle'
  | 'walk'
  | 'tuk'
  | 'ride_car';
