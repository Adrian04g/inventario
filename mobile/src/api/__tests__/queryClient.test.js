import { expect, test } from '@jest/globals';
import { ajustarStockEnCache, queryClient } from '../queryClient';

test('ajusta y revierte el stock optimista en listas y páginas cacheadas', () => {
  queryClient.clear();
  queryClient.setQueryData(['products', 'business-1', { search: '' }], {
    pages: [{ results: [{ id: 'product-1', stock_actual: 8 }] }],
    pageParams: [1],
  });
  queryClient.setQueryData(['quick-products', 'business-1'], [
    { id: 'product-1', stock_actual: 8 },
  ]);
  const movement = { productId: 'product-1', quantity: 3 };

  ajustarStockEnCache([movement], -1);

  expect(queryClient.getQueryData(['products', 'business-1', { search: '' }])
    .pages[0].results[0].stock_actual).toBe(5);
  expect(queryClient.getQueryData(['quick-products', 'business-1'])[0].stock_actual).toBe(5);

  ajustarStockEnCache([movement], 1);
  expect(queryClient.getQueryData(['quick-products', 'business-1'])[0].stock_actual).toBe(8);
  queryClient.clear();
});
