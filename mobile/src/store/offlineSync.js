import { create } from 'zustand';

export const useOfflineSync = create((set) => ({
  isConnected: null,
  isSyncing: false,
  pending: 0,
  syncing: 0,
  failed: 0,
  failedItems: [],
  warnings: [],
  error: null,
  setConnected: (isConnected) => set({ isConnected }),
  setSyncing: (isSyncing) => set({ isSyncing }),
  setSummary: ({ pending, syncing, failed, failedItems }) =>
    set({ pending, syncing, failed, failedItems }),
  setWarnings: (warnings) => set({ warnings }),
  setError: (error) => set({ error }),
  reset: () => set({
    isConnected: null,
    isSyncing: false,
    pending: 0,
    syncing: 0,
    failed: 0,
    failedItems: [],
    warnings: [],
    error: null,
  }),
}));
