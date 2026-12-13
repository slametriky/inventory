import client from '@/api/client';

// Pengguna dikelola melalui modul auth pada backend:
// GET  /api/auth/users -> AuthUser[]
// POST /api/auth/users -> AuthUser
// Tidak tersedia endpoint detail, update, maupun delete.
export const usersApi = {
  list: () => client.get('/auth/users'),
  create: (payload) => client.post('/auth/users', payload),
};
