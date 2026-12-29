import React from 'react';
import { SUPERMARKET_MAP } from '../data/supermarkets';
import type { SupermarketId } from '../types/market';

interface SupermarketLogoProps {
  id: SupermarketId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-9 h-6 p-0.5 rounded-md',
  sm: 'w-14 h-10 p-1 rounded-lg',
  md: 'w-14 h-10 sm:w-20 sm:h-12 p-1 sm:p-1.5 rounded-xl',
  lg: 'w-20 h-13 sm:w-24 sm:h-14 p-1.5 sm:p-2 rounded-2xl',
};

/**
 * Renders the genuine downloaded official Sri Lankan supermarket logos
 * inside clean, balanced white brand frames.
 */
export const SupermarketLogo: React.FC<SupermarketLogoProps> = ({
  id,
  size = 'md',
  className = '',
}) => {
  const store = SUPERMARKET_MAP[id];
  const isFullBleed = id === 'keells' || id === 'sathosa';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 border border-zinc-200/90 overflow-hidden shadow-[0_1px_3px_rgba(24,24,27,0.04)] ${
        isFullBleed ? 'bg-white' : 'bg-white'
      } ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={store.logoPath}
        alt={store.name}
        loading="lazy"
        className={`w-full h-full object-contain ${
          id === 'keells' || id === 'sathosa' ? 'rounded-md' : ''
        }`}
      />
    </span>
  );
};
