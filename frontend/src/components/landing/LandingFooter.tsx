import React from 'react';
import { Compass, ShieldCheck, Terminal, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';

export const LandingFooter: React.FC = () => {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative bg-[#17241F] border-t border-[#34443A] py-12 px-6 sm:px-12 text-xs font-mono text-[#A9B3A7]">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand & Mission Statement */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#34443A] flex items-center justify-center text-[#C7E58A]">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[#F3F0E7] text-sm tracking-wider">TERRAIN</span>
              <span className="text-[10px] text-[#A8BF79] px-1.5 py-0.2 rounded bg-[#496B4C]/30 border border-[#496B4C]">
                v2.4.0
              </span>
            </div>
            <p className="text-[11px] text-[#A9B3A7] mt-0.5">
              Geospatial Survey Management & Live Field Telemetry
            </p>
          </div>
        </div>

        {/* Enterprise System Meta Tags */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#4EBA6F]">
            <ShieldCheck className="w-3.5 h-3.5" /> SOC2 & ISO 27001 Certified
          </span>
          <span className="flex items-center gap-1.5 text-[#C7E58A]">
            <Terminal className="w-3.5 h-3.5" /> Sub-Second Telemetry Pipeline
          </span>
          <Link to="/login" className="hover:text-[#F3F0E7] transition-colors underline underline-offset-4">
            Staff Portal Login
          </Link>
        </div>

        {/* Back to Top */}
        <button
          onClick={scrollToTop}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#34443A]/60 hover:bg-[#34443A] text-[#F3F0E7] transition-colors"
        >
          <span>Return to Top</span>
          <ArrowUp className="w-3.5 h-3.5 text-[#C7E58A]" />
        </button>
      </div>
    </footer>
  );
};
