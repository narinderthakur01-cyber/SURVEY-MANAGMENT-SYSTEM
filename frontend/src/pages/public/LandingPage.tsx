import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { SceneContainer } from '../../components/landing/SceneContainer';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { TerrainAtmosphere } from '../../components/background/TerrainAtmosphere';

const TerrainExhibition = lazy(() =>
  import('../../components/exhibition/TerrainExhibition').then((m) => ({
    default: m.TerrainExhibition,
  }))
);

export const LandingPage: React.FC = () => {
  const [showExhibition, setShowExhibition] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('skip') === '1') return false;
    return window.sessionStorage.getItem('terrain_exhibition_seen') !== 'true';
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [showExhibition]);

  const handleExhibitionComplete = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('terrain_exhibition_seen', 'true');
    }
    setShowExhibition(false);
    window.scrollTo({ top: 0 });
  };

  const handleReplayExhibition = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('terrain_exhibition_seen');
    }
    setShowExhibition(true);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="relative min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] selection:bg-[var(--color-accent-primary)] selection:text-[var(--color-accent-primary-contrast)] overflow-x-hidden">
      <AnimatePresence mode="wait">
        {showExhibition ? (
          <motion.div
            key="experience-01-exhibition"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            <Suspense
              fallback={
                <div className="min-h-screen bg-[#0C0C0C] text-[#F4F2ED] flex items-center justify-center font-terrain-mono text-xs uppercase tracking-widest">
                  Initializing TERRAIN Exhibition...
                </div>
              }
            >
              <TerrainExhibition onComplete={handleExhibitionComplete} />
            </Suspense>
          </motion.div>
        ) : (
          <motion.div
            key="experience-02-product"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.65, ease: 'easeOut' }}
          >
            <TerrainAtmosphere />
            <LandingNavbar onOpenExhibition={handleReplayExhibition} />
            <main className="relative z-10">
              <SceneContainer />
            </main>
            <div className="relative z-10">
              <LandingFooter />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
