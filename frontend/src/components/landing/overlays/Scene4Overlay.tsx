import React from 'react';
import { Layers, Users, Map, Activity, CheckCircle, Clock } from 'lucide-react';

export const Scene4Overlay: React.FC = () => {
  const sectors = [
    { name: 'Sector 7A - River Orchard', progress: '100%', count: '4/4', status: 'Completed', color: 'text-[#4EBA6F]' },
    { name: 'Sector 7B - River Commons', progress: '83%', count: '5/6', status: 'In Progress', color: 'text-[#F59E0B]' },
    { name: 'Sector 8A - Hillside Terrace', progress: '40%', count: '2/5', status: 'Active', color: 'text-[#C7E58A]' },
    { name: 'Sector 8B - Valley Farmstead', progress: '0%', count: '0/4', status: 'Scheduled', color: 'text-[#A9B3A7]' },
  ];

  return (
    <div className="w-full h-full flex flex-col justify-between p-6 sm:p-12 md:p-16 pointer-events-none">
      {/* Top Scene Marker */}
      <div className="pt-20 sm:pt-24 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/85 border border-[#34443A] text-xs font-mono text-[#78AEB1] backdrop-blur-md">
          <Layers className="w-3.5 h-3.5 text-[#78AEB1]" />
          <span>SCENE 04 // THE GEOSPATIAL OPERATION</span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[#A9B3A7]">
          <span>Macro Operational Telemetry</span>
        </div>
      </div>

      {/* Multi-Agent Operations Card (Positioned Left/Bottom) */}
      <div className="max-w-md my-auto pointer-events-auto">
        <div className="terrain-panel rounded-2xl p-6 border border-[#34443A] shadow-2xl relative overflow-hidden terrain-hud-border">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#34443A] pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Map className="w-4 h-4 text-[#C7E58A]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#F3F0E7]">
                Multi-Sector Dispatch Overview
              </span>
            </div>
            <span className="text-xs font-mono text-[#C7E58A] bg-[#496B4C]/30 px-2 py-0.5 rounded border border-[#496B4C]">
              4 Field Units
            </span>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            <div className="p-3 rounded-xl bg-[#17241F]/80 border border-[#34443A]">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A9B3A7]">
                <Users className="w-3.5 h-3.5 text-[#C7E58A]" /> Active Surveyors
              </div>
              <div className="text-xl font-bold font-mono text-[#F3F0E7] mt-1">
                4 <span className="text-xs font-normal text-[#A8BF79]">Deployed</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#17241F]/80 border border-[#34443A]">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A9B3A7]">
                <Activity className="w-3.5 h-3.5 text-[#4EBA6F]" /> Compliance Rate
              </div>
              <div className="text-xl font-bold font-mono text-[#4EBA6F] mt-1">
                99.4% <span className="text-xs font-normal text-[#A9B3A7]">Audit</span>
              </div>
            </div>
          </div>

          {/* Sector Breakdown */}
          <div className="space-y-2 text-xs font-mono">
            {sectors.map((sec, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-lg bg-[#17241F]/50 border border-[#34443A]/60">
                <div className="flex items-center gap-2">
                  {sec.status === 'Completed' ? (
                    <CheckCircle className="w-3.5 h-3.5 text-[#4EBA6F]" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
                  )}
                  <span className="text-[#F3F0E7] truncate max-w-[180px]">{sec.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#A9B3A7]">{sec.count}</span>
                  <span className={`font-semibold ${sec.color}`}>{sec.progress}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Telemetry Status */}
      <div className="pb-8 flex items-center justify-between text-xs font-mono text-[#A9B3A7]">
        <span>Multi-Route Polyline Rendering</span>
        <span>Concurrent Field Telemetry: Active</span>
      </div>
    </div>
  );
};
