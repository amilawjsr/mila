import type { UserLocation } from '../types/market';

export interface SearchAddressResult {
  label: string;
  detail: string;
  lat: number;
  lng: number;
}

const STORAGE_KEY = 'mila_saved_location_v2';

export function loadSavedLocation(): UserLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Number.isFinite(parsed.lat) && Number.isFinite(parsed.lng) && parsed.label) {
      return parsed as UserLocation;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveLocation(loc: UserLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
  } catch {
    // ignore storage errors
  }
}

function isInsideSriLanka(lat: number, lng: number): boolean {
  return lat >= 5.7 && lat <= 10.1 && lng >= 79.4 && lng <= 82.1;
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<{ label: string; detail: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      { headers: { Accept: 'application/json' }, signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error('Reverse geocode failed');
    const data = await res.json();
    const addr = data.address || {};

    const primary =
      addr.suburb ||
      addr.neighbourhood ||
      addr.village ||
      addr.town ||
      addr.city_district ||
      addr.city ||
      addr.road ||
      'Selected Location';

    const secondaryParts = [addr.road, addr.city || addr.state_district || addr.county]
      .filter(Boolean)
      .filter((p: string) => p !== primary);

    return {
      label: primary,
      detail: secondaryParts.slice(0, 2).join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    };
  } catch {
    return {
      label: 'Pinned Location',
      detail: `${lat.toFixed(4)} N, ${lng.toFixed(4)} E`,
    };
  }
}

/**
 * Fallback IP geolocation when browser GPS is unavailable or timed out.
 */
async function detectApproxIpLocation(): Promise<UserLocation | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://ipwho.is/', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !Number.isFinite(data.latitude) || !Number.isFinite(data.longitude)) {
      return null;
    }
    const lat = Number(data.latitude);
    const lng = Number(data.longitude);
    if (!isInsideSriLanka(lat, lng)) {
      return null;
    }
    return {
      label: data.city || data.region || 'Sri Lanka',
      detail: `${data.region || 'Sri Lanka'} (approximate network location)`,
      lat,
      lng,
      source: 'gps',
    };
  } catch {
    return null;
  }
}

/**
 * Smart multi-tier exact location detector:
 * 1. High-accuracy browser GPS (fast timeout)
 * 2. Standard browser GPS (Wi-Fi / cell positioning)
 * 3. Sri Lanka IP location fallback
 */
export async function detectExactBrowserLocation(): Promise<{
  location: UserLocation;
  note: string;
}> {
  const tryGeo = (highAccuracy: boolean, timeout: number) =>
    new Promise<GeolocationPosition>((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation not supported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: highAccuracy,
        timeout,
        maximumAge: 120000,
      });
    });

  try {
    let pos: GeolocationPosition;
    try {
      pos = await tryGeo(true, 7000);
    } catch {
      pos = await tryGeo(false, 7000);
    }

    const { latitude, longitude, accuracy } = pos.coords;
    const resolved = await reverseGeocode(latitude, longitude);
    const loc: UserLocation = {
      label: resolved.label,
      detail: resolved.detail,
      lat: latitude,
      lng: longitude,
      source: 'gps',
      accuracyMeters: Math.round(accuracy),
    };

    if (!isInsideSriLanka(latitude, longitude)) {
      return {
        location: loc,
        note: `Detected ${resolved.label} (outside Sri Lanka). Tap any town or pin inside Sri Lanka below to inspect Sri Lankan branches.`,
      };
    }

    return {
      location: loc,
      note: `Exact GPS found: ${resolved.label} (accurate within ${Math.round(accuracy)} m)`,
    };
  } catch {
    // Graceful IP fallback if inside Sri Lanka
    const ipLoc = await detectApproxIpLocation();
    if (ipLoc) {
      return {
        location: ipLoc,
        note: `Browser GPS was unavailable. Matched approximate area (${ipLoc.label}). You can tap the map below to fine tune your exact pin.`,
      };
    }
    throw new Error(
      'Could not read GPS from your browser. Tap anywhere on the map below or search your road name to set your exact spot.'
    );
  }
}

export async function searchSriLankaAddress(query: string): Promise<SearchAddressResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=lk&limit=6&addressdetails=1&q=${encodeURIComponent(clean)}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return [];
    const rows = await res.json();
    return rows.map((row: { display_name: string; lat: string; lon: string; name?: string }) => {
      const parts = row.display_name.split(',').map((s: string) => s.trim());
      return {
        label: row.name || parts[0],
        detail: parts.slice(1, 3).join(', ') || 'Sri Lanka',
        lat: parseFloat(row.lat),
        lng: parseFloat(row.lon),
      };
    });
  } catch {
    return [];
  }
}
