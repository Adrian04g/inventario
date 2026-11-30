// src/api/queryClient.js
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

// Tras registrar o deshacer, todo lo que muestre stock debe refrescarse
export const invalidarInventario = () =>
  ['products', 'quick-products', 'product-search', 'stock-summary'].forEach((k) =>
    queryClient.invalidateQueries({ queryKey: [k] }));

function ajustarProductos(products, quantities) {
  if (!Array.isArray(products)) return products;
  return products.map((product) => {
    const quantity = quantities[product.id];
    return quantity
      ? { ...product, stock_actual: Number(product.stock_actual) + quantity }
      : product;
  });
}

function ajustarPagina(data, quantities) {
  if (Array.isArray(data)) return ajustarProductos(data, quantities);
  if (!data?.pages) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      results: ajustarProductos(page.results, quantities),
    })),
  };
}

export function ajustarStockEnCache(movements, direction) {
  const quantities = {};
  for (const movement of movements) {
    quantities[movement.productId] = (quantities[movement.productId] ?? 0)
      + (movement.quantity * direction);
  }
  ['products', 'quick-products', 'product-search'].forEach((key) => {
    queryClient.setQueriesData({ queryKey: [key] }, (data) => ajustarPagina(data, quantities));
  });
}