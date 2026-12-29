import { STORE_BRANCHES, haversineKm } from '../data/branches';
import type { SupermarketId } from '../types/market';

export interface IslandBranch {
  id: string;
  name: string;
  chainId: SupermarketId | 'local';
  lat: number;
  lng: number;
  area: string;
}

interface RawSlBranchesPayload {
  updatedAt: string;
  totalBranches: number;
  branches: Array<{
    id: string;
    n: string;
    c: SupermarketId | 'local';
    lat: number;
    lng: number;
    a: string;
  }>;
}

let cachedAllBranches: IslandBranch[] | null = null;

function buildFallbackBranches(): IslandBranch[] {
  return STORE_BRANCHES.map((b, idx) => ({
    id: `cur-${b.supermarketId}-${idx}`,
    name: b.branchName,
    chainId: b.supermarketId,
    lat: b.lat,
    lng: b.lng,
    area: b.city,
  }));
}

/**
 * Loads the complete pre-extracted Sri Lanka supermarket branch dataset (974+ real OSM branches)
 * and merges curated chains so every single branch across the island is available with 0ms latency.
 */
export async function loadAllSriLankaBranches(): Promise<IslandBranch[]> {
  if (cachedAllBranches) return cachedAllBranches;

  const curated = buildFallbackBranches();
  try {
    const res = await fetch('./data/sl-branches.json', { cache: 'force-cache' });
    if (!res.ok) {
      cachedAllBranches = curated;
      return cachedAllBranches;
    }
    const raw: RawSlBranchesPayload = await res.json();
    const fromOsm: IslandBranch[] = (raw.branches || []).map((b) => ({
      id: b.id,
      name: b.n,
      chainId: b.c,
      lat: b.lat,
      lng: b.lng,
      area: b.a || 'Sri Lanka',
    }));

    // Merge curated branches if not already within 250m of same chain in OSM
    const merged = [...fromOsm];
    for (const c of curated) {
      const exists = merged.some(
        (m) => m.chainId === c.chainId && haversineKm(m.lat, m.lng, c.lat, c.lng) < 0.25
      );
      if (!exists) merged.push(c);
    }

    cachedAllBranches = merged;
    return cachedAllBranches;
  } catch {
    cachedAllBranches = curated;
    return cachedAllBranches;
  }
}

export function getBranchesSnapshot(): IslandBranch[] {
  return cachedAllBranches || buildFallbackBranches();
}

export interface NearbyBranchResult extends IslandBranch {
  straightKm: number;
  roadKm: number;
}

/**
 * Returns EVERY Sri Lankan supermarket within the chosen radius (straight-line radius matching the map circle!).
 * Never truncates at 25 or 80 items.
 */
export function getAllBranchesWithinRadius(
  lat: number,
  lng: number,
  radiusKm: number,
  branches?: IslandBranch[]
): NearbyBranchResult[] {
  const pool = branches || getBranchesSnapshot();
  const out: NearbyBranchResult[] = [];

  for (const b of pool) {
    const straightKm = haversineKm(lat, lng, b.lat, b.lng);
    if (straightKm <= radiusKm) {
      out.push({
        ...b,
        straightKm: Number(straightKm.toFixed(2)),
        roadKm: Number(Math.max(0.1, straightKm * 1.2).toFixed(1)),
      });
    }
  }

  out.sort((a, b) => a.straightKm - b.straightKm);
  return out;
}

/**
 * Finds the exact closest branch of a specific supermarket chain using the full 1,000+ islandwide dataset.
 */
export function findClosestChainBranch(
  chainId: SupermarketId,
  lat: number,
  lng: number,
  branches?: IslandBranch[]
): { km: number; branch: IslandBranch } {
  const pool = (branches || getBranchesSnapshot()).filter((b) => b.chainId === chainId);
  const candidates = pool.length > 0 ? pool : buildFallbackBranches().filter((b) => b.chainId === chainId);

  let best = candidates[0];
  let minStraight = Infinity;

  for (const b of candidates) {
    const d = haversineKm(lat, lng, b.lat, b.lng);
    if (d < minStraight) {
      minStraight = d;
      best = b;
    }
  }

  return {
    km: Number(Math.max(0.1, minStraight * 1.2).toFixed(1)),
    branch: best,
  };
}
