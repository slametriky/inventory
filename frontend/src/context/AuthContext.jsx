import { createContext, useCallback, useContext, useMemo, useState } from 'react';

import { authApi } from '@/api/auth';
import { tokenStorage, userStorage } from '@/api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => userStorage.get());
  const [token, setToken] = useState(() => tokenStorage.get());

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    const accessToken = data?.accessToken ?? data?.token ?? data?.access_token;
    const profile = data?.user ?? data?.profile ?? null;

    if (accessToken) {
      tokenStorage.set(accessToken);
      setToken(accessToken);
    }
    if (profile) {
      userStorage.set(profile);
      setUser(profile);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    userStorage.clear();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token),
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
      setUser,
    }),
    [user, token, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider');
  }
  return ctx;
}
