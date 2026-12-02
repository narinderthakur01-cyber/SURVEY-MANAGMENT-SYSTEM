import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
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
} from 'lucide-react';
import { TerrainAtmosphere } from './landing/TerrainAtmosphere';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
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
        return 'bg-[#4E7A59]/30 text-[#BCE378] border-[#4E7A59]/60';
      case 'SUPERVISOR':
        return 'bg-[#5BA4A8]/20 text-[#5BA4A8] border-[#5BA4A8]/40';
      case 'WORKER':
        return 'bg-[#D4B483]/20 text-[#D4B483] border-[#D4B483]/40';
      default:
        return 'bg-[#2C3E34]/40 text-[#A7B5AB] border-[#2C3E34]';
    }
  };

  // Nav Items organized into clean operational sections
  const getNavSections = () => {
    const role = user?.role?.name;
    const sections: {
      title?: string;
      items: { label: string; to: string; icon: React.FC<{ className?: string }>; badge?: string }[];
    }[] = [];

    // 1. Overview Section
    sections.push({
      items: [
        {
          label: 'Overview',
          to: getDashboardLink(),
          icon: Compass,
        },
      ],
    });

    // 2. Operations Section
    if (role === 'ADMIN' || role === 'SUPERVISOR') {
      sections.push({
        title: 'Operations',
        items: [
          {
            label: 'Surveys',
            to: '/admin/surveys',
            icon: FileText,
          },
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
    }

    // 3. Workforce Section
    if (role === 'ADMIN' || role === 'SUPERVISOR') {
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
      sections.push({
        title: 'Workforce',
        items: workforceItems,
      });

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
          {
            label: 'Audit & Settings',
            to: '/admin/audit',
            icon: ShieldCheck,
          },
        ],
      });
    }

    // Worker specific
    if (role === 'WORKER') {
      sections.push({
        title: 'Assignments',
        items: [
          {
            label: 'Active Tasks',
            to: '/worker/tasks',
            icon: Briefcase,
          },
        ],
      });
    }

    sections.push({
      items: [
        {
          label: 'Notifications',
          to: '/notifications',
          icon: Bell,
        },
      ],
    });

    return sections;
  };

  const navSections = getNavSections();

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.includes('/surveys') && path.includes('/builder')) return 'Survey Builder Studio';
    if (path.includes('/surveys')) return 'Survey Instruments';
    if (path.includes('/tracking')) return 'Live Field Tracking & Telemetry';
    if (path.includes('/tasks') && path.includes('/execute')) return 'Survey Execution';
    if (path.includes('/tasks')) return 'Workforce Tasks Management';
    if (path === '/admin') return 'Command Center';
    if (path === '/supervisor') return 'Field Supervisor Console';
    if (path === '/worker') return 'Field Worker Portal';
    return 'Operations Console';
  };

  return (
    <div className="min-h-screen bg-[#0C1311] text-[#F4F1EA] flex flex-col md:flex-row antialiased selection:bg-[#BCE378] selection:text-[#0C1311] relative overflow-x-hidden">
      {/* Layer 1 & 2: Atmospheric Thermal Topographic Gradient Background */}
      <TerrainAtmosphere intensity="subtle" />

      {/* Layer 3: Mobile Header & Navigation Drawer */}
      <div className="md:hidden bg-[#101916]/90 backdrop-blur-xl border-b border-[#2C3E34]/50 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#14201C] border border-[#BCE378]/30 flex items-center justify-center text-[#BCE378]">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm tracking-wider text-[#F4F1EA]">TERRAIN</span>
        </div>

        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label={isMobileMenuOpen ? 'Close navigation drawer' : 'Open navigation drawer'}
          className="p-2 rounded-lg text-[#A7B5AB] hover:text-[#F4F1EA] bg-[#14201C] border border-[#2C3E34]/60"
        >
          {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Layer 4: Translucent Sidebar Navigation */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-50 flex flex-col justify-between bg-[#101916]/85 backdrop-blur-2xl border-r border-[#2C3E34]/60 transition-all duration-300 ${
          isSidebarCollapsed ? 'md:w-20' : 'md:w-64'
        } ${
          isMobileMenuOpen ? 'left-0 w-64 shadow-2xl' : '-left-64 md:left-0'
        }`}
      >
        {/* Brand Header */}
        <div>
          <div className={`h-16 flex items-center ${isSidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'} border-b border-[#2C3E34]/60 relative`}>
            {!isSidebarCollapsed ? (
              <Link to="/" className="flex items-center gap-3 overflow-hidden group">
                <div className="w-9 h-9 rounded-xl bg-[#14201C] border border-[#BCE378]/30 flex items-center justify-center text-[#BCE378] shadow-inner shrink-0 group-hover:border-[#BCE378]/60 transition-colors">
                  <Compass className="w-5 h-5" />
                </div>
                <div className="truncate">
                  <span className="font-bold text-sm tracking-wider text-[#F4F1EA] block leading-none">
                    TERRAIN
                  </span>
                  <span className="text-[10px] font-mono text-[#BCE378] tracking-widest uppercase">
                    Field Platform
                  </span>
                </div>
              </Link>
            ) : (
              <Link to="/" className="flex items-center justify-center" title="TERRAIN Home">
                <div className="w-9 h-9 rounded-xl bg-[#14201C] border border-[#BCE378]/30 flex items-center justify-center text-[#BCE378] shadow-inner">
                  <Compass className="w-5 h-5" />
                </div>
              </Link>
            )}

            {/* Desktop Collapse Toggle */}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className={`hidden md:flex p-1.5 rounded-lg text-[#A7B5AB] hover:text-[#F4F1EA] bg-[#14201C] border border-[#2C3E34]/60 transition-colors ${
                isSidebarCollapsed ? 'absolute -right-3 top-5 z-20 shadow-lg' : ''
              }`}
              title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isSidebarCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-[#BCE378]" /> : <ChevronLeft className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Navigation Sections */}
          <nav className="p-3 space-y-4 mt-2 overflow-y-auto max-h-[calc(100vh-140px)]">
            {navSections.map((section, sIdx) => (
              <div key={sIdx} className="space-y-1">
                {section.title && !isSidebarCollapsed && (
                  <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[#6F8276]">
                    {section.title}
                  </div>
                )}
                {section.items.map((item, idx) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.to;

                  return (
                    <Link
                      key={idx}
                      to={item.to}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2 rounded-xl font-mono text-xs transition-all ${
                        isActive
                          ? 'bg-[#BCE378]/15 text-[#BCE378] border border-[#BCE378]/30 font-semibold shadow-sm'
                          : 'text-[#A7B5AB] hover:text-[#F4F1EA] hover:bg-[#14201C]/60 border border-transparent'
                      } ${isSidebarCollapsed ? 'justify-center px-0' : ''}`}
                      title={isSidebarCollapsed ? item.label : undefined}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#BCE378]' : 'text-[#A7B5AB]'}`} />
                      {!isSidebarCollapsed && (
                        <span className="truncate flex-1">{item.label}</span>
                      )}
                      {!isSidebarCollapsed && item.badge && (
                        <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#3EB870]/20 text-[#3EB870] border border-[#3EB870]/30 font-mono">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}

            {/* Public 3D Landscape Link */}
            <div className="pt-2 border-t border-[#2C3E34]/40">
              <Link
                to="/"
                className={`flex items-center gap-3 px-3 py-2 rounded-xl font-mono text-xs text-[#5BA4A8] hover:bg-[#14201C]/60 hover:text-[#BCE378] transition-all border border-transparent ${
                  isSidebarCollapsed ? 'justify-center px-0' : ''
                }`}
                title="Return to 3D Field Environment"
              >
                <Globe className="w-4 h-4 shrink-0" />
                {!isSidebarCollapsed && <span className="truncate">3D Field View</span>}
              </Link>
            </div>
          </nav>
        </div>

        {/* User Profile & Sign Out Footer */}
        <div className="p-3 border-t border-[#2C3E34]/60 bg-[#101916]/95">
          <div className={`flex items-center gap-2.5 ${isSidebarCollapsed ? 'justify-center' : ''}`}>
            <div className="w-8 h-8 rounded-lg bg-[#14201C] border border-[#2C3E34] flex items-center justify-center text-[#F4F1EA] shrink-0">
              <UserIcon className="w-4 h-4 text-[#BCE378]" />
            </div>

            {!isSidebarCollapsed && (
              <div className="truncate flex-1">
                <div className="text-xs font-semibold text-[#F4F1EA] truncate">
                  {user?.full_name || 'Operator'}
                </div>
                <div className="text-[10px] font-mono text-[#A7B5AB] truncate">
                  {user?.email}
                </div>
              </div>
            )}

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-[#A7B5AB] hover:text-rose-400 hover:bg-[#14201C] transition-colors"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isSidebarCollapsed && (
            <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-[#2C3E34]/40">
              <span
                className={`text-[9px] font-mono uppercase font-bold px-2 py-0.5 rounded border ${getRoleBadge(
                  user?.role?.name
                )}`}
              >
                {user?.role?.name} ACCESS
              </span>
              <span className="text-[10px] font-mono text-[#3EB870] flex items-center gap-1">
                <Radio className="w-2.5 h-2.5" /> Active
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Layer 5: Main Workspace & Content Surface */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Header Command Bar */}
        <header className="h-16 bg-[#101916]/80 backdrop-blur-xl border-b border-[#2C3E34]/60 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
          {/* Breadcrumb / Title */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[#BCE378] uppercase tracking-wider hidden sm:inline">
              Workspace &gt;
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-[#F4F1EA] font-mono tracking-tight">
              {getPageTitle()}
            </h1>
          </div>

          {/* Right Header Status */}
          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#101916] border border-[#2C3E34]/60 text-[#A7B5AB]">
              <span className="w-2 h-2 rounded-full bg-[#3EB870]" />
              <span>Telemetry Node Active</span>
            </div>

            <Link
              to="/"
              className="px-3 py-1.5 rounded-lg text-xs font-mono bg-[#4E7A59]/25 text-[#BCE378] border border-[#4E7A59]/40 hover:bg-[#4E7A59]/40 transition-colors flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">3D View</span>
            </Link>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Clean Minimal Dashboard Footer */}
        <footer className="bg-[#101916]/60 border-t border-[#2C3E34]/50 py-3 px-6 text-center text-xs font-mono text-[#A7B5AB]">
          <span>TERRAIN &bull; Geospatial Survey Operations & Telemetry &bull; v2.4.0</span>
        </footer>
      </div>
    </div>
  );
};
