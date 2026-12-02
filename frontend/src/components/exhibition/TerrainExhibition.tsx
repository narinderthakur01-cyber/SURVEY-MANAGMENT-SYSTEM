import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Globe } from 'lucide-react';
import { ExhibitionScene } from '../../three/ExhibitionScene';
import { ExhibitionNavbar } from './ExhibitionNavbar';
import { SplitText } from '../reactbits/SplitText';
import { BlurText } from '../reactbits/BlurText';
import { useSimulationStore } from '../../store/simulationStore';
import { soundManager } from '../../lib/soundManager';

gsap.registerPlugin(ScrollTrigger);

/**
 * Experience 01 — Standalone Of/Horse-inspired public entrance.
 * Does NOT auto-transition into the 3D World (/world).
 */
export const TerrainExhibition: React.FC = () => {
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

  const scrollToFraction = (fraction: number) => {
    const el = containerRef.current;
    if (!el) return;
    const targetY = el.offsetTop + (el.scrollHeight - window.innerHeight) * fraction;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  return (
    <div ref={containerRef} className="relative w-full h-[360vh] bg-[#111110] text-[#F5F3EF]">
      <ExhibitionNavbar
        scrollProgress={progress}
        onJumpToStart={() => scrollToFraction(0)}
        onJumpToAbout={() => scrollToFraction(0.88)}
      />

      {/* Fixed Landscape Formation Canvas */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <ExhibitionScene progress={progress} reducedMotion={isReducedMotion} />
      </div>

      {/* Natural Editorial Storytelling */}
      <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center px-6 sm:px-12">
        {/* Opening */}
        <div
          className={`max-w-3xl text-center transition-all duration-500 ${
            chapter === 0 ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 absolute'
          }`}
        >
          <h1 className="text-5xl sm:text-7xl font-terrain-serif tracking-tight text-[#F5F3EF]">
            <SplitText text="TERRAIN" />
          </h1>
          <p className="mt-4 text-lg sm:text-2xl font-terrain-serif text-[#B5B2AB]">
            <BlurText text="Understanding begins on the ground." delay={0.2} />
          </p>
          <div className="mt-10 flex flex-col items-center gap-3 pointer-events-auto">
            <span className="inline-flex items-center gap-2 text-xs font-terrain-mono uppercase tracking-widest text-[#B5B2AB]">
              <ArrowDown className="w-3.5 h-3.5 animate-bounce" />
              Scroll to explore
            </span>
          </div>
        </div>

        {/* Formation */}
        <div
          className={`max-w-2xl text-left transition-all duration-500 ${
            chapter === 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F5F3EF] leading-tight">
            Every place has a story.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#B5B2AB] leading-relaxed">
            Observations gather across elevation, roads, and communities to reveal what matters on the ground.
          </p>
        </div>

        {/* Clarity */}
        <div
          className={`max-w-2xl text-left transition-all duration-500 ${
            chapter === 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F5F3EF] leading-tight">
            Every observation brings clarity.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#B5B2AB] leading-relaxed">
            Field teams, surveys, and location awareness work together as one connected record.
          </p>
        </div>

        {/* Closing / About TERRAIN */}
        <div
          className={`max-w-2xl text-center transition-all duration-500 ${
            chapter === 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 absolute'
          }`}
        >
          <h2 className="text-3xl sm:text-5xl font-terrain-serif text-[#F5F3EF] leading-tight">
            See the bigger picture.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#B5B2AB] leading-relaxed">
            Coordinate field surveys, verify progress on location, and act with clear insights.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 pointer-events-auto">
            <Link
              to="/world"
              onClick={() => soundManager.play('click')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold border border-[#3B3A36] bg-[#1C1C1A] text-[#F5F3EF] hover:border-[#E8E5DE] transition-colors"
            >
              <Globe className="w-4 h-4" />
              <span>Explore the World</span>
            </Link>
            <Link
              to="/login"
              onClick={() => soundManager.play('confirm')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#E8E5DE] text-[#111110] hover:bg-white transition-colors"
            >
              <span>Enter Workspace</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
