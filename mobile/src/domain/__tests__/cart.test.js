// src/domain/__tests__/cart.test.js
import { expect, test } from '@jest/globals';
import { addOne, exceedsStock, keepOnly, MAX_QTY, removeOne, setQuantity, summary } from '../cart';

const p1 = { id: 'p1', nombre: 'Arroz', stock_actual: 10 };
const p2 = { id: 'p2', nombre: 'Aceite', stock_actual: 2 };

test('cada toque suma uno y restar hasta cero lo quita', () => {
  let items = addOne(addOne({}, p1), p1);
  expect(items.p1.quantity).toBe(2);
  items = removeOne(removeOne(items, p1), p1);
  expect(items.p1).toBeUndefined();
});

test('la cantidad se limita y se limpia', () => {
  expect(setQuantity({}, p1, '12.7').p1.quantity).toBe(12);
  expect(setQuantity({}, p1, 'abc').p1).toBeUndefined();
  expect(setQuantity({}, p1, MAX_QTY * 10).p1.quantity).toBe(MAX_QTY);
});

test('resumen de productos y unidades', () => {
  const items = setQuantity(setQuantity({}, p1, 5), p2, 3);
  expect(summary(items)).toEqual({ products: 2, units: 8 });
});

test('avisa cuando una venta supera el inventario, pero no bloquea la cantidad', () => {
  const line = { product: p2, quantity: 5 };
  expect(exceedsStock(line)).toBe(true);
  expect(exceedsStock({ ...line, quantity: 2 })).toBe(false);
});

test('keepOnly conserva solo los productos indicados', () => {
  const items = setQuantity(setQuantity({}, p1, 1), p2, 1);
  expect(Object.keys(keepOnly(items, ['p2']))).toEqual(['p2']);
});