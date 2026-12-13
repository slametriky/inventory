import client from '@/api/client';

export const categoriesApi = {
  list: (params) => client.get('/categories', { params }),
  detail: (id) => client.get(`/categories/${id}`),
  create: (payload) => client.post('/categories', payload),
  update: (id, payload) => client.patch(`/categories/${id}`, payload),
  remove: (id) => client.delete(`/categories/${id}`),
};
