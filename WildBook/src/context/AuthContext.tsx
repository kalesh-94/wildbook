import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { API_URL } from '../config';

// Customer auth — intentionally separate from the admin token (`admin_token`).
const ACCESS_KEY = 'user_token';
const REFRESH_KEY = 'user_refresh_token';

export interface AuthUser {
  id: number;
  email: string;
  phone?: string | null;
  full_name?: string | null;
  is_verified: boolean;
}

export interface RegisterData {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => void;
  reloadUser: () => Promise<void>;   // refresh the current user (e.g. after profile edit)
  // Modal control (shared by Navbar + Checkout gate)
  authModalOpen: boolean;
  openAuth: (onSuccess?: () => void) => void;
  closeAuth: () => void;
  notifyAuthSuccess: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data.detail === 'string') return data.detail;
  } catch {
    /* ignore */
  }
  return fallback;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const pendingSuccess = useRef<(() => void) | null>(null);

  const storeTokens = (access: string, refresh: string) => {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  };

  const logout = useCallback(() => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    setUser(null);
  }, []);

  // Load the current user from a stored token (with one refresh attempt on 401).
  const loadMe = useCallback(async () => {
    const token = localStorage.getItem(ACCESS_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      let res = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        const refreshed = await tryRefresh();
        if (!refreshed) {
          logout();
          setLoading(false);
          return;
        }
        res = await fetch(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${localStorage.getItem(ACCESS_KEY)}` },
        });
      }
      if (res.ok) setUser(await res.json());
      else logout();
    } catch {
      /* offline — keep tokens, try again next load */
    } finally {
      setLoading(false);
    }
  }, [logout]);

  const tryRefresh = async (): Promise<boolean> => {
    const refresh = localStorage.getItem(REFRESH_KEY);
    if (!refresh) return false;
    try {
      const res = await fetch(`${API_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      localStorage.setItem(ACCESS_KEY, data.access_token);
      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Login failed'));
    const data = await res.json();
    storeTokens(data.access_token, data.refresh_token);
    setUser(data.user);
  }, []);

  const register = useCallback(async (d: RegisterData) => {
    const res = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: d.full_name,
        email: d.email,
        phone: d.phone || null,
        password: d.password,
      }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Could not create account'));
    const data = await res.json();
    storeTokens(data.access_token, data.refresh_token);
    setUser(data.user);
  }, []);

  const googleLogin = useCallback(async (credential: string) => {
    const res = await fetch(`${API_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    if (!res.ok) throw new Error(await parseError(res, 'Google login failed'));
    const data = await res.json();
    storeTokens(data.access_token, data.refresh_token);
    setUser(data.user);
  }, []);

  const openAuth = useCallback((onSuccess?: () => void) => {
    pendingSuccess.current = onSuccess ?? null;
    setAuthModalOpen(true);
  }, []);

  const closeAuth = useCallback(() => {
    pendingSuccess.current = null;
    setAuthModalOpen(false);
  }, []);

  // Called by the modal after a successful auth: close + run any pending action.
  const notifyAuthSuccess = useCallback(() => {
    const cb = pendingSuccess.current;
    pendingSuccess.current = null;
    setAuthModalOpen(false);
    cb?.();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        loading,
        login,
        register,
        googleLogin,
        logout,
        reloadUser: loadMe,
        authModalOpen,
        openAuth,
        closeAuth,
        notifyAuthSuccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}