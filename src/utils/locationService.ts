import type { UserLocation } from '../types/market';

export interface SearchAddressResult {
  label: string;
  detail: string;
  lat: number;
  lng: number;
}

/**
 * Reverse geocodes exact latitude and longitude into a human readable street and neighborhood.
 */
export async function reverseGeocode(lat: number, lng: number): Promise<{ label: string; detail: string }> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      { headers: { Accept: 'application/json' } }
    );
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
      'Current Location';

    const secondaryParts = [addr.road, addr.city || addr.state_district || addr.county]
      .filter(Boolean)
      .filter((p: string) => p !== primary);

    return {
      label: primary,
      detail: secondaryParts.slice(0, 2).join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    };
  } catch {
    return {
      label: 'Exact GPS Location',
      detail: `${lat.toFixed(4)} N, ${lng.toFixed(4)} E`,
    };
  }
}

/**
 * Uses browser high-accuracy GPS geolocation to detect exact coordinates and resolve street/suburb.
 */
export function detectExactBrowserLocation(): Promise<UserLocation> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location services are not supported in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const resolved = await reverseGeocode(latitude, longitude);
        resolve({
          label: resolved.label,
          detail: resolved.detail,
          lat: latitude,
          lng: longitude,
          source: 'gps',
          accuracyMeters: Math.round(accuracy),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission was blocked. Allow location access or search your street below.'));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('GPS signal timed out. Try again or type your street below.'));
        } else {
          reject(new Error('Could not read exact GPS right now. You can type any street or town below.'));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  });
}

/**
 * Searches any exact street, landmark, or town in Sri Lanka via OpenStreetMap Nominatim.
 */
export async function searchSriLankaAddress(query: string): Promise<SearchAddressResult[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=lk&limit=5&addressdetails=1&q=${encodeURIComponent(clean)}`,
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
