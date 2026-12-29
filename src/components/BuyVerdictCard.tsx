import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Clock, TrendingDown, TrendingUp } from 'lucide-react';
import { formatLkr } from '../utils/analytics';
import type { BuyDecision } from '../types/market';

interface BuyVerdictCardProps {
  decision: BuyDecision;
  packLabel: string;
}

const VERDICT_THEME = {
  STRONG_BUY: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accent: '#059669',
    icon: CheckCircle2,
  },
  GOOD_BUY: {
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    accent: '#0D9488',
    icon: CheckCircle2,
  },
  FAIR: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    accent: '#D97706',
    icon: Clock,
  },
  WAIT: {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    accent: '#E11D48',
    icon: AlertTriangle,
  },
};

export const BuyVerdictCard: React.FC<BuyVerdictCardProps> = ({ decision, packLabel }) => {
  const theme = VERDICT_THEME[decision.code];
  const Icon = theme.icon;

  const r = 78;
  const cx = 104;
  const cy = 96;
  const pct = Math.max(3, Math.min(97, decision.percentile90d));
  const angleRad = Math.PI - (pct / 100) * Math.PI;
  const dotX = cx + r * Math.cos(angleRad);
  const dotY = cy - r * Math.sin(angleRad);

  return (
    <div className="editorial-card rounded-3xl p-6 sm:p-7">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        {/* Left: Visual 90-Day Arc Gauge */}
        <div className="md:col-span-5 flex flex-col items-center">
          <svg viewBox="0 0 208 118" className="w-full max-w-[240px] overflow-visible">
            <defs>
              <linearGradient id="milaGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#F43F5E" />
              </linearGradient>
            </defs>

            <path
              d="M 26 96 A 78 78 0 0 1 182 96"
              fill="none"
              stroke="#E4E4E7"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <motion.path
              d="M 26 96 A 78 78 0 0 1 182 96"
              fill="none"
              stroke="url(#milaGaugeGrad)"
              strokeWidth="13"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            />

            <motion.g
              initial={false}
              animate={{ x: dotX, y: dotY }}
              transition={{ type: 'spring', stiffness: 200, damping: 22 }}
            >
              <circle r="11" fill={theme.accent} fillOpacity="0.18" />
              <circle r="6.5" fill="#FFFFFF" stroke={theme.accent} strokeWidth="3.5" />
            </motion.g>

            <text
              x="104"
              y="76"
              textAnchor="middle"
              className="fill-zinc-900 font-display text-[30px] font-bold"
            >
              {decision.percentile90d}%
            </text>
            <text
              x="104"
              y="96"
              textAnchor="middle"
              className="fill-zinc-500 text-[12px] font-medium"
            >
              90 day price position
            </text>

            <text x="26" y="114" textAnchor="middle" className="fill-emerald-700 text-[11px] font-semibold">
              Low
            </text>
            <text x="182" y="114" textAnchor="middle" className="fill-rose-600 text-[11px] font-semibold">
              High
            </text>
          </svg>
        </div>

        {/* Right: Clear Human Explanation */}
        <div className="md:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold border ${theme.badge}`}
            >
              <Icon className="w-4 h-4" />
              {decision.shortTag}
            </span>
            <span className="text-sm text-zinc-500">
              {decision.confidencePct}% forecast confidence
            </span>
          </div>

          <div>
            <h3 className="font-display text-2xl font-bold text-zinc-900">
              {decision.headline}
            </h3>
            <p className="text-base text-zinc-600 mt-1.5 leading-relaxed">
              {decision.subline}
            </p>
          </div>

          {/* Key 2 Numbers */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4">
              <div className="text-sm text-zinc-500">Expected in 14 days</div>
              <div className="flex items-center gap-1.5 mt-1">
                {decision.predicted14dPct <= 0 ? (
                  <TrendingDown className="w-5 h-5 text-emerald-700" />
                ) : (
                  <TrendingUp className="w-5 h-5 text-rose-600" />
                )}
                <span
                  className={`font-display text-xl font-bold tabular-nums ${
                    decision.predicted14dPct <= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {decision.predicted14dPct > 0
                    ? `+${decision.predicted14dPct}%`
                    : `${decision.predicted14dPct}%`}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAFAF8] border border-zinc-200/80 p-4">
              <div className="text-sm text-zinc-500">Projected ({packLabel})</div>
              <div className="font-display text-xl font-bold text-zinc-900 mt-1 tabular-nums">
                {formatLkr(decision.predicted14dPrice)}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-900 text-white px-5 py-3.5 text-sm sm:text-base leading-relaxed">
            {decision.bestAction}
          </div>

          <ul className="space-y-1.5 text-sm text-zinc-600 pt-1">
            {decision.drivers.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
