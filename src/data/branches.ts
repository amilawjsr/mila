import type { StoreBranch, SupermarketId, UserLocation } from '../types/market';

/**
 * Real Sri Lankan supermarket branch coordinates across major urban hubs.
 * Distances are computed via Haversine formula from the user's exact GPS or searched address.
 */
export const STORE_BRANCHES: StoreBranch[] = [
  // Keells
  { supermarketId: 'keells', branchName: 'Keells Kollupitiya', city: 'Colombo 03', lat: 6.9114, lng: 79.8505 },
  { supermarketId: 'keells', branchName: 'Keells Havelock Town', city: 'Colombo 05', lat: 6.8857, lng: 79.8655 },
  { supermarketId: 'keells', branchName: 'Keells Nugegoda', city: 'Nugegoda', lat: 6.8672, lng: 79.8935 },
  { supermarketId: 'keells', branchName: 'Keells Dehiwala', city: 'Dehiwala', lat: 6.8511, lng: 79.8654 },
  { supermarketId: 'keells', branchName: 'Keells Rajagiriya', city: 'Rajagiriya', lat: 6.9082, lng: 79.8962 },
  { supermarketId: 'keells', branchName: 'Keells Malabe', city: 'Malabe', lat: 6.9039, lng: 79.9558 },
  { supermarketId: 'keells', branchName: 'Keells Maharagama', city: 'Maharagama', lat: 6.8477, lng: 79.9267 },
  { supermarketId: 'keells', branchName: 'Keells Wattala', city: 'Wattala', lat: 6.9896, lng: 79.8919 },
  { supermarketId: 'keells', branchName: 'Keells Negombo', city: 'Negombo', lat: 7.2041, lng: 79.8407 },
  { supermarketId: 'keells', branchName: 'Keells Peradeniya Road', city: 'Kandy', lat: 7.2845, lng: 80.6251 },
  { supermarketId: 'keells', branchName: 'Keells Wakwella Road', city: 'Galle', lat: 6.0462, lng: 80.2145 },
  { supermarketId: 'keells', branchName: 'Keells Kurunegala', city: 'Kurunegala', lat: 7.4841, lng: 80.3622 },
  { supermarketId: 'keells', branchName: 'Keells Jaffna', city: 'Jaffna', lat: 9.6661, lng: 80.0155 },

  // Cargills Food City
  { supermarketId: 'cargills', branchName: 'Cargills Duplication Road', city: 'Colombo 03', lat: 6.9048, lng: 79.8531 },
  { supermarketId: 'cargills', branchName: 'Cargills Kirulapone', city: 'Colombo 05', lat: 6.8805, lng: 79.8781 },
  { supermarketId: 'cargills', branchName: 'Cargills Nugegoda', city: 'Nugegoda', lat: 6.8654, lng: 79.8901 },
  { supermarketId: 'cargills', branchName: 'Cargills Hill Street', city: 'Dehiwala', lat: 6.8548, lng: 79.8689 },
  { supermarketId: 'cargills', branchName: 'Cargills Rajagiriya', city: 'Rajagiriya', lat: 6.9096, lng: 79.8981 },
  { supermarketId: 'cargills', branchName: 'Cargills Malabe', city: 'Malabe', lat: 6.9046, lng: 79.9532 },
  { supermarketId: 'cargills', branchName: 'Cargills Maharagama', city: 'Maharagama', lat: 6.8482, lng: 79.9255 },
  { supermarketId: 'cargills', branchName: 'Cargills Wattala', city: 'Wattala', lat: 6.9882, lng: 79.8911 },
  { supermarketId: 'cargills', branchName: 'Cargills Main Street', city: 'Negombo', lat: 7.2091, lng: 79.8358 },
  { supermarketId: 'cargills', branchName: 'Cargills Dalada Veediya', city: 'Kandy', lat: 7.2932, lng: 80.6352 },
  { supermarketId: 'cargills', branchName: 'Cargills Galle Town', city: 'Galle', lat: 6.0355, lng: 80.2171 },
  { supermarketId: 'cargills', branchName: 'Cargills Kurunegala', city: 'Kurunegala', lat: 7.4875, lng: 80.3651 },
  { supermarketId: 'cargills', branchName: 'Cargills Square Jaffna', city: 'Jaffna', lat: 9.6648, lng: 80.0172 },

  // Lanka Sathosa
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Slave Island', city: 'Colombo 02', lat: 6.9219, lng: 79.8524 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Narahenpita', city: 'Colombo 05', lat: 6.8924, lng: 79.8768 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Nugegoda', city: 'Nugegoda', lat: 6.8689, lng: 79.8891 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Dehiwala', city: 'Dehiwala', lat: 6.8559, lng: 79.8639 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Welikada', city: 'Rajagiriya', lat: 6.9071, lng: 79.8912 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Malabe', city: 'Malabe', lat: 6.9032, lng: 79.9601 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Maharagama', city: 'Maharagama', lat: 6.8491, lng: 79.9278 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Wattala', city: 'Wattala', lat: 6.9921, lng: 79.8902 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Negombo', city: 'Negombo', lat: 7.2078, lng: 79.8401 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Kandy Market', city: 'Kandy', lat: 7.2918, lng: 80.6331 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Galle', city: 'Galle', lat: 6.0381, lng: 80.2155 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Kurunegala', city: 'Kurunegala', lat: 7.4861, lng: 80.3638 },
  { supermarketId: 'sathosa', branchName: 'Lanka Sathosa Stanley Road', city: 'Jaffna', lat: 9.6625, lng: 80.0191 },

  // SPAR
  { supermarketId: 'spar', branchName: 'SPAR Union Place', city: 'Colombo 02', lat: 6.9192, lng: 79.8562 },
  { supermarketId: 'spar', branchName: 'SPAR Nawala', city: 'Nawala', lat: 6.8901, lng: 79.8884 },
  { supermarketId: 'spar', branchName: 'SPAR Battaramulla', city: 'Battaramulla', lat: 6.8986, lng: 79.9182 },
  { supermarketId: 'spar', branchName: 'SPAR Malabe', city: 'Malabe', lat: 6.9052, lng: 79.9564 },
  { supermarketId: 'spar', branchName: 'SPAR Thalawathugoda', city: 'Thalawathugoda', lat: 6.8741, lng: 79.9349 },
  { supermarketId: 'spar', branchName: 'SPAR Mount Lavinia', city: 'Mount Lavinia', lat: 6.8322, lng: 79.8672 },
  { supermarketId: 'spar', branchName: 'SPAR Wattala', city: 'Wattala', lat: 6.9825, lng: 79.8935 },
  { supermarketId: 'spar', branchName: 'SPAR Negombo', city: 'Negombo', lat: 7.2215, lng: 79.8421 },
  { supermarketId: 'spar', branchName: 'SPAR Katugastota', city: 'Kandy', lat: 7.3215, lng: 80.6272 },

  // Glomark
  { supermarketId: 'glomark', branchName: 'Glomark Nawala', city: 'Nawala', lat: 6.8895, lng: 79.8892 },
  { supermarketId: 'glomark', branchName: 'Glomark Mount Lavinia', city: 'Mount Lavinia', lat: 6.8394, lng: 79.8658 },
  { supermarketId: 'glomark', branchName: 'Glomark Thalawathugoda', city: 'Thalawathugoda', lat: 6.8758, lng: 79.9331 },
  { supermarketId: 'glomark', branchName: 'Glomark Kottawa', city: 'Kottawa', lat: 6.8414, lng: 79.9652 },
  { supermarketId: 'glomark', branchName: 'Glomark Kandana', city: 'Kandana', lat: 7.0471, lng: 79.8972 },
  { supermarketId: 'glomark', branchName: 'Glomark Negombo', city: 'Negombo', lat: 7.2112, lng: 79.8442 },
  { supermarketId: 'glomark', branchName: 'Glomark Kandy City Centre', city: 'Kandy', lat: 7.2921, lng: 80.6371 },
  { supermarketId: 'glomark', branchName: 'Glomark Kurunegala', city: 'Kurunegala', lat: 7.4792, lng: 80.3585 },

  // LAUGFS Super
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Havelock Road', city: 'Colombo 05', lat: 6.8871, lng: 79.8652 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Delkanda', city: 'Nugegoda', lat: 6.8632, lng: 79.9041 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Rajagiriya', city: 'Rajagiriya', lat: 6.9105, lng: 79.8942 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Kalubowila', city: 'Dehiwala', lat: 6.8662, lng: 79.8768 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Maharagama', city: 'Maharagama', lat: 6.8469, lng: 79.9212 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Hokandara', city: 'Malabe', lat: 6.8884, lng: 79.9591 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Hendala', city: 'Wattala', lat: 6.9961, lng: 79.8825 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Kandy', city: 'Kandy', lat: 7.2895, lng: 80.6295 },
  { supermarketId: 'laugfs', branchName: 'LAUGFS Super Karapitiya', city: 'Galle', lat: 6.0665, lng: 80.2261 },

  // Arpico Supercentre
  { supermarketId: 'arpico', branchName: 'Arpico Hyde Park Corner', city: 'Colombo 02', lat: 6.9175, lng: 79.8588 },
  { supermarketId: 'arpico', branchName: 'Arpico Dehiwala', city: 'Dehiwala', lat: 6.8572, lng: 79.8648 },
  { supermarketId: 'arpico', branchName: 'Arpico Nawinna', city: 'Maharagama', lat: 6.8562, lng: 79.9142 },
  { supermarketId: 'arpico', branchName: 'Arpico Battaramulla', city: 'Battaramulla', lat: 6.9001, lng: 79.9195 },
  { supermarketId: 'arpico', branchName: 'Arpico Wattala', city: 'Wattala', lat: 6.9885, lng: 79.8924 },
  { supermarketId: 'arpico', branchName: 'Arpico Negombo', city: 'Negombo', lat: 7.2065, lng: 79.8452 },
  { supermarketId: 'arpico', branchName: 'Arpico Peradeniya Road', city: 'Kandy', lat: 7.2815, lng: 80.6231 },
  { supermarketId: 'arpico', branchName: 'Arpico Galle', city: 'Galle', lat: 6.0402, lng: 80.2215 },
  { supermarketId: 'arpico', branchName: 'Arpico Kurunegala', city: 'Kurunegala', lat: 7.4822, lng: 80.3612 },
];

