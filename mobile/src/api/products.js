// src/api/products.js
import NetInfo from '@react-native-community/netinfo';
import { api } from './client';
import {
  getCatalogSnapshot,
  getPendingStockAdjustments,
  saveCatalogSnapshot,
} from '../db/sqlite';

function aplicarAjustesLocales(data, quantities) {
  const adjustProducts = (products) => products.map((product) => ({
    ...product,
    stock_actual: Number(product.stock_actual) - (quantities[product.id] ?? 0),
  }));
  if (Array.isArray(data)) return adjustProducts(data);
  if (!data?.pages) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({ ...page, results: adjustProducts(page.results) })),
  };
}

async function aplicarStockPendiente(data, businessId) {
  if (!businessId) return data;
  const quantities = await getPendingStockAdjustments(businessId);
  return aplicarAjustesLocales(data, quantities);
}

async function fetchWithCatalogCache({ businessId, cacheKey, request }) {
  if (businessId) {
    const network = await NetInfo.fetch();
    if (!network.isConnected || network.isInternetReachable === false) {
      const cached = await getCatalogSnapshot(businessId, cacheKey);
      if (cached !== null) return aplicarStockPendiente(cached, businessId);
      throw new Error('No hay conexión ni productos guardados en este dispositivo.');
    }
  }

  let data;
  try {
    data = await request();
  } catch (error) {
    if (!businessId || error.response) throw error;
    const cached = await getCatalogSnapshot(businessId, cacheKey);
    if (cached !== null) return aplicarStockPendiente(cached, businessId);
    throw error;
  }
  if (businessId) await saveCatalogSnapshot(businessId, cacheKey, data);
  return aplicarStockPendiente(data, businessId);
}

export const fetchProducts = ({ page = 1, search = '', businessId }) => {
  const cacheKey = `products:${page}:${search.trim().toLowerCase()}`;
  return fetchWithCatalogCache({
    businessId,
    cacheKey,
    request: () => api.get('/products/', {
      params: { page, search: search || undefined },
    }).then((r) => r.data),
  });
};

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

export const fetchQuickProducts = ({ businessId } = {}) => fetchWithCatalogCache({
  businessId,
  cacheKey: 'quick-products',
  request: () => api.get('/products/quick/').then((r) => r.data),
});