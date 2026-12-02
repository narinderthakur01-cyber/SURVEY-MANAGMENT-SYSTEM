import { create } from 'zustand';
import { User, TokenResponse } from '../types/auth';
import { apiRequest } from '../lib/api';

function getStoredToken(key: string): string | null {
  if (typeof window === 'undefined') return null;
  const val = localStorage.getItem(key);
  if (!val || val === 'undefined' || val === 'null') return null;
  return val;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  initAuth: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: getStoredToken('access_token'),
  refreshToken: getStoredToken('refresh_token'),
  isAuthenticated: !!getStoredToken('access_token'),
  isLoading: true,
  error: null,

  login: async (email: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiRequest<Partial<TokenResponse>>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (!response || typeof response !== 'object' || !response.access_token || !response.refresh_token) {
        throw new Error('Invalid authentication response from server.');
      }

      localStorage.setItem('access_token', response.access_token);
      localStorage.setItem('refresh_token', response.refresh_token);

      let resolvedUser = response.user;
      if (!resolvedUser || !resolvedUser.role?.name) {
        resolvedUser = await apiRequest<User>('/auth/me');
      }

      if (!resolvedUser || !resolvedUser.role?.name) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        throw new Error('Authentication succeeded, but user role profile could not be loaded.');
      }

      set({
        user: resolvedUser,
        accessToken: response.access_token,
        refreshToken: response.refresh_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      return resolvedUser;
    } catch (err: unknown) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      const message = err instanceof Error ? err.message : 'Login failed';
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
        error: message,
      });
      throw err;
    }
  },

  logout: async () => {
    const refreshToken = get().refreshToken || getStoredToken('refresh_token');
    const accessToken = get().accessToken || getStoredToken('access_token');

    if (refreshToken && accessToken) {
      try {
        await apiRequest('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
      } catch (err) {
        console.warn('Logout API failed, clearing local session anyway', err);
      }
    }

    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');

    set({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  },

  initAuth: async () => {
    const token = getStoredToken('access_token');
    if (!token) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      set({ isLoading: false, isAuthenticated: false, user: null, accessToken: null, refreshToken: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const currentUser = await apiRequest<User>('/auth/me');
      if (!currentUser || !currentUser.role?.name) {
        throw new Error('User profile missing role');
      }
      set({
        user: currentUser,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },

  clearError: () => set({ error: null }),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('auth:unauthorized', () => {
    useAuthStore.getState().logout();
  });
}
