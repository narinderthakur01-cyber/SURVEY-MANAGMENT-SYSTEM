import React, { useEffect } from 'react';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { SceneContainer } from '../../components/landing/SceneContainer';
import { LandingFooter } from '../../components/landing/LandingFooter';
import { TerrainAtmosphere } from '../../components/background/TerrainAtmosphere';

/**
 * Optional 3D World (/world) — lazy-loaded only when the visitor explicitly
 * selects "Explore the World". Never auto-loaded on /.
 */
export const LandingPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="relative min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] selection:bg-[var(--color-accent-primary)] selection:text-[var(--color-accent-primary-contrast)] overflow-x-hidden">
      <TerrainAtmosphere />
      <LandingNavbar />
      <main className="relative z-10">
        <SceneContainer />
      </main>
      <div className="relative z-10">
        <LandingFooter />
      </div>
    </div>
  );
};
