import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setCsrfToken, setSessionRefresher } from '../services/api.js';
import { authApi } from '../services/resources.js';

/**
 * Authentication state for the single-student app.
 *
 * On mount it calls GET /api/auth/me. The response tells us whether a session
 * cookie is valid and hands out the CSRF token used by all write requests.
 */

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [csrfToken, setCsrf] = useState(null);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((data) => {
    if (data && data.authenticated) {
      setUser(data.user);
      setCsrf(data.csrfToken);
      setCsrfToken(data.csrfToken);
    } else {
      setUser(null);
      setCsrf(null);
      setCsrfToken(null);
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await authApi.me();
      applySession(data);
      setRegistrationOpen(Boolean(data && data.registrationOpen));
    } catch {
      setUser(null);
      setCsrf(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Lets the API client recover by itself when a request finds the session
  // gone: /api/auth/me signs in again from the remember cookie and hands out
  // a fresh CSRF token, then the failed request is replayed.
  useEffect(() => {
    setSessionRefresher(async () => {
      try {
        const data = await authApi.me();
        applySession(data);
        return Boolean(data && data.authenticated);
      } catch {
        return false;
      }
    });
    return () => setSessionRefresher(null);
  }, [applySession]);

  const login = useCallback(
    async (email, password) => {
      const data = await authApi.login(email, password);
      setUser(data.user);
      setCsrf(data.csrfToken);
      setCsrfToken(data.csrfToken);
      return data.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applySession({ authenticated: false });
    }
  }, [applySession]);

  const updateUser = useCallback((nextUser) => {
    setUser((current) => (nextUser ? { ...current, ...nextUser } : current));
  }, []);

  const setNewCsrfToken = useCallback((token) => {
    if (token) {
      setCsrf(token);
      setCsrfToken(token);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      csrfToken,
      loading,
      authenticated: Boolean(user),
      registrationOpen,
      login,
      logout,
      refresh,
      updateUser,
      setNewCsrfToken,
    }),
    [user, csrfToken, loading, registrationOpen, login, logout, refresh, updateUser, setNewCsrfToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}