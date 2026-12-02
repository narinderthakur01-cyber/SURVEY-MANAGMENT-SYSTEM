import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { Compass, Volume2, VolumeX, ArrowRight, SkipForward } from 'lucide-react';
import { soundManager } from '../../lib/soundManager';

interface ExhibitionNavbarProps {
  activeChapter: number;
  scrollProgress: number;
  onSelectChapter: (chapterIdx: number) => void;
  onSkipExhibition: () => void;
}

const CHAPTERS = [
  { id: 0, num: '00', label: 'Opening — Ground Zero' },
  { id: 1, num: '01', label: 'Geographical Formation' },
  { id: 2, num: '02', label: 'The Living Terrain' },
  { id: 3, num: '03', label: 'To Intelligence' },
];

export const ExhibitionNavbar: React.FC<ExhibitionNavbarProps> = ({
  activeChapter,
  scrollProgress,
  onSelectChapter,
  onSkipExhibition,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const curtainRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return soundManager.subscribe(() => setSoundEnabled(soundManager.isEnabled()));
  }, []);

  useEffect(() => {
    if (!curtainRef.current) return;
    if (menuOpen) {
      gsap.fromTo(
        curtainRef.current,
        { clipPath: 'inset(0 0 100% 0)', opacity: 0 },
        { clipPath: 'inset(0 0 0% 0)', opacity: 1, duration: 0.45, ease: 'power3.out' }
      );
      if (itemsRef.current) {
        gsap.fromTo(
          itemsRef.current.children,
          { y: 24, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.4, stagger: 0.06, delay: 0.12, ease: 'power2.out' }
        );
      }
    }
  }, [menuOpen]);

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-8 pt-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#0C0C0C]/85 backdrop-blur-md border border-[#D6D3CB]/15">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#242424] border border-[#D6D3CB]/25 flex items-center justify-center text-[#F4F2ED]">
              <Compass className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-terrain-mono text-sm font-bold tracking-widest text-[#F4F2ED]">
                TERRAIN
              </span>
              <span className="hidden sm:inline text-[10px] font-terrain-mono uppercase text-[#777570]">
                Exhibition / Ch. 0{activeChapter}
              </span>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => soundManager.toggle()}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="p-2 rounded-lg bg-[#161616] border border-[#D6D3CB]/20 text-[#D6D3CB] hover:text-[#F4F2ED] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                onSkipExhibition();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-terrain-mono bg-[#161616] border border-[#D6D3CB]/20 text-[#D6D3CB] hover:text-[#F4F2ED] hover:border-[#F4F2ED]/50 transition-colors"
            >
              <span>Skip Exhibition</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <Link
              to="/login"
              onClick={() => soundManager.play('click')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-terrain-mono font-semibold bg-[#F4F2ED] text-[#0C0C0C] hover:bg-[#D6D3CB] transition-colors"
            >
              <span>Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            {/* Animated Hamburger-to-Close */}
            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                setMenuOpen((p) => !p);
              }}
              aria-label="Toggle Exhibition Chapters"
              className="w-9 h-9 rounded-lg bg-[#161616] border border-[#D6D3CB]/20 flex flex-col items-center justify-center gap-1.5"
            >
              <span
                className={`w-4 h-[1.5px] bg-[#F4F2ED] transition-transform duration-200 ${
                  menuOpen ? 'rotate-45 translate-y-[3.5px]' : ''
                }`}
              />
              <span
                className={`w-4 h-[1.5px] bg-[#F4F2ED] transition-transform duration-200 ${
                  menuOpen ? '-rotate-45 -translate-y-[3.5px]' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Scroll Progress Indicator */}
        <div className="max-w-7xl mx-auto mt-1.5 h-[2px] bg-[#242424] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#F4F2ED] transition-all duration-150"
            style={{ width: `${Math.round(scrollProgress * 100)}%` }}
          />
        </div>
      </header>

      {/* Full-Screen GSAP Curtain Navigation */}
      {menuOpen && (
        <div
          ref={curtainRef}
          className="fixed inset-0 z-40 bg-[#0C0C0C]/97 backdrop-blur-xl flex flex-col justify-center px-6 sm:px-16"
        >
          <div ref={itemsRef} className="max-w-3xl mx-auto w-full space-y-4">
            <span className="text-xs font-terrain-mono uppercase tracking-[0.2em] text-[#777570] block">
              Exhibition Chapters
            </span>
            {CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  soundManager.play('click');
                  setMenuOpen(false);
                  onSelectChapter(ch.id);
                }}
                className={`w-full flex items-center justify-between py-4 px-5 rounded-xl border text-left transition-colors ${
                  activeChapter === ch.id
                    ? 'border-[#F4F2ED]/50 bg-[#1C1C1C] text-[#F4F2ED]'
                    : 'border-[#D6D3CB]/15 bg-[#121212] text-[#D6D3CB] hover:border-[#D6D3CB]/40'
                }`}
              >
                <span className="text-lg sm:text-2xl font-terrain-serif">{ch.label}</span>
                <span className="font-terrain-mono text-xs text-[#777570]">{ch.num}</span>
              </button>
            ))}

            <div className="pt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSkipExhibition();
                }}
                className="px-5 py-2.5 rounded-lg text-xs font-terrain-mono bg-[#F4F2ED] text-[#0C0C0C] font-semibold"
              >
                Continue to Product Overview
              </button>
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-lg text-xs font-terrain-mono border border-[#D6D3CB]/30 text-[#F4F2ED]"
              >
                Direct Platform Login
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
