import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { Sparkles } from 'lucide-react';
import { SUPERMARKETS, SUPERMARKET_MAP } from '../data/supermarkets';
import { buildItemHistoryAndForecast, formatLkr } from '../utils/analytics';
import type { GroceryItem, SupermarketId, TimeRange } from '../types/market';

interface PriceHistoryChartProps {
  item: GroceryItem;
  packId: string;
  packLabel: string;
}

const RANGES: TimeRange[] = ['7D', '30D', '90D', '6M', '1Y'];
const DEFAULT_VISIBLE: SupermarketId[] = ['sathosa', 'keells', 'cargills', 'glomark'];

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey: string;
    name: string;
    value: number;
    color: string;
    payload: {
      label: string;
      date: string;
      isForecast: boolean;
      forecastLow?: number;
      forecastHigh?: number;
      forecastMid?: number;
    };
  }>;
}

const ChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  if (row.isForecast) {
    return (
      <div className="bg-white border border-zinc-200 shadow-xl rounded-2xl p-4 min-w-[210px]">
        <div className="flex items-center gap-2 mb-2 text-sm font-semibold text-indigo-700">
          <Sparkles className="w-4 h-4" />
          <span>Forecast ({row.label})</span>
        </div>
        <div className="space-y-1.5 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-500">Expected avg</span>
            <span className="font-semibold text-zinc-900 tabular-nums">
              {row.forecastMid ? formatLkr(row.forecastMid) : ''}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-zinc-500">Likely range</span>
            <span className="text-zinc-700 tabular-nums">
              {row.forecastLow && row.forecastHigh
                ? `${formatLkr(row.forecastLow)} to ${formatLkr(row.forecastHigh)}`
                : ''}
            </span>
          </div>
        </div>
      </div>
    );
  }

  const entries = payload
    .filter((p) => p.dataKey !== 'forecastBand' && p.dataKey !== 'forecastMid' && typeof p.value === 'number')
    .sort((a, b) => a.value - b.value);

  return (
    <div className="bg-white border border-zinc-200 shadow-xl rounded-2xl p-4 min-w-[215px]">
      <div className="text-sm font-semibold text-zinc-900 pb-2 mb-2 border-b border-zinc-100">
        {row.label}
      </div>
      <div className="space-y-1.5">
        {entries.map((entry, i) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-2 text-zinc-700">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              <span className={i === 0 ? 'font-semibold text-zinc-900' : ''}>
                {entry.name}
              </span>
            </span>
            <span
              className={`tabular-nums ${
                i === 0 ? 'font-bold text-emerald-700' : 'font-medium text-zinc-800'
              }`}
            >
              {formatLkr(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PriceHistoryChart: React.FC<PriceHistoryChartProps> = ({
  item,
  packId,
  packLabel,
}) => {
  const [range, setRange] = useState<TimeRange>('90D');
  const [showForecast, setShowForecast] = useState(true);
  const [visibleStores, setVisibleStores] = useState<SupermarketId[]>(DEFAULT_VISIBLE);

  const data = useMemo(() => {
    const raw = buildItemHistoryAndForecast(item, packId, range, showForecast);
    return raw.map((pt) => ({
      ...pt,
      forecastBand:
        pt.forecastLow !== undefined && pt.forecastHigh !== undefined
          ? [pt.forecastLow, pt.forecastHigh]
          : undefined,
    }));
  }, [item, packId, range, showForecast]);

  const toggleStore = (id: SupermarketId) => {
    setVisibleStores((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((s) => s !== id);
      }
      return [...prev, id];
    });
  };

  return (
    <div className="editorial-card rounded-3xl p-6 sm:p-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-zinc-900">
            Price history and 14 day forecast
          </h3>
          <p className="text-sm text-zinc-500 mt-1">
            Daily prices for {item.name} ({packLabel})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 bg-zinc-100 rounded-xl">
            {RANGES.map((r) => {
              const active = range === r;
              return (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`relative px-3 py-1.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                    active ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="chartRangePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-lg shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{r}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setShowForecast((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${
              showForecast
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Forecast</span>
          </button>
        </div>
      </div>

      {/* Store Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {SUPERMARKETS.map((store) => {
          const active = visibleStores.includes(store.id);
          return (
            <button
              key={store.id}
              onClick={() => toggleStore(store.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-zinc-900 border-zinc-300 shadow-2xs'
                  : 'bg-zinc-50 text-zinc-400 border-zinc-200/70 hover:text-zinc-700'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: store.brandColor,
                  opacity: active ? 1 : 0.3,
                }}
              />
              <span>{store.shortName}</span>
            </button>
          );
        })}
      </div>

      {/* Chart */}
      <div className="h-[310px] sm:h-[360px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 26, right: 14, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4F46E5" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#4F46E5" stopOpacity={0.03} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 4" stroke="#E4E4E7" vertical={false} />

            <XAxis
              dataKey="label"
              tick={{ fontSize: 13, fill: '#71717A' }}
              tickLine={false}
              axisLine={{ stroke: '#E4E4E7' }}
              minTickGap={30}
            />

            <YAxis
              domain={['auto', 'auto']}
              tick={{ fontSize: 13, fill: '#71717A' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `Rs.${v}`}
              width={70}
            />

            <Tooltip content={<ChartTooltip />} />

            {showForecast && (
              <ReferenceLine
                x="Today"
                stroke="#4F46E5"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: 'Today',
                  position: 'top',
                  offset: 10,
                  fill: '#4338CA',
                  fontSize: 12,
                  fontWeight: 600,
                }}
              />
            )}

            {showForecast && (
              <Area
                type="monotone"
                dataKey="forecastBand"
                stroke="none"
                fill="url(#forecastGrad)"
                isAnimationActive={true}
                animationDuration={700}
              />
            )}

            {visibleStores.map((storeId) => {
              const store = SUPERMARKET_MAP[storeId];
              return (
                <Line
                  key={storeId}
                  type="monotone"
                  dataKey={storeId}
                  name={store.shortName}
                  stroke={store.brandColor}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF' }}
                  connectNulls={false}
                  isAnimationActive={true}
                  animationDuration={650}
                />
              );
            })}

            {showForecast && (
              <Line
                type="monotone"
                dataKey="forecastMid"
                name="14 Day Forecast"
                stroke="#4F46E5"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 3.5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 1.5 }}
                activeDot={{ r: 5.5, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
