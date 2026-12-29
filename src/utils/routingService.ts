import { haversineKm } from '../data/branches';
import type { RoadRouteInfo } from '../types/catalog';

const routeCache = new Map<string, RoadRouteInfo>();

function cacheKey(lat1: number, lng1: number, lat2: number, lng2: number): string {
  return `${lat1.toFixed(4)},${lng1.toFixed(4)}->${lat2.toFixed(4)},${lng2.toFixed(4)}`;
}

/**
 * Fetches real street-by-street Sri Lankan road route distance, driving time,
 * and GeoJSON polyline geometry from the public OSRM routing engine.
 */
export async function fetchRoadRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<RoadRouteInfo> {
  const key = cacheKey(fromLat, fromLng, toLat, toLng);
  const cached = routeCache.get(key);
  if (cached) return cached;

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) throw new Error('OSRM failed');
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route || !route.geometry?.coordinates) throw new Error('No route');

    const distanceKm = Number(Math.max(0.2, route.distance / 1000).toFixed(1));
    // Apply a realistic 1.25x urban Sri Lanka road traffic buffer to free-flow OSRM duration
    const driveMinutes = Math.max(2, Math.round((route.duration / 60) * 1.25));
    const coordinates: Array<[number, number]> = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => [lat, lng]
    );

    const info: RoadRouteInfo = {
      distanceKm,
      driveMinutes,
      coordinates,
      isRealRoadRoute: true,
    };
    routeCache.set(key, info);
    return info;
  } catch {
    const fallbackKm = Number(
      Math.max(0.2, haversineKm(fromLat, fromLng, toLat, toLng) * 1.25).toFixed(1)
    );
    const info: RoadRouteInfo = {
      distanceKm: fallbackKm,
      driveMinutes: Math.max(3, Math.round(fallbackKm * 3.1)),
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng],
      ],
      isRealRoadRoute: false,
    };
    routeCache.set(key, info);
    return info;
  }
}
