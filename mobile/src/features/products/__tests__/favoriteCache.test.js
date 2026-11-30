import { expect, test } from '@jest/globals';
import { optimizarFavoritoEnCache } from '../favoriteCache';

test('actualiza el favorito del producto en cualquier página y conserva el resto', () => {
  const data = {
    pages: [
      { results: [{ id: 'p1', favorito: false }] },
      { results: [{ id: 'p2', favorito: false }, { id: 'p1', favorito: false }] },
    ],
    pageParams: [1, 2],
  };

  const updated = optimizarFavoritoEnCache(data, 'p1', true);

  expect(updated.pages[0].results[0].favorito).toBe(true);
  expect(updated.pages[1].results[0].favorito).toBe(false);
  expect(updated.pages[1].results[1].favorito).toBe(true);
  expect(updated.pageParams).toBe(data.pageParams);
});

test('conserva valores de caché no paginados o indefinidos', () => {
  const data = { value: 'other cache' };

  expect(optimizarFavoritoEnCache(data, 'p1', true)).toBe(data);
  expect(optimizarFavoritoEnCache(undefined, 'p1', true)).toBeUndefined();
});
