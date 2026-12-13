import client from '@/api/client';

export const productsApi = {
  list: (params) => client.get('/products', { params }),
  detail: (id) => client.get(`/products/${id}`),
  create: (payload) => client.post('/products', payload),
  update: (id, payload) => client.patch(`/products/${id}`, payload),
  remove: (id) => client.delete(`/products/${id}`),
  movements: (id, params) => client.get(`/products/${id}/movements`, { params }),
};
