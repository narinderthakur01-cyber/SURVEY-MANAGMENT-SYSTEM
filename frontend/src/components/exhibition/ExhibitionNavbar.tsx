import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { Compass, Volume2, VolumeX, ArrowRight } from 'lucide-react';
import { soundManager } from '../../lib/soundManager';

interface ExhibitionNavbarProps {
  scrollProgress: number;
  onJumpToStart: () => void;
  onJumpToAbout: () => void;
}

/**
 * Adapted from 21st.dev/@hyperiux/components/immersive-full-screen-nav
 * Features clip-path curtain reveal, animated hamburger-to-close button,
 * staggered navigation links, Escape handling, and focus return.
 */
export const ExhibitionNavbar: React.FC<ExhibitionNavbarProps> = ({
  scrollProgress,
  onJumpToStart,
  onJumpToAbout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());
  const curtainRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    return soundManager.subscribe(() => setSoundEnabled(soundManager.isEnabled()));
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  useEffect(() => {
    if (!curtainRef.current || !menuOpen) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        curtainRef.current,
        { clipPath: 'inset(0 0 100% 0)', opacity: 0 },
        { clipPath: 'inset(0 0 0% 0)', opacity: 1, duration: 0.48, ease: 'power3.out' }
      );
      if (itemsRef.current) {
        gsap.fromTo(
          itemsRef.current.children,
          { y: 28, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.42, stagger: 0.065, delay: 0.14, ease: 'power2.out' }
        );
      }
    });
    return () => ctx.revert();
  }, [menuOpen]);

  const closeAndReturnFocus = () => {
    setMenuOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 px-4 sm:px-8 pt-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#111110]/85 backdrop-blur-md border border-[#3B3A36]">
          <Link
            to="/"
            onClick={() => {
              soundManager.play('click');
              onJumpToStart();
            }}
            className="flex items-center gap-2.5"
          >
            <div className="w-8 h-8 rounded-lg bg-[#1C1C1A] border border-[#3B3A36] flex items-center justify-center text-[#F5F3EF]">
              <Compass className="w-4 h-4" />
            </div>
            <span className="font-terrain-mono text-sm font-bold tracking-widest text-[#F5F3EF]">
              TERRAIN
            </span>
          </Link>

          {/* Desktop Quick Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[#B5B2AB]">
            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                onJumpToStart();
              }}
              className="hover:text-[#F5F3EF] transition-colors"
            >
              Home
            </button>
            <Link
              to="/world"
              onClick={() => soundManager.play('click')}
              className="hover:text-[#F5F3EF] transition-colors"
            >
              Explore the World
            </Link>
            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                onJumpToAbout();
              }}
              className="hover:text-[#F5F3EF] transition-colors"
            >
              About TERRAIN
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => soundManager.toggle()}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className="p-2 rounded-lg bg-[#1C1C1A] border border-[#3B3A36] text-[#B5B2AB] hover:text-[#F5F3EF] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <Link
              to="/login"
              onClick={() => soundManager.play('click')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#E8E5DE] text-[#111110] hover:bg-white transition-colors"
            >
              <span>Enter Workspace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <button
              ref={triggerRef}
              type="button"
              onClick={() => {
                soundManager.play('click');
                setMenuOpen((p) => !p);
              }}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              className="w-9 h-9 rounded-lg bg-[#1C1C1A] border border-[#3B3A36] flex flex-col items-center justify-center gap-1.5"
            >
              <span
                className={`w-4 h-[1.5px] bg-[#F5F3EF] transition-transform duration-200 ${
                  menuOpen ? 'rotate-45 translate-y-[3.5px]' : ''
                }`}
              />
              <span
                className={`w-4 h-[1.5px] bg-[#F5F3EF] transition-transform duration-200 ${
                  menuOpen ? '-rotate-45 -translate-y-[3.5px]' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* Scroll Progress */}
        <div className="max-w-7xl mx-auto mt-1.5 h-[2px] bg-[#272724] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#E8E5DE] transition-all duration-150"
            style={{ width: `${Math.round(scrollProgress * 100)}%` }}
          />
        </div>
      </header>

      {/* Immersive Full-Screen Navigation Overlay */}
      {menuOpen && (
        <div
          ref={curtainRef}
          role="dialog"
          aria-modal="true"
          aria-label="Exhibition navigation"
          className="fixed inset-0 z-40 bg-[#111110]/96 backdrop-blur-xl flex flex-col justify-center px-6 sm:px-16 overflow-y-auto"
        >
          <div ref={itemsRef} className="max-w-3xl mx-auto w-full space-y-3 py-16">
            <span className="text-xs font-terrain-mono uppercase tracking-[0.2em] text-[#8C8982] block mb-4">
              Navigation
            </span>

            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                closeAndReturnFocus();
                onJumpToStart();
              }}
              className="group w-full flex items-center justify-between py-4 px-5 rounded-xl border border-[#3B3A36] bg-[#1C1C1A]/80 hover:border-[#E8E5DE]/60 text-left transition-colors"
            >
              <span className="text-xl sm:text-3xl font-terrain-serif text-[#F5F3EF] group-hover:translate-x-2 transition-transform">
                Home
              </span>
              <span className="text-xs font-terrain-mono text-[#B5B2AB]">01</span>
            </button>

            <Link
              to="/world"
              onClick={() => {
                soundManager.play('click');
                setMenuOpen(false);
              }}
              className="group w-full flex items-center justify-between py-4 px-5 rounded-xl border border-[#3B3A36] bg-[#1C1C1A]/80 hover:border-[#E8E5DE]/60 text-left transition-colors"
            >
              <span className="text-xl sm:text-3xl font-terrain-serif text-[#F5F3EF] group-hover:translate-x-2 transition-transform">
                Explore the World
              </span>
              <span className="text-xs font-terrain-mono text-[#B5B2AB]">02</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                closeAndReturnFocus();
                onJumpToAbout();
              }}
              className="group w-full flex items-center justify-between py-4 px-5 rounded-xl border border-[#3B3A36] bg-[#1C1C1A]/80 hover:border-[#E8E5DE]/60 text-left transition-colors"
            >
              <span className="text-xl sm:text-3xl font-terrain-serif text-[#F5F3EF] group-hover:translate-x-2 transition-transform">
                About TERRAIN
              </span>
              <span className="text-xs font-terrain-mono text-[#B5B2AB]">03</span>
            </button>

            <Link
              to="/login"
              onClick={() => {
                soundManager.play('click');
                setMenuOpen(false);
              }}
              className="group w-full flex items-center justify-between py-4 px-5 rounded-xl border border-[#E8E5DE]/40 bg-[#E8E5DE] text-[#111110] hover:bg-white text-left transition-colors"
            >
              <span className="text-xl sm:text-3xl font-terrain-serif font-semibold group-hover:translate-x-2 transition-transform">
                Enter Workspace
              </span>
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      )}
    </>
  );
};
