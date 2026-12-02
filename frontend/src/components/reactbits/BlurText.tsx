import React from 'react';
import { motion } from 'framer-motion';
import { useSimulationStore } from '../../store/simulationStore';

interface BlurTextProps {
  text: string;
  className?: string;
  delay?: number;
}

/**
 * Adapted from React Bits Blur Text (https://reactbits.dev/text-animations/blur-text)
 * Soft-focus architectural reveal with reduced-motion fallback.
 */
export const BlurText: React.FC<BlurTextProps> = ({
  text,
  className = '',
  delay = 0,
}) => {
  const { isReducedMotion } = useSimulationStore();

  if (isReducedMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <motion.span
      className={`inline-block ${className}`}
      initial={{ opacity: 0, filter: 'blur(8px)', y: 8 }}
      animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {text}
    </motion.span>
  );
};
