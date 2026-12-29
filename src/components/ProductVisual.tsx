import React, { useEffect, useRef, useState } from 'react';
import {
  Milk,
  Carrot,
  Wheat,
  Droplets,
  Egg,
  Cookie,
  CupSoda,
  Sparkles,
  ShoppingBasket,
} from 'lucide-react';
import {
  inferProductVisualKind,
  resolveProductImageUrl,
  type ProductVisualKind,
} from '../utils/productImage';

interface ProductVisualProps {
  images: string[];
  alt: string;
  variant?: 'thumb' | 'detail';
  className?: string;
  iconSize?: number;
  eager?: boolean;
}

const FALLBACK_STYLES: Record<
  ProductVisualKind,
  {
    bg: string;
    fg: string;
    Icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  }
> = {
  dairy: { bg: 'bg-sky-50', fg: 'text-sky-600', Icon: Milk },
  produce: { bg: 'bg-emerald-50', fg: 'text-emerald-600', Icon: Carrot },
  grain: { bg: 'bg-amber-50', fg: 'text-amber-700', Icon: Wheat },
  oil: { bg: 'bg-yellow-50', fg: 'text-yellow-700', Icon: Droplets },
  protein: { bg: 'bg-rose-50', fg: 'text-rose-600', Icon: Egg },
  bakery: { bg: 'bg-orange-50', fg: 'text-orange-600', Icon: Cookie },
  drink: { bg: 'bg-cyan-50', fg: 'text-cyan-700', Icon: CupSoda },
  household: { bg: 'bg-violet-50', fg: 'text-violet-600', Icon: Sparkles },
  grocery: { bg: 'bg-zinc-100', fg: 'text-zinc-500', Icon: ShoppingBasket },
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  images,
  alt,
  variant = 'thumb',
  className = 'w-full h-full',
  iconSize = 36,
  eager = false,
}) => {
  const [attemptIdx, setAttemptIdx] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const prevSigRef = useRef<string>('');

  // Build expanded URL candidates (including Glomark original URL fallback if 140-140 is missing)
  const candidateUrls: string[] = [];
  for (const ref of images) {
    const primary = resolveProductImageUrl(ref, variant);
    if (primary && !candidateUrls.includes(primary)) {
      candidateUrls.push(primary);
    }
    if (ref.startsWith('g:')) {
      const file = ref.slice(2);
      const orig = `https://objectstorage.ap-mumbai-1.oraclecloud.com/n/softlogicbicloud/b/cdn/o/products/${file}`;
      if (!candidateUrls.includes(orig)) candidateUrls.push(orig);
    }
  }

  // Only reset attempt index when image list actually changes (never clobber cached onLoad on mount)
  const imgSignature = images.join('|');
  useEffect(() => {
    if (prevSigRef.current && prevSigRef.current !== imgSignature) {
      setAttemptIdx(0);
      setLoaded(false);
    }
    prevSigRef.current = imgSignature;
  }, [imgSignature]);

  const resolvedUrl = candidateUrls[attemptIdx] || null;

  // Detect images already loaded synchronously from browser cache
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [resolvedUrl]);

  if (resolvedUrl) {
    return (
      <div
        className={`relative flex items-center justify-center bg-white overflow-hidden ${className}`}
      >
        {!loaded && (
          <div className="absolute inset-2 rounded-xl bg-zinc-100/80 animate-pulse" />
        )}
        <img
          ref={imgRef}
          src={resolvedUrl}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            if (attemptIdx + 1 < candidateUrls.length) {
              setAttemptIdx((n) => n + 1);
            } else {
              setAttemptIdx(candidateUrls.length);
            }
          }}
          className="relative z-10 w-full h-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  const kind = inferProductVisualKind(alt);
  const { bg, fg, Icon } = FALLBACK_STYLES[kind];

  return (
    <div
      className={`relative flex flex-col items-center justify-center ${bg} ${className}`}
      aria-label={alt}
    >
      <Icon
        className={fg}
        style={{ width: iconSize, height: iconSize } as React.CSSProperties}
      />
    </div>
  );
};
