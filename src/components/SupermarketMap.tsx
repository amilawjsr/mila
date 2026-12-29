import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import type { SupermarketId, UserLocation } from '../types/market';

export interface MapStorePoint {
  supermarketId: SupermarketId;
  branchName: string;
  lat: number;
  lng: number;
  distanceKm: number;
  priceLkr: number | null;
  totalWithTravelLkr: number | null;
  isLowest: boolean;
  statusLabel: string;
}

interface SupermarketMapProps {
  userLocation: UserLocation;
  stores: MapStorePoint[];
  selectedStoreId: SupermarketId | null;
  onSelectStore: (id: SupermarketId) => void;
}

export const SupermarketMap: React.FC<SupermarketMapProps> = ({
  userLocation,
  stores,
  selectedStoreId,
  onSelectStore,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    // Free OpenStreetMap standard tiles styled softly via CSS filter (zero API key needed)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Soft 2 km guide ring
    L.circle([userLocation.lat, userLocation.lng], {
      radius: 2000,
      color: '#065F46',
      weight: 1.2,
      opacity: 0.25,
      fillColor: '#10B981',
      fillOpacity: 0.05,
      dashArray: '5 6',
    }).addTo(group);

    // User location pulsing marker
    const userIcon = L.divIcon({
      className: 'mila-user-pin',
      html: `
        <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:30px;height:30px;border-radius:9999px;background:rgba(6,95,70,0.25);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="width:15px;height:15px;border-radius:9999px;background:#065F46;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></span>
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    L.marker([userLocation.lat, userLocation.lng], { icon: userIcon, zIndexOffset: 600 })
      .bindTooltip(`You (${userLocation.label})`, { direction: 'top', offset: [0, -12] })
      .addTo(group);

    const bounds = L.latLngBounds([[userLocation.lat, userLocation.lng]]);

    // Gently separate pins that sit very close to one another or to the user marker
    const placed: Array<{ lat: number; lng: number }> = [
      { lat: userLocation.lat, lng: userLocation.lng },
    ];

    // Prioritize live priced stores first so they claim best anchor positions
    const ordered = [...stores].sort((a, b) => {
      if (a.priceLkr !== null && b.priceLkr === null) return -1;
      if (a.priceLkr === null && b.priceLkr !== null) return 1;
      return a.distanceKm - b.distanceKm;
    });

    ordered.forEach((pt, idx) => {
      const store = SUPERMARKET_MAP[pt.supermarketId];
      const isSelected = selectedStoreId === pt.supermarketId;

      let displayLat = pt.lat;
      let displayLng = pt.lng;

      // Check proximity against already-placed pins and nudge slightly in radial steps if overlapping
      for (let attempt = 0; attempt < 6; attempt++) {
        const tooClose = placed.some(
          (p) => Math.abs(p.lat - displayLat) < 0.0038 && Math.abs(p.lng - displayLng) < 0.0068
        );
        if (!tooClose) break;
        const angle = ((idx + attempt) * 65 * Math.PI) / 180;
        displayLat = pt.lat + Math.sin(angle) * 0.0042 * (1 + attempt * 0.35);
        displayLng = pt.lng + Math.cos(angle) * 0.0062 * (1 + attempt * 0.35);
      }
      placed.push({ lat: displayLat, lng: displayLng });

      if (pt.distanceKm <= 25) {
        bounds.extend([pt.lat, pt.lng]);
      }

      if (isSelected) {
        L.polyline(
          [
            [userLocation.lat, userLocation.lng],
            [pt.lat, pt.lng],
          ],
          {
            color: store.brandColor,
            weight: 3,
            opacity: 0.8,
            dashArray: '6 6',
          }
        ).addTo(group);
      }

      const bg = pt.isLowest
        ? '#065F46'
        : isSelected
        ? '#18181B'
        : pt.priceLkr !== null
        ? '#FFFFFF'
        : '#F4F4F5';
      const fg =
        pt.isLowest || isSelected ? '#FFFFFF' : pt.priceLkr !== null ? '#18181B' : '#71717A';
      const border = isSelected
        ? store.brandColor
        : pt.isLowest
        ? '#065F46'
        : 'rgba(24,24,27,0.18)';

      const priceText = pt.priceLkr !== null ? formatLkr(pt.priceLkr) : pt.statusLabel;

      const pinIcon = L.divIcon({
        className: 'mila-store-pin',
        html: `
          <div style="
            display:inline-flex;
            align-items:center;
            gap:5px;
            padding:5px 10px;
            border-radius:9999px;
            background:${bg};
            color:${fg};
            border:2px solid ${border};
            box-shadow:0 4px 12px rgba(24,24,27,${isSelected ? '0.25' : '0.14'});
            white-space:nowrap;
            font-family:Outfit,sans-serif;
            font-size:12.5px;
            font-weight:600;
            transform:translate(-50%,-50%) scale(${isSelected ? '1.08' : '1'});
            cursor:pointer;
          ">
            <span style="width:8px;height:8px;border-radius:9999px;background:${store.brandColor};border:1.5px solid #fff;flex-shrink:0;"></span>
            <span>${store.shortName}</span>
            <span style="opacity:${pt.priceLkr !== null ? '1' : '0.75'};font-weight:700;">${priceText}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([displayLat, displayLng], {
        icon: pinIcon,
        zIndexOffset: isSelected ? 450 : pt.isLowest ? 350 : pt.priceLkr !== null ? 250 : 120,
      }).addTo(group);

      marker.on('click', () => onSelectStore(pt.supermarketId));
    });

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [54, 54], maxZoom: 14, animate: true });
    }
  }, [userLocation, stores, selectedStoreId, onSelectStore]);

  return (
    <div className="mila-map-container relative isolate z-0 w-full h-[350px] sm:h-[400px] rounded-3xl overflow-hidden border border-zinc-200/90 bg-[#F4F4F0]">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Contained Floating Legend (stays inside map isolate context so modals always float above) */}
      <div className="pointer-events-none absolute top-3.5 left-3.5 z-[400] bg-white/95 backdrop-blur-md border border-zinc-200/80 rounded-2xl px-3.5 py-2 shadow-sm text-sm text-zinc-700 flex items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-800" />
          {userLocation.label}
        </span>
        <span className="text-zinc-400">Tap any store pin</span>
      </div>
    </div>
  );
};
