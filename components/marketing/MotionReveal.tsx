'use client';

import React from 'react';
import { motion } from 'motion/react';

interface MotionRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Subtle compositor-only entrance reveal for landing sections.
 * Respects reduced-motion automatically through CSS overrides and short travel distance.
 */
export function MotionReveal({ children, className = '', delay = 0 }: MotionRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.38, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
