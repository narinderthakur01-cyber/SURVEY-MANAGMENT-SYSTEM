import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Volume2, VolumeX, Eye, ShieldCheck, ArrowRight, User } from 'lucide-react';
import { useSimulationStore } from '../../store/simulationStore';
import { useAuthStore } from '../../store/authStore';

export const LandingNavbar: React.FC = () => {
  const {
    soundEnabled,
    toggleSound,
    isReducedMotion,
    toggleReducedMotion,
    activeScene,
    setActiveScene,
  } = useSimulationStore();
  const { user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleDashboardRedirect = () => {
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

  const navItems = [
    { label: 'The World', scene: 1 },
    { label: 'The Mission', scene: 2 },
    { label: 'Interaction', scene: 3 },
    { label: 'Operations', scene: 4 },
    { label: 'Intelligence', scene: 5 },
  ];

  const scrollToScene = (sceneNum: number) => {
    setActiveScene(sceneNum);
    const el = document.getElementById(`terrain-scene-${sceneNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-4 md:px-8 py-4 transition-all duration-300">
      <div className="max-w-7xl mx-auto flex items-center justify-between terrain-panel rounded-2xl px-5 py-3 border border-[#34443A] shadow-2xl">
        {/* Brand Logo & Product Identity */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#17241F] border border-[#A8BF79]/40 flex items-center justify-center text-[#C7E58A] shadow-inner">
            <Compass className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-wider text-[#F3F0E7]">TERRAIN</span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[#496B4C]/30 text-[#C7E58A] border border-[#496B4C]">
                3D Geospatial
              </span>
            </div>
            <p className="text-[10px] text-[#A9B3A7] font-mono tracking-widest hidden sm:block">
              30.7458° N, 76.6587° E
            </p>
          </div>
        </div>

        {/* Scene Navigation Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {navItems.map((item) => {
            const isActive = activeScene === item.scene;
            return (
              <button
                key={item.scene}
                onClick={() => scrollToScene(item.scene)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-[#C7E58A]/15 text-[#C7E58A] border border-[#C7E58A]/30 shadow-sm'
                    : 'text-[#A9B3A7] hover:text-[#F3F0E7] hover:bg-[#17241F]/60'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Controls & Authentication CTA */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Mute environmental audio' : 'Enable ambient soundscape'}
            className="p-2 rounded-lg text-[#A9B3A7] hover:text-[#F3F0E7] bg-[#17241F]/80 border border-[#34443A] hover:border-[#496B4C] transition-colors"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#C7E58A]" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Reduced Motion Toggle */}
          <button
            onClick={toggleReducedMotion}
            title={isReducedMotion ? 'Enable cinematic camera transitions' : 'Enable reduced motion mode'}
            className={`p-2 rounded-lg border transition-colors ${
              isReducedMotion
                ? 'bg-[#D78B61]/20 text-[#D78B61] border-[#D78B61]/50'
                : 'text-[#A9B3A7] hover:text-[#F3F0E7] bg-[#17241F]/80 border-[#34443A] hover:border-[#496B4C]'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* Auth Button */}
          {isAuthenticated && user ? (
            <button
              onClick={handleDashboardRedirect}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#496B4C] text-[#F3F0E7] hover:bg-[#496B4C]/80 border border-[#A8BF79]/50 shadow-md transition-all group"
            >
              <User className="w-3.5 h-3.5 text-[#C7E58A]" />
              <span>Launch Platform</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#C7E58A] text-[#17241F] hover:bg-[#C7E58A]/90 shadow-md transition-all group font-mono"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#17241F]" />
              <span>Access Platform</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
