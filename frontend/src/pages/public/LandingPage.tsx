import React, { useEffect } from 'react';
import { LandingNavbar } from '../../components/landing/LandingNavbar';
import { SceneContainer } from '../../components/landing/SceneContainer';
import { LandingFooter } from '../../components/landing/LandingFooter';

export const LandingPage: React.FC = () => {
  useEffect(() => {
    // Scroll to top on initial page load
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="relative min-h-screen bg-[#17241F] text-[#F3F0E7] selection:bg-[#C7E58A] selection:text-[#17241F]">
      {/* Top Navbar */}
      <LandingNavbar />

      {/* Main 3D Continuous Diorama & GSAP Scroll Experience */}
      <main className="relative">
        <SceneContainer />
      </main>

      {/* Terminal Footer */}
      <LandingFooter />
    </div>
  );
};
