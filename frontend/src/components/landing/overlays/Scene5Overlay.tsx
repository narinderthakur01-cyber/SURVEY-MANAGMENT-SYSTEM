import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ShieldCheck,
  ArrowRight,
  Database,
  Lock,
  Layers,
  MapPin,
  Clock,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuthStore } from '../../../store/authStore';

export const Scene5Overlay: React.FC = () => {
  const { user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleLaunch = () => {
    if (!isAuthenticated || !user) {
      navigate('/login');
      return;
    }

    switch (user.role?.name) {
      case 'ADMIN':
        navigate('/admin');
        break;
      case 'SUPERVISOR':
        navigate('/supervisor');
        break;
      case 'WORKER':
        navigate('/worker');
        break;
      default:
        navigate('/login');
    }
  };

  const operationalMetrics = [
    { label: 'Completed Inspections', value: '1,428', change: '+18.4% this cycle', icon: BarChart3, color: 'text-[#4EBA6F]' },
    { label: 'Average Time Per Household', value: '8m 42s', change: 'Optimized via GPS routes', icon: Clock, color: 'text-[#C7E58A]' },
    { label: 'Geofence Compliance', value: '99.4%', change: 'Tamper-evident logs', icon: ShieldCheck, color: 'text-[#78AEB1]' },
    { label: 'Live Active Agents', value: '24 Units', change: 'Sub-second telemetry', icon: UserCheck, color: 'text-[#F59E0B]' },
  ];

  return (
    <div className="w-full h-full flex flex-col justify-between p-4 sm:p-10 md:p-16 pb-32 sm:pb-24 pointer-events-none overflow-y-auto">
      {/* Top Scene Marker */}
      <div className="pt-20 sm:pt-24 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#17241F]/85 border border-[#34443A] text-xs font-mono text-[#C7E58A] backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5 text-[#C7E58A]" />
          <span>SCENE 05 // ENTERPRISE GEOSPATIAL INTELLIGENCE</span>
        </div>
        <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-[#4EBA6F]">
          <span className="w-2 h-2 rounded-full bg-[#4EBA6F] animate-ping" />
          <span>Real-time Telemetry Pipeline Active</span>
        </div>
      </div>

      {/* Main Command & Intelligence Interface */}
      <div className="max-w-4xl mx-auto my-auto pointer-events-auto w-full">
        <div className="terrain-panel rounded-3xl p-6 sm:p-8 md:p-10 border border-[#34443A] shadow-2xl relative overflow-hidden terrain-hud-border">
          {/* Header & Value Proposition */}
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif text-[#F3F0E7] tracking-tight">
              Operational Clarity from Orbit to Front Porch.
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-[#A9B3A7] leading-relaxed">
              Consolidate field survey authoring, autonomous worker dispatch, consent-based GPS tracking,
              and cryptographic audit trails into one seamless command center.
            </p>
          </div>

          {/* Operational Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-8">
            {operationalMetrics.map((metric, i) => {
              const Icon = metric.icon;
              return (
                <div key={i} className="p-4 rounded-2xl bg-[#17241F]/90 border border-[#34443A] text-left">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-mono text-[#A9B3A7]">{metric.label}</span>
                    <Icon className={`w-4 h-4 ${metric.color}`} />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono text-[#F3F0E7]">
                    {metric.value}
                  </div>
                  <div className="text-[10px] font-mono text-[#A8BF79] mt-1">
                    {metric.change}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Enterprise Capability Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8 text-[11px] font-mono text-[#A9B3A7]">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17241F] border border-[#34443A]">
              <Database className="w-3.5 h-3.5 text-[#C7E58A]" /> Intelligent Survey Operations
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17241F] border border-[#34443A]">
              <Lock className="w-3.5 h-3.5 text-[#4EBA6F]" /> Cryptographic Audit Trails
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17241F] border border-[#34443A]">
              <MapPin className="w-3.5 h-3.5 text-[#78AEB1]" /> Real-Time Geographic Coverage
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#17241F] border border-[#34443A]">
              <Layers className="w-3.5 h-3.5 text-[#E87A38]" /> Hierarchical Workforce Coordination
            </span>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={handleLaunch}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-mono text-sm font-bold bg-[#C7E58A] text-[#17241F] hover:bg-[#C7E58A]/90 shadow-xl transition-all flex items-center justify-center gap-2 group"
            >
              <span>{isAuthenticated ? 'Enter Mission Dashboard' : 'Access Operations Platform'}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            {!isAuthenticated && (
              <Link
                to="/login"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl font-mono text-xs font-semibold text-[#F3F0E7] bg-[#17241F] hover:bg-[#34443A] border border-[#34443A] transition-colors flex items-center justify-center gap-2"
              >
                <span>Sign In With Credentials</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Legal / System Status */}
      <div className="pb-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-[#A9B3A7]">
        <span>TERRAIN Geospatial Operations Engine</span>
        <span>Cryptographic Audit Pipeline // Production Audited</span>
      </div>
    </div>
  );
};
