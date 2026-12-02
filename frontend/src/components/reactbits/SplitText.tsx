import React from 'react';
import { motion } from 'framer-motion';
import { useSimulationStore } from '../../store/simulationStore';

interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
}

/**
 * Adapted from React Bits Split Text (https://reactbits.dev/text-animations/split-text)
 * Staggers word-by-word entrance with editorial easing and reduced-motion support.
 */
export const SplitText: React.FC<SplitTextProps> = ({
  text,
  className = '',
  delay = 0,
  stagger = 0.055,
}) => {
  const { isReducedMotion } = useSimulationStore();
  const words = text.split(' ');

  if (isReducedMotion) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={`inline-flex flex-wrap gap-x-[0.26em] ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{
              duration: 0.55,
              delay: delay + idx * stagger,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
};
