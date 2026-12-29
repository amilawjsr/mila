import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { motion } from 'framer-motion';
import {
  MapPin,
  Navigation,
  Clock,
  ExternalLink,
  Loader2,
  Store,
  SlidersHorizontal,
} from 'lucide-react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import {
  discoverNearbySupermarkets,
  getDirectorySupermarketsInRadius,
  type DiscoveredSupermarket,
} from '../utils/nearbyService';
import { fetchRoadRoute } from '../utils/routingService';
import { SupermarketLogo } from './SupermarketLogo';
import type { RoadRouteInfo } from '../types/catalog';
import type { SupermarketId, UserLocation } from '../types/market';

interface NearbyExplorerProps {
  userLocation: UserLocation;
  onOpenLocationModal: () => void;
  onQuickGPS: () => void;
  quickLocating: boolean;
  onJumpToSearch: () => void;
}

const RADIUS_PRESETS = [1, 2, 3, 5, 10, 20];

export const NearbyExplorer: React.FC<NearbyExplorerProps> = ({
  userLocation,
  onOpenLocationModal,
  onQuickGPS,
  quickLocating,
  onJumpToSearch,
}) => {
  const [radiusKm, setRadiusKm] = useState<number>(3);
  const [chainFilter, setChainFilter] = useState<SupermarketId | 'all' | 'local'>('all');
  const [stores, setStores] = useState<DiscoveredSupermarket[]>(() =>
    getDirectorySupermarketsInRadius(userLocation.lat, userLocation.lng, 3)
  );
  const [loadingOsm, setLoadingOsm] = useState<boolean>(false);
  const [usedLiveOsm, setUsedLiveOsm] = useState<boolean>(false);
  const [selectedStore, setSelectedStore] = useState<DiscoveredSupermarket | null>(null);
  const [activeRoute, setActiveRoute] = useState<RoadRouteInfo | null>(null);
  const [loadingRoute, setLoadingRoute] = useState<boolean>(false);

  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  // Discover real nearby supermarkets whenever location or radius changes
  useEffect(() => {
    let cancelled = false;
    setStores(getDirectorySupermarketsInRadius(userLocation.lat, userLocation.lng, radiusKm));
    setLoadingOsm(true);

    discoverNearbySupermarkets(userLocation.lat, userLocation.lng, radiusKm).then((res) => {
      if (cancelled) return;
      setStores(res.stores);
      setUsedLiveOsm(res.usedLiveOsm);
      setLoadingOsm(false);
    });

    return () => {
      cancelled = true;
    };
  }, [userLocation.lat, userLocation.lng, radiusKm]);

  // Fetch real OSRM street road route when user selects a branch
  useEffect(() => {
    if (!selectedStore) {
      setActiveRoute(null);
      return;
    }
    let cancelled = false;
    setLoadingRoute(true);
    fetchRoadRoute(userLocation.lat, userLocation.lng, selectedStore.lat, selectedStore.lng).then(
      (route) => {
        if (cancelled) return;
        setActiveRoute(route);
        setLoadingRoute(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [selectedStore, userLocation.lat, userLocation.lng]);

  // Chain summary counts inside current radius
  const chainCounts = useMemo(() => {
    const counts = new Map<SupermarketId | 'local', number>();
    for (const s of stores) {
      counts.set(s.chainId, (counts.get(s.chainId) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [stores]);

  const visibleStores = useMemo(() => {
    if (chainFilter === 'all') return stores;
    return stores.filter((s) => s.chainId === chainFilter);
  }, [stores, chainFilter]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;
    const map = L.map(mapDivRef.current, {
      center: [userLocation.lat, userLocation.lng],
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Update radius circle, pins, and road route polyline smoothly
  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Live interactive search radius ring
    const circle = L.circle([userLocation.lat, userLocation.lng], {
      radius: radiusKm * 1000,
      color: '#065F46',
      weight: 2,
      opacity: 0.45,
      fillColor: '#10B981',
      fillOpacity: 0.07,
      dashArray: '6 6',
    }).addTo(group);

    // Draw real OSRM road route if a store is selected
    if (selectedStore && activeRoute && activeRoute.coordinates.length >= 2) {
      const color =
        selectedStore.chainId !== 'local'
          ? SUPERMARKET_MAP[selectedStore.chainId].brandColor
          : '#065F46';

      L.polyline(activeRoute.coordinates, {
        color: '#FFFFFF',
        weight: 8,
        opacity: 0.85,
      }).addTo(group);

      L.polyline(activeRoute.coordinates, {
        color,
        weight: 4.5,
        opacity: 0.95,
      }).addTo(group);
    }

    // Pulsing user location dot
    const userIcon = L.divIcon({
      className: 'mila-user-pin',
      html: `
        <div style="position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;">
          <span style="position:absolute;width:30px;height:30px;border-radius:9999px;background:rgba(6,95,70,0.28);animation:ping 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
          <span style="width:15px;height:15px;border-radius:9999px;background:#065F46;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.3);"></span>
        </div>
      `,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });
    L.marker([userLocation.lat, userLocation.lng], { icon: userIcon, zIndexOffset: 700 })
      .bindTooltip(`You (${userLocation.label})`, { direction: 'top', offset: [0, -10] })
      .addTo(group);

    // Plot discovered supermarkets: show full label pills for closest 14 major branches and clean dots for dense outer branches
    let labeledMajorCount = 0;
    visibleStores.forEach((store) => {
      const isSelected = selectedStore?.id === store.id;
      const isMajor = store.chainId !== 'local';
      const brandColor = isMajor ? SUPERMARKET_MAP[store.chainId as SupermarketId].brandColor : '#52525B';
      const label = isMajor ? SUPERMARKET_MAP[store.chainId as SupermarketId].shortName : store.name.slice(0, 14);
      const showPill = isMajor && labeledMajorCount < 14;
      if (showPill) labeledMajorCount++;

      const pinHtml = isSelected
        ? `<div style="display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:9999px;background:#18181B;color:#FFFFFF;border:2px solid ${brandColor};box-shadow:0 6px 16px rgba(0,0,0,0.28);white-space:nowrap;font-family:Outfit,sans-serif;font-size:13px;font-weight:600;transform:translate(-50%,-50%);cursor:pointer;">
             <span style="width:9px;height:9px;border-radius:9999px;background:${brandColor};border:1.5px solid #fff;"></span>
             <span>${store.name}</span>
           </div>`
        : showPill
        ? `<div style="display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:9999px;background:#FFFFFF;color:#18181B;border:2px solid ${brandColor};box-shadow:0 3px 10px rgba(24,24,27,0.14);white-space:nowrap;font-family:Outfit,sans-serif;font-size:12px;font-weight:600;transform:translate(-50%,-50%);cursor:pointer;">
             <span style="width:8px;height:8px;border-radius:9999px;background:${brandColor};"></span>
             <span>${label}</span>
           </div>`
        : `<div style="width:13px;height:13px;border-radius:9999px;background:${brandColor};border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,0,0,0.24);transform:translate(-50%,-50%);cursor:pointer;"></div>`;

      const icon = L.divIcon({
        className: 'mila-nearby-pin',
        html: pinHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([store.lat, store.lng], {
        icon,
        zIndexOffset: isSelected ? 600 : isMajor ? 300 : 120,
      }).addTo(group);

      marker.on('click', () => setSelectedStore(store));
    });

    // Smoothly frame the chosen radius circle on the map
    map.fitBounds(circle.getBounds(), { padding: [26, 26], animate: true });
  }, [userLocation, radiusKm, visibleStores, selectedStore, activeRoute]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
            Supermarkets within {radiusKm} km
          </h1>
          <p className="text-base text-zinc-600 mt-1 flex items-center gap-2 flex-wrap">
            <span>
              Found <strong className="text-zinc-900">{visibleStores.length}</strong>{' '}
              {visibleStores.length === 1 ? 'supermarket' : 'supermarkets'} near{' '}
              <strong className="text-zinc-900">{userLocation.label}</strong>
            </span>
            {loadingOsm && (
              <span className="inline-flex items-center gap-1 text-sm text-emerald-700">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Scanning map...
              </span>
            )}
            {!loadingOsm && usedLiveOsm && (
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                Live OpenStreetMap
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onQuickGPS}
            disabled={quickLocating}
            className="px-4 py-2 rounded-full bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {quickLocating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Navigation className="w-4 h-4" />
            )}
            Use GPS
          </button>

          <button
            onClick={onOpenLocationModal}
            className="px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-zinc-300 text-sm font-semibold text-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-emerald-700" />
            Change area
          </button>
        </div>
      </div>

      {/* Radius Selector Control Card */}
      <div className="editorial-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-base font-semibold text-zinc-900">
            <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
            <span>Choose search radius</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {RADIUS_PRESETS.map((r) => (
              <button
                key={r}
                onClick={() => setRadiusKm(r)}
                className={`px-3.5 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  radiusKm === r
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {r} km
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs font-medium text-zinc-400 shrink-0">1 km</span>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="w-full accent-emerald-800 cursor-pointer"
          />
          <span className="text-xs font-medium text-zinc-400 shrink-0">20 km</span>
        </div>

        {/* Chain Filter Chips inside current radius */}
        {chainCounts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              onClick={() => setChainFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-sm font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                chainFilter === 'all'
                  ? 'bg-emerald-800 text-white border-emerald-800'
                  : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              All chains ({stores.length})
            </button>
            {chainCounts.map(([cid, count]) => {
              const label =
                cid === 'local' ? 'Local markets' : SUPERMARKET_MAP[cid].shortName;
              const active = chainFilter === cid;
              return (
                <button
                  key={cid}
                  onClick={() => setChainFilter(cid)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  {label} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Radius Map */}
      <div className="mila-map-container relative isolate z-0 w-full h-[380px] sm:h-[430px] rounded-3xl overflow-hidden border border-zinc-200/90 bg-[#F4F4F0]">
        <div ref={mapDivRef} className="w-full h-full z-0" />

        <div className="pointer-events-none absolute top-3.5 left-3.5 z-[400] bg-white/95 backdrop-blur-md border border-zinc-200/80 rounded-2xl px-3.5 py-2 shadow-sm text-sm text-zinc-700 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-800" />
          <span className="font-semibold text-zinc-900">{radiusKm} km radius</span>
          <span className="text-zinc-400">Tap any pin for route</span>
        </div>

        {selectedStore && (
          <div className="absolute bottom-3.5 left-3.5 right-3.5 sm:right-auto z-[400] bg-zinc-900/94 backdrop-blur-md text-white rounded-2xl px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-4 max-w-lg">
            <div>
              <div className="text-base font-semibold">{selectedStore.name}</div>
              <div className="text-sm text-zinc-300 mt-0.5 flex items-center gap-2">
                {loadingRoute ? (
                  <span>Calculating road path...</span>
                ) : activeRoute ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {activeRoute.distanceKm} km road ({activeRoute.driveMinutes} min drive,{' '}
                      {Math.max(4, Math.round((activeRoute.distanceKm / 4.8) * 60))} min walk)
                    </span>
                  </>
                ) : (
                  <span>{selectedStore.distanceKm} km away</span>
                )}
              </div>
            </div>

            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${selectedStore.lat},${selectedStore.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-1.5 rounded-full bg-white text-zinc-900 text-xs font-semibold inline-flex items-center gap-1 hover:bg-zinc-100 shrink-0"
            >
              Directions
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}
      </div>

      {/* Clean Branch Directory List Inside Chosen Radius */}
      {visibleStores.length > 0 ? (
        <div className="editorial-card rounded-3xl overflow-hidden divide-y divide-zinc-100">
          {visibleStores.slice(0, 25).map((store) => {
            const isSelected = selectedStore?.id === store.id;
            const isMajor = store.chainId !== 'local';
            return (
              <button
                key={store.id}
                type="button"
                onClick={() => setSelectedStore(store)}
                className={`w-full px-5 py-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                  isSelected ? 'bg-emerald-50/50' : 'bg-white hover:bg-zinc-50/70'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {isMajor ? (
                    <SupermarketLogo id={store.chainId as SupermarketId} size="sm" />
                  ) : (
                    <span className="w-14 h-10 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 shrink-0">
                      <Store className="w-5 h-5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-zinc-900 truncate">
                      {store.name}
                    </div>
                    <div className="text-sm text-zinc-500 truncate">
                      {store.addressHint}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div className="font-display text-lg font-bold text-zinc-900 tabular-nums">
                      {store.distanceKm} km
                    </div>
                    <div className="text-xs text-zinc-500">
                      ~{Math.max(2, Math.round(store.distanceKm * 3))} min drive
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="editorial-card rounded-3xl p-8 text-center space-y-3">
          <div className="font-display text-2xl font-bold text-zinc-900">
            No supermarkets found within {radiusKm} km
          </div>
          <p className="text-base text-zinc-500">
            Try widening your search radius to 5 km or 10 km to see nearby branches.
          </p>
          <button
            onClick={() => setRadiusKm(Math.min(20, radiusKm + 5))}
            className="px-5 py-2.5 rounded-full bg-zinc-900 text-white text-sm font-semibold cursor-pointer"
          >
            Expand to {Math.min(20, radiusKm + 5)} km
          </button>
        </div>
      )}

      {/* Quick Jump Back to Product Search */}
      <div className="text-center pt-2">
        <button
          onClick={onJumpToSearch}
          className="text-sm font-semibold text-emerald-800 hover:underline cursor-pointer"
        >
          Compare verified product prices across these chains
        </button>
      </div>
    </motion.div>
  );
};
