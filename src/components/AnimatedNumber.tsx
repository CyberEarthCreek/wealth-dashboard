'use client';

import React, { useEffect, useRef } from 'react';
import { useMotionValue, useSpring } from 'framer-motion';

interface Props {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

export default function AnimatedNumber({ value, formatter, className = '' }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(value);
  const springValue = useSpring(motionValue, {
    stiffness: 180,
    damping: 26,
    mass: 0.8,
  });

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  useEffect(() => {
    const unsubscribe = springValue.on('change', (latest) => {
      if (ref.current) {
        ref.current.textContent = formatter(latest);
      }
    });
    return () => unsubscribe();
  }, [springValue, formatter]);

  return (
    <span ref={ref} className={className}>
      {formatter(value)}
    </span>
  );
}