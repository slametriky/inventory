import axios from 'axios';

const TOKEN_KEY = 'inventory_token';
const USER_KEY = 'inventory_user';

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const userStorage = {
  get: () => {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  set: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => localStorage.removeItem(USER_KEY),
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
      userStorage.clear();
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
