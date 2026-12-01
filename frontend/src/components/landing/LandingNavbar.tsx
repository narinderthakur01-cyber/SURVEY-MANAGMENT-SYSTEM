import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, Volume2, VolumeX, Eye, ShieldCheck, ArrowRight, User, Menu, X } from 'lucide-react';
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    setMobileMenuOpen(false);
    const el = document.getElementById(`terrain-scene-${sceneNum}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 md:px-8 py-3 sm:py-4 transition-all duration-300">
        <div className="max-w-7xl mx-auto flex items-center justify-between terrain-panel rounded-2xl px-3 sm:px-5 py-2.5 sm:py-3 border border-[#34443A] shadow-2xl">
          {/* Brand Logo & Product Identity */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-[#17241F] border border-[#A8BF79]/40 flex items-center justify-center text-[#C7E58A] shadow-inner shrink-0">
              <Compass className="w-4 sm:w-5 h-4 sm:h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-lg font-bold tracking-wider text-[#F3F0E7]">TERRAIN</span>
                <span className="hidden md:inline-flex text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[#496B4C]/30 text-[#C7E58A] border border-[#496B4C]">
                  Operations Engine
                </span>
              </div>
              <p className="text-[9px] sm:text-[10px] text-[#A9B3A7] font-mono tracking-widest hidden sm:block">
                30.7458° N, 76.6587° E
              </p>
            </div>
          </div>

          {/* Desktop Scene Navigation Links */}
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
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Sound Toggle (Hidden on narrow mobile to preserve comfortable padding) */}
            <button
              onClick={toggleSound}
              title={soundEnabled ? 'Mute environmental audio' : 'Enable ambient soundscape'}
              className="hidden sm:flex p-1.5 sm:p-2 rounded-lg text-[#A9B3A7] hover:text-[#F3F0E7] bg-[#17241F]/80 border border-[#34443A] hover:border-[#496B4C] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 sm:w-4 h-3.5 sm:h-4 text-[#C7E58A]" /> : <VolumeX className="w-3.5 sm:w-4 h-3.5 sm:h-4" />}
            </button>

            {/* Reduced Motion Toggle */}
            <button
              onClick={toggleReducedMotion}
              title={isReducedMotion ? 'Enable cinematic transitions' : 'Enable reduced motion mode'}
              className={`p-1.5 sm:p-2 rounded-lg border transition-colors ${
                isReducedMotion
                  ? 'bg-[#D78B61]/20 text-[#D78B61] border-[#D78B61]/50'
                  : 'text-[#A9B3A7] hover:text-[#F3F0E7] bg-[#17241F]/80 border-[#34443A] hover:border-[#496B4C]'
              }`}
            >
              <Eye className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
            </button>

            {/* Auth Button (Compact on mobile) */}
            {isAuthenticated && user ? (
              <button
                onClick={handleDashboardRedirect}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold bg-[#496B4C] text-[#F3F0E7] hover:bg-[#496B4C]/80 border border-[#A8BF79]/50 shadow-md transition-all group shrink-0"
              >
                <User className="w-3.5 h-3.5 text-[#C7E58A]" />
                <span className="hidden sm:inline">Launch Platform</span>
                <span className="sm:hidden">App</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </button>
            ) : (
              <Link
                to="/login"
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold bg-[#C7E58A] text-[#17241F] hover:bg-[#C7E58A]/90 shadow-md transition-all group font-mono shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#17241F]" />
                <span className="hidden sm:inline">Access Platform</span>
                <span className="sm:hidden">Sign In</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            )}

            {/* Mobile Menu Hamburger Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 sm:p-2 rounded-lg text-[#A9B3A7] hover:text-[#F3F0E7] bg-[#17241F] border border-[#34443A] ml-0.5"
              title="Toggle Scene Navigation"
            >
              {mobileMenuOpen ? <X className="w-4 h-4 text-[#C7E58A]" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Scene Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex flex-col justify-center px-6 bg-[#17241F]/95 backdrop-blur-xl animate-fadeInUp">
          <div className="max-w-sm mx-auto w-full space-y-3 text-center">
            <span className="text-xs font-mono text-[#A8BF79] tracking-widest uppercase block mb-4">
              // Cinematic Scene Jump
            </span>
            {navItems.map((item) => (
              <button
                key={item.scene}
                onClick={() => scrollToScene(item.scene)}
                className={`w-full py-3 px-4 rounded-xl text-sm font-mono flex items-center justify-between border transition-all ${
                  activeScene === item.scene
                    ? 'bg-[#C7E58A]/15 text-[#C7E58A] border-[#C7E58A]/40 font-bold'
                    : 'bg-[#17241F] text-[#F3F0E7] border-[#34443A]'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-[#A9B3A7]">0{item.scene}</span>
              </button>
            ))}
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="w-full mt-6 py-2.5 text-xs font-mono text-[#A9B3A7] hover:text-[#F3F0E7]"
            >
              Close Menu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
