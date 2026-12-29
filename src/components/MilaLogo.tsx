import React from 'react';

interface MilaLogoProps {
  className?: string;
}

/**
 * Bespoke editorial brand mark for Mila.
 * Combines a sculptural organic leaf-arch M inside a warm emerald crest
 * with a sunlit Ceylon amber price-tag accent and Fraunces serif wordmark.
 */
export const MilaLogo: React.FC<MilaLogoProps> = ({ className = '' }) => {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width="40"
        height="40"
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Mila logo"
        className="shrink-0 drop-shadow-[0_3px_10px_rgba(6,78,59,0.16)]"
      >
        <defs>
          <linearGradient id="milaBg" x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#065F46" />
            <stop offset="100%" stopColor="#022C22" />
          </linearGradient>
          <linearGradient id="milaGold" x1="28" y1="10" x2="36" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>

        {/* Sculptural organic rounded tile */}
        <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#milaBg)" />

        {/* Subtle inner hairline ring */}
        <rect
          x="3.5"
          y="3.5"
          width="37"
          height="37"
          rx="11.5"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Artistic flowing botanical M curve */}
        <path
          d="M11.5 30.5V16.8C11.5 14.2 14.8 13.1 16.4 15.1L22 22.3L27.6 15.1C29.2 13.1 32.5 14.2 32.5 16.8V30.5"
          stroke="#FAF8F5"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Rising delicate price pulse underline */}
        <path
          d="M16.5 31.2C19.8 29.2 24.2 29.2 27.5 31.2"
          stroke="#6EE7B7"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Warm Ceylon amber beacon dot */}
        <circle cx="32.5" cy="11.5" r="3.2" fill="url(#milaGold)" />
      </svg>

      <div className="flex flex-col shrink-0">
        <span className="font-display text-[26px] font-bold tracking-tight text-zinc-900 leading-none whitespace-nowrap">
          Mila
        </span>
        <span className="text-[12px] font-medium text-zinc-500 tracking-wide mt-0.5 leading-none whitespace-nowrap">
          Sri Lanka Prices
        </span>
      </div>
    </div>
  );
};
