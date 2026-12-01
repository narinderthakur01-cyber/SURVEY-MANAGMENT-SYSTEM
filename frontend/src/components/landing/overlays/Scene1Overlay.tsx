import React from 'react';
import { ChevronDown, MapPin, Radio, ShieldCheck, ArrowRight, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../../store/authStore';

export const Scene1Overlay: React.FC = () => {
  const { user, isAuthenticated } = useAuthStore();

  const scrollToMission = () => {
    const el = document.getElementById('terrain-scene-2');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none relative">
      {/* Subtle Dark Vignette for Left-Hand Headline Readability */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#17241F]/90 via-[#17241F]/50 to-transparent pointer-events-none -z-10" />

      {/* Top Meta Tag */}
      <div className="pt-20 sm:pt-24 max-w-xl">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/90 border border-[#34443A] text-xs font-mono text-[#A8BF79] backdrop-blur-md shadow-sm">
          <Radio className="w-3.5 h-3.5 text-[#C7E58A] animate-pulse" />
          <span>GEOSPATIAL OPERATIONS PLATFORM // ACTIVE SECTOR DIORAMA</span>
        </div>
      </div>

      {/* Main Editorial Headline with Staggered Entrance Reveal */}
      <div className="max-w-2xl my-auto text-left">
        <div className="space-y-1">
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-serif text-[#F3F0E7] leading-[1.08] tracking-tight drop-shadow-md">
            <span className="block overflow-hidden">
              <span className="inline-block transform animate-fadeInUp">
                Every location has a story.
              </span>
            </span>
            <span className="block overflow-hidden mt-1">
              <span className="inline-block italic text-[#A8BF79] transform animate-fadeInUp" style={{ animationDelay: '0.15s' }}>
                Every survey brings it to life.
              </span>
            </span>
          </h1>
        </div>

        <p className="mt-6 text-sm sm:text-base md:text-lg text-[#A9B3A7] max-w-xl leading-relaxed">
          Unified field workforce telemetry, dynamic geodetic survey authoring, and tamper-evident
          audit trails—visualized across an interactive 3D miniature operations landscape.
        </p>

        {/* Action Buttons & Visible CTA */}
        <div className="mt-8 flex flex-wrap items-center gap-3 sm:gap-4 pointer-events-auto">
          {isAuthenticated && user ? (
            <Link
              to={user.role?.name === 'ADMIN' ? '/admin' : user.role?.name === 'SUPERVISOR' ? '/supervisor' : '/worker'}
              className="px-6 py-3 rounded-xl bg-[#C7E58A] text-[#17241F] font-mono text-xs font-bold hover:bg-[#C7E58A]/90 shadow-xl transition-all flex items-center gap-2 group"
            >
              <span>Enter Operations Dashboard</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          ) : (
            <Link
              to="/login"
              className="px-6 py-3 rounded-xl bg-[#C7E58A] text-[#17241F] font-mono text-xs font-bold hover:bg-[#C7E58A]/90 shadow-xl transition-all flex items-center gap-2 group"
            >
              <span>Access Operations Platform</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          )}

          <button
            onClick={scrollToMission}
            className="px-5 py-3 rounded-xl bg-[#17241F]/80 hover:bg-[#34443A]/80 text-[#F3F0E7] border border-[#34443A] text-xs font-mono font-medium backdrop-blur-md transition-all flex items-center gap-2 group"
          >
            <Compass className="w-4 h-4 text-[#A8BF79] group-hover:rotate-45 transition-transform" />
            <span>Deploy Mission View</span>
          </button>
        </div>

        {/* Live System Metric Badges */}
        <div className="mt-8 flex flex-wrap gap-2.5 sm:gap-3 pointer-events-auto">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#17241F]/80 border border-[#34443A] backdrop-blur-md text-[11px] font-mono text-[#F3F0E7]">
            <MapPin className="w-3.5 h-3.5 text-[#4EBA6F]" />
            <span>18 Topological Sectors</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#17241F]/80 border border-[#34443A] backdrop-blur-md text-[11px] font-mono text-[#F3F0E7]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C7E58A]" />
            <span>100% Geofenced Compliance</span>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Indicator */}
      <div className="pb-8 flex items-center justify-between text-xs font-mono text-[#A9B3A7]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C7E58A] animate-ping" />
          <span>SCENE 01 // THE WORLD</span>
        </div>
        <button
          onClick={scrollToMission}
          className="flex items-center gap-1.5 text-[#A9B3A7] hover:text-[#C7E58A] transition-colors pointer-events-auto"
        >
          <span>Scroll to Deploy Field Mission</span>
          <ChevronDown className="w-4 h-4 text-[#C7E58A] animate-bounce" />
        </button>
      </div>
    </div>
  );
};
