import React from 'react';

interface TerrainAtmosphereProps {
  className?: string;
  intensity?: 'subtle' | 'standard';
}

export const TerrainAtmosphere: React.FC<TerrainAtmosphereProps> = ({
  className = '',
  intensity = 'standard',
}) => {
  const isSubtle = intensity === 'subtle';

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 pointer-events-none overflow-hidden select-none z-0 ${className}`}
    >
      {/* 1. Base Environment Ground */}
      <div className="absolute inset-0 bg-[#0C1311]" />

      {/* 2. Organic Thermal Color Fields (Liquid Motion Gradient Fields) */}
      {/* Field A: Warm Subterranean Amber / Sandstone (Top-Left Flank) */}
      <div
        className={`absolute -top-[25%] -left-[15%] w-[85vw] h-[85vw] max-w-[1200px] max-h-[1200px] rounded-full filter blur-[140px] pointer-events-none ${
          isSubtle ? 'opacity-15' : 'opacity-25'
        }`}
        style={{
          background: 'radial-gradient(circle, rgba(212, 149, 74, 0.4) 0%, rgba(12, 19, 17, 0) 70%)',
          animation: 'thermalDriftA 26s ease-in-out infinite alternate',
        }}
      />

      {/* Field B: Deep Botanical Lichen & Spruce (Center-Right Flank) */}
      <div
        className={`absolute top-[30%] -right-[15%] w-[75vw] h-[75vw] max-w-[1100px] max-h-[1100px] rounded-full filter blur-[150px] pointer-events-none ${
          isSubtle ? 'opacity-20' : 'opacity-30'
        }`}
        style={{
          background: 'radial-gradient(circle, rgba(78, 122, 89, 0.45) 0%, rgba(91, 164, 168, 0.2) 45%, rgba(12, 19, 17, 0) 75%)',
          animation: 'thermalDriftB 32s ease-in-out infinite alternate',
        }}
      />

      {/* Field C: Glacial River Mineral Teal (Bottom-Center Flank) */}
      <div
        className={`absolute -bottom-[20%] left-[20%] w-[70vw] h-[70vw] max-w-[1000px] max-h-[1000px] rounded-full filter blur-[130px] pointer-events-none ${
          isSubtle ? 'opacity-15' : 'opacity-25'
        }`}
        style={{
          background: 'radial-gradient(circle, rgba(91, 164, 168, 0.35) 0%, rgba(12, 19, 17, 0) 70%)',
          animation: 'thermalDriftA 22s ease-in-out infinite alternate-reverse',
        }}
      />

      {/* Field D: Subtle Luminous Focal Node (Interactive Atmosphere) */}
      <div
        className="absolute top-[15%] left-[45%] w-[45vw] h-[45vw] rounded-full filter blur-[120px] opacity-15 pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(188, 227, 120, 0.25) 0%, rgba(12, 19, 17, 0) 65%)',
        }}
      />

      {/* 3. Delicate Topographic Elevation Contour Overlay */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.035] pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <path
          d="M-100,180 Q250,90 550,200 T1150,160 T1600,220"
          fill="none"
          stroke="#BCE378"
          strokeWidth="1.2"
        />
        <path
          d="M-100,310 Q300,210 620,330 T1220,290 T1600,350"
          fill="none"
          stroke="#BCE378"
          strokeWidth="1.2"
        />
        <path
          d="M-100,440 Q350,330 700,450 T1300,410 T1600,470"
          fill="none"
          stroke="#BCE378"
          strokeWidth="1.2"
        />
        <path
          d="M-100,570 Q400,450 780,570 T1380,530 T1600,590"
          fill="none"
          stroke="#BCE378"
          strokeWidth="1.2"
        />
        <path
          d="M-100,700 Q450,570 860,690 T1460,650 T1600,710"
          fill="none"
          stroke="#BCE378"
          strokeWidth="1.2"
        />
      </svg>

      {/* 4. Fine Procedural Fractal Noise Texture */}
      <div
        className="absolute inset-0 opacity-[0.022] pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
        }}
      />
    </div>
  );
};
