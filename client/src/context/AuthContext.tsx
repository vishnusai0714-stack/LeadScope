import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUser } from '../lib/types.js';
import { api, setAccessToken, getStoredAccessToken } from '../lib/api.js';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (accessToken: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  setAccessToken: (token: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const handleExpired = () => {
      if (active) setUser(null);
    };
    const handleRefreshed = (event: Event) => {
      const nextUser = (event as CustomEvent<AuthUser>).detail;
      if (active && nextUser) setUser(nextUser);
    };

    window.addEventListener('leadscope:session-expired', handleExpired);
    window.addEventListener('leadscope:session-refreshed', handleRefreshed);

    const token = getStoredAccessToken();
    if (!token) {
      setLoading(false);
      return () => {
        active = false;
        window.removeEventListener('leadscope:session-expired', handleExpired);
        window.removeEventListener('leadscope:session-refreshed', handleRefreshed);
      };
    }

    // Verify the stored token with the server. An expired access token is
    // refreshed once through the HttpOnly cookie by the API client.
    api
      .get<{ user: AuthUser }>('/auth/me')
      .then((response) => {
        if (active) setUser(response.data.user);
      })
      .catch(() => {
        if (active) {
          setAccessToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      window.removeEventListener('leadscope:session-expired', handleExpired);
      window.removeEventListener('leadscope:session-refreshed', handleRefreshed);
    };
  }, []);

  const login = useCallback((accessToken: string, authUser: AuthUser) => {
    setAccessToken(accessToken);
    setUser(authUser);
  }, []);

  const logout = useCallback(async () => {
    // Start the revocation request before clearing the local token, then clear
    // the UI immediately. The server also clears the HttpOnly cookie.
    const request = api.post('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    setUser(null);
    await request;
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, logout, setAccessToken }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

// Re-exported so App.tsx can import a token-wrapping provider.
export function SetAccessTokenProvider({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}
