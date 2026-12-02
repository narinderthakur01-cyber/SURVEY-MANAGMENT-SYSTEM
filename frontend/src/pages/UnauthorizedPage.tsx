import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export const UnauthorizedPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const handleReturn = () => {
    switch (user?.role?.name) {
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

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex flex-col justify-center items-center px-4">
      <div className="max-w-md w-full terrain-card p-8 rounded-2xl text-center">
        <div className="w-12 h-12 bg-[var(--status-error-bg)] text-[var(--status-error)] border border-[var(--status-error-border)] rounded-full flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-[var(--color-text-primary)] mb-2">
          Access Denied (403)
        </h1>
        <p className="text-xs text-[var(--color-text-secondary)] mb-6">
          Your account role (
          <span className="font-semibold text-[var(--color-text-primary)]">
            {user?.role?.name || 'UNKNOWN'}
          </span>
          ) does not have authorization to access this portal.
        </p>
        <button
          type="button"
          onClick={handleReturn}
          className="inline-flex items-center px-4 py-2 rounded-xl text-xs terrain-btn-primary"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Return to My Dashboard
        </button>
      </div>
    </div>
  );
};