export const PRESET_LOCATIONS: UserLocation[] = [
  { label: 'Colombo 03', detail: 'Kollupitiya, Colombo', lat: 6.9061, lng: 79.8527, source: 'preset' },
  { label: 'Nugegoda', detail: 'Colombo District', lat: 6.8649, lng: 79.8997, source: 'preset' },
  { label: 'Dehiwala', detail: 'Mount Lavinia', lat: 6.8518, lng: 79.8661, source: 'preset' },
  { label: 'Rajagiriya', detail: 'Battaramulla', lat: 6.9094, lng: 79.8955, source: 'preset' },
  { label: 'Malabe', detail: 'Thalawathugoda', lat: 6.9041, lng: 79.9547, source: 'preset' },
  { label: 'Maharagama', detail: 'Kottawa', lat: 6.848, lng: 79.9265, source: 'preset' },
  { label: 'Wattala', detail: 'Gampaha District', lat: 6.9892, lng: 79.8917, source: 'preset' },
  { label: 'Negombo', detail: 'Western Province', lat: 7.2085, lng: 79.8398, source: 'preset' },
  { label: 'Kandy', detail: 'Central Province', lat: 7.2906, lng: 80.6337, source: 'preset' },
  { label: 'Galle', detail: 'Southern Province', lat: 6.0422, lng: 80.2175, source: 'preset' },
  { label: 'Kurunegala', detail: 'North Western Province', lat: 7.4863, lng: 80.3647, source: 'preset' },
  { label: 'Jaffna', detail: 'Northern Province', lat: 9.6645, lng: 80.0175, source: 'preset' },
];

export const TRAVEL_MODES = [
  { id: 'walk' as const, label: 'On foot', costPerKmLkr: 0, note: 'No fuel cost' },
  { id: 'bike' as const, label: 'Bike', costPerKmLkr: 14, note: 'Rs. 14 per km' },
  { id: 'car' as const, label: 'Car', costPerKmLkr: 42, note: 'Rs. 42 per km' },
  { id: 'tuk' as const, label: 'Tuk-tuk', costPerKmLkr: 95, note: 'Rs. 95 per km' },
];

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestBranch(
  supermarketId: SupermarketId,
  lat: number,
  lng: number
): { km: number; branch: StoreBranch } {
  const candidates = STORE_BRANCHES.filter((b) => b.supermarketId === supermarketId);
  let best = candidates[0];
  let minKm = Infinity;

  for (const b of candidates) {
    // Apply ~1.22 urban road-distance multiplier to straight-line GPS distance
    const roadKm = haversineKm(lat, lng, b.lat, b.lng) * 1.22;
    if (roadKm < minKm) {
      minKm = roadKm;
      best = b;
    }
  }

  return {
    km: Number(Math.max(0.2, minKm).toFixed(1)),
    branch: best,
  };
}
