import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { authApi } from '@/api/auth';
import { clearLegacyUserStorage, tokenStorage } from '@/api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => tokenStorage.get());
  const [initializing, setInitializing] = useState(() => Boolean(tokenStorage.get()));

  // Profil & role selalu diambil dari server (GET /auth/me).
  // Tidak ada data user yang disimpan di localStorage, sehingga role
  // tidak bisa dimanipulasi dari sisi klien.
  useEffect(() => {
    clearLegacyUserStorage();

    if (!token) {
      setUser(null);
      setInitializing(false);
      return;
    }

    let active = true;
    setInitializing(true);

    authApi
      .me()
      .then(({ data }) => {
        if (!active) return;
        setUser(data ?? null);
      })
      .catch(() => {
        // 401 sudah ditangani interceptor (clear token + redirect ke /login).
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    const accessToken = data?.accessToken ?? data?.token ?? data?.access_token;
    const profile = data?.user ?? data?.profile ?? null;

    if (accessToken) {
      tokenStorage.set(accessToken);
      setToken(accessToken);
    }
    if (profile) {
      setUser(profile);
    }
    return data;
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    clearLegacyUserStorage();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      initializing,
      isAuthenticated: Boolean(token),
      isAdmin: user?.role === 'ADMIN',
      login,
      logout,
      setUser,
    }),
    [user, token, initializing, login, logout],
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
