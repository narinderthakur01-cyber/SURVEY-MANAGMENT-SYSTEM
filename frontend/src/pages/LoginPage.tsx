import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { soundManager } from '../lib/soundManager';
import {
  Compass,
  Lock,
  Mail,
  AlertCircle,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  MapPin,
  Activity,
  ArrowLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { TerrainAtmosphere } from '../components/background/TerrainAtmosphere';
import { SplitText } from '../components/reactbits/SplitText';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login, isLoading, error, clearError } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginFormData) => {
    setAuthError(null);
    clearError();
    try {
      const user = await login(data.email, data.password);
      soundManager.play('confirm');
      const from = (location.state as { from?: { pathname: string } })?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else {
        switch (user.role?.name) {
          case 'ADMIN':
            navigate('/admin', { replace: true });
            break;
          case 'SUPERVISOR':
            navigate('/supervisor', { replace: true });
            break;
          case 'WORKER':
            navigate('/worker', { replace: true });
            break;
          default:
            navigate('/', { replace: true });
        }
      }
    } catch (err: unknown) {
      soundManager.play('error');
      const msg = err instanceof Error ? err.message : 'Invalid login credentials';
      setAuthError(msg);
    }
  };

  const setCredentials = (email: string, pass: string) => {
    soundManager.play('click');
    setValue('email', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
    setAuthError(null);
    clearError();
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      <TerrainAtmosphere />

      <div className="w-full max-w-4xl terrain-card rounded-3xl shadow-2xl relative z-10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left Side: Login Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between bg-[var(--color-bg-surface)]">
          <div>
            <div className="flex items-center justify-between mb-6">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-terrain-mono text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] transition-colors group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                <span>Return to Overview</span>
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    soundManager.play('toggle');
                  }}
                  className="p-1.5 rounded-lg border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] transition-colors"
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[10px] font-terrain-mono text-[var(--color-accent-primary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)]" />
                  Security Gateway
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)]">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold tracking-wider text-[var(--color-text-primary)] block leading-none">
                  TERRAIN
                </span>
                <span className="text-[10px] font-terrain-mono text-[var(--color-accent-primary)] tracking-widest uppercase">
                  Field Operations
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-terrain-serif text-[var(--color-text-primary)] mt-4 mb-1.5 tracking-tight">
              <SplitText text="Sign In to Your Workspace" />
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] font-terrain-mono">
              Access live field tracking, survey instruments, and workforce coordination.
            </p>
          </div>

          <div className="my-5">
            {(authError || error) && (
              <div className="mb-4 rounded-xl bg-[var(--status-error-bg)] border border-[var(--status-error-border)] p-3.5 text-xs font-terrain-mono text-[var(--status-error)] flex items-start gap-2.5 animate-fadeInUp">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Authentication Failed</p>
                  <p className="mt-0.5 opacity-90">{authError || error}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--color-text-tertiary)]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="operator@survey.org"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl terrain-input text-xs font-terrain-mono"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-[11px] font-terrain-mono text-[var(--status-error)]">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] uppercase tracking-wider">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-[11px] font-terrain-mono text-[var(--color-accent-primary)] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[var(--color-text-tertiary)]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl terrain-input text-xs font-terrain-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[var(--color-text-tertiary)] hover:text-[var(--color-accent-primary)] transition-colors focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-[11px] font-terrain-mono text-[var(--status-error)]">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl terrain-btn-primary text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 group disabled:opacity-50 mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Session...</span>
                  </>
                ) : (
                  <>
                    <span>Authenticate &amp; Access</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="pt-4 border-t border-[var(--color-border-subtle)]">
            <span className="text-[10px] font-terrain-mono uppercase tracking-widest text-[var(--color-text-tertiary)] block mb-2">
              Quick-Fill Workspace Accounts:
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCredentials('admin@survey.org', 'ChangeThisPassword123!')}
                className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-primary)] border border-[var(--color-border-subtle)] text-left transition-colors group"
              >
                <div className="text-[11px] font-terrain-mono font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-primary)]">
                  Admin
                </div>
                <div className="text-[9px] font-terrain-mono text-[var(--color-text-secondary)] truncate">
                  All Sectors
                </div>
              </button>

              <button
                type="button"
                onClick={() => setCredentials('supervisor@survey.org', 'Supervisor123!')}
                className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-secondary)] border border-[var(--color-border-subtle)] text-left transition-colors group"
              >
                <div className="text-[11px] font-terrain-mono font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-secondary)]">
                  Supervisor
                </div>
                <div className="text-[9px] font-terrain-mono text-[var(--color-text-secondary)] truncate">
                  Team Lead
                </div>
              </button>

              <button
                type="button"
                onClick={() => setCredentials('worker@survey.org', 'Worker123!')}
                className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-sandstone)] border border-[var(--color-border-subtle)] text-left transition-colors group"
              >
                <div className="text-[11px] font-terrain-mono font-bold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-sandstone)]">
                  Worker
                </div>
                <div className="text-[9px] font-terrain-mono text-[var(--color-text-secondary)] truncate">
                  Field Agent
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Architectural Cartography Panel */}
        <div className="hidden lg:flex lg:col-span-5 bg-[var(--color-bg-subtle)] p-10 flex-col justify-between border-l border-[var(--color-border-subtle)] relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full border border-[var(--color-border-default)]/40 pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[190px] h-[190px] rounded-full border border-[var(--color-accent-primary)]/20 pointer-events-none" />

          <div className="flex items-center justify-between text-xs font-terrain-mono text-[var(--color-text-secondary)] relative z-10">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" /> Cartographic Datum
            </span>
            <span className="text-[var(--status-success)]">Online</span>
          </div>

          <div className="relative z-10 my-auto text-left py-6">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-bg-surface)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary)] mb-5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-terrain-serif text-[var(--color-text-primary)] leading-snug tracking-tight">
              &ldquo;Every field milestone verified with real coordinates and live operational telemetry.&rdquo;
            </h2>
            <p className="mt-3 text-xs font-terrain-mono text-[var(--color-text-secondary)] leading-relaxed">
              Synchronized across published survey versions, team assignments, and consented field telemetry.
            </p>

            <div className="grid grid-cols-2 gap-3 mt-6">
              <div className="p-3 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] font-terrain-mono text-[var(--color-text-tertiary)]">
                  Auth Security
                </div>
                <div className="text-sm font-bold font-terrain-mono text-[var(--color-accent-primary)] mt-0.5">
                  Argon2id + JWT
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] font-terrain-mono text-[var(--color-text-tertiary)]">
                  Access Model
                </div>
                <div className="text-sm font-bold font-terrain-mono text-[var(--status-success)] mt-0.5">
                  Role-Scoped RBAC
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-terrain-mono text-[var(--color-text-secondary)] relative z-10 border-t border-[var(--color-border-subtle)] pt-4">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" /> Active Session Protection
            </span>
            <span>v2.5.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};
