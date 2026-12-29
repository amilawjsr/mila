import React, { useEffect, useState } from 'react';
import { useSpring } from 'framer-motion';

interface AnimatedPriceProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  decimals?: number;
}

export const AnimatedPrice: React.FC<AnimatedPriceProps> = ({
  value,
  prefix = 'Rs. ',
  suffix = '',
  className = '',
  decimals = 0,
}) => {
  const spring = useSpring(value, { stiffness: 180, damping: 24, mass: 0.6 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsubscribe = spring.on('change', (latest) => {
      setDisplay(latest);
    });
    return () => unsubscribe();
  }, [spring]);

  const formatted = new Intl.NumberFormat('en-LK', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(decimals === 0 ? Math.round(display) : display);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};
