// src/store/quickCart.js   (el store solo delega en las funciones puras)
import { create } from 'zustand';
import * as cart from '../domain/cart';

export const useQuickCart = create((set) => ({
  items: {},
  add: (product) => set((s) => ({ items: cart.addOne(s.items, product) })),
  remove: (product) => set((s) => ({ items: cart.removeOne(s.items, product) })),
  setQty: (product, q) => set((s) => ({ items: cart.setQuantity(s.items, product, q) })),
  keepOnly: (productIds) => set((s) => ({ items: cart.keepOnly(s.items, productIds) })),
}));