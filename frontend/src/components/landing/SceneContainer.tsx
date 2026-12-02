import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { VillageScene } from '../../three/VillageScene';
import { useSimulationStore } from '../../store/simulationStore';
import { Scene1Overlay } from './overlays/Scene1Overlay';
import { Scene2Overlay } from './overlays/Scene2Overlay';
import { Scene3Overlay } from './overlays/Scene3Overlay';
import { Scene4Overlay } from './overlays/Scene4Overlay';
import { Scene5Overlay } from './overlays/Scene5Overlay';

gsap.registerPlugin(ScrollTrigger);

export const SceneContainer: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { activeScene, setActiveScene, setScrollProgress, isReducedMotion } = useSimulationStore();

  useEffect(() => {
    // 1. Initialize Lenis Smooth Scroll (skipped if reduced motion is requested)
    let lenis: Lenis | null = null;
    if (!isReducedMotion) {
      lenis = new Lenis({
        duration: 1.2,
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

    // 2. Coordinated GSAP ScrollTrigger Master Timeline
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: containerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: isReducedMotion ? false : 0.5,
        onUpdate: (self) => {
          const p = self.progress;
          setScrollProgress(p);

          // Map scroll progress to the 5 scenes
          if (p < 0.2) {
            setActiveScene(1);
          } else if (p >= 0.2 && p < 0.42) {
            setActiveScene(2);
          } else if (p >= 0.42 && p < 0.65) {
            setActiveScene(3);
          } else if (p >= 0.65 && p < 0.85) {
            setActiveScene(4);
          } else {
            setActiveScene(5);
          }
        },
      });
    }, containerRef);

    // 3. Cleanup on unmount or mode switch
    return () => {
      ctx.revert();
      ScrollTrigger.getAll().forEach((t) => t.kill());
      lenis?.destroy();
    };
  }, [setActiveScene, setScrollProgress, isReducedMotion]);

  return (
    <div ref={containerRef} className="relative w-full bg-[var(--color-bg-base)]">
      {/* Fixed Fullscreen 3D Diorama Canvas */}
      <div className="fixed inset-0 w-full h-full z-0 overflow-hidden">
        <VillageScene />
      </div>

      {/* Fixed Overlay Viewport for the Active Scene HUD (stays legible over 3D diorama in both themes) */}
      <div className="fixed inset-0 w-full h-full z-10 pointer-events-none" data-theme="dark">
        {/* Scene 1: The World */}
        <div
          className={`absolute inset-0 transition-all duration-700 ${
            activeScene === 1
              ? 'opacity-100 pointer-events-auto visible'
              : 'opacity-0 pointer-events-none invisible'
          }`}
        >
          <Scene1Overlay />
        </div>

        {/* Scene 2: The Mission */}
        <div
          className={`absolute inset-0 transition-all duration-700 ${
            activeScene === 2
              ? 'opacity-100 pointer-events-auto visible'
              : 'opacity-0 pointer-events-none invisible'
          }`}
        >
          <Scene2Overlay />
        </div>

        {/* Scene 3: The Human Interaction */}
        <div
          className={`absolute inset-0 transition-all duration-700 ${
            activeScene === 3
              ? 'opacity-100 pointer-events-auto visible'
              : 'opacity-0 pointer-events-none invisible'
          }`}
        >
          <Scene3Overlay />
        </div>

        {/* Scene 4: The Operation */}
        <div
          className={`absolute inset-0 transition-all duration-700 ${
            activeScene === 4
              ? 'opacity-100 pointer-events-auto visible'
              : 'opacity-0 pointer-events-none invisible'
          }`}
        >
          <Scene4Overlay />
        </div>

        {/* Scene 5: The Intelligence */}
        <div
          className={`absolute inset-0 transition-all duration-700 ${
            activeScene === 5
              ? 'opacity-100 pointer-events-auto visible'
              : 'opacity-0 pointer-events-none invisible'
          }`}
        >
          <Scene5Overlay />
        </div>
      </div>

      {/* 5 Scroll Track Anchors (Each 100vh) driving the timeline */}
      <div className="relative z-20 pointer-events-none">
        <section id="terrain-scene-1" className="h-screen w-full" />
        <section id="terrain-scene-2" className="h-screen w-full" />
        <section id="terrain-scene-3" className="h-screen w-full" />
        <section id="terrain-scene-4" className="h-screen w-full" />
        <section id="terrain-scene-5" className="h-screen w-full" />
      </div>
    </div>
  );
};
