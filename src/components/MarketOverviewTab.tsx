import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { TrendingDown, TrendingUp, ArrowUpRight } from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import {
  computeMarketMovers,
  computeMarketWideBasketIndex,
  formatLkr,
} from '../utils/analytics';
import { SupermarketLogo } from './SupermarketLogo';

interface MarketOverviewTabProps {
  onSelectItem: (itemId: string) => void;
}

export const MarketOverviewTab: React.FC<MarketOverviewTabProps> = ({ onSelectItem }) => {
  const { rows, history, basketItemCount } = useMemo(
    () => computeMarketWideBasketIndex(),
    []
  );
  const { drops, rises } = useMemo(() => computeMarketMovers(), []);

  const cheapest = rows[0];
  const priciest = rows[rows.length - 1];
  const maxSavings = priciest.todayTotal - cheapest.todayTotal;
  const maxTotal = priciest.todayTotal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-8"
    >
      {/* Calm Header */}
      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900">
          Sri Lanka Supermarket Index
        </h1>
        <p className="text-base text-zinc-600 max-w-2xl">
          How a standard weekly {basketItemCount} item essential basket compares across all seven chains today. Choosing {SUPERMARKET_MAP[cheapest.supermarketId].name} saves {formatLkr(maxSavings)} over the highest chain.
        </p>
      </div>

      {/* Essential Basket Leaderboard */}
      <div className="editorial-card rounded-3xl p-6 sm:p-8 space-y-5">
        <h2 className="font-display text-2xl font-bold text-zinc-900">
          Weekly essential basket cost
        </h2>

        <div className="space-y-5">
          {rows.map((row, idx) => {
            const store = SUPERMARKET_MAP[row.supermarketId];
            const pctWidth = Math.round((row.todayTotal / maxTotal) * 100);
            return (
              <div key={row.supermarketId} className="space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <SupermarketLogo id={row.supermarketId} size="sm" />
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-zinc-900 truncate">
                        {store.name}
                      </div>
                      <div className="text-sm text-zinc-500">
                        {row.vsAveragePct <= 0
                          ? `${Math.abs(row.vsAveragePct)}% below market average`
                          : `${row.vsAveragePct}% above market average`}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-xl sm:text-2xl font-bold text-zinc-900 tabular-nums">
                      {formatLkr(row.todayTotal)}
                    </div>
                    <div
                      className={`text-sm font-medium ${
                        row.monthChangePct <= 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {row.monthChangePct > 0
                        ? `Up ${row.monthChangePct}% in 30 days`
                        : `Down ${Math.abs(row.monthChangePct)}% in 30 days`}
                    </div>
                  </div>
                </div>

                <div className="h-2.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pctWidth}%` }}
                    transition={{ duration: 0.7, delay: idx * 0.05 }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: store.brandColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 90 Day Basket Trend */}
      <div className="editorial-card rounded-3xl p-6 sm:p-8 space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-zinc-900">
            90 day market movement
          </h2>
          <p className="text-sm text-zinc-500 mt-1">
            Total weekly essential basket tracked across each supermarket chain
          </p>
        </div>

        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={history} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 4" stroke="#E4E4E7" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 13, fill: '#71717A' }}
                tickLine={false}
                axisLine={{ stroke: '#E4E4E7' }}
              />
              <YAxis
                domain={['auto', 'auto']}
                tick={{ fontSize: 13, fill: '#71717A' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `Rs.${(v / 1000).toFixed(1)}k`}
                width={68}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '16px',
                  border: '1px solid #E4E4E7',
                  boxShadow: '0 10px 30px -10px rgba(24,24,27,0.12)',
                  fontSize: '14px',
                }}
                formatter={(value: unknown) => [formatLkr(Number(value)), '']}
              />
              {SUPERMARKETS.map((store) => (
                <Line
                  key={store.id}
                  type="monotone"
                  dataKey={store.id}
                  name={store.shortName}
                  stroke={store.brandColor}
                  strokeWidth={2.4}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-2">
          {SUPERMARKETS.map((store) => (
            <span key={store.id} className="inline-flex items-center gap-2 text-sm text-zinc-700">
              <span
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: store.brandColor }}
              />
              {store.shortName}
            </span>
          ))}
        </div>
      </div>

      {/* Biggest Weekly Movers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="editorial-card rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-zinc-900 flex items-center gap-2">
            <TrendingDown className="w-5 h-5 text-emerald-700" />
            Biggest drops this week
          </h3>
          <div className="divide-y divide-zinc-100">
            {drops.map((m) => (
              <button
                key={m.item.id}
                onClick={() => onSelectItem(m.item.id)}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 px-2 -mx-2 rounded-xl transition-colors group cursor-pointer"
              >
                <div>
                  <div className="text-base font-semibold text-zinc-900 flex items-center gap-1.5 group-hover:text-emerald-800">
                    {m.item.name}
                    <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-emerald-700" />
                  </div>
                  <div className="text-sm text-zinc-500">
                    From {formatLkr(m.cheapestPrice)} at {SUPERMARKET_MAP[m.cheapestStore].shortName}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-sm font-semibold tabular-nums">
                  {m.weekChangePct}%
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="editorial-card rounded-3xl p-6 space-y-4">
          <h3 className="font-display text-xl font-bold text-zinc-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-rose-600" />
            Biggest rises this week
          </h3>
          <div className="divide-y divide-zinc-100">
            {rises.map((m) => (
              <button
                key={m.item.id}
                onClick={() => onSelectItem(m.item.id)}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 px-2 -mx-2 rounded-xl transition-colors group cursor-pointer"
              >
                <div>
                  <div className="text-base font-semibold text-zinc-900 flex items-center gap-1.5 group-hover:text-emerald-800">
                    {m.item.name}
                    <ArrowUpRight className="w-4 h-4 text-zinc-300 group-hover:text-emerald-700" />
                  </div>
                  <div className="text-sm text-zinc-500">
                    Lowest at {SUPERMARKET_MAP[m.cheapestStore].shortName} ({formatLkr(m.cheapestPrice)})
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-sm font-semibold tabular-nums">
                  +{m.weekChangePct}%
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
