import React from 'react';
import { ChevronDown, MapPin, Radio, Activity } from 'lucide-react';

export const Scene1Overlay: React.FC = () => {
  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none">
      {/* Top Meta Tag */}
      <div className="pt-20 sm:pt-24 max-w-xl">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/80 border border-[#34443A] text-xs font-mono text-[#A8BF79] mb-4 backdrop-blur-md">
          <Radio className="w-3.5 h-3.5 text-[#C7E58A] animate-pulse" />
          <span>AUTONOMOUS FIELD OPERATIONS // SECTOR DIORAMA</span>
        </div>
      </div>

      {/* Main Editorial Headline */}
      <div className="max-w-3xl my-auto">
        <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif text-[#F3F0E7] leading-[1.08] tracking-tight drop-shadow-lg">
          Every location has a story.{' '}
          <span className="italic text-[#A8BF79] block sm:inline">
            Every survey brings it to life.
          </span>
        </h1>
        <p className="mt-6 text-sm sm:text-base md:text-lg text-[#A9B3A7] max-w-xl leading-relaxed">
          Experience an integrated operational environment combining dynamic survey instruments,
          real-time geodetic positioning, and verified field workforce intelligence.
        </p>

        {/* Live System Metric Badges */}
        <div className="mt-8 flex flex-wrap gap-3 sm:gap-4 pointer-events-auto">
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#17241F]/90 border border-[#34443A] backdrop-blur-md text-xs font-mono text-[#F3F0E7]">
            <MapPin className="w-3.5 h-3.5 text-[#4EBA6F]" />
            <span>18 Topological Sectors</span>
          </div>
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#17241F]/90 border border-[#34443A] backdrop-blur-md text-xs font-mono text-[#F3F0E7]">
            <Activity className="w-3.5 h-3.5 text-[#C7E58A]" />
            <span>100% Geofenced Field Audits</span>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Indicator */}
      <div className="pb-8 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-mono text-[#A9B3A7]">
          <span className="w-2 h-2 rounded-full bg-[#C7E58A] animate-ping" />
          <span>SCENE 01 // THE WORLD</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-[#A9B3A7] animate-bounce">
          <span>Scroll to Deploy Field Mission</span>
          <ChevronDown className="w-4 h-4 text-[#C7E58A]" />
        </div>
      </div>
    </div>
  );
};
