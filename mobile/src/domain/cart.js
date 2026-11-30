// src/domain/cart.js   (funciones puras: sin React, fáciles de probar)
export const MAX_QTY = 100000;   // mismo tope que valida la API

export function setQuantity(items, product, quantity) {
  const q = Math.max(0, Math.min(Math.floor(Number(quantity) || 0), MAX_QTY));
  const next = { ...items };
  if (q === 0) delete next[product.id];
  else next[product.id] = { product, quantity: q };
  return next;
}

export const addOne = (items, product) => setQuantity(items, product, (items[product.id]?.quantity ?? 0) + 1);
export const removeOne = (items, product) => setQuantity(items, product, (items[product.id]?.quantity ?? 0) - 1);
export const lines = (items) => Object.values(items);

export function summary(items) {
  const ls = lines(items);
  return { products: ls.length, units: ls.reduce((n, l) => n + l.quantity, 0) };
}

// RN-04: solo avisamos, no bloqueamos
export const exceedsStock = (line) => line.quantity > line.product.stock_actual;

export function keepOnly(items, productIds) {
  const ids = new Set(productIds);
  return Object.fromEntries(Object.entries(items).filter(([id]) => ids.has(id)));
}