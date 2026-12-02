import React from 'react';

interface TerrainAtmosphereProps {
  subtle?: boolean;
}

/**
 * Restrained Architectural Cartography background:
 * Fine survey datum grid + subtle SVG topographic contour isolines.
 * Zero neon gradients or distracting motion.
 */
export const TerrainAtmosphere: React.FC<TerrainAtmosphereProps> = ({ subtle = false }) => {
  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle architectural coordinate grid */}
      <div
        className={`absolute inset-0 terrain-grid-bg ${
          subtle ? 'opacity-60' : 'opacity-85'
        }`}
      />

      {/* Restrained Topographic Contour Lines */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <path
          d="M-60 220 C 210 140, 420 310, 720 210 C 980 120, 1210 260, 1500 180"
          stroke="var(--terrain-contour-stroke)"
          strokeWidth="1.2"
        />
        <path
          d="M-60 280 C 240 190, 440 360, 740 260 C 1010 170, 1240 310, 1500 230"
          stroke="var(--terrain-contour-stroke)"
          strokeWidth="1"
          strokeDasharray="6 8"
        />
        <path
          d="M-60 660 C 260 580, 520 740, 840 640 C 1100 560, 1280 690, 1500 610"
          stroke="var(--terrain-contour-stroke)"
          strokeWidth="1.2"
        />
        <path
          d="M-60 720 C 280 640, 550 790, 860 700 C 1120 620, 1300 740, 1500 660"
          stroke="var(--terrain-contour-stroke)"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
};
