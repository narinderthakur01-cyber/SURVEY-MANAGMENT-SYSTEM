import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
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
  Sparkles,
} from 'lucide-react';
import { useSimulationStore } from '../../store/simulationStore';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { soundManager } from '../../lib/soundManager';

interface LandingNavbarProps {
  onOpenExhibition?: () => void;
}

/**
 * Scroll-responsive Floating Navbar (21st.dev Floating/Resizable Navbar pattern)
 * with Motion active-section pill indicator and Carbon & Chalk styling.
 */
export const LandingNavbar: React.FC<LandingNavbarProps> = ({ onOpenExhibition }) => {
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
  const [scrolled, setScrolled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());

  useEffect(() => {
    return soundManager.subscribe(() => setSoundEnabled(soundManager.isEnabled()));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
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
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled ? 'px-4 sm:px-8 pt-2.5' : 'px-3 sm:px-6 md:px-8 pt-4'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between terrain-panel rounded-xl transition-all duration-300 shadow-lg ${
            scrolled ? 'max-w-5xl px-4 py-2' : 'max-w-7xl px-4 sm:px-5 py-3'
          }`}
        >
          {/* Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-primary)]">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold tracking-widest text-[var(--color-text-primary)] font-terrain-mono">
                  TERRAIN
                </span>
                <span className="hidden md:inline-flex text-[10px] uppercase font-terrain-mono px-1.5 py-0.5 rounded bg-[var(--color-accent-primary-soft)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)]">
                  Carbon &amp; Chalk
                </span>
              </div>
            </div>
          </div>

          {/* Desktop Scene Navigation with Motion Active Pill */}
          <nav className="hidden lg:flex items-center gap-1">
            {onOpenExhibition && (
              <button
                type="button"
                onClick={() => {
                  soundManager.play('click');
                  onOpenExhibition();
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-terrain-mono text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)] flex items-center gap-1 transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Exhibition</span>
              </button>
            )}
            {navItems.map((item) => {
              const isActive = activeScene === item.scene;
              return (
                <button
                  key={item.scene}
                  type="button"
                  onClick={() => scrollToScene(item.scene)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-terrain-mono transition-colors ${
                    isActive
                      ? 'text-[var(--color-text-primary)] font-semibold'
                      : 'text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="landingNavIndicator"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-default)] -z-10"
                    />
                  )}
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
              title={theme === 'dark' ? 'Switch to Chalk light mode' : 'Switch to Carbon dark mode'}
              aria-label={theme === 'dark' ? 'Switch to Chalk light mode' : 'Switch to Carbon dark mode'}
              className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => soundManager.toggle()}
              title={soundEnabled ? 'Mute UI sound' : 'Enable subtle UI sound'}
              aria-label={soundEnabled ? 'Mute UI sound' : 'Enable subtle UI sound'}
              className="hidden sm:flex p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] transition-colors"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundManager.play('toggle');
                toggleReducedMotion();
              }}
              title={isReducedMotion ? 'Enable motion' : 'Enable reduced motion mode'}
              aria-label={isReducedMotion ? 'Enable motion' : 'Enable reduced motion mode'}
              className={`p-2 rounded-lg border transition-colors ${
                isReducedMotion
                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
            </button>

            {isAuthenticated && user ? (
              <button
                type="button"
                onClick={handleDashboardRedirect}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs font-semibold terrain-btn-primary shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Enter Platform</span>
                <span className="sm:hidden">App</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <Link
                to="/login"
                onClick={() => soundManager.play('click')}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs font-semibold terrain-btn-primary font-terrain-mono shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Enter Platform</span>
                <span className="sm:hidden">Sign In</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]"
              title="Toggle Navigation"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex flex-col justify-center px-6 bg-[var(--color-bg-base)]/95 backdrop-blur-xl animate-fadeInUp">
          <div className="max-w-sm mx-auto w-full space-y-2.5 text-center">
            <span className="text-xs font-terrain-mono text-[var(--color-text-tertiary)] tracking-widest uppercase block mb-4">
              // Product Chapters
            </span>
            {onOpenExhibition && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenExhibition();
                }}
                className="w-full py-3 px-4 rounded-xl text-sm font-terrain-mono flex items-center justify-between border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] text-[var(--color-text-primary)]"
              >
                <span>Replay Exhibition</span>
                <span className="text-xs text-[var(--color-text-tertiary)]">00</span>
              </button>
            )}
            {navItems.map((item) => (
              <button
                key={item.scene}
                type="button"
                onClick={() => scrollToScene(item.scene)}
                className={`w-full py-3 px-4 rounded-xl text-sm font-terrain-mono flex items-center justify-between border transition-colors ${
                  activeScene === item.scene
                    ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-text-primary)] border-[var(--color-border-highlight)] font-bold'
                    : 'bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
                }`}
              >
                <span>{item.label}</span>
                <span className="text-xs text-[var(--color-text-tertiary)]">0{item.scene}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full mt-4 py-2.5 text-xs font-terrain-mono text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
            >
              Close Menu
            </button>
          </div>
        </div>
      )}
    </>
  );
};
