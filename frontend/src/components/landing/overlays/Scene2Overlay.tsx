import React from 'react';
import { Navigation, Wifi, BatteryCharging, Footprints } from 'lucide-react';
import { useSimulationStore } from '../../../store/simulationStore';

export const Scene2Overlay: React.FC = () => {
  const { scrollProgress } = useSimulationStore();
  const routePercent = Math.min(Math.max(Math.round(((scrollProgress - 0.2) / 0.2) * 100), 15), 100);

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none">
      {/* Top Scene Marker */}
      <div className="pt-20 sm:pt-24 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17241F]/85 border border-[#34443A] text-xs font-mono text-[#F59E0B] backdrop-blur-md">
          <Navigation className="w-3 h-3 text-[#F59E0B] animate-spin" />
          <span>SCENE 02 // MISSION DEPLOYMENT</span>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-[#A9B3A7]">
          <span className="flex items-center gap-1.5"><Wifi className="w-3 h-3 text-[#4EBA6F]" /> GPS ±1.2m</span>
          <span className="flex items-center gap-1.5"><BatteryCharging className="w-3 h-3 text-[#C7E58A]" /> 94%</span>
        </div>
      </div>

      {/* Sophisticated Compact Operational HUD (Left side, minimal footprint) */}
      <div className="max-w-xs my-auto pointer-events-auto">
        <div className="terrain-panel rounded-xl p-4 border border-[#34443A] shadow-2xl relative overflow-hidden terrain-hud-border">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#34443A]/80 pb-2.5 mb-3">
            <div className="flex items-center gap-2">
              <Footprints className="w-3.5 h-3.5 text-[#C7E58A]" />
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#F3F0E7]">
                FIELD UNIT 04
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#F59E0B]/20 text-[#F59E0B] border border-[#F59E0B]/40">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B] animate-ping" />
              Active
            </span>
          </div>

          {/* Compact Telemetry Key-Values */}
          <div className="space-y-2 text-[11px] font-mono">
            <div className="flex items-center justify-between">
              <span className="text-[#A9B3A7]">Operator</span>
              <span className="text-[#F3F0E7] font-medium">Marcus Vance (FW-702)</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#A9B3A7]">Assignment</span>
              <span className="text-[#F3F0E7] font-medium">Household Survey</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#A9B3A7]">Location</span>
              <span className="text-[#A8BF79] font-medium">Sector 7B // Zone 03</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[#A9B3A7]">Progress</span>
              <span className="text-[#C7E58A] font-bold">04 / 12 (33%)</span>
            </div>
          </div>

          {/* Micro Waypoint Navigation Bar */}
          <div className="mt-3 pt-2.5 border-t border-[#34443A]/60">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#A9B3A7] mb-1">
              <span>Waypoint Navigation</span>
              <span className="text-[#C7E58A]">{routePercent}%</span>
            </div>
            <div className="w-full h-1 rounded-full bg-[#17241F] overflow-hidden border border-[#34443A]">
              <div
                className="h-full bg-gradient-to-r from-[#4EBA6F] to-[#C7E58A] transition-all duration-300"
                style={{ width: `${routePercent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Status */}
      <div className="pb-8 flex items-center justify-between text-xs font-mono text-[#A9B3A7]">
        <span>Approach velocity: 1.2 m/s</span>
        <span>Target: Resident 004 Courtyard</span>
      </div>
    </div>
  );
};
