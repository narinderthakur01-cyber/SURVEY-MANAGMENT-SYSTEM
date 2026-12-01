import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore } from '../store/authStore';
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
} from 'lucide-react';
import { TerrainAtmosphere } from '../components/landing/TerrainAtmosphere';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address').min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login, isLoading, error, clearError } = useAuthStore();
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
      const msg = err instanceof Error ? err.message : 'Invalid login credentials';
      setAuthError(msg);
    }
  };

  const setCredentials = (email: string, pass: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', pass, { shouldValidate: true });
    setAuthError(null);
    clearError();
  };

  return (
    <div className="min-h-screen bg-[#0C1311] text-[#F4F1EA] flex items-center justify-center p-4 sm:p-6 lg:p-8 relative overflow-hidden select-none">
      {/* Background Atmosphere */}
      <TerrainAtmosphere intensity="standard" />

      {/* Main Split Layout Container */}
      <div className="w-full max-w-4xl terrain-card rounded-3xl border border-[#2C3E34]/70 shadow-2xl relative z-10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px]">
        {/* Left Side: Login Form (lg:col-span-7) */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between relative bg-[#101916]/85 backdrop-blur-2xl">
          {/* Header & Back Link */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-mono text-[#A7B5AB] hover:text-[#BCE378] transition-colors group"
              >
                <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                <span>Return to World View</span>
              </Link>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#4E7A59]/20 border border-[#4E7A59]/40 text-[10px] font-mono text-[#BCE378]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#3EB870]" />
                Security Gateway
              </div>
            </div>

            {/* Brand Title */}
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-[#14201C] border border-[#BCE378]/30 flex items-center justify-center text-[#BCE378] shadow-inner">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <span className="text-lg font-bold tracking-wider text-[#F4F1EA] block leading-none">
                  TERRAIN
                </span>
                <span className="text-[10px] font-mono text-[#BCE378] tracking-widest uppercase">
                  Field Operations
                </span>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif text-[#F4F1EA] mt-4 mb-1.5 tracking-tight">
              Sign In to Your Workspace
            </h1>
            <p className="text-xs text-[#A7B5AB] font-mono">
              Access live field tracking, survey instruments, and workforce coordination.
            </p>
          </div>

          {/* Form Area */}
          <div className="my-5">
            {(authError || error) && (
              <div className="mb-4 rounded-xl bg-rose-950/40 border border-rose-800/60 p-3.5 text-xs font-mono text-rose-300 flex items-start gap-2.5 backdrop-blur-sm animate-fadeInUp">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-rose-200">Authentication Failed</p>
                  <p className="mt-0.5 text-rose-300/90">{authError || error}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Email Input */}
              <div>
                <label className="block text-xs font-mono text-[#A7B5AB] uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#A7B5AB]">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="operator@survey.org"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl terrain-input text-xs font-mono placeholder-[#A7B5AB]/40"
                  />
                </div>
                {errors.email && (
                  <p className="mt-1 text-[11px] font-mono text-rose-400">{errors.email.message}</p>
                )}
              </div>

              {/* Password Input with Show/Hide Toggle */}
              <div>
                <label className="block text-xs font-mono text-[#A7B5AB] uppercase tracking-wider mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#A7B5AB]">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    {...register('password')}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl terrain-input text-xs font-mono placeholder-[#A7B5AB]/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#A7B5AB] hover:text-[#BCE378] transition-colors focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-[11px] font-mono text-rose-400">{errors.password.message}</p>
                )}
              </div>

              {/* Submit CTA */}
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
                    <span>Authenticate & Access</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Quick Test Credentials Pills */}
          <div className="pt-4 border-t border-[#2C3E34]/60">
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#6F8276] block mb-2">
              Preset Quick-Test Credentials:
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCredentials('admin@survey.org', 'ChangeThisPassword123!')}
                className="p-2 rounded-xl bg-[#14201C] hover:bg-[#1A2823] border border-[#2C3E34] text-left transition-colors group"
              >
                <div className="text-[11px] font-mono font-bold text-[#F4F1EA] group-hover:text-[#BCE378]">
                  Admin
                </div>
                <div className="text-[9px] font-mono text-[#A7B5AB] truncate">All Sectors</div>
              </button>

              <button
                type="button"
                onClick={() => setCredentials('supervisor@survey.org', 'Supervisor123!')}
                className="p-2 rounded-xl bg-[#14201C] hover:bg-[#1A2823] border border-[#2C3E34] text-left transition-colors group"
              >
                <div className="text-[11px] font-mono font-bold text-[#F4F1EA] group-hover:text-[#5BA4A8]">
                  Supervisor
                </div>
                <div className="text-[9px] font-mono text-[#A7B5AB] truncate">Team Lead</div>
              </button>

              <button
                type="button"
                onClick={() => setCredentials('worker@survey.org', 'Worker123!')}
                className="p-2 rounded-xl bg-[#14201C] hover:bg-[#1A2823] border border-[#2C3E34] text-left transition-colors group"
              >
                <div className="text-[11px] font-mono font-bold text-[#F4F1EA] group-hover:text-[#D4B483]">
                  Worker
                </div>
                <div className="text-[9px] font-mono text-[#A7B5AB] truncate">Field Agent</div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Geospatial Showcase (Desktop Only) */}
        <div className="hidden lg:flex lg:col-span-5 bg-[#14201C]/80 p-10 flex-col justify-between border-l border-[#2C3E34]/70 relative overflow-hidden">
          {/* Subtle Radar Accent */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] rounded-full border border-[#4E7A59]/20 pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[200px] h-[200px] rounded-full border border-[#BCE378]/15 pointer-events-none" />

          {/* Top Status */}
          <div className="flex items-center justify-between text-xs font-mono text-[#A7B5AB] relative z-10">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#BCE378]" /> Sector 07 Active
            </span>
            <span className="text-[#3EB870]">Online</span>
          </div>

          {/* Centerpiece Visual & Quotation */}
          <div className="relative z-10 my-auto text-left py-6">
            <div className="w-11 h-11 rounded-2xl bg-[#101916] border border-[#BCE378]/30 flex items-center justify-center text-[#BCE378] mb-5 shadow-inner">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-serif text-[#F4F1EA] leading-snug tracking-tight">
              &ldquo;Every field milestone verified with cryptographic geotags and live telemetry.&rdquo;
            </h2>
            <p className="mt-3 text-xs font-mono text-[#A7B5AB] leading-relaxed">
              Real-time synchronization across published surveys, team memberships, and field workforce assignments.
            </p>

            {/* Micro Live Metrics Grid */}
            <div className="grid grid-cols-2 gap-3 mt-6">
              <div className="p-3 rounded-xl bg-[#101916]/80 border border-[#2C3E34]/60">
                <div className="text-[10px] font-mono text-[#A7B5AB]">Active Units</div>
                <div className="text-base font-bold font-mono text-[#BCE378] mt-0.5">24 Deployed</div>
              </div>
              <div className="p-3 rounded-xl bg-[#101916]/80 border border-[#2C3E34]/60">
                <div className="text-[10px] font-mono text-[#A7B5AB]">Sync Latency</div>
                <div className="text-base font-bold font-mono text-[#3EB870] mt-0.5">&lt; 420ms</div>
              </div>
            </div>
          </div>

          {/* Bottom Security Assurance */}
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A7B5AB] relative z-10 border-t border-[#2C3E34]/60 pt-4">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#BCE378]" /> Active Session Protection
            </span>
            <span>v2.4.0</span>
          </div>
        </div>
      </div>
    </div>
  );
};
