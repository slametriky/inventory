import client from '@/api/client';

export const suppliersApi = {
  list: (params) => client.get('/suppliers', { params }),
  detail: (id) => client.get(`/suppliers/${id}`),
  create: (payload) => client.post('/suppliers', payload),
  update: (id, payload) => client.patch(`/suppliers/${id}`, payload),
  remove: (id) => client.delete(`/suppliers/${id}`),
};
