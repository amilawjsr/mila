import React from 'react';
import { Clock, ExternalLink, MapPin, Truck, Zap, Info } from 'lucide-react';
import {
  CELESTE_WEBSITE_URL,
  findClosestCelesteHub,
} from '../data/celeste';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';
import type { FullCatalogPayload } from '../types/catalog';
import type { SupermarketId, UserLocation } from '../types/market';

export interface DirectOnlineOption {
  supermarketId: SupermarketId;
  productPriceLkr: number;
  deliveryFeeLkr: number;
  orderUrl: string;
}

interface OnlineDeliveryPanelProps {
  catalog: FullCatalogPayload;
  userLocation: UserLocation;
  directOptions: DirectOnlineOption[];
  itemLabel: string;
  lowestShelfPriceLkr: number | null;
}

/**
 * Structured online grocery & quick-commerce comparison:
 * 1. Direct Supermarket Delivery (Cargills, SPAR, Glomark, Arpico)
 * 2. Celeste Daily (24/7 quick-commerce under 30 min via Uber Eats & PickMe)
 * 3. Uber Eats & PickMe Market transparent fee comparison
 */
export const OnlineDeliveryPanel: React.FC<OnlineDeliveryPanelProps> = ({
  catalog,
  userLocation,
  directOptions,
  itemLabel,
  lowestShelfPriceLkr,
}) => {
  const celeste = findClosestCelesteHub(userLocation.lat, userLocation.lng);

  const sortedDirect = [...directOptions].sort(
    (a, b) => a.productPriceLkr + a.deliveryFeeLkr - (b.productPriceLkr + b.deliveryFeeLkr)
  );

  return (
    <section className="editorial-card rounded-3xl p-5 sm:p-7 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700">
            <Truck className="w-3.5 h-3.5" />
            Online delivery options
          </span>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mt-0.5">
            Order online instead of travelling
          </h3>
          <p className="text-sm sm:text-base text-zinc-500 mt-1">
            Compare direct supermarket delivery against Celeste Daily and on-demand delivery apps from {userLocation.label}
          </p>
        </div>
      </div>

      {/* 1. Direct Supermarket Online Delivery */}
      {sortedDirect.length > 0 && (
        <div className="space-y-3">
          <div className="text-sm font-semibold text-zinc-700">
            Direct supermarket websites (verified shelf price plus standard delivery fee)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {sortedDirect.map((opt, idx) => {
              const store = SUPERMARKET_MAP[opt.supermarketId];
              const total = opt.productPriceLkr + opt.deliveryFeeLkr;
              return (
                <div
                  key={opt.supermarketId}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                    idx === 0
                      ? 'bg-indigo-50/45 border-indigo-200'
                      : 'bg-[#FAFAF8] border-zinc-200/90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SupermarketLogo id={opt.supermarketId} size="sm" />
                      <div className="min-w-0">
                        <div className="text-base font-semibold text-zinc-900 truncate">
                          {store.name}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {idx === 0 ? 'Lowest direct delivered total' : 'Direct store delivery'}
                        </div>
                      </div>
                    </div>

                    <a
                      href={opt.orderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-800 inline-flex items-center gap-1 shrink-0"
                    >
                      Order
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-200/70">
                    <div>
                      <div className="text-xs text-zinc-500">Product</div>
                      <div className="font-display text-base sm:text-lg font-bold text-emerald-800 tabular-nums whitespace-nowrap">
                        {formatLkr(opt.productPriceLkr)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-zinc-500">Delivery</div>
                      <div className="font-display text-base sm:text-lg font-bold text-indigo-700 tabular-nums whitespace-nowrap">
                        +{formatLkr(opt.deliveryFeeLkr)}
                      </div>
                    </div>
                    <div className="border-l border-zinc-200 pl-2.5">
                      <div className="text-xs text-zinc-500">Delivered</div>
                      <div className="font-display text-base sm:text-lg font-bold text-zinc-900 tabular-nums whitespace-nowrap">
                        {formatLkr(total)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Celeste Daily 24/7 Quick-Commerce Online Supermarket */}
      <div className="rounded-3xl border border-zinc-200/90 bg-gradient-to-br from-white via-[#FAFAF8] to-amber-50/35 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <a
              href={CELESTE_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-24 sm:w-28 h-12 rounded-xl bg-white border border-zinc-200/90 p-2 flex items-center justify-center shrink-0 shadow-2xs"
              title="Visit Celeste Daily"
            >
              <img
                src="./logos/celeste.png"
                alt="Celeste Daily"
                className="w-full h-full object-contain"
              />
            </a>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-lg font-semibold text-zinc-900">
                  Celeste Daily Online Supermarket
                </h4>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                  <Zap className="w-3 h-3" />
                  {celeste.hub.deliveryEta}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  Nearest hub: <strong className="text-zinc-900">{celeste.hub.name}</strong> ({celeste.km} km away)
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-zinc-500" />
                  {celeste.hub.hoursLabel}
                </span>
              </div>
            </div>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              celeste.inDeliveryZone
                ? 'bg-emerald-100 text-emerald-900'
                : 'bg-zinc-100 text-zinc-600'
            }`}
          >
            {celeste.inDeliveryZone
              ? 'Fast delivery available in your area'
              : 'Outside Colombo quick delivery zone'}
          </span>
        </div>

        {/* Transparent Cost Explanation for Celeste */}
        <div className="rounded-2xl bg-white border border-zinc-200/80 p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="md:col-span-2 space-y-1">
            <div className="text-sm font-semibold text-zinc-900">
              How Celeste pricing and delivery cost work
            </div>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Celeste operates 24/7 online grocery dark stores fulfilled through Uber Eats and PickMe Market. Live item prices and surge fees stay inside those apps and cannot be scraped publicly, so check your nearest hub directly to compare against{' '}
              {lowestShelfPriceLkr ? (
                <strong className="text-emerald-800">
                  {formatLkr(lowestShelfPriceLkr)} verified shelf price
                </strong>
              ) : (
                'verified supermarket prices'
              )}{' '}
              for {itemLabel}.
            </p>
          </div>

          <div className="rounded-xl bg-[#FAFAF8] border border-zinc-200/80 p-3 space-y-1">
            <div className="text-xs font-medium text-zinc-500">
              Typical app delivery range ({celeste.km} km)
            </div>
            <div className="font-display text-xl font-bold text-zinc-900 tabular-nums">
              ~{formatLkr(celeste.estimatedAppDeliveryFee)}
            </div>
            <div className="text-xs text-zinc-500">
              Varies by Uber Eats or PickMe peak fee
            </div>
          </div>
        </div>

        {/* Direct 1-Tap Celeste Ordering Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={celeste.hub.uberEatsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <img
              src="./logos/ubereats.png"
              alt="Uber Eats"
              className="w-5 h-5 rounded object-contain"
            />
            <span>Open Celeste on Uber Eats</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </a>

          <a
            href={celeste.hub.pickMeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-full bg-white hover:bg-amber-50 border border-zinc-300 text-zinc-900 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <img
              src="./logos/pickme.png"
              alt="PickMe"
              className="w-5 h-5 rounded object-contain"
            />
            <span>Open Celeste on PickMe</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-500" />
          </a>

          <a
            href={CELESTE_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2.5 rounded-full text-sm font-medium text-zinc-600 hover:text-zinc-900 inline-flex items-center gap-1"
          >
            celeste.lk
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* 3. General Uber Eats & PickMe Market Note */}
      <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-sm text-zinc-600">
          <Info className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
          <span>
            Want to compare other supermarkets on delivery apps? Uber Eats and PickMe Market require a signed in session to show live fees.
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={catalog.deliveryAppsNote.uberEats.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5"
          >
            Uber Eats LK
            <ExternalLink className="w-3 h-3" />
          </a>
          <a
            href={catalog.deliveryAppsNote.pickMe.url}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 rounded-full bg-white border border-zinc-200 hover:border-zinc-400 text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5"
          >
            PickMe Market
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </section>
  );
};
