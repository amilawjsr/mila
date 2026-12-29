#!/usr/bin/env node
/**
 * Extracts EVERY mapped supermarket across Sri Lanka from OpenStreetMap Overpass API
 * and merges with curated Sri Lankan branch coordinates into public/data/sl-branches.json.
 *
 * Eliminates browser Overpass rate-limits, timeouts, and missing branches at 20 km radius.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT, 'public', 'data', 'sl-branches.json');

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
];

function detectChain(name, brand = '') {
  const t = `${name} ${brand}`.toLowerCase();
  if (t.includes('keells')) return 'keells';
  if (t.includes('cargills') || t.includes('food city')) return 'cargills';
  if (t.includes('spar')) return 'spar';
  if (t.includes('glomark')) return 'glomark';
  if (t.includes('laugfs') || t.includes('laufgs')) return 'laugfs';
  if (t.includes('sathosa')) return 'sathosa';
  if (t.includes('arpico')) return 'arpico';
  return 'local';
}

function haversineKm(lat1, lng1, lat2, lng2) {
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

async function queryOverpass(query) {
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'MilaLKBranchSync/1.0',
        },
        body: new URLSearchParams({ data: query }).toString(),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        console.warn(`Mirror ${endpoint} returned HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (Array.isArray(data?.elements)) {
        console.log(`Fetched ${data.elements.length} raw OSM elements from ${endpoint}`);
        return data.elements;
      }
    } catch (err) {
      console.warn(`Mirror ${endpoint} failed: ${err.message}`);
    }
  }
  throw new Error('All Overpass mirrors failed');
}

async function main() {
  console.log('Fetching ALL supermarkets across Sri Lanka from OpenStreetMap...');
  // Sri Lanka bounding box (5.85, 79.50, 9.90, 81.95)
  const query = `
[out:json][timeout:40];
(
  node["shop"="supermarket"](5.85,79.50,9.90,81.95);
  way["shop"="supermarket"](5.85,79.50,9.90,81.95);
  node["name"~"Keells|Cargills|Food City|SPAR|Glomark|LAUGFS|Sathosa|Arpico",i]["shop"](5.85,79.50,9.90,81.95);
  way["name"~"Keells|Cargills|Food City|SPAR|Glomark|LAUGFS|Sathosa|Arpico",i]["shop"](5.85,79.50,9.90,81.95);
);
out center;
`;

  const elements = await queryOverpass(query);
  const branches = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const rawName = String(tags.name || tags.brand || '').trim();
    if (!rawName) continue;

    // Exclude non-supermarket Arpico/LAUGFS/Cargills non-grocery subsidiaries (e.g., petrol shed, furniture, pharmacy)
    const shopTag = String(tags.shop || '').toLowerCase();
    if (
      shopTag &&
      !['supermarket', 'convenience', 'grocery', 'department_store', 'general', 'mall', 'yes'].includes(shopTag)
    ) {
      continue;
    }
    const lowerName = rawName.toLowerCase();
    if (
      lowerName.includes('furniture') ||
      lowerName.includes('mattress') ||
      lowerName.includes('filling') ||
      lowerName.includes('fuel') ||
      lowerName.includes('pharmacy') ||
      lowerName.includes('bank') ||
      lowerName.includes('atm') ||
      lowerName.includes('kfc')
    ) {
      continue;
    }

    const c = detectChain(rawName, String(tags.brand || ''));
    const city = String(
      tags['addr:city'] ||
        tags['addr:suburb'] ||
        tags['addr:town'] ||
        tags['addr:street'] ||
        ''
    ).trim();

    // Deduplicate same chain within 120m (node + way mapped for same building)
    const duplicate = branches.some(
      (b) => b.c === c && haversineKm(b.lat, b.lng, lat, lng) < 0.12
    );
    if (duplicate) continue;

    branches.push({
      id: `${el.type[0]}${el.id}`,
      n: rawName,
      c,
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      a: city,
    });
  }

  const counts = {};
  for (const b of branches) {
    counts[b.c] = (counts[b.c] || 0) + 1;
  }
  console.log(`Extracted ${branches.length} unique real Sri Lankan supermarkets:`, counts);

  const payload = {
    updatedAt: new Date().toISOString(),
    totalBranches: branches.length,
    countsByChain: counts,
    branches,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload));
  const kb = Math.round(fs.statSync(OUT_FILE).size / 1024);
  console.log(`Saved ${OUT_FILE} (${kb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
