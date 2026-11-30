import React from 'react';
import { Navigation, User, MapPin, CheckCircle2, Wifi, BatteryCharging, Footprints } from 'lucide-react';
import { useSimulationStore } from '../../../store/simulationStore';

export const Scene2Overlay: React.FC = () => {
  const { scrollProgress } = useSimulationStore();
  const routePercent = Math.min(Math.max(Math.round(((scrollProgress - 0.2) / 0.2) * 100), 15), 100);

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none">
      {/* Top Scene Marker */}
      <div className="pt-20 sm:pt-24 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/85 border border-[#34443A] text-xs font-mono text-[#F59E0B] backdrop-blur-md">
          <Navigation className="w-3.5 h-3.5 text-[#F59E0B] animate-spin" />
          <span>SCENE 02 // THE MISSION DEPLOYMENT</span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-xs font-mono text-[#A9B3A7]">
          <span className="flex items-center gap-1.5"><Wifi className="w-3.5 h-3.5 text-[#4EBA6F]" /> GPS Lock</span>
          <span className="flex items-center gap-1.5"><BatteryCharging className="w-3.5 h-3.5 text-[#C7E58A]" /> 94%</span>
        </div>
      </div>

      {/* Mission Telemetry HUD Card (Floating on Left/Center) */}
      <div className="max-w-md my-auto pointer-events-auto">
        <div className="terrain-panel rounded-2xl p-6 border border-[#34443A] shadow-2xl relative overflow-hidden terrain-hud-border">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#34443A] pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-[#C7E58A]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#F3F0E7]">
                Field Worker Telemetry
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-ping" />
              Active En Route
            </span>
          </div>

          {/* Worker Profile */}
          <div className="space-y-3.5 text-xs font-mono">
            <div className="flex items-start justify-between">
              <span className="text-[#A9B3A7] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#C7E58A]" /> Field Worker
              </span>
              <span className="text-[#F3F0E7] font-semibold text-right">
                Marcus Vance <span className="text-[#A8BF79]">(FW-702)</span>
              </span>
            </div>

            <div className="flex items-start justify-between">
              <span className="text-[#A9B3A7] flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-[#78AEB1]" /> Assignment
              </span>
              <span className="text-[#F3F0E7] font-semibold text-right">
                Household Survey // Infrastructure
              </span>
            </div>

            <div className="flex items-start justify-between">
              <span className="text-[#A9B3A7] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E87A38]" /> Current Target
              </span>
              <span className="text-[#F3F0E7] font-semibold text-right">
                Cottage 04 (Resident 004)
              </span>
            </div>

            <div className="flex items-start justify-between">
              <span className="text-[#A9B3A7] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4EBA6F]" /> Progress
              </span>
              <span className="text-[#C7E58A] font-semibold text-right">
                04 / 12 Locations (33%)
              </span>
            </div>
          </div>

          {/* Dynamic Route Progress Bar */}
          <div className="mt-5 pt-4 border-t border-[#34443A]/80">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#A9B3A7] mb-1.5">
              <span>Waypoint Navigation</span>
              <span className="text-[#C7E58A]">{routePercent}% Traversed</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#17241F] overflow-hidden border border-[#34443A]">
              <div
                className="h-full bg-gradient-to-r from-[#4EBA6F] via-[#F59E0B] to-[#C7E58A] transition-all duration-300"
                style={{ width: `${routePercent}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] font-mono text-[#A9B3A7]/80 mt-1">
              <span>Bridge Crossing</span>
              <span className="text-[#C7E58A]">Resident 004 Front Lawn</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status */}
      <div className="pb-8 flex items-center justify-between text-xs font-mono text-[#A9B3A7]">
        <span>Approach velocity: 1.2 m/s</span>
        <span>GPS Accuracy: ±1.8m</span>
      </div>
    </div>
  );
};
