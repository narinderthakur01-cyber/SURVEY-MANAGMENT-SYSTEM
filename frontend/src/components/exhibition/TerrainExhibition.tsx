import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { ExhibitionScene } from '../../three/ExhibitionScene';
import { ExhibitionNavbar } from './ExhibitionNavbar';
import { SplitText } from '../reactbits/SplitText';
import { BlurText } from '../reactbits/BlurText';
import { useSimulationStore } from '../../store/simulationStore';
import { soundManager } from '../../lib/soundManager';

gsap.registerPlugin(ScrollTrigger);

interface TerrainExhibitionProps {
  onComplete: () => void;
}

export const TerrainExhibition: React.FC<TerrainExhibitionProps> = ({ onComplete }) => {
  const { isReducedMotion } = useSimulationStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [chapter, setChapter] = useState(0);

  useEffect(() => {
    let lenis: Lenis | null = null;
    if (!isReducedMotion) {
      lenis = new Lenis({
        duration: 1.1,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis?.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: isReducedMotion ? false : 0.4,
        onUpdate: (self) => {
          const p = self.progress;
          setProgress(p);
          if (p < 0.25) setChapter(0);
          else if (p < 0.55) setChapter(1);
          else if (p < 0.82) setChapter(2);
          else setChapter(3);
        },
      });
    }, containerRef);

    return () => {
      ctx.revert();
      ScrollTrigger.getAll().forEach((t) => t.kill());
      lenis?.destroy();
    };
  }, [isReducedMotion]);

  const jumpToChapter = (chIdx: number) => {
    const el = containerRef.current;
    if (!el) return;
    const fractions = [0, 0.32, 0.62, 0.9];
    const targetY = el.offsetTop + (el.scrollHeight - window.innerHeight) * (fractions[chIdx] ?? 0);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  return (
    <div ref={containerRef} className="relative w-full h-[360vh] bg-[#0C0C0C] text-[#F4F2ED]">
      <ExhibitionNavbar
        activeChapter={chapter}
        scrollProgress={progress}
        onSelectChapter={jumpToChapter}
        onSkipExhibition={onComplete}
      />

      {/* Fixed Three.js Exhibition Canvas */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <ExhibitionScene progress={progress} reducedMotion={isReducedMotion} />
      </div>

      {/* Chapter Storytelling Overlays */}
      <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center px-6 sm:px-12">
        {/* Chapter 00: Opening */}
        <div
          className={`max-w-3xl text-center transition-all duration-500 ${
            chapter === 0 ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 absolute'
          }`}
        >
          <span className="font-terrain-mono text-[11px] uppercase tracking-[0.25em] text-[#777570] block mb-4">
            Chapter 00 &mdash; Ground Zero
          </span>
          <h1 className="text-5xl sm:text-7xl font-terrain-serif tracking-tight text-[#F4F2ED]">
            <SplitText text="TERRAIN" />
          </h1>
          <p className="mt-4 text-lg sm:text-2xl font-terrain-serif text-[#D6D3CB]">
            <BlurText text="Intelligence begins on the ground." delay={0.2} />
          </p>
          <div className="mt-10 flex flex-col items-center gap-3 pointer-events-auto">
            <span className="inline-flex items-center gap-2 text-xs font-terrain-mono uppercase tracking-widest text-[#777570]">
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
              Scroll to explore
            </span>
            <button
              type="button"
              onClick={() => {
                soundManager.play('click');
                onComplete();
              }}
              className="mt-2 sm:hidden px-4 py-2 rounded-lg text-xs font-terrain-mono border border-[#D6D3CB]/30 text-[#D6D3CB]"
            >
              Skip Exhibition
            </button>
          </div>
        </div>

        {/* Chapter 01: Geographical Formation */}
        <div
          className={`max-w-2xl text-left transition-all duration-500 ${
            chapter === 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <span className="font-terrain-mono text-[11px] uppercase tracking-[0.25em] text-[#777570] block mb-3">
            Chapter 01 &mdash; Geographical Formation
          </span>
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F4F2ED] leading-tight">
            Coordinates align into elevation.
          </h2>
          <p className="mt-3 text-sm sm:text-base font-terrain-mono text-[#D6D3CB] leading-relaxed">
            Raw field points connect into contour lines, forming a continuous three-dimensional surface.
          </p>
        </div>

        {/* Chapter 02: The Living Terrain */}
        <div
          className={`max-w-2xl text-left transition-all duration-500 ${
            chapter === 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <span className="font-terrain-mono text-[11px] uppercase tracking-[0.25em] text-[#777570] block mb-3">
            Chapter 02 &mdash; The Living Terrain
          </span>
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F4F2ED] leading-tight">
            Every place holds information.
          </h2>
          <p className="mt-3 text-sm sm:text-base font-terrain-mono text-[#D6D3CB] leading-relaxed">
            Every movement tells a story. Every survey creates understanding.
          </p>
        </div>

        {/* Chapter 03: Seamless Transition */}
        <div
          className={`max-w-2xl text-center transition-all duration-500 ${
            chapter === 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <span className="font-terrain-mono text-[11px] uppercase tracking-[0.25em] text-[#777570] block mb-3">
            Chapter 03 &mdash; Operational Readiness
          </span>
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F4F2ED] leading-tight">
            From the ground. To intelligence.
          </h2>
          <div className="mt-8 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                soundManager.play('confirm');
                onComplete();
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-terrain-mono font-semibold bg-[#F4F2ED] text-[#0C0C0C] hover:bg-[#D6D3CB] transition-colors"
            >
              <span>Explore TERRAIN Platform</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
