import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MapPin, Navigation, Search, X, Check, Loader2 } from 'lucide-react';
import { PRESET_LOCATIONS, TRAVEL_MODES } from '../data/branches';
import {
  detectExactBrowserLocation,
  searchSriLankaAddress,
  type SearchAddressResult,
} from '../utils/locationService';
import type { TravelMode, UserLocation } from '../types/market';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
  currentLocation: UserLocation;
  onSelectLocation: (loc: UserLocation) => void;
  travelMode: TravelMode;
  onSelectTravelMode: (mode: TravelMode) => void;
}

export const LocationModal: React.FC<LocationModalProps> = ({
  open,
  onClose,
  currentLocation,
  onSelectLocation,
  travelMode,
  onSelectTravelMode,
}) => {
  const [locating, setLocating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchAddressResult[]>([]);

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
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleDetectExact = async () => {
    setLocating(true);
    setStatusMsg(null);
    setStatusError(false);
    try {
      const exact = await detectExactBrowserLocation();
      onSelectLocation(exact);
      setStatusMsg(
        exact.accuracyMeters
          ? `Exact location found (${exact.label}, accurate within ${exact.accuracyMeters} m)`
          : `Exact location found (${exact.label})`
      );
      setStatusError(false);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to detect GPS location.');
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
            className="fixed inset-0 bg-zinc-900/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="relative z-10 w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-zinc-200 overflow-hidden max-h-[88vh] flex flex-col"
          >
            {/* Header */}
            <div className="px-6 pt-6 pb-4 border-b border-zinc-100 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-900">
                  Your Location
                </h2>
                <p className="text-sm text-zinc-500 mt-1">
                  Detect your exact GPS coordinates or search any road in Sri Lanka to calculate real distances.
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                aria-label="Close location picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Exact GPS Button */}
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
                    {locating ? 'Reading your exact GPS...' : 'Use my exact GPS location'}
                  </span>
                </button>

                {statusMsg && (
                  <p
                    className={`text-sm px-3 py-2 rounded-xl ${
                      statusError
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {statusMsg}
                  </p>
                )}

                {currentLocation.source === 'gps' && (
                  <div className="text-sm text-zinc-600 bg-zinc-50 border border-zinc-200/80 rounded-xl px-4 py-2.5 flex items-center justify-between">
                    <span>
                      Current GPS: <strong className="text-zinc-900">{currentLocation.label}</strong>
                    </span>
                    <span className="text-xs text-zinc-400 tabular-nums">
                      {currentLocation.lat.toFixed(4)}, {currentLocation.lng.toFixed(4)}
                    </span>
                  </div>
                )}
              </div>

              {/* Exact Street or Address Search */}
              <div className="space-y-2">
                <label className="text-sm font-semibold text-zinc-700 block">
                  Search any street, suburb, or town in Sri Lanka
                </label>
                <div className="relative">
                  <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Try Bambalapitiya, Nawala Road, Peradeniya..."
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

              {/* Travel Mode */}
              <div className="space-y-2.5">
                <label className="text-sm font-semibold text-zinc-700 block">
                  How are you travelling?
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {TRAVEL_MODES.map((m) => {
                    const active = travelMode === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => onSelectTravelMode(m.id)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        <div className="text-sm font-semibold">{m.label}</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            active ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {m.note}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Sri Lankan Towns */}
              <div className="space-y-2.5">
                <label className="text-sm font-semibold text-zinc-700 block">
                  Popular Sri Lankan towns
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRESET_LOCATIONS.map((loc) => {
                    const active =
                      currentLocation.label === loc.label &&
                      currentLocation.source === 'preset';
                    return (
                      <button
                        key={loc.label}
                        onClick={() => {
                          onSelectLocation(loc);
                          onClose();
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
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
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
