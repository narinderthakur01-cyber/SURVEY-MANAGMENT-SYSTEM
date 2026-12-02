import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Compass, KeyRound, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../lib/api';
import { TerrainAtmosphere } from '../components/background/TerrainAtmosphere';

export const ForgotPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [step, setStep] = useState<'REQUEST' | 'RESET' | 'DONE'>(initialToken ? 'RESET' : 'REQUEST');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(initialToken);

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) {
      setToken(t);
      setStep('RESET');
    }
  }, [searchParams]);
  const [newPassword, setNewPassword] = useState('');
  const [devTokenNotice, setDevTokenNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setIsLoading(true);
      const res = await api.post<{ message: string; dev_reset_token?: string }>(
        '/auth/forgot-password',
        { email: email.trim() }
      );
      if (res.data.dev_reset_token) {
        setDevTokenNotice(res.data.dev_reset_token);
        setToken(res.data.dev_reset_token);
      }
      setStep('RESET');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Unable to process password reset request.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setIsLoading(true);
      await api.post('/auth/reset-password', {
        token: token.trim(),
        new_password: newPassword,
      });
      setStep('DONE');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Invalid or expired reset token.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex items-center justify-center p-4 relative">
      <TerrainAtmosphere />
      <div className="w-full max-w-md terrain-card rounded-3xl p-8 relative z-10 space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-terrain-mono text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
          <Compass className="w-5 h-5 text-[var(--color-accent-primary)]" />
        </div>

        <div>
          <h1 className="text-2xl font-terrain-serif font-bold text-[var(--color-text-primary)]">
            Password Recovery
          </h1>
          <p className="text-xs font-terrain-mono text-[var(--color-text-secondary)] mt-1">
            Reset your TERRAIN account password securely.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[var(--status-error-bg)] border border-[var(--status-error-border)] text-xs text-[var(--status-error)] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'REQUEST' && (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <div>
              <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1.5">
                Account Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@survey.org"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl terrain-input text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl terrain-btn-primary text-xs font-semibold disabled:opacity-50"
            >
              {isLoading ? 'Requesting...' : 'Send Reset Token'}
            </button>
          </form>
        )}

        {step === 'RESET' && (
          <form onSubmit={handleCompleteReset} className="space-y-4">
            {devTokenNotice && (
              <div className="p-3 rounded-xl bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[11px] font-terrain-mono text-[var(--status-info)] break-all">
                Development mode token prefilled: {devTokenNotice}
              </div>
            )}
            <div>
              <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1.5">
                Reset Token
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[var(--color-text-tertiary)] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl terrain-input text-xs font-terrain-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-terrain-mono text-[var(--color-text-secondary)] mb-1.5">
                New Password (min 8 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl terrain-input text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded-xl terrain-btn-primary text-xs font-semibold disabled:opacity-50"
            >
              {isLoading ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'DONE' && (
          <div className="text-center space-y-4 py-4">
            <CheckCircle2 className="w-10 h-10 text-[var(--status-success)] mx-auto" />
            <p className="text-xs text-[var(--color-text-primary)]">
              Your password has been updated and active sessions have been revoked.
            </p>
            <Link
              to="/login"
              className="inline-block px-5 py-2.5 rounded-xl terrain-btn-primary text-xs font-semibold"
            >
              Sign In Now
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};
