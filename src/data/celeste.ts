function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface CelesteHub {
  id: string;
  name: string;
  area: string;
  hoursLabel: string;
  deliveryEta: string;
  lat: number;
  lng: number;
  uberEatsUrl: string;
  pickMeUrl: string;
  hubType: 'celeste-store' | 'fulfilled-by-celeste';
}

/**
 * Official Celeste Daily quick-commerce grocery hubs in Sri Lanka
 * Extracted directly from https://www.celeste.lk/locations
 */
export const CELESTE_HUBS: CelesteHub[] = [
  {
    id: 'celeste-colombo-06',
    name: 'Celeste Daily Colombo 06',
    area: 'Colombo 06 (Wellawatte)',
    hoursLabel: 'Open 24 Hours',
    deliveryEta: 'Under 30 min',
    lat: 6.8741,
    lng: 79.8612,
    uberEatsUrl:
      'https://www.ubereats.com/store-browse-uuid/4f15f834-7050-4adc-8a5c-dbaef8e1f000?diningMode=DELIVERY',
    pickMeUrl: 'https://pickme-app-sl.onelink.me/Fore/23t5r204',
    hubType: 'celeste-store',
  },
  {
    id: 'celeste-attidiya',
    name: 'Celeste Daily Attidiya',
    area: 'Attidiya',
    hoursLabel: 'Open 24 Hours',
    deliveryEta: 'Under 30 min',
    lat: 6.8355,
    lng: 79.8825,
    uberEatsUrl:
      'https://www.ubereats.com/store-browse-uuid/c1c99983-fd89-53fb-8bf7-f66ac4c69cbf?diningMode=DELIVERY',
    pickMeUrl: 'https://pickme-app-sl.onelink.me/Fore/hgiiqi16',
    hubType: 'celeste-store',
  },
  {
    id: 'celeste-rajagiriya',
    name: 'Celeste Daily Rajagiriya',
    area: 'Buthgamuwa Road, Rajagiriya',
    hoursLabel: 'Open 24 Hours',
    deliveryEta: 'Under 30 min',
    lat: 6.9112,
    lng: 79.8982,
    uberEatsUrl:
      'https://www.ubereats.com/store-browse-uuid/430c0cae-71db-5684-9b3f-6012241c011d?diningMode=DELIVERY',
    pickMeUrl: 'https://pickme-app-sl.onelink.me/Fore/ir86rygk',
    hubType: 'celeste-store',
  },
  {
    id: 'celeste-pannipitiya',
    name: 'Celeste Daily Pannipitiya',
    area: 'Pannipitiya',
    hoursLabel: 'Open 24 Hours',
    deliveryEta: 'Under 30 min',
    lat: 6.8473,
    lng: 79.9476,
    uberEatsUrl:
      'https://www.ubereats.com/store-browse-uuid/ae9ff179-10c6-5b81-b42d-2012ddbab1be?diningMode=DELIVERY',
    pickMeUrl: 'https://pickme-app-sl.onelink.me/Fore/su2smnee',
    hubType: 'celeste-store',
  },
  {
    id: 'celeste-spar-union-place',
    name: 'Celeste Daily at SPAR Union Place',
    area: 'Union Place, Colombo 02',
    hoursLabel: 'Open until 11:00 PM',
    deliveryEta: 'Under 30 min',
    lat: 6.9203,
    lng: 79.8594,
    uberEatsUrl:
      'https://www.ubereats.com/store/celeste-daily-at-spar-union-place/CzHaOiHpXIaHX5eOhCLzYw?diningMode=DELIVERY',
    pickMeUrl:
      'https://pickme-app-sl.onelink.me/Fore?af_xp=custom&pid=custom&deep_link_value=outletDetailScreen&af_dp=afpickmesl%3A%2F%2F&merchant_id=49823&service_code=MARKETPLACE&route_type=food_and_market&route=outletDetailScreen',
    hubType: 'fulfilled-by-celeste',
  },
  {
    id: 'celeste-spar-malabe',
    name: 'Celeste Daily at SPAR Malabe',
    area: 'Malabe',
    hoursLabel: 'Open until 11:00 PM',
    deliveryEta: 'Under 30 min',
    lat: 6.9061,
    lng: 79.9612,
    uberEatsUrl:
      'https://www.ubereats.com/store/celeste-daily-at-spar-malabe/yzQ7pI1DUCuDdAV3dWVqAg?diningMode=DELIVERY',
    pickMeUrl:
      'https://pickme-app-sl.onelink.me/Fore?af_xp=custom&pid=custom&deep_link_value=outletDetailScreen&af_dp=afpickmesl%3A%2F%2F&merchant_id=50953&service_code=MARKETPLACE&route_type=food_and_market&route=outletDetailScreen',
    hubType: 'fulfilled-by-celeste',
  },
  {
    id: 'celeste-spar-pepiliyana',
    name: 'Celeste Daily at SPAR Pepiliyana',
    area: 'Pepiliyana',
    hoursLabel: 'Open until 11:00 PM',
    deliveryEta: 'Under 30 min',
    lat: 6.8548,
    lng: 79.8924,
    uberEatsUrl:
      'https://www.ubereats.com/store/celeste-daily-at-spar-pepiliyana/9ymrsY7_X8-wjLRY5OJqbw?diningMode=DELIVERY',
    pickMeUrl:
      'https://pickme-app-sl.onelink.me/Fore?af_xp=custom&pid=custom&deep_link_value=outletDetailScreen&af_dp=afpickmesl%3A%2F%2F&merchant_id=50951&service_code=MARKETPLACE&route_type=food_and_market&route=outletDetailScreen',
    hubType: 'fulfilled-by-celeste',
  },
];

export const CELESTE_WEBSITE_URL = 'https://www.celeste.lk/';

export interface ClosestCelesteResult {
  hub: CelesteHub;
  km: number;
  inDeliveryZone: boolean;
  estimatedAppDeliveryFee: number;
}

/**
 * Finds the nearest Celeste Daily fulfillment hub to the user and estimates
 * whether they are inside the typical Colombo quick-commerce delivery radius.
 */
export function findClosestCelesteHub(lat: number, lng: number): ClosestCelesteResult {
  let best = CELESTE_HUBS[0];
  let bestKm = Number.POSITIVE_INFINITY;

  for (const hub of CELESTE_HUBS) {
    const km = haversineKm(lat, lng, hub.lat, hub.lng);
    if (km < bestKm) {
      bestKm = km;
      best = hub;
    }
  }

  const roundedKm = Math.round(bestKm * 10) / 10;
  // Typical Uber Eats / PickMe quick-commerce delivery fee range based on hub distance
  const estimatedAppDeliveryFee =
    roundedKm <= 2.5 ? 190 : roundedKm <= 5 ? 250 : roundedKm <= 8 ? 320 : 390;

  return {
    hub: best,
    km: roundedKm,
    inDeliveryZone: roundedKm <= 10.5,
    estimatedAppDeliveryFee,
  };
}
