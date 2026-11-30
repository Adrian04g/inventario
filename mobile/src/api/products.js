// src/api/products.js
import { api } from './client';

export const fetchProducts = ({ page = 1, search = '' }) =>
  api.get('/products/', { params: { page, search: search || undefined } }).then((r) => r.data);

export const createProduct = (product) =>
  api.post('/products/', product).then((r) => r.data);

export const favoriteProduct = (id) =>
  api.post(`/products/${id}/favorite/`).then((r) => r.data);

export const unfavoriteProduct = (id) =>
  api.post(`/products/${id}/unfavorite/`).then((r) => r.data);

// provisional: en el Paso 8 lo reemplaza /dashboard/summary/
export async function fetchStockSummary() {
  const [bajo, agotado] = await Promise.all([
    api.get('/products/', { params: { estado_stock: 'BAJO' } }),
    api.get('/products/', { params: { estado_stock: 'AGOTADO' } }),
  ]);
  return { bajo: bajo.data.count, agotado: agotado.data.count };
}

export const fetchQuickProducts = () => api.get('/products/quick/').then((r) => r.data);