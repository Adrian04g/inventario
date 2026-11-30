// src/store/session.js
import { create } from 'zustand';
import * as authApi from '../api/auth';
import { setOnSessionExpired } from '../api/client';
import { queryClient } from '../api/queryClient';
import { clearAuth, getRefreshToken, loadTokens, loadUser, saveTokens, saveUser } from '../api/tokens';

export const useSession = create((set) => ({
  status: 'loading',   // 'loading' | 'signedOut' | 'signedIn'
  user: null,

  async init() {
    const { refresh } = await loadTokens();
    const cached = await loadUser();
    if (!refresh || !cached) {
      await clearAuth();
      return set({ status: 'signedOut', user: null });
    }
    set({ user: cached, status: 'signedIn' });   // entra ya, aunque no haya red
    try {
      const user = await authApi.me();           // revalida en segundo plano
      await saveUser(user);
      set({ user });
    } catch {
      // sin red: seguimos con el usuario guardado. Si la sesión venció de verdad,
      // el interceptor ya llamó a expirar().
    }
  },

  async signIn(credenciales) {
    const { access, refresh, user } = await authApi.login(credenciales);
    await saveTokens({ access, refresh });
    await saveUser(user);
    set({ user, status: 'signedIn' });
  },

  async register(datos) {
    const { access, refresh, user } = await authApi.register(datos);
    await saveTokens({ access, refresh });
    await saveUser(user);
    set({ user, status: 'signedIn' });
  },

  async signOut() {
    const refresh = getRefreshToken();
    try { await authApi.logout(refresh); } catch { /* sin red: igual cerramos localmente */ }
    await clearAuth();
    queryClient.clear();
    set({ user: null, status: 'signedOut' });
  },

  expire() {
    queryClient.clear();
    set({ user: null, status: 'signedOut' });
  },
}));

setOnSessionExpired(() => useSession.getState().expire());