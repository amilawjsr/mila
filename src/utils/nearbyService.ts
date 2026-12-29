import { STORE_BRANCHES, haversineKm } from '../data/branches';
import type { SupermarketId } from '../types/market';

export interface DiscoveredSupermarket {
  id: string;
  name: string;
  chainId: SupermarketId | 'local';
  lat: number;
  lng: number;
  distanceKm: number;
  addressHint: string;
  source: 'osm_live' | 'directory';
}

const overpassCache = new Map<string, DiscoveredSupermarket[]>();

export function detectChainFromName(name: string, brand = ''): SupermarketId | 'local' {
  const text = `${name} ${brand}`.toLowerCase();
  if (text.includes('keells')) return 'keells';
  if (text.includes('cargills') || text.includes('food city')) return 'cargills';
  if (text.includes('spar')) return 'spar';
  if (text.includes('glomark')) return 'glomark';
  if (text.includes('laugfs') || text.includes('laufgs')) return 'laugfs';
  if (text.includes('sathosa')) return 'sathosa';
  if (text.includes('arpico')) return 'arpico';
  return 'local';
}

/**
 * Returns instant baseline supermarkets within radiusKm from our verified Sri Lanka directory.
 */
export function getDirectorySupermarketsInRadius(
  lat: number,
  lng: number,
  radiusKm: number
): DiscoveredSupermarket[] {
  return STORE_BRANCHES.map((b) => {
    const km = Number((haversineKm(lat, lng, b.lat, b.lng) * 1.18).toFixed(1));
    return {
      id: `dir-${b.supermarketId}-${b.branchName}`,
      name: b.branchName,
      chainId: b.supermarketId,
      lat: b.lat,
      lng: b.lng,
      distanceKm: Math.max(0.1, km),
      addressHint: b.city,
      source: 'directory' as const,
    };
  })
    .filter((s) => s.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Queries live OpenStreetMap Overpass API for real physical supermarkets within radiusKm
 * around the user's exact coordinates and merges cleanly with curated Sri Lankan branches.
 */
export async function discoverNearbySupermarkets(
  lat: number,
  lng: number,
  radiusKm: number
): Promise<{ stores: DiscoveredSupermarket[]; usedLiveOsm: boolean }> {
  const baseline = getDirectorySupermarketsInRadius(lat, lng, radiusKm);
  const clampedMeters = Math.min(20000, Math.max(500, Math.round(radiusKm * 1000)));
  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${clampedMeters}`;

  const cached = overpassCache.get(key);
  if (cached) {
    return { stores: cached, usedLiveOsm: true };
  }

  try {
    const query = `[out:json][timeout:10];(node["shop"="supermarket"](around:${clampedMeters},${lat},${lng});way["shop"="supermarket"](around:${clampedMeters},${lat},${lng}););out center 80;`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);

    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: query }).toString(),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) throw new Error('Overpass unavailable');
    const json = await res.json();
    const elements = Array.isArray(json?.elements) ? json.elements : [];

    const osmStores: DiscoveredSupermarket[] = [];
    for (const el of elements) {
      const tags = el.tags || {};
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;

      const rawName = String(tags.name || tags.brand || '').trim();
      if (!rawName) continue;

      const chainId = detectChainFromName(rawName, String(tags.brand || ''));
      const distKm = Number(Math.max(0.1, haversineKm(lat, lng, elLat, elLng) * 1.18).toFixed(1));
      if (distKm > radiusKm * 1.12) continue;

      const addrParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
      osmStores.push({
        id: `osm-${el.type}-${el.id}`,
        name: rawName,
        chainId,
        lat: elLat,
        lng: elLng,
        distanceKm: distKm,
        addressHint: addrParts.join(', ') || 'OpenStreetMap branch',
        source: 'osm_live',
      });
    }

    // Merge OSM live results with directory baseline, deduplicating branches within ~150m of same chain
    const merged: DiscoveredSupermarket[] = [...osmStores];
    for (const dirItem of baseline) {
      const duplicate = merged.some(
        (m) =>
          m.chainId === dirItem.chainId &&
          haversineKm(m.lat, m.lng, dirItem.lat, dirItem.lng) < 0.22
      );
      if (!duplicate) merged.push(dirItem);
    }

    merged.sort((a, b) => a.distanceKm - b.distanceKm);
    overpassCache.set(key, merged);
    return { stores: merged, usedLiveOsm: true };
  } catch {
    return { stores: baseline, usedLiveOsm: false };
  }
}
