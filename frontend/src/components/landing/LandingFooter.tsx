import React from 'react';
import { Compass, ShieldCheck, Navigation, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { soundManager } from '../../lib/soundManager';

export const LandingFooter: React.FC = () => {
  const scrollToTop = () => {
    soundManager.play('click');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative bg-[var(--color-bg-base)] border-t border-[var(--color-border-subtle)] py-10 px-6 sm:px-12 text-xs font-terrain-mono text-[var(--color-text-secondary)]">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)]">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-[var(--color-text-primary)] text-sm tracking-wider">
                TERRAIN
              </span>
              <span className="text-[10px] text-[var(--color-accent-primary)] px-1.5 py-0.5 rounded bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)]">
                v2.5.0
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)] mt-0.5">
              Geospatial Survey Management &amp; Live Field Telemetry
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5 text-[var(--status-success)]">
            <ShieldCheck className="w-3.5 h-3.5" /> Role-Scoped Access Control
          </span>
          <span className="flex items-center gap-1.5 text-[var(--color-accent-primary)]">
            <Navigation className="w-3.5 h-3.5" /> Consented Live GPS Telemetry
          </span>
          <Link
            to="/login"
            onClick={() => soundManager.play('click')}
            className="hover:text-[var(--color-text-primary)] transition-colors underline underline-offset-4"
          >
            Staff Portal Login
          </Link>
        </div>

        <button
          type="button"
          onClick={scrollToTop}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg terrain-btn-secondary"
        >
          <span>Return to Top</span>
          <ArrowUp className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
        </button>
      </div>
    </footer>
  );
};
