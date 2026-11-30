// src/api/queryClient.js
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

// Tras registrar o deshacer, todo lo que muestre stock debe refrescarse
export const invalidarInventario = () =>
  ['products', 'quick-products', 'product-search', 'stock-summary'].forEach((k) =>
    queryClient.invalidateQueries({ queryKey: [k] }));