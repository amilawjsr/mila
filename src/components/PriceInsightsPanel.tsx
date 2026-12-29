import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, CheckCircle2, ExternalLink, TrendingDown, TrendingUp } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import { formatLkr } from '../utils/analytics';
import { formatRelativeVerifiedTime } from '../utils/liveData';
import type { LiveItem, PriceHistoryPayload } from '../types/liveMarket';

interface PriceInsightsPanelProps {
  item: LiveItem;
  selectedBrand: string;
  generatedAt: string;
  history: PriceHistoryPayload;
}

export const PriceInsightsPanel: React.FC<PriceInsightsPanelProps> = ({
  item,
  selectedBrand,
  generatedAt,
  history,
}) => {
  const listings =
    selectedBrand === 'ALL'
      ? item.listings
      : item.listings.filter((l) => l.brand === selectedBrand);

  if (listings.length === 0) return null;

  const sorted = [...listings].sort((a, b) => a.normalizedUnitPrice - b.normalizedUnitPrice);
  const minP = sorted[0].normalizedUnitPrice;
  const maxP = sorted[sorted.length - 1].normalizedUnitPrice;
  const spread = maxP - minP;
  const spreadPct = minP > 0 ? Math.round((spread / minP) * 100) : 0;

  // Build brand-level average comparison
  const brandStats = Array.from(new Set(listings.map((l) => l.brand)))
    .map((brand) => {
      const bRows = listings.filter((l) => l.brand === brand);
      const lowest = Math.min(...bRows.map((r) => r.normalizedUnitPrice));
      const highest = Math.max(...bRows.map((r) => r.normalizedUnitPrice));
      const bestRow = bRows.reduce((a, b) =>
        a.normalizedUnitPrice < b.normalizedUnitPrice ? a : b
      );
      return {
        brand,
        lowest,
        highest,
        count: bRows.length,
        bestStore: bestRow.supermarketId,
        sourceUrl: bestRow.sourceUrl,
      };
    })
    .sort((a, b) => a.lowest - b.lowest);

  // Extract real accumulated daily history snapshots for this item
  const realHistoryPoints = history.snapshots
    .filter((snap) => snap.prices[item.id])
    .map((snap) => ({
      date: snap.date,
      median: snap.prices[item.id].median,
      min: snap.prices[item.id].min,
      max: snap.prices[item.id].max,
      cargills: snap.prices[item.id].byStore.cargills,
      spar: snap.prices[item.id].byStore.spar,
      glomark: snap.prices[item.id].byStore.glomark,
      arpico: snap.prices[item.id].byStore.arpico,
    }));

  const isWideSpread = spreadPct >= 20;

  return (
    <div className="space-y-6">
      {/* Visual Brand & Price Spread Analysis */}
      <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-bold text-zinc-900">
              Brand price spread and market position
            </h3>
            <p className="text-base text-zinc-500 mt-1">
              Normalized per {item.baseUnit} across {listings.length} live verified shelf listings
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-semibold border ${
              isWideSpread
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-zinc-100 text-zinc-700 border-zinc-200'
            }`}
          >
            {isWideSpread ? (
              <TrendingDown className="w-4 h-4" />
            ) : (
              <TrendingUp className="w-4 h-4" />
            )}
            {spread > 0
              ? `Up to ${formatLkr(spread)} (${spreadPct}%) spread today`
              : 'Uniform market price today'}
          </span>
        </div>

        {/* Brand Comparison Horizontal Bars */}
        <div className="space-y-4">
          {brandStats.slice(0, 10).map((b, idx) => {
            const pct = maxP > 0 ? Math.max(12, Math.round((b.lowest / maxP) * 100)) : 50;
            const store = SUPERMARKET_MAP[b.bestStore];
            return (
              <div key={b.brand} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm sm:text-base">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-zinc-900 truncate">{b.brand}</span>
                    <span className="text-xs text-zinc-500">
                      Best at {store.shortName}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-display font-bold text-zinc-900 tabular-nums">
                      {formatLkr(b.lowest)}
                      <span className="font-sans text-xs font-normal text-zinc-400">
                        {' '}per {item.baseUnit}
                      </span>
                    </span>
                    <a
                      href={b.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-800 hover:text-emerald-950"
                      title={`Verify ${b.brand} on ${store.name}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.55, delay: idx * 0.04 }}
                    className="h-full rounded-full"
                    style={{
                      backgroundColor: idx === 0 ? '#059669' : store.brandColor,
                      opacity: idx === 0 ? 1 : 0.8,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Real Accumulated Daily History */}
      <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-zinc-900">
            Verified daily price history
          </h3>
          <p className="text-sm text-zinc-500 mt-1">
            Built strictly from automated daily supermarket catalog snapshots with zero fabricated curves
          </p>
        </div>

        {realHistoryPoints.length >= 2 ? (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={realHistoryPoints} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 4" stroke="#E4E4E7" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 13, fill: '#71717A' }} />
                <YAxis
                  tick={{ fontSize: 13, fill: '#71717A' }}
                  tickFormatter={(v) => `Rs.${v}`}
                  width={70}
                />
                <Tooltip formatter={(val: unknown) => [formatLkr(Number(val)), '']} />
                <Line type="monotone" dataKey="cargills" name="Cargills" stroke="#D91E24" strokeWidth={2.5} />
                <Line type="monotone" dataKey="spar" name="SPAR" stroke="#157946" strokeWidth={2.5} />
                <Line type="monotone" dataKey="glomark" name="Glomark" stroke="#1E3A5F" strokeWidth={2.5} />
                <Line type="monotone" dataKey="arpico" name="Arpico" stroke="#0047AB" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-5 space-y-2">
            <div className="text-base font-semibold text-zinc-900">
              Day 1 live verified baseline recorded ({generatedAt.slice(0, 10)})
            </div>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Today’s verified market median is <strong>{formatLkr(item.medianUnitPrice)}</strong> per {item.baseUnit} (ranging from {formatLkr(minP)} to {formatLkr(maxP)}). Mila’s automated GitHub Actions pipeline fetches fresh supermarket catalogs every morning and appends each real daily snapshot here so historical trends stay 100% factual.
            </p>
          </div>
        )}
      </div>

      {/* Multi-Layer Accuracy & Fact Checking Audit Card */}
      <div className="rounded-3xl border border-emerald-200/90 bg-emerald-50/40 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-800" />
            <h3 className="font-display text-xl font-bold text-zinc-900">
              3 Layer Mechanical Fact Check
            </h3>
          </div>
          <span className="text-sm font-medium text-emerald-900">
            {formatRelativeVerifiedTime(generatedAt)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-zinc-700">
          <div className="bg-white rounded-2xl p-4 border border-emerald-100 space-y-1">
            <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Layer 1 Direct Fetch
            </div>
            <p className="text-zinc-600">
              Extracted mechanically from live supermarket catalogs without LLM guessing. Every listing links to its source page.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-emerald-100 space-y-1">
            <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Layer 2 Unit Normalization
            </div>
            <p className="text-zinc-600">
              Strict keyword exclusions remove snacks and condiments, and pack weights are converted into exact per {item.baseUnit} rates.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-emerald-100 space-y-1">
            <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Layer 3 Outlier Guard
            </div>
            <p className="text-zinc-600">
              Broken prices are dropped and unusual swings over 38% from the cross-chain median are flagged for verification.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
