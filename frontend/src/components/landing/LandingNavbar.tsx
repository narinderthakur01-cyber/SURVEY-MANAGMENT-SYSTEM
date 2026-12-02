import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  Volume2,
  VolumeX,
  Eye,
  ShieldCheck,
  ArrowRight,
  User,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useSimulationStore } from '../../store/simulationStore';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { soundManager } from '../../lib/soundManager';

export const LandingNavbar: React.FC = () => {
  const {
    isReducedMotion,
    toggleReducedMotion,
    activeScene,
    setActiveScene,
  } = useSimulationStore();
  const { user, isAuthenticated } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());

  useEffect(() => {
    return soundManager.subscribe(() => setSoundEnabled(soundManager.isEnabled()));
  }, []);

  const handleDashboardRedirect = () => {
    soundManager.play('click');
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
    { label: 'Overview', scene: 1 },
    { label: 'Mission', scene: 2 },
    { label: 'Terrain', scene: 3 },
    { label: 'Operations', scene: 4 },
    { label: 'Intelligence', scene: 5 },
  ];

  const scrollToScene = (sceneNum: number) => {
    soundManager.play('click');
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
        <div className="max-w-7xl mx-auto flex items-center justify-between terrain-panel rounded-2xl px-3 sm:px-5 py-2.5 sm:py-3 shadow-lg">
          {/* Brand Logo */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="w-8 sm:w-9 h-8 sm:h-9 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
              <Compass className="w-4 sm:w-5 h-4 sm:h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-base sm:text-lg font-bold tracking-wider text-[var(--color-text-primary)]">
                  TERRAIN
                </span>
                <span className="hidden md:inline-flex text-[10px] uppercase font-terrain-mono px-1.5 py-0.5 rounded bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)]">
                  Cartography Engine
                </span>
              </div>
              <p className="text-[9px] sm:text-[10px] text-[var(--color-text-tertiary)] font-terrain-mono tracking-widest hidden sm:block">
                FIELD SURVEY &amp; TELEMETRY
              </p>
            </div>
          </div>

          {/* Desktop Scene Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive = activeScene === item.scene;
              return (
                <button
                  key={item.scene}
                  type="button"
                  onClick={() => scrollToScene(item.scene)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)]'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Controls & Auth CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                toggleTheme();
                soundManager.play('toggle');
              }}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-1.5 sm:p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => soundManager.toggle()}
              title={soundEnabled ? 'Mute UI sound' : 'Enable subtle UI sound'}
              aria-label={soundEnabled ? 'Mute UI sound' : 'Enable subtle UI sound'}
              className="hidden sm:flex p-1.5 sm:p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] transition-colors"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[var(--color-accent-primary)]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.play('toggle');
                toggleReducedMotion();
              }}
              title={isReducedMotion ? 'Enable motion' : 'Enable reduced motion mode'}
              aria-label={isReducedMotion ? 'Enable motion' : 'Enable reduced motion mode'}
              className={`p-1.5 sm:p-2 rounded-lg border transition-colors ${
                isReducedMotion
                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]'
              }`}
            >
              <Eye className="w-4 h-4" />
            </button>

            {isAuthenticated && user ? (
              <button
                type="button"
                onClick={handleDashboardRedirect}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold terrain-btn-primary shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Launch Platform</span>
                <span className="sm:hidden">App</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => soundManager.play('click')}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-semibold terrain-btn-primary font-terrain-mono shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Access Platform</span>
                <span className="sm:hidden">Sign In</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 sm:p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]"
              title="Toggle Scene Navigation"
              aria-label="Toggle Scene Navigation"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex flex-col justify-center px-6 bg-[var(--color-bg-base)]/95 backdrop-blur-xl animate-fadeInUp">
          <div className="max-w-sm mx-auto w-full space-y-3 text-center">
            <span className="text-xs font-terrain-mono text-[var(--color-accent-primary)] tracking-widest uppercase block mb-4">
              // Section Navigation
            </span>
            {navItems.map((item) => (
              <button
                key={item.scene}
                type="button"
                onClick={() => scrollToScene(item.scene)}
                className={`w-full py-3 px-4 rounded-xl text-sm font-terrain-mono flex items-center justify-between border transition-colors ${
                  activeScene === item.scene
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)] font-bold'
                    : 'bg-[var(--color-bg-surface)] text-[var(--color-text-primary)] border-[var(--color-border-subtle)]'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-[var(--color-text-tertiary)]">0{item.scene}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full mt-6 py-2.5 text-xs font-terrain-mono text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
            >
              Close Menu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
