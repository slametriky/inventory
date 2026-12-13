import client from '@/api/client';

export const transactionsApi = {
  list: (params) => client.get('/transactions', { params }),
  detail: (id) => client.get(`/transactions/${id}`),
  create: (payload) => client.post('/transactions', payload),
  update: (id, payload) => client.patch(`/transactions/${id}`, payload),
  cancel: (id) => client.post(`/transactions/${id}/cancel`),
};
