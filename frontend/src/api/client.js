import axios from 'axios';

const TOKEN_KEY = 'inventory_token';
// Key lama, hanya dipakai untuk membersihkan sisa data di browser pengguna.
const LEGACY_USER_KEY = 'inventory_user';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// Profil user TIDAK disimpan di localStorage. Sumber kebenaran adalah
// GET /auth/me, sehingga role tidak bisa dimanipulasi dari sisi klien.
export const clearLegacyUserStorage = () => {
  localStorage.removeItem(LEGACY_USER_KEY);
};

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: { 'Content-Type': 'application/json' },
});

client.interceptors.request.use((config) => {
  const token = tokenStorage.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === 'object' && 'success' in body) {
      return {
        data: body.data,
        meta: body.meta ?? null,
        status: response.status,
      };
    }
    return { data: body, meta: null, status: response.status };
  },
  (error) => {
    const status = error.response?.status;
    const body = error.response?.data;

    if (status === 401) {
      tokenStorage.clear();
      clearLegacyUserStorage();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login');
      }
    }

    const message =
      body?.message ||
      (Array.isArray(body?.errors) ? body.errors.join(', ') : null) ||
      error.message ||
      'Terjadi kesalahan pada server';

    return Promise.reject(
      Object.assign(new Error(Array.isArray(message) ? message.join(', ') : message), {
        status,
        errors: body?.errors,
        raw: body,
      }),
    );
  },
);

export default client;
