import React, { useEffect, useState } from 'react';
import { useSimulationStore } from '../../store/simulationStore';

interface TerrainAtmosphereProps {
  subtle?: boolean;
}

/**
 * Living Topography — Visible Carbon & Chalk animated architectural background:
 * - Fine cartographic datum grid
 * - Animated SVG topographic contour isolines & dashed elevation survey lines
 * - Subtle pointer parallax (respects reduced motion)
 * - Fine architectural paper/graphite grain
 */
export const TerrainAtmosphere: React.FC<TerrainAtmosphereProps> = ({ subtle = false }) => {
  const { isReducedMotion } = useSimulationStore();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (isReducedMotion) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const handleMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 14;
      const ny = (e.clientY / window.innerHeight - 0.5) * 10;
      setOffset({ x: nx, y: ny });
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, [isReducedMotion]);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Fine Architectural Datum Grid */}
      <div
        className={`absolute inset-0 terrain-grid-bg ${
          subtle ? 'opacity-80' : 'opacity-100'
        }`}
      />

      {/* Living Topographic Contours with Slow Drift & Pointer Parallax */}
      <div
        className={`absolute inset-[-4%] w-[108%] h-[108%] ${
          isReducedMotion ? '' : 'animate-contour-drift'
        }`}
        style={{
          transform: isReducedMotion
            ? undefined
            : `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
          transition: 'transform 0.35s ease-out',
        }}
      >
        <svg
          className="w-full h-full"
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          {/* Upper Ridge Isolines */}
          <path
            d="M-80 180 C 180 95, 420 265, 710 175 C 980 90, 1220 235, 1520 145"
            stroke="var(--terrain-contour-stroke-strong)"
            strokeWidth="1.35"
          />
          <path
            d="M-80 235 C 210 145, 445 315, 735 225 C 1005 140, 1245 285, 1520 195"
            stroke="var(--terrain-contour-stroke)"
            strokeWidth="1.15"
            strokeDasharray="8 10"
            className={isReducedMotion ? '' : 'animate-contour-dash'}
          />
          <path
            d="M-80 295 C 240 205, 470 365, 760 280 C 1030 195, 1270 335, 1520 250"
            stroke="var(--terrain-contour-stroke)"
            strokeWidth="1"
          />

          {/* Mid-Elevation Cartographic Arc */}
          <path
            d="M-80 460 C 260 390, 560 530, 860 440 C 1130 360, 1320 490, 1520 420"
            stroke="var(--terrain-contour-stroke)"
            strokeWidth="1"
            strokeDasharray="4 12"
          />

          {/* Lower Valley Isolines */}
          <path
            d="M-80 650 C 240 565, 510 735, 830 635 C 1095 550, 1290 685, 1520 595"
            stroke="var(--terrain-contour-stroke-strong)"
            strokeWidth="1.35"
          />
          <path
            d="M-80 715 C 265 630, 540 790, 855 695 C 1120 610, 1315 740, 1520 655"
            stroke="var(--terrain-contour-stroke)"
            strokeWidth="1.1"
            strokeDasharray="10 8"
            className={isReducedMotion ? '' : 'animate-contour-dash'}
          />
          <path
            d="M-80 780 C 290 695, 570 845, 885 755 C 1145 670, 1340 795, 1520 715"
            stroke="var(--terrain-contour-stroke)"
            strokeWidth="1"
          />

          {/* Subtle Survey Datum Crosshairs */}
          <g stroke="var(--terrain-contour-stroke-strong)" strokeWidth="1" opacity="0.7">
            <path d="M220 200 v14 M213 207 h14" />
            <path d="M1140 620 v14 M1133 627 h14" />
            <path d="M740 430 v12 M734 436 h12" />
          </g>
        </svg>
      </div>

      {/* Subtle Paper / Graphite Grain Overlay */}
      <div
        className="absolute inset-0 opacity-[0.035] mix-blend-overlay"
        style={{
          backgroundImage:
            'radial-gradient(var(--color-text-primary) 0.6px, transparent 0.6px)',
          backgroundSize: '16px 16px',
        }}
      />
    </div>
  );
};
