import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { soundManager } from '../lib/soundManager';
import {
  Compass,
  LogOut,
  User as UserIcon,
  Users,
  FileText,
  ClipboardList,
  Navigation,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Globe,
  Radio,
  Briefcase,
  BarChart3,
  Inbox,
  Bell,
  ShieldCheck,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Search,
  LifeBuoy,
} from 'lucide-react';
import { TerrainAtmosphere } from './background/TerrainAtmosphere';
import { CommandPalette, PaletteCommand } from './common/CommandPalette';
import { TerrainAssistantDrawer } from './assistant/TerrainAssistantDrawer';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => soundManager.isEnabled());

  useEffect(() => {
    return soundManager.subscribe(() => setSoundEnabled(soundManager.isEnabled()));
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLogout = async () => {
    soundManager.play('click');
    await logout();
    navigate('/login');
  };

  const getDashboardLink = () => {
    switch (user?.role?.name) {
      case 'ADMIN':
        return '/admin';
      case 'SUPERVISOR':
        return '/supervisor';
      case 'WORKER':
        return '/worker';
      default:
        return '/login';
    }
  };

  const getRoleBadge = (roleName?: string) => {
    switch (roleName) {
      case 'ADMIN':
        return 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]';
      case 'SUPERVISOR':
        return 'bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]';
      case 'WORKER':
        return 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]';
      default:
        return 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]';
    }
  };

  const navSections = useMemo(() => {
    const role = user?.role?.name;
    const sections: {
      title?: string;
      items: {
        label: string;
        to: string;
        icon: React.FC<{ className?: string }>;
        badge?: string;
      }[];
    }[] = [];

    sections.push({
      items: [
        {
          label: 'Overview',
          to: getDashboardLink(),
          icon: Compass,
        },
      ],
    });

    if (role === 'ADMIN' || role === 'SUPERVISOR') {
      sections.push({
        title: 'Operations',
        items: [
          { label: 'Surveys', to: '/admin/surveys', icon: FileText },
          {
            label: 'Field Tasks',
            to: role === 'ADMIN' ? '/admin/tasks' : '/supervisor/tasks',
            icon: ClipboardList,
          },
          {
            label: 'Responses',
            to: role === 'ADMIN' ? '/admin/responses' : '/supervisor/responses',
            icon: Inbox,
          },
        ],
      });

      const workforceItems: {
        label: string;
        to: string;
        icon: React.FC<{ className?: string }>;
        badge?: string;
      }[] = [
        {
          label: 'Live Tracking',
          to: role === 'ADMIN' ? '/admin/tracking' : '/supervisor/tracking',
          icon: Navigation,
          badge: 'LIVE',
        },
      ];
      if (role === 'ADMIN') {
        workforceItems.unshift({
          label: 'Staff & Teams',
          to: '/admin',
          icon: Users,
        });
      }
      sections.push({ title: 'Workforce', items: workforceItems });

      sections.push({
        title: 'Insights',
        items: [
          {
            label: 'Analytics',
            to: role === 'ADMIN' ? '/admin/analytics' : '/supervisor/analytics',
            icon: BarChart3,
          },
        ],
      });
    }

    if (role === 'ADMIN') {
      sections.push({
        title: 'Administration',
        items: [
          { label: 'Audit & Settings', to: '/admin/audit', icon: ShieldCheck },
          { label: 'Support Center', to: '/admin/support', icon: LifeBuoy },
        ],
      });
    }

    if (role === 'WORKER') {
      sections.push({
        title: 'Assignments',
        items: [{ label: 'Active Tasks', to: '/worker/tasks', icon: Briefcase }],
      });
    }

    sections.push({
      title: 'Workspace',
      items: [
        { label: 'Notifications', to: '/notifications', icon: Bell },
        ...(role !== 'ADMIN'
          ? [{ label: 'Support Tickets', to: '/support', icon: LifeBuoy }]
          : []),
      ],
    });

    return sections;
  }, [user?.role?.name]);

  const paletteCommands = useMemo<PaletteCommand[]>(() => {
    const list: PaletteCommand[] = [];
    navSections.forEach((section) => {
      section.items.forEach((item) => {
        list.push({
          id: `nav-${item.to}-${item.label}`,
          label: item.label,
          section: section.title || 'Navigation',
          to: item.to,
        });
      });
    });
    list.push({
      id: 'nav-landing',
      label: '3D Field Overview (Landing)',
      section: 'Navigation',
      to: '/',
    });
    return list;
  }, [navSections]);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('/surveys') && path.includes('/builder')) return 'Survey Builder Studio';
    if (path.includes('/surveys')) return 'Survey Instruments';
    if (path.includes('/tracking')) return 'Live Field Tracking & Telemetry';
    if (path.includes('/tasks') && path.includes('/execute')) return 'Survey Execution';
    if (path.includes('/tasks')) return 'Workforce Tasks Management';
    if (path.includes('/responses')) return 'Survey Responses';
    if (path.includes('/analytics')) return 'Analytics & Telemetry';
    if (path.includes('/audit')) return 'Audit & Governance';
    if (path.includes('/support')) return 'Support & Issue Resolution';
    if (path.includes('/notifications')) return 'Notifications';
    if (path === '/admin') return 'Command Center';
    if (path === '/supervisor') return 'Field Supervisor Console';
    if (path === '/worker') return 'Field Worker Portal';
    return 'Operations Console';
  };

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex flex-col md:flex-row antialiased selection:bg-[var(--color-accent-primary)] selection:text-[var(--color-accent-primary-contrast)] relative">
      {/* Layer 1: Architectural Cartography Background */}
      <TerrainAtmosphere subtle />

      {/* Mobile Top Header */}
      <div className="md:hidden bg-[var(--surface-base)] backdrop-blur-md border-b border-[var(--color-border-subtle)] px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <Link to="/" className="flex items-center space-x-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)]">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-terrain-mono font-bold text-sm tracking-widest text-[var(--color-text-primary)]">
            TERRAIN
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              toggleTheme();
              soundManager.play('toggle');
            }}
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]"
            aria-label="Toggle Menu"
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Viewport-Locked Sidebar Navigation */}
      <aside
        className={`fixed md:static inset-y-0 left-0 md:h-screen shrink-0 z-40 flex flex-col justify-between bg-[var(--surface-base)] backdrop-blur-xl border-r border-[var(--color-border-subtle)] transition-[width,transform] duration-200 ${
          isSidebarCollapsed ? 'md:w-[74px]' : 'md:w-64'
        } ${
          isMobileMenuOpen ? 'translate-x-0 w-64 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Top Brand + Collapse Toggle */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--color-border-subtle)] shrink-0 relative">
          {!isSidebarCollapsed ? (
            <Link to="/" className="flex items-center space-x-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)] transition-transform group-hover:scale-105">
                <Compass className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-terrain-mono font-bold text-sm tracking-widest text-[var(--color-text-primary)] leading-tight">
                  TERRAIN
                </span>
                <span className="text-[10px] font-terrain-mono text-[var(--color-accent-primary)] tracking-wider uppercase">
                  Field Operations
                </span>
              </div>
            </Link>
          ) : (
            <Link to="/" className="flex items-center justify-center w-full" title="TERRAIN Home">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)]">
                <Compass className="w-5 h-5" />
              </div>
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              soundManager.play('click');
              setIsSidebarCollapsed(!isSidebarCollapsed);
            }}
            className={`hidden md:flex p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] transition-colors ${
              isSidebarCollapsed ? 'absolute -right-3 top-5 z-20 shadow-md' : ''
            }`}
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* Independently Scrollable Navigation */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-4">
          {navSections.map((section, sIdx) => (
            <div key={sIdx} className="space-y-1">
              {section.title && !isSidebarCollapsed && (
                <div className="px-3 py-1 text-[10px] font-terrain-mono uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  {section.title}
                </div>
              )}
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.to;

                return (
                  <Link
                    key={`${item.to}-${item.label}`}
                    to={item.to}
                    onClick={() => {
                      soundManager.play('click');
                      setIsMobileMenuOpen(false);
                    }}
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-xl font-terrain-mono text-xs transition-colors ${
                      isActive
                        ? 'text-[var(--color-accent-primary)] font-semibold'
                        : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                    } ${isSidebarCollapsed ? 'justify-center px-0' : ''}`}
                    title={isSidebarCollapsed ? item.label : undefined}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="terrainActiveNav"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] -z-10"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[var(--color-accent-primary)]' : 'text-[var(--color-text-secondary)]'
                      }`}
                    />
                    {!isSidebarCollapsed && <span className="truncate flex-1">{item.label}</span>}
                    {!isSidebarCollapsed && item.badge && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] font-terrain-mono">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}

          <div className="pt-2 border-t border-[var(--color-border-subtle)]">
            <Link
              to="/"
              onClick={() => soundManager.play('click')}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl font-terrain-mono text-xs text-[var(--color-accent-secondary)] hover:bg-[var(--color-bg-subtle)] transition-colors ${
                isSidebarCollapsed ? 'justify-center px-0' : ''
              }`}
              title="Return to 3D Field Environment"
            >
              <Globe className="w-4 h-4 shrink-0" />
              {!isSidebarCollapsed && <span className="truncate">3D Field View</span>}
            </Link>
          </div>
        </nav>

        {/* Pinned User Profile & Sign Out Footer */}
        <div className="p-3 border-t border-[var(--color-border-subtle)] bg-[var(--surface-base)] shrink-0">
          <div className={`flex items-center gap-2.5 ${isSidebarCollapsed ? 'justify-center' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4 text-[var(--color-accent-primary)]" />
            </div>

            {!isSidebarCollapsed && (
              <div className="truncate flex-1">
                <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                  {user?.full_name || 'Operator'}
                </div>
                <div className="text-[10px] font-terrain-mono text-[var(--color-text-secondary)] truncate">
                  {user?.email}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--status-error)] hover:bg-[var(--color-bg-subtle)] transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isSidebarCollapsed && (
            <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-[var(--color-border-subtle)]">
              <span
                className={`text-[9px] font-terrain-mono uppercase font-bold px-2 py-0.5 rounded border ${getRoleBadge(
                  user?.role?.name
                )}`}
              >
                {user?.role?.name} ACCESS
              </span>
              <span className="text-[10px] font-terrain-mono text-[var(--status-success)] flex items-center gap-1">
                <Radio className="w-2.5 h-2.5" /> Active
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace & Content Surface (no relative z-10 trap so z-50 modals stay on top) */}
      <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto">
        <header className="h-16 bg-[var(--surface-base)] backdrop-blur-md border-b border-[var(--color-border-subtle)] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-terrain-mono text-[var(--color-accent-primary)] uppercase tracking-wider hidden sm:inline">
              Workspace &gt;
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tracking-tight truncate">
              {getPageTitle()}
            </h1>
          </div>

          <div className="flex items-center gap-2 text-xs font-terrain-mono">
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] transition-colors"
              title="Open Command Palette (Ctrl+K)"
              aria-label="Open Command Palette"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick Jump</span>
              <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => {
                toggleTheme();
                soundManager.play('toggle');
              }}
              className="hidden md:flex p-2 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] transition-colors"
              title={theme === 'dark' ? 'Switch to Light Paper Mode' : 'Switch to Dark Mineral Mode'}
              aria-label={theme === 'dark' ? 'Switch to Light Paper Mode' : 'Switch to Dark Mineral Mode'}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => soundManager.toggle()}
              className="p-2 rounded-lg bg-[var(--color-bg-surface)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] transition-colors"
              title={soundEnabled ? 'Mute UI Sounds' : 'Enable Subtle UI Sounds'}
              aria-label={soundEnabled ? 'Mute UI Sounds' : 'Enable Subtle UI Sounds'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <Link
              to="/"
              className="px-3 py-1.5 rounded-lg text-xs font-terrain-mono bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-border-highlight)] hover:opacity-90 transition-opacity flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">3D View</span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        <footer className="bg-[var(--surface-base)] border-t border-[var(--color-border-subtle)] py-3 px-6 text-center text-xs font-terrain-mono text-[var(--color-text-secondary)] shrink-0">
          <span>TERRAIN &bull; Geospatial Survey Operations &amp; Telemetry &bull; v2.5.0</span>
        </footer>
      </div>

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        commands={paletteCommands}
      />

      <TerrainAssistantDrawer />
    </div>
  );
};
