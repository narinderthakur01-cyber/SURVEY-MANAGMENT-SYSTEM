import React, { Suspense, lazy, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useSimulationStore } from '../store/simulationStore';
import { soundManager } from '../lib/soundManager';
import api from '../lib/api';
import {
  Compass,
  Lock,
  Mail,
  User as UserIcon,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Eye,
  EyeOff,
  ArrowLeft,
  Sun,
  Moon,
} from 'lucide-react';
import { AnimatedGradient } from '../components/background/AnimatedGradient';
import { SplitText } from '../components/reactbits/SplitText';

const LoginTerrainScene = lazy(() =>
  import('../three/LoginTerrainScene').then((m) => ({ default: m.LoginTerrainScene }))
);

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

/**
 * Adapted from 21st.dev/@jahed/components/auth-ui
 * Split-screen authentication layout with an interactive miniature geographical model.
 * Preserves exact approved design while integrating Sign In and pending-approval Sign Up.
 */
export const LoginPage: React.FC = () => {
  const { login, isLoading, error, clearError } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { isReducedMotion } = useSimulationStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'SIGN_IN' | 'SIGN_UP' | 'PENDING_CONFIRM'>('SIGN_IN');
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Sign Up state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regRole, setRegRole] = useState<'WORKER' | 'SUPERVISOR'>('WORKER');
  const [regLoading, setRegLoading] = useState(false);
  const [regMessage, setRegMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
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
        switch (user?.role?.name) {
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
            setAuthError('Unable to determine account role. Please contact an administrator.');
        }
      }
    } catch (err: unknown) {
      soundManager.play('error');
      const msg = err instanceof Error ? err.message : 'Invalid login credentials';
      setAuthError(msg);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (regPassword !== regConfirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    try {
      setRegLoading(true);
      const res = await api.post<{ message: string }>('/auth/register', {
        full_name: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        confirm_password: regConfirmPassword,
        requested_role: regRole,
      });
      soundManager.play('confirm');
      setRegMessage(
        res.data.message ||
          'Your account request has been submitted. An administrator must approve your account before you can sign in.'
      );
      setRegName('');
      setRegEmail('');
      setRegPassword('');
      setRegConfirmPassword('');
      setMode('PENDING_CONFIRM');
    } catch (err: unknown) {
      soundManager.play('error');
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit registration request.';
      setAuthError(msg);
    } finally {
      setRegLoading(false);
    }
  };

  const switchMode = (next: 'SIGN_IN' | 'SIGN_UP') => {
    soundManager.play('click');
    setAuthError(null);
    clearError();
    setMode(next);
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Clean Authentication Form (21st.dev/@jahed/components/auth-ui) */}
      <div className="lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-[var(--color-bg-surface)] border-r border-[var(--color-border-subtle)]">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to exhibition</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              toggleTheme();
              soundManager.play('toggle');
            }}
            className="p-2 rounded-lg border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        {/* Form Container */}
        <div className="w-full max-w-sm mx-auto my-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-primary)]">
                <Compass className="w-4 h-4" />
              </div>
              <span className="font-terrain-mono text-sm font-bold tracking-widest text-[var(--color-text-primary)]">
                TERRAIN
              </span>
            </div>

            <p className="text-xs font-medium text-[var(--color-text-secondary)] pt-2">
              {mode === 'SIGN_IN'
                ? 'Welcome back'
                : mode === 'SIGN_UP'
                ? 'Request workspace access'
                : 'Request submitted'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-terrain-serif text-[var(--color-text-primary)] tracking-tight">
              <SplitText text="Closer to the ground." />
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Connect your teams, understand your surroundings and make every survey count.
            </p>
          </div>

          {(authError || (mode === 'SIGN_IN' && error)) && (
            <div className="rounded-xl bg-[var(--status-error-bg)] border border-[var(--status-error-border)] p-3 text-xs text-[var(--status-error)] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError || error}</span>
            </div>
          )}

          <AnimatePresence mode="wait">
            {mode === 'SIGN_IN' && (
              <motion.div
                key="sign-in-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        {...register('email')}
                        type="email"
                        autoComplete="email"
                        placeholder="name@organization.org"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl terrain-input text-xs"
                      />
                    </div>
                    {errors.email && (
                      <p className="mt-1 text-[11px] text-[var(--status-error)]">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-[var(--color-text-secondary)]">
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] underline underline-offset-4"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        {...register('password')}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="••••••••••••"
                        className="w-full pl-9 pr-9 py-2.5 rounded-xl terrain-input text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 text-[var(--color-text-tertiary)] hover:text-[var(--color-text-primary)]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-[11px] text-[var(--status-error)]">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 px-4 rounded-xl terrain-btn-primary text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : (
                      <>
                        <span>Sign in</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="pt-3 border-t border-[var(--color-border-subtle)] text-center">
                  <span className="text-xs text-[var(--color-text-secondary)]">
                    Need an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('SIGN_UP')}
                      className="font-semibold text-[var(--color-text-primary)] underline underline-offset-4 hover:opacity-80"
                    >
                      Sign up
                    </button>
                  </span>
                </div>
              </motion.div>
            )}

            {mode === 'SIGN_UP' && (
              <motion.div
                key="sign-up-form"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-4"
              >
                <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                      Full Name
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full pl-9 pr-3 py-2 rounded-xl terrain-input text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="name@organization.org"
                        className="w-full pl-9 pr-3 py-2 rounded-xl terrain-input text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 8 chars"
                        className="w-full px-3 py-2 rounded-xl terrain-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-3 py-2 rounded-xl terrain-input text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--color-text-secondary)] mb-1">
                      Requested Role
                    </label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as 'WORKER' | 'SUPERVISOR')}
                      className="w-full px-3 py-2 rounded-xl terrain-input text-xs"
                    >
                      <option value="WORKER">Field Worker</option>
                      <option value="SUPERVISOR">Supervisor</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={regLoading}
                    className="w-full py-2.5 px-4 rounded-xl terrain-btn-primary text-xs flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {regLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Submitting request...</span>
                      </>
                    ) : (
                      <>
                        <span>Create Account</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="pt-3 border-t border-[var(--color-border-subtle)] text-center">
                  <span className="text-xs text-[var(--color-text-secondary)]">
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('SIGN_IN')}
                      className="font-semibold text-[var(--color-text-primary)] underline underline-offset-4 hover:opacity-80"
                    >
                      Sign in
                    </button>
                  </span>
                </div>
              </motion.div>
            )}

            {mode === 'PENDING_CONFIRM' && (
              <motion.div
                key="pending-confirm"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[var(--status-success)] shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--color-text-primary)] leading-relaxed">
                    {regMessage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchMode('SIGN_IN')}
                  className="w-full py-2.5 px-4 rounded-xl terrain-btn-primary text-xs"
                >
                  Return to Sign In
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="text-[11px] text-[var(--color-text-tertiary)]">
          TERRAIN Field Operations
        </div>
      </div>

      {/* Right Column: Animated Gradient + Realistic Miniature Geographical Model (Never reinitialized on mode switch) */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[var(--color-bg-base)] items-center justify-center">
        <div className="absolute inset-0">
          <AnimatedGradient />
        </div>

        <div className="relative z-10 w-full h-full">
          <Suspense
            fallback={
              <div className="w-full h-full flex items-center justify-center text-xs text-[var(--color-text-secondary)]">
                Loading landscape view...
              </div>
            }
          >
            <LoginTerrainScene isDark={theme === 'dark'} reducedMotion={isReducedMotion} />
          </Suspense>
        </div>

        <div className="absolute bottom-6 left-8 right-8 z-20 flex items-center justify-between text-xs text-[var(--color-text-secondary)] pointer-events-none">
          <span>Illustrative field landscape</span>
          <Link
            to="/world"
            className="pointer-events-auto underline underline-offset-4 hover:text-[var(--color-text-primary)]"
          >
            Explore the World
          </Link>
        </div>
      </div>
    </div>
  );
};
