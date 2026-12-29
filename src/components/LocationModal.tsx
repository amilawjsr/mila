import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, Navigation, Search, X, Check, Loader2, Crosshair } from 'lucide-react';
import { PRESET_LOCATIONS } from '../data/branches';
import {
  detectExactBrowserLocation,
  reverseGeocode,
  searchSriLankaAddress,
  type SearchAddressResult,
} from '../utils/locationService';
import type { UserLocation } from '../types/market';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
  currentLocation: UserLocation;
  onSelectLocation: (loc: UserLocation) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  open,
  onClose,
  currentLocation,
  onSelectLocation,
}) => {
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchAddressResult[]>([]);
  const [pinning, setPinning] = useState(false);

  const miniMapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onSelectLocationRef = useRef(onSelectLocation);

  useEffect(() => {
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectLocation]);

  // Allow closing with Escape key
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const found = await searchSriLankaAddress(q);
      setResults(found);
      setSearching(false);
    }, 320);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Interactive tap-anywhere-on-map pin picker inside the Location modal
  useEffect(() => {
    if (!open) return;
    let invalidateTimer: number | undefined;
    const timer = window.setTimeout(() => {
      if (!miniMapRef.current) return;
      if (leafletRef.current) {
        leafletRef.current.setView([currentLocation.lat, currentLocation.lng], 13);
        if (markerRef.current) {
          markerRef.current.setLatLng([currentLocation.lat, currentLocation.lng]);
        }
        leafletRef.current.invalidateSize();
        return;
      }

      const map = L.map(miniMapRef.current, {
        center: [currentLocation.lat, currentLocation.lng],
        zoom: 13,
        zoomControl: true,
        attributionControl: false,
      });

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: 'mila-picker-pin',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#065F46;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35);transform:translate(-50%,-50%);"></div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker([currentLocation.lat, currentLocation.lng], {
        icon: pinIcon,
      }).addTo(map);

      map.on('click', async (e: L.LeafletMouseEvent) => {
        const { lat, lng } = e.latlng;
        marker.setLatLng([lat, lng]);
        setPinning(true);
        const resolved = await reverseGeocode(lat, lng);
        onSelectLocationRef.current({
          label: resolved.label,
          detail: resolved.detail,
          lat,
          lng,
          source: 'gps',
        });
        setStatusMsg(`Location pinned to ${resolved.label}`);
        setStatusError(false);
        setPinning(false);
      });

      leafletRef.current = map;
      markerRef.current = marker;

      // Ensure tiles render across full container once modal spring animation finishes
      invalidateTimer = window.setTimeout(() => {
        map.invalidateSize();
      }, 260);
    }, 100);

    return () => {
      window.clearTimeout(timer);
      if (invalidateTimer) window.clearTimeout(invalidateTimer);
    };
  }, [open, currentLocation.lat, currentLocation.lng]);

  // Clean up map when modal closes
  useEffect(() => {
    if (!open && leafletRef.current) {
      leafletRef.current.remove();
      leafletRef.current = null;
      markerRef.current = null;
    }
  }, [open]);

  const handleDetectExact = async () => {
    setLocating(true);
    setStatusMsg(null);
    setStatusError(false);
    try {
      const { location: exact, note } = await detectExactBrowserLocation();
      onSelectLocation(exact);
      setStatusMsg(note);
      setStatusError(false);
      if (leafletRef.current && markerRef.current) {
        leafletRef.current.flyTo([exact.lat, exact.lng], 14, { duration: 0.6 });
        markerRef.current.setLatLng([exact.lat, exact.lng]);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to read GPS location.');
      setStatusError(true);
    } finally {
      setLocating(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-zinc-950/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative z-10 w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden max-h-[90vh] flex flex-col isolate"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 border-b border-zinc-100 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-900">
                  Set Your Exact Location
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  Use GPS, search any Sri Lankan street, or tap directly on the map below.
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                aria-label="Close location modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {/* Auto-detect GPS Button */}
              <div className="space-y-2.5">
                <button
                  onClick={handleDetectExact}
                  disabled={locating}
                  className="w-full py-3.5 px-5 rounded-2xl bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-base flex items-center justify-center gap-2.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  {locating ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Navigation className="w-5 h-5" />
                  )}
                  <span>
                    {locating ? 'Detecting your exact location...' : 'Auto-detect my GPS location'}
                  </span>
                </button>

                {statusMsg && (
                  <p
                    className={`text-sm px-3.5 py-2.5 rounded-xl ${
                      statusError
                        ? 'bg-amber-50 text-amber-900 border border-amber-200'
                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    }`}
                  >
                    {statusMsg}
                  </p>
                )}
              </div>

              {/* Street / Town Search */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search any road, suburb, or town..."
                    className="w-full pl-12 pr-4 py-3 bg-zinc-50 border border-zinc-200 rounded-2xl text-base text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 transition-all"
                  />
                  {searching && (
                    <Loader2 className="w-4 h-4 text-zinc-400 animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {results.length > 0 && (
                  <div className="border border-zinc-200 rounded-2xl overflow-hidden divide-y divide-zinc-100 bg-white shadow-sm">
                    {results.map((r, i) => (
                      <button
                        key={`${r.lat}-${r.lng}-${i}`}
                        onClick={() => {
                          onSelectLocation({
                            label: r.label,
                            detail: r.detail,
                            lat: r.lat,
                            lng: r.lng,
                            source: 'search',
                          });
                          setSearchQuery('');
                          setResults([]);
                          onClose();
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-zinc-50 flex items-center gap-3 transition-colors cursor-pointer"
                      >
                        <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-base font-medium text-zinc-900 truncate">
                            {r.label}
                          </div>
                          <div className="text-sm text-zinc-500 truncate">{r.detail}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Tap Anywhere on Map to Drop Pin */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-700 flex items-center gap-1.5">
                    <Crosshair className="w-4 h-4 text-emerald-700" />
                    Tap anywhere on the map to drop your exact pin
                  </span>
                  {pinning && (
                    <span className="text-xs text-emerald-700 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Resolving street...
                    </span>
                  )}
                </div>
                <div className="mila-map-container relative isolate z-0 w-full h-[210px] rounded-2xl overflow-hidden border border-zinc-200 bg-[#F4F4F0]">
                  <div ref={miniMapRef} className="w-full h-full" />
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-[400] bg-white/95 rounded-xl px-3 py-1 text-xs font-semibold text-zinc-800 shadow-xs border border-zinc-200">
                    Current: {currentLocation.label}
                  </div>
                </div>
              </div>

              {/* Quick Sri Lankan Towns */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-zinc-700">Quick Sri Lankan towns</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESET_LOCATIONS.map((loc) => {
                    const active = currentLocation.label === loc.label;
                    return (
                      <button
                        key={loc.label}
                        onClick={() => {
                          onSelectLocation(loc);
                          onClose();
                        }}
                        className={`px-3.5 py-2 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-50 border-emerald-600 text-emerald-950 font-semibold'
                            : 'bg-white border-zinc-200 text-zinc-800 hover:bg-zinc-50'
                        }`}
                      >
                        <span className="text-sm truncate">{loc.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Modal Footer */}
            <div className="px-6 py-4 border-t border-zinc-100 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="text-sm text-zinc-500 truncate">
                Selected: <strong className="text-zinc-900">{currentLocation.label}</strong>
              </div>
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold cursor-pointer shrink-0"
              >
                Use {currentLocation.label}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
